// What an artwork is made of, for printing it as a stamp: read once from its small image (RGBA,
// sRGB) when it's added, and kept with it (picks.json).
//   paper     its own paper or ground: the lightest of it, so a print can clean it to the stamp's
//             white (old paper yellows; a scan keeps the colour)
//   palette   its five colours (k-means in OKLab, the commonest first), for a screenprint of it in
//             its own inks and for inks that go with it
//   grid      its lightness on a 24 × 24 grid (and its texture: the spread inside each cell),
//             for type that reads wherever it sits
//   details   up to six crops worth a stamp of their own, [cx, cy, zoom]: where its colour and its
//             drawing are densest, at 1.6×, 2.2× and 3× (none overlapping much)
// Pure: no Skia, so it runs in Node (scripts/add-art.mjs, the studio's server) and in tests.

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** sRGB (0–1) → OKLab. */
export function oklab(r, g, b) {
  const R = toLinear(r)
  const G = toLinear(g)
  const B = toLinear(b)
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

/** OKLab → sRGB (0–1), clamped. */
export function fromOklab(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const B = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [R, G, B].map((c) => clamp01(toGamma(clamp01(c))))
}

export const hexOf = (rgb) => `#${rgb.map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
export const rgbOf = (hex) => [1, 3, 5].map((o) => parseInt(String(hex).slice(o, o + 2), 16) / 255)

// a repeatable random
function rng(seed) {
  let a = seed >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2

/** k colours of `pts` (OKLab triples): k-means++ seeded, so the same image always gives the same. */
export function kmeans(pts, k, iters = 14, seed = 7) {
  const r = rng(seed)
  const n = pts.length
  if (!n) return []
  const centres = [pts[Math.floor(r() * n)]]
  const dist = new Float64Array(n).fill(Infinity)
  while (centres.length < Math.min(k, n)) {
    const last = centres[centres.length - 1]
    let total = 0
    for (let i = 0; i < n; i++) {
      dist[i] = Math.min(dist[i], d2(pts[i], last))
      total += dist[i]
    }
    if (total <= 0) break
    let x = r() * total
    let pick = n - 1
    for (let i = 0; i < n; i++) if ((x -= dist[i]) <= 0) {
      pick = i
      break
    }
    centres.push(pts[pick])
  }
  let cs = centres.map((c) => [...c])
  const label = new Int32Array(n)
  for (let it = 0; it < iters; it++) {
    const sum = cs.map(() => [0, 0, 0, 0])
    for (let i = 0; i < n; i++) {
      let best = 0
      let bd = Infinity
      for (let j = 0; j < cs.length; j++) {
        const dd = d2(pts[i], cs[j])
        if (dd < bd) {
          bd = dd
          best = j
        }
      }
      label[i] = best
      const s = sum[best]
      s[0] += pts[i][0]
      s[1] += pts[i][1]
      s[2] += pts[i][2]
      s[3]++
    }
    cs = cs.map((c, j) => (sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c))
  }
  const count = new Array(cs.length).fill(0)
  for (let i = 0; i < n; i++) count[label[i]]++
  return cs.map((c, j) => ({ lab: c, weight: count[j] / n })).sort((a, b) => b.weight - a.weight)
}

// the window a stamp of aspect `sa` (w/h) shows of an image of aspect `ia` at zoom z, as fractions
export function windowOf(ia, sa, z) {
  // cover-fit: the window fills the stamp, the image's shorter side (relative to the stamp) whole
  const w = Math.min(1, sa / ia) / z
  const h = Math.min(1, ia / sa) / z
  return { w, h }
}

/** The crop's centre, kept so the window stays inside the image. */
export function clampCrop(cx, cy, ia, sa, z) {
  const { w, h } = windowOf(ia, sa, Math.max(1, z))
  return [Math.min(1 - w / 2, Math.max(w / 2, cx)), Math.min(1 - h / 2, Math.max(h / 2, cy))]
}

/**
 * Read an artwork's small image. `rgba` is w × h × 4 bytes (unpremultiplied sRGB).
 * Returns { paper, paperChroma, palette: [{ hex, weight }], grid: { cols, rows, lum }, details }.
 */
export function analyseArt(rgba, w, h, o = {}) {
  const N = w * h
  const step = Math.max(1, Math.floor(Math.sqrt(N / (o.samples || 7000))))
  const pts = []
  const Ls = []
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      if (rgba[i + 3] < 128) continue
      const lab = oklab(rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255)
      pts.push(lab)
      Ls.push(lab[0])
    }
  }
  // its paper: the lightest few percent, averaged
  const order = Ls.map((L, i) => [L, i]).sort((a, b) => b[0] - a[0])
  const top = order.slice(0, Math.max(1, Math.round(order.length * 0.03)))
  const pm = [0, 0, 0]
  for (const [, i] of top) for (let c = 0; c < 3; c++) pm[c] += pts[i][c] / top.length
  const paper = hexOf(fromOklab(...pm))
  const paperChroma = Math.hypot(pm[1], pm[2])

  // its colours: more clusters than needed, then the five that differ most (each weighed by how
  // much of it there is), so a small red among a lot of paper still gets an ink of its own
  const clusters = kmeans(pts, Math.max(o.k || 5, 12))
  const chosen = [clusters[0]]
  while (chosen.length < Math.min(o.k || 5, clusters.length)) {
    let best = null
    let bs = -1
    for (const c of clusters) {
      if (chosen.includes(c)) continue
      // how far it is from those chosen, its hue counting for more than its lightness (a print's
      // inks differ in colour more than in depth)
      const near = Math.min(...chosen.map((q) => Math.sqrt((c.lab[0] - q.lab[0]) ** 2 + 6.25 * ((c.lab[1] - q.lab[1]) ** 2 + (c.lab[2] - q.lab[2]) ** 2))))
      // and a vivid colour counts for more: a few red blossoms are what a print of them is about
      const s = near * Math.sqrt(c.weight + 0.002) * (1 + 10 * Math.hypot(c.lab[1], c.lab[2]))
      if (s > bs) {
        bs = s
        best = c
      }
    }
    if (!best) break
    chosen.push(best)
  }
  // every pixel counted to the nearest of the five, for their weights
  const tally = chosen.map(() => 0)
  for (const q of pts) {
    let bi = 0
    let bd = Infinity
    chosen.forEach((c, j) => {
      const dd = d2(q, c.lab)
      if (dd < bd) {
        bd = dd
        bi = j
      }
    })
    tally[bi]++
  }
  const palette = chosen.map((c, j) => ({ hex: hexOf(fromOklab(...c.lab)), weight: Math.round((tally[j] / pts.length) * 1000) / 1000 })).sort((a, b) => b.weight - a.weight)

  // lightness and interest on grids over the whole image
  const G = 24
  const lum = new Array(G * G).fill(0)
  const lum2 = new Array(G * G).fill(0)
  const lumN = new Array(G * G).fill(0)
  const I = 32 // interest grid
  const sumL = new Float64Array(I * I)
  const sumL2 = new Float64Array(I * I)
  const sumC = new Float64Array(I * I)
  const cnt = new Float64Array(I * I)
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      const [L, a, b] = oklab(rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255)
      const g = Math.min(G - 1, Math.floor((y / h) * G)) * G + Math.min(G - 1, Math.floor((x / w) * G))
      lum[g] += L
      lum2[g] += L * L
      lumN[g]++
      const k = Math.min(I - 1, Math.floor((y / h) * I)) * I + Math.min(I - 1, Math.floor((x / w) * I))
      sumL[k] += L
      sumL2[k] += L * L
      sumC[k] += Math.hypot(a, b)
      cnt[k]++
    }
  }
  // its lightness, and how much it varies inside each cell (fine texture: a woodcut's lines, a
  // quilt's stitches, which a cell's mean alone would call calm)
  const grid = {
    cols: G,
    rows: G,
    lum: lum.map((v, i) => Math.round((lumN[i] ? v / lumN[i] : 0.5) * 100) / 100),
    tex: lum.map((v, i) => {
      if (!lumN[i]) return 0
      const m = v / lumN[i]
      return Math.round(Math.sqrt(Math.max(0, lum2[i] / lumN[i] - m * m)) * 100) / 100
    }),
  }
  // interest: colour (chroma) and drawing (local spread of lightness), each cell
  const interest = new Float64Array(I * I)
  for (let k = 0; k < I * I; k++) {
    if (!cnt[k]) continue
    const m = sumL[k] / cnt[k]
    const sd = Math.sqrt(Math.max(0, sumL2[k] / cnt[k] - m * m))
    interest[k] = sumC[k] / cnt[k] + 1.3 * sd
  }
  // a summed-area table over it, for any window's mean in four reads
  const sat = new Float64Array((I + 1) * (I + 1))
  for (let y = 0; y < I; y++) for (let x = 0; x < I; x++) sat[(y + 1) * (I + 1) + x + 1] = interest[y * I + x] + sat[y * (I + 1) + x + 1] + sat[(y + 1) * (I + 1) + x] - sat[y * (I + 1) + x]
  const meanIn = (x0, y0, x1, y1) => {
    const X0 = Math.max(0, Math.min(I, Math.round(x0 * I)))
    const Y0 = Math.max(0, Math.min(I, Math.round(y0 * I)))
    const X1 = Math.max(X0 + 1, Math.min(I, Math.round(x1 * I)))
    const Y1 = Math.max(Y0 + 1, Math.min(I, Math.round(y1 * I)))
    const s = sat[Y1 * (I + 1) + X1] - sat[Y0 * (I + 1) + X1] - sat[Y1 * (I + 1) + X0] + sat[Y0 * (I + 1) + X0]
    return s / ((X1 - X0) * (Y1 - Y0))
  }
  const ia = w / h
  const sa = o.stampAspect || 50 / 62
  const cands = []
  for (const z of [1.6, 2.2, 3]) {
    const win = windowOf(ia, sa, z)
    for (let cy = win.h / 2; cy <= 1 - win.h / 2 + 1e-9; cy += 0.04) {
      for (let cx = win.w / 2; cx <= 1 - win.w / 2 + 1e-9; cx += 0.04) {
        // a little toward the middle: the edges of a scan are often its mount
        const edge = Math.min(cx, 1 - cx, cy, 1 - cy)
        const score = meanIn(cx - win.w / 2, cy - win.h / 2, cx + win.w / 2, cy + win.h / 2) * (0.85 + 0.15 * Math.min(1, edge * 4))
        cands.push({ cx, cy, z, w: win.w, h: win.h, score })
      }
    }
  }
  // each zoom's scores against its own best (a big window always averages in calmer parts)
  for (const z of [1.6, 2.2, 3]) {
    const mine = cands.filter((c) => c.z === z)
    const top = Math.max(1e-9, ...mine.map((c) => c.score))
    for (const c of mine) c.score /= top
  }
  cands.sort((a, b) => b.score - a.score)
  const overlap = (p, q) => {
    const ix = Math.max(0, Math.min(p.cx + p.w / 2, q.cx + q.w / 2) - Math.max(p.cx - p.w / 2, q.cx - q.w / 2))
    const iy = Math.max(0, Math.min(p.cy + p.h / 2, q.cy + q.h / 2) - Math.max(p.cy - p.h / 2, q.cy - q.h / 2))
    const inter = ix * iy
    return inter / (p.w * p.h + q.w * q.h - inter)
  }
  // two from each zoom, none overlapping another much: a wide one, a closer one, a close one
  const picked = []
  for (const z of [1.6, 2.2, 3]) {
    let n = 0
    for (const c of cands) {
      if (n >= 2) break
      if (c.z !== z) continue
      if (picked.every((q) => overlap(c, q) < 0.3)) {
        picked.push(c)
        n++
      }
    }
  }
  picked.sort((a, b) => b.score - a.score)
  const details = picked.map((c) => [Math.round(c.cx * 1000) / 1000, Math.round(c.cy * 1000) / 1000, c.z])
  // the picture itself, inside any margin of bare paper or mount round it: the rows and columns
  // where enough of it differs from its paper
  // (the margin's colour is the median of a thin ring round the edge; a ring that isn't one colour
  // means the picture runs to the edges, and there's nothing to trim)
  const ring = []
  const band = Math.max(1, Math.round(Math.min(w, h) * 0.025))
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x >= band && x < w - band && y >= band && y < h - band) continue
      const i = (y * w + x) * 4
      ring.push(oklab(rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255))
    }
  }
  const median = (k) => ring.map((q) => q[k]).sort((a, b) => a - b)[Math.floor(ring.length / 2)]
  const margin = [median(0), median(1), median(2)]
  const spread = ring.reduce((t, q) => t + Math.sqrt(d2(q, margin)), 0) / Math.max(1, ring.length)
  const rowHit = new Float64Array(h)
  const colHit = new Float64Array(w)
  const tol = 0.07
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4
      const q = oklab(rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255)
      if (Math.sqrt(d2(q, margin)) > tol) {
        rowHit[y]++
        colHit[x]++
      }
    }
  }
  const firstLast = (arr, n, len) => {
    let a0 = 0
    while (a0 < n - 1 && arr[a0] / len < 0.04) a0++
    let a1 = n - 1
    while (a1 > a0 && arr[a1] / len < 0.04) a1--
    return [a0 / n, (a1 + 1) / n]
  }
  let [cx0, cx1] = firstLast(colHit, w, h)
  let [cy0, cy1] = firstLast(rowHit, h, w)
  const pad = 0.015
  cx0 = Math.max(0, cx0 - pad)
  cy0 = Math.max(0, cy0 - pad)
  cx1 = Math.min(1, cx1 + pad)
  cy1 = Math.min(1, cy1 + pad)
  const whole = spread > 0.06 || (cx1 - cx0 > 0.94 && cy1 - cy0 > 0.94)
  const content = whole || cx1 - cx0 < 0.2 || cy1 - cy0 < 0.2 ? [0, 0, 1, 1] : [cx0, cy0, cx1, cy1].map((v) => Math.round(v * 1000) / 1000)
  const contentAspect = Math.round((((content[2] - content[0]) * w) / ((content[3] - content[1]) * h)) * 1000) / 1000
  return { paper, paperChroma: Math.round(paperChroma * 1000) / 1000, palette, grid, details, content, contentAspect }
}

/** The crop that shows the whole picture (inside its margins) in a stamp of aspect `sa`. */
export function wholeCrop(a, sa) {
  const ia = a.aspect || 1
  const [x0, y0, x1, y1] = a.content || [0, 0, 1, 1]
  const one = windowOf(ia, sa, 1)
  const zoom = Math.max(1, Math.min(one.w / Math.max(0.05, x1 - x0), one.h / Math.max(0.05, y1 - y0)))
  const [cx, cy] = clampCrop((x0 + x1) / 2, (y0 + y1) / 2, ia, sa, zoom)
  return { zoom: Math.round(zoom * 1000) / 1000, cx: Math.round(cx * 1000) / 1000, cy: Math.round(cy * 1000) / 1000 }
}

/** The stamp format nearest an image's shape. */
export function formatFor(aspect, formats = { portrait: [50, 62], tall: [44, 64], square: [54, 54], landscape: [66, 48] }) {
  let best = 'portrait'
  let bd = Infinity
  for (const [k, [fw, fh]] of Object.entries(formats)) {
    const dd = Math.abs(Math.log(aspect) - Math.log(fw / fh))
    if (dd < bd) {
      bd = dd
      best = k
    }
  }
  return best
}
