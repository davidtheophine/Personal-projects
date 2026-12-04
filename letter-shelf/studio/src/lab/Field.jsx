// The board: every stamp on an endless field, arranged round one in the middle (a sunflower, rings,
// a honeycomb, a spiral or a grid: @app/src/lib/arrange.js). The one nearest the middle is in focus,
// the others shrink away from it through a lens (@app/src/lib/lens.js, as the Badge Lab's canvas).
//
// One 2D canvas, drawn only while something moves. Drag to move it (1:1), let go to throw it (it
// glides, only ever slowing, and lands with a stamp dead centre); two fingers to slide it (it
// settles on a stamp once they stop); pinch or ⌘-scroll to zoom (zoomed out, the lens lets go and the
// arrangement shows as it is). Press any stamp to open it: it travels into the middle of the field
// and the Lab's stage takes over; closing brings it back to its place.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { arrangement, deal, unpair } from '@app/src/lib/arrange.js'
import { FOCUS_HOLD, LENS, lensAt, lensWeight, omegaFor, project, settleZoom, stepSpring, stretchZoom, tapSelects, throwTarget, unproject, unstretchZoom } from '@app/src/lib/lens.js'
import { getPrint, hasPrint, onPrinted, printStats, setPaused, unwantAll, want } from './prints.js'
import { PRINT_PAD, heapMB } from './render.js'

// the close-up's room in the field (the Lab's stage sits here): CSS px in from each side
export const STAGE_INSET = { top: 56, right: 24, bottom: 112, left: 24 }
// the plane, stretched to the shape of what it holds (envelopes are about 2:1)
export const STRETCH = { stamps: 1, envelopes: 2, mixed: 1.5 }
// a stamp's longest side, any format (pt): a stamp that long fills the focus
const STAMP_MAX = 72
// … and its diagonal: in a round arrangement a stamp is fitted by it, so turned any way it stays
// inside its own room and never reaches the next
const STAMP_DIAG = 90
// px per pt the field prints at (× the screen's dpr): sharp at the focus size
const PRINT_K = { stamp: 4.25, envelope: 1.6, mixedStamp: 2.6 }
const SPACING = 0.12 // the gap between neighbours, of the focus size
const STAGE_FADE = 220 // ms the stage takes to fade in over the open copy (its CSS is 150)
const GAP_AROUND = 0.16 // and the room the focus has round it besides, of its size
// masonry's wall stays flat and packed: the one in focus grows in place by this much at 1× (more
// zoomed out, as it keeps its size), and the wall parts round it, its column up and down, the
// other columns aside
const MASONRY_POP = 0 // (his call, 2026-12-03: no focus in the wall; the parting made it jitter)
// the straight arrangements: every stamp level, never turned or leaning (his call for the grid)
export const STRAIGHT = new Set(['grid', 'masonry'])
// a narrow masonry column, of the focus size (a wall of bricks, not a few big tiles)
const MASONRY_BRICK = 0.56
// the foot fade: a stamp's centre fades from FOOT.from px above the field's foot to FOOT.to
const FOOT = { from: 150, to: 52 }
const smooth01 = (t) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
// zoom: never out so far it's a mess (his ask: envelopes less far still), never in past 1.8×
const ZOOM = { min: 0.5, minEnvelopes: 0.62, max: 1.8, over: 0.35, detent: 0.1 }
const zoomMin = (show) => (show === 'stamps' ? ZOOM.min : ZOOM.minEnvelopes)
const OPEN_SEC = 0.56

// how each arrangement turns its stamps, until he picks: a sunflower's run along its spiral arms
// (the 13s, 21s and 34s show), a wreath's point outward, a spiral's run along its arm, a honeycomb
// and a grid stand upright
export const TURNS = { sunflower: 'along', rings: 'outward', honeycomb: 'upright', spiral: 'along', grid: 'upright', masonry: 'upright' }
// envelopes stand upright in every arrangement, until he turns them (turned, they were "messy")
export const TURNS_ENVELOPES = { sunflower: 'upright', rings: 'upright', honeycomb: 'upright', spiral: 'upright', grid: 'upright', masonry: 'upright' }

