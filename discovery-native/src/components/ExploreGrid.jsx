import { memo, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import { View, StyleSheet, useWindowDimensions } from 'react-native'
import { BlurStyle, Canvas, ClipOp, PaintStyle, Picture, Skia, StrokeJoin, TileMode, matchFont } from '@shopify/react-native-skia'
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  COLS,
  ROWS,
  albumForCell,
  cellCentre,
  focusStep,
  nearestCell,
  nearestCellShowing,
  shuffleTarget,
  startCell,
  throwTarget,
  glideSpring,
} from '../lib/board.js'
import { fabRect } from '../lib/fab.js'
import { nameAt, stripX } from '../lib/dial.js'
import { zoomShape, unproject, stretchZoom, unstretchZoom, settleZoom } from '../lib/globe.js'
import { LEVELS, coverShape, levelCorner } from '../lib/coverShape.js'
import { tileGeometry, pointGeometry, makeView } from '../lib/tileStyle.js'
import { isMoving, tapSelects, settlesAfterTouch, dragPan } from '../lib/touch.js'
import { glassPillEffect } from '../shader/glassPill.js'
import { REGIONS } from '../data/regions.generated.js'
import useCoverPaints from './useCoverPaints.js'
import { DIAL_INNER, DIAL_LAYOUT, DIAL_SIZE, DIAL_TEXT } from './dialFace.js'
import { EXPLORE, FAB, GLASS, GRID, SHUFFLE, SNAP, TAP, TUNING, ZOOM } from '../config.js'

// Full-screen honeycomb of album covers seen through a fisheye, each inside a glass ball: the
// cover at the screen centre is the largest and the focused album, and sizes fall off radially
// to the smallest in the corners. The content follows the finger; a throw coasts and lands so
// one cover sits exactly at the centre. Tapping that cover opens the player. The board is a
// fixed torus that wraps around, so panning never hits an edge.
//
// Pinch to zoom: in, fewer and bigger covers; out, more and smaller, while the plane curves
// into a globe you can spin (see globe.js). `zoom` is 1 at the tuned look.
//
// Everything is drawn in one Skia canvas, re-recorded on the UI thread whenever the pan, zoom
// or look changes: each cover through the glass-ball shader, then the FAB's pane of glass,
// which bends the covers passing under its rim (FocusLabel draws the label over it).
//
// Positions are in tiles (one flat cover spacing), so the control panel can change sizes and
// spacing live, and the zoom can change, without moving which cover is in focus. `tuning` is
// the live TUNING.
const INTRO_END = 1.35
const FLAT = zoomShape(1, TUNING)
// The player's cover lands exactly on the cover in focus only at the very end of its shrink
// (and leaves it at the very start of its grow), so that's the only time the cover underneath
// shows: hidden until `open` is this close to 0, so nothing peeks out round the player's copy.
const HANDOFF = 0.04

// The glide and the zoom settling continue the user's own gesture, so they run even with
// Reduce Motion on.
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const TAP_TIMING = { duration: TAP.reducedMs, easing: EASE_OUT, reduceMotion: ReduceMotion.Never }
const ZOOM_SPRING = { ...ZOOM.spring, reduceMotion: ReduceMotion.Never }
const SPIN = { ...EXPLORE.spin, reduceMotion: ReduceMotion.Never }

function smoothstep(a, b, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// a plain disc for a cover whose image hasn't arrived yet
const LOADING = Skia.Paint()
LOADING.setAntiAlias(true)
LOADING.setColor(Skia.Color(GLASS.loading))
// the soft shadow under the cover in focus
const SHADOW = Skia.Paint()
SHADOW.setColor(Skia.Color('black'))
SHADOW.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 9, true))
// Moves the canvas into a cover's own units (the unit circle, or a tile's square of half-width
// 1), so its shader needs nothing per cover: to the cover, squashed toward the globe's horizon,
// and scaled (`size` of the ball's). Restore when done.
function ballSpace(c, g, size) {
  'worklet'
  c.save()
  c.translate(g.x, g.y)
  if (g.facing < 0.999) {
    const deg = (g.ray * 180) / Math.PI
    c.rotate(deg, 0, 0)
    c.scale(g.facing, 1)
    c.rotate(-deg, 0, 0)
  }
  c.scale(g.r * size, g.r * size)
}

