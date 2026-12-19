// Free-free beam functions: the 1D building blocks of a free square plate's modes (the Ritz basis).
//
// On ξ ∈ [−½, ½] (one plate unit), orthonormal: ∫ φ_a φ_c dξ = δ_ac.
//   a = 0   translation   φ = 1
//   a = 1   rotation      φ = √12 ξ
//   a ≥ 2   elastic, the (a−1)-th free-free bending mode. Even a is symmetric, odd a antisymmetric:
//           symmetric      φ ∝ cosh(βξ)/cosh(β/2) + cos(βξ)/cos(β/2),   tan(β/2) + tanh(β/2) = 0
//           antisymmetric  φ ∝ sinh(βξ)/sinh(β/2) + sin(βξ)/sin(β/2),   tan(β/2) − tanh(β/2) = 0
//           (both families are the roots of cos β cosh β = 1: β = 4.7300, 7.8532, 10.9956, …)
//
// The hyperbolic ratios are written as exp(β(|ξ| − ½)) · (1 ± exp(−2β|ξ|)) / (1 ± exp(−β)), which
// never overflows and never cancels, so the functions stay exact to high orders (the naive
// cosh − σ·sinh form loses everything past β ≈ 35 in doubles).
//
// Pure JS: shared by the offline mode builder, the checks and the browser.

/** The free-free root β for basis index a (0 for the two rigid functions). */
export function betaOf(a) {
  if (a < 2) return 0
  const m = a - 1 // elastic order 1, 2, 3, …
  let b = (m + 0.5) * Math.PI
  // Newton on g(β) = cos β − sech β (the same roots as cos β cosh β = 1, but bounded)
  for (let i = 0; i < 60; i++) {
    const ch = Math.cosh(b)
    const g = Math.cos(b) - 1 / ch
    const dg = -Math.sin(b) + Math.tanh(b) / ch
    const step = g / dg
    b -= step
    if (Math.abs(step) < 1e-15 * b) break
  }
  return b
}

/** Unnormalised value, first and second derivative of basis function a at ξ (β = betaOf(a)). */
export function beamRaw(a, beta, xi, out = new Float64Array(3)) {
  if (a === 0) {
    out[0] = 1
    out[1] = 0
    out[2] = 0
    return out
  }
  if (a === 1) {
    out[0] = xi
    out[1] = 1
    out[2] = 0
    return out
  }
  const ax = Math.abs(xi)
  const s = xi < 0 ? -1 : 1
  const e = Math.exp(beta * (ax - 0.5)) // ≤ 1
  const e2 = Math.exp(-2 * beta * ax)
  const eb = Math.exp(-beta)
  const bx = beta * xi
  if ((a & 1) === 0) {
    // symmetric: H = cosh(βξ)/cosh(β/2), H' = sinh(βξ)/cosh(β/2)
    const cb = Math.cos(beta / 2)
    const H = (e * (1 + e2)) / (1 + eb)
    const Hs = (s * e * (1 - e2)) / (1 + eb)
    out[0] = H + Math.cos(bx) / cb
    out[1] = beta * (Hs - Math.sin(bx) / cb)
    out[2] = beta * beta * (H - Math.cos(bx) / cb)
  } else {
    // antisymmetric: S = sinh(βξ)/sinh(β/2), S' = cosh(βξ)/sinh(β/2)
    const sb = Math.sin(beta / 2)
    const S = (s * e * (1 - e2)) / (1 - eb)
    const Sc = (e * (1 + e2)) / (1 - eb)
    out[0] = S + Math.sin(bx) / sb
    out[1] = beta * (Sc + Math.cos(bx) / sb)
    out[2] = beta * beta * (S - Math.sin(bx) / sb)
  }
  return out
}

/** Gauss–Legendre nodes and weights on [−1, 1]. */
export function gaussLegendre(n) {
  const x = new Float64Array(n)
  const w = new Float64Array(n)
  for (let i = 0; i < Math.ceil(n / 2); i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5))
    let pp = 0
    for (let it = 0; it < 100; it++) {
      let p1 = 1
      let p2 = 0
      for (let j = 1; j <= n; j++) {
        const p3 = p2
        p2 = p1
        p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1)
      const dz = p1 / pp
      z -= dz
      if (Math.abs(dz) < 1e-16) break
    }
    x[i] = -z
    x[n - 1 - i] = z
    w[i] = 2 / ((1 - z * z) * pp * pp)
    w[n - 1 - i] = w[i]
  }
  return { x, w }
}

/** Composite Gauss–Legendre rule on [−½, ½]: `panels` panels of `order` points each. */
export function quadrature(panels = 64, order = 16) {
  const g = gaussLegendre(order)
  const n = panels * order
  const x = new Float64Array(n)
  const w = new Float64Array(n)
  const h = 1 / panels
  for (let p = 0; p < panels; p++) {
    const c = -0.5 + (p + 0.5) * h
    for (let i = 0; i < order; i++) {
      x[p * order + i] = c + (g.x[i] * h) / 2
      w[p * order + i] = (g.w[i] * h) / 2
    }
  }
  return { x, w }
}

/**
 * The first N basis functions, normalised, with their β and the norm factors.
 * Returns { N, beta: Float64Array(N), norm: Float64Array(N), eval(a, ξ) → [φ, φ', φ''] }.
 */
export function beamBasis(N, quad = quadrature()) {
  const beta = new Float64Array(N)
  const norm = new Float64Array(N)
  const tmp = new Float64Array(3)
  for (let a = 0; a < N; a++) {
    beta[a] = betaOf(a)
    let s = 0
    for (let i = 0; i < quad.x.length; i++) {
      beamRaw(a, beta[a], quad.x[i], tmp)
      s += quad.w[i] * tmp[0] * tmp[0]
    }
    norm[a] = 1 / Math.sqrt(s)
  }
  const evalAt = (a, xi, out = new Float64Array(3)) => {
    beamRaw(a, beta[a], xi, out)
    out[0] *= norm[a]
    out[1] *= norm[a]
    out[2] *= norm[a]
    return out
  }
  return { N, beta, norm, eval: evalAt }
}

/**
 * Basis tables in the rendering contract's layout (AGENTS.md): S samples at ξ_j = −½ + (j + ½)/S.
 * Returns { N, S, basis, dbasis } as Float32Arrays of N*S.
 */
export function basisTables(basis, S = 512) {
  const { N } = basis
  const phi = new Float32Array(N * S)
  const dphi = new Float32Array(N * S)
  const t = new Float64Array(3)
  for (let a = 0; a < N; a++) {
    for (let j = 0; j < S; j++) {
      basis.eval(a, -0.5 + (j + 0.5) / S, t)
      phi[a * S + j] = t[0]
      dphi[a * S + j] = t[1]
    }
  }
  return { N, S, basis: phi, dbasis: dphi }
}
