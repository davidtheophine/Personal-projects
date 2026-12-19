// The day-0 GPU spike: the textbook basis drives Field + Grains + SandShade and the Schematic,
// side by side (Schematic left, Sand right), cycling through a few textbook figures.
//
//   spike.html             cycles the figures (hold, then a slow morph to the next)
//   spike.html?perf        perf mode: GPU timer queries and a 1-pixel readPixels every frame,
//                          exactly one sand step per frame
//   ?quality=low|med|high  ?grains=<texture side>  ?engraving  ?hold (no cycling)
//   ?gamma=<peak Γ>        the test drive's loudness (default 40: a loud tone, crisp lines)
//   ?layout=one|circle|three   one square plate, one circle plate, or three plates in one exposure
//
// window.__spike = { ready, frames, modes, mode, setMode(i, { reset }), setLayout(name),
//                    style(name), view({ zoom, center }), throwGrains(f), stats(), gpu, errors,
//                    fieldCheck(), legibility(), measure(), plateStats(), thumbs(),
//                    perf hooks: skip(list), fieldLoad({ N, K }), resetPerf(), setPerf(on, opts) }
import * as Engine from './render/Engine.js'
import { Field } from './render/Field.js'
import { Grains } from './render/Grains.js'
import { SandShade } from './render/SandShade.js'
import { Schematic } from './render/Schematic.js'
import { cosineBasis, modeW, textbook, morph, shapesOf, evalShapes, MODES } from './render/testBasis.js'

const q = new URLSearchParams(location.search)
const perf = q.has('perf')
let cycling = !q.has('hold')
const errors = []
window.addEventListener('error', (e) => errors.push(String(e.message || e)))
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.stack || e.reason)))
const origError = console.error
console.error = (...a) => {
  errors.push(a.map(String).join(' ').slice(0, 2000))
  origError(...a)
}

const stage = document.getElementById('stage')
Engine.setQuality(q.get('quality') || 'high')
Engine.mount(stage)
Engine.setPerf(perf)
const Q = Engine.getQuality()

const N = 32
const basis = cosineBasis(N)
const field = new Field({ F: Q.field, plates: Number(q.get('fieldPlates')) || 4 })
for (let p = 0; p < Math.min(3, field.layout.plates); p++) field.setBasis(p, basis)
const grains = new Grains({ field, size: Number(q.get('grains')) || Q.grains, splat: Number(q.get('splat')) || Q.splat, seed: 1 })
const sand = new SandShade({ grains })
const schematic = new Schematic({ field })
for (let p = 0; p < 3; p++) {
  grains.setDrive(p, { x: 0, y: 0, boltMm: 8.4 })
  schematic.setDrive(p, 0, 0)
}
if (q.has('engraving')) schematic.params.style = 'engraving'
let layout = 'one'
let view = { zoom: 1, center: [0, 0] }
let skip = new Set() // perf ablation: 'field', 'step', 'splat', 'sand', 'schematic'
let load = null // perf: a frame re-sent to plate 0 every frame (the rig's case)

// peak Γ = √(2 max V) of the test drive (?gamma=). A real plate under a loud tone runs at tens of
// g, and that is what draws thin, crisp lines: at Γ ≈ 3 (testBasis's default) the quiet zone
// below 1 g is a third of the plate and the sand gathers in broad bands.
const GAMMA = Number(q.get('gamma')) || 40
const Ws = MODES.map((m) => modeW(m.n, m.m, m.sign, N))
const frames = MODES.map((m) => textbook(m.n, m.m, m.sign, basis, { gamma: GAMMA }))
const HOLD = 9
const MORPH = 3
let mode = 0
let modeStart = -1
let shownKey = ''
let acc = 0

