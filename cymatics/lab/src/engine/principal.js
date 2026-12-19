// From the modes' covariance to what the GPU draws: a few principal vibration shapes.
//
// The plate's acceleration is a(x, t) = Σᵢ aᵢ(t) φᵢ(x). The sand feels its mean square
//   V(x) = ⟨a²⟩ = Σᵢⱼ Cᵢⱼ φᵢ(x) φⱼ(x),   C = ⟨a aᵀ⟩.
// With C = Σₖ λₖ vₖ vₖᵀ, V = Σₖ uₖ², uₖ = √λₖ Σᵢ vₖᵢ φᵢ. A held tone has rank 2 (its in-phase and
// quadrature parts), so a few shapes carry nearly all of V; K_OUT = 4 covers two tones exactly.
// Each shape goes to the GPU as an N×N matrix over the basis (AGENTS.md), in g.
//
// Eigenvectors have no sign, and a tone's two shapes can rotate into each other, so each frame is
// aligned to the last: shapes 0 and 1 turn as a pair (that keeps the Schematic's strobe steady),
// the rest flip sign to match.
import { eigSym } from './linalg.js'
import { g0 } from './materials.js'

export const K_OUT = 4

export class Principal {
  constructor(plate, K = K_OUT) {
    this.plate = plate
    this.K = K
    this.N = plate.N
    this.prev = null
  }

  /**
   * snap: { K, idx, C } from the modal bank or the twin. Returns
   * { K, N, shapes: Float32Array(K*N*N), lambda: Float64Array(K) (g², the share of V each
   *   carries), total: trace in g² (the plate's mean-square acceleration) }.
   */
  shapes(snap) {
    const { plate, K, N } = this
    const NN = N * N
    const k = snap.K
    const { values, vectors } = eigSym(snap.C, k)
    const shapes = new Float64Array(K * NN)
    const lambda = new Float64Array(K)
    let total = 0
    for (let i = 0; i < k; i++) total += Math.max(0, values[i])
    for (let s = 0; s < K && s < k; s++) {
      const e = k - 1 - s
      const lam = Math.max(0, values[e])
      lambda[s] = lam / (g0 * g0)
      const scale = Math.sqrt(lam) / g0
      const base = s * NN
      for (let j = 0; j < k; j++) {
        const v = vectors[j * k + e] * scale
        if (v === 0) continue
        const mode = plate.modes[snap.idx[j]]
        const { nz, nzv } = mode
        for (let t = 0; t < nz.length; t++) shapes[base + nz[t]] += v * nzv[t]
      }
    }
    this.align(shapes, NN)
    return { K, N, shapes: Float32Array.from(shapes), lambda, total: total / (g0 * g0) }
  }

  align(shapes, NN) {
    const prev = this.prev
    if (prev) {
      const dot = (a, b) => {
        let s = 0
        for (let t = 0; t < NN; t++) s += shapes[a * NN + t] * prev[b * NN + t]
        return s
      }
      // the dominant pair: rotate (and if need be reflect) it onto last frame's pair
      const a00 = dot(0, 0)
      const a01 = dot(0, 1)
      const a10 = dot(1, 0)
      const a11 = dot(1, 1)
      // best rotation angle θ maximising tr(Rᵀ M), M = [[a00, a01], [a10, a11]]
      const rot = Math.atan2(a01 - a10, a00 + a11)
      const ref = Math.atan2(a10 + a01, a00 - a11)
      const scoreRot = Math.hypot(a00 + a11, a01 - a10)
      const scoreRef = Math.hypot(a00 - a11, a10 + a01)
      const useRef = scoreRef > scoreRot
      const th = useRef ? ref : rot
      const c = Math.cos(th)
      const s = Math.sin(th)
      for (let t = 0; t < NN; t++) {
        const u0 = shapes[t]
        const u1 = shapes[NN + t]
        if (useRef) {
          shapes[t] = c * u0 + s * u1
          shapes[NN + t] = s * u0 - c * u1
        } else {
          shapes[t] = c * u0 - s * u1
          shapes[NN + t] = s * u0 + c * u1
        }
      }
      for (let k = 2; k < this.K; k++) {
        if (dot(k, k) < 0) for (let t = 0; t < NN; t++) shapes[k * NN + t] = -shapes[k * NN + t]
      }
    }
    this.prev = Float64Array.from(shapes)
  }
}
