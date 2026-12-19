// The engine bench: renders the real BottleEngine in a browser for stills, sheets and films.
//   ?mode=still&size=600&angle=30&g=upright|flat|x,y,z&look=Ice%20cold&kind=longneck&l={json}&t=1.5
//   ?mode=sheet&size=240   every needle direction x upright/flat for one look
//   ?mode=looks&size=240   every curated look at one pose
//   ?mode=film&script=swing|spin|shake|tilt|pour&frames=24&every=4&size=240
//   ?mode=live             animate (for eyeballing)
import { BottleEngine } from '/src/engine/BottleEngine.js'
import { DEFAULT_LOOK, EMBOSS, LOOKS, TEMPLATES, normalizeLook } from '/src/engine/look.js'

const q = new URLSearchParams(location.search)
const size = Number(q.get('size')) || 600
const dpr = Number(q.get('dpr')) || 1
const mode = q.get('mode') || 'still'
const canvas = document.getElementById('c')
canvas.width = size * dpr
canvas.height = size * dpr
canvas.style.width = size + 'px'
canvas.style.height = size + 'px'
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true })
window.__errors = []
const oldErr = console.error
console.error = (...a) => {
  window.__errors.push(a.map(String).join(' '))
  oldErr(...a)
}

const lookByName = (n) => LOOKS.find((l) => l.name === n) || {}
const baseLook = () => ({
  ...(q.get('template') ? TEMPLATES.find((t) => t.key === q.get('template'))?.design : {}),
  ...lookByName(q.get('look')),
  ...(q.get('kind') ? { kind: q.get('kind') } : {}),
  ...JSON.parse(q.get('l') || '{}'),
})
const grav = (s) => (s === 'flat' ? [0, 0, -9.81] : s === 'upright' || !s ? [0, -9.81, 0] : s.split(',').map(Number))
const deg = (d) => (d * Math.PI) / 180

const engine = new BottleEngine({ gl, canvas, width: canvas.width, height: canvas.height, look: baseLook(), renderScale: Number(q.get('rs')) || 1 })
window.__engine = engine
engine.setPose({ gravity: grav(q.get('g')) })
engine.snapNeedle(deg(Number(q.get('angle')) || 0))
if (q.get('band')) engine.setTextBand(Number(q.get('band')) * dpr, 0.72)

const sheet = document.getElementById('sheet')
function snap(label) {
  const c = document.createElement('canvas')
  c.width = canvas.width
  c.height = canvas.height
  c.style.width = size + 'px'
  c.style.height = size + 'px'
  c.getContext('2d').drawImage(canvas, 0, 0)
  const f = document.createElement('figure')
  f.appendChild(c)
  const cap = document.createElement('figcaption')
  cap.textContent = label
  f.appendChild(cap)
  sheet.appendChild(f)
}

