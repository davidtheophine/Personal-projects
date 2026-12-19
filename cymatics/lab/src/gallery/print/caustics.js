// Caustics: the salt's piles cast in clear glass, lying a little above a black floor in sunlight from
// straight overhead. Every ridge of glass is a lens: the light through its slopes is bent toward its
// crest and gathers on the floor in bright cords, a thick line's spine and a knot's branches brightest,
// the haze's grains knit into a net like light on a pool's floor, a loose grain a small star. Where the
// glass is flat the floor is evenly, dimly lit, and beside each cord it's darker, where its light came from.
//
// Drawn by forward photon splatting: one ray of sunlight at each px's middle where the glass is flat,
// a finer grid of them where it bends, in five wavelengths (the foil hues: pink, lilac, blue, cyan,
// mint), each bent a little differently (the glass's dispersion, a little stronger than real glass's),
// adding to white where they meet. Toned 1 − e^−v, the floor dim and what the glass gathers bright, so
// the brightest folds roll off rather than clip.
import { blur, makeImage } from './fields.js'

const DEPTH = 46 // px from the glass to the floor, on a 2048 print (how far the light has to gather)
const INDEX = [1.47, 1.5, 1.53, 1.56, 1.59] // the glass's index for each hue below
const HUES = [
  [1, 0.42, 0.72], // pink
  [0.72, 0.52, 1], // lilac
  [0.38, 0.55, 1], // blue
  [0.32, 0.92, 1], // cyan
  [0.55, 1, 0.78], // mint
]

const toSrgb = (v) => {
  const x = Math.max(0, Math.min(1, v))
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
}

// the glass: a cast of the salt, smooth, as layers of lenses. Each is the salt (its coverage, or its
// piles' height) blurred to a scale (σ, px on a 2048 print), so every line is a ridge of glass, convex
// down its middle, that gathers the light toward its crest. Its height is set by how hard it bends:
// `focus` 1 brings a typical crest (a high centile of its curvature, where the layer is `where`) to a
// point on the floor, more takes it past, so the light crosses and the line's edges part into doubled
// threads
const LAYERS = [
  // the piles: a ridge as tall as the salt is deep, rounded, so a thick line's spine and a knot's
  // branches focus into bright cords, and the haze's grains into a net, like light on a pool's floor
  { of: 'pile', sigma: 3, focus: 1.5, where: 'lines' },
  { of: 'cover', sigma: 1, focus: 0.2, where: 'bare' }, // the loose grains, each a little lens of its own
]
function glassOf(F, o, k) {
  const { W, H, n, px, cover, powder } = F
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) c[i] = Math.min(1, cover[i] + 0.4 * powder[i])
  const g = new Float32Array(n)
  for (const L of o.layers) {
    if (!(L.focus > 0)) continue
    // four box passes of radius r spread as far as a Gaussian of σ: (4·r(r + 1)/3)^½, and keep its
    // curvature smooth, so the lens has no crease where the blur ends
    const sigma = L.sigma * px
    const r = Math.max(1, Math.round((Math.sqrt(1 + 3 * sigma * sigma) - 1) / 2))
    const b = blur(L.of === 'pile' ? F.pile() : c, W, H, r, 4)
    const bend = []
    for (let y = 1; y < H - 1; y += 2) {
      for (let x = 1; x < W - 1; x += 2) {
        const i = y * W + x
        if (L.where === 'lines' ? c[i] < 0.5 : L.where === 'bare' ? c[i] > 0.5 : false) continue
        const l = 4 * b[i] - b[i - 1] - b[i + 1] - b[i - W] - b[i + W]
        if (l > 0) bend.push(l)
      }
    }
    bend.sort((p, q) => p - q)
    const q = bend.length ? bend[Math.floor(bend.length * 0.9)] : 1
    const a = L.focus / (k * q)
    for (let i = 0; i < n; i++) g[i] += a * b[i]
  }
  return g
}

