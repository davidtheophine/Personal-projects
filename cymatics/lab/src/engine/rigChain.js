// The rig's signal chain after the native input nodes: gate → pitch → split → the plates.
// Pure JS, so the audio worklet and the offline renderer run exactly the same thing.
//
//   gate    a noise gate (silence stays silence)
//   pitch   bench (straight through) | snap | fold | foldSnap | notes (Plate notes: on several
//           plates, each rings its own resonance, neighbours on the ladder, and the split is unused)
//   split   none | band (a crossover, one band per plate) | note (one note per plate)
//   plates  a modal bank each, with its drive level (g at the bolt for a full-scale signal)
//   level   fixed, or Auto: the amp follows an accelerometer on the plate so it shakes at a target
//           (rms g, over the whole plate). Real, buildable gear: a level control keyed to the
//           plate. It rises slowly (2 s, slower than a resonance rings up) and falls faster
//           (0.5 s), looks 0.4 s ahead along the plate's ring-up or ring-down (a resonance takes
//           about that long to answer a change, so a plain loop cuts too far and crawls back), holds
//           while the plate's own signal is below the gate, and stays within −50…+30 dB.
//
// configure(rig) takes the Pattern Rig's settings; setPlates(plates) the plates. Changing the rig
// keeps the plates ringing; changing a plate restarts its bank.
import { ModalBank } from './modalBank.js'
import { Crossover, NoteRig, PartialRig } from './pitchRig.js'

const G0 = 9.80665
const AUTO_RISE = 2.0 // s: the auto level's slow climb (slower than a resonance rings up)
const AUTO_FALL = 0.5 // s: its cut (about a high-Q mode's ring time: fast, without pumping)
const AUTO_SLAM = 0.2 // s: the cut when the plate is 8× too loud
const AUTO_DOWN = -80 // dB: a pure tone on a Q 800 resonance needs −50; Plate notes on three plates, a force at a resonance's peak, nearer −60
const AUTO_UP = 30 // dB
const AUTO_LEAD = 0.4 // s: how far ahead the amp reads the plate's level (about a resonance's ring time)
const AUTO_SLOPE = 0.03 // s: smoothing of the plate level's slope
const RING_FS = 16 // g at the pickup that plays at full scale (the pickup's sensitivity)

export const RIG_DEFAULTS = {
  gateDb: -70,
  pitch: { mode: 'bench', window: 150, outside: 'keep', fold: { lo: 300, hi: 1200 }, range: { lo: 110, hi: 880 } },
  split: { mode: 'none', freqs: [300, 1800] },
}

export class RigChain {
  constructor({ sampleRate = 48000, block = 128 } = {}) {
    this.fs = sampleRate
    this.block = block
    this.plates = []
    this.rig = JSON.parse(JSON.stringify(RIG_DEFAULTS)) // (no structuredClone in an AudioWorklet)
    this.snapList = new Float64Array(0)
    this.ladder = []
    this.gateEnv = 0
    this.gateGain = 0
    this.sig = new Float32Array(block)
    this.drive = new Float32Array(block)
    this.pick = new Float32Array(block)
    this.hears = new Float32Array(block)
    this.ring = new Float32Array(block)
    this.outs = []
    this.driveSq = []
    this.inSq = 0
    this.samples = 0
    this.build()
  }

  /** plates: [{ spec: bankSpec(plate), level, K, auto }]: auto = target rms g over the plate, or 0 (fixed) */
  setPlates(plates) {
    this.plates = plates.map((p) => ({
      spec: p.spec,
      level: p.level ?? 1,
      K: p.K ?? 32,
      auto: p.auto || 0,
      gainDb: 0,
      gamma: 0,
      slope: 0,
      bank: new ModalBank(p.spec, { sampleRate: this.fs, K: p.K ?? 32 }),
    }))
    this.driveSq = this.plates.map(() => 0)
    this.build()
  }

  /** Re-tune the plates' levels without restarting them: [g] or [{ level, auto }]. */
  setLevels(levels) {
    levels.forEach((l, i) => {
      const p = this.plates[i]
      if (!p) return
      if (typeof l === 'number') p.level = l
      else {
        if (l.level !== undefined) p.level = l.level
        if (l.auto !== undefined) {
          if (!l.auto) p.gainDb = 0
          p.auto = l.auto
        }
      }
    })
  }

