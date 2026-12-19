// Grains: a GPGPU sand simulation, 1M grains by default, on one or more plates' fields.
//
//   const grains = new Grains({ field, size = 1024, splat = 1024, seed = 1 })
//   grains.setPlates([{ share: 1, powder: 0 }, …])   split the grains between 1–4 plates (contiguous
//                                                    texel ranges, in order) and sprinkle afresh;
//                                                    powder = the fraction of a plate's grains that
//                                                    are powder (species 1)
//   grains.setPosts(p, [[x, y], …], C)               a plate with a post in every square of its C×C
//                                                    block (plate.js makePlate posts, by square);
//                                                    setDrive puts one post at (x, y)
//   grains.setDrive(p, { x, y, boltMm })             where plate p is driven (plate units); grains
//                                                    keep off a bolt of radius boltMm (0 = none),
//                                                    and SandShade draws the bolt there
//   grains.setPlateShape(p, 'square' | 'circle' | 'sheet', bloch?)
//                                                    = field.setPlateShape (one shape per plate,
//                                                    shared by Field, Grains, SandShade, Schematic)
//   grains.setPlateMeters(a)                         the plate's side in metres (gravity, grain size)
//   grains.params                                    see DEFAULTS; read every step
//   grains.reset(seed?)                              a fresh, even sprinkle (deterministic)
//   grains.throwGrains(fraction = 0.3)               an onset: that fraction flies on the next step
//   grains.step(dt = 1/60)                           one simulation step (reads the field and the
//                                                    previous trail)
//   grains.splat()                                   density splat + trail (once per rendered frame)
//   grains.measure({ dense = 1.5 }) → Promise<[{ legibility, dense, lines, sand }]>
//                                                    per plate, from the trail (async readback; call
//                                                    it every ~10 frames, it returns the pending
//                                                    promise while one is in flight). dense = the
//                                                    share of the sand (resting and moving) that has
//                                                    gathered (above `dense` × the plate's mean);
//                                                    lines = the share of that gathered area whose
//                                                    edges run one way (lines, not dots, crossings
//                                                    or fuzz); legibility = dense × lines: 0 for an
//                                                    even sprinkle, near 1 for thin lines (see LEG_*
//                                                    in shaders/grains.glsl.js); sand = its total
//   grains.load(xy) / await grains.readPositions()   put grains where a photograph kept them (xy:
//                                                    Float32Array, x and y per grain in texel order,
//                                                    plate units; resting, with a fresh sprinkle's ids
//                                                    and seeds, so call setPlates first) / read where
//                                                    they all are now (the same layout)
//   grains.save() / grains.restore()                 keep the sand as it lies (grains, trail, step
//                                                    count) and put it back exactly: a photograph
//                                                    develops a copy while the stage's sand waits
//   grains.pin = { map, at: [4] }                    while set (a photograph's develop): sand where
//                                                    map's R (a trail) is above at[p] grains per
//                                                    texel lies still, whatever shakes it; off: at 0
//   await grains.withSplat(max, fn)                  the splat atlas at max (a photograph: finer
//                                                    than the stage's) while fn runs, its trail the
//                                                    grains as they lie; then the stage's atlas,
//                                                    blank: restore() what save() kept
//   grains.textures → { pos, vel, density, trail }   (density and trail: the splat atlas, below)
//   grains.splatLayout → { T, cols, rows, width, height };  grains.splatRes = T
//   grains.frame (steps since the sprinkle), grains.splats (splats ever), grains.count,
//   grains.heightPerGrain (plate units of pile per grain per splat texel), grains.grainArea (a
//   grain's area in splat texels), grains.grainPlate (a grain's size, plate units)
//   grains.dispose()
//
// The splat atlas (half float, RGBA): one T×T tile per plate covering its plate square, tile p at
// ((p mod cols)·T, ⌊p / cols⌋·T), cols = 2 when there are 2+ plates, rows = 2 when 3+. T = splat
// for one plate and splat / 2 for more (the atlas stays splat × splat at most, so the cost doesn't
// grow with the plates). Channels: R resting sand (grains per texel), G moving sand (hopping or in
// flight), B powder, A Σ seed/2²⁴ of the resting sand (a per-texel hash for glints; the trail
// copies it instead of averaging). Shaders address it with SPLAT_LAYOUT (shaders/grains.glsl.js).
// Determinism: the same seed, plates and per-step inputs give the same state, bit for bit, on the
// same GPU (PCG on grain index, step and seed; no float atomics).
import * as THREE from 'three'
import { Pass, pointsObject, rawMaterial, makeTarget, clearTarget, getRenderer, timed } from './Engine.js'
import { INIT_FS, STEP_FS, SPLAT_VS, SPLAT_FS, TRAIL_FS, LEG_DOWN_FS, LEG_SMOOTH_FS, LEG_LINE_FS, SUM_FS, COPY_STATE_FS, COPY_FS, LOAD_STATE_FS } from './shaders/grains.glsl.js'

