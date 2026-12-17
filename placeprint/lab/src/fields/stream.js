// The stream function of a flow: a field ψ whose level lines run along the flow, closer together
// where it's faster (u = ∂ψ/∂y, v = −∂ψ/∂x). Real wind also converges and spreads, which no ψ can
// hold, so this is the best fit in the least-squares sense (the flow's turning part, plus the mean
// drift), solved by conjugate gradients on the grid's Laplacian. Drawing ψ's level lines then draws
// the wind's stream lines with the same shader as height contours.

/**
 * u, v: Float32Array(n*n) (m/s, rows south to north), cell: metres per cell, mask (optional):
 * Uint8Array, 1 where the flow is defined (others don't constrain ψ). → Float32Array ψ (m²/s)
 */
export function streamFunction(u, v, n, cell, { mask = null, iterations = 4 * n, tol = 1e-7 } = {}) {
  const N = n * n
  const on = (k) => !mask || mask[k]
  // the right-hand side: for each edge a→b with wanted difference t, b gets +t and a gets −t
  const b = new Float64Array(N)
  const deg = new Float64Array(N)
  const hEdge = new Uint8Array(N) // edge from k to k+1 used
  const vEdge = new Uint8Array(N) // edge from k to k+n used
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x
      if (x < n - 1 && on(k) && on(k + 1)) {
        const t = -cell * 0.5 * (v[k] + v[k + 1]) // ψ(x+1) − ψ(x) = −v·dx
        b[k + 1] += t
        b[k] -= t
        deg[k]++
        deg[k + 1]++
        hEdge[k] = 1
      }
      if (y < n - 1 && on(k) && on(k + n)) {
        const t = cell * 0.5 * (u[k] + u[k + n]) // ψ(y+1) − ψ(y) = u·dy
        b[k + n] += t
        b[k] -= t
        deg[k]++
        deg[k + n]++
        vEdge[k] = 1
      }
    }
  const apply = (p, out) => {
    out.fill(0)
    for (let k = 0; k < N; k++) {
      if (hEdge[k]) {
        const d = p[k] - p[k + 1]
        out[k] += d
        out[k + 1] -= d
      }
      if (vEdge[k]) {
        const d = p[k] - p[k + n]
        out[k] += d
        out[k + n] -= d
      }
    }
  }
  // preconditioned conjugate gradients (Jacobi), starting from zero
  const x = new Float64Array(N)
  const r = Float64Array.from(b)
  const z = new Float64Array(N)
  const p = new Float64Array(N)
  const Ap = new Float64Array(N)
  const inv = Float64Array.from(deg, (d) => (d > 0 ? 1 / d : 0))
  let rz = 0
  for (let k = 0; k < N; k++) {
    z[k] = r[k] * inv[k]
    p[k] = z[k]
    rz += r[k] * z[k]
  }
  const b2 = b.reduce((a, c) => a + c * c, 0) || 1
  for (let it = 0; it < iterations; it++) {
    apply(p, Ap)
    let pAp = 0
    for (let k = 0; k < N; k++) pAp += p[k] * Ap[k]
    if (!(pAp > 0)) break
    const alpha = rz / pAp
    let rr = 0
    for (let k = 0; k < N; k++) {
      x[k] += alpha * p[k]
      r[k] -= alpha * Ap[k]
      rr += r[k] * r[k]
    }
    if (rr / b2 < tol) break
    let rzNew = 0
    for (let k = 0; k < N; k++) {
      z[k] = r[k] * inv[k]
      rzNew += r[k] * z[k]
    }
    const beta = rzNew / rz
    rz = rzNew
    for (let k = 0; k < N; k++) p[k] = z[k] + beta * p[k]
  }
  // centre it (ψ is defined up to a constant)
  let mean = 0
  let c = 0
  for (let k = 0; k < N; k++)
    if (on(k)) {
      mean += x[k]
      c++
    }
  mean /= c || 1
  return Float32Array.from(x, (val, k) => (on(k) ? val - mean : 0))
}
