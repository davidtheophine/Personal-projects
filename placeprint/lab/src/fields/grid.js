// Grids of numbers over the square around a place: row 0 is the south edge, column 0 the west.
// { n (width), m (height), data: Float32Array(n*m) }. Small tools: blur, fill holes, sample,
// stats, and resampling a coarse grid of points to a fine one.

export const grid = (n, m = n, fill = 0) => ({ n, m, data: new Float32Array(n * m).fill(fill) })

/** a separable Gaussian blur, sigma in cells (edges clamp) */
export function blur(g, sigma) {
  if (!(sigma > 0.05)) return g
  const r = Math.ceil(sigma * 3)
  const k = new Float32Array(r * 2 + 1)
  let s = 0
  for (let i = -r; i <= r; i++) s += k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma))
  for (let i = 0; i < k.length; i++) k[i] /= s
  const { n, m } = g
  const a = g.data
  const tmp = new Float32Array(n * m)
  for (let y = 0; y < m; y++) {
    const row = y * n
    for (let x = 0; x < n; x++) {
      let acc = 0
      for (let i = -r; i <= r; i++) {
        const xx = x + i < 0 ? 0 : x + i >= n ? n - 1 : x + i
        acc += a[row + xx] * k[i + r]
      }
      tmp[row + x] = acc
    }
  }
  const out = new Float32Array(n * m)
  for (let y = 0; y < m; y++)
    for (let x = 0; x < n; x++) {
      let acc = 0
      for (let i = -r; i <= r; i++) {
        const yy = y + i < 0 ? 0 : y + i >= m ? m - 1 : y + i
        acc += tmp[yy * n + x] * k[i + r]
      }
      out[y * n + x] = acc
    }
  return { n, m, data: out }
}

/** fill NaNs from their neighbours (repeated averaging); returns a mask of where data was */
export function fillHoles(g, maxPasses = 400) {
  const { n, m, data } = g
  const mask = new Uint8Array(n * m)
  let holes = 0
  for (let i = 0; i < n * m; i++) {
    if (Number.isFinite(data[i])) mask[i] = 1
    else holes++
  }
  if (!holes) return mask
  if (holes === n * m) {
    data.fill(0)
    return mask
  }
  const known = mask.slice()
  for (let pass = 0; pass < maxPasses && holes; pass++) {
    const add = []
    for (let y = 0; y < m; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x
        if (known[i]) continue
        let s = 0
        let c = 0
        if (x > 0 && known[i - 1]) (s += data[i - 1]), c++
        if (x < n - 1 && known[i + 1]) (s += data[i + 1]), c++
        if (y > 0 && known[i - n]) (s += data[i - n]), c++
        if (y < m - 1 && known[i + n]) (s += data[i + n]), c++
        if (c) add.push(i, s / c)
      }
    for (let k = 0; k < add.length; k += 2) {
      data[add[k]] = add[k + 1]
      known[add[k]] = 1
      holes--
    }
    if (!add.length) break
  }
  for (let i = 0; i < n * m; i++) if (!known[i]) data[i] = 0
  return mask
}

/** bilinear sample at cell coordinates (cell centres at i + 0.5) */
export function sample(g, x, y) {
  const { n, m, data } = g
  const fx = Math.max(0, Math.min(n - 1, x - 0.5))
  const fy = Math.max(0, Math.min(m - 1, y - 0.5))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(n - 1, x0 + 1)
  const y1 = Math.min(m - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0
  const a = data[y0 * n + x0]
  const b = data[y0 * n + x1]
  const c = data[y1 * n + x0]
  const d = data[y1 * n + x1]
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
}

/** min, max and percentiles (of finite values) */
export function stats(g, ps = [0.02, 0.5, 0.98]) {
  const vals = []
  const step = Math.max(1, Math.floor((g.n * g.m) / 60000))
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < g.data.length; i++) {
    const v = g.data[i]
    if (!Number.isFinite(v)) continue
    if (v < min) min = v
    if (v > max) max = v
    if (i % step === 0) vals.push(v)
  }
  vals.sort((a, b) => a - b)
  const at = (p) => (vals.length ? vals[Math.min(vals.length - 1, Math.max(0, Math.round(p * (vals.length - 1))))] : 0)
  return { min, max, p: ps.map(at) }
}

/**
 * A coarse grid of points (g × g, corner to corner of the square, rows south to north) to a fine
 * grid of n × n cells, smoothly (Catmull-Rom across both axes). NaNs are filled first.
 */
export function fromPoints(values, g, n) {
  const src = { n: g, m: g, data: Float32Array.from(values, (v) => (v == null || !Number.isFinite(v) ? NaN : v)) }
  const mask = fillHoles(src)
  const out = new Float32Array(n * n)
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
  const at = (i, j) => src.data[Math.max(0, Math.min(g - 1, j)) * g + Math.max(0, Math.min(g - 1, i))]
  for (let y = 0; y < n; y++) {
    const gy = g === 1 ? 0 : ((y + 0.5) / n) * (g - 1)
    const j = Math.floor(gy)
    const ty = gy - j
    for (let x = 0; x < n; x++) {
      const gx = g === 1 ? 0 : ((x + 0.5) / n) * (g - 1)
      const i = Math.floor(gx)
      const tx = gx - i
      const rows = [-1, 0, 1, 2].map((dj) => cr(at(i - 1, j + dj), at(i, j + dj), at(i + 1, j + dj), at(i + 2, j + dj), tx))
      out[y * n + x] = cr(rows[0], rows[1], rows[2], rows[3], ty)
    }
  }
  return { n, m: n, data: out, mask, coverage: mask.reduce((a, b) => a + b, 0) / (g * g) }
}

/** nice numbers for intervals: 1, 2, 2.5, 5 × 10^k, the one nearest above or below */
export function nice(x) {
  if (!(x > 0)) return 1
  const k = Math.floor(Math.log10(x))
  const base = x / 10 ** k
  const steps = [1, 2, 2.5, 5, 10]
  let best = steps[0]
  for (const s of steps) if (Math.abs(Math.log(s / base)) < Math.abs(Math.log(best / base))) best = s
  return best * 10 ** k
}