// each step's outline in a cover's own units (lib/coverShape.js): a rounded square, half-width 1
const OUTLINES = Array.from({ length: LEVELS }, (_, k) => Skia.RRectXY(Skia.XYWHRect(-1, -1, 2, 2), levelCorner(k), levelCorner(k)))

// One cover through its glass, in the shape `cs` (coverShape): a ball, a square tile a little
// smaller than the ball (so the honeycomb's rows stay clear of each other), or a step between,
// with the paint whose glass has that shape.
function drawCover(c, g, paints, cs) {
  'worklet'
  ballSpace(c, g, cs.fit)
  const base = (paints && paints[Math.min(cs.paint, paints.length - 1)]) || LOADING
  base.setAlphaf(g.opacity)
  if (cs.level < 0) c.drawCircle(0, 0, 1, base)
  else c.drawRRect(OUTLINES[cs.level], base)
  c.restore()
}

// The FAB's glass: a backdrop pass over what's drawn so far, clipped to the pill, frosted and
// filled in as the control panel's FAB tab says (`t`). On the globe it's the same glass, shrunk
// round the region dial's name in focus. `fade` takes it away while the player or the control
// panel is up.
//
// It runs in points, at the canvas's own scale: Skia carries only translation through a runtime
// image filter, so it frosts a 1× copy of what's behind, which the frost hides, and everything
// that sits on the glass is drawn over it.
function drawPill(c, rect, fade, t) {
  'worklet'
  const b = Skia.RuntimeShaderBuilder(glassPillEffect)
  b.setUniform('rect', [rect.x, rect.y, rect.width, rect.height])
  b.setUniform('bezel', [GLASS.pillBezel])
  b.setUniform('bend', [GLASS.pillBend])
  b.setUniform('aberration', [GLASS.pillAberration])
  b.setUniform('opacity', [t.fabOpacity])
  b.setUniform('fade', [fade])
  b.setUniform('unit', [1])
  const frost = t.fabFrost > 0 ? Skia.ImageFilter.MakeBlur(t.fabFrost, t.fabFrost, TileMode.Clamp, null) : null
  const glass = Skia.ImageFilter.MakeRuntimeShaderWithChildren(b, GLASS.pillBend + 2, ['frosted', 'sharp'], [frost, null])
  const box = Skia.XYWHRect(rect.x, rect.y, rect.width, rect.height)
  c.save()
  c.clipRRect(Skia.RRectXY(box, rect.height / 2, rect.height / 2), ClipOp.Intersect, true)
  c.saveLayer(undefined, box, glass)
  c.restore()
  c.restore()
}

// The region dial on the globe (RegionDial handles its touches): the names along the FAB's line,
// over the glass like the FAB's own label, the one at `pos` in the middle (in the glass) and its
// map neighbours on the bare surface either side, dimmer, fading out further off. `show` fades
// them in as the FAB turns into the dial. The swipe hint (the FAB tab's toggle) moves them `lean`
// pt with the finger, and brightens the neighbours by `touch` (0..1) while a finger is down.
const DIAL_INK = Skia.Paint()
DIAL_INK.setAntiAlias(true)
DIAL_INK.setColor(Skia.Color('white'))
function drawDial(c, cx, cy, pos, show, lean, touch) {
  'worklet'
  const here = stripX(DIAL_LAYOUT, pos)
  const mid = Math.round(pos)
  const dim = 0.42 + 0.3 * touch
  for (let k = mid - 3; k <= mid + 3; k++) {
    const dx = stripX(DIAL_LAYOUT, k) - here + lean
    const d = Math.abs(dx)
    const o = show * (dim + (1 - dim) * (1 - smoothstep(4, 56, d))) * (1 - smoothstep(GLASS.dialReach * 0.62, GLASS.dialReach, d))
    if (o < 0.01) continue
    DIAL_INK.setAlphaf(o)
    for (const line of DIAL_TEXT[nameAt(DIAL_LAYOUT, k)]) {
      c.drawTextBlob(line.blob, cx + dx - line.width / 2, cy + line.dy + 0.36 * DIAL_SIZE, DIAL_INK)
    }
  }
}

