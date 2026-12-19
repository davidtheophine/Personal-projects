// The rig's pitch gear: real, buildable processors between the sound and the plate (an autotune,
// an octaver, a melody-to-tone-generator). The plate itself is never touched; these decide what
// it hears, and report how far they moved the sound.
//
//   PartialRig   tracks the sound's sinusoidal partials (STFT, sub-bin peaks), maps each one's
//                frequency, and resynthesises them (phase-continuous oscillators):
//                  snap   move a partial to the plate's nearest resonance within ±window cents
//                  fold   move it by octaves into the plate's clear band
//                  groups split the partials by note (harmonic families) onto separate plates,
//                         or by band (bandCuts: each partial to the band its new pitch is in)
//                  loudest  each group (plate) rings only its loudest partial: one clean figure
//                         at a time (a mixture's nodal set is points, so salt draws dots), changing
//                         whenever the loudest note does, with that note's own loudness
//   NoteRig      Plate notes: follows the melody (MPM pitch, onsets) and replays it as tones at the
//                plate's own resonances, keeping its contour and rhythm; on several plates, each
//                rings a neighbouring resonance (the silent bow's figures, walked by the melody)
//   Crossover    Linkwitz–Riley band split, for Split by band
//
// Pure JS: runs in the audio worklet, the offline renderer and the checks. Latency ≈ frame/2 + hop
// (≈ 48 ms at 48 kHz with the defaults: a 4096 frame resolves notes a semitone apart from A3 up).
import { fft, hann, mpm } from './features.js'

const cents = (a, b) => 1200 * Math.log2(a / b)

/** The nearest resonance to f in a sorted list of frequencies, by ratio. */
export function nearest(list, f) {
  let lo = 0
  let hi = list.length - 1
  if (hi < 0) return -1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid] < f) lo = mid
    else hi = mid
  }
  return Math.abs(Math.log(list[lo] / f)) <= Math.abs(Math.log(list[hi] / f)) ? lo : hi
}

/** Fold f by octaves into [lo, hi) (hi ≥ 2·lo); returns f if the band is narrower than an octave. */
export function foldInto(f, lo, hi) {
  if (!(hi >= 2 * lo) || f <= 0) return f
  let g = f
  while (g < lo) g *= 2
  while (g >= hi) g /= 2
  return g
}

export class PartialRig {
  /**
   * opts: sampleRate, frame (FFT size), hop, maxPartials, floorDb, rangeDb, groups (1–4 outputs)
   * map: { snap: { list: Float64Array of resonance Hz, window: cents, outside: 'keep'|'drop' },
   *        fold: { lo, hi } | null }
   */
  constructor({ sampleRate = 48000, frame = 4096, hop = 256, maxPartials = 32, floorDb = -66, rangeDb = 54, groups = 1 } = {}) {
    this.fs = sampleRate
    this.frame = frame
    this.hop = hop
    this.maxPartials = maxPartials
    this.floor = 10 ** (floorDb / 20)
    this.range = 10 ** (-rangeDb / 20)
    this.groups = groups
    this.glide = 0 // s: a moved partial's retune time constant (0: at once)
    this.ring = new Float32Array(frame)
    this.ringPos = 0
    this.sinceHop = 0
    this.re = new Float64Array(frame)
    this.im = new Float64Array(frame)
    this.win = hann(frame)
    this.tracks = []
    this.nextId = 1
    this.map = { snap: null, fold: null }
    // output FIFO per group, primed with one hop of silence
    this.fifo = Array.from({ length: groups }, () => new Float32Array(4 * hop))
    this.fifoR = 0
    this.fifoW = hop
    this.fifoSize = 4 * hop
    this.stats = { moved: 0, maxMoved: 0, partials: 0, snapped: 0 }
    this.bandCuts = null // Hz, ascending: groups by band of the mapped pitch (Split by band) instead of by note
    this.loudest = false // each group keeps only its loudest partial
    this.winner = new Array(groups).fill(-1) // the track id each group rang last (a little hysteresis)
  }

  setMap(map) {
    this.map = { snap: null, fold: null, ...map }
  }