  /** rig: { gateDb, pitch, split } (see RIG_DEFAULTS); snapList: resonance Hz; ladder: resonance Hz for Plate notes */
  configure({ rig, snapList, ladder } = {}) {
    if (rig) this.rig = { ...this.rig, ...rig, pitch: { ...this.rig.pitch, ...(rig.pitch || {}) }, split: { ...this.rig.split, ...(rig.split || {}) } }
    if (snapList) this.snapList = Float64Array.from(snapList)
    if (ladder) this.ladder = Array.from(ladder)
    this.build()
  }

  reset() {
    for (const p of this.plates) {
      p.bank = new ModalBank(p.spec, { sampleRate: this.fs, K: p.K })
      p.gainDb = 0
      p.gamma = 0
      p.slope = 0
    }
    this.build()
  }

  // (re)make the pitch and split processors for the current settings
  build() {
    const { pitch, split } = this.rig
    const nPlates = Math.max(1, this.plates.length)
    const needPartials = pitch.mode === 'snap' || pitch.mode === 'fold' || pitch.mode === 'foldSnap' || (split.mode === 'note' && pitch.mode !== 'notes')
    // loudest by band: the tracker sends each plate its band's loudest partial itself (no crossover)
    const loudBands = needPartials && !!pitch.loudest && split.mode === 'band' && nPlates > 1
    const groups = split.mode === 'note' || loudBands ? nPlates : 1
    // Plate notes rings every plate (each its own rung of the ladder), whatever the split
    const key = JSON.stringify([pitch.mode, groups, needPartials, pitch.mode === 'notes' ? nPlates : 0])
    if (key !== this.builtKey) {
      this.partials = needPartials ? new PartialRig({ sampleRate: this.fs, groups }) : null
      this.notes = pitch.mode === 'notes' ? new NoteRig({ sampleRate: this.fs, lo: pitch.range.lo, hi: pitch.range.hi, plates: nPlates }) : null
      this.builtKey = key
    }
    if (this.partials) {
      const snap = pitch.mode === 'snap' || pitch.mode === 'foldSnap' ? { list: this.snapList, window: pitch.window, outside: pitch.outside } : null
      const fold = pitch.mode === 'fold' || pitch.mode === 'foldSnap' ? pitch.fold : null
      this.partials.setMap({ snap, fold })
      this.partials.glide = pitch.glide || 0
      this.partials.loudest = !!pitch.loudest
      this.partials.bandCuts = loudBands ? split.freqs.slice(0, nPlates - 1) : null
    }
    if (this.notes) {
      this.notes.lo = pitch.range.lo
      this.notes.hi = pitch.range.hi
      this.notes.setLadder(this.ladder.length ? this.ladder : Array.from(this.snapList))
      this.notes.glide = pitch.glide || 0
      this.notes.hold = pitch.hold || 0
    }
    const bands = split.mode === 'band' ? Math.min(nPlates, split.freqs.length + 1) : 0
    this.crossover = bands > 1 ? new Crossover(this.fs, split.freqs.slice(0, bands - 1)) : null
    this.outs = Array.from({ length: nPlates }, () => new Float32Array(this.block))
  }

