// The experiments that run the app's real engine: the same SandEngine and the same GLSL files your
// phone runs (src/engine/), drawing into a canvas here instead of an expo-gl view. With the same
// defaults (your tune), they look like the phone because they are the phone's renderer.
// Served by `npm run learn`: browsers won't load modules from file://.
import { SandEngine } from '../src/engine/SandEngine.js'
import { createParams } from '../src/lib/params.js'
import { PARAMS, SEA } from '../src/config.js'
import { sunDrawing, DEMO_BRUSH } from '../src/demo.js'
import { SEA_COLS, FORCES } from '../src/engine/wave.js'

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s))
const DPR = Math.min(window.devicePixelRatio || 1, 2)
// Pixels per CSS px for the sand. The shader fades grain detail out when a grain covers fewer
// than ~2 pixels (so it never shimmers), and on a phone every grain gets about 4. A 1x monitor
// would get 1.3 and see smooth, leathery sand, so render at 2x everywhere and let the browser
// scale it down. (?scale=1 makes headless screenshots faster.)
const SCALE = Number(new URLSearchParams(location.search).get('scale')) || 2
const now = () => performance.now() / 1000
// the same context the app asks for on the web (src/components/SandView.jsx)
const CONTEXT = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' }

function fit(canvas, scale = SCALE) {
  const w = Math.max(2, Math.round(canvas.clientWidth * scale))
  const h = Math.max(2, Math.round(canvas.clientHeight * scale))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
}

// How wet the sand on your phone is, a fraction f of the way down the screen: the shader's own
// gradient toward the sea (seaT in render.glsl.js) on an 874 pt screen, sea at its resting line.
// The magnified experiments show a small patch of beach, so they get that patch's wetness, evenly.
function phoneWet(f) {
  const H = 874
  const seaY = 59 + SEA.shoreOffset // below the status bar, then the resting line
  const t = Math.min(1, Math.max(0, 1 - (f * H - seaY) / (H * 0.85)))
  return Math.min(1, PARAMS.wetness + PARAMS.seaGradient * t * t)
}
const PATCH = { wetness: phoneWet(0.4), seaGradient: 0 }

// One real engine on one canvas. zoom = CSS px per pt of beach (1 = life size, like the phone).
// sea: 'away' (far off), 'above' (resting just above the top edge, so the sand gets wetter toward
// it as on the phone), 'phone' (resting line near the top, like the app) or a fraction of the
// height where the resting line should sit.
class Real {
  constructor(canvas, { zoom = 1, sea = 'away', params = {} } = {}) {
    this.canvas = canvas
    this.zoom = zoom
    this.sea = sea
    fit(canvas)
    this.gl = canvas.getContext('webgl2', CONTEXT)
    if (!this.gl) throw new Error('This experiment needs WebGL2.')
    this.params = createParams({ ...PARAMS, stick: 0, clouds: 0, ...params })
    this.engine = new SandEngine(this.gl, { pixelRatio: SCALE * zoom, native: false, params: this.params, log: () => {} })
    this.layout()
  }
  get W() {
    return this.canvas.width / (SCALE * this.zoom)
  }
  get H() {
    return this.canvas.height / (SCALE * this.zoom)
  }
  layout() {
    let inset = 0
    if (this.sea === 'away') inset = -4000
    else if (this.sea === 'above') inset = -60 - SEA.shoreOffset
    else if (typeof this.sea === 'number') inset = this.H * this.sea - SEA.shoreOffset
    this.engine.setLayout({ insetTop: inset })
  }
  setZoom(z) {
    this.zoom = z
    this.engine.pixelRatio = SCALE * z
    this.engine.world = null // rebuild the textures at the new scale
    this.layout()
  }
  pt(e) {
    const r = this.canvas.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * this.W, ((e.clientY - r.top) / r.height) * this.H]
  }
  frame() {
    const w = this.canvas.width
    const h = this.canvas.height
    fit(this.canvas)
    if (w !== this.canvas.width || h !== this.canvas.height) this.layout()
    this.engine.frame(performance.now())
  }
}