export const DEFAULTS = {
  threshold: 1, // Γ above which sand hops (1 g)
  hop: 0.09, // random hop step, × spacing × √(Γ − threshold)
  drift: 0.1, // drift down the gradient of V, × spacing
  repose: 32, // angle of repose, degrees
  slide: 1.0, // how far a grain slides per step on a pile steeper than the repose (splat texels)
  powderDrift: 0.14, // powder up the gradient of V, × spacing
  powderJitter: 0.05, // powder's random motion, × spacing
  speed: 1, // sand speed (a marked physics liberty): scales the steps
  grainMm: 0.15, // grain size (sets the pile height and how much a grain covers)
  maxStep: 0.6, // the largest step, × spacing
  bounce: 0.3, // inward bounce at the plate's edge and the bolt
  throwUp: 0.5, // launch speed of a throw, m/s up
  throwOut: 0.35, // and out
  moveRef: 1e-3, // hop value at which a grain counts as fully moving (plate units)
  trailRest: 0.35, // trail EMA per rendered frame: resting sand
  trailMoving: 0.3, // moving sand and powder
}

export class Grains {
  constructor({ field, size = 1024, splat = 1024, seed = 1, plates = [{ share: 1, powder: 0 }], plateMeters = 0.24 } = {}) {
    getRenderer()
    this.field = field
    this.size = size
    this.splatMax = splat
    this.seed = seed >>> 0
    this.plateMeters = plateMeters
    this.params = { ...DEFAULTS }
    this.frame = 0
    this.splats = 0
    this.count = size * size
    this.pendingThrow = 0
    this.measuring = null
    this.drive = Array.from({ length: 4 }, () => ({ x: 0, y: 0, boltMm: 0 }))
    this.shape = field.shapeFlags
    this.layoutUniform = { value: new Int32Array([splat, 1, 1, 0]) }
    this.splatLayout = null
    this.density = null
    this.trail = null
    this.legA = []
    this.legB = []

    this.state = [makeTarget(size, size, { count: 2 }), makeTarget(size, size, { count: 2 })]
    this.cur = 0

    this.initPass = new Pass({
      fragmentShader: INIT_FS,
      uniforms: {
        uGrainSize: { value: new Int32Array([size, size]) },
        uRangeEnd: { value: new THREE.Vector4() },
        uPowderStart: { value: new THREE.Vector4() },
        uPlateShape: field.uniforms.uPlateShape,
        uSeed: { value: this.seed },
        uInset: { value: 0.004 },
      },
    })
    this.driveUniform = Array.from({ length: 4 }, () => new THREE.Vector4())
    // the posts (POSTS in common.glsl.js): 16 per plate, by square, and each plate's block size
    this.posts = new Float32Array(128)
    this.blocks = new Int32Array([1, 1, 1, 1])
    this.stepPass = new Pass({
      fragmentShader: STEP_FS,
      uniforms: {
        ...field.uniforms,
        uSplatLayout: this.layoutUniform,
        uPos: { value: null },
        uVel: { value: null },
        uPile: { value: null },
        uGrainSize: { value: new Int32Array([size, size]) },
        uFrame: { value: 0 },
        uSeed: { value: this.seed },
        uStepScale: { value: 1 },
        uDt: { value: 1 / 60 },
        uSand: { value: new THREE.Vector4() },
        uSand2: { value: new THREE.Vector4() },
        uGrain: { value: new THREE.Vector4() },
        uThrow: { value: 0 },
        uThrowSpeed: { value: new THREE.Vector2() },
        uDrive: { value: this.driveUniform },
        uPosts: { value: this.posts },
        uBlocks: { value: this.blocks },
        uPinMap: { value: null },
        uPinAt: { value: new THREE.Vector4() },
      },
    })
    const splatMaterial = rawMaterial({
      vertexShader: SPLAT_VS,
      fragmentShader: SPLAT_FS,
      blending: 'add',
      uniforms: {
        uSplatLayout: this.layoutUniform,
        uPos: { value: null },
        uVel: { value: null },
        uGrainSize: { value: new Int32Array([size, size]) },
        uMoveRef: { value: this.params.moveRef },
      },
    })
    this.splatPoints = pointsObject(splatMaterial, this.count)
    this.trailPass = new Pass({
      fragmentShader: TRAIL_FS,
      uniforms: { uD: { value: null }, uT: { value: null }, uA: { value: new THREE.Vector4() } },
    })
    this.legDown = new Pass({
      fragmentShader: LEG_DOWN_FS,
      uniforms: { ...field.uniforms, uSplatLayout: this.layoutUniform, uTrail: { value: null }, uPlates: { value: 1 } },
    })
    this.legSmooth = new Pass({ fragmentShader: LEG_SMOOTH_FS, uniforms: { uD: { value: null }, uG: { value: 128 }, uSplatLayout: this.layoutUniform } })
    this.legLine = new Pass({
      fragmentShader: LEG_LINE_FS,
      uniforms: { uD: { value: null }, uS: { value: null }, uTotals: { value: null }, uG: { value: 128 }, uDense: { value: 1.5 }, uSplatLayout: this.layoutUniform },
    })
    this.sumPass = new Pass({ fragmentShader: SUM_FS, uniforms: { uSrc: { value: null }, uR: { value: 8 } } })
    this.copyState = new Pass({ fragmentShader: COPY_STATE_FS, uniforms: { uPos: { value: null }, uVel: { value: null } } })
    this.copyPass = new Pass({ fragmentShader: COPY_FS, uniforms: { uSrc: { value: null } } })
    this.kept = null
    this.pin = { map: null, at: [0, 0, 0, 0] }
    this.setPlates(plates)
  }

