// One frame, drawn into a picture on the UI thread: the ground, the two shelves of envelopes with
// a caption under each, the envelope being thrown away, and the email in focus opening into a
// sheet, read, and put away again (lib/sheetMotion.js, the studio's Open & close):
//
// Open: the envelope turns over on its shelf, its flap swinging open as its back comes round, then
// drops away off the bottom of the screen; the letter, left in the middle, comes toward you and
// springs open like an accordion into a sheet. Read: the page slides up as a whole. Close (a pull
// down from its top): it folds back into the middle as the envelope comes up below it, floating
// clear, then slides up round it and turns back over onto its shelf.
//
// Everything here is a worklet, and every helper is declared above whatever calls it: a worklet
// captures the functions it calls when it's defined (src/worklet-order.test.mjs checks this).

import { BlendMode, BlurStyle, Skia, TileMode } from '@shopify/react-native-skia'
import { CURL, CYLINDER, LETTER, PAPER, SCENE, SHELF, SWIPE } from '../config.js'
import { facesViewer, mapPoint, mul3, pieceMatrix, pieceMatrixY, pieceW, planeMatrix, screenTurn } from '../lib/homography.js'
import { brightness, paintOrder } from '../lib/fold.js'
import { cascadeEye, loopDistance, phoneShelf, shelfCapacity, shelfPose, wrap } from '../lib/shelf.js'
import { blendPose, curledStrips, drumBlend, drumScale, stackPose, stackReach } from '../lib/cylinder.js'
import { PANEL, layoutSheetView, sheetShade } from '../lib/sheetFold.js'
import { readingShade } from '../lib/scrollFold.js'
import { reducedPose, sheetBackPose, sheetClosePose, sheetInPocket, sheetLayout, sheetOpenPose, sheetOpens, sheetOutPose, sheetPose, turnOf } from '../lib/sheetMotion.js'
import { drawShred } from './shred.js'
import { flapStrips } from '../lib/flapBend.js'
import { boundsOf, frostUnder, planeOutline, stripOutline } from '../lib/frost.js'

const W = PAPER.width
const DEG = Math.PI / 180
const THICK = 3 // pt: an envelope with its letter inside, seen edge-on
const CAPTION_BELOW = 7 // pt from an envelope's foot to its caption

/** What the shelf is doing. */
// BACK: turned over where it sits (turning, or turning back), its flap to lift
export const PHASE = { SHELF: 0, OPENING: 1, SHEET: 2, CLOSING: 3, BACK: 4 }

function smooth(e0, e1, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

// A grey, clamped: on the phone a colour channel past 1 wraps round to black instead of
// saturating (a crease's highlight is a touch over 1), so every shade is held to [0, 1].
function grey(v, a) {
  'worklet'
  const g = Math.min(1, Math.max(0, v))
  return Skia.Color([g, g, g, a === undefined ? 1 : a])
}

// A baked piece of paper (render/art.js): its image, times the light of its folds (`geom`, a
// gradient) and an overall shade. Modulate keeps the image's own alpha (a deckled edge).
function bakedPaint(image, geom, shade, alpha) {
  'worklet'
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(geom ? Skia.Shader.MakeBlend(BlendMode.Modulate, image, geom) : image)
  if (shade < 0.999) p.setColorFilter(Skia.ColorFilter.MakeBlend(grey(Math.max(0, shade)), BlendMode.Modulate))
  if (alpha < 1) p.setAlphaf(alpha)
  return p
}

// the light mode's ground, as rgb (config.js SCENE.groundLight)
const LIGHT_GROUND = [0.925, 0.925, 0.914]

// A shelved envelope's paint: lit by `shade`, and `dim` with distance — on the dark ground it
// falls into the dark; on the light one it fades into the light, as far things do.
function shelfPaint(image, shade, dim, onLight) {
  'worklet'
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(image)
  if (onLight) {
    const k = shade * dim
    const g = 1 - dim
    p.setColorFilter(Skia.ColorFilter.MakeMatrix([k, 0, 0, 0, LIGHT_GROUND[0] * g, 0, k, 0, 0, LIGHT_GROUND[1] * g, 0, 0, k, 0, LIGHT_GROUND[2] * g, 0, 0, 0, 1, 0]))
  } else if (shade * dim < 0.999) p.setColorFilter(Skia.ColorFilter.MakeBlend(grey(shade * dim), BlendMode.Modulate))
  return p
}

function drawPiece(c, m, shader, w, h, shade, alpha) {
  'worklet'
  if (!shader || alpha <= 0.003) return
  c.save()
  c.concat(m)
  c.drawRect(Skia.XYWHRect(0, 0, w, h), bakedPaint(shader, null, shade, alpha))
  c.restore()
}

// A soft shadow under a piece: its quad on screen (corners), dropped `dy` and blurred.
function castShadow(c, q, dy, sigma, alpha) {
  'worklet'
  if (alpha < 0.01) return
  const pb = Skia.PathBuilder.Make()
  pb.moveTo(q[0].x, q[0].y + dy)
  for (let k = 1; k < q.length; k++) pb.lineTo(q[k].x, q[k].y + dy)
  pb.close()
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color([0, 0, 0, alpha]))
  p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true))
  c.drawPath(pb.build(), p)
}

function quadOf(m, w, h) {
  'worklet'
  return [mapPoint(m, 0, 0), mapPoint(m, w, 0), mapPoint(m, w, h), mapPoint(m, 0, h)]
}

