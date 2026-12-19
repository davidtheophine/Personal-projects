// Test signals, synthesised and seeded (no third-party audio anywhere): the same clip every time,
// for the lab's Test source, the fake microphone in the checks, and the screenshot clips.
import { rng } from '../engine/rng.js'

const TAU = 2 * Math.PI

// a sine table for the voice's many harmonics (linear interpolation: spurs far under the breath)
const SIN_N = 4096
const SIN = new Float64Array(SIN_N + 1)
for (let i = 0; i <= SIN_N; i++) SIN[i] = Math.sin((TAU * i) / SIN_N)
function fastSin(x) {
  let u = x / TAU
  u -= Math.floor(u)
  const p = u * SIN_N
  const j = p | 0
  return SIN[j] + (SIN[j + 1] - SIN[j]) * (p - j)
}

function fade(x, fs, secs = 0.01) {
  const n = Math.min(x.length >> 1, Math.round(secs * fs))
  for (let i = 0; i < n; i++) {
    const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / n)
    x[i] *= g
    x[x.length - 1 - i] *= g
  }
  return x
}

/** A held sine. */
export function tone(fs, { f = 440, secs = 6, amp = 0.5 } = {}) {
  const x = new Float32Array(Math.round(secs * fs))
  for (let i = 0; i < x.length; i++) x[i] = amp * Math.sin((TAU * f * i) / fs)
  return fade(x, fs)
}

/** A slow logarithmic sweep: every resonance of the plate gets its moment. */
export function sweep(fs, { f0 = 80, f1 = 2400, secs = 20, amp = 0.5 } = {}) {
  const x = new Float32Array(Math.round(secs * fs))
  const k = Math.log(f1 / f0)
  for (let i = 0; i < x.length; i++) {
    const t = i / fs
    const phase = (TAU * f0 * secs * (Math.exp((t / secs) * k) - 1)) / k
    x[i] = amp * Math.sin(phase)
  }
  return fade(x, fs, 0.05)
}

/** A held major triad (the sounds add on one plate, so the figure blurs, honestly). */
export function chord(fs, { notes = [261.63, 329.63, 392.0], secs = 6, amp = 0.45 } = {}) {
  const x = new Float32Array(Math.round(secs * fs))
  notes.forEach((f, j) => {
    const ph = j * 1.7
    for (let i = 0; i < x.length; i++) x[i] += (amp / notes.length) * Math.sin((TAU * f * i) / fs + ph)
  })
  return fade(x, fs, 0.05)
}

/** A synthesised drum loop: kick, snare and hats at 100 bpm. */
export function drums(fs, { bpm = 100, bars = 4, seed = 7 } = {}) {
  const beat = 60 / bpm
  const x = new Float32Array(Math.round(bars * 4 * beat * fs))
  const r = rng(seed)
  const add = (t0, secs, fn) => {
    const i0 = Math.round(t0 * fs)
    const n = Math.round(secs * fs)
    for (let i = 0; i < n && i0 + i < x.length; i++) x[i0 + i] += fn(i / fs)
  }
  const kick = (t0) => {
    let ph = 0
    let last = 0
    add(t0, 0.5, (t) => {
      const f = 48 + 110 * Math.exp(-t / 0.035)
      ph += (TAU * f * (t - last))
      last = t
      return 0.9 * Math.sin(ph) * Math.exp(-t / 0.22)
    })
  }
  const snare = (t0) => {
    let lp = 0
    let prev = 0
    add(t0, 0.3, (t) => {
      const n = r.next() * 2 - 1
      lp += 0.35 * (n - lp) // soften the noise a little
      const bp = lp - prev
      prev = lp
      return 0.5 * bp * Math.exp(-t / 0.11) + 0.25 * Math.sin(TAU * 186 * t) * Math.exp(-t / 0.07)
    })
  }
  const hat = (t0, open) => {
    let prev = 0
    add(t0, open ? 0.25 : 0.06, (t) => {
      const n = r.next() * 2 - 1
      const hp = n - prev // a crude high-pass: hats are mostly fizz
      prev = n
      return 0.12 * hp * Math.exp(-t / (open ? 0.09 : 0.02))
    })
  }
  for (let bar = 0; bar < bars; bar++) {
    const b0 = bar * 4 * beat
    kick(b0)
    kick(b0 + 2 * beat)
    kick(b0 + 2.5 * beat)
    if (bar % 2 === 1) kick(b0 + 3.75 * beat)
    snare(b0 + beat)
    snare(b0 + 3 * beat)
    for (let e = 0; e < 8; e++) hat(b0 + e * 0.5 * beat, e === 7)
  }
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]))
  for (let i = 0; i < x.length; i++) x[i] *= 0.7 / peak
  return x
}