const sup = (k) => (k === 1 ? '' : String(k))
const formula = (m) => `cos ${sup(m.n)}πx cos ${sup(m.m)}πy ${m.sign > 0 ? '+' : '−'} cos ${sup(m.m)}πx cos ${sup(m.n)}πy`
const capLeft = document.getElementById('cap-left')
const capRight = document.getElementById('cap-right')
capRight.textContent = `Salt on steel, ${grains.count.toLocaleString('en')} grains`

function shapesFor(t) {
  const n = MODES.length
  if (!cycling || t < HOLD) return { key: `m${mode}`, frame: frames[mode], label: formula(MODES[mode]) }
  const s = Math.min(1, (t - HOLD) / MORPH)
  const next = (mode + 1) % n
  const ks = Math.round(s * 90) / 90
  return {
    key: `m${mode}-${next}-${ks}`,
    frame: ks >= 1 ? frames[next] : morph(Ws[mode], Ws[next], ks, basis, { gamma: GAMMA }),
    label: `${formula(MODES[mode])}  →  ${formula(MODES[next])}`,
  }
}

Engine.onFrame(({ time, dt }) => {
  if (modeStart < 0) modeStart = time
  let t = time - modeStart
  if (cycling && t >= HOLD + MORPH) {
    mode = (mode + 1) % MODES.length
    modeStart = time
    t = 0
  }
  const { key, frame, label } = shapesFor(t)
  if (load) {
    field.setShapes(0, load)
  } else if (key !== shownKey) {
    field.setShapes(0, frame)
    // three plates: the next figures on plates 1 and 2
    for (let p = 1; p < Math.min(3, field.layout.plates); p++) field.setShapes(p, layout === 'three' ? frames[(mode + p) % MODES.length] : null)
    shownKey = key
    capLeft.textContent = layout === 'three' ? `three plates: ${[0, 1, 2].map((p) => MODES[(mode + p) % MODES.length].name).join(', ')}` : label
  }
  if (!skip.has('field')) field.update()

  if (skip.has('step')) {
    // ablation: no sand step
  } else if (perf) {
    grains.step(1 / 60)
  } else {
    acc += dt
    let steps = 0
    while (acc >= 1 / 60 && steps < 4) {
      grains.step(1 / 60)
      acc -= 1 / 60
      steps++
    }
    if (steps === 4) acc = 0
  }
  if (!skip.has('splat')) grains.splat()

  const { width, height } = Engine.size()
  const left = { x: 0, y: 0, width: Math.floor(width / 2), height }
  const right = { x: Math.floor(width / 2), y: 0, width: width - Math.floor(width / 2), height }
  schematic.params.phase = time * Math.PI * 2 * 0.11
  if (!skip.has('schematic')) schematic.render({ rect: left })
  if (skip.has('sand')) {
    // ablation: no sand view
  } else if (layout === 'three') {
    // three plates in one exposure, stacked in the right half above the caption (the lowest rect
    // runs down to the bottom, its plate lifted clear of the caption)
    const foot = 56
    const h = Math.floor((height - foot) / 3)
    for (let p = 0; p < 2; p++) sand.render({ plate: p, rect: { x: right.x, y: height - (p + 1) * h, width: right.width, height: h }, fit: 0.9 })
    const low = height - 2 * h
    const side = 0.9 * Math.min(right.width, h)
    const lift = foot + h / 2 - low / 2
    sand.render({ plate: 2, rect: { x: right.x, y: 0, width: right.width, height: low }, fit: side / Math.min(right.width, low), center: [0, -lift / side] })
  } else {
    sand.render({ rect: right, zoom: view.zoom, center: view.center })
  }
})

function setLayout(name) {
  layout = name
  field.setPlateShape(0, name === 'circle' ? 'circle' : 'square')
  grains.setPlates(name === 'three' ? [{ share: 1 }, { share: 1 }, { share: 1 }] : [{ share: 1 }])
  schematic.params.plates = name === 'three' ? [0, 1, 2] : [0]
  capRight.textContent = name === 'three' ? 'Salt on steel, three plates in one exposure' : `Salt on steel, ${grains.count.toLocaleString('en')} grains`
  shownKey = ''
  modeStart = -1
}
if (q.get('layout')) setLayout(q.get('layout'))