// The light on an envelope turning about its vertical middle (side 1: its front).
function turnShade(side, psi, t) {
  'worklet'
  const lz = Math.cos(t.letterLight * DEG)
  const flat = t.ambient + (1 - t.ambient) * lz
  return Math.min(1, (t.ambient + (1 - t.ambient) * Math.max(0, side * Math.cos(psi)) * lz) / flat)
}

// --- the shelves ---------------------------------------------------------------------------------

/**
 * The shelf's geometry for a frame: balanced about the middle of the screen (lib/shelf.js); and,
 * turning to another category (S.zoom, 0 … 1), how far it's become the drum (w), how small the
 * view is (k) and how far round from the focus a card can show (reach).
 */
export function shelfFrame(S, recede) {
  'worklet'
  const t = S.tuning
  const n = S.order.length
  const card = S.art.card
  const cap = shelfCapacity(n, t.visible, SHELF.loop)
  const g = phoneShelf(S.view, t, card.h, true, cap.visible, recede)
  // left edges on a whole device pixel, so an envelope (and the letter) at rest is sampled 1:1
  const x0 = Math.round((S.view.cx - card.w / 2) * S.view.dpr) / S.view.dpr
  const lx0 = Math.round((S.view.cx - W / 2) * S.view.dpr) / S.view.dpr
  const zoom = S.zoom || 0
  const w = zoom > 1e-4 ? drumBlend(zoom) : 0
  const k = w > 0 ? drumScale(zoom, CYLINDER.scale) : 1
  const rest = cap.visible + 1.05
  const reach = w > 0 ? Math.max(rest, Math.min(stackReach(CYLINDER), cap.loop ? n / 2 : n)) : rest
  return { n, cap, frame: g.frame, params: g.params, x0, lx0, cw: card.w, ch: card.h, w, k, reach, rest }
}

/**
 * Every card that could be on screen: its index, id, place, pose and piece matrix. Turning to
 * another category, each is on its way from its place on the shelf to its place on the drum
 * (lib/cylinder.js); one past the shelf's ends comes in from there, unseen.
 */
export function shelfCards(S, F) {
  'worklet'
  const out = []
  const shifts = S.shifts
  for (let i = 0; i < F.n; i++) {
    const id = S.order[i]
    const d = loopDistance(i, S.s, F.n, F.cap.loop) + (shifts[id] || 0) * S.gap
    if (Math.abs(d) > F.reach) continue
    let pose
    if (F.w > 0) {
      const past = Math.abs(d) > F.rest
      const onShelf = shelfPose(past ? Math.sign(d) * F.rest : d, F.ch, F.frame, F.params)
      if (past) onShelf.opacity = 0
      pose = blendPose(onShelf, stackPose(d, F.ch, F.frame, F.params, CYLINDER), F.w, F.ch)
    } else pose = shelfPose(d, F.ch, F.frame, F.params)
    const m = pieceMatrix(F.x0, pose.y0, pose.z0, pose.theta, 0, S.view.cx, pose.eyeY, F.params.perspective)
    out.push({ i, id, d, pose, m, w: F.cw, h: F.ch })
  }
  return out
}

/**
 * The cards in the order they're painted, back to front: the top shelf far to near, then (the
 * bottom shelf arranged like the top, each lower card in front) the rest by depth along the bottom
 * shelf's eye rays (fold.js paintOrder: exact for flat pieces turned about x, seen from one eye).
 */
export function shelfPaintOrder(F, cards) {
  'worklet'
  // turning as a stack (the shelves closed up and bent round the drum): the furthest first, and
  // of two as far, the higher (each lower card in front, as on the shelves)
  if (F.w > 0.02) {
    const sorted = cards.slice()
    const depth = (cd) => cd.pose.z0 + 0.5 * cd.h * Math.sin(cd.pose.theta)
    sorted.sort((a, b) => depth(a) - depth(b) || a.d - b.d)
    return sorted
  }
  const back = []
  const front = []
  for (let k = 0; k < cards.length; k++) (cards[k].d <= -1 ? back : front).push(cards[k])
  back.sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
  const strips = new Array(front.length)
  for (let k = 0; k < front.length; k++) {
    const p = front[k].pose
    strips[k] = { va: 0, vb: front[k].h, y0: p.y0, z0: p.z0, theta: p.theta, k: 1 }
  }
  // (on the drum, every card is seen from the one eye in the middle of the screen)
  const eye = cascadeEye(F.frame, F.params)
  const order = paintOrder(strips, F.w > 0 ? eye + (F.frame.centre - eye) * F.w : eye, F.params.perspective)
  for (let k = 0; k < order.length; k++) back.push(front[order[k]])
  return back
}

/** Is the screen point (x, y) inside a card's projected rectangle? */
export function hitCard(card, x, y) {
  'worklet'
  const q = [mapPoint(card.m, 0, 0), mapPoint(card.m, card.w, 0), mapPoint(card.m, card.w, card.h), mapPoint(card.m, 0, card.h)]
  let sign = 0
  for (let k = 0; k < 4; k++) {
    const a = q[k]
    const b = q[(k + 1) % 4]
    const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
    if (Math.abs(cross) < 1e-9) continue
    const sg = cross > 0 ? 1 : -1
    if (sign === 0) sign = sg
    else if (sg !== sign) return false
  }
  return true
}