  /** Feed n input samples; writes n output samples per group (outs: Float32Array[groups]). */
  process(input, outs, n = input.length) {
    for (let i = 0; i < n; i++) {
      this.ring[this.ringPos] = input[i]
      this.ringPos = (this.ringPos + 1) % this.frame
      if (++this.sinceHop === this.hop) {
        this.sinceHop = 0
        this.analyse()
        this.synthesise()
      }
      const r = this.fifoR
      for (let g = 0; g < this.groups; g++) {
        outs[g][i] = this.fifo[g][r]
        this.fifo[g][r] = 0
      }
      this.fifoR = (r + 1) % this.fifoSize
    }
  }

  analyse() {
    const { frame, re, im, win, ring, ringPos } = this
    for (let i = 0; i < frame; i++) {
      re[i] = ring[(ringPos + i) % frame] * win[i]
      im[i] = 0
    }
    fft(re, im)
    const half = frame / 2
    const mag = new Float64Array(half + 1)
    let top = 0
    for (let k = 0; k <= half; k++) {
      mag[k] = Math.hypot(re[k], im[k])
      top = Math.max(top, mag[k])
    }
    const floor = Math.max(this.floor, top * this.range)
    const binHz = this.fs / frame
    const peaks = []
    for (let k = 2; k < half - 1; k++) {
      const m = mag[k]
      if (m < floor || m < mag[k - 1] || m <= mag[k + 1]) continue
      const a = Math.log(mag[k - 1] + 1e-30)
      const b = Math.log(m + 1e-30)
      const c = Math.log(mag[k + 1] + 1e-30)
      const d = a - 2 * b + c
      const p = d < 0 ? (0.5 * (a - c)) / d : 0
      const f = (k + p) * binHz
      if (f < 30 || f > 7500) continue
      peaks.push({ f, a: Math.exp(b - 0.25 * (a - c) * p), claimed: false })
    }
    peaks.sort((p, q) => q.a - p.a)
    peaks.length = Math.min(peaks.length, this.maxPartials)
    // continue tracks (loudest first) with the nearest peak within 80 cents
    const live = this.tracks.filter((t) => t.alive).sort((p, q) => q.a - p.a)
    for (const t of live) {
      let best = null
      let bestD = 80
      for (const p of peaks) {
        if (p.claimed) continue
        const dc = Math.abs(cents(p.f, t.fIn))
        if (dc < bestD) {
          bestD = dc
          best = p
        }
      }
      if (best) {
        best.claimed = true
        t.fIn = best.f
        t.aTarget = best.a
      } else {
        t.aTarget = 0
        t.alive = false
      }
    }
    for (const p of peaks) {
      if (p.claimed) continue
      this.tracks.push({ id: this.nextId++, fIn: p.f, fOut: 0, f: 0, a: 0, aTarget: p.a, phase: 0, alive: true, group: 0, res: -1 })
    }
    this.mapTracks()
  }

  mapTracks() {
    const { snap, fold } = this.map
    let wsum = 0
    let moved = 0
    let maxMoved = 0
    let snapped = 0
    let count = 0
    for (const t of this.tracks) {
      let f = t.fIn
      if (fold) f = foldInto(f, fold.lo, fold.hi)
      let keep = true
      if (snap && snap.list.length) {
        // hysteresis: stay on the last resonance while it is within the window + 10 cents
        let k = t.res
        if (k < 0 || Math.abs(cents(f, snap.list[k])) > snap.window + 10) k = nearest(snap.list, f)
        if (k >= 0 && Math.abs(cents(f, snap.list[k])) <= snap.window) {
          t.res = k
          f = snap.list[k]
          snapped += t.aTarget
        } else {
          t.res = -1
          if (snap.outside === 'drop') keep = false
        }
      }
      if (!keep) t.aTarget = 0
      t.fOut = f
      if (t.f === 0) t.f = f // a new track starts on its target
      if (t.alive && keep) {
        const m = Math.abs(cents(f, t.fIn))
        moved += m * t.aTarget
        wsum += t.aTarget
        maxMoved = Math.max(maxMoved, m)
        count++
      }
    }
    if (this.bandCuts && this.groups > 1) this.assignBands()
    else if (this.groups > 1) this.assignGroups()
    this.stats = { moved: wsum ? moved / wsum : 0, maxMoved, partials: count, snapped: wsum ? snapped / wsum : 0 }
    if (this.loudest) this.keepLoudest()
  }