// ------------------------------------------------------------------------------- checks

// A synchronous float read of one attachment (half-float targets read back as RGBA/FLOAT, which
// WebGL2 always allows for float colour buffers). For checks only: it stalls the GPU.
function readFloatSync(target, attachment, x, y, w, h) {
  const r = Engine.getRenderer()
  const gl = r.getContext()
  const fb = r.properties.get(target).__webglFramebuffer
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.readBuffer(gl.COLOR_ATTACHMENT0 + attachment)
  const out = new Float32Array(w * h * 4)
  gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, out)
  r.resetState()
  return out
}

// The GPU field against the CPU reference, at a few texels of the atlas.
async function fieldCheck() {
  const r = Engine.getRenderer()
  const F = field.layout.F
  const frame = frames[mode]
  const points = [
    [37, 91],
    [128, 300],
    [255, 255],
    [400, 77],
    [F - 3, F - 9],
  ].map(([i, j]) => [Math.min(F - 1, i), Math.min(F - 1, j)])
  let worst = 0
  let worstShape = 0
  const ref = evalShapes(frame, basis, 0.1, 0.1)
  let scaleV = 0
  let scaleG = 0
  let scaleU = 0
  for (const [i, j] of points) {
    const x = -0.5 + (i + 0.5) / F
    const y = -0.5 + (j + 0.5) / F
    const e = evalShapes(frame, basis, x, y)
    scaleV = Math.max(scaleV, Math.abs(e.V), ref.V)
    scaleG = Math.max(scaleG, Math.hypot(e.Vx, e.Vy), e.A)
    scaleU = Math.max(scaleU, Math.abs(e.u[0]))
  }
  for (const [i, j] of points) {
    const buf = new Float32Array(4)
    await r.readRenderTargetPixelsAsync(field.atlas, i, j, 1, 1, buf, undefined, 0)
    const s0 = new Float32Array(4)
    await r.readRenderTargetPixelsAsync(field.atlas, i, j, 1, 1, s0, undefined, 1)
    const x = -0.5 + (i + 0.5) / F
    const y = -0.5 + (j + 0.5) / F
    const e = evalShapes(frame, basis, x, y)
    worst = Math.max(worst, Math.abs(buf[0] - e.V) / scaleV, Math.abs(buf[1] - e.Vx) / scaleG, Math.abs(buf[2] - e.Vy) / scaleG, Math.abs(buf[3] - e.A) / scaleG)
    worstShape = Math.max(worstShape, Math.abs(s0[0] - e.u[0]) / scaleU)
  }
  return { mode: MODES[mode].name, maxRelErrField: worst, maxRelErrShape0: worstShape }
}