// The dial's focus glass, centred at (cx, cy): one size whatever's in it, the FAB's height and
// as wide as the widest name plus the FAB's own padding. The names slide through it.
function focusRect(cx, cy) {
  'worklet'
  const w = DIAL_INNER + 2 * FAB.paddingX
  return { x: cx - w / 2, y: cy - FAB.height / 2, width: w, height: FAB.height }
}

// The canvas's own ground: opaque, the app's background, so the glass always has something
// behind it to frost, even over the empty black below the globe.
const GROUND = Skia.Color(GRID.background)

// The map's region names (src/data/regions.generated.js), printed on the globe like a globe's
// country names: tracked capitals, bigger for bigger regions, with a soft dark halo. Each
// letter is its own outline, placed every frame through the same fisheye and globe as the
// covers, with the projection's local stretch and turn at that spot, so a name bends over the
// sphere, squashes toward the horizon and swings round as you spin it. Just the names: the
// map says where things are, not what you've played. They fade in as you zoom out and away
// toward the horizon, the board's wrap seam, the screen's edges, the FAB and the status bar.
const REF = 100 // pt: the size the letters' outlines are taken at; each frame scales them
const FONT_FAMILY = '.AppleSystemUIFont' // the iOS system font (SF); Skia falls back if it isn't found
const NAME_FONT = matchFont({ fontFamily: FONT_FAMILY, fontSize: REF, fontWeight: '700' })
const LABEL_H = 20 // pt: about a name's height with its halo, for keeping clear of the FAB
const INK = Skia.Paint()
INK.setAntiAlias(true)
INK.setColor(Skia.Color('white'))
const HALO = Skia.Paint()
HALO.setAntiAlias(true)
HALO.setColor(Skia.Color('black'))
HALO.setStyle(PaintStyle.Stroke)
HALO.setStrokeJoin(StrokeJoin.Round)
HALO.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 2, false))

function labelSize(cells) {
  return cells >= 28 ? 14 : cells >= 16 ? 13 : cells >= 8 ? 12 : 11
}

// A name as separate letter outlines (REF units), centred on its point: each letter's middle
// along the line and its outline drawn about it, `tracking` em apart, capitals centred on the
// line.
function letters(text, tracking) {
  const ids = NAME_FONT.getGlyphIDs(text)
  const widths = NAME_FONT.getGlyphWidths(ids)
  const gap = tracking * REF
  const width = widths.reduce((a, w) => a + w, 0) + gap * Math.max(0, widths.length - 1)
  const out = []
  let x = -width / 2
  Array.from(text).forEach((ch, i) => {
    const w = widths[i] ?? 0
    const path = ch === ' ' ? null : Skia.Path.MakeFromText(ch, -w / 2, 0.36 * REF, NAME_FONT)
    if (path) out.push({ x: x + w / 2, path })
    x += w + gap
  })
  return { out, width }
}

// every region's name, laid out once
const LABELS = REGIONS.map((region) => {
  const name = letters(region.name.toUpperCase(), 0.16)
  return { x: region.x, y: region.y, size: labelSize(region.cells.length), width: name.width, letters: name.out }
})

