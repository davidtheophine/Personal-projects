// Field: a plate's vibration, from the physics contract to GPU textures (see AGENTS.md).
//
//   const field = new Field({ F = 512, plates = 4 })
//   field.setBasis(p, { N, S: 512, basis, dbasis })    a plate's 1D basis (Float32Array(N·S) each)
//   field.setShapes(p, { K, N, shapes })               this frame's shapes, W_k[a·N + b]
//                                                      (Float32Array(K·N·N)); null = silence
//   field.update()                                     GPU passes for the plates that changed
//   field.uniforms                                     sampler/layout uniforms; spread them into a
//                                                      consumer's material and use the GLSL chunks
//                                                      FIELD_SAMPLING / FIELD_EVAL (shaders/field.glsl.js)
//   field.textures → { field, shape0, shape1, stats, tables }
//   field.layout   → { F, cols, rows, plates, width, height, S, maxK, maxN }
//   field.shapeCount(p) → K;  field.basisN(p) → N
//   (field.uniforms also carries uShapeK, uBasisN and uShapeEnergy = (Σ W_0², Σ W_1²) per plate)
//   field.setPlateShape(p, 'square' | 'circle' | 'sheet', bloch?)
//                                                      a circle plate is the disc of diameter 1 in
//                                                      the same plate square; its means cover the
//                                                      disc only. A sheet is one square of an
//                                                      endless sheet (engine/sheet.js): its tile
//                                                      wraps around, and bloch ('together' | 'rows'
//                                                      | 'checker') says across which edges u flips.
//                                                      field.plateShape(p) reads it back. Grains,
//                                                      SandShade and Schematic follow it.
//   field.readStats() → Promise<[{ meanV, meanGradV, meanA, maxV, kEff, spacing, peakGamma }]>
//   field.dispose()
//
// GPU layout:
//   - W (R32F DataTexture, maxN × plates·maxK·maxN): texel (b, (p·maxK + k)·maxN + a) = W_k[a][b]
//   - basis (RG32F DataTexture, S × plates·maxN): texel (j, p·maxN + b) = (φ_b(ξ_j), φ′_b(ξ_j))
//   - pass A → tables (RG32F, S × plates·maxK·maxN): (T_kb(ξ_j), T′_kb(ξ_j))
//   - pass B → the atlas (RGBA32F, MRT ×3), one F×F tile per plate, tile p at
//     ((p mod cols)·F, ⌊p / cols⌋·F), cols = 2 when plates > 1, rows = 2 when plates > 2:
//       field  = (V, ∂V/∂x, ∂V/∂y, Σ_k |∇u_k|²)        (the contract's field texture)
//       shape0 = (u0, ∂u0/∂x, ∂u0/∂y, 0), shape1 = (u1, ∂u1/∂x, ∂u1/∂y, 0)   (for the Schematic)
//     Field texel (i, j) sits at ξ = (−½ + (i + ½)/F, −½ + (j + ½)/F); with F = S these are the
//     basis sample points exactly.
//   - stats (RGBA32F, cols × rows, one texel per plate) = (mean V, mean |∇V|, mean Σ|∇u_k|², max V)
//     over the plate (the disc, for a circle), by an 8×8 reduction chain. The mean of |∇V| can't
//     come from a mip of the field (the signed gradients average to about zero), so the means come
//     from this reduction, not from mipmaps.
import * as THREE from 'three'
import { Pass, makeTarget, clearTarget, getRenderer, timed } from './Engine.js'
import { TABLES_FS, FIELD_FS, REDUCE_FS, MAX_K, MAX_N } from './shaders/field.glsl.js'

// a sheet's posts → which edges u flips across (bit 0: x, bit 1: y), as engine/sheet.js BLOCH
const BLOCH_BITS = { together: 0, rows: 2, checker: 3 }

