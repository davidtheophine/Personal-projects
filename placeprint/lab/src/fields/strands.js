// The strands' field, for the Strands print: made here once per scene and setting, read by its
// shader as two textures (N × N, four channels each). The first:
//   r  where the strands run: the wind's stream function, bent sideways by the hills, in strands
//      across the poster (× their count = a strand's index)
//   g  the height under them, 0..1 of the place's range, combed along the strands
//   b  the sheet's relief, 0..1: the height, combed the same way (its gloss is the shine)
//   a  how combed it is here, 0..1 (calm air is barely combed)
// and the second (data2), what else the colours can say:
//   r  the warmth, 0..1 of the colour range, combed
//   g  the warm or cold air the wind brings, −1..1 (a share of the square's strongest), combed
//   b  the ground's height, m, smoothed a little but not combed
//   a  the broad ground, m (smoothed to its big shapes: the relief's light, the height lines)
// Combing along the strands is what streaks the colours the way a brushed ribbon is streaked: the
// gradient drawn out along the flow, and the light catching it in long bands that run with it.
import { blur } from './grid.js'

const N_MAX = 256 // cells across: the fields are smooth, and the shader reads them with a cubic B-spline
const grounds = new WeakMap() // terrain → { N, mid, broad }
const made = new WeakMap() // fields → Map(key → field)
let serial = 0

// --- the ground at the field's size: generalised (for the colour and relief) and broad (for the bend) ---
function groundsOf(terrain) {
  const hit = grounds.get(terrain)
  if (hit) return hit
  const N = Math.min(N_MAX, terrain.n)
  const small = { n: N, m: N, data: resample(terrain, N) }
  const mid = blur(small, Math.max(1, N * 0.008))
  const broad = blur(mid, Math.sqrt((N * 0.03) ** 2 - (N * 0.008) ** 2))
  const out = { N, mid: mid.data, broad: broad.data }
  grounds.set(terrain, out)
  return out
}
function resample({ n, m, data }, N) {
  const out = new Float32Array(N * N)
  if (n === N && m === N) return out.set(data), out
  const fx = n / N
  const fy = m / N
  if (Number.isInteger(fx) && Number.isInteger(fy)) {
    // whole cells: the mean of each block (no aliasing)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let s = 0
        for (let y = 0; y < fy; y++) for (let x = 0; x < fx; x++) s += data[(j * fy + y) * n + i * fx + x]
        out[j * N + i] = s / (fx * fy)
      }
    return out
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) out[j * N + i] = lin(data, n, m, (i + 0.5) / N, (j + 0.5) / N)
  return out
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// --- sampling: uv in 0..1, texel centres at (i + 0.5) / n, clamped at the edges ---
function lin(data, n, m, u, v) {
  const x = u * n - 0.5
  const y = v * m - 0.5
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = x - x0
  const ty = y - y0
  const xa = x0 < 0 ? 0 : x0 > n - 1 ? n - 1 : x0
  const xb = x0 + 1 < 0 ? 0 : x0 + 1 > n - 1 ? n - 1 : x0 + 1
  const ya = y0 < 0 ? 0 : y0 > m - 1 ? m - 1 : y0
  const yb = y0 + 1 < 0 ? 0 : y0 + 1 > m - 1 ? m - 1 : y0 + 1
  const a = data[ya * n + xa]
  const b = data[ya * n + xb]
  const c = data[yb * n + xa]
  const d = data[yb * n + xb]
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty
}
// a cubic B-spline over one channel of a packed (four a cell) field: smooth, as the GPU reads them
export function bs(packed, n, ch, u, v) {
  const x = u * n - 0.5
  const y = v * n - 0.5
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const tx = x - ix
  const ty = y - iy
  const t2 = tx * tx
  const t3 = t2 * tx
  const x0 = (1 - 3 * tx + 3 * t2 - t3) / 6
  const x1 = (3 * t3 - 6 * t2 + 4) / 6
  const x2 = (-3 * t3 + 3 * t2 + 3 * tx + 1) / 6
  const x3 = t3 / 6
  const s2 = ty * ty
  const s3 = s2 * ty
  const wy = [(1 - 3 * ty + 3 * s2 - s3) / 6, (3 * s3 - 6 * s2 + 4) / 6, (-3 * s3 + 3 * s2 + 3 * ty + 1) / 6, s3 / 6]
  const c0 = Math.max(0, Math.min(n - 1, ix - 1))
  const c1 = Math.max(0, Math.min(n - 1, ix))
  const c2 = Math.max(0, Math.min(n - 1, ix + 1))
  const c3 = Math.max(0, Math.min(n - 1, ix + 2))
  let acc = 0
  for (let b = 0; b < 4; b++) {
    const row = Math.max(0, Math.min(n - 1, iy + b - 1)) * n
    acc += (packed[(row + c0) * 4 + ch] * x0 + packed[(row + c1) * 4 + ch] * x1 + packed[(row + c2) * 4 + ch] * x2 + packed[(row + c3) * 4 + ch] * x3) * wy[b]
  }
  return acc
}

