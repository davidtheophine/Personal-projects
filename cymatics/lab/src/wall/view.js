// The Wall's GPU view: the session's plates → Field → Grains → the whole canvas, tiled.
//
//   const v = getWallView()
//   v.attach(host) / v.detach(host)   the canvas fills host, and the wall fills the canvas
//   v.wall = { tiles, rule, cells, view, inset }   read every frame (Wall.jsx sets it):
//     tiles 'plate'   one plate on its own (as in the rig), fitted above the dock (inset: the
//                     dock's height, CSS px)
//     tiles 'sheet'   the plate is a sheet (engine/sheet.js): its block of squares edge to edge, a
//                     post under each, repeating block after block
//     tiles 'print'   the plate's photo, square by square, placed by rule: 'mirror' | 'repeat' |
//                     'turn' | 'scatter' | 'diamond' (mirror, on its corner); split plates take
//                     turns, so each square is one plate's figure, or (together) every square shows
//                     them all in one exposure, as the rig does
//     cells           squares across the screen
//     block           a sheet's block (squares a side): where the screen's centre sits
//     view            'sand' | 'schematic' | 'engraving'
//     medium          what's on the plate (engine/liquid.js MEDIA): 'salt' | 'mercury' | 'water' |
//                     'caustics'; under a liquid the salt rests (no grain steps) and the sand view
//                     shows the layer's ripples instead
//   v.sprinkle()      fresh, even sand
//   v.liquid          under a liquid, its ripples now: { f, lambdaMm, gammaC, ampDb, riding } (for
//                     the words; riding: a sound has the plate and the amp is ridden for the layer)
//
// The amp under a liquid. A liquid's threshold is nothing like the salt's 1 g: mercury ripples from
// a few tenths of a g, water from one to ten, and a sound set up for salt leaves the one wild and
// the other still. So whoever runs the plate rides the amp for the layer, as the bow is set: a
// typical antinode (Γ's 90th centile over the plate) is kept at the medium's `over` times its
// threshold, on the sound's typical level over a second and a half (a hand on the fader, not a
// limiter: the loud moments go wild, the quiet ones calm), by at most AMP_DB either way, holding
// through silence. The plate is linear, so this is only a level: the figure is the same; the words
// say how far it is ridden.
import * as THREE from 'three'
import { setTables } from '../engine/plate.js'
import * as Engine from '../render/Engine.js'
import { Field } from '../render/Field.js'
import { Grains } from '../render/Grains.js'
import { SandShade } from '../render/SandShade.js'
import { Schematic } from '../render/Schematic.js'
import { Camera } from '../patterns/camera.js'
import { sandParams } from '../patterns/design.js'
import { session } from '../patterns/session.js'
import { beginPresettle, endPresettle, runPresettle } from '../patterns/latent.js'
import { faraday, liquidOf, mediumOf } from '../engine/liquid.js'
import { peakGamma } from '../engine/bow.js'
import { g0 } from '../engine/materials.js'

const STEP = 1 / 60
const STROBE_HZ = 0.11
const BOLT_MM = 0 // nothing stands on the plate: the shaker drives it from below, at the drive point
const MEASURE_EVERY = 10
const PLATE_FIT = 0.86 // one plate: its side, as a share of the room above the dock
const AMP_DB = 30 // the most the amp is ridden either way under a liquid
const AMP_EVERY = 0.2 // s between its measurements
const AMP_S = 1.5 // s it takes to follow the sound's typical level

let view = null
export function getWallView() {
  if (!view) {
    view = new WallView()
    if (typeof window !== 'undefined') window.__wallView = view // (for the headless checks)
  }
  return view
}

/** The wall's tiling for the renderers (SandShade / Schematic render({ wall })); null: one plate. */
export function wallSpec(wall, plates = 1) {
  if (wall.tiles === 'plate') return null
  const n = Math.max(1, Math.min(4, plates))
  // a sheet: the screen's centre on a corner where four squares meet; with an even block, its
  // middle, the centre of a kaleidoscope's or a pinwheel's turn
  if (wall.tiles === 'sheet') return { kind: 'sheet', cells: wall.cells, offset: (wall.block ?? 1) % 2 ? [0.5, 0.5] : [0, 0] }
  const rule = wall.rule === 'diamond' ? 'mirror' : wall.rule
  // together: every square the plates in one exposure, the screen's centre on a plate's centre
  if (wall.together) return { kind: 'print', cells: wall.cells, rule, plates: n, together: true, turn: wall.rule === 'diamond' ? 45 : 0, offset: [0, 0] }
  // the screen's centre on a block's corner: the centre of the mirrored blocks' kaleidoscope
  const b = n === 4 ? [2, 2] : [n, 1]
  const offset = rule === 'mirror' ? [b[0] - 0.5, b[1] - 0.5] : [0.5, 0.5]
  return { kind: 'print', cells: wall.cells, rule, plates: n, turn: wall.rule === 'diamond' ? 45 : 0, offset }
}