/** The focus position s as a card index. */
export function focusIndex(s, n, loop) {
  'worklet'
  if (n <= 0) return -1
  const r = Math.round(s)
  return loop ? wrap(r, n) : Math.min(n - 1, Math.max(0, r))
}

// An edge of an envelope: the paper turning round from its front to its back over the letter
// inside, rounded like a tube — lit fullest in its middle, rolling into shade toward both rims.
function drawEdgeStrip(c, m, w, rgb, shade, toward) {
  'worklet'
  c.save()
  c.concat(m)
  const rr = Skia.RRectXY(Skia.XYWHRect(0, 0, w, THICK), Math.min(4.5, w / 2), THICK / 2)
  const p = Skia.Paint()
  p.setAntiAlias(true)
  const k = Math.max(0, shade)
  // (`toward`: [ground rgb, how far into it] on the light ground)
  const g = toward ? toward[1] : 0
  const G = toward ? toward[0] : rgb
  p.setColor(Skia.Color([Math.min(1, rgb[0] * k * (1 - g) + G[0] * g), Math.min(1, rgb[1] * k * (1 - g) + G[1] * g), Math.min(1, rgb[2] * k * (1 - g) + G[2] * g), 1]))
  c.drawRRect(rr, p)
  const roll = Skia.Paint()
  roll.setAntiAlias(true)
  roll.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: 0, y: THICK },
      [Skia.Color([0, 0, 0, 0.2]), Skia.Color([0, 0, 0, 0.04]), Skia.Color([1, 1, 1, 0.07]), Skia.Color([0, 0, 0, 0.03]), Skia.Color([0, 0, 0, 0.24])],
      [0, 0.28, 0.48, 0.7, 1],
      TileMode.Clamp,
    ),
  )
  c.drawRRect(rr, roll)
  c.restore()
}

// A shelved envelope's edges: the strip back from its top (at the hinge) or its foot, whichever the
// eye can see. Back from the face is straight through it, heading θ − 90°.
function drawCardEdges(c, card, x0, eyeX, P, light, dim, rgb, onLight, tip) {
  'worklet'
  const pose = card.pose
  for (let k = 0; k < 2; k++) {
    // (its free end where the curl has taken it)
    const th = k === 1 && tip ? tip.theta : pose.theta
    const phi = Math.atan2(-Math.cos(th), Math.sin(th))
    const ey = k === 0 ? pose.y0 : tip ? tip.y : pose.y0 + card.h * Math.cos(th)
    const ez = k === 0 ? pose.z0 : tip ? tip.z : pose.z0 + card.h * Math.sin(th)
    const side = k === 0 ? -1 : 1
    const m = pieceMatrix(x0, ey, ez, phi, 0, eyeX, pose.eyeY, P)
    if (facesViewer(m, 0) !== side > 0) continue
    const lit = brightness(th + (side > 0 ? -1 : 1) * (Math.PI / 2), 1, light)
    if (onLight) drawEdgeStrip(c, m, card.w, rgb, 0.86 + 0.14 * lit, [LIGHT_GROUND, 1 - dim])
    else drawEdgeStrip(c, m, card.w, rgb, lit * dim)
  }
}

// The caption under an envelope, set in the envelope's own plane at its foot (so it follows it).
function drawCaption(c, shader, m, w, h, capH, alpha, onLight) {
  'worklet'
  if (!shader || alpha < 0.01) return
  const a = mapPoint(m, 0, h)
  const b = mapPoint(m, w, h)
  const k = (b.x - a.x) / w
  c.save()
  c.translate(a.x + 2 * k, a.y + CAPTION_BELOW * k)
  c.scale(k, k)
  const p = bakedPaint(shader, null, 1, alpha)
  // (baked white: on the light ground, the same words in near-black)
  if (onLight) p.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color([0.09, 0.09, 0.1, 1]), BlendMode.SrcIn))
  c.drawRect(Skia.XYWHRect(0, 0, w, capH), p)
  c.restore()
}