// vowel formants (Hz), bandwidths (Hz) and gains, an adult man's voice (other voices scale them)
const VOWELS = {
  a: [
    [800, 80, 1],
    [1150, 90, 0.5],
    [2900, 120, 0.25],
  ],
  o: [
    [450, 70, 1],
    [800, 80, 0.35],
    [2830, 100, 0.12],
  ],
  e: [
    [400, 60, 1],
    [2000, 100, 0.4],
    [2550, 120, 0.3],
  ],
  i: [
    [270, 60, 1],
    [2290, 100, 0.35],
    [3010, 120, 0.3],
  ],
  u: [
    [325, 50, 1],
    [700, 60, 0.2],
    [2530, 170, 0.08],
  ],
}

/**
 * The singer of the sung phrase (the rig's Voice & room): which voice, which vowel, how much breath,
 * vibrato and press. A source–filter voice: the vocal folds buzz at the pitch (harmonics falling off
 * more steeply the softer the voice), the vocal tract's formants shape them into a vowel, and breath
 * is noise through the same formants.
 *   range    'bass' | 'tenor' | 'alto' | 'soprano': the phrase an octave down, as written, a fifth
 *            up, an octave up; the formants of a longer or shorter vocal tract
 *   vowel    'phrase' (its own: a o a e o u a) | 'a' | 'e' | 'i' | 'o' | 'u' on every note
 *   breath   0–1, how much of the sound is breath
 *   vibrato  cents, how far the pitch swings (5.6 times a second)
 *   press    0–1, soft and round (the harmonics fall fast) to pressed and bright
 */
export const SINGER = { range: 'tenor', vowel: 'phrase', breath: 0.15, vibrato: 35, press: 0.6 }
export const RANGES = {
  bass: { label: 'Bass', semis: -12, formants: 0.9 },
  tenor: { label: 'Tenor', semis: 0, formants: 1 },
  alto: { label: 'Alto', semis: 7, formants: 1.12 },
  soprano: { label: 'Soprano', semis: 12, formants: 1.18 },
}

// a resonator for the breath noise: a two-pole band-pass at fc, bandwidth bw (Hz)
function resonator(fs, fc, bw) {
  const r = Math.exp((-Math.PI * bw) / fs)
  const c = 2 * r * Math.cos((2 * Math.PI * fc) / fs)
  const g = (1 - r * r) / 2
  let y1 = 0
  let y2 = 0
  let x2 = 0
  let x1 = 0
  return (x) => {
    const y = g * (x - x2) + c * y1 - r * r * y2
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    return y
  }
}

/**
 * A sung phrase: harmonics shaped by vowel formants, with vibrato that grows into each note,
 * glides between notes, breath and a little jitter. A real voice is never one clean frequency,
 * which is the whole problem with "frequency alone". The singer: SINGER (above).
 */