// How much of the resting sand sits on the textbook nodal lines (analytic), against the share of
// the plate that band covers (what an even sprinkle scores).
function legibility({ band = 0.012 } = {}) {
  if (layout !== 'one') return null
  const R = grains.splatRes
  const buf = readFloatSync(grains.trail[grains.trailCur], 0, 0, 0, R, R)
  const m = MODES[mode]
  const n = m.n * Math.PI
  const k = m.m * Math.PI
  const sg = m.sign
  let maxF = 0
  for (let j = 0; j < 128; j++) {
    for (let i = 0; i < 128; i++) {
      const x = (i + 0.5) / 128
      const y = (j + 0.5) / 128
      maxF = Math.max(maxF, Math.abs(Math.cos(n * x) * Math.cos(k * y) + sg * Math.cos(k * x) * Math.cos(n * y)))
    }
  }
  let total = 0
  let on = 0
  let quiet = 0
  let bandArea = 0
  for (let j = 0; j < R; j++) {
    const y = (j + 0.5) / R
    for (let i = 0; i < R; i++) {
      const x = (i + 0.5) / R
      const o = (j * R + i) * 4
      const d = buf[o]
      const f = Math.cos(n * x) * Math.cos(k * y) + sg * Math.cos(k * x) * Math.cos(n * y)
      const fx = -n * Math.sin(n * x) * Math.cos(k * y) - sg * k * Math.sin(k * x) * Math.cos(n * y)
      const fy = -k * Math.cos(n * x) * Math.sin(k * y) - sg * n * Math.cos(k * x) * Math.sin(n * y)
      const dist = Math.abs(f) / Math.max(Math.hypot(fx, fy), 1e-9)
      const gamma = (GAMMA * Math.abs(f)) / maxF
      const isOn = dist < band
      if (isOn) bandArea++
      total += d
      if (isOn) on += d
      if (gamma < grains.params.threshold) quiet += d
    }
  }
  return {
    mode: m.name,
    restingGrains: Math.round(total),
    onLines: total ? on / total : 0,
    inQuietZone: total ? quiet / total : 0,
    bandShareOfPlate: bandArea / (R * R),
    bandMm: band * grains.plateMeters * 1000,
  }
}

window.__spike = {
  ready: true,
  get frames() {
    return Engine.perfStats().frames
  },
  modes: MODES.map((m) => m.name),
  get mode() {
    return MODES[mode].name
  },
  setMode(i, { reset = true } = {}) {
    cycling = false
    mode = ((i % MODES.length) + MODES.length) % MODES.length
    modeStart = -1
    shownKey = ''
    if (reset) grains.reset()
  },
  setLayout,
  get layout() {
    return layout
  },
  view(v = {}) {
    view = { zoom: v.zoom ?? 1, center: v.center ?? [0, 0] }
  },
  measure: () => grains.measure(),
  maps: () => grains.legibilityMaps(),
  // 256² thumbnails of both views through Engine.snapshot (async readback), as data URLs
  async thumbs() {
    const rect = (w, h) => ({ x: 0, y: 0, width: w, height: h })
    const sandUrl = await Engine.snapshot((t, { width, height }) => sand.render({ target: t, rect: rect(width, height) }), { as: 'dataURL' })
    const schematicUrl = await Engine.snapshot((t, { width, height }) => schematic.render({ target: t, rect: rect(width, height) }), { as: 'dataURL' })
    return { sand: sandUrl, schematic: schematicUrl }
  },
  // perf: skip passes, and/or re-send plate 0 a K-shape frame on an N basis every frame
  skip(list = []) {
    skip = new Set(list)
  },
  fieldLoad(opts) {
    if (!opts) {
      load = null
      field.setBasis(0, basis)
      shownKey = ''
      return
    }
    const n = opts.N ?? 48
    const b = cosineBasis(n)
    field.setBasis(0, b)
    const Ws = Array.from({ length: opts.K ?? 2 }, (_, k) => {
      const m = MODES[k % MODES.length]
      return modeW(m.n, m.m, m.sign, n)
    })
    load = shapesOf(Ws, b, { gamma: GAMMA })
  },
  resetPerf: () => Engine.resetPerf(),
  setPerf: (on, o) => Engine.setPerf(on, o),
  style(name) {
    schematic.params.style = name
    capLeft.classList.toggle('paper', name === 'engraving')
  },
  throwGrains(f = 0.3) {
    grains.throwGrains(f)
  },
  stats() {
    return { ...Engine.perfStats(), quality: Engine.getQuality(), grains: grains.count, splat: grains.splatRes, field: field.layout.F, errors: [...errors, ...Engine.errors()] }
  },
  get gpu() {
    return Engine.gpuInfo()
  },
  get errors() {
    return [...errors, ...Engine.errors()]
  },
  fieldCheck,
  legibility,
  plateStats: () => field.readStats(),
}