// The shelves, back to front, the card `skip` left out (it's opening, or being thrown); lightly
// blurred and dimmed while a letter is open. Turning to another category, the whole of it zoomed
// out about the middle of the screen (F.k) as it becomes the drum (F.w): no captions or shadow there.
function drawShelves(c, S, F, cards, recede, skip) {
  'worklet'
  const t = S.tuning
  const light = { tilt: t.lightTilt, ambient: t.ambient }
  const ordered = shelfPaintOrder(F, cards)
  if (recede > 0.01) {
    const layer = Skia.Paint()
    layer.setImageFilter(Skia.ImageFilter.MakeBlur(2.4 * recede, 2.4 * recede, TileMode.Decal, null))
    c.saveLayer(layer)
  }
  const zoomed = F.k < 0.9999
  if (zoomed) {
    c.save()
    c.translate(S.view.cx, S.view.cy)
    c.scale(F.k, F.k)
    c.translate(-S.view.cx, -S.view.cy)
  }
  const onDrum = 1 - smooth(0, 0.4, F.w)
  const capFade = Math.max(0, 1 - 1.6 * recede) * onDrum
  const onLight = S.theme === 'light'
  // the room under each envelope, down to the next one's top edge on screen: a caption shows
  // only where it fits (a shelf packed tight shows its envelopes, not words over them)
  const capH = S.art.captionH
  const tops = new Array(cards.length)
  const bottoms = new Array(cards.length)
  for (let k = 0; k < cards.length; k++) {
    tops[k] = mapPoint(cards[k].m, cards[k].w / 2, 0).y
    bottoms[k] = mapPoint(cards[k].m, cards[k].w / 2, cards[k].h).y
  }
  const roomUnder = (card) => {
    let j = -1
    for (let k = 0; k < cards.length; k++) if (cards[k].id === card.id) j = k
    if (j < 0) return 1e9
    let room = 1e9
    for (let k = 0; k < cards.length; k++) {
      if (k === j || cards[k].id === skip) continue
      if (tops[k] > tops[j] + 0.5) room = Math.min(room, tops[k] - bottoms[j])
    }
    return room
  }
  for (let k = 0; k < ordered.length; k++) {
    const card = ordered[k]
    if (card.id === skip) continue
    const p = card.pose
    let dim = (1 - 0.045 * p.place) * p.opacity * (1 - 0.62 * recede)
    // a card rising past the top shelf, under the status bar, fades out (where it is on screen); and
    // one sinking past the bottom shelf fades before it reaches the dial at the foot of the screen
    const top = S.view.cy + (mapPoint(card.m, card.w / 2, 0).y - S.view.cy) * F.k
    dim *= smooth(S.view.insetTop - 18, S.view.insetTop + SCENE.islandFade - 18, top)
    if (S.view.footer) {
      const foot = S.view.h - S.view.footer
      dim *= 1 - smooth(foot - 44, foot - 8, top)
    }
    if (dim < 0.004) continue
    // lit as it's turned (on the light ground, more gently: the room's light reaches round it)
    const lit = brightness(p.theta, 1, light)
    const shade = onLight ? 0.86 + 0.14 * lit : lit
    const edge = S.art.edges[card.id]
    // the one in focus, its shadow soft under it (it fades as it leaves)
    if (p.place < 1) castShadow(c, quadOf(card.m, card.w, card.h), 12, 15, (onLight ? 0.3 : 0.6) * (1 - smooth(0, 1, p.place)) * (1 - recede) * onDrum)
    // curling in the air as the shelf moves (S.shelfCurl, on a spring: lib/cylinder.js curledStrips), each
    // envelope a little its own
    const amp = (S.shelfCurl || 0) * (0.82 + 0.36 * ((card.i * 0.618) % 1))
    const curl = Math.abs(amp) > 0.004 ? curledStrips(p, card.h, amp, CURL.bend * DEG, CURL.strips, -88 * DEG, 70 * DEG) : null
    if (Math.abs(card.d) > 0.02 && edge) drawCardEdges(c, card, F.x0, S.view.cx, F.params.perspective, light, dim, edge, onLight, curl && curl.tip)
    const face = S.art.faces[card.id]
    let footM = card.m
    if (face && !curl) {
      c.save()
      c.concat(card.m)
      c.drawRect(Skia.XYWHRect(0, 0, card.w, card.h), shelfPaint(face, shade, dim, onLight))
      c.restore()
    } else if (face) {
      const P = F.params.perspective
      const n = curl.strips.length
      // its light along it as one gradient in its own (u, v), so the strips' shading flows without
      // steps (on the light ground, each strip its own: it fades toward the ground there)
      let paint = null
      if (!onLight) {
        const colors = new Array(n)
        const stops = new Array(n)
        for (let j = 0; j < n; j++) {
          const st = curl.strips[j]
          colors[j] = grey(brightness(st.theta, 1, light) * dim)
          stops[j] = (st.va + st.vb) / 2 / card.h
        }
        const grad = Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: card.h }, colors, stops, TileMode.Clamp)
        paint = Skia.Paint()
        paint.setAntiAlias(true)
        paint.setShader(Skia.Shader.MakeBlend(BlendMode.Modulate, face, grad))
      }
      for (let j = 0; j < n; j++) {
        const st = curl.strips[j]
        const m = pieceMatrix(F.x0, st.y0, st.z0, st.theta, st.va, S.view.cx, p.eyeY, P)
        if (j === n - 1) footM = m
        // each strip reaches a hair into its neighbours, so no seam shows between them
        const va = j === 0 ? st.va : st.va - 0.6
        const vb = j === n - 1 ? st.vb : st.vb + 0.6
        c.save()
        c.concat(m)
        c.drawRect(Skia.XYWHRect(0, va, card.w, vb - va), paint || shelfPaint(face, 0.86 + 0.14 * brightness(st.theta, 1, light), dim, true))
        c.restore()
      }
    }
    // a caption under a shelved envelope only: the one in focus says it on its face, and one
    // travelling to or from the middle fades, so its words never cross the envelopes around it
    const capA = capFade * dim * smooth(0.5, 0.95, p.place)
    // (it shows only where the whole of it fits, its gap below the envelope too, both drawn at the
    // scale the envelope's foot is seen at)
    if (capA > 0.01) {
      const foot = (mapPoint(footM, card.w, card.h).x - mapPoint(footM, 0, card.h).x) / card.w
      const need = (CAPTION_BELOW + capH) * foot
      drawCaption(c, S.art.captions[card.id], footM, card.w, card.h, capH, capA * smooth(need * 0.82, need * 1.0, roomUnder(card)), onLight)
    }
  }
  if (zoomed) c.restore()
  if (recede > 0.01) c.restore()
}