// Render loop: only experiments that are on screen draw, and each engine is only built (its
// shaders compiled) the first time its experiment scrolls into view.
const entries = []
function register(el, make) {
  const entry = { el, make, inst: null, visible: false, failed: false }
  entries.push(entry)
  new IntersectionObserver(
    (es) => {
      for (const e of es) entry.visible = e.isIntersecting
      if (entry.visible && !entry.inst && !entry.failed) {
        try {
          entry.inst = entry.make()
        } catch (err) {
          entry.failed = true
          console.error(err)
          showError(el, err)
        }
      }
    },
    { rootMargin: '200px' },
  ).observe(el)
  return entry
}
function loop() {
  for (const e of entries) if (e.visible && e.inst) e.inst.tick()
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

function showError(el, err) {
  const d = document.createElement('div')
  d.className = 'unsupported'
  d.textContent = String(err && err.message ? err.message : err)
  el.replaceWith(d)
}

// the app's demo sun, with its brush scaled down when the view is smaller than a phone screen
// (on a phone-width page the experiment is only ~190 pt tall, and a 30 pt brush makes blobs)
function sun(real) {
  const k = Math.min(1, Math.min(real.W, real.H) / 402)
  return [sunDrawing(real.W, real.H), { brushSize: DEMO_BRUSH.brushSize * k, depth: DEMO_BRUSH.depth * Math.sqrt(k) }]
}

// read a demo's sliders, and call back as they move
function sliders(root, fmt, onChange) {
  const vals = {}
  for (const input of $$('input[data-u]', root)) {
    const k = input.dataset.u
    const show = () => {
      vals[k] = +input.value
      const out = $(`[data-v="${k}"]`, root)
      if (out) out.textContent = fmt[k] ? fmt[k](vals[k]) : vals[k]
    }
    show()
    input.addEventListener('input', () => {
      show()
      onChange(k, vals[k])
    })
  }
  return vals
}
const deg = (v) => `${v}°`
const pt = (v) => `${v} pt`

// draw strokes with a pointer, exactly as a finger does in the app
function drawWith(real, canvas, { pullBand = false } = {}) {
  let mode = null
  let samples = []
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    const [x, y] = real.pt(e)
    if (pullBand && y < real.engine.seaBand.bottom) {
      mode = 'pull'
      samples = [[y, now()]]
      real.engine.pullStart(x, y)
    } else {
      mode = 'draw'
      real.engine.strokeBegin(x, y, now())
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!mode) return
    const [x, y] = real.pt(e)
    if (mode === 'pull') {
      samples.push([y, now()])
      if (samples.length > 12) samples.shift()
      real.engine.pullMove(x, y)
    } else real.engine.strokeMove(x, y, now())
  })
  const end = () => {
    if (mode === 'pull') {
      const a = samples[0]
      const b = samples[samples.length - 1]
      real.engine.pullEnd(b && a && b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0)
    } else if (mode === 'draw') real.engine.strokeEnd(now())
    mode = null
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
}

// ---- views of the engine's own textures: height, slope, light ---------------------------------
const OVERLAY_VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`
const OVERLAY_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D u_d1;
uniform sampler2D u_d2;
uniform vec2 u_res;
uniform vec3 u_sun;
uniform float u_view;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  uv.y = 1.0 - uv.y;                    // the engine's textures count rows from the top
  vec4 d1 = texture(u_d1, uv);          // slope x, slope y, height (pt), ambient occlusion
  vec4 d2 = texture(u_d2, uv);          // sun shadow, groove direction, groove floor
  if (u_view < 0.5) { o = vec4(vec3(clamp(0.5 + d1.z / 48.0, 0.0, 1.0)), 1.0); return; }
  vec3 N = normalize(vec3(-d1.xy, 1.0));
  if (u_view < 1.5) { o = vec4(N * 0.5 + 0.5, 1.0); return; }
  float light = max(dot(N, u_sun), 0.0) * d2.x;
  o = vec4(vec3(pow(0.06 + 0.9 * light, 1.0 / 2.2)), 1.0);
}`
function overlay(gl) {
  const sh = (type, src) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const p = gl.createProgram()
  gl.attachShader(p, sh(gl.VERTEX_SHADER, OVERLAY_VS))
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, OVERLAY_FS))
  gl.linkProgram(p)
  const loc = (n) => gl.getUniformLocation(p, n)
  const L = { d1: loc('u_d1'), d2: loc('u_d2'), res: loc('u_res'), sun: loc('u_sun'), view: loc('u_view') }
  return (real, view) => {
    const e = real.engine
    if (!e.d1 || !e.d2) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, real.canvas.width, real.canvas.height)
    gl.disable(gl.BLEND)
    gl.colorMask(true, true, true, true)
    gl.useProgram(p)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, e.d1.tex)
    gl.uniform1i(L.d1, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, e.d2.tex)
    gl.uniform1i(L.d2, 1)
    gl.uniform2f(L.res, real.canvas.width, real.canvas.height)
    gl.uniform3f(L.sun, ...e.sunDir(real.params.values))
    gl.uniform1f(L.view, view)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    // (the engine re-binds everything it needs at the start of its next frame)
  }
}

