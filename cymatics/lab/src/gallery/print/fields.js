// What every Gallery print reads off a photograph's mask, and the tools they share. Plain JS (no DOM),
// so the prints run in the Gallery's workers and in Node alike.
//
//   const F = fieldsOf(mask)       mask: { width, height, data } RGBA (R the grains' coverage, G the plate,
//                                  B powder; patterns/photo.js)
//   F.W, F.H, F.n, F.px            size, and px: device px per px of a 2048 print (sizes scale with it)
//   F.cover, F.plate, F.powder     Float32Array 0–1
//   F.foot()                       the salt's footprint: coverage after a 1 px blur, over ½ (Uint8Array)
//   F.inside()                     px from each pixel of the footprint to its edge (0 outside)
//   F.outside()                    px from each pixel outside the footprint to the salt (0 inside)
//   F.pile()                       the pile's height, px: a granular pile stands at its angle of repose
//                                  (32°), so a line's salt is a ridge whose height is its distance in from
//                                  its edge × tan 32°, smoothed; a loose grain is a bump its own size
//   (each computed once, on first use)
//
//   makeImage(W, H)                an ImageData where there is one, else the same shape
//   twice(F, print)                the print drawn from F at twice its size and shrunk to it (fine
//                                  lines on a small print, without moiré)
//   blur(a, W, H, r, passes = 2), smooth(a, b, x), vnoise(x, y, seed), hash(ix, iy, seed), edt(on, W, H)
//   sample(a, W, H, x, y)          bilinear, clamped at the edges

export const REPOSE = Math.tan((32 * Math.PI) / 180)

export function fieldsOf(mask) {
  const { width: W, height: H, data: src } = mask
  const n = W * H
  const cover = new Float32Array(n)
  const plate = new Float32Array(n)
  const powder = new Float32Array(n)
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    cover[i] = src[j] / 255
    plate[i] = src[j + 1] / 255
    powder[i] = src[j + 2] / 255
  }
  const px = Math.max(W, H) / 2048
  const memo = {}
  const once = (k, f) => memo[k] ?? (memo[k] = f())
  const F = {
    W,
    H,
    n,
    px,
    cover,
    plate,
    powder,
    foot: () =>
      once('foot', () => {
        const c = blur(cover, W, H, Math.max(1, Math.round(px)))
        const on = new Uint8Array(n)
        for (let i = 0; i < n; i++) on[i] = c[i] + 0.4 * powder[i] > 0.5 ? 1 : 0
        return on
      }),
    inside: () =>
      once('inside', () => {
        const foot = F.foot()
        const off = new Uint8Array(n)
        for (let i = 0; i < n; i++) off[i] = foot[i] ? 0 : 1
        return edt(off, W, H)
      }),
    outside: () => once('outside', () => edt(F.foot(), W, H)),
    pile: () =>
      once('pile', () => {
        const d = F.inside()
        const h = new Float32Array(n)
        for (let i = 0; i < n; i++) h[i] = d[i] * REPOSE + 0.6 * px * cover[i]
        return blur(h, W, H, Math.max(1, Math.round(1.2 * px)))
      }),
  }
  return F
}

export function makeImage(W, H) {
  if (typeof ImageData !== 'undefined') return new ImageData(W, H)
  return { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) }
}

export function twice(F, print) {
  const { W, H } = F
  const W2 = 2 * W
  const H2 = 2 * H
  const mask = makeImage(W2, H2)
  const m = mask.data
  for (let y = 0, j = 0; y < H2; y++) {
    const sy = (y + 0.5) / 2 - 0.5
    for (let x = 0; x < W2; x++, j += 4) {
      const sx = (x + 0.5) / 2 - 0.5
      m[j] = Math.round(255 * sample(F.cover, W, H, sx, sy))
      m[j + 1] = Math.round(255 * sample(F.plate, W, H, sx, sy))
      m[j + 2] = Math.round(255 * sample(F.powder, W, H, sx, sy))
      m[j + 3] = 255
    }
  }
  const big = print(fieldsOf(mask))
  const out = makeImage(W, H)
  const a = big.data
  const o = out.data
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (2 * y * W2 + 2 * x) * 4
      const k = (y * W + x) * 4
      for (let c = 0; c < 3; c++) o[k + c] = (a[i + c] + a[i + 4 + c] + a[i + W2 * 4 + c] + a[i + W2 * 4 + 4 + c] + 2) >> 2
      o[k + 3] = 255
    }
  }
  return out
}