async function run() {
  const t = Number(q.get('t')) || 1.5
  const seed = Number(q.get('seed')) || 7
  if (mode === 'still') {
    engine.renderStill({ t, seed })
    // ?after=shake:0.5 or spin:0.8 or swing:0.3 — trigger, run the physics, then draw
    const after = q.get('after')
    if (after) {
      const [what, secs] = after.split(':')
      if (what === 'swing') engine.setTarget(engine.needle.angle + deg(90))
      else engine.trigger(what)
      for (let i = 0; i < Math.round(Number(secs || 0.5) * 60); i++) engine.step(1 / 60)
      engine.render()
    }
  } else if (mode === 'sheet') {
    canvas.style.display = 'none'
    sheet.style.gridTemplateColumns = `repeat(8, ${size}px)`
    for (const g of ['upright', 'flat']) {
      for (let a = 0; a < 360; a += 45) {
        engine.setPose({ gravity: grav(g) })
        engine.snapNeedle(deg(a))
        engine.renderStill({ t, seed })
        snap(`${g} ${a}°`)
      }
    }
  } else if (mode === 'looks') {
    canvas.style.display = 'none'
    sheet.style.gridTemplateColumns = `repeat(${Number(q.get('cols')) || 7}, ${size}px)`
    const list = [...TEMPLATES.map((x) => ({ name: x.label, ...x.design })), ...LOOKS]
    for (const l of list) {
      engine.setLook(normalizeLook({ ...DEFAULT_LOOK, ...l }))
      engine.setPose({ gravity: grav(q.get('g')) })
      engine.snapNeedle(deg(Number(q.get('angle')) || 35))
      engine.renderStill({ t, seed })
      snap(l.name)
    }
  } else if (mode === 'kinds') {
    canvas.style.display = 'none'
    sheet.style.gridTemplateColumns = `repeat(${Number(q.get('cols')) || 7}, ${size}px)`
    const list = [...TEMPLATES.map((x) => ({ name: x.label, ...x.design })), ...Object.keys(EMBOSS).map((e) => ({ name: 'Longneck · ' + e, kind: 'longneck', emboss: e, frost: 0.25, embossDepth: Number(q.get('depth')) || 1 }))]
    for (const l of list) {
      engine.setLook(normalizeLook({ ...DEFAULT_LOOK, ...l }))
      engine.setPose({ gravity: grav(q.get('g')) })
      engine.snapNeedle(deg(Number(q.get('angle')) || 0))
      engine.renderStill({ t, seed })
      snap(l.name)
    }
  } else if (mode === 'film') {
    canvas.style.display = 'none'
    const frames = Number(q.get('frames')) || 24
    const every = Number(q.get('every')) || 4
    sheet.style.gridTemplateColumns = `repeat(${Number(q.get('cols')) || 8}, ${size}px)`
    const script = q.get('script') || 'swing'
    const dt = 1 / 60
    const trace = []
    engine.renderStill({ t: 0.5, seed })
    let time = 0
    for (let f = 0; f < frames * every; f++) {
      if (script === 'swing' && f === 6) engine.setTarget(deg(Number(q.get('to')) || 120))
      if (script === 'spin' && f === 2) engine.trigger('spin')
      if (script === 'shake' && f === 4) engine.trigger('shake')
      if (script === 'arrive' && f === 2) engine.trigger('arrive')
      // swing it hard for `secs` (the foam keeps building), then let it rest (it settles)
      if (script === 'stir') {
        const tt = f * dt
        const secs = Number(q.get('secs')) || 6
        engine.setTarget(tt < secs ? 1.2 * Math.sin(2 * Math.PI * 1.2 * tt) : 0)
      }
      // the island's intro: race round while the beer pours in, then wind down onto the bar
      if (script === 'pour' && f === 2) {
        engine.trigger('search', { speed: Number(q.get('speed')) || 9, ramp: 5 })
        engine.trigger('pour', { seconds: Number(q.get('pour')) || 1.6 })  // (no hold: the bench pours at once)
        engine.on('filled', () => {
          engine.setTarget(deg(Number(q.get('to')) || 60))
          engine.trigger('windDown', { turns: Number(q.get('turns')) || 1.5, seconds: Number(q.get('land')) || 2.4 })
        })
      }
      if (script === 'tilt') {
        const k = Math.min(1, f / 40)
        engine.setPose({ gravity: [0, -9.81 * Math.cos(k * 1.2), -9.81 * Math.sin(k * 1.2)] })
      }
      engine.step(dt)
      time += dt
      const s = engine.stats()
      trace.push({ t: +time.toFixed(3), angle: +s.angle.toFixed(3), n: s.surface.n.map((v) => +v.toFixed(3)), m: s.surface.modes.map((v) => +v.toFixed(2)), foam: +s.foam.toFixed(3), ag: +s.agitation.toFixed(3) })
      if (f % every === 0) {
        engine.render()
        snap(`${time.toFixed(2)}s`)
      }
    }
    window.__trace = trace
  } else if (mode === 'live') {
    let last = performance.now()
    const loop = (now) => {
      engine.frame((now - last) / 1000)
      last = now
      requestAnimationFrame(loop)
    }
    requestAnimationFrame(loop)
  }
  window.__ready = true
}
run().catch((e) => {
  window.__errors.push(String(e && e.stack ? e.stack : e))
  window.__ready = true
})