  // Split by band, on the partials themselves: each to the band its new pitch lies in (as the
  // crossover would send it, without the crossover's overlap round each cut)
  assignBands() {
    const cuts = this.bandCuts
    for (const t of this.tracks) {
      let b = 0
      while (b < cuts.length && t.fOut >= cuts[b]) b++
      t.group = Math.min(b, this.groups - 1)
    }
  }

  // Each group rings only its loudest partial; the one it rang last keeps it until another is
  // 2 dB louder, so two even partials don't flicker. The rest fall silent (within a hop).
  keepLoudest() {
    const best = new Array(this.groups).fill(null)
    for (const t of this.tracks) {
      if (!t.alive || !(t.aTarget > 0)) continue
      const g = Math.min(t.group || 0, this.groups - 1)
      if (!best[g] || t.aTarget > best[g].aTarget) best[g] = t
    }
    for (let g = 0; g < this.groups; g++) {
      const last = best[g] && this.tracks.find((t) => t.id === this.winner[g] && t.alive && (t.group || 0) === g && t.aTarget > 0)
      if (last && last.aTarget * 1.26 >= best[g].aTarget) best[g] = last
      this.winner[g] = best[g] ? best[g].id : -1
    }
    let wsum = 0
    let moved = 0
    let maxMoved = 0
    for (const t of this.tracks) {
      const g = Math.min(t.group || 0, this.groups - 1)
      if (best[g] !== t) {
        t.aTarget = 0
        continue
      }
      const m = Math.abs(cents(t.fOut, t.fIn))
      moved += m * t.aTarget
      wsum += t.aTarget
      maxMoved = Math.max(maxMoved, m)
    }
    this.stats = { ...this.stats, moved: wsum ? moved / wsum : 0, maxMoved, rung: best.filter(Boolean).length }
  }

  // Split by note: harmonic families. A partial that isn't a harmonic of a lower strong one starts
  // a family; every other partial joins the family where it is the lowest harmonic (so a fifth's
  // shared partial, 3×220 ≈ 2×330, goes to the upper note). Families keep their plates hop to hop.
  assignGroups() {
    const live = this.tracks.filter((t) => t.alive && t.aTarget > 0).sort((p, q) => p.fIn - q.fIn)
    if (!live.length) return
    const top = Math.max(...live.map((t) => t.aTarget))
    const harmonicOf = (f, f0) => {
      const h = Math.round(f / f0)
      return h >= 2 && Math.abs(f / f0 - h) < 0.03 * h ? h : 0
    }
    const roots = []
    for (const t of live) {
      if (t.aTarget < 0.15 * top) continue
      if (roots.some((r) => harmonicOf(t.fIn, r.fIn))) continue
      roots.push(t)
    }
    if (!roots.length) roots.push(live[0])
    // too many notes for the plates: the quietest roots join their nearest neighbour
    while (roots.length > this.groups) {
      let q = 0
      for (let i = 1; i < roots.length; i++) if (roots[i].aTarget < roots[q].aTarget) q = i
      roots.splice(q, 1)
    }
    const family = new Map(roots.map((r) => [r, r]))
    for (const t of live) {
      if (family.has(t)) continue
      let best = null
      let bestH = Infinity
      for (const r of roots) {
        const h = harmonicOf(t.fIn, r.fIn)
        if (h && h < bestH) {
          bestH = h
          best = r
        }
      }
      if (!best) best = roots.reduce((a, r) => (Math.abs(Math.log(t.fIn / r.fIn)) < Math.abs(Math.log(t.fIn / a.fIn)) ? r : a))
      family.set(t, best)
    }
    // each root keeps the plate it had (by its fundamental), new roots take free plates
    this.groupF0 ??= new Array(this.groups).fill(0)
    const plateOf = new Map()
    const used = new Set()
    for (const r of roots) {
      let best = -1
      let bestD = Math.log(1.06)
      for (let g = 0; g < this.groups; g++) {
        if (used.has(g) || !this.groupF0[g]) continue
        const d = Math.abs(Math.log(r.fIn / this.groupF0[g]))
        if (d < bestD) {
          bestD = d
          best = g
        }
      }
      if (best >= 0) {
        used.add(best)
        plateOf.set(r, best)
      }
    }
    for (const r of roots) {
      if (plateOf.has(r)) continue
      const g = [...Array(this.groups).keys()].find((k) => !used.has(k)) ?? this.groups - 1
      used.add(g)
      plateOf.set(r, g)
    }
    for (const r of roots) this.groupF0[plateOf.get(r)] = r.fIn
    for (const t of live) t.group = plateOf.get(family.get(t))
  }

