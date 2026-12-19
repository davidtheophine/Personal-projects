// The Pattern Rig's GPU views: the session's plates → Field → Grains → SandShade (the Sand view,
// through the camera) and the Schematic. One per page, made on first use, mounted into the stage.
// In a look (design.look, patterns/look.js) the Sand view is drawn grain by grain by the Look Lab's
// renderer (render/Particles.js) instead, on the stage's ground; Photograph still keeps the salt.
//
//   const v = getView()
//   v.attach(host, { schematic: el | null, sand: el | null })   the canvas fills host; each view
//                                                               draws into its element's rectangle
//   v.detach(host)
//   v.sprinkle()      fresh, even sand (a demonstrator re-sprinkling the salt)
//   v.ground = '#…'   the stage's ground, painted wherever no view is
//   v.hold            true: the sand stands still and nothing is drawn (a photograph is being taken)
//   v.shapes[p]       the shapes plate p's field was last given (what it rings now; photo.js develops
//                     a photograph on them)
import * as THREE from 'three'
import { setTables } from '../engine/plate.js'
import * as Engine from '../render/Engine.js'
import { Field } from '../render/Field.js'
import { Grains } from '../render/Grains.js'
import { Particles } from '../render/Particles.js'
import { SandShade } from '../render/SandShade.js'
import { Schematic } from '../render/Schematic.js'
import { Camera } from './camera.js'
import { mediumOf } from '../engine/liquid.js'
import { sandParams } from './design.js'
import { lookOf } from '../looks/design.js'
import { lookDesign } from './look.js'
import { session } from './session.js'
import { beginPresettle, runPresettle } from './latent.js'

const STEP = 1 / 60
const STROBE_HZ = 0.11 // the Schematic's slow strobe: a whole cycle of the dominant pair in 9 s
const BOLT_MM = 0 // nothing stands on the plate: the shaker drives it from below, at the drive point
const MEASURE_EVERY = 10 // frames between legibility readbacks (async, off the hot path)
const RAY_ROOM = 0.3 // a look under a still or a long exposure: the camera's frame reaches this far past the plate (its side), for the rays

let view = null
export function getView() {
  if (!view) {
    view = new RigView()
    if (typeof window !== 'undefined') window.__rigView = view // (for the headless checks)
  }
  return view
}

export class RigView {
  constructor() {
    const q = new URLSearchParams(location.search).get('quality')
    if (q) Engine.setQuality(q)
    const Q = Engine.getQuality()
    this.field = new Field({ F: Q.field, plates: 4 })
    this.grains = new Grains({ field: this.field, size: Q.grains, splat: Q.splat, seed: 1 })
    this.sand = new SandShade({ grains: this.grains })
    this.schematic = new Schematic({ field: this.field })
    this.camera = new Camera()
    this.plateVersion = -1
    this.sprinkleKey = ''
    this.nPlates = 0
    this.presettle = 0
    this.acc = 0
    this.phase = 0
    this.els = {}
    this.host = null
    this.ground = '#0b0b0c'
    this.clear = new THREE.Color()
    this.fit = 0.92
    this.frames = 0
    this.hold = false
    this.shapes = [null, null, null, null]
    this.particles = null // a look's renderer, made the first time one is shown
    this.lookKey = ''
    this.time = 0
    this.unsub = Engine.onFrame((f) => this.frame(f))
  }

  attach(host, els) {
    this.host = host
    this.els = els
    Engine.mount(host)
  }

  detach(host) {
    if (this.host !== host) return
    Engine.unmount(host)
    this.host = null
    this.els = {}
  }

  // fresh sand; if no sound has the plate, the bow draws its figure in it (live)
  sprinkle() {
    this.grains.reset()
    this.camera.reset()
    if (!session.playing) session.startBow()
  }