export function caustics(F, opts = {}) {
  // floor: the floor's light under flat glass; gain: what's gathered over `from` × that; spread: how far
  // apart the hues bend, beyond the glass's own dispersion
  const o = { depth: DEPTH, floor: 0.006, gain: 0.3, from: 1.15, layers: LAYERS, spread: 0.12, ...opts }
  const { W, H, n, px } = F
  const h = glassOf(F, o, o.depth * px * (1 - 1 / 1.53))
  // the glass's slope at every px (its height in px)
  const gx = new Float32Array(n)
  const gy = new Float32Array(n)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const xl = x > 0 ? i - 1 : i
      const xr = x < W - 1 ? i + 1 : i
      const yu = y > 0 ? i - W : i
      const yd = y < H - 1 ? i + W : i
      gx[i] = (h[xr] - h[xl]) / (xr - xl || 1)
      gy[i] = (h[yd] - h[yu]) / ((yd - yu) / W || 1)
    }
  }
  // each hue's share of each channel, so the five add to white
  const sum = [0, 0, 0]
  for (const c of HUES) for (let k = 0; k < 3; k++) sum[k] += c[k]
  const R = new Float32Array(n)
  const G = new Float32Array(n)
  const B = new Float32Array(n)
  // where the glass is flat one ray at each px's middle lands where it started, so the floor is exactly
  // even; where it bends, a finer grid of rays, so the threads stay smooth
  const kMid = o.depth * px * (1 - 1 / 1.53)
  const mid = (HUES.length - 1) / 2
  // a ray through a slope s is bent toward the crest by about s × (1 − 1/n) over the depth; each hue a
  // little more than the last (the glass's dispersion, made stronger than real glass's)
  const K = HUES.map((_, w) => ((kMid * (1 - 1 / INDEX[w])) / (1 - 1 / 1.53)) * (1 + (o.spread * (w - mid)) / mid))
  const CR = HUES.map((c) => c[0] / sum[0])
  const CG = HUES.map((c) => c[1] / sum[1])
  const CB = HUES.map((c) => c[2] / sum[2])
  const NW = HUES.length
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const r = x < W - 1 ? i + 1 : i
      const d = y < H - 1 ? i + W : i
      const s = kMid * Math.max(Math.abs(gx[r] - gx[i]), Math.abs(gy[d] - gy[i]), Math.abs(gx[d] - gx[i]), Math.abs(gy[r] - gy[i]))
      const m = s < 0.03 ? 1 : s < 0.3 ? 2 : 3
      const wt = 1 / (m * m)
      for (let a = 0; a < m; a++) {
        const sy = y + (a + 0.5) / m
        for (let b = 0; b < m; b++) {
          const sx = x + (b + 0.5) / m
          // the glass's slope here, bilinear
          const ix = Math.min(W - 2, sx - 0.5 > 0 ? (sx - 0.5) | 0 : 0)
          const iy = Math.min(H - 2, sy - 0.5 > 0 ? (sy - 0.5) | 0 : 0)
          const tx = Math.min(1, Math.max(0, sx - 0.5 - ix))
          const ty = Math.min(1, Math.max(0, sy - 0.5 - iy))
          const q = iy * W + ix
          const ax = gx[q] + (gx[q + 1] - gx[q]) * tx
          const bx = gx[q + W] + (gx[q + W + 1] - gx[q + W]) * tx
          const ay = gy[q] + (gy[q + 1] - gy[q]) * tx
          const by = gy[q + W] + (gy[q + W + 1] - gy[q + W]) * tx
          const sgx = ax + (bx - ax) * ty
          const sgy = ay + (by - ay) * ty
          for (let w = 0; w < NW; w++) {
            // where this hue lands on the floor, splatted over the four px round it
            const X = sx + K[w] * sgx - 0.5
            const Y = sy + K[w] * sgy - 0.5
            if (X < 0 || Y < 0 || X >= W - 1 || Y >= H - 1) continue
            const jx = X | 0
            const jy = Y | 0
            const fx = X - jx
            const fy = Y - jy
            const j = jy * W + jx
            const w00 = (1 - fx) * (1 - fy) * wt
            const w10 = fx * (1 - fy) * wt
            const w01 = (1 - fx) * fy * wt
            const w11 = fx * fy * wt
            const cr = CR[w]
            const cg = CG[w]
            const cb = CB[w]
            R[j] += cr * w00
            R[j + 1] += cr * w10
            R[j + W] += cr * w01
            R[j + W + 1] += cr * w11
            G[j] += cg * w00
            G[j + 1] += cg * w10
            G[j + W] += cg * w01
            G[j + W + 1] += cg * w11
            B[j] += cb * w00
            B[j + 1] += cb * w10
            B[j + W] += cb * w01
            B[j + W + 1] += cb * w11
          }
        }
      }
    }
  }
  const img = makeImage(W, H)
  const out = img.data
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    // the floor's own light dim, what the glass gathers on top of it bright
    out[j] = toSrgb(1 - Math.exp(-(R[i] * o.floor + Math.max(0, R[i] - o.from) * o.gain)))
    out[j + 1] = toSrgb(1 - Math.exp(-(G[i] * o.floor + Math.max(0, G[i] - o.from) * o.gain)))
    out[j + 2] = toSrgb(1 - Math.exp(-(B[i] * o.floor + Math.max(0, B[i] - o.from) * o.gain)))
    out[j + 3] = 255
  }
  return img
}
