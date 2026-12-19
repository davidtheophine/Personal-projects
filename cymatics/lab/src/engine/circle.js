// The free circular plate, exactly: modes W = [J_n(kr) + C·I_n(kr)]·{cos nθ, sin nθ}.
//
// The free edge (no bending moment, no Kirchhoff shear) gives, with x = kR,
//   [x²J + (1−ν)(xJ′ − n²J)]·[x³I′ − (1−ν)n²(xI′ − I)]
//     − [x³J′ + (1−ν)n²(xJ′ − J)]·[x²I − (1−ν)(xI′ − n²I)] = 0,
// and Leissa's λ² = ωR²√(ρh/D) = x². In plate units (diameter 1, R = ½), Ω = ω·1²·√(ρh/D) = 4x².
//
// Frequencies and the coupling at the bolt come from these exact modes. For the GPU each mode is
// also projected (least squares over the disk) onto the square's separable beam basis, so the
// rendering contract stays one N×N matrix per shape; physics-check reports the projection error.
//
// Classes under the square's symmetry group (the disk has all of it):
//   n = 0 → A1 (rings: the only modes a dead-centre bolt can reach)
//   n odd → E;  n ≡ 2 (mod 4) → cos: B1, sin: B2;  n ≡ 0 (mod 4) → cos: A1, sin: A2
import { gaussLegendre } from './beams.js'
import { eigSymQL } from './linalg.js'

/** J_0..J_nmax at x by Miller's backward recurrence, normalised by J_0 + 2ΣJ_2k = 1. */
export function besselJ(nmax, x) {
  const out = new Float64Array(nmax + 2)
  if (x === 0) {
    out[0] = 1
    return out
  }
  const start = 2 * Math.ceil((Math.max(nmax, x) + 15 + Math.sqrt(40 * Math.max(nmax, x))) / 2)
  let jp = 0
  let j = 1e-30
  let sum = 0
  for (let k = start; k >= 0; k--) {
    const jm = ((2 * (k + 1)) / x) * j - jp
    jp = j
    j = jm
    // j is J_k (unnormalised)
    if (k <= nmax + 1) out[k] = j
    if (k % 2 === 0) sum += k === 0 ? j : 2 * j
    if (Math.abs(j) > 1e250) {
      // rescale to avoid overflow
      for (let m = k; m <= nmax + 1; m++) out[m] *= 1e-250
      jp *= 1e-250
      j *= 1e-250
      sum *= 1e-250
    }
  }
  for (let k = 0; k <= nmax + 1; k++) out[k] /= sum
  return out
}

/** I_0..I_nmax at x: I_0 by its (all-positive) series, the rest by stable backward recurrence. */
export function besselI(nmax, x) {
  const out = new Float64Array(nmax + 2)
  if (x === 0) {
    out[0] = 1
    return out
  }
  let i0 = 0
  let term = 1
  const q = (x * x) / 4
  for (let k = 0; k < 500; k++) {
    if (k > 0) term *= q / (k * k)
    i0 += term
    if (term < 1e-17 * i0) break
  }
  const start = 2 * Math.ceil((Math.max(nmax, x) + 15 + Math.sqrt(40 * Math.max(nmax, x))) / 2)
  let ip = 0
  let iv = 1e-30
  for (let k = start; k >= 0; k--) {
    const im = ((2 * (k + 1)) / x) * iv + ip
    ip = iv
    iv = im
    if (k <= nmax + 1) out[k] = iv
    if (Math.abs(iv) > 1e250) {
      for (let m = k; m <= nmax + 1; m++) out[m] *= 1e-250
      ip *= 1e-250
      iv *= 1e-250
    }
  }
  const s = i0 / out[0]
  for (let k = 0; k <= nmax + 1; k++) out[k] *= s
  return out
}

// J_n, J_n', I_n, I_n' at x
function jI(n, x) {
  const J = besselJ(n + 1, x)
  const I = besselI(n + 1, x)
  const Jm = n === 0 ? -J[1] : J[n - 1]
  const Im = n === 0 ? I[1] : I[n - 1]
  return { J: J[n], Jp: 0.5 * (Jm - J[n + 1]), I: I[n], Ip: 0.5 * (Im + I[n + 1]) }
}

function edgeRows(n, x, nu) {
  const { J, Jp, I, Ip } = jI(n, x)
  const n2 = n * n
  const a11 = x * x * J + (1 - nu) * (x * Jp - n2 * J)
  const a12 = x * x * I - (1 - nu) * (x * Ip - n2 * I)
  const a21 = x * x * x * Jp + (1 - nu) * n2 * (x * Jp - J)
  const a22 = x * x * x * Ip - (1 - nu) * n2 * (x * Ip - I)
  return { a11, a12, a21, a22, J, I }
}

/** The free-edge determinant, scaled by I_n(x)·x³ so it neither overflows nor vanishes. */
export function freeEdgeDet(n, x, nu) {
  const { a11, a12, a21, a22, I } = edgeRows(n, x, nu)
  return (a11 * a22 - a21 * a12) / (I * x * x * x * x * x)
}