  synthesise() {
    const { hop, fs, fifo, fifoSize } = this
    const w = this.fifoW
    // the retune speed: a moved partial glides to its new pitch (in log frequency) with this time
    // constant, as an autotune's does; 0 jumps (within the hop)
    const k = this.glide > 0 ? 1 - Math.exp(-hop / (this.glide * fs)) : 1
    for (const t of this.tracks) {
      const f0 = t.f
      const f1 = k < 1 && f0 > 0 && t.fOut > 0 ? f0 * (t.fOut / f0) ** k : t.fOut
      const a0 = t.a
      const a1 = t.aTarget
      const out = fifo[t.group] ?? fifo[0]
      let ph = t.phase
      for (let i = 0; i < hop; i++) {
        const u = (i + 1) / hop
        ph += (2 * Math.PI * (f0 + (f1 - f0) * u)) / fs
        out[(w + i) % fifoSize] += (a0 + (a1 - a0) * u) * Math.sin(ph)
      }
      t.phase = ph % (2 * Math.PI)
      t.f = f1
      t.a = a1
    }
    this.tracks = this.tracks.filter((t) => t.alive || t.a > 0)
    this.fifoW = (w + hop) % fifoSize
  }
}

/**
 * The rungs n plates ring for rung i of a ladder of L: neighbours spread round it, as the silent
 * bow spreads split plates (session.notesAt), kept inside the ladder so they stay distinct.
 */
export function spreadRungs(i, n, L) {
  const clampTo = (x) => Math.max(0, Math.min(L - 1, x))
  if (n <= 1 || L <= 1) return Array.from({ length: n }, () => clampTo(i))
  const step = Math.max(1, Math.round(L / (n + 2)))
  const offs = Array.from({ length: n }, (_, p) => Math.round((p - (n - 1) / 2) * step))
  const lo = -offs[0]
  const hi = L - 1 - offs[n - 1]
  const c = hi >= lo ? Math.max(lo, Math.min(hi, i)) : i
  return offs.map((o) => clampTo(c + o))
}

/**
 * A blend's weight on the incoming tone when it has gone e (0–1) of the way: the two levels move
 * evenly in decibels, from 30 dB under to 30 dB over (engine/bow.js blendWeight, the silent bow's
 * Blend: salt stays only where the shaking is under 1 g, so an even crossfade in level would break
 * the old figure at once and form the new one only at the end).
 */
function blendIn(e) {
  const r = 10 ** ((-30 + 60 * e) / 10)
  return r / (1 + r)
}

/**
 * Plate notes: the melody, replayed on the plate's resonances. The sung range [lo, hi] maps (in
 * log frequency, so the contour survives) onto `ladder`, a list of resonance frequencies; each
 * note rings one of them, with the voice's loudness and the note's onsets. On several plates each
 * rings its own rung, neighbours spread round the note's (spreadRungs): the silent bow's figures,
 * walked by the melody instead of the clock. A new note crossfades in over `glide` seconds (two
 * tone generators, the old fading as the new rings up, as the bow's Blend), or jumps (glide 0).
 */
export class NoteRig {
  constructor({ sampleRate = 48000, hop = 256, frame = 2048, lo = 110, hi = 880, clarity = 0.8, plates = 1 } = {}) {
    this.fs = sampleRate
    this.hop = hop
    this.frame = frame
    this.lo = lo
    this.hi = hi
    this.clarity = clarity
    this.ring = new Float32Array(frame)
    this.lin = new Float32Array(frame)
    this.ringPos = 0
    this.since = 0
    this.ladder = []
    this.idx = -1
    this.playing = -1 // the rung the plates are on
    this.amp = 0
    this.target = 0
    this.glide = 0
    // each figure rests at least this long (s), once its crossfade is done, before the next note may
    // move it (as the bow rests on each); a note sung in the rest waits, and the newest one waiting
    // plays when it ends (0: every note moves it at once)
    this.hold = 0
    this.held = 0 // samples since the plates last moved
    this.waiting = -1 // the rung asked for during the rest
    // per plate: the tone ringing (f, ph), the one fading out (of, oph), and how far the blend is
    this.voices = Array.from({ length: Math.max(1, plates) }, () => ({ f: 0, ph: 0, of: 0, oph: 0, fade: 1, rate: 1, wNew: 1, wOld: 0 }))
    this.notes = 0
    this.moves = 0 // how many times the plates moved (fewer than the notes, with a hold)
    this.pitch = 0
    this.recent = []
    this.ref = 440
    this.noteSemis = 0
    this.unvoiced = 99
    this.cand = 0
    this.candCount = 0
  }

