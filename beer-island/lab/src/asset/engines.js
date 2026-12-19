// The bottle's engines (the app's own, ../../../src/engine) and the one animation frame they
// share. Plain JS: the React parts (Stage.jsx, Render.jsx, sections.jsx) talk to it.
//
//   the stage engine   the live canvas. It moves between Alone and the island; while Every state
//                      is up it renders that view's sixteen stills instead (it's idle otherwise)
//   the thumb engine   ONE offscreen engine for every thumbnail and for the Every bottle lineup,
//                      fed by a queue: what's on screen first, then what's nearest, one kind at a
//                      time (a kind switch rebuilds the shader, so it's compiled off the main
//                      thread and the jobs of that kind go together). It pauses while a pointer is
//                      down or the page is scrolling, so a drag never stutters.
//
// Everything the queue renders is the product shot: phone upright, needle at 0° (neck up), so
// the bottles' shapes read side by side. The live stage starts at 35°.
//
// Every look handed to an engine is a whole design (normalizeLook): setLook merges, so a partial
// one would keep the last design's fields.
import { BottleEngine } from '@engine/BottleEngine.js'
import { TEMPLATES, normalizeLook } from '@engine/look.js'
import { keyOf } from '../lab/vary.js'

const G = 9.81
export const DEG = Math.PI / 180
export const UPRIGHT = [0, -G, 0]
export const FLAT = [0, 0, -G]
const ZERO = [0, 0, 0]
const STILL = { t: 1.5, seed: 7 } // every still is the same moment of the same pour
export const THUMB_PT = 200 // a thumbnail's render, CSS px (shown at 100 and smaller)
const QUEUE_ANGLE = 0
const LIVE_START = 35 * DEG
const MAX_LIVE_PX = 1600 // the live canvas's backing store, per side, at most
const SHEET_BUDGET_MS = 12
const QUEUE_BUDGET_MS = 8 // a queued render only starts if the frame has used less than this
const ATTRS = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }

export const pixelRatio = () => Math.max(1, Math.min(3, window.devicePixelRatio || 1))
const now = () => performance.now()
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/** A whole design, as the engine wants it (every field, no name). */
export function full(design) {
  const { name, ...look } = normalizeLook(design || {})
  return look
}
/** A design's identity for rendering. */
export const lookKey = (design) => keyOf(full(design))

// ---- making engines ------------------------------------------------------------------------
function makeEngine(px, look) {
  const canvas = document.createElement('canvas')
  canvas.width = px
  canvas.height = px
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })
  const gl = canvas.getContext('webgl2', ATTRS)
  if (!gl) throw new Error('this browser has no WebGL2, which the bottle needs')
  const engine = new BottleEngine({ gl, canvas, width: px, height: px, look: full(look) })
  engine.setQuality(1, false) // a lab judges the look: full quality, never stepped down
  return { canvas, gl, engine }
}

// The shaders the scene needs, compiled without blocking the page (three polls
// KHR_parallel_shader_compile), so a kind switch never freezes the live bottle. (At most 8 s: a
// lost context must not leave the stage waiting forever.)
function compiled(engine) {
  let job
  try {
    job = Promise.resolve(engine.renderer.compileAsync(engine.scene, engine.camera)).catch(() => {})
  } catch {
    job = Promise.resolve()
  }
  return Promise.race([job, new Promise((r) => setTimeout(r, 8000))])
}
const broken = (engine) => (engine.renderer.info.programs || []).some((p) => p.diagnostics && p.diagnostics.runnable === false)

/** The share of a canvas (or image) that isn't black, sampled at n × n. */
export function litFraction(source, n = 32) {
  const c = document.createElement('canvas')
  c.width = n
  c.height = n
  const x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(source, 0, 0, n, n)
  const d = x.getImageData(0, 0, n, n).data
  let lit = 0
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 36) lit++
  return lit / (n * n)
}

const errorsSeen = new Set()
function report(e) {
  const m = String((e && e.stack) || e)
  if (errorsSeen.has(m)) return
  errorsSeen.add(m)
  console.error('[bottle]', e)
}