  get textures() {
    const s = this.state[this.cur]
    return {
      pos: s.textures[0],
      vel: s.textures[1],
      density: this.density.texture,
      trail: this.trail[this.trailCur].texture,
    }
  }

  get splatRes() {
    return this.splatLayout.T
  }

  // grain size in plate units, and what it means per splat texel
  get grainPlate() {
    return this.params.grainMm / (this.plateMeters * 1000)
  }
  get heightPerGrain() {
    const d = this.grainPlate
    const T = this.splatLayout.T
    return ((d * d * d) / 0.6) * T * T
  }
  get grainArea() {
    const d = this.grainPlate * this.splatLayout.T
    return d * d
  }

  // the splat atlas for n plates (targets are rebuilt only when the layout changes)
  layoutFor(n) {
    const cols = n > 1 ? 2 : 1
    const rows = n > 2 ? 2 : 1
    const T = n > 1 ? this.splatMax / 2 : this.splatMax
    const L = this.splatLayout
    if (L && L.T === T && L.cols === cols && L.rows === rows) return
    this.density?.dispose()
    this.trail?.forEach((t) => t.dispose())
    this.disposeLegibility()
    const width = cols * T
    const height = rows * T
    this.splatLayout = { T, cols, rows, width, height }
    this.layoutUniform.value.set([T, cols, rows, this.wrapMask()])
    this.density = makeTarget(width, height, { type: THREE.HalfFloatType })
    this.trail = [
      makeTarget(width, height, { type: THREE.HalfFloatType, filter: THREE.LinearFilter }),
      makeTarget(width, height, { type: THREE.HalfFloatType, filter: THREE.LinearFilter }),
    ]
    this.trailCur = 0
    this.trailPass.uniforms.uD.value = this.density.texture
    // legibility: a grid of 8×8 blocks (G per tile side) and its sums down to one texel per tile
    const G = Math.max(1, T / 8)
    this.legG = G
    this.legD = makeTarget(cols * G, rows * G)
    this.legS = makeTarget(cols * G, rows * G)
    this.legL = makeTarget(cols * G, rows * G)
    const sums = () => {
      const levels = []
      let tile = G
      let w = cols * G
      let h = rows * G
      while (tile > 1) {
        const r = Math.min(8, tile)
        tile /= r
        w /= r
        h /= r
        levels.push({ r, target: makeTarget(w, h) })
      }
      return levels
    }
    this.legA = sums()
    this.legB = sums()
    this.legBuffer = new Float32Array(cols * rows * 4)
  }

