// The free square plate's modes by the Ritz method (Kirchhoff thin-plate theory).
//
// A mode is W(x, y) = Σ_ab c_ab φ_a(x) φ_b(y) over products of free-free beam functions (beams.js),
// which already satisfy the free-edge conditions of a beam. The strain energy
//   U = D/2 ∬ [W_xx² + W_yy² + 2ν W_xx W_yy + 2(1−ν) W_xy²]
// gives a stiffness matrix K; the basis is orthonormal, so the mass matrix is the identity and the
// modes are the eigenvectors of K. Eigenvalue λ = ω² ρh a⁴ / D on the unit plate, so Leissa's
// frequency parameter is Ω = ω a² √(ρh/D) = √λ.
//
// The square's symmetry splits the problem into blocks that never mix:
//   EE (even a, even b) → swap-symmetric A1 (all four mirror lines; the only modes a centre drive
//                         can reach), swap-antisymmetric B1
//   OO (odd, odd)       → swap-symmetric B2, swap-antisymmetric A2
//   EO (even, odd)      → E, and its partner OE is the transpose (exactly degenerate)
//
// Pure JS; run offline by scripts/build-modes.mjs and checked by scripts/physics-check.mjs.
import { beamBasis, quadrature } from './beams.js'
import { eigSymQL } from './linalg.js'

/** The beam integrals the stiffness needs, all over ξ ∈ [−½, ½]. */
export function beamIntegrals(N, quad = quadrature(Math.max(64, 2 * N), 16)) {
  const B = beamBasis(N, quad)
  const nq = quad.x.length
  const f = new Float64Array(N * nq)
  const d1 = new Float64Array(N * nq)
  const d2 = new Float64Array(N * nq)
  const t = new Float64Array(3)
  for (let a = 0; a < N; a++) {
    for (let i = 0; i < nq; i++) {
      B.eval(a, quad.x[i], t)
      f[a * nq + i] = t[0]
      d1[a * nq + i] = t[1]
      d2[a * nq + i] = t[2]
    }
  }
  const I0 = new Float64Array(N * N) // ∫ φ_a φ_c      (identity)
  const I2 = new Float64Array(N * N) // ∫ φ_a'' φ_c''  (β⁴ on the diagonal)
  const C = new Float64Array(N * N) //  ∫ φ_a φ_c''
  const E = new Float64Array(N * N) //  ∫ φ_a' φ_c'
  for (let a = 0; a < N; a++) {
    for (let c = 0; c < N; c++) {
      let s0 = 0
      let s2 = 0
      let sc = 0
      let se = 0
      for (let i = 0; i < nq; i++) {
        const w = quad.w[i]
        s0 += w * f[a * nq + i] * f[c * nq + i]
        s2 += w * d2[a * nq + i] * d2[c * nq + i]
        sc += w * f[a * nq + i] * d2[c * nq + i]
        se += w * d1[a * nq + i] * d1[c * nq + i]
      }
      I0[a * N + c] = s0
      I2[a * N + c] = s2
      C[a * N + c] = sc
      E[a * N + c] = se
    }
  }
  return { N, basis: B, I0, I2, C, E }
}

/** Stiffness between product functions (a,b) and (c,d). */
function kEntry(ints, nu, a, b, c, d) {
  const { N, I0, I2, C, E } = ints
  return (
    I2[a * N + c] * I0[b * N + d] +
    I0[a * N + c] * I2[b * N + d] +
    nu * (C[c * N + a] * C[b * N + d] + C[a * N + c] * C[d * N + b]) +
    2 * (1 - nu) * E[a * N + c] * E[b * N + d]
  )
}

// A block's basis: a list of terms, each a list of [a, b, weight] product functions.
function swapBlock(idx, sign) {
  const terms = []
  for (let i = 0; i < idx.length; i++) {
    for (let j = i; j < idx.length; j++) {
      const a = idx[i]
      const b = idx[j]
      if (a === b) {
        if (sign > 0) terms.push([[a, a, 1]])
      } else {
        const r = Math.SQRT1_2
        terms.push([
          [a, b, r],
          [b, a, sign * r],
        ])
      }
    }
  }
  return terms
}
function plainBlock(ia, ib) {
  const terms = []
  for (const a of ia) for (const b of ib) terms.push([[a, b, 1]])
  return terms
}