// ---- the live stage ------------------------------------------------------------------------
const S = {
  stage: null,
  thumb: null,
  view: 'alone',
  slot: null, // the element the live canvas is in, while a live view shows it
  key: '', // the design on the stage engine
  compiling: null, // a kind switch compiling on the stage engine (frames wait for it)
  dirty: false, // the stage engine drew stills since it was last live
  // the simulated phone
  tilt: 0, // degrees: 0 upright, 90 flat on its back
  tiltNow: 0,
  tiltVel: 0,
  base: LIVE_START, // where the bar is: the needle's target, radians clockwise from screen-up
  walking: false,
  walkT: 0,
  walkAmp: 0,
  walkOff: 0,
  arrived: false,
  drag: null,
  sheet: null,
  raf: 0,
  last: 0,
}
export const isLiveView = (v) => v === 'alone' || v === 'in-use'
const gravityOf = (deg) => [0, -G * Math.cos(deg * DEG), -G * Math.sin(deg * DEG)]

// a little store, for the Motion section
const listeners = new Set()
const snapOf = () => ({ view: S.view, live: isLiveView(S.view), walking: S.walking, arrived: S.arrived, tilt: S.tilt })
let snap = snapOf()
function changed() {
  snap = snapOf()
  for (const f of listeners) f()
}
export const subscribe = (f) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
export const getSnapshot = () => snap

export function setView(view) {
  if (view === S.view) return
  S.view = view
  if (!isLiveView(view) && S.drag) S.drag = null
  changed()
}

/** Put the live canvas in `el`, `pt` CSS px square. */
export function attach(el, pt) {
  const st = S.stage
  if (!st || !el) return
  if (st.canvas.parentElement !== el) el.appendChild(st.canvas)
  S.slot = el
  const px = Math.min(MAX_LIVE_PX, Math.round(pt * pixelRatio()))
  const resized = st.engine.width !== px || st.engine.height !== px
  if (resized) st.engine.setSize(px, px)
  if (S.dirty) restoreLive()
  // draw now, so a resized (cleared) canvas never shows a black frame
  if ((resized || S.dirty) && !S.compiling) safe(() => st.engine.render())
}
export function detach(el) {
  if (!S.stage || S.slot !== el) return
  S.slot = null
  if (S.stage.canvas.parentElement === el) el.removeChild(S.stage.canvas)
}
function restoreLive() {
  const e = S.stage.engine
  e.setPose({ gravity: gravityOf(S.tiltNow), userAccel: ZERO, rotationRate: ZERO })
  e.snapNeedle(S.base + S.walkOff)
  S.dirty = false
}
function safe(fn) {
  try {
    fn()
  } catch (e) {
    report(e)
  }
}

/** The design in the middle of the lab. */
export function setLook(design) {
  const st = S.stage
  if (!st) return
  const key = lookKey(design)
  if (key === S.key) return
  S.key = key
  const look = full(design)
  const kindChanged = look.kind !== st.engine.kind
  st.engine.setLook(look)
  if (kindChanged) {
    const token = {}
    S.compiling = token
    compiled(st.engine).then(() => {
      if (S.compiling !== token) return
      S.compiling = null
      if (S.slot && isLiveView(S.view)) safe(() => st.engine.render())
    })
  }
}