export class Field {
  constructor({ F = 512, plates = 4, S = 512, maxK = MAX_K, maxN = MAX_N } = {}) {
    if (plates < 1 || plates > 4) throw new Error('Field: 1 to 4 plates')
    if ((F & (F - 1)) !== 0) throw new Error('Field: F must be a power of two')
    getRenderer()
    const cols = plates > 1 ? 2 : 1
    const rows = plates > 2 ? 2 : 1
    this.layout = { F, cols, rows, plates, width: cols * F, height: rows * F, S, maxK, maxN }
    this.plates = Array.from({ length: plates }, () => ({ N: 0, K: 0, dirty: true }))
    this.shapeFlags = new Int32Array(4) // per plate: 0 square, 1 circle, 2 sheet
    this.blochFlags = new Int32Array(4) // per sheet: bit 0 u flips across x edges, bit 1 across y
    this.plateFrac = new THREE.Vector4(1, 1, 1, 1) // the share of a tile that is plate

    this.wData = new Float32Array(maxN * plates * maxK * maxN)
    this.wTex = new THREE.DataTexture(this.wData, maxN, plates * maxK * maxN, THREE.RedFormat, THREE.FloatType)
    this.wTex.needsUpdate = true
    this.basisData = new Float32Array(S * plates * maxN * 2)
    this.basisTex = new THREE.DataTexture(this.basisData, S, plates * maxN, THREE.RGFormat, THREE.FloatType)
    this.basisTex.needsUpdate = true

    this.tables = makeTarget(S, plates * maxK * maxN, { format: THREE.RGFormat })
    this.atlas = makeTarget(cols * F, rows * F, { count: 3 })
    clearTarget(this.atlas)

    // reduction chain: blocks of up to 8×8 until one texel per tile
    this.levels = []
    let tile = F
    let w = cols * F
    let h = rows * F
    while (tile > 1) {
      const r = Math.min(8, tile)
      tile /= r
      w /= r
      h /= r
      this.levels.push({ r, target: makeTarget(w, h) })
    }
    this.stats = this.levels[this.levels.length - 1].target

    this.tablePass = new Pass({
      fragmentShader: TABLES_FS,
      uniforms: {
        uW: { value: this.wTex },
        uBasis: { value: this.basisTex },
        uPlate: { value: 0 },
        uK: { value: 0 },
        uN: { value: 0 },
        uMaxK: { value: maxK },
        uMaxN: { value: maxN },
      },
    })
    this.fieldPass = new Pass({
      fragmentShader: FIELD_FS,
      uniforms: {
        uTables: { value: this.tables.texture },
        uBasis: { value: this.basisTex },
        uPlate: { value: 0 },
        uK: { value: 0 },
        uN: { value: 0 },
        uS: { value: S },
        uF: { value: F },
        uMaxK: { value: maxK },
        uMaxN: { value: maxN },
        uOrigin: { value: new Int32Array([0, 0]) },
      },
    })
    const plateShape = { value: this.shapeFlags }
    this.reducePass = new Pass({
      fragmentShader: REDUCE_FS,
      uniforms: {
        uSrc: { value: null },
        uR: { value: 8 },
        uFirst: { value: 1 },
        uLast: { value: 0 },
        uF: { value: F },
        uCols: { value: cols },
        uPlateShape: plateShape,
        uFrac: { value: this.plateFrac },
      },
    })

    this.textures = {
      field: this.atlas.textures[0],
      shape0: this.atlas.textures[1],
      shape1: this.atlas.textures[2],
      stats: this.stats.texture,
      tables: this.tables.texture,
      basis: this.basisTex,
    }
    this.uniforms = {
      uPlateShape: plateShape,
      uBloch: { value: this.blochFlags },
      uField: { value: this.textures.field },
      uShape0: { value: this.textures.shape0 },
      uShape1: { value: this.textures.shape1 },
      uStats: { value: this.textures.stats },
      uFieldLayout: { value: new Int32Array([F, cols, rows, plates]) },
      uTables: { value: this.textures.tables },
      uBasisTex: { value: this.basisTex },
      uTableLayout: { value: new Int32Array([S, maxK, maxN, 0]) },
      uShapeK: { value: new Int32Array(4) },
      uBasisN: { value: new Int32Array(4) },
      uShapeEnergy: { value: new Float32Array(8) },
    }
    this.statsBuffer = new Float32Array(cols * rows * 4)
  }

  setBasis(p, { N, S, basis, dbasis }) {
    const { maxN, S: SS } = this.layout
    if (S !== SS) throw new Error(`Field: basis has S = ${S}, expected ${SS}`)
    if (N > maxN) throw new Error(`Field: N = ${N} is more than ${maxN}`)
    const d = this.basisData
    for (let b = 0; b < maxN; b++) {
      const row = (p * maxN + b) * S * 2
      for (let j = 0; j < S; j++) {
        d[row + 2 * j] = b < N ? basis[b * S + j] : 0
        d[row + 2 * j + 1] = b < N ? dbasis[b * S + j] : 0
      }
    }
    this.basisTex.needsUpdate = true
    this.plates[p].N = N
    this.plates[p].dirty = true
    this.uniforms.uBasisN.value[p] = N
  }

