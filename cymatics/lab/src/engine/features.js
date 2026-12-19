// Listening: what the rig hears in the sound. Pure JS, shared by the audio worklet, the offline
// renderer and the checks.
//
//   fft            in-place radix-2 complex FFT
//   spectrum       windowed magnitude spectrum of a frame
//   spectralPeaks  sinusoidal peaks with sub-bin (parabolic, log-magnitude) frequency and amplitude
//   mpm            McLeod's pitch method: the fundamental and how clearly periodic the frame is
//   Onsets         spectral-flux onset detector with an adaptive threshold (fires on hits, not on
//                  held tones)

/** In-place radix-2 FFT of (re, im), length a power of two. inverse: true for the inverse (unscaled). */
export function fft(re, im, inverse = false) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let t = re[i]
      re[i] = re[j]
      re[j] = t
      t = im[i]
      im[i] = im[j]
      im[j] = t
    }
  }
  const sign = inverse ? 1 : -1
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    const half = len >> 1
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < half; k++) {
        const a = i + k
        const b = a + half
        const xr = re[b] * cr - im[b] * ci
        const xi = re[b] * ci + im[b] * cr
        re[b] = re[a] - xr
        im[b] = im[a] - xi
        re[a] += xr
        im[a] += xi
        const t = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = t
      }
    }
  }
}

const windows = new Map()
/** A Hann window of length n, normalised so a full-scale sine reads amplitude 1 at its peak. */
export function hann(n) {
  let w = windows.get(n)
  if (!w) {
    w = new Float64Array(n)
    let s = 0
    for (let i = 0; i < n; i++) {
      w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
      s += w[i]
    }
    for (let i = 0; i < n; i++) w[i] *= 2 / s
    windows.set(n, w)
  }
  return w
}

/** Magnitude spectrum (amplitude units) of x[from .. from+n), Hann-windowed. */
export function spectrum(x, from, n, out = new Float64Array(n / 2 + 1)) {
  const w = hann(n)
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  for (let i = 0; i < n; i++) re[i] = (x[from + i] || 0) * w[i]
  fft(re, im)
  for (let k = 0; k <= n / 2; k++) out[k] = Math.hypot(re[k], im[k])
  return out
}

/**
 * Sinusoidal peaks in a magnitude spectrum: local maxima above floorDb (re full scale) and within
 * rangeDb of the loudest, refined by a parabola through the log magnitudes of the three bins.
 * Returns up to max peaks [{ f, a }] (Hz, peak amplitude), loudest first.
 */
export function spectralPeaks(mag, binHz, { floorDb = -70, rangeDb = 50, max = 24, fmin = 40, fmax = 8000 } = {}) {
  const out = []
  let top = 0
  for (let k = 1; k < mag.length - 1; k++) top = Math.max(top, mag[k])
  const floor = Math.max(10 ** (floorDb / 20), top * 10 ** (-rangeDb / 20))
  for (let k = 2; k < mag.length - 2; k++) {
    const m = mag[k]
    if (m < floor || m < mag[k - 1] || m <= mag[k + 1]) continue
    const f0 = k * binHz
    if (f0 < fmin || f0 > fmax) continue
    const a = Math.log(mag[k - 1] + 1e-30)
    const b = Math.log(m + 1e-30)
    const c = Math.log(mag[k + 1] + 1e-30)
    const d = a - 2 * b + c
    const p = d < 0 ? (0.5 * (a - c)) / d : 0
    out.push({ f: (k + p) * binHz, a: Math.exp(b - 0.25 * (a - c) * p) })
  }
  out.sort((p, q) => q.a - p.a)
  return out.slice(0, max)
}

/**
 * McLeod's pitch method on x[from .. from+n): the normalised square difference function via an
 * FFT autocorrelation, its first key maximum within k of the highest, refined by a parabola.
 * Returns { f, clarity } (clarity 0..1; f = 0 if nothing periodic in [fmin, fmax]).
 */