  setPlates(list) {
    const total = this.count
    const shares = list.map((p) => Math.max(0, p.share ?? 1))
    const sum = shares.reduce((a, b) => a + b, 0) || 1
    if (list.length < 1 || list.length > 4) throw new Error('Grains: 1 to 4 plates')
    if (list.length > this.field.layout.plates) throw new Error(`Grains: the field has ${this.field.layout.plates} plates`)
    const ends = [0, 0, 0, 0]
    const powderStart = [0, 0, 0, 0]
    let at = 0
    for (let p = 0; p < 4; p++) {
      if (p < list.length) {
        const start = at
        const n = p === list.length - 1 ? total - at : Math.round((shares[p] / sum) * total)
        at = Math.min(total, at + n)
        const powder = Math.min(1, Math.max(0, list[p].powder ?? 0))
        powderStart[p] = Math.round(at - (at - start) * powder)
      } else {
        powderStart[p] = at
      }
      ends[p] = at
    }
    this.plates = list.map((p, i) => ({ ...p, start: i ? ends[i - 1] : 0, end: ends[i] }))
    this.layoutFor(list.length)
    this.legDown.uniforms.uPlates.value = list.length
    this.initPass.uniforms.uRangeEnd.value.fromArray(ends)
    this.initPass.uniforms.uPowderStart.value.fromArray(powderStart)
    this.reset()
  }

  setDrive(p, { x = 0, y = 0, boltMm = 0 } = {}) {
    this.drive[p] = { x, y, boltMm }
    this.setPosts(p, [[x, y]], 1)
  }

  setPosts(p, list, C = 1) {
    const n = Math.max(1, Math.min(4, Math.round(C)))
    for (let k = 0; k < 16; k++) {
      const at = list[k] ?? list[0] ?? [0, 0]
      this.posts[(p * 16 + k) * 2] = at[0]
      this.posts[(p * 16 + k) * 2 + 1] = at[1]
    }
    this.blocks[p] = n * n <= list.length ? n : 1
  }

  setPlateShape(p, shape, bloch) {
    this.field.setPlateShape(p, shape, bloch)
    this.syncWrap()
  }

  // which plates' splat tiles wrap around (bit p: a sheet), in uSplatLayout.w
  wrapMask() {
    let m = 0
    for (let p = 0; p < 4; p++) if (this.field.shapeFlags[p] === 2) m |= 1 << p
    return m
  }
  syncWrap() {
    this.layoutUniform.value[3] = this.wrapMask()
  }

  setPlateMeters(a) {
    this.plateMeters = a
  }

  reset(seed = this.seed) {
    this.seed = seed >>> 0
    this.frame = 0
    const u = this.initPass.uniforms
    u.uSeed.value = this.seed
    this.cur = 0
    this.initPass.render(this.state[0])
    clearTarget(this.trail[0])
    clearTarget(this.trail[1])
    clearTarget(this.density)
    // the sprinkle lies still: give the trail its density at once
    const keep = { ...this.params }
    this.params.trailRest = 1
    this.params.trailMoving = 1
    this.splat()
    this.params.trailRest = keep.trailRest
    this.params.trailMoving = keep.trailMoving
  }

  throwGrains(fraction = 0.3) {
    this.pendingThrow = Math.max(this.pendingThrow, Math.min(1, Math.max(0, fraction)))
  }

  step(dt = 1 / 60) {
    this.syncWrap()
    const P = this.params
    const u = this.stepPass.uniforms
    const src = this.state[this.cur]
    const dst = this.state[1 - this.cur]
    const meters = this.plateMeters
    u.uPos.value = src.textures[0]
    u.uVel.value = src.textures[1]
    u.uPile.value = this.trail[this.trailCur].texture
    u.uFrame.value = this.frame >>> 0
    u.uSeed.value = this.seed
    u.uStepScale.value = dt * 60 * P.speed
    u.uDt.value = dt * P.speed
    u.uSand.value.set(P.threshold, P.hop, P.drift, Math.tan((P.repose * Math.PI) / 180))
    u.uSand2.value.set(P.slide, P.powderDrift, P.powderJitter, 9.81 / meters)
    u.uGrain.value.set(this.heightPerGrain, P.maxStep, P.moveRef, P.bounce)
    u.uThrow.value = this.pendingThrow
    u.uThrowSpeed.value.set(P.throwUp / meters, P.throwOut / meters)
    u.uPinMap.value = this.pin.map ?? this.trail[this.trailCur].texture
    u.uPinAt.value.fromArray(this.pin.map ? this.pin.at : [0, 0, 0, 0])
    for (let p = 0; p < 4; p++) {
      const d = this.drive[p]
      this.driveUniform[p].set(d.x, d.y, d.boltMm / (meters * 1000), 0)
    }
    timed('grains.step', () => this.stepPass.render(dst))
    this.pendingThrow = 0
    this.cur = 1 - this.cur
    this.frame++
  }