function solveBlock(ints, nu, terms, cls) {
  const n = terms.length
  const K = new Float64Array(n * n)
  for (let p = 0; p < n; p++) {
    for (let q = p; q < n; q++) {
      let s = 0
      for (const [a, b, wa] of terms[p]) for (const [c, d, wc] of terms[q]) s += wa * wc * kEntry(ints, nu, a, b, c, d)
      K[p * n + q] = s
      K[q * n + p] = s
    }
  }
  const { values, vectors } = eigSymQL(K, n)
  const N = ints.N
  const out = []
  for (let k = 0; k < n; k++) {
    const coef = new Float64Array(N * N)
    for (let p = 0; p < n; p++) {
      const v = vectors[p * n + k]
      if (v === 0) continue
      for (const [a, b, w] of terms[p]) coef[a * N + b] += v * w
    }
    const lam = Math.max(0, values[k])
    out.push({ cls, omega: Math.sqrt(lam), coef })
  }
  return out
}

/**
 * All modes of the free square plate for Poisson's ratio nu, from N beam functions per axis.
 * Returns { N, nu, modes } with modes sorted by Ω (Leissa's ω a² √(ρh/D)), each
 * { cls: 'A1'|'B1'|'B2'|'A2'|'E', omega: Ω, coef: Float64Array(N*N), pair?: index of its E partner }.
 * The rigid modes are included: translation (A1, Ω = 0) and the two rotations (E, Ω = 0).
 */
export function squareModes(N, nu, ints = beamIntegrals(N)) {
  const even = []
  const odd = []
  for (let a = 0; a < N; a++) (a % 2 ? odd : even).push(a)
  const blocks = [
    ...solveBlock(ints, nu, swapBlock(even, +1), 'A1'),
    ...solveBlock(ints, nu, swapBlock(even, -1), 'B1'),
    ...solveBlock(ints, nu, swapBlock(odd, +1), 'B2'),
    ...solveBlock(ints, nu, swapBlock(odd, -1), 'A2'),
  ]
  // E: solve even×odd, and make each partner the exact transpose
  const eo = solveBlock(ints, nu, plainBlock(even, odd), 'E')
  for (const m of eo) {
    const t = new Float64Array(N * N)
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) t[b * N + a] = m.coef[a * N + b]
    blocks.push(m, { cls: 'E', omega: m.omega, coef: t, partnerOf: m })
  }
  blocks.sort((p, q) => p.omega - q.omega || (p.partnerOf ? 1 : -1))
  blocks.forEach((m, i) => (m.index = i))
  for (const m of blocks) {
    if (m.partnerOf) {
      m.pair = m.partnerOf.index
      m.partnerOf.pair = m.index
      delete m.partnerOf
    }
  }
  return { N, nu, modes: blocks }
}

/** Evaluate mode coefficients at a point: W(x, y) and its gradient. */
export function evalCoef(basis, coef, x, y) {
  const N = basis.N
  const fx = new Float64Array(N)
  const dx = new Float64Array(N)
  const fy = new Float64Array(N)
  const dy = new Float64Array(N)
  const t = new Float64Array(3)
  for (let a = 0; a < N; a++) {
    basis.eval(a, x, t)
    fx[a] = t[0]
    dx[a] = t[1]
    basis.eval(a, y, t)
    fy[a] = t[0]
    dy[a] = t[1]
  }
  let w = 0
  let wx = 0
  let wy = 0
  for (let a = 0; a < N; a++) {
    for (let b = 0; b < N; b++) {
      const c = coef[a * N + b]
      if (c === 0) continue
      w += c * fx[a] * fy[b]
      wx += c * dx[a] * fy[b]
      wy += c * fx[a] * dy[b]
    }
  }
  return { w, wx, wy }
}
