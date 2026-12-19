// The frequency twin: the same plate and drive as the modal bank, solved in the frequency domain.
//
// It gives the steady response to held tones (for thumbnails, the chain strip and the checks), the
// response curve, and the resonance list: the peaks of the *driven* response, which is what the
// shaker's mass shifts.
//
// Continuous form, for a drive of unloaded acceleration a_s (m/s² peak) at angular frequency ω:
//   H00 = Σ φ0ᵢ² Hᵢ(ω) + R,   Hᵢ = 1 / (M(ωᵢ² − ω² + iωωᵢ/Qᵢ))     the plate's receptance at the bolt
//   F   = a_s / (κ + μ(ω_s² − ω² + 2iζ_sω_sω) H00)                  the force the shaker exerts
//   qᵢ  = φ0ᵢ Hᵢ F,   aᵢ = −ω² qᵢ                                    each mode's acceleration
// Mean φ² = 1, so the plate's mean-square acceleration is Σ|aᵢ|²/2.
//
// By default the twin solves the modal bank's own discrete-time equations instead (the same
// formulas with z = e^{iωT}), so it is the bank's exact steady state. That matters at the shaker's
// resonances, which sit where H00 nearly cancels: a 0.05% shift there is a whole bandwidth at Q 800,
// and Snap must land on the peaks the bank really has. `fs: Infinity` gives the continuous plate.

const DEFAULT_FS = 48000

/** Per-mode discrete resonator coefficients, as in modalBank.js (cached on the plate per rate). */
function discrete(plate, fs) {
  plate._disc ??= new Map()
  let d = plate._disc.get(fs)
  if (d) return d
  const T = 1 / fs
  const n = plate.modes.length
  d = { T, c1: new Float64Array(n), c2: new Float64Array(n), b: new Float64Array(n), b0: new Float64Array(n), corr: new Float64Array(n) }
  plate.modes.forEach((m, i) => {
    const z = Math.min(1 / (2 * m.Q), 0.95)
    const r = Math.exp(-z * m.w * T)
    const wd = m.w * Math.sqrt(1 - z * z)
    d.c1[i] = 2 * r * Math.cos(wd * T)
    d.c2[i] = r * r
    d.b[i] = wd > 0 ? (T * r * Math.sin(wd * T)) / (plate.M * wd) : (T * T) / plate.M
    d.b0[i] = (T * Math.sin(m.w * T)) / (plate.M * m.w) // undamped, for the resonance search
    const h = 0.5 * m.w * T
    d.corr[i] = h > 1e-9 ? (h / Math.sin(h)) ** 2 : 1
  })
  plate._disc.set(fs, d)
  return d
}

/**
 * Complex modal accelerations (m/s² peak) for a drive of unit unloaded acceleration at ω (rad/s).
 * Writes into re/im (Float64Array(modes.length)); returns { re, im, F: [re, im] }.
 */
