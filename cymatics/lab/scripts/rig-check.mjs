// rig-check: the rig's gear does what its honesty line says.
//
//   node scripts/rig-check.mjs
import { PartialRig, NoteRig, Crossover, nearest } from '../src/engine/pitchRig.js'
import { spectrum, spectralPeaks } from '../src/engine/features.js'
import { chord, tone, voice } from '../src/audio/signals.js'
import { makePlate, bankSpec } from '../src/engine/plate.js'
import { RigChain } from '../src/engine/rigChain.js'
import { modalResponse, resonances, steadyCovariance } from '../src/engine/response.js'
import { blendWeight, glideAt, glidePath } from '../src/engine/bow.js'
import { g0 } from '../src/engine/materials.js'
import { crossovers } from '../src/engine/crossover.js'

const fs = 48000
let failed = 0
const report = (name, ok, detail) => {
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  ${detail}`)
}
const cents = (a, b) => 1200 * Math.log2(a / b)
const run = (rig, x, groups = 1) => {
  const outs = Array.from({ length: groups }, () => new Float32Array(x.length))
  for (let i = 0; i < x.length; i += 128) {
    const n = Math.min(128, x.length - i)
    rig.process(x.subarray(i, i + n), outs.map((o) => o.subarray(i, i + n)), n)
  }
  return outs
}
const peaksOf = (x, max = 6) => {
  const n = 32768 // 1.46 Hz bins: sub-bin estimates good to ~0.05 Hz
  return spectralPeaks(spectrum(x, x.length - n - 4800, n), fs / n, { max, rangeDb: 40 }).sort((a, b) => a.f - b.f)
}

const plate = makePlate({ drive: { at: [0, 0], kind: 'shaker' } })
const res = resonances(plate)
const list = Float64Array.from(res, (r) => r.f)

// 1. Snap: a chord's notes land on the plate's resonances, inside their bandwidth, and "moved" is true
{
  const notes = [261.63, 329.63, 392.0]
  const x = chord(fs, { notes, secs: 3 })
  const rig = new PartialRig({ sampleRate: fs })
  rig.setMap({ snap: { list, window: 1200, outside: 'keep' } })
  const [y] = run(rig, x)
  // notes can share a resonance (this small plate's figures are 150–300 Hz apart)
  const want = [...new Set(notes.map((f) => list[nearest(list, f)]))].sort((a, b) => a - b)
  const got = peaksOf(y, want.length)
  const halfBw = want.map((f) => f / plate.Q / 2)
  const inside = got.length === want.length && got.every((p, i) => Math.abs(p.f - want[i]) < halfBw[i])
  report('snap lands inside each resonance', inside, `${notes.join(', ')} Hz → ${got.map((p) => p.f.toFixed(2)).join(', ')} Hz; resonances ${want.map((f, i) => `${f.toFixed(2)} ± ${halfBw[i].toFixed(2)}`).join(', ')}`)
  const trueMoved = notes.reduce((s, f) => s + Math.abs(cents(list[nearest(list, f)], f)), 0) / notes.length
  report('"moved" is the true distance', Math.abs(rig.stats.moved - trueMoved) < 3, `rig says ${rig.stats.moved.toFixed(1)} cents, true ${trueMoved.toFixed(1)} cents (max ${rig.stats.maxMoved.toFixed(0)})`)
  // and it matters: the plate answers the snapped chord, not the sung one
  const level = 0.5 * g0
  const before = steadyCovariance(plate, notes.map((f) => ({ f, a: level * 0.15 })))
  const after = steadyCovariance(plate, notes.map((f) => ({ f: list[nearest(list, f)], a: level * 0.15 })))
  const tr = (c) => c.C.reduce((s, v, i) => (i % (c.K + 1) === 0 ? s + v : s), 0) / g0 / g0
  report('snap wakes the plate', tr(after) > 100 * tr(before), `mean-square acceleration ${tr(before).toExponential(2)} → ${tr(after).toExponential(2)} g² (×${(tr(after) / tr(before)).toFixed(0)})`)
}

// 2. Fold: a 3 kHz tone comes down two octaves into a 300–1200 Hz band
{
  const rig = new PartialRig({ sampleRate: fs })
  rig.setMap({ fold: { lo: 300, hi: 1200 } })
  const [y] = run(rig, tone(fs, { f: 3000, secs: 2 }))
  const p = peaksOf(y, 1)[0]
  report('fold by octaves', Math.abs(p.f - 750) < 0.3 && Math.abs(rig.stats.moved - 2400) < 1, `3000 Hz → ${p.f.toFixed(2)} Hz, moved ${rig.stats.moved.toFixed(0)} cents (two octaves)`)
}

// 3. Plate notes: the sung phrase becomes tones on the ladder, keeping its contour
{
  const ladder = list.filter((f) => f > 250 && f < 2500)
  const rig = new NoteRig({ sampleRate: fs, lo: 200, hi: 360 })
  rig.setLadder(ladder)
  const x = voice(fs)
  const y = new Float32Array(x.length)
  const heard = []
  for (let i = 0; i < x.length; i += 128) {
    const n = Math.min(128, x.length - i)
    rig.process(x.subarray(i, i + n), y.subarray(i, i + n), n)
    const r = rig.stats.ringing
    if (r && heard[heard.length - 1] !== r) heard.push(r)
  }
  const onLadder = heard.every((f) => ladder.includes(f))
  // the phrase goes A3 C4 E4 D4 C4 B3 A3: up, up, down, down, down, down
  const steps = heard.slice(1).map((f, i) => Math.sign(f - heard[i]))
  const contour = steps.join('') === [1, 1, -1, -1, -1, -1].join('')
  report('plate notes keep the contour', onLadder && contour, `${heard.length} notes on the ladder: ${heard.map((f) => f.toFixed(0)).join(' → ')} Hz`)
}

// 3b. Plate notes on three plates: each plate rings its own neighbouring rung, and a new note
//     crossfades into the next over the glide (half-way through, both tones sound, about as loud)
{
  const ladder = list.filter((f) => f > 250 && f < 2500)
  const rig = new NoteRig({ sampleRate: fs, lo: 200, hi: 360, plates: 3 })
  rig.setLadder(ladder)
  rig.glide = 0.6
  // a held A3 that moves to E4 at 1.5 s without a break (a break would make the next note fresh)
  const x = new Float32Array(4 * fs)
  for (let i = 0, ph = 0; i < x.length; i++) {
    ph += (2 * Math.PI * (i < 1.5 * fs ? 220 : 329.63)) / fs
    x[i] = 0.5 * Math.sin(ph) * Math.min(1, i / (0.02 * fs))
  }
  const outs = Array.from({ length: 3 }, () => new Float32Array(x.length))
  let tChange = 0
  let before = null
  for (let i = 0; i < x.length; i += 128) {
    const n = Math.min(128, x.length - i)
    rig.process(
      x.subarray(i, i + n),
      outs.map((o) => o.subarray(i, i + n)),
      n,
    )
    if (!tChange && rig.voices[0].fade < 1) tChange = i / fs
    if (!tChange) before = rig.stats.rungs
  }
  const after = rig.stats.rungs
  const at = (y, t, n = 8192) => spectralPeaks(spectrum(y, Math.round(t * fs - n / 2), n), fs / n, { max: 4, rangeDb: 40 }).sort((a, b) => b.a - a.a)
  const near = (pk, f) => pk.find((q) => Math.abs(q.f - f) < 3)
  const rungs = (fsOf) => fsOf.map((f) => ladder.indexOf(f))
  const distinct = (r) => r.every((k, p) => k >= 0 && (p === 0 || k > r[p - 1]))
  const mids = outs.map((y, p) => {
    const pk = at(y, tChange + 0.3)
    const o = near(pk, before[p])
    const nw = near(pk, after[p])
    return o && nw ? 20 * Math.log10(nw.a / o.a) : NaN
  })
  const settled = outs.every((y, p) => near(at(y, tChange - 0.3).slice(0, 1), before[p]) && near(at(y, tChange + 1.1).slice(0, 1), after[p]))
  const fair = mids.every((d) => Math.abs(d) < 6)
  report(
    'plate notes on three plates: neighbouring rungs, crossfaded',
    distinct(rungs(before)) && distinct(rungs(after)) && settled && fair && tChange > 1.5 && tChange < 1.6,
    `rungs ${rungs(before).join(',')} → ${rungs(after).join(',')} (${before.map((f) => f.toFixed(0)).join(', ')} → ${after.map((f) => f.toFixed(0)).join(', ')} Hz) · half-way the new tone is ${mids.map((d) => `${d >= 0 ? '+' : ''}${d.toFixed(1)}`).join(', ')} dB on the old`,
  )
}

// 3c. Hold each: every figure rests the hold after its crossfade before the next note moves it, so
//     the sung phrase makes fewer figures than it has notes (glide 0.5 s + hold 1 s: 1.5 s apart)
{
  const ladder = list.filter((f) => f > 250 && f < 2500)
  const rig = new NoteRig({ sampleRate: fs, lo: 200, hi: 360, plates: 3 })
  rig.setLadder(ladder)
  rig.glide = 0.5
  rig.hold = 1
  const x = voice(fs)
  const outs = Array.from({ length: 3 }, () => new Float32Array(x.length))
  const at = []
  let moves = 0
  for (let i = 0; i < x.length; i += 128) {
    const n = Math.min(128, x.length - i)
    rig.process(
      x.subarray(i, i + n),
      outs.map((o) => o.subarray(i, i + n)),
      n,
    )
    if (rig.moves !== moves) {
      moves = rig.moves
      at.push(i / fs)
    }
  }
  const gaps = at.slice(1).map((t, k) => t - at[k])
  report('hold each: the figures rest at least the hold', gaps.length > 0 && gaps.every((g) => g >= 1.5 - 0.01) && rig.moves < rig.notes, `${rig.notes} notes heard, ${rig.moves} figures, ${gaps.map((g) => g.toFixed(2)).join(', ')} s apart (a 0.5 s crossfade, then 1 s held)`)
}

// 4. Split by note: three notes with harmonics go to three plates, one note each
{
  const notes = [220, 277.18, 329.63]
  const n = 3 * fs
  const x = new Float32Array(n)
  notes.forEach((f, j) => {
    for (let h = 1; h <= 4; h++) for (let i = 0; i < n; i++) x[i] += (0.12 / h) * Math.sin((2 * Math.PI * f * h * i) / fs + j)
  })
  const rig = new PartialRig({ sampleRate: fs, groups: 3 })
  const outs = run(rig, x, 3)
  const fundamentals = outs.map((o) => peaksOf(o, 4)[0]?.f ?? 0)
  const clean = outs.every((o, g) => {
    const pk = peaksOf(o, 4)
    const f0 = pk[0]?.f
    return pk.every((p) => Math.abs(p.f / f0 - Math.round(p.f / f0)) < 0.02)
  })
  const distinct = new Set(fundamentals.map((f) => Math.round(f))).size === 3
  report('split by note', clean && distinct, `plates hear fundamentals ${fundamentals.map((f) => f.toFixed(1)).join(', ')} Hz, each with only its own harmonics`)
}

// 4b. Each plate its loudest: with Split by band, every plate rings only the loudest partial in its
// band (one clean figure), whatever else sounds there
{
  const parts = [
    [220, 0.1], [330, 0.2], // band 1 (below 500 Hz): 330 is louder
    [700, 0.15], [1100, 0.08], // band 2 (500–1600 Hz): 700
    [2000, 0.05], [2600, 0.12], // band 3 (above 1600 Hz): 2600
  ]
  const n = 3 * fs
  const x = new Float32Array(n)
  parts.forEach(([f, a], j) => {
    for (let i = 0; i < n; i++) x[i] += a * Math.sin((2 * Math.PI * f * i) / fs + j)
  })
  const rig = new PartialRig({ sampleRate: fs, groups: 3 })
  rig.bandCuts = [500, 1600]
  rig.loudest = true
  const outs = run(rig, x, 3)
  const heard = outs.map((o) => peaksOf(o, 6))
  const want = [330, 700, 2600]
  const ok = heard.every((pk, g) => pk.length === 1 && Math.abs(pk[0].f - want[g]) < 1)
  report('each plate its loudest', ok, `plates hear ${heard.map((pk) => pk.map((p) => p.f.toFixed(1)).join('+') || 'nothing').join(' · ')} Hz (the loudest of each band: ${want.join(', ')}; the rest 40 dB down or more)`)
}

// 4c. Four plates take three cuts: Split at's middle cut is its own (xoverMid), half-way in pitch
// when it's unset or outside the other two; and each of the four plates hears only its own band
{
  const d = { split: 'band', plates: 4, xoverLo: 500, xoverMid: 700, xoverHi: 1600 }
  const cut = (o) => crossovers({ ...d, ...o }).map((f) => Math.round(f))
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
  const cutsOk = same(cut({}), [500, 700, 1600]) && same(cut({ xoverMid: 0 }), [500, 894, 1600]) && same(cut({ xoverMid: 2000 }), [500, 894, 1600]) && same(cut({ plates: 3 }), [500, 1600]) && same(cut({ plates: 2 }), [894])
  const parts = [[330, 0.12], [600, 0.12], [1000, 0.12], [2600, 0.12]]
  const n = 3 * fs
  const x = new Float32Array(n)
  parts.forEach(([f, a], j) => {
    for (let i = 0; i < n; i++) x[i] += a * Math.sin((2 * Math.PI * f * i) / fs + j)
  })
  const rig = new PartialRig({ sampleRate: fs, groups: 4 })
  rig.bandCuts = crossovers(d)
  rig.loudest = true
  const heard = run(rig, x, 4).map((o) => peaksOf(o, 6))
  const want = parts.map(([f]) => f)
  const ok = cutsOk && heard.every((pk, g) => pk.length === 1 && Math.abs(pk[0].f - want[g]) < 1)
  report('four plates, three cuts', ok, `cuts ${cut({}).join(', ')} Hz (unset middle ${cut({ xoverMid: 0 })[1]}, two plates ${cut({ plates: 2 })[0]}); plates hear ${heard.map((pk) => pk.map((p) => p.f.toFixed(1)).join('+') || 'nothing').join(' · ')} Hz`)
}

// 5. Split by band: the bands add back up (Linkwitz–Riley), and each band holds its own range
{
  const xo = new Crossover(fs, [250, 2000])
  const x = new Float32Array(fs)
  let s = 5
  for (let i = 0; i < x.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0
    x[i] = (s / 2 ** 32) * 2 - 1
  }
  const bands = [0, 1, 2].map(() => new Float32Array(x.length))
  xo.process(x, bands)
  const sum = new Float32Array(x.length)
  for (const b of bands) for (let i = 0; i < x.length; i++) sum[i] += b[i]
  const n = 8192
  const sx = spectrum(x, 16384, n)
  const ss = spectrum(sum, 16384, n)
  let worst = 0
  // compare smoothed magnitudes over octave bands from 60 Hz to 10 kHz
  for (let f = 60; f < 10000; f *= 2) {
    const k0 = Math.round((f / fs) * n)
    const k1 = Math.round(((2 * f) / fs) * n)
    let a = 0
    let b = 0
    for (let k = k0; k < k1; k++) {
      a += sx[k] ** 2
      b += ss[k] ** 2
    }
    worst = Math.max(worst, Math.abs(10 * Math.log10(b / a)))
  }
  report('bands add back up', worst < 0.5, `worst octave ${worst.toFixed(2)} dB from flat`)
}

// 6. The whole chain on the sung phrase: Bench barely moves the plate; Snap and Plate notes make it ring
{
  const x = voice(fs)
  const runChain = (rig) => {
    const chain = new RigChain({ sampleRate: fs, block: 128 })
    chain.setPlates([{ spec: bankSpec(plate), level: 2, K: 32 }])
    chain.configure({ rig, snapList: list, ladder: list.filter((f) => f > 250 && f < 2500) })
    let total = 0
    let frames = 0
    let moved = 0
    for (let i = 0; i + 128 <= x.length; i += 128) {
      chain.process(x.subarray(i, i + 128), 128)
      if ((i / 128) % 4 === 3) {
        const snap = chain.snapshot()
        const c = snap.plates[0]
        let tr = 0
        for (let k = 0; k < c.K; k++) tr += c.C[k * c.K + k]
        total += tr / g0 / g0
        frames++
        if (snap.stats.moved) moved = Math.max(moved, snap.stats.moved)
      }
    }
    return { v: total / frames, moved }
  }
  const bench = runChain({ pitch: { mode: 'bench' } })
  const snap = runChain({ pitch: { mode: 'snap', window: 400 } })
  const notes = runChain({ pitch: { mode: 'notes', range: { lo: 200, hi: 360 } } })
  report('the chain: snap and plate notes wake the plate', snap.v > 20 * bench.v && notes.v > 20 * bench.v, `mean-square acceleration over the phrase: bench ${bench.v.toExponential(2)}, snap ${snap.v.toExponential(2)} (moved ≤ ${snap.moved.toFixed(0)} cents), plate notes ${notes.v.toExponential(2)} g²`)
}

// 7. Auto level: the amp holds the plate at its target, from a held tone on a resonance (needs a deep
//    cut) to the sung phrase on Plate notes, and never climbs on silence
{
  const target = 4
  const dbOf = (g) => 20 * Math.log10(g / target)
  const drive = (x, rig, secs) => {
    const chain = new RigChain({ sampleRate: fs, block: 128 })
    chain.setPlates([{ spec: bankSpec(plate), level: 6, K: 32, auto: target }])
    chain.configure({ rig, snapList: list, ladder: list.filter((f) => f > 250 && f < 2500) })
    const trace = []
    for (let i = 0; i + 128 <= x.length; i += 128) {
      chain.process(x.subarray(i, i + 128), 128)
      if ((i / 128) % 16 === 15) {
        const p = chain.snapshot().plates[0]
        trace.push({ t: (i + 128) / fs, gamma: p.gamma, gainDb: p.gainDb })
      }
    }
    return trace
  }
  // a held tone dead on a resonance, then 4 s of silence
  const f = list[nearest(list, 480)]
  const x = new Float32Array(12 * fs)
  x.set(tone(fs, { f, secs: 8, amp: 0.3 }))
  const tr = drive(x, { pitch: { mode: 'bench' } })
  const held = tr.filter((s) => s.t > 6 && s.t < 8)
  const worst = Math.max(...held.map((s) => Math.abs(dbOf(s.gamma))))
  const peak = Math.max(...tr.map((s) => s.gamma))
  report('auto level holds a resonance at its target', worst < 1 && peak < 8 * target, `${f.toFixed(1)} Hz tone: ${held.at(-1).gamma.toFixed(2)} g at 8 s (target ${target}, worst ${worst.toFixed(2)} dB over 6–8 s, peak ${peak.toFixed(1)} g), amp at ${held.at(-1).gainDb.toFixed(1)} dB`)
  const quiet = tr.filter((s) => s.t > 8.5)
  const climbed = Math.max(...quiet.map((s) => s.gainDb)) - held.at(-1).gainDb
  report('auto level holds on silence', climbed < 0.01, `over 4 s of silence the amp moved ${climbed.toFixed(3)} dB; the plate rang down to ${quiet.at(-1).gamma.toExponential(1)} g`)
  // the sung phrase on Plate notes: voiced moments sit near the target
  const v = drive(voice(fs), { pitch: { mode: 'notes', range: { lo: 200, hi: 360 } } })
  const voiced = v.filter((s) => s.t > 2 && s.gamma > target / 8).map((s) => dbOf(s.gamma)).sort((a, b) => a - b)
  const med = voiced[Math.floor(voiced.length / 2)]
  report('auto level holds the phrase near its target', Math.abs(med) < 6, `plate notes on the phrase: median ${(target * 10 ** (med / 20)).toFixed(2)} g over ${voiced.length} voiced moments (target ${target}, ${med.toFixed(1)} dB)`)
}

// The bow's moves. A glide paced by the figure: equal steps of the glide change the figure by equal
// amounts (an even glide in pitch does it all half-way); it starts and ends on the two notes.
{
  const shares = (f) => {
    const { re, im } = modalResponse(plate, 2 * Math.PI * f)
    const e = re.map((r, m) => r * r + im[m] * im[m])
    const tr = e.reduce((a, b) => a + b, 0)
    return e.map((x) => x / tr)
  }
  const evenness = (fAt) => {
    let prev = shares(fAt(0))
    const d = []
    for (let j = 1; j <= 24; j++) {
      const e = shares(fAt(j / 24))
      d.push(e.reduce((s, x, m) => s + Math.abs(x - prev[m]), 0) / 2)
      prev = e
    }
    const mean = d.reduce((a, b) => a + b, 0) / d.length
    return Math.max(...d) / mean
  }
  const fa = res[2].f
  const fb = res[3].f
  const path = glidePath(plate, fa, fb)
  const paced = evenness((u) => glideAt(path, u))
  const even = evenness((u) => fa * (fb / fa) ** u)
  const ends = Math.abs(cents(glideAt(path, 0), fa)) < 0.01 && Math.abs(cents(glideAt(path, 1), fb)) < 0.01
  report('a glide changes the figure evenly', ends && paced < 1.5 && even > 1.5 * paced, `${fa.toFixed(1)} → ${fb.toFixed(1)} Hz in 24 steps: the biggest step ${paced.toFixed(2)}× the mean (an even glide in pitch: ${even.toFixed(1)}×)`)
  const db = [0, 0.25, 0.5, 0.75, 1].map((e) => 10 * Math.log10(blendWeight(e) / (1 - blendWeight(e))))
  const want = [-30, -15, 0, 15, 30]
  report('a blend moves evenly in decibels', db.every((x, i) => Math.abs(x - want[i]) < 1e-6), `the second bow against the first: ${db.map((x) => `${x > 0 ? '+' : ''}${x.toFixed(0)}`).join(', ')} dB`)
}

console.log(failed ? `\n${failed} check(s) failed` : '\nthe rig does what it says')
process.exit(failed ? 1 : 0)