  setLadder(list, { lo, hi } = {}) {
    this.ladder = Array.from(list)
    if (lo) this.lo = lo
    if (hi) this.hi = hi
  }

  /** Feed n samples; writes each plate's tone (outs: Float32Array[plates], or one Float32Array). */
  process(input, outs, n = input.length) {
    if (!Array.isArray(outs)) outs = [outs]
    const fs = this.fs
    const V = this.voices
    const att = 1 - Math.exp(-1 / (0.008 * fs))
    const rel = 1 - Math.exp(-1 / (0.12 * fs))
    for (let i = 0; i < n; i++) {
      this.ring[this.ringPos] = input[i]
      this.ringPos = (this.ringPos + 1) % this.frame
      if (++this.since === this.hop) {
        this.since = 0
        this.analyse()
      }
      // the voice's loudness: 8 ms attack, 120 ms release
      this.amp += (this.target > this.amp ? att : rel) * (this.target - this.amp)
      for (let p = 0; p < outs.length; p++) {
        const v = V[p] ?? V[0]
        if (v.fade < 1) {
          v.fade = Math.min(1, v.fade + v.rate)
          // the blend's weights, every 32 samples (they move over hundreds of milliseconds)
          if (!(i & 31) || v.fade === 1) {
            const e = v.fade * v.fade * (3 - 2 * v.fade)
            const w = v.fade === 1 ? 1 : blendIn(e)
            v.wNew = Math.sqrt(w)
            v.wOld = Math.sqrt(1 - w)
          }
        }
        v.ph += (2 * Math.PI * v.f) / fs
        if (v.ph > 2 * Math.PI) v.ph -= 2 * Math.PI
        let y = v.wNew * Math.sin(v.ph)
        if (v.wOld > 0 && v.of > 0) {
          v.oph += (2 * Math.PI * v.of) / fs
          if (v.oph > 2 * Math.PI) v.oph -= 2 * Math.PI
          y += v.wOld * Math.sin(v.oph)
        }
        outs[p][i] = this.amp * y
      }
    }
  }

  // how long the plates stay put after they move: the crossfade, then the hold (seconds)
  restS() {
    return this.hold > 0 ? this.hold + this.glide : 0
  }

  // each plate onto its rung for ladder rung `want`: crossfading from where it was, or at once
  retune(want, fresh) {
    this.held = 0
    this.waiting = -1
    this.moves++
    const n = this.voices.length
    const rungs = spreadRungs(want, n, this.ladder.length)
    const rate = this.glide > 0 && !fresh ? 1 / Math.max(1, this.glide * this.fs) : 1
    this.voices.forEach((v, p) => {
      const f = this.ladder[rungs[p]]
      if (f === v.f) return
      if (rate < 1 && v.f > 0) {
        v.of = v.f
        v.oph = v.ph
        v.ph = 0
        v.fade = 0
        v.rate = rate
        v.wNew = 0
        v.wOld = 1
      } else {
        v.of = 0
        v.fade = 1
        v.wNew = 1
        v.wOld = 0
      }
      v.f = f
    })
  }