// a box blur of radius r, twice (nearly a Gaussian), along rows then columns. Four passes make its
// curvature smooth too (a lens made from a twice-blurred shape has a crease where the blur ends)
export function blur(a, W, H, r, passes = 2) {
  if (r <= 0) return a
  let x = a
  for (let pass = 0; pass < passes; pass++) x = boxCols(boxRows(x, W, H, r), W, H, r)
  return x
}
function boxRows(a, W, H, r) {
  const out = new Float32Array(a.length)
  const k = 1 / (2 * r + 1)
  for (let y = 0; y < H; y++) {
    const row = y * W
    let s = 0
    for (let i = -r; i <= r; i++) s += a[row + Math.min(W - 1, Math.max(0, i))]
    for (let x = 0; x < W; x++) {
      out[row + x] = s * k
      s += a[row + Math.min(W - 1, x + r + 1)] - a[row + Math.max(0, x - r)]
    }
  }
  return out
}
function boxCols(a, W, H, r) {
  const out = new Float32Array(a.length)
  const k = 1 / (2 * r + 1)
  for (let x = 0; x < W; x++) {
    let s = 0
    for (let i = -r; i <= r; i++) s += a[Math.min(H - 1, Math.max(0, i)) * W + x]
    for (let y = 0; y < H; y++) {
      out[y * W + x] = s * k
      s += a[Math.min(H - 1, y + r + 1) * W + x] - a[Math.max(0, y - r) * W + x]
    }
  }
  return out
}

export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// value noise, 0–1, seeded (an integer hash on the lattice, smooth between)
export function hash(ix, iy, seed) {
  let h = (Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iy, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function vnoise(x, y, seed) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy, seed)
  const b = hash(ix + 1, iy, seed)
  const c = hash(ix, iy + 1, seed)
  const d = hash(ix + 1, iy + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function sample(a, W, H, x, y) {
  const fx = Math.min(W - 1.001, Math.max(0, x))
  const fy = Math.min(H - 1.001, Math.max(0, y))
  const ix = fx | 0
  const iy = fy | 0
  const tx = fx - ix
  const ty = fy - iy
  const i = iy * W + ix
  const top = a[i] + (a[i + 1] - a[i]) * tx
  const bot = a[i + W] + (a[i + W + 1] - a[i + W]) * tx
  return top + (bot - top) * ty
}

// The exact Euclidean distance from every pixel to the nearest pixel where `on` is set, in px
// (Felzenszwalb & Huttenlocher: the lower envelope of parabolas, columns then rows).
const FAR = 1e20
export function edt(on, W, H) {
  const n = W * H
  const g = new Float64Array(n)
  for (let i = 0; i < n; i++) g[i] = on[i] ? 0 : FAR
  const L = Math.max(W, H)
  const f = new Float64Array(L)
  const d = new Float64Array(L)
  const v = new Int32Array(L)
  const z = new Float64Array(L + 1)
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = g[y * W + x]
    dt1(f, H, d, v, z)
    for (let y = 0; y < H; y++) g[y * W + x] = d[y]
  }
  const out = new Float32Array(n)
  for (let y = 0; y < H; y++) {
    const row = y * W
    for (let x = 0; x < W; x++) f[x] = g[row + x]
    dt1(f, W, d, v, z)
    for (let x = 0; x < W; x++) out[row + x] = d[x] >= FAR * 0.5 ? L : Math.sqrt(d[x])
  }
  return out
}
function dt1(f, n, d, v, z) {
  let k = 0
  v[0] = 0
  z[0] = -FAR
  z[1] = FAR
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = FAR
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const dq = q - v[k]
    d[q] = dq * dq + f[v[k]]
  }
}