function drawLabels(c, labels, show, px, py, hide, view, t, zs, keepClear) {
  'worklet'
  const P = (t.focus + t.spacing) * zs.k
  const e = 0.04 // tiles: the step each letter's local stretch and turn is measured over
  for (const L of labels) {
    const at = pointGeometry(L.x, L.y, px, py, view, t, zs)
    if (at === null) continue
    const x = view.cx + at.sx
    const y = view.cy + at.sy
    const half = ((L.width / REF) * L.size) / 2
    let o = show * smoothstep(0.2, 0.5, at.facing) * at.seam * (1 - Math.min(1, hide * 2))
    o *= smoothstep(4, 18, Math.min(x - half, view.w - x - half)) // the screen's sides
    for (const r of keepClear) {
      const dx = Math.max(r.x - (x + half), x - half - (r.x + r.width), 0)
      const dy = Math.max(r.y - (y + LABEL_H / 2), y - LABEL_H / 2 - (r.y + r.height), 0)
      o *= smoothstep(0, 14, Math.max(dx, dy))
    }
    if (o < 0.01) continue
    const u = L.size / REF / P // tiles per outline unit: the name is `size` pt tall where it faces you
    const k = u / e
    // each letter's place, stretch and turn on the sphere, then the halos, then the letters
    const placed = []
    for (const g of L.letters) {
      const bx = L.x + g.x * u
      const by = L.y
      const p0 = pointGeometry(bx, by, px, py, view, t, zs)
      const pa = pointGeometry(bx + e, by, px, py, view, t, zs)
      const pb = pointGeometry(bx, by + e, px, py, view, t, zs)
      if (p0 === null || pa === null || pb === null) continue
      placed.push([
        [(pa.sx - p0.sx) * k, (pb.sx - p0.sx) * k, view.cx + p0.sx, (pa.sy - p0.sy) * k, (pb.sy - p0.sy) * k, view.cy + p0.sy, 0, 0, 1],
        g.path,
      ])
    }
    HALO.setAlphaf(0.75 * o)
    HALO.setStrokeWidth((3 * REF) / L.size)
    for (const [m, path] of placed) {
      c.save()
      c.concat(m)
      c.drawPath(path, HALO)
      c.restore()
    }
    INK.setAlphaf(0.86 * o)
    for (const [m, path] of placed) {
      c.save()
      c.concat(m)
      c.drawPath(path, INK)
      c.restore()
    }
  }
}