// =========================================================================================
// Experiment 1, step 4 · the real shader
// =========================================================================================
function first() {
  const root = $('#demo-first')
  if (!root) return
  const canvas = $('canvas.real', root)
  const toy = $('canvas.toy', root)
  let step = 0
  const entry = register(canvas, () => {
    const real = new Real(canvas, {
      zoom: 2.2,
      params: { ...PATCH, idleLaps: 0, sunDirection: +$('input[data-u="az"]', root).value, sunHeight: +$('input[data-u="el"]', root).value },
    })
    return { real, tick: () => step === 3 && real.frame() }
  })
  root.addEventListener('step', (e) => {
    step = e.detail
    canvas.style.visibility = step === 3 ? 'visible' : 'hidden'
    toy.style.visibility = step === 3 ? 'hidden' : 'visible'
  })
  for (const input of $$('input[data-u="az"], input[data-u="el"]', root)) {
    input.addEventListener('input', () => {
      const r = entry.inst && entry.inst.real
      if (!r) return
      r.params.set(input.dataset.u === 'az' ? 'sunDirection' : 'sunHeight', +input.value)
    })
  }
}

// =========================================================================================
// Experiment 2 · draw in the real height map, and look at it four ways
// =========================================================================================
function height() {
  const root = $('#demo-height')
  if (!root) return
  const canvas = $('canvas', root)
  let view = 3
  let ripples = true
  const KEYS = { brush: 'brushSize', depth: 'depth', pile: 'berm', el: 'sunHeight', az: 'sunDirection' }
  let real = null
  const vals = sliders(root, { brush: pt, depth: pt, pile: (v) => `${Math.round(v * 100)}%`, el: deg, az: deg }, (k, v) => {
    if (real) real.params.set(KEYS[k], v)
  })
  register(canvas, () => {
    real = new Real(canvas, {
      sea: 'above',
      params: { idleLaps: 0, brushSize: vals.brush, depth: vals.depth, berm: vals.pile, sunHeight: vals.el, sunDirection: vals.az },
    })
    const draw = overlay(real.gl)
    drawWith(real, canvas)
    real.engine.drawStrokes(...sun(real))
    return {
      tick() {
        real.frame()
        if (view < 3) draw(real, view)
      },
    }
  })
  for (const b of $$('[data-view]', root)) {
    b.addEventListener('click', () => {
      view = +b.dataset.view
      $$('[data-view]', root).forEach((x) => x.classList.toggle('on', x === b))
    })
  }
  $('[data-act="clear"]', root).addEventListener('click', () => real && real.engine.clear())
  $('[data-act="sun"]', root).addEventListener('click', () => real && real.engine.drawStrokes(...sun(real)))
  const rb = $('[data-act="ripples"]', root)
  rb.addEventListener('click', () => {
    ripples = !ripples
    rb.classList.toggle('on', ripples)
    if (real) real.params.set('rippleHeight', ripples ? PARAMS.rippleHeight : 0)
  })
}

// =========================================================================================
// Experiment 3 · grains: the real shader, zoomed in, one layer at a time
// =========================================================================================
function grains() {
  const root = $('#demo-grains')
  if (!root) return
  const canvas = $('canvas', root)
  // the four switches are u_learn in render.glsl.js (always on in the app)
  const layers = { gaps: 1, domes: 1, colour: 1, glints: 1 }
  const learn = () => [layers.gaps, layers.domes, layers.colour, layers.glints]
  let real = null
  const vals = sliders(root, { zoom: (v) => `${v}×`, grain: (v) => `${v} pt`, el: deg, az: deg }, (k, v) => {
    if (!real) return
    if (k === 'zoom') real.setZoom(v)
    else real.params.set({ grain: 'grainSize', el: 'sunHeight', az: 'sunDirection' }[k], v)
  })
  register(canvas, () => {
    real = new Real(canvas, { zoom: vals.zoom, params: { ...PATCH, idleLaps: 0, grainSize: vals.grain, sunHeight: vals.el, sunDirection: vals.az } })
    real.engine.learn = learn()
    return { tick: () => real.frame() }
  })
  for (const b of $$('[data-layer]', root)) {
    b.addEventListener('click', () => {
      const k = b.dataset.layer
      layers[k] = layers[k] ? 0 : 1
      b.classList.toggle('on', !!layers[k])
      if (real) real.engine.learn = learn()
    })
  }
}