export function modalResponse(plate, w, { fs = DEFAULT_FS, re, im } = {}) {
  const { modes, M, residual, driver } = plate
  const n = modes.length
  re ??= new Float64Array(n)
  im ??= new Float64Array(n)
  const Hr = new Float64Array(n)
  const Hi = new Float64Array(n)
  let accScale // a = −accScale·q (magnitude; the bank's one-sample delay is dropped)
  let zr // driver factor μ(ω_s² − ω² + 2iζ_sω_sω), or its discrete form
  let zi
  let Rr = residual
  let Ri = 0
  if (fs === Infinity) {
    const w2 = w * w
    for (let i = 0; i < n; i++) {
      const m = modes[i]
      const dr = m.w * m.w - w2
      const di = (w * m.w) / m.Q
      const den = M * (dr * dr + di * di)
      Hr[i] = dr / den
      Hi[i] = -di / den
    }
    accScale = () => w2
    zr = driver.mu * (driver.ws * driver.ws - w2)
    zi = driver.mu * 2 * driver.zs * driver.ws * w
  } else {
    const d = discrete(plate, fs)
    const T = d.T
    const c = Math.cos(w * T)
    const s = Math.sin(w * T)
    const c2w = Math.cos(2 * w * T)
    const s2w = Math.sin(2 * w * T)
    for (let i = 0; i < n; i++) {
      // H = b e^{−iωT} / (1 − c1 e^{−iωT} + c2 e^{−2iωT})
      const nr = d.b[i] * c
      const ni = -d.b[i] * s
      const dr = 1 - d.c1[i] * c + d.c2[i] * c2w
      const di = d.c1[i] * s - d.c2[i] * s2w
      const den = dr * dr + di * di
      Hr[i] = (nr * dr + ni * di) / den
      Hi[i] = (ni * dr - nr * di) / den
    }
    const wt2 = (2 * Math.sin(0.5 * w * T)) / T
    const corr = d.corr
    accScale = (i) => wt2 * wt2 * corr[i]
    zr = driver.mu * (driver.ws * driver.ws - wt2 * wt2)
    zi = (driver.mu * 2 * driver.zs * driver.ws * s) / T
    // the bank adds R·F one sample late: R e^{−iωT}
    Rr = residual * c
    Ri = -residual * s
  }
  let hr = Rr
  let hi = Ri
  for (let i = 0; i < n; i++) {
    const p2 = modes[i].phi0 * modes[i].phi0
    hr += p2 * Hr[i]
    hi += p2 * Hi[i]
  }
  const Dr = driver.kappa + zr * hr - zi * hi
  const Di = zr * hi + zi * hr
  const dd = Dr * Dr + Di * Di
  const Fr = Dr / dd
  const Fi = -Di / dd
  for (let i = 0; i < n; i++) {
    const p = modes[i].phi0
    const qr = p * (Fr * Hr[i] - Fi * Hi[i])
    const qi = p * (Fr * Hi[i] + Fi * Hr[i])
    const k = accScale(i)
    re[i] = -k * qr
    im[i] = -k * qi
  }
  return { re, im, F: [Fr, Fi] }
}

/** The plate's mean-square acceleration, in g², for an unloaded drive of `level` g peak at f Hz. */
export function meanSquareG(plate, f, level = 1, opts) {
  const { re, im } = modalResponse(plate, 2 * Math.PI * f, opts)
  let s = 0
  for (let i = 0; i < re.length; i++) s += re[i] * re[i] + im[i] * im[i]
  // per unit drive in m/s²; a drive of `level` g scales it by level·g0, and g² divides by g0²
  return 0.5 * s * level * level
}

/** The undamped receptance at the bolt (real), for the resonance search. */
function receptance0(plate, w, fs) {
  let h = plate.residual
  if (fs === Infinity) {
    const w2 = w * w
    for (const m of plate.modes) h += (m.phi0 * m.phi0) / (plate.M * (m.w * m.w - w2))
    return h
  }
  const d = discrete(plate, fs)
  const c = Math.cos(w * d.T)
  h *= c
  plate.modes.forEach((m, i) => {
    h += (m.phi0 * m.phi0 * d.b0[i]) / (2 * (c - Math.cos(m.w * d.T)))
  })
  return h
}

/**
 * The driven plate's resonances up to its fmax: the roots of κ + μ(ω_s² − ω²)·H00(ω) = 0 for the
 * undamped plate (one between each pair of neighbouring poles: they interlace), each refined to
 * the damped peak. Returns [{ f, w, gain, wUndamped }], gain being the mean-square acceleration
 * (g²) per g² of drive at the peak.
 */
export function resonances(plate, { fmin = 30, fs = DEFAULT_FS } = {}) {
  const { driver } = plate
  const poles = []
  for (const m of plate.modes) {
    if (poles.length && Math.abs(m.w - poles[poles.length - 1]) < 1e-9 * m.w) continue // a degenerate pair
    poles.push(m.w)
  }
  const wmax = 2 * Math.PI * plate.fmax
  const wmin = 2 * Math.PI * fmin
  // a pure force: the plate rings at its own (free) resonances, the poles themselves
  if (driver.mu === 0) return poles.filter((w) => w >= wmin && w <= wmax).map((w) => refinePeak(plate, w, fs))
  poles.push(wmax * 1.0001)
  const T = fs === Infinity ? 0 : 1 / fs
  const wt2 = (w) => (fs === Infinity ? w * w : ((2 * Math.sin(0.5 * w * T)) / T) ** 2)
  const g = (w) => driver.kappa + driver.mu * (driver.ws * driver.ws - wt2(w)) * receptance0(plate, w, fs)
  const out = []
  for (let k = 0; k + 1 < poles.length; k++) {
    let lo = Math.max(poles[k], wmin)
    let hi = Math.min(poles[k + 1], wmax)
    if (hi <= lo) continue
    const span = hi - lo
    lo += span * 1e-9
    hi -= span * 1e-9
    let glo = g(lo)
    const ghi = g(hi)
    if (Math.sign(glo) === Math.sign(ghi)) continue
    for (let it = 0; it < 200 && hi - lo > 1e-14 * hi; it++) {
      const mid = 0.5 * (lo + hi)
      const gm = g(mid)
      if (Math.sign(gm) === Math.sign(glo)) {
        lo = mid
        glo = gm
      } else hi = mid
    }
    out.push(refinePeak(plate, 0.5 * (lo + hi), fs))
  }
  return out
}