// ---- Motion: what the buttons do (on the live stage only; none of it is a design field) ----
const live = () => S.stage && isLiveView(S.view)
export function spin() {
  if (live()) S.stage.engine.trigger('spin')
}
export function shake() {
  if (live()) S.stage.engine.trigger('shake')
}
/** Turn to face somewhere new: the bar is now 70–160° round, either way. */
export function swing() {
  if (!live()) return
  const turn = (70 + Math.random() * 90) * DEG
  S.base += Math.random() < 0.5 ? -turn : turn
}
export function setWalking(on) {
  on = !!on
  if (on === S.walking) return
  if (on) {
    S.walkT = 0
  } else {
    S.base += S.walkOff // keep where the stroll left it
    S.walkOff = 0
  }
  S.walking = on
  changed()
}
/** You're here: the bottle stands up and the cap comes off (Leave puts it back). */
export function arrive() {
  if (!live() || S.arrived) return
  if (S.walking) setWalking(false)
  S.base = 0
  S.walkOff = 0
  S.arrived = true
  S.stage.engine.trigger('arrive')
  changed()
}
export function leave() {
  if (!S.stage || !S.arrived) return
  S.arrived = false
  S.stage.engine.trigger('depart')
  changed()
}
export function setTilt(deg) {
  S.tilt = clamp(Number(deg) || 0, 0, 90)
  changed()
}
export function dragStart(x, degPerPx) {
  S.drag = { x0: x, base0: S.base, k: degPerPx * DEG }
}
export function dragMove(x) {
  if (S.drag) S.base = S.drag.base0 + (x - S.drag.x0) * S.drag.k
}
export function dragEnd() {
  S.drag = null
}

// A stroll: the street bends (a slow drift of the bearing), every step bounces the phone, and
// the body sways once every two steps.
const STEP_HZ = 1.85
const drift = (t) => 16 * DEG * Math.sin((2 * Math.PI * t) / 11) + 7 * DEG * Math.sin((2 * Math.PI * t) / 4.3 + 1.1) + 2 * DEG * Math.sin(Math.PI * STEP_HZ * t)
function walkAccel(dt, gravity) {
  S.walkAmp += ((S.walking ? 1 : 0) - S.walkAmp) * Math.min(1, dt / 0.5)
  if (!S.walking && S.walkAmp < 0.003) {
    S.walkAmp = 0
    return ZERO
  }
  S.walkT += dt
  const t = S.walkT
  if (S.walking) S.walkOff = drift(t) - drift(0)
  const bounce = S.walkAmp * (1.1 * Math.sin(2 * Math.PI * STEP_HZ * t) + 0.35 * Math.sin(4 * Math.PI * STEP_HZ * t + 0.7)) // m/s²
  const sway = S.walkAmp * 0.35 * Math.sin(Math.PI * STEP_HZ * t)
  return [sway, (-gravity[1] / G) * bounce, (-gravity[2] / G) * bounce]
}

function liveStep(dt) {
  const e = S.stage.engine
  // the phone tilts like a hand turns it: critically damped, about a quarter of a second
  const w = 12
  const h = Math.min(dt, 1 / 30)
  S.tiltVel += (w * w * (S.tilt - S.tiltNow) - 2 * w * S.tiltVel) * h
  S.tiltNow += S.tiltVel * h
  const gravity = gravityOf(S.tiltNow)
  const userAccel = walkAccel(dt, gravity)
  // tipping the top away is a negative turn about x (CoreMotion's frame): the lights swim a little
  e.setPose({ gravity, userAccel, rotationRate: [-S.tiltVel * DEG, 0, 0] })
  e.setTarget(S.base + S.walkOff)
  e.frame(dt)
}

// ---- Every state: sixteen stills on the (otherwise idle) stage engine ----------------------
/** cells: [{ el: canvas, angle (radians), gravity }], drawn at px × px; or null. */
export function setSheet(cells, px) {
  S.sheet = cells && cells.length ? { px, cells: cells.map((c) => ({ ...c, drawn: '', at: 0, ctx: null })) } : null
}
function sheetStep(t0) {
  const sh = S.sheet
  const e = S.stage.engine
  if (S.arrived) leave() // a still always has its cap
  let cell = null
  while (now() - t0 < SHEET_BUDGET_MS) {
    cell = null
    for (const c of sh.cells) if (c.drawn !== S.key && (!cell || c.at < cell.at)) cell = c
    if (!cell) break
    if (e.width !== sh.px || e.height !== sh.px) e.setSize(sh.px, sh.px)
    S.dirty = true
    e.setPose({ gravity: cell.gravity, userAccel: ZERO, rotationRate: ZERO })
    if (Array.isArray(e.tilt)) e.tilt[0] = e.tilt[1] = 0 // no leftover parallax from the live view
    e.snapNeedle(cell.angle)
    e.renderStill(STILL)
    if (!cell.ctx) cell.ctx = cell.el.getContext('2d')
    cell.ctx.drawImage(S.stage.canvas, 0, 0, cell.el.width, cell.el.height)
    cell.drawn = S.key
    cell.at = now()
  }
}