// --- the email in focus: its sheet --------------------------------------------------------------

/** Where the open and close puts things, for the email in focus (lib/sheetMotion.js). */
export function focusLayout(view, art, focus) {
  'worklet'
  if (!focus || !art) return null
  return sheetLayout({ w: view.w, h: view.h, cy: view.cy, P: LETTER.perspective }, { w: art.card.w, h: art.card.h, tip: focus.tip }, W, focus.height, focus.contentEnd)
}

/** The pose for this frame: turned over, opening, open (scrolled, or pulled down), or closing. */
export function posed(S, lay) {
  'worklet'
  if (S.phase === PHASE.BACK) return sheetBackPose(lay, turnOf(S.turnMs || 0), S.flap || 0)
  if (S.phase === PHASE.OPENING) {
    if (S.reduce) return reducedPose(lay, true, S.openMs)
    // opened by lifting its flap, turned over; or straight from the shelf
    return S.outFlap >= 0 ? sheetOutPose(S.openMs, lay, S.outFlap) : sheetOpenPose(S.openMs, lay)
  }
  if (S.phase === PHASE.SHEET) return S.closeMs > 0.5 && !S.reduce ? sheetClosePose(S.closeMs, lay) : sheetPose(lay, S.u)
  if (S.phase === PHASE.CLOSING) return S.reduce ? reducedPose(lay, false, S.closeMs) : sheetClosePose(S.closeMs, lay)
  return null
}

// The letter: the window's panels folded, folding or open (and scrolled), in 3D where the pose has
// it, each strip through its own perspective, back to front. Its front is the email; its back,
// plain paper.
function drawSheetLetter(c, S, F, focus, lay, pose) {
  'worklet'
  const t = S.tuning
  const P = LETTER.perspective
  const L2 = focus.height
  const ex = S.view.cx
  const ey = S.view.cy
  const layout = layoutSheetView(L2, { u: pose.u || 0, opens: sheetOpens(lay, pose.fold), soft: t.crease, flex: S.flex || 0, curl: S.curl || 0 })
  // the panel the rest fold onto is where the pose has the letter
  const dy = pose.letterY - layout.anchor * PANEL
  const n = layout.strips.length
  const strips = new Array(n)
  for (let i = 0; i < n; i++) {
    const s = layout.strips[i]
    strips[i] = { va: s.va, vb: s.vb, y0: s.y0 + dy, z0: s.z0 + pose.letterZ, theta: s.theta, k: s.k }
  }
  const light = { tilt: t.letterLight, ambient: t.ambient, memory: t.memory, memoryWidth: t.memoryWidth, creaseShadow: t.creaseShadow }
  const front = layout.shut > 0 ? sheetShade(layout, L2, 1, light) : readingShade(layout.strips, L2, light, PANEL)
  const back = sheetShade(layout, L2, -1, light)
  const grad = (st) => {
    const colors = new Array(st.val.length)
    for (let i = 0; i < st.val.length; i++) colors[i] = grey(st.val[i])
    return Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: L2 }, colors, st.pos, TileMode.Clamp)
  }
  const pf = bakedPaint(focus.front, grad(front), 1, 1)
  const pb = bakedPaint(focus.back, grad(back), 1, 1)
  const last = n - 1
  const order = paintOrder(strips, ey, P)
  // its shadow, soft under the whole of it, on the shelves fallen back behind
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const s = strips[i]
    if (pieceW(s.z0, s.theta, s.va, s.va, P, s.k) < 0.15 || pieceW(s.z0, s.theta, s.va, s.vb, P, s.k) < 0.15) continue
    const m = pieceMatrix(F.lx0, s.y0, s.z0, s.theta, s.va, ex, ey, P, s.k)
    const q = [mapPoint(m, 0, s.va), mapPoint(m, W, s.va), mapPoint(m, W, s.vb), mapPoint(m, 0, s.vb)]
    for (let k = 0; k < 4; k++) {
      x0 = Math.min(x0, q[k].x)
      x1 = Math.max(x1, q[k].x)
      y0 = Math.min(y0, q[k].y)
      y1 = Math.max(y1, q[k].y)
    }
  }
  if (x1 > x0) castShadow(c, [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], 8, 16, (S.theme === 'light' ? 0.26 : 0.5) * (pose.letterAlpha ?? 1))
  for (let k = 0; k < order.length; k++) {
    const i = order[k]
    const s = strips[i]
    if (pieceW(s.z0, s.theta, s.va, s.va, P, s.k) < 0.15 || pieceW(s.z0, s.theta, s.va, s.vb, P, s.k) < 0.15) continue
    const m = pieceMatrix(F.lx0, s.y0, s.z0, s.theta, s.va, ex, ey, P, s.k)
    // each strip reaches a hair into its neighbours, so their anti-aliased edges leave no seam
    const reach = Math.min(0.6, 0.5 * (s.vb - s.va))
    const va = i === 0 ? s.va : s.va - reach
    const vb = i === last ? s.vb : s.vb + reach
    c.save()
    c.concat(m)
    c.drawRect(Skia.XYWHRect(0, va, W, vb - va), facesViewer(m, s.va) ? pf : pb)
    c.restore()
  }
}