export function voice(fs, { seed = 3, amp = 0.5, singer = {} } = {}) {
  const S = { ...SINGER, ...singer }
  const R = RANGES[S.range] ?? RANGES.tenor
  const shift = 2 ** (R.semis / 12)
  const fk = R.formants
  // A minor: A3 C4 E4 D4 C4 B3 A3, with vowels
  const phrase = [
    [220.0, 0.7, 'a'],
    [261.63, 0.55, 'o'],
    [329.63, 0.9, 'a'],
    [293.66, 0.5, 'e'],
    [261.63, 0.6, 'o'],
    [246.94, 0.45, 'u'],
    [220.0, 1.4, 'a'],
  ].map(([f, d, v]) => [f * shift, d, VOWELS[S.vowel] ? S.vowel : v])
  const r = rng(seed)
  const total = phrase.reduce((s, p) => s + p[1], 0) + 0.6
  const x = new Float32Array(Math.round(total * fs))
  let t0 = 0.25
  const glide = 0.06
  const starts = phrase.map((p) => {
    const s = t0
    t0 += p[1]
    return s
  })
  const end = t0
  // the source's tilt: harmonic h at h^−tilt (soft 1.6 … pressed 0.7)
  const tilt = 1.6 - 0.9 * Math.max(0, Math.min(1, S.press))
  const breath = Math.max(0, Math.min(1, S.breath))
  // the breath noise's level: harmonics-to-noise about 22 dB with none, 18 at 0.15 (a clear voice),
  // 8 at 0.4 (breathy), 0 at 0.7, −10 at 1 (nearly a whisper)
  const breathGain = 0.07 + 0.1 * breath + 0.95 * breath ** 3
  const vibCents = Math.max(0, S.vibrato)
  // breath through the formants of each vowel (the vowel's own resonators, switched per note)
  const breathers = Object.fromEntries(Object.entries(VOWELS).map(([k, F]) => [k, F.map(([fc, bw, g]) => [resonator(fs, fc * fk, bw * 1.5), g])]))
  let phase = 0
  let jitter = 0
  const H = 48
  const ph = new Float64Array(H + 1)
  const gains = new Float64Array(H + 1)
  let k = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / fs
    if (t < 0.25 || t > end + 0.15) continue
    while (k < phrase.length - 1 && t >= starts[k + 1]) k++
    const [f, , vw] = phrase[k]
    const into = t - starts[k]
    // glide from the previous note
    let f0 = f
    if (k > 0 && into < glide) {
      const g = into / glide
      f0 = phrase[k - 1][0] * (1 - g) + f * g
    }
    // vibrato grows in after 0.2 s; slow jitter
    const vib = Math.min(1, Math.max(0, (into - 0.2) / 0.3)) * (vibCents / 100)
    if (i % 64 === 0) jitter += 0.2 * (r.normal() * 0.004 - jitter)
    f0 *= 2 ** ((vib * Math.sin(TAU * 5.6 * t)) / 12) * (1 + jitter)
    phase += (TAU * f0) / fs
    // envelope: phrase-level breath and note articulation
    const env = Math.min(1, (t - 0.25) / 0.08) * Math.min(1, Math.max(0, (end + 0.15 - t) / 0.3)) * (0.75 + 0.25 * Math.min(1, into / 0.05))
    // the formant envelope over the harmonics, every 64 samples (it moves with the pitch)
    if (i % 64 === 0) {
      const F = VOWELS[vw]
      for (let h = 1; h <= H; h++) {
        const fh = h * f0
        if (fh > 7000) {
          gains[h] = 0
          continue
        }
        let e = 0
        for (const [fc, bw, g] of F) e += g / (1 + ((fh - fc * fk) / bw) ** 2)
        gains[h] = e * h ** -tilt
      }
    }
    let s = 0
    for (let h = 1; h <= H; h++) {
      if (!gains[h]) continue
      s += gains[h] * fastSin(h * phase + (ph[h] ||= r.next() * TAU))
    }
    // breath: noise through the vowel's formants, with a little in every voice
    const n = r.next() * 2 - 1
    let b = 0
    for (const [res, g] of breathers[vw]) b += g * res(n)
    x[i] = env * (s * 0.5 * (1 - 0.6 * breath) + breathGain * b)
  }
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]))
  for (let i = 0; i < x.length; i++) x[i] *= amp / peak
  return x
}

/**
 * The room the sound is played in, as a microphone in it hears it: added to a test sound at a level
 * under it (db, relative to the sound's own level while it sounds), over the whole clip, silences too.
 *   'quiet'   nothing
 *   'hum'     mains hum (60 Hz and its harmonics) and a fridge's or a heater's low drone
 *   'fan'     a fan or air conditioning: broadband hiss, darker than white
 *   'street'  traffic through a window: rumble, and cars swelling by
 *   'cafe'    a café: other people talking (syllables of noise through other vocal tracts), and cups
 */
export const ROOMS = {
  quiet: { label: 'Quiet', note: 'Nothing under the sound.' },
  hum: { label: 'Hum', note: 'Mains hum, 60 Hz and its harmonics: a fridge’s drone, a low rumble.' },
  fan: { label: 'Fan', note: 'A dark, steady hiss, strongest low.' },
  street: { label: 'Street', note: 'Rumble through the window, cars swelling by.' },
  cafe: { label: 'Café', note: 'Five people talking at once, now and then a cup.' },
}