// ---- the queue: thumbnails and the lineup, on the one offscreen engine ----------------------
const cache = new Map() // key → blob URL
const waiting = new Map() // key → { key, design, kind, px, born }
const subs = new Map() // key → Set<{ el, clips, onReady }>
const encoding = new Set()
let switching = false // a kind switch compiling on the thumb engine
const pointers = new Set()
let quietUntil = 0

export const renderKey = (design, px) => `${lookKey(design)}@${px}`
export const cached = (key) => cache.get(key)

// The cache keeps the newest renders; an old one goes only when nothing shows it or waits for it
// (an <img> still showing a released URL would break when the lab remounts it).
const CACHE_MAX = 360
const CACHE_KEEP = 300
function trim() {
  if (cache.size <= CACHE_MAX) return
  const shown = new Set([...document.querySelectorAll('img')].map((i) => i.getAttribute('src')))
  for (const [key, url] of cache) {
    if (cache.size <= CACHE_KEEP) break
    if (shown.has(url) || subs.has(key)) continue
    cache.delete(key)
    URL.revokeObjectURL(url)
  }
}

/** Ask for a render of `design` at px × px; onReady(url) when it's drawn. Returns a cancel. */
export function request(key, design, px, el, onReady) {
  const hit = cache.get(key)
  if (hit) {
    onReady(hit)
    return () => {}
  }
  let set = subs.get(key)
  if (!set) subs.set(key, (set = new Set()))
  const sub = { el, clips: null, onReady }
  set.add(sub)
  if (!waiting.has(key) && !encoding.has(key)) {
    const look = full(design)
    waiting.set(key, { key, design: look, kind: look.kind, px, born: now() })
  }
  return () => {
    set.delete(sub)
    if (!set.size) {
      subs.delete(key)
      waiting.delete(key)
    }
  }
}

// how far an element is from being seen: 0 on screen, else the gap in px (Infinity: hidden)
function clipsOf(el) {
  const out = []
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p)
    if (s.overflowX !== 'visible' || s.overflowY !== 'visible') out.push(p)
  }
  return out
}
function distanceToView(sub) {
  const el = sub.el
  if (!el || !el.isConnected) return Infinity
  const r = el.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return Infinity
  if (!sub.clips) sub.clips = clipsOf(el)
  let L = 0
  let T = 0
  let R = window.innerWidth
  let B = window.innerHeight
  for (const c of sub.clips) {
    const q = c.getBoundingClientRect()
    L = Math.max(L, q.left)
    T = Math.max(T, q.top)
    R = Math.min(R, q.right)
    B = Math.min(B, q.bottom)
  }
  const dx = Math.max(L - r.right, 0, r.left - R)
  const dy = Math.max(T - r.bottom, 0, r.top - B)
  return Math.hypot(dx, dy)
}

// on screen first (and the engine's kind before another), then nearest, then oldest
function pick() {
  const kind = S.thumb.engine.kind
  let best = null
  let bestScore = Infinity
  for (const job of waiting.values()) {
    let d = Infinity
    for (const s of subs.get(job.key) || []) d = Math.min(d, distanceToView(s))
    if (d === Infinity) continue
    const other = job.kind !== kind
    const score = (d > 0 ? 1e6 + d + (other ? 600 : 0) : other ? 1000 : 0) + job.born * 1e-9
    if (score < bestScore) {
      bestScore = score
      best = job
    }
  }
  return best
}