function ExploreGrid(props) {
  const { ref, initialAlbum, onFocus, onOpen, open, tuning, zoom, enabled } = props
  const { fabAway, fabPress, fabDX, fabDY, fabDial, dialPos, dialLean, dialTouch } = props
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const reduce = useReducedMotion()
  const view = useMemo(() => makeView(width, height), [width, height])
  const pill = fabRect(width, height, insets.bottom)
  // where region names must not sit: over the FAB, or under the status bar
  const keepClear = useMemo(
    () => [
      { x: pill.x - 8, y: pill.y - 8, width: pill.width + 16, height: pill.height + 16 },
      { x: 0, y: 0, width, height: insets.top + 6 },
    ],
    [width, height, insets.top, insets.bottom],
  )

  // Open centred on the initial album (the matching cell nearest the board's middle).
  // Chosen once, at mount.
  const start = useMemo(() => {
    const { col, row } = startCell(initialAlbum)
    return cellCentre(col, row, 1)
  }, [])
  const panX = useSharedValue(start.x) // tiles
  const panY = useSharedValue(start.y)
  const targetX = useSharedValue(start.x) // where the current glide/tap lands
  const targetY = useSharedValue(start.y)
  const lastX = useSharedValue(0) // the drag's previous translation, in points
  const lastY = useSharedValue(0)
  const zoomFrom = useSharedValue(1) // the pinch's starting zoom, unstretched
  const sliding = useSharedValue(false) // the running animation is a tapped cover sliding in
  const wasMoving = useSharedValue(false) // the current touch stopped a moving grid
  const wasSliding = useSharedValue(false) // ...and what it stopped was a tap-slide
  const activated = useSharedValue(false) // the current touch became a drag
  const tapped = useSharedValue(false) // the current touch was a tap that chose a cover
  const intro = useSharedValue(reduce ? INTRO_END : 0)
  // everything the covers need about the zoom, worked out once per frame for all of them
  const shape = useDerivedValue(() => zoomShape(zoom.get(), tuning.get()))

  // Where the cover showing `album` nearest the centre sits, exactly on the lattice (so a tap
  // reads it as the centre).
  const cellOf = (album) => {
    const near = nearestCellShowing(album, panX.get(), panY.get(), 1)
    const c = nearestCell(near.x, near.y, 1)
    return cellCentre(c.col, c.row, 1)
  }
  // A glide the app asked for (no finger on the grid): to (x, y) in tiles, starting at
  // `velocity` (tiles/s, if a swipe set it off), then `done(arrived)` (false if a touch on the
  // grid stopped it). A touch mid-way stops it like any glide.
  const glideTo = (x, y, spring, done, velocity) => {
    targetX.set(x)
    targetY.set(y)
    sliding.set(false)
    if (reduce) {
      cancelAnimation(panX)
      cancelAnimation(panY)
      panX.set(x)
      panY.set(y)
      done?.(true)
      return
    }
    const arrived = (finished) => {
      'worklet'
      if (done) scheduleOnRN(done, finished === true)
    }
    panX.set(withSpring(x, velocity ? { ...spring, velocity: velocity.x } : spring))
    panY.set(withSpring(y, velocity ? { ...spring, velocity: velocity.y } : spring, arrived))
  }
  useImperativeHandle(ref, () => ({
    // Jump (no animation) to the nearest cover of `album`: the player calls this on skip, so
    // the grid has moved to the new track by the time the player folds back into it.
    centreOn(album) {
      const p = cellOf(album)
      cancelAnimation(panX)
      cancelAnimation(panY)
      targetX.set(p.x)
      targetY.set(p.y)
      panX.set(p.x)
      panY.set(p.y)
    },
    // Turn the globe (or slide the grid) to the cover showing `album`, the short way round: the
    // region dial's pick.
    spinTo(album, done) {
      const p = cellOf(album)
      glideTo(p.x, p.y, SPIN, done)
    },
    // Dev: the same view, `n` whole laps of the board away (the pan runs on forever as you spin
    // the globe), to check nothing drawn depends on where the pan has got to.
    shiftLaps(n) {
      cancelAnimation(panX)
      targetX.set(targetX.get() + n * COLS)
      panX.set(panX.get() + n * COLS)
    },
    // Glide off somewhere else, a random distance away: sometimes the next patch over,
    // sometimes most of the way round the board. `swipe` ({ x, y }, pt) is the way a swipe on the
    // FAB went, and the board goes that way (shuffleTarget), setting off at the swipe's
    // `velocity` (pt/s); with no swipe (a tap) it goes any way at all.
    shuffle(swipe, velocity) {
      const r = SHUFFLE.near + Math.random() * (SHUFFLE.far - SHUFFLE.near)
      const p = shuffleTarget(targetX.get(), targetY.get(), swipe, r, SHUFFLE.spread, Math.random)
      const t = tuning.get()
      const P = (t.focus + t.spacing) * zoom.get() // pt per tile at the centre
      const v = (pt) => Math.max(-SHUFFLE.maxSpeed, Math.min(SHUFFLE.maxSpeed, -pt / P))
      const spring = { duration: SHUFFLE.ms + SHUFFLE.msPerTile * r, dampingRatio: 1, reduceMotion: ReduceMotion.Never }
      glideTo(p.x, p.y, spring, undefined, velocity ? { x: v(velocity.x), y: v(velocity.y) } : null)
    },
  }))

  // Radial intro once per launch, started when the covers on screen have loaded (or after
  // introWaitMs) so they don't pop in one by one while it plays.
  const introStarted = useRef(reduce)
  const startIntro = () => {
    if (introStarted.current) return
    introStarted.current = true
    intro.set(withTiming(INTRO_END, { duration: GRID.introMs, easing: Easing.bezier(0.23, 1, 0.32, 1) }))
  }
  useEffect(() => {
    const t = setTimeout(startIntro, GRID.introWaitMs)
    return () => clearTimeout(t)
  }, [])
  const onScreen = useMemo(() => {
    const albums = []
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (tileGeometry(col, row, start.x, start.y, INTRO_END, 0, view, TUNING, FLAT)) albums.push(albumForCell(col, row))
      }
    }
    return albums
  }, [])
  const paints = useCoverPaints(tuning, onScreen, startIntro)

  // The focused album changes → one call to the RN side (label + haptic), never per frame,
  // with which way the focus moved on the board, so the label can come in from that side.
  useAnimatedReaction(
    () => nearestCell(panX.get(), panY.get(), 1),
    (c, prev) => {
      if (prev === null || (c.col === prev.col && c.row === prev.row)) return
      const album = albumForCell(c.col, c.row)
      if (album !== albumForCell(prev.col, prev.row)) scheduleOnRN(onFocus, album, focusStep(prev, c))
    },
  )

  // The frame: every cover on screen through its glass ball (the one in focus last, over its
  // shadow), then the FAB's glass over them.
  const picture = useDerivedValue(() => {
    const t = tuning.get()
    const zs = shape.get()
    const px = panX.get()
    const py = panY.get()
    const it = intro.get()
    const hide = open.get()
    const hideCentre = smoothstep(0, HANDOFF, hide)
    const ps = paints.get()
    const cs = coverShape(ps.shape, zs.g) // the covers' shape at this zoom, for the paints there are
    const box = Skia.XYWHRect(0, 0, view.w, view.h)
    const rec = Skia.PictureRecorder()
    const c = rec.beginRecording(box)
    c.drawColor(GROUND)
    let top = null
    let topAlbum = 0
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const g = tileGeometry(col, row, px, py, it, hideCentre, view, t, zs)
        if (g === null) continue
        const album = albumForCell(col, row)
        if (g.centre) {
          top = g
          topAlbum = album
        } else drawCover(c, g, ps.list[album], cs)
      }
    }
    if (top !== null) {
      if (top.shadow > 0.001) {
        SHADOW.setAlphaf(top.shadow * top.opacity)
        if (cs.level >= 0) {
          const s = top.r * cs.fit * 0.95
          c.drawRRect(Skia.RRectXY(Skia.XYWHRect(top.x - s, top.y + 10 - s, 2 * s, 2 * s), s * cs.corner, s * cs.corner), SHADOW)
        } else c.drawCircle(top.x, top.y + 10, top.r * 0.95, SHADOW)
      }
      drawCover(c, top, ps.list[topAlbum], cs)
    }
    const show = 1 - smoothstep(EXPLORE.labelsAt, EXPLORE.labelsFrom, zoom.get())
    if (show > 0.01) drawLabels(c, LABELS, show, px, py, hide, view, t, zs, keepClear)
    const fade = (1 - Math.min(1, Math.max(0, hide * 2))) * (1 - fabAway.get())
    // One pane of glass: close up the FAB's pill, giving under the finger and leaning the way
    // it's swiped; on the globe it shrinks round the dial's name in focus, the dial's names
    // over it.
    const m = Math.min(1, Math.max(0, fabDial.get()))
    const cx = pill.x + pill.width / 2
    const cy = pill.y + pill.height / 2
    const k = 1 - (1 - FAB.pressScale) * fabPress.get()
    const big = {
      x: pill.x + fabDX.get() + (pill.width * (1 - k)) / 2,
      y: pill.y + fabDY.get() + (pill.height * (1 - k)) / 2,
      width: pill.width * k,
      height: pill.height * k,
    }
    const small = focusRect(cx, cy)
    const glass = {
      x: big.x + (small.x - big.x) * m,
      y: big.y + (small.y - big.y) * m,
      width: big.width + (small.width - big.width) * m,
      height: big.height + (small.height - big.height) * m,
    }
    if (glassPillEffect && fade > 0.004) drawPill(c, glass, fade, t)
    if (m > 0.01 && fade > 0.004) drawDial(c, cx, cy, dialPos.get(), fade * smoothstep(0.45, 1, m), dialLean.get(), dialTouch.get())
    return rec.finishRecordingAsPicture()
  })
  // While the player is up, the grid sinks back a little behind it.
  const backdrop = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, open.get()))
    return { opacity: 1 - 0.5 * t, transform: [{ scale: 1 - 0.06 * t }] }
  })

  // Built once per screen size: shared values are stable, so a re-render never swaps
  // the handlers mid-gesture. Finger movement is in points; divide by the live spacing at
  // the centre ((focus + spacing) × zoom) to get tiles.
  const gesture = useMemo(() => {
    const pitch = () => {
      'worklet'
      const t = tuning.get()
      return (t.focus + t.spacing) * zoom.get()
    }
    // On the globe a throw coasts longer, so a flick spins it.
    const glide = (vx, vy) => {
      'worklet'
      const throwSec = SNAP.throw * (1 + shape.get().g * (SNAP.globe - 1))
      const spring = { ...glideSpring(throwSec), reduceMotion: ReduceMotion.Never }
      const t = throwTarget(panX.get(), panY.get(), vx, vy, 1, throwSec)
      targetX.set(t.x)
      targetY.set(t.y)
      sliding.set(false)
      panX.set(withSpring(t.x, { ...spring, velocity: vx }))
      panY.set(withSpring(t.y, { ...spring, velocity: vy }))
    }
    // A tap at (x, y) on screen: undo the globe and the fisheye to find the cover under the
    // finger. The centre cover opens the player; any other cover slides to the centre.
    const tapAt = (x, y) => {
      'worklet'
      const flat = unproject(x - view.cx, y - view.cy, tuning.get(), shape.get())
      if (!flat) return // no cover drawn there
      const c = nearestCell(panX.get() + flat[0], panY.get() + flat[1], 1)
      const t = cellCentre(c.col, c.row, 1)
      const rest = TAP.restPx / pitch()
      if (Math.abs(t.x - panX.get()) < rest && Math.abs(t.y - panY.get()) < rest) {
        scheduleOnRN(onOpen)
        return
      }
      targetX.set(t.x)
      targetY.set(t.y)
      sliding.set(true)
      panX.set(reduce ? withTiming(t.x, TAP_TIMING) : withSpring(t.x, TAP.spring))
      panY.set(reduce ? withTiming(t.y, TAP_TIMING) : withSpring(t.y, TAP.spring))
    }

    const pan = Gesture.Pan()
      .enabled(enabled)
      .minDistance(TAP.slop)
      .onBegin(() => {
        'worklet'
        // a touch stops a moving grid where it is, like a scroll view
        const moving = isMoving(panX.get(), panY.get(), targetX.get(), targetY.get(), TAP.restPx / pitch())
        wasMoving.set(moving)
        wasSliding.set(moving && sliding.get())
        activated.set(false)
        tapped.set(false)
        cancelAnimation(panX)
        cancelAnimation(panY)
        // too close to landing to see: finish the landing exactly, so the grid rests dead centre
        if (!moving) {
          panX.set(targetX.get())
          panY.set(targetY.get())
        }
      })
      .onStart(() => {
        'worklet'
        activated.set(true)
        lastX.set(0)
        lastY.set(0)
      })
      .onUpdate((e) => {
        'worklet'
        const P = pitch()
        panX.set(dragPan(panX.get(), e.translationX, lastX.get(), P))
        panY.set(dragPan(panY.get(), e.translationY, lastY.get(), P))
        lastX.set(e.translationX)
        lastY.set(e.translationY)
      })
      .onEnd((e, success) => {
        'worklet'
        // pan moves opposite to the finger, so its velocity is the finger's, negated
        const P = pitch()
        glide(success ? -e.velocityX / P : 0, success ? -e.velocityY / P : 0)
      })
      .onFinalize(() => {
        'worklet'
        if (settlesAfterTouch(activated.get(), wasMoving.get(), tapped.get())) glide(0, 0)
      })

    const tap = Gesture.Tap()
      .enabled(enabled)
      .maxDuration(TAP.maxMs)
      .maxDistance(TAP.slop)
      .onEnd((e, success) => {
        'worklet'
        if (!success || !tapSelects(wasMoving.get(), wasSliding.get())) return
        tapped.set(true)
        tapAt(e.x, e.y)
      })

    // Zooms about the screen centre, where the cover in focus always is. Past either end it
    // stretches with resistance and springs back on release; let go near 1× and it settles on
    // exactly 1×. Runs alongside the pan, so two fingers can zoom and drag at once.
    const pinch = Gesture.Pinch()
      .enabled(enabled)
      .onStart(() => {
        'worklet'
        cancelAnimation(zoom)
        zoomFrom.set(unstretchZoom(zoom.get()))
      })
      .onUpdate((e) => {
        'worklet'
        zoom.set(stretchZoom(zoomFrom.get() * e.scale))
      })
      .onEnd(() => {
        'worklet'
        zoom.set(withSpring(settleZoom(zoom.get()), ZOOM_SPRING))
      })

    return Gesture.Simultaneous(pinch, Gesture.Race(pan, tap))
  }, [view, reduce, enabled, onOpen])

  return (
    <View style={styles.area}>
      <GestureDetector gesture={gesture}>
        <Animated.View style={[styles.area, backdrop]}>
          <Canvas style={StyleSheet.absoluteFill}>
            <Picture picture={picture} />
          </Canvas>
        </Animated.View>
      </GestureDetector>
    </View>
  )
}

export default memo(ExploreGrid)

const styles = StyleSheet.create({
  area: { ...StyleSheet.absoluteFill, backgroundColor: GRID.background, overflow: 'hidden' },
})