class WallView {
  constructor() {
    const q = new URLSearchParams(location.search).get('quality')
    if (q) Engine.setQuality(q)
    const Q = Engine.getQuality()
    this.field = new Field({ F: Q.field, plates: 4 })
    // twice the rig's salt: a sheet's block shares it between 16 squares (2M grains cost about
    // 10 ms a frame on an M5 Pro with everything else; 4M, 22 ms)
    this.grains = new Grains({ field: this.field, size: Math.round(Q.grains * Math.SQRT2), splat: Q.splat, seed: 1 })
    this.sand = new SandShade({ grains: this.grains })
    this.schematic = new Schematic({ field: this.field })
    this.camera = new Camera()
    this.wall = { tiles: 'sheet', rule: 'mirror', cells: 5, view: 'sand', medium: 'salt' }
    this.time = 0
    this.liquid = null
    this.hz = [0, 0, 0, 0]
    this.amp = [1, 1, 1, 1] // the ridden amp per plate (linear), and where it's heading
    this.ampAim = [1, 1, 1, 1]
    this.ampClock = 0
    this.ampKey = '' // the medium it was ridden for: a new one starts from its first measurement
    this.ampFresh = true
    this.shapes = [null, null, null, null] // each plate's newest shapes (to measure)
    this.plateVersion = -1
    this.sprinkleKey = ''
    this.nPlates = 0
    this.presettle = 0
    this.acc = 0
    this.phase = 0
    this.host = null
    this.clear = new THREE.Color()
    this.ground = '#0b0b0c'
    this.frames = 0
    this.cameraKey = ''
    this.unsub = Engine.onFrame((f) => this.frame(f))
  }

  attach(host) {
    this.host = host
    Engine.mount(host)
  }

  detach(host) {
    if (this.host !== host) return
    Engine.unmount(host)
    this.host = null
  }

