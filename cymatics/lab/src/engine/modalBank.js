// The plate in the time domain: every coupled mode is a damped two-pole resonator, driven by the
// waveform sample by sample. Exact linear plate physics: ring-up, decay, beating, overlapping notes.
//
// Each mode (impulse invariant, so its pole is exact):
//   qᵢ[n] = 2rᵢcos(ω_dᵢT)·qᵢ[n−1] − rᵢ²·qᵢ[n−2] + bᵢ·φ0ᵢ·F[n−1],   bᵢ = T rᵢ sin(ω_dᵢT) / (M ω_dᵢ)
// The shaker and the plate are coupled through the bolt. Its displacement w0 = Σ φ0ᵢqᵢ + R·F (R:
// the static give of the modes above fmax) must obey the shaker's equation
//   μ(ẅ0 + 2ζ_sω_s ẇ0 + ω_s² w0) + κF = a_s(t)
// which is linear in this step's force, so F is solved exactly every sample (a rank-1 constraint).
// μ = 1, κ = 0 is a stiff shaker (the bolt follows the signal); μ = 0, κ = 1/M is a force.
//
// Out: the plate's acceleration at a pickup (the plate ringing), and for the picture, the
// covariance of the strongest modes' accelerations, smoothed over ~25 ms (see principal.js).
//
// Pure JS with no imports, so the audio worklet bundles it as is.

export class ModalBank {
  /**
   * spec: from plate.js bankSpec(): { n, w, zeta, phi0, phiPick, M, R, mu, kappa, ws, zs }
   * opts: { sampleRate, K (modes in the covariance), tauCov (s), tauEnergy (s), decim }
   */
  constructor(spec, { sampleRate = 48000, K = 32, tauCov = 0.025, tauEnergy = 0.06, decim = 2 } = {}) {
    const n = spec.n
    const T = 1 / sampleRate
    this.n = n
    this.T = T
    this.c1 = new Float64Array(n)
    this.c2 = new Float64Array(n)
    this.bp = new Float64Array(n) // b·φ0
    this.corr = new Float64Array(n) // makes the second difference exact at the mode's frequency
    this.phi0 = Float64Array.from(spec.phi0)
    this.phiPick = Float64Array.from(spec.phiPick)
    let B = 0
    for (let i = 0; i < n; i++) {
      const w = spec.w[i]
      const z = Math.min(spec.zeta[i], 0.95)
      const r = Math.exp(-z * w * T)
      const wd = w * Math.sqrt(1 - z * z)
      this.c1[i] = 2 * r * Math.cos(wd * T)
      this.c2[i] = r * r
      const b = wd > 0 ? (T * r * Math.sin(wd * T)) / (spec.M * wd) : (T * T) / spec.M
      this.bp[i] = b * spec.phi0[i]
      B += b * spec.phi0[i] * spec.phi0[i]
      const h = 0.5 * w * T
      this.corr[i] = h > 1e-9 ? (h / Math.sin(h)) ** 2 : 1
    }
    this.G = B + spec.R
    this.mu = spec.mu
    this.kappa = spec.kappa
    this.ws = spec.ws
    this.zs = spec.zs
    // μ[(w0 − 2w1 + w2)/T² + ζ_sω_s(w0 − w2)/T + ω_s² w1] + κF = a_s, with w0 = P + G·F:
    // F = (a_s + k1·w1 + k2·w2 − A·P) / (A·G + κ)
    const mu = spec.mu
    const A = mu * (1 / (T * T) + (spec.zs * spec.ws) / T)
    this.A = A
    this.k1 = mu * (2 / (T * T) - spec.ws * spec.ws)
    this.k2 = mu * (-1 / (T * T) + (spec.zs * spec.ws) / T)
    this.den = A * this.G + spec.kappa
    // state
    this.q1 = new Float64Array(n)
    this.q2 = new Float64Array(n)
    this.pred = new Float64Array(n)
    this.acc = new Float64Array(n)
    this.w1 = 0
    this.w2 = 0
    this.F = 0
    // energies (EMA of aᵢ²) pick which modes enter the covariance
    this.decim = decim
    this.phase = 0
    this.ae = 1 - Math.exp((-decim * T) / tauEnergy)
    this.ac = 1 - Math.exp((-decim * T) / tauCov)
    this.energy = new Float64Array(n)
    this.K = Math.min(K, n)
    this.sel = Int32Array.from({ length: this.K }, (_, i) => i)
    this.C = new Float64Array(this.K * this.K)
    this.selAcc = new Float64Array(this.K)
  }