  setShapes(p, frame) {
    const { maxK, maxN } = this.layout
    const plate = this.plates[p]
    const energy = this.uniforms.uShapeEnergy.value
    if (!frame || !frame.K) {
      if (plate.K !== 0) plate.dirty = true
      plate.K = 0
      this.uniforms.uShapeK.value[p] = 0
      energy[2 * p] = energy[2 * p + 1] = 0
      return
    }
    const { K, N, shapes } = frame
    if (N !== plate.N) throw new Error(`Field: shapes have N = ${N}, the basis has ${plate.N}`)
    const k = Math.min(K, maxK)
    const d = this.wData
    for (let s = 0; s < k; s++) {
      for (let a = 0; a < N; a++) {
        const row = ((p * maxK + s) * maxN + a) * maxN
        const src = s * N * N + a * N
        for (let b = 0; b < N; b++) d[row + b] = shapes[src + b]
      }
    }
    this.wTex.needsUpdate = true
    plate.K = k
    plate.dirty = true
    this.uniforms.uShapeK.value[p] = k
    for (let s = 0; s < 2; s++) {
      let e = 0
      if (s < k) for (let i = s * N * N; i < (s + 1) * N * N; i++) e += shapes[i] * shapes[i]
      energy[2 * p + s] = e
    }
  }

  setPlateShape(p, shape, bloch = 'together') {
    const flag = shape === 'circle' ? 1 : shape === 'sheet' ? 2 : 0
    const bits = flag === 2 ? BLOCH_BITS[bloch] ?? 0 : 0
    if (this.shapeFlags[p] === flag && this.blochFlags[p] === bits) return
    this.shapeFlags[p] = flag
    this.blochFlags[p] = bits
    const F = this.layout.F
    let inside = F * F
    if (flag === 1) {
      inside = 0
      for (let j = 0; j < F; j++) {
        const y = (j + 0.5) / F - 0.5
        for (let i = 0; i < F; i++) {
          const x = (i + 0.5) / F - 0.5
          if (x * x + y * y <= 0.25) inside++
        }
      }
    }
    this.plateFrac.setComponent(p, inside / (F * F))
    if (this.plates[p]) this.plates[p].dirty = true
  }

  plateShape(p) {
    return ['square', 'circle', 'sheet'][this.shapeFlags[p]] ?? 'square'
  }

  shapeCount(p) {
    return this.plates[p].K
  }

  basisN(p) {
    return this.plates[p].N
  }

  update() {
    const dirty = this.plates.map((pl, i) => (pl.dirty ? i : -1)).filter((i) => i >= 0)
    if (!dirty.length) return false
    const { F, cols, S, maxK, maxN } = this.layout
    timed('field', () => {
      for (const p of dirty) {
        const pl = this.plates[p]
        const ox = (p % cols) * F
        const oy = Math.floor(p / cols) * F
        if (pl.K > 0 && pl.N > 0) {
          const tu = this.tablePass.uniforms
          tu.uPlate.value = p
          tu.uK.value = pl.K
          tu.uN.value = pl.N
          this.tablePass.render(this.tables, { x: 0, y: p * maxK * maxN, width: S, height: pl.K * maxN })
        }
        const fu = this.fieldPass.uniforms
        fu.uPlate.value = p
        fu.uK.value = pl.N > 0 ? pl.K : 0
        fu.uN.value = pl.N
        fu.uOrigin.value[0] = ox
        fu.uOrigin.value[1] = oy
        this.fieldPass.render(this.atlas, { x: ox, y: oy, width: F, height: F })
        pl.dirty = false
      }
      let src = this.textures.field
      this.levels.forEach((lv, i) => {
        const u = this.reducePass.uniforms
        u.uSrc.value = src
        u.uR.value = lv.r
        u.uFirst.value = i === 0 ? 1 : 0
        u.uLast.value = i === this.levels.length - 1 ? 1 : 0
        this.reducePass.render(lv.target)
        src = lv.target.texture
      })
    })
    return true
  }

  async readStats() {
    const { cols, rows, plates } = this.layout
    const buf = this.statsBuffer
    await getRenderer().readRenderTargetPixelsAsync(this.stats, 0, 0, cols, rows, buf)
    const out = []
    for (let p = 0; p < plates; p++) {
      const o = ((Math.floor(p / cols)) * cols + (p % cols)) * 4
      const [meanV, meanGradV, meanA, maxV] = buf.subarray(o, o + 4)
      const kEff = meanV > 1e-12 ? Math.sqrt(meanA / meanV) : 0
      out.push({ meanV, meanGradV, meanA, maxV, kEff, spacing: kEff ? Math.PI / kEff : 0, peakGamma: Math.sqrt(2 * maxV) })
    }
    return out
  }

  dispose() {
    this.tablePass.dispose()
    this.fieldPass.dispose()
    this.reducePass.dispose()
    this.tables.dispose()
    this.atlas.dispose()
    for (const lv of this.levels) lv.target.dispose()
    this.wTex.dispose()
    this.basisTex.dispose()
  }
}
