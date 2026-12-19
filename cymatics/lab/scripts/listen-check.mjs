// listen-check: does the rig hear the sound right? (pitch, partials, onsets)
//
//   node scripts/listen-check.mjs
import { spectrum, spectralPeaks, mpm, Onsets } from '../src/engine/features.js'
import { tone, sweep, chord, drums, voice, withRoom, ROOMS, RANGES } from '../src/audio/signals.js'

const fs = 48000
let failed = 0
const report = (name, ok, detail) => {
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  ${detail}`)
}
const cents = (a, b) => 1200 * Math.log2(a / b)

// 1. Sub-bin partials: a chord's three notes, within 2 cents from a 4096-point frame (11.7 Hz bins)
{
  const x = chord(fs)
  const n = 4096
  const mag = spectrum(x, Math.round(1 * fs), n) // a frame at 1 s
  const pk = spectralPeaks(mag, fs / n, { max: 3 }).sort((a, b) => a.f - b.f)
  const want = [261.63, 329.63, 392.0]
  const worst = Math.max(...pk.map((p, i) => Math.abs(cents(p.f, want[i]))))
  const amps = pk.map((p) => p.a.toFixed(3)).join(' ')
  report('chord partials (sub-bin)', pk.length === 3 && worst < 2, `${pk.map((p) => p.f.toFixed(2)).join(', ')} Hz · worst ${worst.toFixed(2)} cents · amplitudes ${amps} (each 0.150)`)
}

// 2. MPM tracks a sweep within 3% (where it's in range)
{
  const f0 = 80
  const f1 = 1200
  const secs = 10
  const x = sweep(fs, { f0, f1, secs })
  const n = 2048
  let worst = 0
  let count = 0
  for (let t = 0.3; t < secs - 0.3; t += 0.1) {
    const i = Math.round(t * fs)
    const { f } = mpm(x, i - n / 2, n, fs, { fmin: 60, fmax: 1500 })
    const truth = f0 * (f1 / f0) ** (t / secs)
    worst = Math.max(worst, Math.abs(f / truth - 1))
    count++
  }
  report('pitch tracks a sweep', worst < 0.03, `${count} frames, worst ${(worst * 100).toFixed(2)}%`)
}

// 3. MPM on the sung phrase: each note's middle within 30 cents of the written note
{
  const x = voice(fs)
  const notes = [220.0, 261.63, 329.63, 293.66, 261.63, 246.94, 220.0]
  const durs = [0.7, 0.55, 0.9, 0.5, 0.6, 0.45, 1.4]
  let t = 0.25
  const got = []
  let worst = 0
  notes.forEach((f, k) => {
    // the middle of the note, averaged over the vibrato
    const mids = []
    for (let dt = -0.08; dt <= 0.08; dt += 0.02) {
      const i = Math.round((t + durs[k] / 2 + dt) * fs)
      mids.push(mpm(x, i - 1024, 2048, fs).f)
    }
    const est = Math.exp(mids.reduce((s, v) => s + Math.log(v), 0) / mids.length)
    got.push(est.toFixed(1))
    worst = Math.max(worst, Math.abs(cents(est, f)))
    t += durs[k]
  })
  report('pitch follows the sung phrase', worst < 30, `${got.join(' ')} Hz · worst ${worst.toFixed(1)} cents`)
}

// 4. Onsets fire on the drum hits, not on held tones
{
  const hop = 512
  const n = 1024
  const run = (x) => {
    const on = new Onsets(hop / fs)
    const times = []
    for (let i = 0; i + n < x.length; i += hop) {
      const s = on.push(spectrum(x, i, n))
      if (s > 0) times.push((i - hop) / fs) // the detector decides one hop late
    }
    return times
  }
  const loop = drums(fs, { bars: 2 })
  const hits = run(loop)
  // kick, snare and hat onsets: 2 bars at 100 bpm
  const beat = 0.6
  const truth = []
  for (let bar = 0; bar < 2; bar++) {
    const b0 = bar * 4 * beat
    for (const t of [0, 1, 2, 2.5, 3].map((x) => b0 + x * beat)) truth.push(t)
    if (bar % 2 === 1) truth.push(b0 + 3.75 * beat)
  }
  const found = truth.filter((t) => hits.some((h) => Math.abs(h - t) < 0.04)).length
  report('onsets on the drum hits', found >= truth.length - 1, `${found}/${truth.length} kick and snare hits found (${hits.length} onsets incl. hats)`)
  const held = [...run(tone(fs, { secs: 4 })), ...run(chord(fs, { secs: 4 }))].filter((t) => t > 0.1 && t < 3.9)
  report('no onsets on held tones', held.length === 0, `${held.length} false onsets in 8 s of held tone and chord`)
}

// 5. The singers: each sings the phrase in its own range (bass an octave under the tenor, alto a
// fifth over, soprano an octave over), each note within 30 cents
{
  const notes = [220.0, 261.63, 329.63, 293.66, 261.63, 246.94, 220.0]
  const durs = [0.7, 0.55, 0.9, 0.5, 0.6, 0.45, 1.4]
  const words = []
  let worstAll = 0
  for (const [range, R] of Object.entries(RANGES)) {
    const x = voice(fs, { singer: { range } })
    const shift = 2 ** (R.semis / 12)
    let t = 0.25
    let worst = 0
    notes.forEach((f, k) => {
      const mids = []
      for (let dt = -0.08; dt <= 0.08; dt += 0.02) {
        const i = Math.round((t + durs[k] / 2 + dt) * fs)
        mids.push(mpm(x, i - 1024, 2048, fs, { fmin: 60, fmax: 1500 }).f)
      }
      // the median, as the rig takes it (a high voice's formant can lift a frame or two an octave)
      const est = mids.sort((a, b) => a - b)[mids.length >> 1]
      worst = Math.max(worst, Math.abs(cents(est, f * shift)))
      t += durs[k]
    })
    worstAll = Math.max(worstAll, worst)
    words.push(`${R.label.toLowerCase()} ${(220 * shift).toFixed(0)} Hz (${worst.toFixed(1)}¢)`)
  }
  report('each singer in its own range', worstAll < 30, words.join(' · '))
}

// 6. Breath: more breath, less of the voice in its harmonics (harmonics-to-noise falls steadily),
// measured on the held last note with no vibrato
{
  const hnr = (breath) => {
    const x = voice(fs, { singer: { breath, vibrato: 0, vowel: 'a' } })
    const n = 8192
    const at = Math.round((x.length / fs - 1.2) * fs) // inside the last note (A3, 1.4 s)
    const mag = spectrum(x, at, n)
    const bin = fs / n
    let harm = 0
    let rest = 0
    for (let k = 1; k < mag.length; k++) {
      const f = k * bin
      if (f < 150 || f > 5000) continue
      const h = Math.round(f / 220)
      const e = mag[k] * mag[k]
      if (h >= 1 && Math.abs(f - h * 220) < 2.5 * bin) harm += e
      else rest += e
    }
    return 10 * Math.log10(harm / Math.max(rest, 1e-30))
  }
  const levels = [0, 0.15, 0.4, 0.7, 1].map((b) => [b, hnr(b)])
  const falls = levels.every(([, h], i) => i === 0 || h < levels[i - 1][1])
  report('breath lowers harmonics-to-noise', falls && levels[0][1] - levels[4][1] > 15, levels.map(([b, h]) => `${Math.round(b * 100)}% ${h.toFixed(1)} dB`).join(' · '))
}

// 7. The room: under the sound by the dB asked, against the sound's loudest second
{
  const x = voice(fs)
  const loudest = (y) => {
    let best = 0
    for (let i0 = 0; i0 + fs <= y.length; i0 += fs >> 2) {
      let e = 0
      for (let i = i0; i < i0 + fs; i++) e += y[i] * y[i]
      best = Math.max(best, e / fs)
    }
    return Math.sqrt(best)
  }
  const words = []
  let worst = 0
  for (const kind of Object.keys(ROOMS).filter((k) => k !== 'quiet')) {
    for (const db of [-36, -12]) {
      const y = withRoom(x, fs, { kind, db })
      // the clip may be scaled down to stay under full scale: the room is y − scale·x
      let xy = 0
      let xx = 0
      for (let i = 0; i < x.length; i++) {
        xy += x[i] * y[i]
        xx += x[i] * x[i]
      }
      const scale = xy / xx // the gain both got (the room is uncorrelated with the voice)
      let ne = 0
      for (let i = 0; i < x.length; i++) ne += (y[i] - scale * x[i]) ** 2
      const got = 20 * Math.log10(Math.sqrt(ne / x.length) / (scale * loudest(x)))
      worst = Math.max(worst, Math.abs(got - db))
      if (db === -12) words.push(`${ROOMS[kind].label.toLowerCase()} ${got.toFixed(1)}`)
    }
  }
  const quiet = withRoom(x, fs, { kind: 'quiet', db: -6 }) === x
  report('each room sits where it’s set', worst < 1 && quiet, `asked −36 and −12 dB, worst off ${worst.toFixed(2)} dB · at −12: ${words.join(', ')} dB · quiet adds nothing`)
}

console.log(failed ? `\n${failed} check(s) failed` : '\nthe rig hears right')
process.exit(failed ? 1 : 0)