  // a new plate: its basis, drive point and shape everywhere, and fresh sand on it
  syncPlates() {
    const L = session.loaded
    const d = session.design
    if (!L || !d) return
    const n = L.plates.length
    if (session.plateVersion !== this.plateVersion) {
      this.plateVersion = session.plateVersion
      L.plates.forEach((plate, p) => {
        this.field.setBasis(p, setTables(plate.set, 512))
        this.field.setShapes(p, null)
        this.shapes[p] = null
        const [x, y] = plate.spec.drive.at
        this.grains.setDrive(p, { x, y, boltMm: BOLT_MM })
        this.grains.setPlateShape(p, plate.shape, plate.bloch)
        this.schematic.setDrive(p, x, y)
        // a sheet's block: a post under every square
        if (plate.posts?.length > 1) {
          const list = plate.posts.map((q) => q.at)
          this.grains.setPosts(p, list, plate.spec.block ?? 1)
          this.schematic.setPosts(p, list, plate.spec.block ?? 1)
        }
      })
      for (let p = n; p < 4; p++) {
        this.field.setShapes(p, null)
        this.shapes[p] = null
      }
      this.grains.setPlateMeters(L.plates[0].spec.size)
      const [x0, y0] = L.plates[0].spec.drive.at
      this.sand.setDrive(x0, y0)
      this.schematic.params.plates = Array.from({ length: n }, (_, i) => i)
      this.nPlates = n
    }
    // the sand: fresh only for a new number of plates, a new powder share or a new shape (a new
    // plate of the same shape keeps its sand, so the old figure flows into the new one)
    const key = `${n}|${d.powder}|${L.plates[0].shape}`
    if (key !== this.sprinkleKey) {
      this.sprinkleKey = key
      this.grains.setPlates(Array.from({ length: n }, () => ({ share: 1 / n, powder: d.powder })))
      this.camera.reset()
      if (session.bow && !session.driven) beginPresettle(this)
    }
  }

  frame({ dt }) {
    const { schematic: schEl, sand: sandEl } = this.els
    if (!this.host || (!schEl && !sandEl)) return
    const s = this.simulate(dt)
    if (s) this.paint(s, dt)
  }

  // The plates and the sand, one frame on (nothing drawn): { d, beat }, or null while a photograph
  // holds the stage, before a pattern, or while the first figure settles hidden (latent.js). The
  // Writer (src/writer/WriterView.js) runs this and draws the plate its own way.
  simulate(dt) {
    const d = session.design
    if (!d || this.hold) return null
    this.syncPlates()
    if (d.bow === 'walk') session.resumeBow() // a walking bow takes over again once a sound has rung down
    const beat = session.tick()
    Object.assign(this.grains.params, sandParams(d))
    if (runPresettle(this, STEP)) return null
    for (let p = 0; p < this.nPlates; p++) {
      const sh = session.takeShapes(p)
      if (sh) {
        this.field.setShapes(p, sh)
        this.shapes[p] = sh
      }
    }
    this.field.update()
    if (beat && d.beatThrow > 0) this.grains.throwGrains(d.beatThrow)
    this.acc += Math.min(dt, 0.1)
    let steps = 0
    while (this.acc >= STEP && steps < 4) {
      this.grains.step(STEP)
      session.advanceBow(STEP)
      this.acc -= STEP
      steps++
    }
    if (steps === 4) this.acc = 0
    this.grains.splat()
    if (this.frames % MEASURE_EVERY === 0) this.measure()
    this.frames++
    return { d, beat }
  }

  // the rig's stage: the ground, then each view in its element's rectangle
  paint({ d, beat }, dt) {
    const { schematic: schEl, sand: sandEl } = this.els
    // paint the ground, then each view in its rectangle
    const r = Engine.getRenderer()
    r.setRenderTarget(null)
    this.clear.setStyle(this.ground, THREE.SRGBColorSpace)
    r.setClearColor(this.clear, 1)
    r.clear(true, false, false)
    this.phase += dt * 2 * Math.PI * STROBE_HZ
    this.time += Math.min(dt, 0.1)
    if (d.look !== this.lookKey) {
      this.lookKey = d.look
      this.camera.reset() // a still or a long exposure starts again in the new look
    }
    const look = sandEl ? lookDesign(d.look) : null
    if (look) this.drawLook(Engine.rectOf(sandEl), d, look, beat, dt)
    else if (sandEl) {
      // the plate sits on the lab's ground (dark, grey or a light table), which prints as exactly the
      // page's ground, so the view has no edge; its rectangle reaches round the plate's shadow
      this.sand.params.groundPrint = [this.clear.r, this.clear.g, this.clear.b]
      this.sand.params.exposure = 2 ** (d.ev || 0)
      this.sand.params.clarity = d.clarity || 0 // the noise cap (a marked liberty)
      this.sand.params.moveLight = d.moveLight ?? 1 // moving salt dimmed (a marked liberty)
      this.sand.setGrain(mediumOf(d.medium).grain) // salt, or sand
      const { rect, fit } = this.sandFrame(Engine.rectOf(sandEl), d)
      this.camera.render({ shutter: d.shutter, exposureS: d.exposureS, beat, dt }, (target, rc) => this.drawSand(target, rc, d, fit), rect)
    }
    if (schEl) {
      this.schematic.params.phase = this.phase
      this.schematic.params.ground = this.ground
      this.schematic.render({ rect: Engine.rectOf(schEl), fit: this.fit })
    }
  }