  analyse() {
    this.held += this.hop
    // a note that waited out the rest plays now
    if (this.waiting >= 0 && this.held >= this.restS() * this.fs) {
      if (this.waiting !== this.playing) {
        this.playing = this.waiting
        this.retune(this.waiting, false)
      } else this.waiting = -1
    }
    const { frame, ring, ringPos, lin } = this
    for (let i = 0; i < frame; i++) lin[i] = ring[(ringPos + i) % frame]
    let s = 0
    for (let i = frame - 1024; i < frame; i++) s += lin[i] * lin[i]
    const rms = Math.sqrt(s / 1024)
    const { f, clarity } = mpm(lin, frame - 1024, 1024, this.fs, { fmin: 60, fmax: 1500 })
    const voiced = f > 0 && clarity >= this.clarity && rms > 1e-3 && this.ladder.length
    if (!voiced) {
      this.target = 0
      this.recent.length = 0
      this.candCount = 0
      this.unvoiced++
      return
    }
    // the pitch, median of the last five analyses (≈ 27 ms): vibrato and glides don't make notes
    this.recent.push(f)
    if (this.recent.length > 5) this.recent.shift()
    const med = [...this.recent].sort((a, b) => a - b)[this.recent.length >> 1]
    this.pitch = med
    const semis = 12 * Math.log2(med / this.ref)
    // a note is a pitch that has settled: within 0.35 semitones for 4 analyses after silence (21 ms),
    // or 6 when moving from another note (32 ms), and 0.7 semitones from the current note
    if (!this.candCount || Math.abs(semis - this.cand) > 0.35) {
      this.cand = semis
      this.candCount = 1
    } else {
      this.cand += 0.25 * (semis - this.cand)
      this.candCount++
    }
    const fresh = this.idx < 0 || this.unvoiced > 3
    if (this.candCount >= (fresh ? 4 : 6) && (fresh || Math.abs(this.cand - this.noteSemis) > 0.7)) {
      this.noteSemis = this.cand
      const L = this.ladder.length
      const pos = Math.log((this.ref * 2 ** (this.cand / 12)) / this.lo) / Math.log(this.hi / this.lo)
      const want = Math.max(0, Math.min(L - 1, Math.round(pos * (L - 1))))
      if (want !== this.idx || fresh) this.notes++
      this.idx = want
      // during a hold's rest the plates stay where they are, and the note waits (a fresh one, after
      // a silence, plays at once)
      if (!fresh && this.hold > 0 && this.held < this.restS() * this.fs) this.waiting = want
      else {
        this.playing = want
        this.retune(want, fresh)
      }
      this.unvoiced = 0
    }
    // silent until the first note has settled; then the note rings with the voice's loudness
    this.target = this.unvoiced > 3 || this.idx < 0 ? 0 : rms * Math.SQRT2
  }

  get stats() {
    const mid = this.voices[(this.voices.length - 1) >> 1]
    return { notes: this.notes, moves: this.moves, ringing: this.idx >= 0 && this.target > 0 ? mid.f : 0, pitch: this.pitch, rungs: this.voices.map((v) => v.f) }
  }
}

/** A 4th-order Linkwitz–Riley band split at the given crossover frequencies (1–3 of them). */
export class Crossover {
  constructor(sampleRate, freqs) {
    this.fs = sampleRate
    this.freqs = freqs
    // each crossover: a low-pass and a high-pass, each two cascaded Butterworth biquads
    this.stages = freqs.map((f) => ({ lp: [biquad('lp', f, sampleRate), biquad('lp', f, sampleRate)], hp: [biquad('hp', f, sampleRate), biquad('hp', f, sampleRate)] }))
  }

  /** Split n samples of input into bands (outs: Float32Array[freqs.length + 1]), low to high. */
  process(input, outs, n = input.length) {
    for (let i = 0; i < n; i++) {
      let rest = input[i]
      for (let s = 0; s < this.stages.length; s++) {
        const st = this.stages[s]
        outs[s][i] = run(st.lp[1], run(st.lp[0], rest))
        rest = run(st.hp[1], run(st.hp[0], rest))
      }
      outs[this.stages.length][i] = rest
    }
  }
}

function biquad(type, f, fs) {
  const w = (2 * Math.PI * f) / fs
  const c = Math.cos(w)
  const s = Math.sin(w)
  const alpha = s / (2 * Math.SQRT1_2)
  const a0 = 1 + alpha
  const b = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2]
  return { b0: b[0] / a0, b1: b[1] / a0, b2: b[2] / a0, a1: (-2 * c) / a0, a2: (1 - alpha) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }
}

function run(q, x) {
  const y = q.b0 * x + q.b1 * q.x1 + q.b2 * q.x2 - q.a1 * q.y1 - q.a2 * q.y2
  q.x2 = q.x1
  q.x1 = x
  q.y2 = q.y1
  q.y1 = y
  return y
}