// The envelope turning about its vertical middle, or dropping: its side edges as it turns, its top
// as it falls below the eye (each edge a strip THICK deep, back from the face).
function drawTurningEdges(c, x0, top, z, psi, ew, eh, ex, ey, P, t, rgb) {
  'worklet'
  const cs = Math.cos(psi)
  const sn = Math.sin(psi)
  const hw = ew / 2
  const cxe = x0 + hw
  const nf = [-sn, 0, cs]
  const back = [sn, 0, -cs]
  const half = THICK / 2
  const lz = Math.cos(t.letterLight * DEG)
  const ly = -Math.sin(t.letterLight * DEG)
  const corner = (u, v) => [cxe + (u - hw) * cs + half * nf[0], top + v, z + (u - hw) * sn + half * nf[2]]
  const faces = [
    [corner(0, 0), back, [0, 1, 0], eh, [-cs, 0, -sn]],
    [corner(ew, 0), back, [0, 1, 0], eh, [cs, 0, sn]],
    [corner(0, 0), [cs, 0, sn], back, ew, [0, -1, 0]],
    [corner(0, eh), [cs, 0, sn], back, ew, [0, 1, 0]],
  ]
  for (let k = 0; k < faces.length; k++) {
    const [o, a, b, len, nrm] = faces[k]
    const toEye = [ex - o[0], ey - o[1], P - o[2]]
    if (nrm[0] * toEye[0] + nrm[1] * toEye[1] + nrm[2] * toEye[2] <= 0.5) continue
    const along = len === eh ? b : a
    const thick = len === eh ? a : b
    const lit = Math.min(1.05, (t.ambient + (1 - t.ambient) * Math.max(0, nrm[1] * ly + nrm[2] * lz)) / (t.ambient + (1 - t.ambient) * lz))
    drawEdgeStrip(c, planeMatrix(o, along, thick, ex, ey, P), len, rgb, lit)
  }
}

// One strip of the flap: its layer's band from s0 to s1 (along it, from the crease), through its
// own plane, reaching a hair into its neighbours so their anti-aliased edges leave no seam. A
// see-through stock (glassine) can't overlap — drawn twice, it would show denser in bands — so
// its strips tile exactly instead: edge to edge, unblended, each bit of it drawn once.
function drawFlapStrip(c, m, shader, w, s0, s1, shade, exact) {
  'worklet'
  if (!shader) return
  const reach = exact ? 0 : Math.min(0.6, 0.5 * (s1 - s0))
  const p = bakedPaint(shader, null, shade, 1)
  if (exact) p.setAntiAlias(false)
  c.save()
  c.concat(m)
  c.drawRect(Skia.XYWHRect(0, s0 - reach, w, s1 - s0 + 2 * reach), p)
  c.restore()
}

// How far a see-through envelope's paper blurs what's under one layer of it, on screen: the
// panel's Frost (pt) times its stock's haze, foreshortened as its back is (`mb`, measured at its
// middle), and its bounds on screen, the furthest the blur may sample from (so the ground round
// the envelope never seeps in at its edges). Null for opaque stock, or with Frost at 0.
function envelopeFrost(focus, frost, mb, ew, eh) {
  'worklet'
  const fr = focus.frost
  if (!fr || !(frost > 0)) return null
  const k = frost * fr.haze
  const o = mapPoint(mb, ew / 2, eh / 2)
  const du = mapPoint(mb, ew / 2 + 1, eh / 2)
  const dv = mapPoint(mb, ew / 2, eh / 2 + 1)
  return { sx: k * Math.hypot(du.x - o.x, du.y - o.y), sy: k * Math.hypot(dv.x - o.x, dv.y - o.y), crop: boundsOf(Skia, quadOf(mb, ew, eh), 0.5) }
}