/** Roots x of the free-edge equation for n nodal diameters, 0 < x ≤ xmax (rigid modes excluded). */
export function freeCircleRoots(n, nu, xmax) {
  const roots = []
  const step = 0.02
  let x0 = 0.05
  let f0 = freeEdgeDet(n, x0, nu)
  for (let x1 = x0 + step; x1 <= xmax + step; x1 += step) {
    const f1 = freeEdgeDet(n, x1, nu)
    if (Math.sign(f1) !== Math.sign(f0) && Number.isFinite(f0) && Number.isFinite(f1)) {
      let lo = x0
      let hi = x1
      let flo = f0
      for (let it = 0; it < 100 && hi - lo > 1e-14 * hi; it++) {
        const mid = 0.5 * (lo + hi)
        const fm = freeEdgeDet(n, mid, nu)
        if (Math.sign(fm) === Math.sign(flo)) {
          lo = mid
          flo = fm
        } else hi = mid
      }
      const r = 0.5 * (lo + hi)
      if (r <= xmax) roots.push(r)
    }
    x0 = x1
    f0 = f1
  }
  return roots
}

function classOf(n, trig) {
  if (n === 0) return 'A1'
  if (n % 2 === 1) return 'E'
  if (n % 4 === 2) return trig === 'cos' ? 'B1' : 'B2'
  return trig === 'cos' ? 'A1' : 'A2'
}

/**
 * The exact modes of a free circular plate (diameter 1 in plate units) up to Ω = omegaMax, sorted by
 * Ω, each { n (nodal diameters), s (nodal circles), trig, cls, omega, x, C, norm } with mean W² = 1
 * over the disk. The rigid modes
 * (translation, two tilts) are included with Ω = 0.
 */
export function circleModes(nu, omegaMax) {
  const xmax = Math.sqrt(omegaMax / 4)
  const gl = gaussLegendre(96)
  const modes = []
  // rigid: W = 1 (mean 1), and the two tilts W = c·r cos θ, c·r sin θ, r ∈ [0, 1]: mean r² cos² = 1/4
  modes.push({ n: 0, s: -1, trig: 'cos', cls: 'A1', omega: 0, x: 0, C: 0, norm: 1, rigid: 'translate' })
  modes.push({ n: 1, s: -1, trig: 'cos', cls: 'E', omega: 0, x: 0, C: 0, norm: 2, rigid: 'tilt' })
  modes.push({ n: 1, s: -1, trig: 'sin', cls: 'E', omega: 0, x: 0, C: 0, norm: 2, rigid: 'tilt' })
  for (let n = 0; ; n++) {
    const roots = freeCircleRoots(n, nu, xmax)
    if (!roots.length && n > 2) break
    roots.forEach((x, s) => {
      const { a11, a12 } = edgeRows(n, x, nu)
      const C = -a11 / a12
      // mean of f(r)²·{cos², sin²}(nθ) over the unit disk: (1/π)∫∫ = (c/π)·π·∫ f² r dr ·(2 if n = 0)
      let m = 0
      for (let i = 0; i < gl.x.length; i++) {
        const r = 0.5 * (gl.x[i] + 1)
        const w = 0.5 * gl.w[i]
        const J = besselJ(n + 1, x * r)[n]
        const I = besselI(n + 1, x * r)[n]
        const f = J + C * I
        m += w * f * f * r
      }
      const mean = n === 0 ? 2 * m : m // (1/π)·2π·∫f²r dr for n = 0, (1/π)·π·∫f²r dr otherwise
      const norm = 1 / Math.sqrt(mean)
      // nodal circles: the first elastic root has one for n = 0 and n = 1 (their s = 0 is rigid)
      const circles = s + (n <= 1 ? 1 : 0)
      for (const trig of n === 0 ? ['cos'] : ['cos', 'sin']) {
        modes.push({ n, s: circles, trig, cls: classOf(n, trig), omega: 4 * x * x, x, C, norm })
      }
    })
  }
  modes.sort((p, q) => p.omega - q.omega || p.n - q.n || (p.trig === 'cos' ? -1 : 1))
  modes.forEach((m, i) => (m.index = i))
  // degenerate partners (cos/sin of the same n, s)
  for (const m of modes) {
    if (m.n > 0) {
      const p = modes.find((q) => q !== m && q.n === m.n && q.s === m.s)
      if (p) m.pair = p.index
    }
  }
  return modes
}

/** A circle mode's value at a point in plate units (centre 0, radius ½). Zero outside the disk. */
export function circleModeAt(mode, px, py) {
  const r = 2 * Math.hypot(px, py)
  if (r > 1 + 1e-9) return 0
  const th = Math.atan2(py, px)
  const ang = mode.n === 0 ? 1 : mode.trig === 'cos' ? Math.cos(mode.n * th) : Math.sin(mode.n * th)
  if (mode.rigid === 'translate') return 1
  if (mode.rigid === 'tilt') return mode.norm * r * ang
  const J = besselJ(mode.n + 1, mode.x * r)[mode.n]
  const I = besselI(mode.n + 1, mode.x * r)[mode.n]
  return mode.norm * (J + mode.C * I) * ang
}