function queueStep(t0) {
  const th = S.thumb
  if (!th || switching || !waiting.size) return
  if (pointers.size || now() < quietUntil) return
  if (now() - t0 > QUEUE_BUDGET_MS) return
  const job = pick()
  if (!job) return
  const e = th.engine
  if (job.kind !== e.kind) {
    // a new shape: rebuild for it and let the shader compile in the background
    switching = true
    e.setLook(job.design)
    compiled(e).then(() => (switching = false))
    return
  }
  waiting.delete(job.key)
  encoding.add(job.key)
  e.setLook(job.design)
  if (e.width !== job.px || e.height !== job.px) e.setSize(job.px, job.px)
  e.setPose({ gravity: UPRIGHT, userAccel: ZERO, rotationRate: ZERO })
  e.snapNeedle(QUEUE_ANGLE)
  e.renderStill(STILL)
  // (the canvas is copied now; the PNG is encoded off this task)
  th.canvas.toBlob((blob) => {
    encoding.delete(job.key)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    cache.set(job.key, url)
    for (const s of subs.get(job.key) || []) s.onReady(url)
    trim()
  })
}

function listen() {
  const up = (e) => pointers.delete(e.pointerId)
  window.addEventListener('pointerdown', (e) => pointers.add(e.pointerId), true)
  window.addEventListener('pointerup', up, true)
  window.addEventListener('pointercancel', up, true)
  window.addEventListener('pointermove', (e) => e.buttons === 0 && pointers.size && pointers.clear(), { capture: true, passive: true })
  window.addEventListener('blur', () => pointers.clear())
  const quiet = () => (quietUntil = now() + 220)
  window.addEventListener('wheel', quiet, { capture: true, passive: true })
  document.addEventListener('scroll', quiet, { capture: true, passive: true })
}

// ---- the frame -------------------------------------------------------------------------------
function loop(t) {
  S.raf = requestAnimationFrame(loop)
  const dt = S.last ? Math.min(0.1, (t - S.last) / 1000) : 1 / 60
  S.last = t
  const t0 = now()
  if (S.stage && !S.compiling) {
    if (S.slot && isLiveView(S.view)) safe(() => liveStep(dt))
    else if (S.view === 'sheet' && S.sheet) safe(() => sheetStep(t0))
  }
  safe(() => queueStep(t0))
}

// ---- starting up -----------------------------------------------------------------------------
let booting = null
/** Make both engines, compile the bottle and draw a first frame. */
export function boot() {
  if (booting) return booting
  booting = (async () => {
    const look = TEMPLATES[0].design
    S.stage = makeEngine(Math.round(520 * pixelRatio()), look)
    S.key = lookKey(look)
    const e = S.stage.engine
    await compiled(e)
    e.setPose({ gravity: UPRIGHT, userAccel: ZERO, rotationRate: ZERO })
    e.snapNeedle(S.base)
    e.renderStill(STILL)
    if (broken(e)) throw new Error('the bottle’s shader didn’t compile (three’s log is in the console)')
    if (litFraction(S.stage.canvas) < 0.01) throw new Error('the bottle drew nothing')
    S.thumb = makeEngine(Math.round(THUMB_PT * pixelRatio()), look)
    await compiled(S.thumb.engine)
    listen()
    S.raf = requestAnimationFrame(loop)
    // (for the headless check: scripts/lab-check.mjs)
    window.__bottle = {
      stats: () => ({
        view: S.view,
        live: !!S.slot && isLiveView(S.view),
        compiling: !!S.compiling,
        switching,
        cached: cache.size,
        waiting: waiting.size,
        target: S.base + S.walkOff,
        walking: S.walking,
        arrived: S.arrived,
        tilt: S.tilt,
        tiltNow: S.tiltNow,
        kind: e.kind,
        thumbKind: S.thumb.engine.kind,
        engine: e.stats(),
        sheetDrawn: S.sheet ? S.sheet.cells.filter((c) => c.drawn === S.key).length : 0,
      }),
      stageLit: () => litFraction(S.stage.canvas),
      lit: litFraction,
    }
  })()
  return booting
}

if (import.meta.hot) import.meta.hot.accept(() => window.location.reload())