  splat() {
    this.syncWrap()
    const P = this.params
    const s = this.state[this.cur]
    timed('grains.splat', () => {
      clearTarget(this.density)
      const m = this.splatPoints.points.material.uniforms
      m.uPos.value = s.textures[0]
      m.uVel.value = s.textures[1]
      m.uMoveRef.value = P.moveRef
      this.splatPoints.render(this.density)
      const t = this.trailPass.uniforms
      t.uT.value = this.trail[this.trailCur].texture
      t.uA.value.set(P.trailRest, P.trailMoving, P.trailMoving, 1)
      this.trailPass.render(this.trail[1 - this.trailCur])
      this.trailCur = 1 - this.trailCur
    })
    this.splats++
  }

  // grains where a photograph kept them, resting (Gallery: lookPrint.js)
  load(xy) {
    this.reset() // a fresh sprinkle: its ids (plate, species) and seeds
    this.loadPass ??= new Pass({ fragmentShader: LOAD_STATE_FS, uniforms: { uIn: { value: null }, uPos: { value: null }, uVel: { value: null } } })
    const tex = new THREE.DataTexture(xy, this.size, this.size, THREE.RGFormat, THREE.FloatType)
    tex.needsUpdate = true
    const src = this.state[this.cur]
    const u = this.loadPass.uniforms
    u.uIn.value = tex
    u.uPos.value = src.textures[0]
    u.uVel.value = src.textures[1]
    this.loadPass.render(this.state[1 - this.cur])
    this.cur = 1 - this.cur
    tex.dispose()
    clearTarget(this.trail[0])
    clearTarget(this.trail[1])
    // the sand lies still: give the trail its density at once
    const keep = [this.params.trailRest, this.params.trailMoving]
    this.params.trailRest = this.params.trailMoving = 1
    this.splat()
    ;[this.params.trailRest, this.params.trailMoving] = keep
  }

