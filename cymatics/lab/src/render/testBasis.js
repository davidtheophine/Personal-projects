// A self-contained test source for the renderer, so it doesn't depend on the physics: the textbook
// membrane model in the physics contract's own format (AGENTS.md).
//
//   cosineBasis(N = 16, S = 512)        { kind: 'textbook', N, S, basis, dbasis }, with
//                                       φ_n(ξ) = √2 cos(nπ(ξ + ½)) (φ_0 = 1) and dφ_n/dξ,
//                                       sampled at ξ_j = −½ + (j + ½)/S
//   modeW(n, m, sign, N)                W for cos(nπx′)cos(mπy′) + sign·cos(mπx′)cos(nπy′),
//                                       x′ = ξ + ½ (unscaled, Float32Array(N·N), W[a·N + b])
//   textbook(n, m, sign, basis, { gamma = 3 })
//                                       one shape { K: 1, N, shapes }, scaled so the peak
//                                       Γ = √(2 max V) is gamma
//   morph(A, B, t, basis, { gamma = 3, quadrature = false })
//                                       between two W's: t ∈ [0, 1]; one blended shape
//                                       cos(πt/2)·A + sin(πt/2)·B, or with quadrature two shapes
//                                       (A cos, B sin) ringing a quarter cycle apart; rescaled to gamma
//   shapesOf(Ws, basis, { gamma = 3 }) several W's as one frame of K = Ws.length shapes, scaled
//                                       together so the peak Γ is gamma
//   evalShapes(frame, basis, x, y)      CPU reference: { V, Vx, Vy, A, u: [u_k] } at ξ = (x, y),
//                                       using the exact cosines (for checking the GPU field)
//   MODES                               a few textbook figures for the spike
export const MODES = [
  { name: 'n2m4plus', n: 2, m: 4, sign: +1 },
  { name: 'n3m5minus', n: 3, m: 5, sign: -1 },
  { name: 'n2m6plus', n: 2, m: 6, sign: +1 },
  { name: 'n4m6plus', n: 4, m: 6, sign: +1 },
  { name: 'n1m4minus', n: 1, m: 4, sign: -1 },
]

export function cosineBasis(N = 16, S = 512) {
  const basis = new Float32Array(N * S)
  const dbasis = new Float32Array(N * S)
  for (let b = 0; b < N; b++) {
    for (let j = 0; j < S; j++) {
      const xi = -0.5 + (j + 0.5) / S
      const t = b * Math.PI * (xi + 0.5)
      basis[b * S + j] = b === 0 ? 1 : Math.SQRT2 * Math.cos(t)
      dbasis[b * S + j] = b === 0 ? 0 : -Math.SQRT2 * b * Math.PI * Math.sin(t)
    }
  }
  return { kind: 'textbook', N, S, basis, dbasis }
}

// cos(nπx′) = φ_n(ξ)/√2 for n ≥ 1, and 1 = φ_0
const c = (k) => (k === 0 ? 1 : Math.SQRT1_2)

export function modeW(n, m, sign, N) {
  if (n >= N || m >= N) throw new Error(`modeW: n, m must be below N = ${N}`)
  const W = new Float32Array(N * N)
  W[n * N + m] += c(n) * c(m)
  W[m * N + n] += sign * c(m) * c(n)
  return W
}

// max of V = Σ u_k² over a grid of the basis samples (every `stride`-th), separably
function peakV(Ws, basis, stride = 4) {
  const { N, S, basis: B } = basis
  const M = Math.ceil(S / stride)
  const V = new Float64Array(M * M)
  const T = new Float64Array(N * M)
  for (const W of Ws) {
    T.fill(0)
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        const w = W[a * N + b]
        if (!w) continue
        for (let i = 0; i < M; i++) T[b * M + i] += w * B[a * S + i * stride]
      }
    }
    for (let i = 0; i < M; i++) {
      for (let j = 0; j < M; j++) {
        let u = 0
        for (let b = 0; b < N; b++) u += T[b * M + i] * B[b * S + j * stride]
        V[i * M + j] += u * u
      }
    }
  }
  let mx = 0
  for (const v of V) mx = Math.max(mx, v)
  return mx
}

function scaled(Ws, basis, gamma) {
  const { N } = basis
  const mv = peakV(Ws, basis)
  const k = mv > 0 ? Math.sqrt((gamma * gamma) / 2 / mv) : 0
  const shapes = new Float32Array(Ws.length * N * N)
  Ws.forEach((W, s) => {
    for (let i = 0; i < N * N; i++) shapes[s * N * N + i] = W[i] * k
  })
  return { K: Ws.length, N, shapes }
}

export function shapesOf(Ws, basis, { gamma = 3 } = {}) {
  return scaled(Ws, basis, gamma)
}

export function textbook(n, m, sign, basis, { gamma = 3 } = {}) {
  return scaled([modeW(n, m, sign, basis.N)], basis, gamma)
}

export function morph(A, B, t, basis, { gamma = 3, quadrature = false } = {}) {
  const th = (Math.min(1, Math.max(0, t)) * Math.PI) / 2
  const ca = Math.cos(th)
  const sb = Math.sin(th)
  const N = basis.N
  if (quadrature) {
    const a = new Float32Array(N * N)
    const b = new Float32Array(N * N)
    for (let i = 0; i < N * N; i++) {
      a[i] = A[i] * ca
      b[i] = B[i] * sb
    }
    return scaled([a, b], basis, gamma)
  }
  const W = new Float32Array(N * N)
  for (let i = 0; i < N * N; i++) W[i] = A[i] * ca + B[i] * sb
  return scaled([W], basis, gamma)
}

export function evalShapes(frame, basis, x, y) {
  const { K, N, shapes } = frame
  const phi = (n, s) => (n === 0 ? 1 : Math.SQRT2 * Math.cos(n * Math.PI * (s + 0.5)))
  const dphi = (n, s) => (n === 0 ? 0 : -Math.SQRT2 * n * Math.PI * Math.sin(n * Math.PI * (s + 0.5)))
  let V = 0
  let Vx = 0
  let Vy = 0
  let A = 0
  const u = []
  for (let k = 0; k < K; k++) {
    let uk = 0
    let ux = 0
    let uy = 0
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        const w = shapes[k * N * N + a * N + b]
        if (!w) continue
        uk += w * phi(a, x) * phi(b, y)
        ux += w * dphi(a, x) * phi(b, y)
        uy += w * phi(a, x) * dphi(b, y)
      }
    }
    u.push(uk)
    V += uk * uk
    Vx += 2 * uk * ux
    Vy += 2 * uk * uy
    A += ux * ux + uy * uy
  }
  return { V, Vx, Vy, A, u }
}