// =========================================================================================
// Experiment 4 · glitter and cloud shadows on the real sea
// =========================================================================================
function glitter() {
  const root = $('#demo-glitter')
  if (!root) return
  const canvas = $('canvas', root)
  let real = null
  const vals = sliders(root, { glitter: (v) => v.toFixed(2), el: deg, clouds: (v) => `${Math.round(v * 100)}%`, tilt: (v) => v.toFixed(2) }, (k, v) => {
    if (!real) return
    if (k === 'tilt') real.engine.setTilt(v * 0.8, -v * 0.35)
    else real.params.set({ glitter: 'glitter', el: 'sunHeight', clouds: 'clouds' }[k], v)
  })
  register(canvas, () => {
    real = new Real(canvas, { zoom: 1.6, sea: 0.7, params: { glitter: vals.glitter, sunHeight: vals.el, clouds: vals.clouds, cloudSpeed: 40 } })
    return { tick: () => real.frame() }
  })
}

// =========================================================================================
// Experiment 5 · the real sea, with its 14 points drawn on top
// =========================================================================================
function sea() {
  const root = $('#demo-sea')
  if (!root) return
  const canvas = $('canvas.gl', root)
  const ov = $('canvas.ov', root)
  const ctx = ov.getContext('2d')
  let real = null
  let showPoints = true
  let momentum = true
  const vals = sliders(root, { wb: (v) => v.toFixed(2), cs: (v) => v.toFixed(1), ws: (v) => v.toFixed(2) }, () => applyForces())
  // momentum off: the same sea, critically damped, so it can never overshoot: it slides back to
  // the line and stops there (what the old, scripted waves did)
  const applyForces = () => {
    if (!real) return
    const f = real.engine.wave.forces
    const still = 2 * vals.wb
    f.WB = vals.wb
    f.WS = vals.ws
    f.CS = momentum ? vals.cs : still
    f.CB = momentum ? FORCES.CB : still
    f.CI = momentum ? FORCES.CI : still
  }
  register(canvas, () => {
    real = new Real(canvas, { sea: 'phone', params: {} })
    applyForces()
    drawWith(real, canvas, { pullBand: true })
    return {
      tick() {
        real.frame()
        const w = real.engine.wave
        // the points
        fit(ov, DPR)
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
        ctx.clearRect(0, 0, ov.width, ov.height)
        if (showPoints && real.engine.world) {
          for (let i = 0; i < SEA_COLS; i++) {
            const x = w.colX(i)
            const y = real.engine.seaY + w.y[i]
            if (y < -6 || y > real.H + 6) continue
            ctx.beginPath()
            ctx.arc(x, y, 4, 0, Math.PI * 2)
            ctx.fillStyle = '#fff'
            ctx.fill()
            ctx.lineWidth = 1.5
            ctx.strokeStyle = '#000'
            ctx.stroke()
          }
        }
        const m = w.mean.y
        const mv = w.mean.v
        const early = w.washing && w.clock - w.washing.t0 < 1.6
        const phase = w.pull
          ? 'held by your finger'
          : w.washing
            ? mv > 0
              ? early
                ? 'a wash, running up'
                : 'the sea washing back in'
              : m < 0
                ? 'drawn back past the line'
                : 'washing back'
            : 'idle waves'
        $('[data-readout]', root).textContent =
          `edge     ${m >= 0 ? '+' : ''}${m.toFixed(0)} pt ${m >= 0 ? 'up the beach' : 'drawn back'}\n` +
          `speed    ${mv >= 0 ? '+' : ''}${mv.toFixed(0)} pt/s\n` +
          `sea      ${phase}`
      },
    }
  })
  $('[data-act="wave"]', root).addEventListener('click', () => real && !real.engine.wave.washing && real.engine.wave.startSurge(real.params.values))
  $('[data-act="wash"]', root).addEventListener('click', () => real && real.engine.triggerWave())
  $('[data-act="calm"]', root).addEventListener('click', () => real && real.engine.wave.reset())
  const pb = $('[data-act="points"]', root)
  pb.addEventListener('click', () => {
    showPoints = !showPoints
    pb.classList.toggle('on', showPoints)
  })
  const mb = $('[data-act="momentum"]', root)
  mb.addEventListener('click', () => {
    momentum = !momentum
    mb.classList.toggle('on', momentum)
    applyForces()
  })
}

for (const f of [first, height, grains, glitter, sea]) {
  try {
    f()
  } catch (e) {
    console.error(e)
  }
}
document.documentElement.dataset.real = 'ready'