  // The Sand view in a look (looks/design.js): every grain a dot, on the stage's ground, the plate the
  // same size and in the same place as the salt's. The rig's Brightness adds to the look's own. Live,
  // it draws over the whole canvas (a ray can reach past the plate; the Schematic, drawn next, keeps
  // its own rectangle); a still or a long exposure goes through the camera, in a frame round the plate.
  drawLook(el, d, design, beat, dt) {
    this.particles ??= new Particles({ grains: this.grains, sand: this.sand })
    const look = lookOf({ ...design, ev: design.ev + (d.ev || 0) })
    look.ground = [this.clear.r, this.clear.g, this.clear.b]
    const side = Math.min(el.width, el.height) * this.fit
    const plate = { x: el.x + (el.width - side) / 2, y: el.y + (el.height - side) / 2, width: side, height: side }
    const m = Math.ceil(side * RAY_ROOM)
    const frame = { x: plate.x - m, y: plate.y - m, width: side + 2 * m, height: side + 2 * m }
    const n = Math.max(1, this.nPlates)
    this.sand.prepare() // the pile's height under each grain (its colour and its share of the dots)
    const draw = (target, rect) =>
      this.particles.render({ look, target, rect: target ? rect : null, plate: target ? null : plate, fit: side / frame.width, time: this.time, plates: n })
    this.camera.render({ shutter: d.shutter, exposureS: d.exposureS, beat, dt }, draw, d.shutter === 'live' ? null : frame)
  }

  // Where the Sand view draws: its element's rectangle, grown by the shadow's reach, with the plate
  // the same size (fit × the element's shorter side) in the same place. Side by side, each plate
  // keeps to its own tile, so it's drawn smaller there to leave its shadow room.
  sandFrame(el, d) {
    const reach = this.sand.shadowReach() + 0.02
    if (this.nPlates > 1 && d.plateView === 'side') return { rect: el, fit: Math.min(this.fit, 0.5 / (0.5 + reach)) }
    const side = Math.min(el.width, el.height) * this.fit
    const m = Math.ceil(reach * side)
    const rect = { x: el.x - m, y: el.y - m, width: el.width + 2 * m, height: el.height + 2 * m }
    return { rect, fit: side / Math.min(rect.width, rect.height) }
  }

  // every plate: in one exposure (each plate's salt lightens the same picture), or side by side
  drawSand(target, rect, d, fit = this.fit) {
    const n = Math.max(1, this.nPlates)
    if (n === 1) return this.sand.render({ target, rect, fit })
    const r = rect || (target ? { x: 0, y: 0, width: target.width, height: target.height } : null)
    if (d.plateView === 'side' && r) {
      // a row (2–3 plates) or a 2×2 grid (4), tiling the rect so every pixel is painted
      const cols = n === 4 ? 2 : n
      const rows = n === 4 ? 2 : 1
      for (let p = 0; p < n; p++) {
        const c = p % cols
        const k = Math.floor(p / cols)
        const x0 = Math.round(r.x + (c * r.width) / cols)
        const x1 = Math.round(r.x + ((c + 1) * r.width) / cols)
        const y1 = Math.round(r.y + r.height - (k * r.height) / rows)
        const y0 = Math.round(r.y + r.height - ((k + 1) * r.height) / rows)
        this.sand.render({ plate: p, target, rect: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, fit })
      }
      return
    }
    for (let p = 0; p < n; p++) this.sand.render({ plate: p, target, rect, fit, blend: p ? 'lighten' : 'none' })
  }

  // Legibility for the timeline: the share of the resting sand on the plate's quiet set, beyond what
  // an even sprinkle would put there (0 = even, 1 = all on the lines); the mean over the plates
  measure() {
    const n = this.nPlates
    const version = this.plateVersion
    return this.grains
      .measure()
      .then((r) => {
        if (version !== this.plateVersion) return
        const live = r.slice(0, n).filter((m) => m.sand > 0)
        session.legibility = live.length ? Math.max(0, live.reduce((s, m) => s + m.legibility, 0) / live.length) : null
        session.legibilityPlates = r.slice(0, n).map((m) => (m.sand > 0 ? Math.max(0, m.legibility) : NaN))
      })
      .catch(() => {})
  }
}