// The envelope in focus, turning and travelling, with its letter between its layers.
function drawSheetEnvelope(c, S, F, focus, lay, pose) {
  'worklet'
  const t = S.tuning
  const P = LETTER.perspective
  const ex = S.view.cx
  const ey = S.view.cy
  const ew = F.cw
  const eh = F.ch
  const env = focus.env
  const top = pose.envTop
  const z = pose.envZ
  const psi = Math.PI * pose.turn
  const inPocket = !pose.reduced && sheetInPocket(lay, pose)
  const turning = pose.turn < 0.999
  // its shadow, soft under it as it turns and travels
  castShadow(c, quadOf(pieceMatrixY(F.x0, top, z, psi, ew, ex, ey, P), ew, eh), 14, 16, S.theme === 'light' ? 0.28 : 0.5)
  drawTurningEdges(c, F.x0, top, z, psi, ew, eh, ex, ey, P, t, focus.edge)
  if (psi <= Math.PI / 2) {
    // its front toward you: one piece, turning about its vertical middle
    drawPiece(c, pieceMatrixY(F.x0, top, z, psi, ew, ex, ey, P), S.art.faces[focus.id], ew, eh, turnShade(1, psi, t), 1)
    return
  }
  // its back toward you: each layer on its own, the flap swinging on its fold as it turns
  const cs = Math.cos(psi)
  const sn = Math.sin(psi)
  const half = ew / 2
  const a = [-cs, 0, -sn]
  const b = [0, 1, 0]
  const n = [sn, 0, -cs]
  const o = [F.x0 + half + half * cs, top, z + half * sn]
  const mb = planeMatrix(o, a, b, ex, ey, P)
  const theta = Math.PI * pose.flap
  const shadeBack = turnShade(-1, psi, t)
  const flapLight = { tilt: t.letterLight, ambient: t.ambient }
  // The flap, as paper (lib/flapBend.js): in strips from its crease, each turned its own way, each
  // laid on from where the last ended. Where its root lies over the back (its outside toward you)
  // it sits a hair proud of it, as it always has, its crease the envelope's own top edge; once its
  // root stands beyond the back's top edge (its inside toward you), its crease tucks a hair under
  // that edge, so the flap and the back never part at the fold. Between the two it eases across,
  // while the root's edge-on and the rest of the flap is over it.
  const strips = flapStrips(theta, S.flapFlex || 0, lay.tip, t.flapBend)
  const r0 = strips[0].phi
  const vx = ex - o[0]
  const vy = ey - o[1]
  const vz = P - o[2]
  const toward = (Math.cos(r0) * (n[0] * vx + n[2] * vz) - Math.sin(r0) * vy) / Math.hypot(vx, vy, vz)
  const q = toward > 0 ? Math.min(1, toward / 0.25) : 0
  const over = q * q * (3 - 2 * q)
  let px = o[0] + 0.6 * over * n[0]
  let py = o[1] + 0.75 * (1 - over)
  let pz = o[2] + 0.6 * over * n[2]
  const pieces = new Array(strips.length)
  let anyOut = false
  for (let k = 0; k < strips.length; k++) {
    const st = strips[k]
    const sp = Math.sin(st.phi)
    const cp = Math.cos(st.phi)
    const d = [sp * n[0], cp, sp * n[2]]
    // its plane, placed so its band starts where the last one ended
    const m = planeMatrix([px - st.s0 * d[0], py - st.s0 * d[1], pz - st.s0 * d[2]], a, d, ex, ey, P)
    const outside = facesViewer(m, st.s0)
    if (outside) anyOut = true
    pieces[k] = { m, s0: st.s0, s1: st.s1, outside, shade: shadeBack * brightness(st.phi, outside ? 1 : -1, flapLight) }
    const len = st.s1 - st.s0
    px += len * d[0]
    py += len * d[1]
    pz += len * d[2]
  }
  // crease to tip: each strip a little nearer you than the one before, so later ones lie over it
  const drawFlap = () => {
    for (let k = 0; k < pieces.length; k++) drawFlapStrip(c, pieces[k].m, pieces[k].outside ? env.flap : env.flapInside, ew, pieces[k].s0, pieces[k].s1, pieces[k].shade, !!focus.translucent)
  }
  // see-through stock frosts what's under it as each of its layers goes on (lib/frost.js): the
  // pocket over the letter inside it, the flap over whatever is behind it (shut, or lifting toward
  // you: all of that; laid open: the shelves). What's out of the pocket and clear of the flap
  // stays sharp.
  const fz = envelopeFrost(focus, t.frost, mb, ew, eh)
  const frostFlap = () => {
    if (!fz) return
    const mats = new Array(pieces.length)
    for (let k = 0; k < pieces.length; k++) mats[k] = pieces[k].m
    const outline = stripOutline(Skia, focus.frost.flap, mats, lay.tip)
    // standing above the envelope, it may sample what's under it there too
    const fb = outline.getBounds()
    const x0 = Math.min(fz.crop.x, fb.x)
    const y0 = Math.min(fz.crop.y, fb.y)
    const crop = Skia.XYWHRect(x0, y0, Math.max(fz.crop.x + fz.crop.width, fb.x + fb.width) - x0, Math.max(fz.crop.y + fz.crop.height, fb.y + fb.height) - y0)
    frostUnder(Skia, c, outline, fz.sx, fz.sy, crop)
  }
  // all of it turned back over the top (its inside toward you): it stands beyond the back, and
  // what comes out of the envelope comes out over it
  if (!anyOut) {
    frostFlap()
    drawFlap()
  }
  drawPiece(c, mb, env.inner, ew, eh, shadeBack, 1)
  if (inPocket) {
    if (turning) {
      // turning with it: the folded letter in the envelope's own plane, its front (the email's
      // first lines, and the handle) toward the open back
      const lo = [o[0] + a[0] * ((ew - W) / 2), o[1] + (pose.letterY - top), o[2] + a[2] * ((ew - W) / 2)]
      c.save()
      c.concat(planeMatrix(lo, a, b, ex, ey, P))
      c.drawRect(Skia.XYWHRect(0, 0, W, PANEL), bakedPaint(focus.front, null, shadeBack, 1))
      c.restore()
    } else drawSheetLetter(c, S, F, focus, lay, pose)
  }
  if (fz) frostUnder(Skia, c, planeOutline(Skia, focus.frost.pocket, mb), fz.sx, fz.sy, fz.crop)
  drawPiece(c, mb, env.pocket, ew, eh, shadeBack, 1)
  // any of it still over the back (or curling out toward you): it's in front of all of it
  if (anyOut) {
    const cast = 1 - smooth(0, 0.3, pose.flap)
    if (cast > 0.01) drawPiece(c, mb, env.flapShadow, ew, eh, 1, cast)
    frostFlap()
    drawFlap()
  }
}