  // every grain's place now (plate units): x and y per grain, in texel order (a photograph keeps them)
  async readPositions() {
    const n = this.size * this.size
    this.readTarget ??= makeTarget(this.size, this.size)
    this.copyPass.uniforms.uSrc.value = this.state[this.cur].textures[0]
    this.copyPass.render(this.readTarget)
    const a = new Float32Array(n * 4)
    await getRenderer().readRenderTargetPixelsAsync(this.readTarget, 0, 0, this.size, this.size, a)
    const xy = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      xy[2 * i] = a[4 * i]
      xy[2 * i + 1] = a[4 * i + 1]
    }
    return xy
  }

  // the sand as it lies now, into spare targets (made on first use, remade if the atlas changed)
  save() {
    const { width, height } = this.splatLayout
    let k = this.kept
    if (k && (k.trail.width !== width || k.trail.height !== height)) {
      k.trail.dispose()
      k.trail = null
    }
    if (!k) k = this.kept = { state: makeTarget(this.size, this.size, { count: 2 }), trail: null }
    if (!k.trail) k.trail = makeTarget(width, height, { type: THREE.HalfFloatType, filter: THREE.LinearFilter })
    const s = this.state[this.cur]
    this.copyState.uniforms.uPos.value = s.textures[0]
    this.copyState.uniforms.uVel.value = s.textures[1]
    this.copyState.render(k.state)
    this.copyPass.uniforms.uSrc.value = this.trail[this.trailCur].texture
    this.copyPass.render(k.trail)
    k.frame = this.frame
    k.splats = this.splats
    k.pendingThrow = this.pendingThrow
    k.layout = `${width}x${height}`
  }

  async withSplat(max, fn) {
    const keepMax = this.splatMax
    const n = this.plates.length
    const P = this.params
    const rest = [P.trailRest, P.trailMoving]
    this.splatMax = max
    try {
      this.layoutFor(n)
      P.trailRest = P.trailMoving = 1
      this.splat()
      ;[P.trailRest, P.trailMoving] = rest
      return await fn()
    } finally {
      ;[P.trailRest, P.trailMoving] = rest
      this.splatMax = keepMax
      this.layoutFor(n)
    }
  }

  // back to the sand save() kept (the atlas must be the same; otherwise the sand stays as it is)
  restore() {
    const k = this.kept
    if (!k || k.layout !== `${this.splatLayout.width}x${this.splatLayout.height}`) return false
    const s = this.state[this.cur]
    this.copyState.uniforms.uPos.value = k.state.textures[0]
    this.copyState.uniforms.uVel.value = k.state.textures[1]
    this.copyState.render(s)
    this.copyPass.uniforms.uSrc.value = k.trail.texture
    this.copyPass.render(this.trail[this.trailCur])
    this.frame = k.frame
    this.pendingThrow = k.pendingThrow
    this.splats++ // the shading's cache key: the trail changed
    return true
  }

  measure({ dense = 1.5 } = {}) {
    if (this.measuring) return this.measuring
    const run = async () => {
      const { cols, rows } = this.splatLayout
      timed('grains.measure', () => {
        this.legDown.uniforms.uTrail.value = this.trail[this.trailCur].texture
        this.legDown.render(this.legD)
        const totals = this.sumLevels(this.legD.texture, this.legA)
        const s = this.legSmooth.uniforms
        s.uD.value = this.legD.texture
        s.uG.value = this.legG
        this.legSmooth.render(this.legS)
        const l = this.legLine.uniforms
        l.uD.value = this.legD.texture
        l.uS.value = this.legS.texture
        l.uTotals.value = totals
        l.uG.value = this.legG
        l.uDense.value = dense
        this.legLine.render(this.legL)
        this.sumLevels(this.legL.texture, this.legB)
      })
      const last = this.legB.length ? this.legB[this.legB.length - 1].target : this.legL
      const buf = this.legBuffer
      await getRenderer().readRenderTargetPixelsAsync(last, 0, 0, cols, rows, buf)
      return this.plates.map((_, p) => {
        const o = (Math.floor(p / cols) * cols + (p % cols)) * 4
        const [sand, inDense, lineArea, denseArea] = buf.subarray(o, o + 4)
        const dense = sand > 0 ? inDense / sand : 0
        const lines = denseArea > 0 ? lineArea / denseArea : 0
        return { legibility: dense * lines, dense, lines, sand }
      })
    }
    this.measuring = run().finally(() => {
      this.measuring = null
    })
    return this.measuring
  }

  // debug: the last measure's block maps, read back (D = sand, plate share, rest; S = smoothed
  // density, gradient, density; L = sand, dense sand, dense area × coherence, dense area), each
  // cols·G × rows·G
  async legibilityMaps() {
    await this.measure()
    const r = getRenderer()
    const read = async (t) => {
      const a = new Float32Array(t.width * t.height * 4)
      await r.readRenderTargetPixelsAsync(t, 0, 0, t.width, t.height, a)
      return Array.from(a)
    }
    return { G: this.legG, width: this.legD.width, height: this.legD.height, D: await read(this.legD), S: await read(this.legS), L: await read(this.legL) }
  }

  // sum a texture's tiles level by level (SUM_FS); returns the last level's texture
  sumLevels(src, levels) {
    let tex = src
    for (const lv of levels) {
      this.sumPass.uniforms.uSrc.value = tex
      this.sumPass.uniforms.uR.value = lv.r
      this.sumPass.render(lv.target)
      tex = lv.target.texture
    }
    return tex
  }

  disposeLegibility() {
    for (const lv of [...this.legA, ...this.legB]) lv.target.dispose()
    for (const t of [this.legD, this.legS, this.legL]) t?.dispose()
    this.legA = []
    this.legB = []
  }

  dispose() {
    this.loadPass?.dispose()
    this.readTarget?.dispose()
    this.kept?.state.dispose()
    this.kept?.trail?.dispose()
    this.copyState.dispose()
    this.copyPass.dispose()
    for (const t of this.state) t.dispose()
    for (const t of this.trail) t.dispose()
    this.disposeLegibility()
    this.density.dispose()
    this.initPass.dispose()
    this.stepPass.dispose()
    this.splatPoints.dispose()
    this.trailPass.dispose()
    this.legDown.dispose()
    this.legSmooth.dispose()
    this.legLine.dispose()
    this.sumPass.dispose()
  }
}