  /** Run the bank over a block. drive: Float32Array of a_s (m/s²); out (optional): pickup accel. */
  process(drive, out, from = 0, to = drive.length) {
    const { n, c1, c2, bp, corr, phi0, phiPick, q1, q2, pred, acc, energy, sel, C, selAcc } = this
    const invT2 = 1 / (this.T * this.T)
    const { A, k1, k2, den, G, decim, ae, ac } = this
    const K = this.K
    let w1 = this.w1
    let w2 = this.w2
    let F = 0
    let phase = this.phase
    for (let s = from; s < to; s++) {
      let P = 0
      for (let i = 0; i < n; i++) {
        const p = c1[i] * q1[i] - c2[i] * q2[i]
        pred[i] = p
        P += phi0[i] * p
      }
      F = (drive[s] + k1 * w1 + k2 * w2 - A * P) / den
      const w0 = P + G * F
      let pick = 0
      for (let i = 0; i < n; i++) {
        const q = pred[i] + bp[i] * F
        const a = (q - 2 * q1[i] + q2[i]) * invT2 * corr[i]
        q2[i] = q1[i]
        q1[i] = q
        acc[i] = a
        pick += phiPick[i] * a
      }
      w2 = w1
      w1 = w0
      if (out) out[s] = pick
      if (++phase >= decim) {
        phase = 0
        for (let i = 0; i < n; i++) energy[i] += ae * (acc[i] * acc[i] - energy[i])
        for (let j = 0; j < K; j++) selAcc[j] = acc[sel[j]]
        for (let j = 0; j < K; j++) {
          const aj = selAcc[j]
          const row = j * K
          for (let k = j; k < K; k++) C[row + k] += ac * (aj * selAcc[k] - C[row + k])
        }
      }
    }
    this.w1 = w1
    this.w2 = w2
    this.F = F
    this.phase = phase
  }

  /**
   * The covariance of the selected modes ({ K, idx, C } with idx into the plate's coupled modes,
   * C symmetric in (m/s²)²), then re-select the strongest modes for the next window. Entries of
   * modes that stay are kept; a mode that enters starts from its energy, uncorrelated.
   */
  snapshot() {
    const { K, sel, C, energy, n } = this
    const full = new Float64Array(K * K)
    for (let j = 0; j < K; j++) {
      for (let k = j; k < K; k++) {
        full[j * K + k] = C[j * K + k]
        full[k * K + j] = C[j * K + k]
      }
    }
    const snap = { K, idx: Int32Array.from(sel), C: full }
    // re-select
    const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => energy[j] - energy[i])
    const next = Int32Array.from(order.slice(0, K))
    const where = new Map()
    sel.forEach((m, j) => where.set(m, j))
    const C2 = new Float64Array(K * K)
    for (let j = 0; j < K; j++) {
      const oj = where.get(next[j])
      for (let k = j; k < K; k++) {
        const ok = where.get(next[k])
        let v
        if (oj !== undefined && ok !== undefined) v = full[oj * K + ok]
        else v = j === k ? energy[next[j]] : 0
        C2[j * K + k] = v
      }
    }
    this.sel = next
    this.C = C2
    return snap
  }

  /** The bolt: its displacement (m) and the force on the plate (N), for checks and the strip. */
  get bolt() {
    return { w0: this.w1, F: this.F }
  }
}