// the advection the colours count as strong: under this (°C an hour) the air's barely warming or
// cooling anywhere, and the colours stay near the height's
const ADV_FLOOR = 0.35

/**
 * opt: { bend 0..1, smear 0..1, lo, hi (the height range), tRange, psiSpan (the wind's stream
 *        function across the poster) }
 * → { key, n, data, data2, bend, adv: { scale, max } } (bend: how far the hills push the strands,
 *   as a share of the square; adv: the advection's strength, °C an hour)
 */
export function strandField(terrain, fields, opt) {
  const { N, mid, broad } = groundsOf(terrain)
  const key = [N, opt.bend.toFixed(3), opt.smear.toFixed(3), opt.lo, opt.hi, opt.tRange.map((t) => t.toFixed(2)), opt.psiSpan].join('|')
  let mine = made.get(fields)
  if (!mine) made.set(fields, (mine = new Map()))
  const hit = mine.get(key)
  if (hit) return hit

  const { lo, hi } = opt
  const span = Math.max(1, hi - lo)
  const F = fields.n
  const cells = N * N
  const norm = (h) => Math.max(0, Math.min(1, (h - lo) / span))

  // how far the hills push the strands sideways, held under the point where they'd fold over
  let steepest = 1e-6
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      const k = j * N + i
      const gx = (norm(broad[k + 1]) - norm(broad[k - 1])) * N * 0.5
      const gy = (norm(broad[k + N]) - norm(broad[k - N])) * N * 0.5
      steepest = Math.max(steepest, Math.hypot(gx, gy))
    }

  // where they run: the wind's stream lines, moved across the wind by the height under them; if that
  // would fold them anywhere (where the wind turns as well), less
  const run = new Float32Array(cells)
  const mean = [Math.cos(fields.windDir), Math.sin(fields.windDir)]
  const psi = new Float32Array(cells)
  const nX = new Float32Array(cells)
  const nY = new Float32Array(cells)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      const u = (i + 0.5) / N
      const v = (j + 0.5) / N
      const wu = bs(fields.wind, F, 0, u, v)
      const wv = bs(fields.wind, F, 1, u, v)
      const wl = Math.hypot(wu, wv)
      // across the wind, and less where it's calm (in a swirl's eye "across" has no one way)
      const calmish = smooth(0.08, 0.3, wl / Math.max(0.1, fields.speed.mid))
      nX[k] = (wl > 1e-6 ? -wv / wl : -mean[1]) * calmish
      nY[k] = (wl > 1e-6 ? wu / wl : mean[0]) * calmish
      psi[k] = bs(fields.wind, F, 2, u, v) / opt.psiSpan
    }
  let bend = Math.min(opt.bend * 0.1, 0.7 / steepest)
  {
    // the stream function's slope, for the fold check (skipping the near-calm, where it's noise)
    const gp = new Float32Array(cells * 2)
    const mags = []
    for (let j = 1; j < N - 1; j += 1)
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i
        gp[k * 2] = psi[k + 1] - psi[k - 1]
        gp[k * 2 + 1] = psi[k + N] - psi[k - N]
        if ((i + j) % 7 === 0) mags.push(Math.hypot(gp[k * 2], gp[k * 2 + 1]))
      }
    mags.sort((x, y) => x - y)
    const calm = (mags[Math.floor(mags.length / 2)] || 0) * 0.15
    for (let tries = 0; ; tries++) {
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const k = j * N + i
          const d = bend * norm(broad[k])
          run[k] = bend > 0 ? bs(fields.wind, F, 2, (i + 0.5) / N - nX[k] * d, (j + 0.5) / N - nY[k] * d) / opt.psiSpan : psi[k]
        }
      if (bend <= 0 || tries >= 4) break
      // folded where the bent lines run the other way to the wind's, or nearly stop
      let worst = Infinity
      for (let j = 1; j < N - 1; j++)
        for (let i = 1; i < N - 1; i++) {
          const k = j * N + i
          const ax = gp[k * 2]
          const ay = gp[k * 2 + 1]
          const g2 = ax * ax + ay * ay
          if (Math.sqrt(g2) < calm) continue
          const r = ((run[k + 1] - run[k - 1]) * ax + (run[k + N] - run[k - N]) * ay) / g2
          if (r < worst) worst = r
        }
      if (worst > 0.3) break
      bend *= 0.6
    }
  }

  // which way they run, cell by cell (the stream lines are level lines of the run), and how hard
  const dx = new Float32Array(cells)
  const dy = new Float32Array(cells)
  const gm = new Float32Array(cells)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      const gx = run[j * N + Math.min(N - 1, i + 1)] - run[j * N + Math.max(0, i - 1)]
      const gy = run[Math.min(N - 1, j + 1) * N + i] - run[Math.max(0, j - 1) * N + i]
      const gl = Math.hypot(gx, gy)
      gm[k] = gl
      dx[k] = gl > 1e-9 ? gy / gl : mean[0]
      dy[k] = gl > 1e-9 ? -gx / gl : mean[1]
    }
  const sorted = Float32Array.from(gm.filter((_, k) => k % 11 === 0)).sort()
  const typical = Math.max(1e-9, sorted[Math.floor(sorted.length / 2)] || 0)

  // the warm or cold air the wind brings: the advection of the temperature brought to sea level
  // (2 m up, plus 6.5 °C a kilometre of the ground under it, so air flowing up or down a slope isn't
  // counted as warming or cooling), −u·∇θ in °C an hour, on the weather's grid
  const cellM = fields.cell
  const theta = new Float32Array(F * F)
  for (let j = 0; j < F; j++)
    for (let i = 0; i < F; i++) theta[j * F + i] = fields.sky[(j * F + i) * 4] + 0.0065 * Math.max(0, lin(broad, N, N, (i + 0.5) / F, (j + 0.5) / F))
  const advF = new Float32Array(F * F)
  for (let j = 0; j < F; j++)
    for (let i = 0; i < F; i++) {
      const k = j * F + i
      const ip = Math.min(F - 1, i + 1)
      const im = Math.max(0, i - 1)
      const jp = Math.min(F - 1, j + 1)
      const jm = Math.max(0, j - 1)
      const tx = (theta[j * F + ip] - theta[j * F + im]) / ((ip - im) * cellM)
      const ty = (theta[jp * F + i] - theta[jm * F + i]) / ((jp - jm) * cellM)
      advF[k] = -(fields.wind[k * 4] * tx + fields.wind[k * 4 + 1] * ty) * 3600
    }
  // smoothed to the weather's own scale (the models are tens of km across), so it tints in broad
  // washes rather than patches
  advF.set(blur({ n: F, m: F, data: advF }, F * 0.05).data)
  // strong is the square's 95th centile over the poster (the middle two thirds), at least ADV_FLOOR
  const seen = []
  for (let j = 0; j < F; j += 2) for (let i = Math.floor(F / 6); i < Math.ceil((5 * F) / 6); i += 2) seen.push(Math.abs(advF[j * F + i]))
  seen.sort((x, y) => x - y)
  const advMax = seen.length ? seen[seen.length - 1] : 0
  const advScale = Math.max(ADV_FLOOR, seen.length ? seen[Math.floor(seen.length * 0.95)] : 0)

  // what's combed: the height, the relief, the warmth and the air the wind brings
  const value = new Float32Array(cells)
  const relief = new Float32Array(cells)
  const warmth = new Float32Array(cells)
  const brings = new Float32Array(cells)
  const [t0, t1] = opt.tRange
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      const u = (i + 0.5) / N
      const v = (j + 0.5) / N
      // where it's calm (and so barely combed) the ground is the broad one, so it stays a soft gradient
      // and glosses softly, instead of blotching
      const still = 1 - smooth(0.1, 0.45, gm[k] / typical)
      const h = norm(mid[k]) + (norm(broad[k]) - norm(mid[k])) * still
      value[k] = h ** 0.85
      relief[k] = h
      warmth[k] = Math.max(0, Math.min(1, (bs(fields.sky, F, 0, u, v) - t0) / Math.max(0.1, t1 - t0)))
      brings[k] = Math.max(-1, Math.min(1, lin(advF, F, F, u, v) / advScale))
    }

  // combed along the strands (a line integral convolution), on a grid half the size: the result is
  // smooth along them and keeps the ground's detail across. Steps under a cell, so it never aliases
  // into a check; and less where the air is calm (in a swirl's eye "along" has no one way).
  const M = N >> 1
  const combV = new Float32Array(M * M)
  const combR = new Float32Array(M * M)
  const combW = new Float32Array(M * M)
  const combB = new Float32Array(M * M)
  const reach = opt.smear * 0.3
  const step = 1.6 / N
  const K = Math.ceil(reach / step)
  for (let J = 0; J < M; J++)
    for (let I = 0; I < M; I++) {
      const u0 = (I + 0.5) / M
      const v0 = (J + 0.5) / M
      let accV = lin(value, N, N, u0, v0)
      let accR = lin(relief, N, N, u0, v0)
      let accW = lin(warmth, N, N, u0, v0)
      let accB = lin(brings, N, N, u0, v0)
      let ws = 1
      const kmax = Math.round(K * smooth(0.1, 0.45, lin(gm, N, N, u0, v0) / typical))
      for (let sign = 1; sign >= -1 && kmax > 0; sign -= 2) {
        let pu = u0
        let pv = v0
        let du = lin(dx, N, N, u0, v0) * sign
        let dv = lin(dy, N, N, u0, v0) * sign
        let dl = Math.hypot(du, dv) || 1
        du /= dl
        dv /= dl
        for (let st = 1; st <= kmax; st++) {
          pu += du * step
          pv += dv * step
          if (pu < 0 || pu > 1 || pv < 0 || pv > 1) break
          const w = 1 - st / (kmax + 1)
          accV += lin(value, N, N, pu, pv) * w
          accR += lin(relief, N, N, pu, pv) * w
          accW += lin(warmth, N, N, pu, pv) * w
          accB += lin(brings, N, N, pu, pv) * w
          ws += w
          let nu = lin(dx, N, N, pu, pv)
          let nv = lin(dy, N, N, pu, pv)
          if (nu * du + nv * dv < 0) {
            nu = -nu
            nv = -nv
          }
          dl = Math.hypot(nu, nv)
          if (dl > 1e-6) {
            du = nu / dl
            dv = nv / dl
          }
        }
      }
      combV[J * M + I] = accV / ws
      combR[J * M + I] = accR / ws
      combW[J * M + I] = accW / ws
      combB[J * M + I] = accB / ws
    }

  const out = new Float32Array(cells * 4)
  const out2 = new Float32Array(cells * 4)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      const u = (i + 0.5) / N
      const v = (j + 0.5) / N
      out[k * 4] = run[k]
      out[k * 4 + 1] = lin(combV, M, M, u, v)
      out[k * 4 + 2] = lin(combR, M, M, u, v)
      out[k * 4 + 3] = smooth(0.1, 0.45, gm[k] / typical)
      out2[k * 4] = lin(combW, M, M, u, v)
      out2[k * 4 + 1] = lin(combB, M, M, u, v)
      out2[k * 4 + 2] = mid[k]
      out2[k * 4 + 3] = broad[k]
    }

  const res = { key: ++serial, n: N, data: out, data2: out2, bend, adv: { scale: advScale, max: advMax } }
  mine.set(key, res)
  if (mine.size > 12) mine.delete(mine.keys().next().value)
  return res
}