  /** Run one block (n ≤ block) of the input chain's output through the rig and the plates. */
  process(input, n = input.length) {
    const { sig, outs, plates } = this
    // gate: opens a little above the threshold, closes below it; 2 ms attack, 120 ms release
    const thr = 10 ** (this.rig.gateDb / 20)
    const att = 1 - Math.exp(-1 / (0.002 * this.fs))
    const rel = 1 - Math.exp(-1 / (0.12 * this.fs))
    for (let i = 0; i < n; i++) {
      const a = Math.abs(input[i])
      this.gateEnv += (a > this.gateEnv ? att : rel) * (a - this.gateEnv)
      const open = this.gateEnv > thr * 1.12 ? 1 : this.gateEnv < thr * 0.7 ? 0 : this.gateGain > 0.5 ? 1 : 0
      this.gateGain += (open ? att : rel) * (open - this.gateGain)
      sig[i] = input[i] * this.gateGain
      this.inSq += input[i] * input[i]
    }
    // pitch, then split: each plate's signal in outs[p]
    if (this.notes) {
      this.notes.process(sig, outs, n)
    } else if (this.partials) {
      if (this.partials.groups > 1) this.partials.process(sig, outs, n)
      else {
        this.partials.process(sig, [outs[0]], n)
        this.spread(outs[0], n)
      }
    } else {
      outs[0].set(n === sig.length ? sig : sig.subarray(0, n))
      this.spread(outs[0], n)
    }
    // the plates
    const { hears, ring, drive, pick } = this
    hears.fill(0)
    ring.fill(0)
    const blockT = n / this.fs
    const ringNorm = 1 / (RING_FS * G0)
    plates.forEach((p, k) => {
      const s = outs[k] ?? outs[0]
      const g = p.level * G0 * 10 ** (p.gainDb / 20)
      let sq = 0
      for (let i = 0; i < n; i++) {
        drive[i] = s[i] * g
        hears[i] += s[i]
        sq += s[i] * s[i]
      }
      this.driveSq[k] += sq
      p.bank.process(drive, pick, 0, n)
      // the plate ringing, at the pickup's sensitivity
      for (let i = 0; i < n; i++) ring[i] += pick[i] * ringNorm
      // how hard the plate shakes: rms acceleration over the plate (mean φ² = 1), in g
      const e = p.bank.energy
      let E = 0
      for (let i = 0; i < e.length; i++) E += e[i]
      const was = p.gamma
      p.gamma = Math.sqrt(E) / G0
      p.slope += ((p.gamma - was) / blockT - p.slope) * Math.min(1, blockT / AUTO_SLOPE)
      // hold while this plate's own signal is quiet (the gate is shut, Plate notes between notes,
      // a band with nothing in it), so the level never climbs on silence
      if (p.auto > 0 && Math.sqrt(sq / n) > thr) {
        // where the plate is heading: a ringing mode settles at γ + τ·dγ/dt (within ±12 dB)
        const ahead = Math.max(p.gamma / 4, Math.min(p.gamma * 4, p.gamma + AUTO_LEAD * p.slope))
        const err = 20 * Math.log10(p.auto / Math.max(ahead, 1e-6))
        p.gainDb += err * (blockT / (err > 0 ? AUTO_RISE : err < -18 ? AUTO_SLAM : AUTO_FALL))
        p.gainDb = Math.max(AUTO_DOWN, Math.min(AUTO_UP, p.gainDb))
      }
    })
    this.samples += n
  }

  // one signal to every plate, or through the crossover
  spread(src, n) {
    const { outs } = this
    if (this.crossover) {
      const tmp = this.outs.map((o) => o.subarray(0, n))
      this.crossover.process(src.slice(0, n), tmp, n)
      for (let p = this.crossover.freqs.length + 1; p < outs.length; p++) outs[p].fill(0, 0, n)
    } else {
      for (let p = 1; p < outs.length; p++) outs[p].set(src.subarray(0, n))
    }
  }

  /** The plates' covariances and the rig's honesty numbers since the last snapshot. */
  snapshot() {
    const n = Math.max(1, this.samples)
    const plates = this.plates.map((p, k) => {
      const s = p.bank.snapshot()
      return { K: s.K, idx: s.idx, C: s.C, w0: p.bank.bolt.w0, drive: Math.sqrt(this.driveSq[k] / n), gamma: p.gamma, gainDb: p.gainDb, level: p.level * 10 ** (p.gainDb / 20) }
    })
    const stats = {
      input: Math.sqrt(this.inSq / n),
      gate: this.gateGain,
      mode: this.rig.pitch.mode,
      ...(this.partials ? this.partials.stats : {}),
      ...(this.notes ? this.notes.stats : {}),
    }
    this.driveSq = this.plates.map(() => 0)
    this.inSq = 0
    this.samples = 0
    return { plates, stats }
  }
}