export function mpm(x, from, n, fs, { fmin = 60, fmax = 1500, k = 0.9 } = {}) {
  const size = 1 << Math.ceil(Math.log2(2 * n))
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  for (let i = 0; i < n; i++) re[i] = x[from + i] || 0
  fft(re, im)
  for (let i = 0; i < size; i++) {
    re[i] = re[i] * re[i] + im[i] * im[i]
    im[i] = 0
  }
  fft(re, im, true)
  const r = (t) => re[t] / size // autocorrelation r(τ)
  const tauMax = Math.min(n - 1, Math.floor(fs / fmin))
  const tauMin = Math.max(2, Math.floor(fs / fmax))
  const nsdf = new Float64Array(tauMax + 2)
  let m = 2 * r(0)
  for (let t = 0; t <= tauMax + 1 && t < n; t++) {
    if (t > 0) {
      const a = x[from + t - 1] || 0
      const b = x[from + n - t] || 0
      m -= a * a + b * b
    }
    nsdf[t] = m > 1e-12 ? (2 * r(t)) / m : 0
  }
  // key maxima: the highest point of each positive lobe after the first negative zero crossing
  const keys = []
  let t = 1
  while (t < tauMax && nsdf[t] > 0) t++ // leave the lobe at τ = 0
  let best = -1
  let bestT = 0
  for (; t <= tauMax; t++) {
    if (nsdf[t] > 0 && nsdf[t - 1] <= 0) {
      best = -1
    }
    if (nsdf[t] > 0 && nsdf[t] > best) {
      best = nsdf[t]
      bestT = t
    }
    if (best > 0 && (nsdf[t + 1] <= 0 || t === tauMax)) {
      if (bestT >= tauMin) keys.push(bestT)
      best = -1
    }
  }
  if (!keys.length) return { f: 0, clarity: 0 }
  let hi = 0
  for (const kt of keys) hi = Math.max(hi, nsdf[kt])
  const pick = keys.find((kt) => nsdf[kt] >= k * hi)
  const a = nsdf[pick - 1]
  const b = nsdf[pick]
  const c = nsdf[pick + 1]
  const d = a - 2 * b + c
  const p = d < 0 ? (0.5 * (a - c)) / d : 0
  return { f: fs / (pick + p), clarity: Math.min(1, b - 0.25 * (a - c) * p) }
}

/**
 * Spectral-flux onsets. Feed it one magnitude spectrum per hop; it returns the onset strength
 * (> 0 at an onset, else 0). Flux is the summed rise in log-compressed magnitude; an onset is a local
 * peak of flux above an adaptive threshold (median of the last ~0.5 s, times a factor, plus a floor),
 * at least minGap seconds after the last.
 */
export class Onsets {
  constructor(hopSeconds, { factor = 1.6, floor = 0.02, minGap = 0.06, memory = 0.5 } = {}) {
    this.hop = hopSeconds
    this.factor = factor
    this.floor = floor
    this.minGap = minGap
    this.hist = []
    this.size = Math.max(5, Math.round(memory / hopSeconds))
    this.prev = null
    this.prevFlux = 0
    this.prevPrevFlux = 0
    this.since = Infinity
  }

  push(mag) {
    const n = mag.length
    const cur = new Float64Array(n)
    for (let i = 0; i < n; i++) cur[i] = Math.log1p(100 * mag[i])
    let flux = 0
    if (this.prev) for (let i = 0; i < n; i++) flux += Math.max(0, cur[i] - this.prev[i])
    flux /= n
    this.prev = cur
    // decide on the previous frame once we know it was a peak
    const sorted = [...this.hist].sort((a, b) => a - b)
    const median = sorted.length ? sorted[sorted.length >> 1] : 0
    const thr = median * this.factor + this.floor
    const f1 = this.prevFlux
    let strength = 0
    this.since += this.hop
    if (f1 > thr && f1 >= this.prevPrevFlux && f1 > flux && this.since >= this.minGap) {
      strength = f1 - thr
      this.since = 0
    }
    this.hist.push(flux)
    if (this.hist.length > this.size) this.hist.shift()
    this.prevPrevFlux = f1
    this.prevFlux = flux
    return strength
  }
}
