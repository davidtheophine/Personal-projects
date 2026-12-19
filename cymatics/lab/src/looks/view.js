// The Look Lab's GPU view: the session's plates → Field → Grains → the salt shown grain by grain
// (render/Particles.js), or as the rig's photograph (SandShade) for the Salt look. It plays the
// pattern open in the Pattern Rig; the look is the lab's own. One per page, made on first use.
//
//   const v = getLookView()
//   v.attach(host, plateEl)   the canvas fills host; the plate square sits on plateEl's square
//   v.detach(host)
//   v.design                  the look (looks/design.js), read every frame
//   v.sprinkle()              fresh, even salt
//   v.thumb(design) → Promise<dataURL>   the figure now in that look, small (one per frame, queued)
//   v.counts                  what the last frame drew: { body, glints, spikes }
//   v.perf(on) / v.perfStats() the Engine's frame timing, for the checks (GPU time per pass)
import * as THREE from 'three'
import { setTables } from '../engine/plate.js'
import * as Engine from '../render/Engine.js'
import { Field } from '../render/Field.js'
import { Grains } from '../render/Grains.js'
import { Particles } from '../render/Particles.js'
import { SandShade, GRAINS } from '../render/SandShade.js'
import { sandParams } from '../patterns/design.js'
import { session } from '../patterns/session.js'
import { beginPresettle, runPresettle } from '../patterns/latent.js'
import { mediumOf } from '../engine/liquid.js'
import { groundHex, lookOf } from './design.js'

const STEP = 1 / 60
const BOLT_MM = 0
const THUMB_PX = 256
const SALT_FIT = 0.92 // the Salt look: the plate in its box, room for its shadow

let view = null
export function getLookView() {
  if (!view) {
    view = new LookView()
    if (typeof window !== 'undefined') window.__lookView = view // (for the headless checks)
  }
  return view
}

class LookView {
  constructor() {
    const q = new URLSearchParams(location.search).get('quality')
    if (q) Engine.setQuality(q)
    const Q = Engine.getQuality()
    this.field = new Field({ F: Q.field, plates: 4 })
    this.grains = new Grains({ field: this.field, size: Q.grains, splat: Q.splat, seed: 1 })
    this.sand = new SandShade({ grains: this.grains })
    this.particles = new Particles({ grains: this.grains, sand: this.sand })
    this.design = null
    this.plateVersion = -1
    this.sprinkleKey = ''
    this.nPlates = 0
    this.presettle = 0
    this.acc = 0
    this.time = 0
    this.frames = 0
    this.host = null
    this.el = null
    this.clear = new THREE.Color()
    this.shapes = [null, null, null, null]
    this.thumbs = []
    this.counts = { body: 0, glints: 0, spikes: 0 }
    this.unsub = Engine.onFrame((f) => this.frame(f))
  }

  attach(host, el) {
    this.host = host
    this.el = el
    Engine.mount(host)
  }

  detach(host) {
    if (this.host !== host) return
    Engine.unmount(host)
    this.host = null
    this.el = null
  }

  sprinkle() {
    this.grains.reset()
    if (!session.playing) session.startBow()
  }

  // a new plate: its basis, drive point and shape everywhere; fresh sand only for a new number of
  // plates, powder share or shape (as the rig does)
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
        if (plate.posts?.length > 1) this.grains.setPosts(p, plate.posts.map((q) => q.at), plate.spec.block ?? 1)
      })
      for (let p = n; p < 4; p++) {
        this.field.setShapes(p, null)
        this.shapes[p] = null
      }
      this.grains.setPlateMeters(L.plates[0].spec.size)
      this.nPlates = n
    }
    const key = `${n}|${d.powder}|${L.plates[0].shape}`
    if (key !== this.sprinkleKey) {
      this.sprinkleKey = key
      this.grains.setPlates(Array.from({ length: n }, () => ({ share: 1 / n, powder: d.powder })))
      if (session.bow && !session.driven) beginPresettle(this)
    }
  }

  frame({ dt }) {
    if (!this.host || !this.el || !this.design) return
    const d = session.design
    if (!d) return
    this.syncPlates()
    if (d.bow === 'walk') session.resumeBow()
    const beat = session.tick()
    Object.assign(this.grains.params, sandParams(d))
    if (runPresettle(this, STEP)) return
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
    this.time += Math.min(dt, 0.1)
    this.draw(this.design, null)
    this.frames++
    this.pumpThumb()
  }

  // the plate's square on the canvas (CSS px, origin bottom-left): the plate element's
  plateRect() {
    const r = Engine.rectOf(this.el)
    const side = Math.min(r.width, r.height)
    return { x: r.x + (r.width - side) / 2, y: r.y + (r.height - side) / 2, width: side, height: side }
  }

  // one picture of the look: into the canvas (target null), or a thumbnail's target
  draw(design, target) {
    const look = lookOf(design)
    const n = Math.max(1, this.nPlates)
    const pattern = session.design
    if (design.form === 'salt') {
      const r = Engine.getRenderer()
      this.clear.setStyle(groundHex(design), THREE.SRGBColorSpace)
      r.setRenderTarget(target)
      r.setClearColor(this.clear, 1)
      r.clear(true, false, false)
      const S = this.sand.params
      S.groundPrint = [this.clear.r, this.clear.g, this.clear.b]
      S.exposure = 2 ** ((pattern?.ev || 0) + (design.ev || 0))
      S.clarity = pattern?.clarity || 0
      S.moveLight = pattern?.moveLight ?? 1
      Object.assign(S, GRAINS[mediumOf(pattern?.medium).grain] ?? GRAINS.salt)
      let rect = null
      let fit = 0.86
      if (!target) {
        // the plate's square, grown by its shadow's reach, the plate the same size in the same place
        const p = this.plateRect()
        const side = p.width * SALT_FIT
        const reach = this.sand.shadowReach() + 0.02
        const m = Math.ceil(reach * side)
        rect = { x: p.x + (p.width - side) / 2 - m, y: p.y + (p.height - side) / 2 - m, width: side + 2 * m, height: side + 2 * m }
        fit = side / rect.width
      }
      for (let p = 0; p < n; p++) this.sand.render({ plate: p, target, rect, fit, blend: p ? 'lighten' : 'none' })
      return
    }
    this.sand.prepare()
    this.particles.render({ look, target, rect: null, plate: target ? null : this.plateRect(), fit: 0.9, time: this.time, plates: n })
    if (!target) this.counts = this.particles.counts
  }

  /** The figure now, in a look, small: a PNG data URL. Thumbnails wait for the sand to settle. */
  perf(on = true) {
    Engine.setPerf(on)
    Engine.resetPerf()
  }

  perfStats() {
    return Engine.perfStats()
  }

  thumb(design) {
    return new Promise((resolve, reject) => this.thumbs.push({ design, resolve, reject }))
  }

  pumpThumb() {
    if (!this.thumbs.length || this.frames < 45 || this.presettle > 0) return
    const job = this.thumbs.shift()
    Engine.snapshot((target) => this.draw(job.design, target), { width: THUMB_PX, height: THUMB_PX, as: 'dataURL' }).then(job.resolve, job.reject)
  }
}