/** The field's look, as the panel sets it (any left out take these). */
export const FIELD_LOOK = {
  focus: 1.3, // the focus size, × clamp(30% of the field's short side, 170, 290) px
  lens: true,
  ...LENS,
  turn: 'upright', // 'upright' | 'outward' | 'along' | 'tossed' (each arrangement its own: TURNS)
  toss: 34, // tossed: how far a stamp may turn either way (degrees)
  lean: true,
  leanMax: 14, // degrees
  snap: true,
  mixStamp: 0.5, // in the mix, a loose stamp's longest side, of the focus
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 4
const baseFocus = (w, h) => clamp(0.3 * Math.min(w, h), 170, 290)
export const isLight = (hex) => {
  const v = parseInt(String(hex || '#000').slice(1), 16)
  return (((v >> 16) & 255) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) / 255 > 0.6
}
// a seed's own fixed number in [0, 1) (its toss)
const hash01 = (n) => {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// the soft shadow under every item (one sprite, scaled)
let SHADOW = null
function shadowSprite() {
  if (SHADOW) return SHADOW
  const c = document.createElement('canvas')
  c.width = 96
  c.height = 96
  const g = c.getContext('2d')
  g.shadowColor = 'rgba(0,0,0,1)'
  g.shadowBlur = 14
  g.fillStyle = 'rgba(0,0,0,1)'
  g.fillRect(20, 20, 56, 56)
  SHADOW = c
  return c
}

// an item's height over its width, its print's room included (masonry cuts its slot to it)
const aspectOf = (it) => {
  const pad = it.kind === 'envelope' ? PRINT_PAD.envelope : PRINT_PAD.stamp
  return (it.pt.h + 2 * pad) / (it.pt.w + 2 * pad)
}
// what an item's print is: its kind, its sender, its look, its envelope
const printKey = (it, k, envKey) => `${it.kind}|${it.mail.id}|${k}|${it.kind === 'envelope' ? envKey : ''}|${JSON.stringify(it.design)}`
const structureOf = (items) => items.map((it) => `${it.id}:${it.work}:${it.look}:${it.kind}`).join(',')

// the close-up's rect (CSS px, the print's own room included), as the Lab's stage fits it
// (render.js drawPreview: a 48 px margin, at most 10 px a pt for a stamp, 2 for an envelope)
function closeRect(it, W, H) {
  const bw = W - STAGE_INSET.left - STAGE_INSET.right
  const bh = H - STAGE_INSET.top - STAGE_INSET.bottom
  const cx = STAGE_INSET.left + bw / 2
  const cy = STAGE_INSET.top + bh / 2
  const env = it.kind === 'envelope'
  const k = env ? Math.min(2, (bw - 96) / it.pt.w, (bh - 96) / it.pt.h) : Math.min((bh - 96) / it.pt.h, (bw - 96) / it.pt.w, 10)
  const pad = env ? PRINT_PAD.envelope : PRINT_PAD.stamp
  return { x: cx, y: cy, w: (it.pt.w + 2 * pad) * k, h: (it.pt.h + 2 * pad) * k, k }
}

// The name of the one in focus, under the field: it pushes in from the way the focus moved
// (200 ms, the old one leaving in 100), at most every 120 ms, so a fast swipe rolls through names
// without queueing them and always ends on the one that lands. Plain type on the ground, no pill.
const Caption = forwardRef(function Caption({ light }, ref) {
  const [shown, setShown] = useState({ seq: 0, item: null, dir: 0, prev: null })
  const el = useRef(null)
  const pending = useRef(null)
  const timer = useRef(0)
  const lastAt = useRef(0)
  const flush = () => {
    timer.current = 0
    lastAt.current = performance.now()
    const p = pending.current
    pending.current = null
    if (p) setShown((s) => (s.item && p.item && s.item.id === p.item.id ? s : { seq: s.seq + 1, item: p.item, dir: p.dir, prev: s.item }))
  }
  useImperativeHandle(ref, () => ({
    push(item, dir) {
      pending.current = { item, dir }
      if (timer.current) return
      const wait = Math.max(0, 120 - (performance.now() - lastAt.current))
      timer.current = setTimeout(flush, wait)
    },
    fade(a) {
      if (el.current) el.current.style.opacity = String(a)
    },
  }))
  useEffect(() => () => clearTimeout(timer.current), [])
  const lines = (it) => (it && it.caption ? it.caption : [it ? it.name : '', ''])
  return (
    <div className={light ? 'x-caption light' : 'x-caption'} ref={el} aria-live="polite">
      {shown.prev ? (
        <div key={`p${shown.seq}`} className="x-caption-slot leaving" style={{ '--dy': `${-10 * shown.dir}px` }}>
          <strong>{lines(shown.prev)[0]}</strong>
          <span>{lines(shown.prev)[1]}</span>
        </div>
      ) : null}
      {shown.item ? (
        <div key={`c${shown.seq}`} className="x-caption-slot arriving" style={{ '--dy': `${10 * shown.dir}px` }}>
          <strong>{lines(shown.item)[0]}</strong>
          <span>{lines(shown.item)[1]}</span>
        </div>
      ) : null}
    </div>
  )
})

const Field = forwardRef(function Field(props, ref) {
  const { items: itemsIn, show, arrange, look: lookIn, ground, envKey, camera0, onCamera, focus, stageReady, onOpen, onOpened, onCloseStart, onClosed, onFocusItem } = props
  const box = useRef(null)
  const canvas = useRef(null)
  const caption = useRef(null)
  const look = useMemo(() => ({ ...FIELD_LOOK, ...(lookIn || {}) }), [lookIn])
  // the list, held still while a stamp is open (a save, an edit, arrive when it closes)
  const [items, setItems] = useState(itemsIn)
  const frozen = !!focus
  useEffect(() => {
    if (!frozen) setItems(itemsIn)
  }, [itemsIn, frozen])
  // (masonry needs each item's shape: its height over its width, its print's room included)
  const shapes = useMemo(() => (arrange.kind === 'masonry' ? items.map((it) => ({ aspect: aspectOf(it), work: it.work })) : null), [arrange.kind, items])
  const shapesKey = shapes ? shapes.map((x) => `${x.aspect.toFixed(3)}:${x.work}`).join(',') : ''
  const arr = useMemo(() => arrangement(arrange.kind, arrange.settings, shapes), [arrange.kind, JSON.stringify(arrange.settings), shapesKey])
  const stretch = arr.box ? 1 : STRETCH[show] || 1

  const structure = useMemo(() => structureOf(items), [items])
  const dealt = useMemo(() => (arr.itemAt ? { itemAt: arr.itemAt, count: Infinity } : deal(arr, items)), [arr.key, structure])

  // --- the state the frame loop runs on (refs: nothing reaches React per frame) ---
  const S = useRef(null)
  if (!S.current) {
    S.current = {
      x: { x: camera0?.x || 0, v: 0 },
      y: { x: camera0?.y || 0, v: 0 },
      z: { x: clamp(camera0?.zoom || 1, zoomMin(show), ZOOM.max), v: 0 },
      target: null, // { x, y, omega }
      zTarget: null,
      open: { x: 0, v: 0 },
      openN: -1,
      drag: null,
      sliding: false,
      lean: { x: 0, y: 0 },
      hoverN: -1,
      hover: { x: 0, v: 0 },
      pressN: -1,
      press: { x: 0, v: 0 },
      focusN: 0,
      list: [],
      morph: null,
      fade: null,
      size: { w: 0, h: 0, dpr: 1 },
      last: 0,
      raf: 0,
      frames: [],
      wheelT: 0,
      zoomT: 0,
      restT: 0,
      waiting: null,
      reduce: reduceMotion(),
    }
  }
  const st = S.current
  const live = useRef({})
  live.current = { items, dealt, arr, look, stretch, show, envKey, focus, stageReady, onOpen, onOpened, onCloseStart, onClosed, onCamera, onFocusItem, ground }

  const invalidate = useCallback(() => {
    if (!st.raf) st.raf = requestAnimationFrame(frame)
  }, [])

  // --- geometry ---
  const geometry = () => {
    const L = live.current
    const { w: W, h: H } = st.size
    const z = st.z.x
    const lens = lensAt(L.look, z, L.look.lens && !L.arr.box, !!L.arr.box)
    const base = baseFocus(W, H) * L.look.focus
    // px per tile (masonry's gutters are its own)
    const pitch = base * (L.arr.box ? MASONRY_BRICK : 1 + SPACING) * z
    // the focus keeps most of its size zoomed out (zoom^FOCUS_HOLD), and the rest make way for it
    const extra = L.arr.box ? 0 : base * Math.max(0, z ** FOCUS_HOLD - z)
    const room = L.arr.box ? 0 : extra / 2 + base * z * GAP_AROUND
    // (masonry: how much the one in focus grows, of its own slot)
    const grow = L.arr.box ? MASONRY_POP + Math.max(0, z ** FOCUS_HOLD / z - 1) : 0
    return { W, H, z, lens, base, pitch, extra, room, grow, view: { cx: W / 2, cy: H / 2 } }
  }
  const printJob = (it) => {
    const dpr = st.size.dpr
    const k = it.kind === 'envelope' ? PRINT_K.envelope * dpr : (live.current.show === 'mixed' ? PRINT_K.mixedStamp : PRINT_K.stamp) * dpr
    return { key: printKey(it, k, live.current.envKey), job: { kind: it.kind, mail: it.mail, design: it.design, k } }
  }
  // an item's drawn size (CSS px, its print's room included) in its box: `S` px a tile, and the
  // seed's own box (masonry's, in tiles) if it has one
  const itemSize = (it, Spx, box = null, rot = 0) => {
    const L = live.current
    const pad = it.kind === 'envelope' ? PRINT_PAD.envelope : PRINT_PAD.stamp
    let ptK
    if (box) {
      // it fills its slot (cut to its own shape); a loose stamp in a mix, smaller in it
      ptK = Math.min((box[0] * Spx) / (it.pt.w + 2 * pad), (box[1] * Spx) / (it.pt.h + 2 * pad))
      if (it.kind !== 'envelope' && L.show === 'mixed') ptK *= Math.max(0.5, L.look.mixStamp + 0.2)
    } else if (it.kind === 'envelope') ptK = (Spx * L.stretch * 0.96) / it.pt.w
    else ptK = (Spx * (L.show === 'mixed' ? L.look.mixStamp : 1)) / (L.arr.round ? STAMP_DIAG : STAMP_MAX)
    // nothing reaches the next: turned as it is, it has to stay inside the room its seed has
    // (Spx across, and the plane's stretch wider, as the field is stretched for envelopes). A
    // format longer than the usual one — a square, an oval, a turned envelope — shrinks to fit
    // rather than sticking out of it.
    if (!box) {
      const c = Math.abs(Math.cos(rot))
      const s = Math.abs(Math.sin(rot))
      const w0 = it.pt.w * ptK
      const h0 = it.pt.h * ptK
      const over = Math.max((w0 * c + h0 * s) / (Spx * (it.kind === 'envelope' ? L.stretch : 1)), (w0 * s + h0 * c) / Spx)
      if (over > 1) ptK /= over
    }
    return { w: (it.pt.w + 2 * pad) * ptK, h: (it.pt.h + 2 * pad) * ptK, cw: it.pt.w * ptK, ch: it.pt.h * ptK, ptK }
  }
  // every seed in view, where and how big it's drawn
  const layout = (g) => {
    const L = live.current
    const { arr: A, dealt: D, items: IT } = L
    const { lens, pitch, view, base, z, extra, room } = g
    if (!IT.length) return []
    // the flat area in view: the screen's edges back through the lens, and a margin
    const c1 = unproject(view.cx, view.cy, lens, pitch, L.stretch, room)
    const c2 = unproject(view.cx, 0, lens, pitch, L.stretch, room)
    const c3 = unproject(0, view.cy, lens, pitch, L.stretch, room)
    const margin = A.box ? 3 : 1.2
    const ex = Math.max(Math.abs(c1[0]), Math.abs(c2[0])) + margin
    const ey = Math.max(Math.abs(c1[1]), Math.abs(c3[1])) + margin
    const px = st.x.x
    const py = st.y.x
    const out = []
    for (const n of A.inRect(px - ex, py - ey, px + ex, py + ey)) {
      const [x, y] = A.at(n)
      const p = project(x - px, y - py, lens, pitch, L.stretch, view, room)
      const it = IT[D.itemAt(n)]
      if (!it) continue
      // its box: the field's own size there, and (in the middle) the focus's own on top
      // (masonry: px a tile is its brick's), cut to the room this seed has if its neighbours are
      // nearer than a tile (A.gapAt), so tight dials pack the field without stamps touching
      const Spx = ((A.box ? pitch : base * z) * p.scale + extra * p.w * p.w) * Math.min(1, A.gapAt(n))
      const box = A.box ? A.box(n) : null
      const sx = view.cx + p.x
      const sy = view.cy + p.y
      // the foot of the field fades out under the caption (no band: the stamps just go)
      const foot = 1 - smooth01((sy - (g.H - FOOT.from)) / (FOOT.from - FOOT.to))
      const alpha = p.alpha * foot
      if (alpha < 0.004) continue
      let rot = 0
      if (L.look.turn !== 'upright' && n > 0 && !STRAIGHT.has(A.kind)) {
        const t = L.look.turn
        if (t === 'outward') rot = Math.atan2(y, x) + Math.PI / 2
        else if (t === 'along') rot = A.arm(n) + Math.PI / 2
        else rot = (hash01(n) * 2 - 1) * ((L.look.toss * Math.PI) / 180)
        rot -= Math.PI * 2 * Math.floor((rot + Math.PI) / (Math.PI * 2))
        // a turn is a line: never upside down (his ask), the other way along it instead
        if (rot > Math.PI / 2) rot -= Math.PI
        else if (rot < -Math.PI / 2) rot += Math.PI
        // coming into the middle it rights itself as it grows, on the lens's own curve (upright
        // and full size at the centre), and turns back as it leaves, at every zoom
        rot *= 1 - p.w
      }
      const sz = itemSize(it, Spx, box, rot)
      if (sx + sz.w / 2 < 0 || sx - sz.w / 2 > g.W || sy + sz.h / 2 < 0 || sy - sz.h / 2 > g.H) continue
      out.push({ n, it, x: sx, y: sy, ...sz, Spx, box, alpha, d: p.d, rot })
    }
    if (A.box && g.grow > 0) part(out, g)
    out.sort((a, b) => b.d - a.d)
    return out
  }
  // masonry: the ones nearest the middle grow in their slots (by how near), and the wall parts
  // round them, so nothing overlaps and the columns stay straight
  const part = (out, g) => {
    const f = live.current.look.falloff
    for (const e of out) {
      const w = lensWeight(e.d, f)
      e.g = g.grow * w * w
      e.col = unpair(e.n)[0]
    }
    const growing = out.filter((e) => e.g > 0.004)
    for (const e of out) {
      let dx = 0
      let dy = 0
      for (const j of growing) {
        if (j === e) continue
        if (j.col !== e.col) dx += Math.sign(e.x - j.x) * (j.g * j.cw) / 2
        else dy += Math.sign(e.y - j.y) * (j.g * j.ch) / 2
      }
      e.x += dx
      e.y += dy
      if (e.g > 0) {
        const k = 1 + e.g
        e.w *= k
        e.h *= k
        e.cw *= k
        e.ch *= k
      }
    }
  }

  // --- drawing ---
  const drawEntry = (ctx, e, alpha, extra = {}) => {
    const g = live.current
    const scale = extra.scale ?? 1
    const w = (extra.w ?? e.w) * scale
    const h = (extra.h ?? e.h) * scale
    const cw = (extra.cw ?? e.cw) * scale
    const ch = (extra.ch ?? e.ch) * scale
    ctx.save()
    ctx.translate(extra.x ?? e.x, (extra.y ?? e.y) - (extra.lift || 0))
    if (e.rot) ctx.rotate(e.rot)
    // the shadow, then the print (or its place, waiting)
    // (a shadow fades faster than its stamp: half seen through, it would show as a dark box)
    ctx.globalAlpha = alpha * alpha * alpha * 0.3
    const sp = shadowSprite()
    const bl = 20 / 56
    ctx.drawImage(sp, -cw / 2 - cw * bl, -ch / 2 - ch * bl + Math.max(2, ch * 0.03), cw * (1 + 2 * bl), ch * (1 + 2 * bl))
    ctx.globalAlpha = alpha
    const key = e.key || (e.key = printJob(e.it).key)
    const pr = getPrint(key)
    if (pr) {
      // the level just finer than it's drawn
      const need = (w / pr.levels[0].width) * st.size.dpr
      let lv = 0
      while (lv + 1 < pr.levels.length && pr.levels[lv + 1].width / pr.levels[0].width >= need) lv++
      const img = pr.levels[lv]
      const lean = extra.noLean || STRAIGHT.has(live.current.arr.kind) ? { x: 0, y: 0 } : st.lean
      const yaw = lean.x
      const tip = lean.y
      if ((Math.abs(yaw) > 0.012 || Math.abs(tip) > 0.012) && w > 40 && !st.reduce) drawLeaning(ctx, img, w, h, yaw, tip)
      else ctx.drawImage(img, -w / 2, -h / 2, w, h)
    } else {
      ctx.fillStyle = isLight(g.ground) ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'
      ctx.beginPath()
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 2)
      ctx.fill()
    }
    ctx.restore()
  }
  // turned a little with the field's speed, in perspective: in strips across the way it turns
  const drawLeaning = (ctx, img, w, h, yaw, tip) => {
    const STRIPS = 6
    const horiz = Math.abs(yaw) >= Math.abs(tip)
    const a = horiz ? yaw : tip
    const len = horiz ? w : h
    const D = 4 * Math.max(w, h)
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    const iw = img.width
    const ih = img.height
    for (let i = 0; i < STRIPS; i++) {
      const u0 = -len / 2 + (i * len) / STRIPS
      const u1 = u0 + len / STRIPS
      const p0 = (u0 * cos * D) / (D + u0 * sin)
      const p1 = (u1 * cos * D) / (D + u1 * sin)
      const uc = (u0 + u1) / 2
      const s = D / (D + uc * sin)
      if (horiz) ctx.drawImage(img, (i * iw) / STRIPS, 0, iw / STRIPS + 0.5, ih, p0, (-h * s) / 2, p1 - p0 + 0.5, h * s)
      else ctx.drawImage(img, 0, (i * ih) / STRIPS, iw, ih / STRIPS + 0.5, (-w * s) / 2, p0, w * s, p1 - p0 + 0.5)
    }
  }

  function draw() {
    const t0 = performance.now()
    const el = canvas.current
    if (!el || !st.size.w) return
    const ctx = el.getContext('2d')
    const g = geometry()
    const L = live.current
    ctx.setTransform(st.size.dpr, 0, 0, st.size.dpr, 0, 0)
    ctx.clearRect(0, 0, g.W, g.H)
    const list = layout(g)
    st.list = list
    st.geo = g
    const o = clamp(st.open.x, 0, 1)
    const openN = st.openN
    const openEntry = openN >= 0 ? list.find((e) => e.n === openN) : null
    const F = L.focus
    // its copy goes on being drawn under the stage until the stage has faded in (STAGE_FADE), and
    // is drawn again the moment the close is under way (before the stage goes), so the hand-over
    // never shows a frame without it
    const stageUp = L.stageReady && performance.now() - (st.readyAt || 0) > STAGE_FADE
    const showCopy = openN >= 0 && !(stageUp && F && F.phase !== 'leaving' && !st.closeAsked) && !(F && F.fade)
    // the field: dimmed and sunk a little while a stamp is open
    ctx.save()
    if (o > 0) {
      const k = 1 - 0.06 * o
      ctx.translate(g.view.cx, g.view.cy)
      ctx.scale(k, k)
      ctx.translate(-g.view.cx, -g.view.cy)
    }
    const fieldAlpha = 1 - 0.85 * o
    const m = st.morph
    const fd = st.fade
    const now = performance.now()
    if (fd) {
      const t = clamp((now - fd.start) / fd.dur, 0, 1)
      for (const e of fd.from) drawEntry(ctx, e, e.alpha * fieldAlpha * (1 - t))
      for (const e of list) drawEntry(ctx, e, e.alpha * fieldAlpha * t)
      if (t >= 1) st.fade = null
    } else if (m) {
      // each stamp from where it was to its new place, the middle first
      const span = m.dur - 180
      let done = true
      const used = new Set()
      for (const e of m.gone) {
        const t = clamp((now - m.start) / (m.dur * 0.4), 0, 1)
        if (t < 1) done = false
        drawEntry(ctx, e, e.alpha * fieldAlpha * (1 - t))
      }
      for (const e of list) {
        const f = m.from.get(e.n)
        const delay = Math.min(180, Math.hypot(e.x - g.view.cx, e.y - g.view.cy) * 0.3)
        const t = ease((now - m.start - delay) / span)
        if (t < 1) done = false
        if (f) drawEntry(ctx, e, lerp(f.alpha, e.alpha, t) * fieldAlpha, { x: lerp(f.x, e.x, t), y: lerp(f.y, e.y, t), w: lerp(f.w, e.w, t), h: lerp(f.h, e.h, t), cw: lerp(f.cw, e.cw, t), ch: lerp(f.ch, e.ch, t) })
        else drawEntry(ctx, e, e.alpha * fieldAlpha * t, { scale: 0.6 + 0.4 * t })
        used.add(e.n)
      }
      if (done) st.morph = null
    } else {
      for (const e of list) {
        if (e.n === openN && showCopy) continue
        const lift = e.n === st.hoverN ? 3 * st.hover.x : 0
        const scale = e.n === st.pressN ? 1 - 0.035 * st.press.x : 1
        drawEntry(ctx, e, e.alpha * fieldAlpha, { lift, scale })
      }
    }
    ctx.restore()
    // the open one, on its way between its place and the close-up
    if (openN >= 0 && showCopy && (openEntry || st.openFrom)) {
      const from = openEntry || st.openFrom
      st.openFrom = from
      const it = st.openItem || from.it
      // (sized for the turn it's at, as it rights itself: the same size as in its place)
      const rot = lerp(from.rot || 0, 0, o)
      const sz = itemSize(it, from.Spx, from.box, rot)
      const to = closeRect(it, g.W, g.H)
      const e = { ...from, ...sz, it, key: printJob(it).key, rot }
      const kx = to.w / sz.w
      const ky = to.h / sz.h
      drawEntry(ctx, e, lerp(from.alpha, 1, o), { x: lerp(from.x, to.x, o), y: lerp(from.y, to.y, o), w: sz.w * lerp(1, kx, o), h: sz.h * lerp(1, ky, o), cw: sz.cw * lerp(1, kx, o), ch: sz.ch * lerp(1, ky, o), noLean: true })
    }
    caption.current && caption.current.fade(1 - o)
    // what's in view and not printed yet, the middle first
    unwantAll()
    for (const e of list) {
      const { key, job } = printJob(e.it)
      if (!hasPrint(key)) want(key, job, Math.hypot(e.x - g.view.cx, e.y - g.view.cy))
    }
    // the edited stamp's new print, before it goes back
    if (st.waiting) want(st.waiting.key, st.waiting.job, -1)
    const ms = performance.now() - t0
    st.frames.push(ms)
    if (st.frames.length > 600) st.frames.shift()
    // (for the headless checks: every stamp in view printed)
    window.__fieldDone = list.length > 0 && list.every((e) => hasPrint(printJob(e.it).key))
  }

  // --- the loop ---
  function frame(now) {
    st.raf = 0
    const dt = Math.min(0.05, Math.max(0.001, (now - (st.last || now - 16)) / 1000))
    st.last = now
    const L = live.current
    let moving = false
    // the glide
    if (!st.drag && st.target) {
      stepSpring(st.x, st.target.x, st.target.omega, dt)
      stepSpring(st.y, st.target.y, st.target.omega, dt)
      const rest = 0.002
      if (Math.abs(st.x.x - st.target.x) < rest && Math.abs(st.y.x - st.target.y) < rest && Math.hypot(st.x.v, st.y.v) < rest * 20) {
        st.x.x = st.target.x
        st.y.x = st.target.y
        st.x.v = st.y.v = 0
        st.target = null
        st.sliding = false
        st.restT = now
      } else moving = true
    }
    // the zoom settling
    if (st.zTarget !== null) {
      const before = st.z.x
      stepSpring(st.z, st.zTarget, omegaFor(0.38), dt)
      if (Math.abs(st.z.x - st.zTarget) < 0.0005 && Math.abs(st.z.v) < 0.01) {
        st.z.x = st.zTarget
        st.z.v = 0
        st.zTarget = null
      } else moving = true
      if (before !== st.z.x) moving = true
    }
    // the open: towards 1 while a stamp is open, 0 once it's going back
    const F = L.focus
    const want1 = F && (F.phase === 'opening' || F.phase === 'open' || F.phase === 'closing')
    const omega = omegaFor(st.reduce ? 0.2 : OPEN_SEC)
    const o0 = st.open.x
    stepSpring(st.open, want1 ? 1 : 0, omega, dt)
    if (Math.abs(st.open.x - (want1 ? 1 : 0)) < 0.002 && Math.abs(st.open.v) < 0.02) {
      st.open.x = want1 ? 1 : 0
      st.open.v = 0
    } else moving = true
    if (F && F.phase === 'opening' && st.open.x === 1) L.onOpened && L.onOpened()
    if (F && F.phase === 'leaving' && st.open.x === 0) {
      st.openN = -1
      st.openItem = null
      st.openFrom = null
      L.onClosed && L.onClosed()
    }
    // closing: an edited work waits (a moment at most) for its new print before it goes back
    if (F && F.phase === 'closing' && !st.closeAsked) {
      if (st.waiting && !hasPrint(st.waiting.key) && now - st.waiting.since < 700) moving = true
      else {
        st.closeAsked = true
        if (st.waiting) st.openItem = st.waiting.item
        st.waiting = null
        L.onCloseStart && L.onCloseStart()
      }
    }
    if (o0 !== st.open.x) moving = true
    // the hover and the press
    for (const [s, on] of [[st.hover, st.hoverN >= 0], [st.press, st.pressN >= 0]]) {
      stepSpring(s, on ? 1 : 0, omegaFor(0.16), dt)
      if (Math.abs(s.x - (on ? 1 : 0)) > 0.002) moving = true
      else s.x = on ? 1 : 0
    }
    // the lean: the field's speed, smoothed over 90 ms
    const vx = st.drag ? st.drag.vx : st.x.v
    const vy = st.drag ? st.drag.vy : st.y.v
    const max = L.look.lean ? (L.look.leanMax * Math.PI) / 180 : 0
    const k = 1 - Math.exp(-dt / 0.09)
    st.lean.x += (max * Math.tanh((0.6 * vx) / 5) - st.lean.x) * k
    st.lean.y += (-max * Math.tanh((0.6 * vy) / 5) - st.lean.y) * k
    if (Math.abs(st.lean.x) > 0.001 || Math.abs(st.lean.y) > 0.001) moving = true
    else st.lean.x = st.lean.y = 0
    if (st.morph || st.fade) moving = true
    if (L.stageReady && now - (st.readyAt || 0) <= STAGE_FADE + 20) moving = true
    if (st.drag && st.drag.active) moving = true
    // a pan by two fingers, or a zoom, settles a moment after they stop
    if (st.wheelT && now - st.wheelT > 140) {
      st.wheelT = 0
      settle(omegaFor(0.4))
    }
    if (st.zoomT && now - st.zoomT > 160) {
      st.zoomT = 0
      const zt = settleZoom(st.z.x, zoomMin(L.show), ZOOM.max, ZOOM.detent)
      if (zt !== st.z.x) st.zTarget = zt
      settle(omegaFor(0.4))
      moving = true
    }
    if (st.wheelT || st.zoomT) moving = true
    setPaused(moving || !!st.drag)
    draw()
    trackFocus()
    if (moving) st.raf = requestAnimationFrame(frame)
    else {
      // at rest: tell the Lab where it is (its camera is kept)
      clearTimeout(st.camTimer)
      st.camTimer = setTimeout(() => L.onCamera && L.onCamera({ x: st.x.x, y: st.y.x, zoom: st.z.x }), 400)
    }
  }

  // the stamp nearest the middle: the one in focus (the caption follows it)
  const trackFocus = (force = false) => {
    const L = live.current
    if (!L.items.length) return
    const n = L.arr.nearest(st.x.x, st.y.x)
    if (n !== st.focusN || force) {
      const [, y0] = L.arr.at(st.focusN)
      const [, y1] = L.arr.at(n)
      st.focusN = n
      const it = L.items[L.dealt.itemAt(n)]
      caption.current && caption.current.push(it, y1 > y0 ? 1 : y1 < y0 ? -1 : 0)
      L.onFocusItem && L.onFocusItem(it)
    }
  }

  // land on the nearest stamp (or, with snap off, just stop)
  const settle = (omega, tx = st.x.x, ty = st.y.x) => {
    const L = live.current
    if (!L.look.snap) {
      if (tx !== st.x.x || ty !== st.y.x) st.target = { x: tx, y: ty, omega }
      invalidate()
      return
    }
    const n = L.arr.nearest(tx, ty)
    const [x, y] = L.arr.at(n)
    st.target = { x, y, omega }
    invalidate()
  }
  const glideTo = (n, seconds = 0.4) => {
    const [x, y] = live.current.arr.at(n)
    st.target = { x, y, omega: st.reduce ? omegaFor(0.16) : omegaFor(seconds) }
    st.sliding = true
    invalidate()
  }

  // --- size ---
  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const fit = () => {
      const r = el.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      st.size = { w: Math.round(r.width), h: Math.round(r.height), dpr }
      const c = canvas.current
      if (!c) return
      c.width = Math.round(r.width * dpr)
      c.height = Math.round(r.height * dpr)
      c.style.width = `${Math.round(r.width)}px`
      c.style.height = `${Math.round(r.height)}px`
      invalidate()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => onPrinted(() => invalidate()), [])
  useEffect(() => () => {
    cancelAnimationFrame(st.raf)
    st.raf = 0
    setPaused(false)
    unwantAll()
  }, [])
  // anything the panel or the Lab changes: draw again
  useEffect(() => {
    invalidate()
  }, [look, ground, envKey])
  // the stage is drawn: its copy underneath goes once it has faded in
  useEffect(() => {
    if (stageReady) st.readyAt = performance.now()
    invalidate()
  }, [stageReady])
  useEffect(() => {
    if (st.z.x < zoomMin(show)) {
      st.zTarget = zoomMin(show)
      invalidate()
    }
  }, [show])

  // --- a new arrangement: each stamp travels to its new place, the one in focus staying put ---
  const prev = useRef({ arrKey: arr.key, structure, show })
  useEffect(() => {
    const p = prev.current
    prev.current = { arrKey: arr.key, structure, show }
    if (p.arrKey === arr.key && p.structure === structure && p.show === show) return
    const L = live.current
    const from = st.list || []
    const focusItem = from.length ? (from.find((e) => e.n === st.focusN) || from[from.length - 1]).it : null
    // the focus item's new seed: the copy nearest the middle
    let m = 0
    if (focusItem) {
      const idx = L.items.findIndex((it) => it.id === focusItem.id || (it.work === focusItem.work && it.kind === focusItem.kind))
      if (idx >= 0) for (let n = 0; n < Math.min(L.dealt.count, 40 * L.items.length); n++) if (L.dealt.itemAt(n) === idx) {
        m = n
        break
      }
    }
    const [x, y] = L.arr.at(m)
    st.x.x = x
    st.y.x = y
    st.x.v = st.y.v = 0
    st.target = null
    st.focusN = m
    trackFocus(true)
    const sameItems = p.structure === structure && p.show === show
    if (sameItems && !st.reduce && from.length) {
      // match each stamp now in view with where its item was (the nearest unused copy)
      const g = geometry()
      const to = layout(g)
      const pool = from.map((e) => ({ e, used: false }))
      const byItem = new Map()
      for (const f of pool) {
        const k = f.e.it.id
        if (!byItem.has(k)) byItem.set(k, [])
        byItem.get(k).push(f)
      }
      const match = new Map()
      for (const e of [...to].sort((a, b) => a.d - b.d)) {
        const cands = byItem.get(e.it.id) || []
        let best = null
        let bd = Infinity
        for (const c of cands) {
          if (c.used) continue
          const d = Math.hypot(c.e.x - e.x, c.e.y - e.y)
          if (d < bd) {
            bd = d
            best = c
          }
        }
        if (best) {
          best.used = true
          match.set(e.n, best.e)
        }
      }
      st.morph = { from: match, gone: pool.filter((f) => !f.used).map((f) => f.e), start: performance.now(), dur: 650 }
    } else if (from.length) {
      st.fade = { from, start: performance.now(), dur: st.reduce ? 160 : 220 }
    }
    invalidate()
  }, [arr.key, structure, show])

  // --- open and close ---
  useEffect(() => {
    if (focus && focus.phase === 'opening' && st.openN !== focus.n) {
      st.openN = focus.n
      st.closeAsked = false
      st.openFrom = null
      st.openItem = null
      // the stamp glides to the middle beneath (so closing lands it in focus)
      glideTo(focus.n, OPEN_SEC)
    }
    if (focus && focus.phase === 'open' && focus.n !== st.openN) {
      // stepped to a neighbour while open
      st.openN = focus.n
      st.openFrom = null
      glideTo(focus.n, 0.4)
    }
    if (focus && focus.phase === 'closing' && !st.closeAsked && !st.waiting) {
      // an edited work: its new print, before it goes back
      const L = live.current
      if (focus.edited && !focus.saved && focus.design) {
        const it0 = st.openItem || (L.items[L.dealt.itemAt(st.openN)] || null)
        if (it0) {
          const it = { ...it0, design: focus.design }
          const { key, job } = printJob(it)
          if (!hasPrint(key)) st.waiting = { key, job, item: it, since: performance.now() }
          else st.openItem = it
        }
      }
    }
    invalidate()
  }, [focus && focus.phase, focus && focus.n])

  // --- input ---
  const hitTest = (cx, cy) => {
    const L = live.current
    if (!L.items.length) return null
    // the drawn ones, the top one first (drawn last); then a near miss within 8 px
    for (const slop of [0, 8]) {
      for (let k = st.list.length - 1; k >= 0; k--) {
        const e = st.list[k]
        const dx = cx - e.x
        const dy = cy - e.y
        const c = Math.cos(-e.rot || 0)
        const s = Math.sin(-e.rot || 0)
        const lx = dx * c - dy * s
        const ly = dx * s + dy * c
        if (Math.abs(lx) <= e.cw / 2 + slop && Math.abs(ly) <= e.ch / 2 + slop) return e
      }
    }
    return null
  }
  const local = (ev) => {
    const r = box.current.getBoundingClientRect()
    return [ev.clientX - r.left, ev.clientY - r.top]
  }
  const onDown = (ev) => {
    if (ev.button !== 0 || live.current.focus) return
    ev.currentTarget.setPointerCapture(ev.pointerId)
    const [x, y] = local(ev)
    const moving = !!st.target && Math.hypot(st.x.x - st.target.x, st.y.x - st.target.y) * (st.geo ? st.geo.pitch : 300) > 2
    const wasSliding = moving && st.sliding
    // a touch stops it where it is
    if (st.target && !moving) {
      st.x.x = st.target.x
      st.y.x = st.target.y
    }
    st.target = null
    st.x.v = st.y.v = 0
    const hit = hitTest(x, y)
    st.pressN = hit ? hit.n : -1
    st.drag = { sx: x, sy: y, lx: x, ly: y, t0: performance.now(), samples: [[performance.now(), x, y]], active: false, wasMoving: moving, wasSliding, hit, vx: 0, vy: 0 }
    invalidate()
  }
  const onMove = (ev) => {
    const [x, y] = local(ev)
    const d = st.drag
    if (!d) {
      // hover
      const hit = live.current.focus ? null : hitTest(x, y)
      const n = hit ? hit.n : -1
      if (n !== st.hoverN) {
        st.hoverN = n
        box.current.style.cursor = n >= 0 ? 'pointer' : ''
        invalidate()
      }
      return
    }
    if (!d.active && Math.hypot(x - d.sx, y - d.sy) > 8) {
      d.active = true
      d.lx = x
      d.ly = y
      st.pressN = -1
      st.hoverN = -1
      box.current.classList.add('grabbing')
    }
    if (!d.active) return
    const g = st.geo || geometry()
    const L = live.current
    st.x.x -= (x - d.lx) / g.pitch / L.stretch
    st.y.x -= (y - d.ly) / g.pitch
    d.lx = x
    d.ly = y
    const now = performance.now()
    d.samples.push([now, x, y])
    while (d.samples.length > 2 && now - d.samples[0][0] > 90) d.samples.shift()
    const [t0, x0, y0] = d.samples[0]
    const dt = Math.max(0.008, (now - t0) / 1000)
    d.vx = -((x - x0) / dt) / g.pitch / L.stretch
    d.vy = -((y - y0) / dt) / g.pitch
    invalidate()
  }
  const onUp = (ev) => {
    const d = st.drag
    st.drag = null
    box.current.classList.remove('grabbing')
    st.pressN = -1
    if (!d) return
    const [x, y] = local(ev)
    if (d.active) {
      // let go: it glides on to where the throw would coast, and lands on a stamp there
      const now = performance.now()
      const last = d.samples[d.samples.length - 1]
      const still = now - last[0] > 80
      const vx = still || st.reduce ? 0 : d.vx
      const vy = still || st.reduce ? 0 : d.vy
      st.x.v = vx
      st.y.v = vy
      settle(2 / 0.2, throwTarget(st.x.x, vx), throwTarget(st.y.x, vy))
      return
    }
    // a click: open the stamp under it (a click that stopped a throw only stops it)
    if (performance.now() - d.t0 < 500 && tapSelects(d.wasMoving, d.wasSliding)) {
      const hit = hitTest(x, y)
      if (hit) {
        live.current.onOpen && live.current.onOpen(hit.it, hit.n)
        return
      }
    }
    settle(omegaFor(0.4))
  }
  // two fingers slide it; a pinch (or ⌘/ctrl and the wheel) zooms about the pointer
  useEffect(() => {
    const el = box.current
    if (!el) return undefined
    const onWheel = (ev) => {
      ev.preventDefault()
      if (live.current.focus) return
      const g = st.geo || geometry()
      const L = live.current
      st.target = null
      st.x.v = st.y.v = 0
      if (ev.ctrlKey || ev.metaKey) {
        const [x, y] = local(ev)
        const sx = x - g.view.cx
        const sy = y - g.view.cy
        const [fx0, fy0] = unproject(sx, sy, g.lens, g.pitch, L.stretch, g.room)
        const zmin = zoomMin(L.show)
        const raw = unstretchZoom(st.z.x, zmin, ZOOM.max, ZOOM.over) * Math.exp(-ev.deltaY * 0.01)
        st.z.x = stretchZoom(raw, zmin, ZOOM.max, ZOOM.over)
        st.zTarget = null
        const g2 = geometry()
        const [fx1, fy1] = unproject(sx, sy, g2.lens, g2.pitch, L.stretch, g2.room)
        st.x.x += fx0 - fx1
        st.y.x += fy0 - fy1
        st.zoomT = performance.now()
      } else {
        st.x.x += ev.deltaX / g.pitch / L.stretch
        st.y.x += ev.deltaY / g.pitch
        st.wheelT = performance.now()
      }
      invalidate()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // --- the Lab's handle: keys, and the test hooks ---
  const neighbour = (dx, dy) => {
    const L = live.current
    const from = st.openN >= 0 && L.focus ? st.openN : st.focusN
    const [x0, y0] = L.arr.at(from)
    const R = 1.9 * L.arr.spacing
    let best = -1
    let bs = Infinity
    for (const n of L.arr.inRect(x0 - R, y0 - R, x0 + R, y0 + R)) {
      if (n === from) continue
      const [x, y] = L.arr.at(n)
      const vx = (x - x0) * L.stretch
      const vy = y - y0
      const len = Math.hypot(vx, vy)
      const cos = (vx * dx + vy * dy) / (len * Math.hypot(dx, dy))
      if (cos < 0.5) continue
      const score = len * (1 + 2 * (1 - cos))
      if (score < bs) {
        bs = score
        best = n
      }
    }
    return best
  }
  const api = {
    step(dx, dy) {
      const n = neighbour(dx, dy)
      if (n < 0) return
      const L = live.current
      if (L.focus) L.onOpen && L.onOpen(L.items[L.dealt.itemAt(n)], n, { step: true })
      else glideTo(n, 0.4)
    },
    openFocused() {
      const L = live.current
      if (!L.items.length) return
      const n = st.target ? L.arr.nearest(st.target.x, st.target.y) : st.focusN
      L.onOpen && L.onOpen(L.items[L.dealt.itemAt(n)], n)
    },
    home() {
      const [x, y] = live.current.arr.at(0)
      const dist = Math.hypot(st.x.x - x, st.y.x - y)
      glideTo(0, Math.min(0.9, 0.4 + dist / 80))
    },
    camera: () => ({ x: st.x.x, y: st.y.x, zoom: st.z.x }),
    focusN: () => st.focusN,
  }
  useImperativeHandle(ref, () => api, [])
  useEffect(() => {
    window.__field = {
      ...api,
      setCamera(x, y, zoom) {
        st.target = null
        st.x.x = x
        st.y.x = y
        if (zoom) st.z.x = zoom
        invalidate()
      },
      list: () => st.list.map((e) => ({ n: e.n, id: e.it.id, name: e.it.name, city: e.it.mail.city, kind: e.it.kind, work: e.it.work, x: e.x, y: e.y, w: e.cw, h: e.ch, rot: e.rot, d: e.d, printed: hasPrint(printJob(e.it).key) })),
      // a seed's flat place (tiles), for scripted camera moves
      seedXY: (n) => live.current.arr.at(n),
      seedAt: (n) => {
        const e = st.list.find((x) => x.n === n)
        return e ? { x: e.x, y: e.y, w: e.cw, h: e.ch } : null
      },
      focusItem: () => {
        const L = live.current
        const it = L.items[L.dealt.itemAt(st.focusN)]
        return it ? { n: st.focusN, id: it.id, kind: it.kind } : null
      },
      moving: () => !!(st.raf || st.target || st.zTarget !== null || st.morph || st.fade),
      open: () => st.open.x,
      frames: () => [...st.frames],
      clearFrames: () => (st.frames.length = 0),
      prints: () => printStats(),
      heapMB,
      arrangement: () => live.current.arr.kind,
      items: () => live.current.items.length,
      neighbours: (count = 4000) => {
        const L = live.current
        // every pair of neighbouring seeds among the first `count`, by item (for the deal's check)
        const out = []
        const R = 1.45 * L.arr.spacing
        for (let n = 0; n < count; n++) {
          const [x, y] = L.arr.at(n)
          for (const m of L.arr.inRect(x - R, y - R, x + R, y + R)) {
            if (m >= n) continue
            const [mx, my] = L.arr.at(m)
            if (Math.hypot(mx - x, my - y) <= R) out.push([L.items[L.dealt.itemAt(m)].id, L.items[L.dealt.itemAt(n)].id])
          }
        }
        return out
      },
    }
    return () => {
      if (window.__field && window.__field.step === api.step) delete window.__field
    }
  }, [])

  return (
    <div className="x-plane" ref={box} style={{ background: ground }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={() => !st.drag && st.hoverN >= 0 && ((st.hoverN = -1), invalidate())}>
      <canvas ref={canvas} />
      <Caption ref={caption} light={isLight(ground)} />
    </div>
  )
})

export default Field