// golden-section search for the damped peak near an undamped resonance
function refinePeak(plate, w, fs) {
  const Q = plate.Q
  const ms = (x) => meanSquareG(plate, x / (2 * Math.PI), 1, { fs })
  let a = w * (1 - 1.5 / Q)
  let b = w * (1 + 1.5 / Q)
  const phi = (Math.sqrt(5) - 1) / 2
  let c = b - phi * (b - a)
  let d = a + phi * (b - a)
  let fc = ms(c)
  let fd = ms(d)
  for (let i = 0; i < 48; i++) {
    if (fc > fd) {
      b = d
      d = c
      fd = fc
      c = b - phi * (b - a)
      fc = ms(c)
    } else {
      a = c
      c = d
      fc = fd
      d = a + phi * (b - a)
      fd = ms(d)
    }
  }
  const wp = 0.5 * (a + b)
  return { w: wp, f: wp / (2 * Math.PI), gain: ms(wp), wUndamped: w }
}

/**
 * The response curve: mean-square acceleration (g² per g² of drive) on a log grid, with the
 * resonance peaks (and their half-power shoulders) inserted so narrow peaks are drawn true.
 */
export function responseCurve(plate, { fmin = 30, fmax = plate.fmax, n = 1200, fs = DEFAULT_FS, peaks = resonances(plate, { fs }) } = {}) {
  const fsx = []
  for (let i = 0; i < n; i++) fsx.push(fmin * (fmax / fmin) ** (i / (n - 1)))
  for (const p of peaks) {
    const bw = p.f / plate.Q
    fsx.push(p.f - bw, p.f - bw / 2, p.f, p.f + bw / 2, p.f + bw)
  }
  fsx.sort((a, b) => a - b)
  return fsx.filter((f) => f >= fmin && f <= fmax).map((f) => [f, meanSquareG(plate, f, 1, { fs })])
}

/**
 * The steady covariance of the modal accelerations under held partials (each { f, a }: Hz, and the
 * unloaded drive acceleration in m/s² peak), in the modal bank's snapshot format:
 * { K, idx: Int32Array(K) into plate.modes, C: Float64Array(K*K) in (m/s²)² }.
 * Partials at different frequencies don't correlate over time, so their covariances add.
 */
export function steadyCovariance(plate, partials, { K = 32, fs = DEFAULT_FS } = {}) {
  const n = plate.modes.length
  const R = partials.map((p) => {
    const r = modalResponse(plate, 2 * Math.PI * p.f, { fs })
    for (let i = 0; i < n; i++) {
      r.re[i] *= p.a
      r.im[i] *= p.a
    }
    return r
  })
  const diag = new Float64Array(n)
  for (const r of R) for (let i = 0; i < n; i++) diag[i] += 0.5 * (r.re[i] * r.re[i] + r.im[i] * r.im[i])
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => diag[j] - diag[i])
  const k = Math.min(K, n)
  const idx = Int32Array.from(order.slice(0, k))
  const C = new Float64Array(k * k)
  for (const r of R) {
    for (let a = 0; a < k; a++) {
      const i = idx[a]
      for (let b = a; b < k; b++) {
        const j = idx[b]
        const v = 0.5 * (r.re[i] * r.re[j] + r.im[i] * r.im[j])
        C[a * k + b] += v
        if (b !== a) C[b * k + a] += v
      }
    }
  }
  return { K: k, idx, C }
}