/**
 * Project circle modes onto the beam basis, least squares over the disk:
 *   minimise ∫_disk (W − Σ c_ab φ_a(x)φ_b(y))², solved in each mode's parity block with the disk's
 *   Gram matrix, whose near-null directions (functions living in the square's corners) are dropped.
 * Returns, per mode, Float64Array(N*N) coefficients, and the relative L2 residual over the disk.
 */
export function projectCircleModes(modes, basis, { nr = 112, nt = 448 } = {}) {
  const N = basis.N
  // quadrature over the quarter disk x, y ≥ 0 (parity blocks are even or odd in x and y, so every
  // integrand here is even in both): Gauss in r, Gauss in θ ∈ [0, π/2], weights ×4
  const gr = gaussLegendre(nr)
  const gt = gaussLegendre(nt / 4)
  const pts = []
  for (let i = 0; i < nr; i++) {
    const r = 0.25 * (gr.x[i] + 1) // r ∈ [0, ½]
    const wr = 0.25 * gr.w[i]
    for (let j = 0; j < gt.x.length; j++) {
      const th = (Math.PI / 4) * (gt.x[j] + 1)
      const wt = (Math.PI / 4) * gt.w[j]
      pts.push([r * Math.cos(th), r * Math.sin(th), 4 * wr * wt * r])
    }
  }
  const nq = pts.length
  const fx = new Float64Array(N * nq)
  const fy = new Float64Array(N * nq)
  const t = new Float64Array(3)
  for (let q = 0; q < nq; q++) {
    for (let a = 0; a < N; a++) {
      basis.eval(a, pts[q][0], t)
      fx[a * nq + q] = t[0]
      basis.eval(a, pts[q][1], t)
      fy[a * nq + q] = t[0]
    }
  }
  const blocks = new Map()
  const blockOf = (px, py) => {
    const key = `${px}${py}`
    let b = blocks.get(key)
    if (b) return b
    const idx = []
    for (let a = 0; a < N; a++) for (let c = 0; c < N; c++) if (a % 2 === px && c % 2 === py) idx.push([a, c])
    const n = idx.length
    const F = new Float64Array(n * nq)
    idx.forEach(([a, c], p) => {
      for (let q = 0; q < nq; q++) F[p * nq + q] = fx[a * nq + q] * fy[c * nq + q]
    })
    const G = new Float64Array(n * n)
    for (let p = 0; p < n; p++) {
      for (let r = p; r < n; r++) {
        let s = 0
        for (let q = 0; q < nq; q++) s += F[p * nq + q] * F[r * nq + q] * pts[q][2]
        G[p * n + r] = s
        G[r * n + p] = s
      }
    }
    const { values, vectors } = eigSymQL(G, n)
    const top = values[n - 1]
    const keep = []
    for (let k = 0; k < n; k++) if (values[k] > 1e-11 * top) keep.push(k)
    b = { idx, n, F, values, vectors, keep }
    blocks.set(key, b)
    return b
  }
  return modes.map((m) => {
    // parity of the mode: cos nθ is even in y; it is even in x for even n. sin nθ is odd in y.
    const px = m.trig === 'cos' ? m.n % 2 : (m.n + 1) % 2
    const py = m.trig === 'cos' ? 0 : 1
    const b = blockOf(px, py)
    const w = new Float64Array(nq)
    let wn = 0
    for (let q = 0; q < nq; q++) {
      w[q] = circleModeAt(m, pts[q][0], pts[q][1])
      wn += w[q] * w[q] * pts[q][2]
    }
    const rhs = new Float64Array(b.n)
    for (let p = 0; p < b.n; p++) {
      let s = 0
      for (let q = 0; q < nq; q++) s += b.F[p * nq + q] * w[q] * pts[q][2]
      rhs[p] = s
    }
    // c = U_k Λ_k⁻¹ U_kᵀ rhs
    const c = new Float64Array(b.n)
    for (const k of b.keep) {
      let s = 0
      for (let p = 0; p < b.n; p++) s += b.vectors[p * b.n + k] * rhs[p]
      s /= b.values[k]
      for (let p = 0; p < b.n; p++) c[p] += b.vectors[p * b.n + k] * s
    }
    const coef = new Float64Array(N * N)
    b.idx.forEach(([a, cc], p) => (coef[a * N + cc] = c[p]))
    // residual over the disk
    let rn = 0
    for (let q = 0; q < nq; q++) {
      let v = 0
      for (let p = 0; p < b.n; p++) v += c[p] * b.F[p * nq + q]
      rn += (v - w[q]) ** 2 * pts[q][2]
    }
    return { coef, residual: Math.sqrt(rn / wn) }
  })
}