  // fresh sand; if no sound has the plate, the bow draws its figure in it (live)
  sprinkle() {
    this.grains.reset()
    this.camera.reset()
    if (!session.playing) session.startBow()
  }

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
      for (let p = n; p < 4; p++) this.field.setShapes(p, null)
      this.grains.setPlateMeters(L.plates[0].spec.size)
      this.schematic.params.plates = Array.from({ length: n }, (_, i) => i)
      this.nPlates = n
    }
    // fresh sand only when the grains' share-out or the plate's shape changes: a new plate of the
    // same shape keeps its sand, so the old figure flows into the new one
    const key = `${n}|${d.powder}|${L.plates[0].shape}`
    if (key !== this.sprinkleKey) {
      this.sprinkleKey = key
      this.grains.setPlates(Array.from({ length: n }, () => ({ share: 1 / n, powder: d.powder })))
      this.camera.reset()
      if (session.bow && !session.driven) beginPresettle(this)
    }
  }

  frame({ dt }) {
    if (!this.host) return
    const d = session.design
    if (!d) return
    this.syncPlates()
    const beat = session.tick()
    Object.assign(this.grains.params, sandParams(d))
    const medium = mediumOf(this.wall.medium)
    const liquid = liquidOf(medium)
    if (!liquid && runPresettle(this, STEP)) return
    for (let p = 0; p < this.nPlates; p++) {
      const sh = session.takeShapes(p)
      if (!sh) continue
      this.field.setShapes(p, sh)
      this.shapes[p] = sh
    }
    this.field.update()
    this.time += Math.min(dt, 0.1)
    if (!liquid && session.design?.bow === 'walk') session.resumeBow()
    if (liquid) {
      // a liquid on the plate: the salt rests; the ripples follow what drives the plate
      endPresettle(this)
      session.resumeBow()
      session.advanceBow(Math.min(dt, 0.1))
      this.acc = 0
      this.setLiquid(medium, liquid, dt)
    } else {
      this.liquid = null
      this.sand.params.medium = 0
      this.sand.setGrain(medium.grain) // salt, or sand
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
    }

    const r = Engine.getRenderer()
    r.setRenderTarget(null)
    this.clear.setStyle(this.ground, THREE.SRGBColorSpace)
    r.setClearColor(this.clear, 1)
    r.clear(true, false, false)
    const w = this.wall
    const spec = wallSpec(w, this.nPlates)
    const full = Engine.rectOf(this.host)
    // one plate sits in the room above the dock
    const inset = spec ? 0 : Math.min(full.height * 0.5, w.inset || 0)
    const rect = { ...full, y: full.y + inset, height: full.height - inset }
    // a long exposure starts again when the wall changes under it
    const camKey = JSON.stringify([spec, w.view])
    if (camKey !== this.cameraKey) {
      this.cameraKey = camKey
      this.camera.reset()
    }
    this.phase += dt * 2 * Math.PI * STROBE_HZ
    if (w.view === 'schematic' || w.view === 'engraving') {
      const P = this.schematic.params
      P.style = w.view === 'engraving' ? 'engraving' : 'phase'
      P.phase = this.phase
      P.ground = this.ground
      P.plates = spec?.kind === 'print' && !spec.together ? [0] : Array.from({ length: this.nPlates }, (_, i) => i)
      if (spec) this.schematic.render({ rect, wall: spec, crop: this.crop() })
      else this.schematic.render({ rect, fit: PLATE_FIT })
    } else {
      this.sand.params.groundPrint = [this.clear.r, this.clear.g, this.clear.b] // the table prints as the page ground
      this.sand.params.exposure = 2 ** (d.ev || 0)
      this.sand.params.clarity = d.clarity || 0 // the noise cap (a marked liberty)
      this.sand.params.moveLight = d.moveLight ?? 1 // moving salt dimmed (a marked liberty)
      this.camera.render({ shutter: d.shutter, exposureS: d.exposureS, beat, dt }, (target, rc) => this.drawSand(target, rc, spec), rect)
    }
    this.frames++
  }

  // the Faraday ripples' wavenumber and threshold per plate, at what each is driven at now (smoothed
  // in log frequency over a tenth of a second, so a sung note's wobble doesn't jitter them), and the
  // amp ridden for the layer under a sound (see the header). The shader sees the ridden drive as a
  // threshold divided by the amp: Γ·amp > Γ_c is Γ > Γ_c / amp, exactly (the plate is linear).
  setLiquid(medium, liquid, dt) {
    const P = this.sand.params
    const L = session.loaded
    const lc = Math.sqrt(liquid.sigma / (liquid.rho * g0)) * 1000
    const step = Math.min(dt, 0.1)
    const a = 1 - Math.exp(-step / 0.1)
    const bowing = !!session.bow && !session.driven
    if (this.ampKey !== this.wall.medium || bowing) this.ampFresh = true
    this.ampKey = this.wall.medium
    this.ampClock += step
    const measure = this.ampClock >= AMP_EVERY
    if (measure) this.ampClock = 0
    const lim = 10 ** (AMP_DB / 20)
    let snapped = false
    let now = null
    P.faraday = [0, 1, 2, 3].map((p) => {
      const f = p < this.nPlates ? session.driveHz(p) : 0
      if (f > 0) this.hz[p] = this.hz[p] > 0 ? Math.exp(Math.log(this.hz[p]) + a * (Math.log(f) - Math.log(this.hz[p]))) : f
      const z = faraday(liquid, this.hz[p] || 1000)
      if (bowing || !L?.plates[p]) {
        // the bow sets its own level (session.startBow); nothing to ride, and its shapes aren't
        // the sound's (the first measurement under a sound must be of the sound)
        this.amp[p] = 1
        this.ampAim[p] = 1
        this.shapes[p] = null
      } else {
        if ((measure || this.ampFresh) && this.shapes[p]) {
          const top = peakGamma(L.plates[p], this.shapes[p], 0.9, 40)
          if (top > 1e-3) {
            const need = Math.max(1 / lim, Math.min(lim, ((medium.bow.over ?? 2.5) * z.gammaC) / top))
            if (this.ampFresh) {
              this.ampAim[p] = need
              this.amp[p] = need
              snapped = true
            } else {
              // the typical level over the last second and a half, in dB (a sung note crossing
              // a resonance swings the plate 20 dB; the hand on the fader doesn't chase it)
              const m = 1 - Math.exp(-AMP_EVERY / AMP_S)
              this.ampAim[p] = Math.exp(Math.log(this.ampAim[p]) + m * (Math.log(need) - Math.log(this.ampAim[p])))
            }
          }
        }
        const k = 1 - Math.exp(-step / 0.25)
        this.amp[p] = Math.exp(Math.log(this.amp[p]) + k * (Math.log(this.ampAim[p]) - Math.log(this.amp[p])))
      }
      if (p === 0) now = { f: this.hz[0], lambdaMm: z.lambdaMm, gammaC: z.gammaC, ampDb: 20 * Math.log10(this.amp[0]), riding: !bowing }
      return [z.k / 1000, z.gammaC / this.amp[p], liquid.steep, lc]
    })
    if (snapped) this.ampFresh = false
    P.medium = medium.shader
    P.liquidMm = liquid.depthMm
    P.time = this.time
    if (liquid.n) P.disperse = liquid.n.map((n) => 1 - 1 / n)
    P.order = liquid.order
    this.liquid = now
  }

  crop() {
    return 1 - (2 * (this.sand.params.bevelMm + 0.25)) / this.sand.plateMm
  }

  // a sheet: each plate's squares in one exposure (several sheets, their salt on one picture);
  // the print: one pass, the plates taking turns square by square
  drawSand(target, rect, spec) {
    if (spec?.kind === 'print') return this.sand.render({ target, rect, wall: spec })
    const n = Math.max(1, this.nPlates)
    for (let p = 0; p < n; p++) {
      if (spec) this.sand.render({ plate: p, target, rect, wall: spec, blend: p ? 'lighten' : 'none' })
      else this.sand.render({ plate: p, target, rect, fit: PLATE_FIT, blend: p ? 'lighten' : 'none' })
    }
  }

  measure() {
    const n = this.nPlates
    const version = this.plateVersion
    this.grains
      .measure()
      .then((r) => {
        if (version !== this.plateVersion) return
        const live = r.slice(0, n).filter((m) => m.sand > 0)
        session.legibility = live.length ? Math.max(0, live.reduce((s, m) => s + m.legibility, 0) / live.length) : null
      })
      .catch(() => {})
  }
}