export function roomNoise(fs, n, kind, seed = 11) {
  const y = new Float32Array(n)
  if (!ROOMS[kind] || kind === 'quiet') return y
  const r = rng(seed)
  if (kind === 'hum') {
    let lp = 0
    for (let i = 0; i < n; i++) {
      const t = i / fs
      let s = 0
      for (let h = 1; h <= 8; h++) s += (h === 1 ? 1 : h % 2 ? 0.5 / h : 0.8 / h) * fastSin(TAU * 60 * h * t + h * 0.7)
      lp += 0.01 * (r.next() * 2 - 1 - lp)
      y[i] = 0.6 * s + 2 * lp
    }
  } else if (kind === 'fan') {
    // pink-ish: a sum of one-pole low-passes of white noise
    const st = [0, 0, 0, 0]
    const ks = [0.002, 0.012, 0.06, 0.3]
    for (let i = 0; i < n; i++) {
      const w = r.next() * 2 - 1
      let s = 0
      for (let j = 0; j < 4; j++) {
        st[j] += ks[j] * (w - st[j])
        s += st[j] * (j + 1)
      }
      y[i] = s
    }
  } else if (kind === 'street') {
    let a = 0
    let b = 0
    const cars = Array.from({ length: Math.max(1, Math.round(n / fs / 3)) }, () => [r.next() * (n / fs), 0.8 + r.next() * 1.6])
    for (let i = 0; i < n; i++) {
      const t = i / fs
      a += 0.004 * (r.next() * 2 - 1 - a)
      b += 0.03 * (r.next() * 2 - 1 - b)
      let swell = 0.25
      for (const [c, w] of cars) swell += Math.exp(-(((t - c) / w) ** 2))
      y[i] = 3 * a + swell * b
    }
  } else if (kind === 'cafe') {
    // five talkers: each a run of syllables, noise through a vowel's first two formants
    const vowels = Object.values(VOWELS)
    const talkers = Array.from({ length: 5 }, (_, j) => ({ k: 0.85 + 0.35 * r.next(), rate: 3.5 + 2 * r.next(), at: r.next(), gain: 0.5 + r.next(), res: null, until: 0 }))
    const clinks = Array.from({ length: Math.round(n / fs / 2.5) }, () => [r.next() * (n / fs), 2400 + 2600 * r.next()])
    for (let i = 0; i < n; i++) {
      const t = i / fs
      let s = 0
      for (const q of talkers) {
        if (t >= q.until) {
          const F = vowels[r.int(vowels.length)]
          q.res = [resonator(fs, F[0][0] * q.k, F[0][1] * 2), resonator(fs, F[1][0] * q.k, F[1][1] * 2)]
          q.until = t + (0.7 + 0.6 * r.next()) / q.rate
        }
        const env = Math.max(0, Math.sin(Math.PI * q.rate * (t + q.at))) ** 2
        const w = r.next() * 2 - 1
        s += q.gain * env * (q.res[0](w) + 0.6 * q.res[1](w))
      }
      for (const [c, f] of clinks) if (t >= c && t < c + 0.25) s += 0.15 * Math.sin(TAU * f * (t - c)) * Math.exp(-(t - c) / 0.04)
      y[i] = s
    }
  }
  return y
}

/** x with the room under it: db under the sound's level while it sounds (its loudest second). */
export function withRoom(x, fs, { kind = 'quiet', db = -24, seed = 11 } = {}) {
  if (!ROOMS[kind] || kind === 'quiet') return x
  const noise = roomNoise(fs, x.length, kind, seed)
  // the sound's level: the rms of its loudest second
  const win = Math.min(x.length, fs)
  let best = 0
  for (let i0 = 0; i0 + win <= x.length; i0 += win >> 2) {
    let e = 0
    for (let i = i0; i < i0 + win; i++) e += x[i] * x[i]
    best = Math.max(best, e / win)
  }
  let ne = 0
  for (let i = 0; i < noise.length; i++) ne += noise[i] * noise[i]
  const nr = Math.sqrt(ne / Math.max(1, noise.length))
  const g = nr > 0 ? (Math.sqrt(best) * 10 ** (db / 20)) / nr : 0
  const y = new Float32Array(x.length)
  let peak = 0
  for (let i = 0; i < x.length; i++) {
    y[i] = x[i] + g * noise[i]
    peak = Math.max(peak, Math.abs(y[i]))
  }
  // keep the clip under full scale
  if (peak > 0.98) for (let i = 0; i < y.length; i++) y[i] *= 0.98 / peak
  return y
}

/** A test sound by name, sung by the singer (the voice) and heard in the room (every sound). */
export function makeSignal(name, fs, { singer, room } = {}) {
  const sig = SIGNALS[name] ?? SIGNALS.voice
  const x = name === 'voice' ? sig.make(fs, { singer }) : sig.make(fs)
  return withRoom(x, fs, room)
}

export const SIGNALS = {
  tone: { label: 'Tone', make: tone },
  sweep: { label: 'Sweep', make: sweep },
  chord: { label: 'Chord', make: chord },
  drums: { label: 'Drum loop', make: drums },
  voice: { label: 'Sung phrase', make: voice },
}