/** The envelope being swiped away: where it's drawn, `x` pt along (it lifts and tilts as it goes). */
export function thrownMatrix(S, F, card, x) {
  'worklet'
  const p = card.pose
  const pull = Math.min(1, Math.abs(x) / (card.w * 0.5))
  const m0 = pieceMatrix(F.x0, p.y0, p.z0 + SWIPE.lift * pull, p.theta, 0, S.view.cx, p.eyeY, F.params.perspective)
  const turn = ((SWIPE.tilt * Math.PI) / 180) * (x / card.w)
  return mul3(screenTurn(turn, S.view.cx, S.view.cy, x, 0), m0)
}

// The word under a swipe: "Delete", in red, at the envelope's middle, on the side it's leaving
// uncovered — behind the envelope, so the envelope slides off it. A touch larger once the swipe
// has gone far enough to delete.
function drawDeleteLabel(c, S, F, card, x) {
  'worklet'
  const lab = S.label
  if (!lab || !lab.font) return
  const alpha = smooth(14, 72, Math.abs(x))
  if (alpha < 0.01) return
  const mid = mapPoint(pieceMatrix(F.x0, card.pose.y0, card.pose.z0, card.pose.theta, 0, S.view.cx, card.pose.eyeY, F.params.perspective), card.w / 2, card.h / 2).y
  const k = S.armed ? 1.08 : 1
  const w = lab.w * k
  const lx = x > 0 ? F.x0 + 20 : F.x0 + card.w - 20 - w
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(S.theme === 'light' ? [1, 0.231, 0.188, alpha] : [1, 0.271, 0.227, alpha]))
  c.save()
  c.translate(lx, mid + lab.capH / 2)
  c.scale(k, k)
  c.drawText('Delete', 0, 0, p, lab.font)
  c.restore()
}

// Fade what `draw` draws (Reduce Motion's crossfade).
function faded(c, alpha, draw) {
  'worklet'
  if (alpha <= 0.003) return
  if (alpha >= 0.997) {
    draw()
    return
  }
  const p = Skia.Paint()
  p.setAlphaf(alpha)
  c.saveLayer(p)
  draw()
  c.restore()
}

/**
 * The whole frame. S: {
 *   view: { w, h, cx, cy, dpr, insetTop, margin }, tuning, order (ids), art (render/art.js),
 *   focus (the email in focus, baked: buildFocus) | null, s, shifts (id → places), gap, active (id
 *   opening or being thrown), swipeX, phase, turnMs, flap (turned over), outFlap (≥ 0: opening
 *   from turned over, its flap let go that open), openMs, closeMs, u, reduce, fps, font, diag
 * }
 */
export function drawScene(c, S) {
  'worklet'
  c.drawColor(Skia.Color(S.theme === 'light' ? SCENE.groundLight : SCENE.ground))
  if (!S.art || S.order.length === 0) return
  const focus = S.focus && S.focus.id === S.active ? S.focus : null
  const lay = S.phase !== PHASE.SHELF && focus ? focusLayout(S.view, S.art, focus) : null
  const pose = lay ? posed(S, lay) : null
  const recede = pose ? pose.recede : 0
  const F = shelfFrame(S, recede)
  const cards = shelfCards(S, F)
  const throwing = S.active !== null && !pose && Math.abs(S.swipeX) > 0.01

  // --- the shelves (the envelope in focus with them, unless it's opening or being thrown) ---
  drawShelves(c, S, F, cards, recede, pose || throwing ? S.active : null)

  // --- the envelope being swiped away, the word "Delete" showing from under it ---
  if (throwing) {
    let special = null
    for (let k = 0; k < cards.length; k++) if (cards[k].id === S.active) special = cards[k]
    if (special && S.art.faces[special.id]) {
      if (S.swiping) drawDeleteLabel(c, S, F, special, S.swipeX)
      drawPiece(c, thrownMatrix(S, F, special, S.swipeX), S.art.faces[special.id], special.w, special.h, 1, 1)
    }
  }

  // --- the email in focus: the envelope, and the letter out of it ---
  if (pose && focus) {
    const P = LETTER.perspective
    // (Reduce Motion's crossfade never puts the letter in the pocket: it fades in where it's read)
    const inPocket = !pose.reduced && sheetInPocket(lay, pose)
    // on screen from the moment its open flap's tip is (the flap stands above its mouth)
    const tipZ = pose.envZ
    const seen = S.view.cy + ((pose.envTop - lay.tip * pose.flap - S.view.cy) * P) / (P - tipZ)
    const envVisible = seen < S.view.h + 6
    if (envVisible) faded(c, pose.envAlpha, () => drawSheetEnvelope(c, S, F, focus, lay, pose))
    if (!(inPocket && envVisible)) faded(c, pose.letterAlpha, () => drawSheetLetter(c, S, F, focus, lay, pose))
  }

  // --- an envelope shredding, its scraps over everything as they fall ---
  if (S.shred && S.shredT > 0) drawShred(c, S.shred, S.shredT, S.view)

  if (S.diag && S.font) {
    const p = Skia.Paint()
    p.setColor(Skia.Color('rgba(255,210,120,0.9)'))
    c.drawText(S.diag, 16, S.view.h - 40, p, S.font)
  }
  if (S.fps > 0 && S.font) {
    const p = Skia.Paint()
    p.setColor(Skia.Color('rgba(255,255,255,0.7)'))
    c.drawText(`${(1000 / S.fps).toFixed(0)} fps  ${S.fps.toFixed(1)} ms`, S.view.w - 120, S.view.insetTop + 24, p, S.font)
  }
}
