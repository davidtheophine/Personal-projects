// The film's sound: a track's score (score.js: Chords, Weather from weather.js or Loom from loom.js; all with the same foley
// and air) played from recordings (sounds.js: every note a real instrument, every sound a real one, nothing
// synthesised), offline, into one loop exactly as long as the film.
// Whatever starts before the loop's start (the lead-in to a hit on it) is folded onto its end, and whatever
// rings past its end onto its start, so it loops with no seam. Then it's levelled as a film's track is: to
// LOUD (integrated loudness, ITU-R BS.1770, gated, measured round the loop), its true peaks (4×
// oversampled) under CEILING by a look-ahead limiter that only touches what would go over.
//   make(track)    the loop, levelled: the mix and its stems (each bus alone, levelled as the mix is, so
//                  they sum to it), and what it measured
//   render()       the loop's two channels unlevelled (or one bus of them)
//   clips(track)   every event's clip (where it sounds, on which bus, what it is), for the rig's lanes
//   wav()          a 24-bit WAV, for the export
//   Player         a track's stems played on the film page (the other's at once, from where it is), each
//                  lane heard or not, the picture's clock following
import { LOOP } from './script.js'
import { ALL, TRACKS, score } from './score.js'
import { RATE, SOUNDS, midiOf } from './sounds.js'

export const LOUD = -15 // LUFS, integrated
export const CEILING = -1 // dBTP
export { TRACKS }
/** a track's buses, its stems, in order */
export const busesOf = (track) => {
  const T = ALL.find((x) => x.key === track)
  if (!T) throw new Error(`no track called ${track}`)
  return T.buses.map(([b]) => b)
}
const FOLEY_UNDER = 3 // dB: the paper's peaks kept this far under the ceiling, on their own
const PRE = 1.5 // s rendered before the loop's start (what leads into a hit on it)
const TAIL = 8 // s rendered past its end (what rings on)
// the hall the instruments are in: its recorded impulse response (sounds.js `hall`), heard after a short
// pre-delay, its return kept out of the lows (mud) and the top (hiss), at this level (dB)
const ROOM = { pre: 0.025, low: 180, high: 9000, level: 0 }
const dB = (d) => 10 ** (d / 20)
const toDb = (g) => 20 * Math.log10(g)

// --- the instruments: how loud a note is at a velocity (0..1: momentary LUFS before the master, as the
// recording is heard alone), which recorded layer plays it, how it's let go (s), how much of it goes to the
// hall, where it sits (as an orchestra's seated, seen from the hall), which stem it's on, and where in its
// attack it's heard to start (onset: the fraction of its first peak it's reached there; 0.1 unless said) ---
const strings = { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.55 ? 1 : 2), attack: 0.06, release: 0.45, send: 0.35, bus: 'strings' }
const INST = {
  piano: { lufs: (v) => -38 + 20 * v, layer: (v) => (v < 0.45 ? 1 : v < 0.75 ? 2 : 3), release: 0.3, send: 0.25, pan: 0, bus: 'piano', lp: (v) => 2000 * 2 ** (3 * v) },
  violin: { ...strings, pan: -0.3 },
  viola: { ...strings, pan: -0.1 },
  cello: { ...strings, pan: 0.25 },
  bass: { ...strings, lufs: (v) => -36 + 16 * v, send: 0.25, pan: 0.1 },
  glock: { lufs: (v) => -36 + 16 * v, layer: () => 1, release: 1.2, send: 0.5, pan: 0.15, bus: 'perc' },
  // (Weather's: seated as an orchestra's, seen from the hall: the flutes and clarinets left of the middle,
  // the bassoon right of it, the horns left, the trumpet in the middle, the trombone and tuba right, the
  // timpani at the back, the log drum and the triangle with the percussion, right. A wind's or a brass
  // note speaks over tens of ms: it's heard from about a third of its peak, and that's put on the beat)
  clarinet: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.1, send: 0.32, pan: -0.08, onset: 0.3, bus: 'winds' },
  'clarinet-long': { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.4, send: 0.35, pan: -0.08, onset: 0.3, bus: 'winds' },
  flute: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.12, send: 0.35, pan: -0.18, onset: 0.3, bus: 'winds' },
  'flute-long': { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.08, release: 0.5, send: 0.38, pan: -0.18, onset: 0.3, bus: 'winds' },
  bassoon: { lufs: (v) => -39 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.04, release: 0.35, send: 0.3, pan: 0.12, onset: 0.3, bus: 'winds' },
  horn: { lufs: (v) => -38 + 18 * v, layer: (v) => (v < 0.35 ? 1 : v < 0.65 ? 2 : 3), attack: 0.05, release: 0.6, send: 0.42, pan: -0.3, onset: 0.3, bus: 'brass' },
  trumpet: { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.03, release: 0.35, send: 0.38, pan: 0.04, onset: 0.3, bus: 'brass' },
  trombone: { lufs: (v) => -38 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.04, release: 0.5, send: 0.38, pan: 0.26, onset: 0.3, bus: 'brass' },
  tuba: { lufs: (v) => -37 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.5, send: 0.3, pan: 0.34, onset: 0.3, bus: 'brass' },
  timpani: { lufs: (v) => -37 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 1, send: 0.35, pan: -0.06, bus: 'perc' },
  'timp-roll': { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.05, send: 0.35, pan: -0.06, bus: 'perc' },
  logdrum: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.35 ? 1 : v < 0.65 ? 2 : 3), release: 0.2, send: 0.3, pan: 0.2, bus: 'perc' },
  // (and the rest of what's recorded: the harp across from the violins, soft notes darker as a finger's
  // are; the sections bowed tremolo, seated as they are bowed; a solo violin a little left of the middle;
  // the oboe beside the flutes)
  harp: { lufs: (v) => -40 + 18 * v, layer: () => 1, release: 0.5, send: 0.35, pan: 0.22, bus: 'harp', lp: (v) => 3000 * 2 ** (2 * v) },
  'violin-trem': { ...strings, attack: 0.08, pan: -0.3 },
  'viola-trem': { ...strings, attack: 0.08, pan: -0.1 },
  'cello-trem': { ...strings, attack: 0.08, pan: 0.25 },
  'solo-violin': { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.55 ? 1 : 2), attack: 0.08, release: 0.5, send: 0.4, pan: -0.12, bus: 'solo', onset: 0.3 },
  oboe: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.4, send: 0.35, pan: -0.02, bus: 'winds', onset: 0.3 },
}
const BY_KEY = new Map(SOUNDS.map((s) => [s.key, s]))
const BANK = {}
for (const s of SOUNDS) if (s.inst) (BANK[s.inst] ||= []).push({ key: s.key, layer: s.layer, rr: s.rr || 1, cents: s.cents || 0, midi: midiOf(s.note) })

/** the recording a note's played from: the nearest note recorded (from below if two are as near: it's
 * pitched up), in the layer asked for or the nearest it has, and of its takes the rr-th in turn; and the
 * rate that tunes it to the note */
function sampleFor(inst, note, layer, rr = 1) {
  const all = BANK[inst]
  if (!all) throw new Error(`the score asks for an instrument the film hasn't got: ${inst}`)
  const midi = midiOf(note)
  const far = (s) => Math.abs(s.midi - midi) + (s.midi > midi ? 0.1 : 0)
  const best = Math.min(...all.map(far))
  const near = all.filter((x) => far(x) === best)
  const lay = near.sort((a, b) => Math.abs(a.layer - layer) - Math.abs(b.layer - layer) || b.layer - a.layer)[0].layer
  const takes = near.filter((x) => x.layer === lay).sort((a, b) => a.rr - b.rr)
  const s = takes[(rr - 1) % takes.length]
  return { key: s.key, rate: 2 ** ((midi - s.midi) / 12 - s.cents / 1200) }
}

/** the score's events made playable: each a recording, its rate, its level and the rest (a note played
 * again takes its recording's next take, in the order they sound) */
function plan(events) {
  const turn = new Map()
  const rr = new Array(events.length).fill(1)
  for (const i of events.map((_, k) => k).sort((a, b) => events[a].at - events[b].at)) {
    const e = events[i]
    if (!e.inst) continue
    const k = `${e.inst} ${e.note}`
    turn.set(k, (turn.get(k) || 0) + 1)
    rr[i] = turn.get(k)
  }
  return events.map((raw, i) => {
    const e = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined)) // (so a default stands)
    if (e.inst) {
      const I = INST[e.inst]
      if (!I) throw new Error(`the score asks for an instrument the film hasn't got: ${e.inst}`)
      const vel = e.vel ?? 0.5
      const { key, rate } = sampleFor(e.inst, e.note, e.layer ?? I.layer(vel), e.rr ?? rr[i])
      return { attack: I.attack, release: I.release, send: I.send, pan: I.pan, bus: I.bus, lp: I.lp ? I.lp(vel) : undefined, ...e, key, rate: rate * 2 ** ((e.cents || 0) / 1200), lufs: e.lufs ?? I.lufs(vel), isNote: true }
    }
    const s = BY_KEY.get(e.key)
    if (!s) throw new Error(`the score asks for a sound the film hasn't got: ${e.key}`)
    return { bus: 'foley', ...e, hit: e.hit ?? s.hit ?? (e.offset || 0), rate: 2 ** ((e.cents || 0) / 1200), isNote: false } // (no hit: it starts on its time)
  })
}

// --- the recordings, fetched and decoded once (film/sounds/, made by scripts/film-sounds.mjs) ---
let banked = null
async function bank(keys, onStep) {
  banked ||= new Map()
  const want = keys.filter((k) => !banked.has(k))
  const decoder = new OfflineAudioContext(2, 1, RATE)
  let done = keys.length - want.length
  await Promise.all(
    want.map(async (key) => {
      const r = await fetch(new URL(`./sounds/${key}.flac`, import.meta.url)).catch(() => null)
      // (a missing file comes back as the dev server's page)
      if (!r || !r.ok || /text\/html/.test(r.headers.get('content-type') || '')) throw new Error(`the film's sounds aren't made (no film/sounds/${key}.flac): run node scripts/film-sounds.mjs`)
      const buf = await decoder.decodeAudioData(await r.arrayBuffer())
      const inst = BY_KEY.get(key).inst
      banked.set(key, { buf, ...measure(buf, inst ? 3 : buf.duration, (inst && INST[inst].onset) || 0.1) })
      onStep?.(++done, keys.length)
    }),
  )
  return banked
}

// the K-weighting (BS.1770) at 48 kHz: a high shelf for the head, then a high-pass
const K = [
  [[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]],
  [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]],
]
/** x K-weighted (passes: run over it that many times, a loop played round, and the last kept) */
function kWeight(x, passes = 1) {
  const n = x.length
  const y = new Float64Array(n)
  const st = K.map(() => [0, 0, 0, 0])
  for (let p = 0; p < passes; p++)
    for (let i = 0; i < n; i++) {
      let v = x[i]
      for (let f = 0; f < 2; f++) {
        const [b, a] = K[f]
        const s = st[f]
        const o = b[0] * v + b[1] * s[0] + b[2] * s[1] - a[1] * s[2] - a[2] * s[3]
        s[1] = s[0]
        s[0] = v
        s[3] = s[2]
        s[2] = o
        v = o
      }
      y[i] = v
    }
  return y
}
/** a recording's loudest moment (momentary LUFS, in its first `upto` s: a note's first 3, as notes are
 * played; heard through a centred panner, a mono one half to each side) and its onset (s: where it first
 * reaches `at` of its first 1.5 s' peak) */
function measure(buf, upto, at = 0.1) {
  const n = Math.min(buf.length, Math.round(upto * RATE))
  const chs = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c).subarray(0, n))
  const P = new Float64Array(n) // (a mono one: half its power to each side, so the sum is its own)
  for (const x of chs) {
    const k = kWeight(x)
    for (let i = 0; i < n; i++) P[i] += k[i] * k[i]
  }
  const W = Math.min(n, Math.round(0.4 * RATE))
  let sum = 0
  for (let i = 0; i < W; i++) sum += P[i]
  let most = sum
  for (let i = W; i < n; i++) {
    sum += P[i] - P[i - W]
    if (sum > most) most = sum
  }
  const lead = Math.min(n, Math.round(1.5 * RATE))
  let peak = 0
  for (const x of chs) for (let i = 0; i < lead; i++) peak = Math.max(peak, Math.abs(x[i]))
  let onset = 0
  find: for (let i = 0; i < lead; i++) for (const x of chs) if (Math.abs(x[i]) > at * peak) {
    onset = i / RATE
    break find
  }
  return { mmax: -0.691 + 10 * Math.log10(most / Math.round(0.4 * RATE) + 1e-20), onset }
}

// --- the render ---
/** a track's score played: the loop's two channels (only: one bus of it, a stem; dry: without the hall) */
export async function render({ track = 'chords', only = null, dry = false, onStep } = {}) {
  const events = plan(score(track))
  const sounds = await bank([...new Set([...events.map((e) => e.key), 'hall'])], onStep)
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.round((PRE + LOOP + TAIL) * RATE), sampleRate: RATE })
  const out = ctx.createGain()
  out.connect(ctx.destination)
  const hall = dry ? null : room(ctx, sounds.get('hall').buf, out)
  for (const e of events) if (!only || e.bus === only) place(ctx, e, sounds.get(e.key), out, hall)
  return fold(await ctx.startRendering())
}

function biquad(ctx, type, f) {
  const b = ctx.createBiquadFilter()
  b.type = type
  b.frequency.value = f
  b.Q.value = Math.SQRT1_2
  return b
}
function room(ctx, ir, out) {
  const input = ctx.createGain()
  const pre = ctx.createDelay(1)
  pre.delayTime.value = ROOM.pre
  const conv = ctx.createConvolver()
  conv.buffer = ir
  const level = ctx.createGain()
  level.gain.value = dB(ROOM.level)
  input.connect(pre).connect(conv).connect(biquad(ctx, 'highpass', ROOM.low)).connect(biquad(ctx, 'lowpass', ROOM.high)).connect(level).connect(out)
  return input
}

/**
 * One event, on the context: its recording from where it's cut in (offset), at its rate, its hit (a
 * note's onset, or the sound's own hit) landing on its time, filtered, at its level and pan, faded in
 * (attack), shaped (env: [s from its time, dB]), and let go from its time + dur over its release (left
 * alone, it plays to its recording's end).
 */
function place(ctx, e, s, out, hall) {
  const off = e.offset || 0
  const hit = e.isNote ? s.onset : e.hit
  const t0 = e.at - (hit - off) / e.rate // (film s: when it starts)
  const natural = t0 + (s.buf.duration - off) / e.rate
  const cut = e.dur != null && e.at + e.dur < natural
  const end = cut ? e.at + e.dur : natural
  const r = cut ? (e.release ?? 0.3) : 0
  const stop = end + r
  const src = ctx.createBufferSource()
  src.buffer = s.buf
  src.playbackRate.value = e.rate
  let node = src
  for (const [type, f] of [['highpass', e.hp], ['lowpass', e.lp]])
    if (f) {
      const b = biquad(ctx, type, Math.min(f, RATE * 0.45))
      node.connect(b)
      node = b
    }
  const amp = ctx.createGain()
  const pan = ctx.createStereoPanner()
  node.connect(amp)
  amp.connect(pan)
  pan.connect(out)
  if (e.send && hall) {
    const send = ctx.createGain()
    send.gain.value = e.send
    pan.connect(send)
    send.connect(hall)
  }
  const g = dB(e.lufs - s.mmax + (e.db || 0))
  const curve = gainCurve({ ...e, attack: e.attack ?? (off > 0 ? 0.01 : 0) }, t0, end, r)
  amp.gain.setValueAtTime(g * curve[0][1], curve[0][0] + PRE)
  for (let i = 1; i < curve.length; i++) amp.gain.linearRampToValueAtTime(g * curve[i][1], curve[i][0] + PRE)
  const p = Array.isArray(e.pan) ? e.pan : [e.pan || 0, e.pan || 0]
  pan.pan.setValueAtTime(p[0], t0 + PRE)
  if (p[1] !== p[0]) pan.pan.linearRampToValueAtTime(p[1], end + PRE)
  if (t0 + PRE < 0) throw new Error(`${e.key} at ${e.at} starts ${(-t0).toFixed(2)} s before the loop: more than the ${PRE} s rendered before it`)
  src.start(t0 + PRE, off)
  src.stop(stop + PRE + 0.01)
}
/** an event's gain over time (0..1, at the times it changes): fade in, its shape, its release */
function gainCurve(e, t0, end, r) {
  const a = e.attack || 0
  const env = (e.env || []).map(([t, d]) => [e.at + t, dB(d)]).sort((p, q) => p[0] - q[0])
  const shape = (t) => {
    if (!env.length) return 1
    if (t <= env[0][0]) return env[0][1]
    for (let i = 1; i < env.length; i++)
      if (t <= env[i][0]) {
        const [t1, v1] = env[i - 1]
        const [t2, v2] = env[i]
        return v1 + ((v2 - v1) * (t - t1)) / (t2 - t1)
      }
    return env[env.length - 1][1]
  }
  // (let go along an exponential, nearly: to 0.4 in the first 30% of the release, then to nothing)
  const go = (t) => (r <= 0 || t <= end ? 1 : t >= end + r ? 0 : t <= end + 0.3 * r ? 1 - (0.6 * (t - end)) / (0.3 * r) : 0.4 * (1 - (t - end - 0.3 * r) / (0.7 * r)))
  const come = (t) => (a > 0 ? Math.min(1, Math.max(0, (t - t0) / a)) : 1)
  const stop = end + r
  const keys = new Set([t0, stop, end])
  if (a > 0) keys.add(t0 + a)
  if (r > 0) keys.add(end + 0.3 * r)
  for (const [t] of env) keys.add(t)
  return [...keys]
    .filter((t) => t >= t0 && t <= stop)
    .sort((p, q) => p - q)
    .map((t) => [t, come(t) * shape(t) * go(t)])
}

/** the render folded onto the loop: every moment summed with the ones a loop before and after it */
function fold(buf) {
  const n = Math.round(LOOP * RATE)
  const pre = Math.round(PRE * RATE)
  return [0, 1].map((c) => {
    const x = buf.getChannelData(c)
    const y = new Float32Array(n)
    for (let i = 0; i < x.length; i++) y[(((i - pre) % n) + n) % n] += x[i]
    return y
  })
}
export const scale = (ch, g) => ch.map((x) => x.map((v) => v * g))

// --- levelling ---
/** integrated loudness (LUFS, BS.1770: K-weighted, 400 ms blocks every 100 ms, gated at −70 and at 10 LU
 * under the rest), measured round the loop: its filters run round it twice and its blocks wrap its end */
export function loudness(ch) {
  const n = ch[0].length
  const P = new Float64Array(n)
  for (const x of ch) {
    const k = kWeight(x, 2)
    for (let i = 0; i < n; i++) P[i] += k[i] * k[i]
  }
  const cum = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + P[i]
  const W = Math.round(0.4 * RATE)
  const sum = (s) => (s + W <= n ? cum[s + W] - cum[s] : cum[n] - cum[s] + cum[s + W - n])
  const z = []
  for (let s = 0; s < n; s += Math.round(0.1 * RATE)) z.push(sum(s) / W)
  const L = (v) => -0.691 + 10 * Math.log10(v)
  const mean = (xs) => xs.reduce((p, q) => p + q, 0) / xs.length
  const loud = z.filter((v) => L(v) > -70)
  if (!loud.length) return -Infinity
  const gate = L(mean(loud)) - 10
  return L(mean(loud.filter((v) => L(v) > gate)))
}

// the true peak's between-sample values, 4× (at i + ¼, ½, ¾): a Lanczos-8 kernel
const TAPS = 8
const PHASES = [0.25, 0.5, 0.75].map((f) => {
  const h = []
  for (let k = -TAPS + 1; k <= TAPS; k++) {
    const x = k - f
    const sinc = (v) => (v === 0 ? 1 : Math.sin(Math.PI * v) / (Math.PI * v))
    h.push(sinc(x) * sinc(x / TAPS))
  }
  return h
})
/** each sample's true peak: the most |x| over the channels, at it and the three points after it, round the loop */
function truePeaks(ch) {
  const n = ch[0].length
  const tp = new Float32Array(n)
  for (const x of ch)
    for (let i = 0; i < n; i++) {
      let m = Math.abs(x[i])
      for (const h of PHASES) {
        let y = 0
        for (let k = 0; k < h.length; k++) {
          let j = i + k - TAPS + 1
          if (j < 0) j += n
          else if (j >= n) j -= n
          y += x[j] * h[k]
        }
        if (Math.abs(y) > m) m = Math.abs(y)
      }
      if (m > tp[i]) tp[i] = m
    }
  return tp
}
export const truePeakDb = (ch) => toDb(truePeaks(ch).reduce((p, q) => Math.max(p, q), 0))

/**
 * The loop times g (tp: its true peaks), with a gain under it wherever its true peak would pass the ceiling (dBTP): the gain
 * each sample needs, the least of it within LOOK either side, averaged over the same (so it eases down
 * before a peak and never lets one through), then let back up over RELEASE; all round the loop, so its
 * start knows its end. most: the most it takes off (dB).
 */
const LOOK = 0.0025
const RELEASE = 0.08
function limit(ch, tp, g, ceiling) {
  const n = ch[0].length
  const c = dB(ceiling)
  const need = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = g * Math.max(tp[i], tp[(i + n - 1) % n])
    need[i] = p > c ? c / p : 1
  }
  const L = Math.round(LOOK * RATE)
  // the least within ±L (a running minimum, round the loop: m runs from L before its start to L past its end)
  const at = (m) => need[((m % n) + n) % n]
  const low = new Float32Array(n)
  const dq = new Int32Array(n + 2 * L + 1)
  let h = 0
  let t = 0
  for (let m = -L; m < n + L; m++) {
    const v = at(m)
    while (t > h && at(dq[t - 1]) >= v) t--
    dq[t++] = m
    const i = m - L
    if (i < 0) continue
    while (dq[h] < i - L) h++
    low[i] = at(dq[h])
  }
  // averaged over ±L
  const ease = new Float32Array(n)
  let sum = 0
  for (let k = -L; k <= L; k++) sum += low[(k + n) % n]
  for (let i = 0; i < n; i++) {
    ease[i] = sum / (2 * L + 1)
    sum += low[(i + L + 1) % n] - low[(i - L + n) % n]
  }
  // let back up (twice round, so the start carries what the end left)
  const k = 1 - Math.exp(-1 / (RELEASE * RATE))
  const gain = new Float32Array(n)
  let v = 1
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < n; i++) {
      v = Math.min(ease[i], v + (1 - v) * k)
      gain[i] = v
    }
  let most = 1
  for (let i = 0; i < n; i++) most = Math.min(most, gain[i])
  return { out: ch.map((x) => x.map((s, i) => s * g * gain[i])), gain, most: -toDb(most) }
}

/** the loop levelled: to LOUD, its true peaks under CEILING. gain: what it was turned up by (a factor),
 * and under: the limiter's gain at each sample */
export function master(ch) {
  const tp = truePeaks(ch)
  let g = dB(LOUD - loudness(ch))
  let lim = null
  for (let k = 0; k < 4; k++) {
    lim = limit(ch, tp, g, CEILING - 0.15) // (a little under, for the encoder)
    const l = loudness(lim.out)
    if (Math.abs(l - LOUD) < 0.03) break
    g *= dB(LOUD - l)
  }
  return { out: lim.out, gain: g, under: lim.gain, lufs: loudness(lim.out), peak: truePeakDb(lim.out), reduced: lim.most }
}

/** a track's loop made: each bus rendered alone, the mix their sum levelled, and each stem levelled by the
 * same gain (so muting one leaves exactly the rest of the mix) */
export async function make(track = 'chords', onStep) {
  const BUSES = busesOf(track)
  const stray = [...new Set(plan(score(track)).map((e) => e.bus))].filter((b) => !BUSES.includes(b))
  if (stray.length) throw new Error(`${track} plays on buses it doesn't list (${stray.join(', ')}): add them to its buses`)
  const raw = {}
  for (const b of BUSES) raw[b] = await render({ track, only: b, onStep })
  const n = raw[BUSES[0]][0].length
  const sum = () =>
    [0, 1].map((c) => {
      const y = new Float32Array(n)
      for (const b of BUSES) {
        const x = raw[b][c]
        for (let i = 0; i < n; i++) y[i] += x[i]
      }
      return y
    })
  // the paper's own peaks shaved first, on its own bus (they're sharp: left to the master, the whole mix
  // would duck at every cut)
  const g0 = dB(LOUD - loudness(sum()))
  const shaved = limit(raw.foley, truePeaks(raw.foley), g0, CEILING - FOLEY_UNDER)
  raw.foley = scale(shaved.out, 1 / g0)
  const m = master(sum())
  const stems = Object.fromEntries(BUSES.map((b) => [b, raw[b].map((x) => x.map((v, i) => v * m.gain * m.under[i]))]))
  return { mix: m.out, stems, lufs: m.lufs, peak: m.peak, gain: toDb(m.gain), reduced: m.reduced, shaved: shaved.most }
}

// what each recording's called on the rig
const NAMES = { turn: 'Page turned', sheet: 'Sheet turned', card: 'Card flicked', drum: 'Bass drum', swell: 'Cymbal rolled', 'swell-short': 'Cymbal rolled', bowed: 'Cymbal bowed', gong: 'Gong', grains: 'Sand', gust: 'Gust', breeze: 'Breeze', harp: 'Wind harp', slide: 'Paper slid', slip: 'Envelope slid', stamp: 'Stamp', close: 'Book closed', swish: 'Swish', woosh: 'Woosh', 'low-woosh': 'Low woosh', tri: 'Triangle', 'tri-roll': 'Triangle rolled' }
const INSTRUMENT = { piano: 'Piano', violin: 'Violins', viola: 'Violas', cello: 'Cellos', bass: 'Double bass', glock: 'Glockenspiel', clarinet: 'Clarinet', 'clarinet-long': 'Clarinet', flute: 'Flute', 'flute-long': 'Flute', bassoon: 'Bassoon', horn: 'Horn', trumpet: 'Trumpet, muted', trombone: 'Trombone', tuba: 'Tuba', timpani: 'Timpani', 'timp-roll': 'Timpani rolled', logdrum: 'Log drum', harp: 'Harp', 'violin-trem': 'Violins tremolo', 'viola-trem': 'Violas tremolo', 'cello-trem': 'Cellos tremolo', 'solo-violin': 'Solo violin', oboe: 'Oboe' }
/**
 * Every event as a clip: its bus, what it is (name), its note (midi) if it's one, when it's heard from and
 * to (s; its hit at `at`), its key and its index in the score. Lengths from the manifest (and the measured
 * onsets, once the recordings are in).
 */
export function clips(track = 'chords') {
  return plan(score(track)).map((e, i) => {
    const m = BY_KEY.get(e.key)
    const s = banked && banked.get(e.key)
    const len = s ? s.buf.duration : m.cut ? m.cut[1] - m.cut[0] : m.len || 1
    const off = e.offset || 0
    const hit = e.isNote ? (s ? s.onset : 0) : e.hit
    const t0 = e.at - (hit - off) / e.rate
    const natural = t0 + (len - off) / e.rate
    const to = e.dur != null && e.at + e.dur < natural ? e.at + e.dur + (e.release ?? 0.3) : natural
    const kind = e.key.replace(/-(\d+|pp|mp|mf|ff|fff)$/, '')
    const name = e.isNote ? `${INSTRUMENT[e.inst]} ${e.note}` : NAMES[e.key] || NAMES[kind] || e.key
    return { i, bus: e.bus, name, midi: e.isNote ? midiOf(e.note) : null, at: e.at, from: t0, to, key: e.key, inst: e.inst || null }
  })
}

// --- out ---
/** a WAV of the channels (PCM, 24-bit) */
export function wav(ch, bits = 24) {
  const n = ch[0].length
  const C = ch.length
  const B = bits / 8
  const size = n * C * B
  const buf = new ArrayBuffer(44 + size)
  const v = new DataView(buf)
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + size, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, C, true)
  v.setUint32(24, RATE, true)
  v.setUint32(28, RATE * C * B, true)
  v.setUint16(32, C * B, true)
  v.setUint16(34, bits, true)
  str(36, 'data')
  v.setUint32(40, size, true)
  const top = 2 ** (bits - 1) - 1
  let o = 44
  for (let i = 0; i < n; i++)
    for (let c = 0; c < C; c++) {
      const s = Math.max(-top - 1, Math.min(top, Math.round(ch[c][i] * top)))
      if (bits === 24) {
        v.setUint8(o, s & 255)
        v.setUint8(o + 1, (s >> 8) & 255)
        v.setUint8(o + 2, (s >> 16) & 255)
      } else v.setInt16(o, s, true)
      o += B
    }
  return new Uint8Array(buf)
}

/**
 * The stems played on the page, together, a lane each (heard or not, at once), of one track or the other
 * (switched as it plays: the other track's from the same moment, crossed in a few ms). It plays at 1×
 * only, and the film follows it: time() is the film's time as it's heard now, from the context's clock run
 * on smoothly between its audio blocks (it only moves a block at a time, 16–21 ms) less the output's
 * latency (Bluetooth's is a fifth of a second).
 */
export class Player {
  constructor(ctx = null) {
    this.ctx = ctx // (it can load before there's a context: a page may only sound once it's clicked)
    this.tracks = {} // track → its stems, as buffers
    this.track = null
    this.lanes = {} // bus → heard (a bus not in it is)
    this.src = null
    this.lead = null
  }
  /** a track's stems ({ bus: [L, R] }) */
  load(track, stems) {
    const bufs = {}
    for (const [b, ch] of Object.entries(stems)) {
      const buf = new AudioBuffer({ numberOfChannels: 2, length: ch[0].length, sampleRate: RATE })
      buf.copyToChannel(ch[0], 0)
      buf.copyToChannel(ch[1], 1)
      bufs[b] = buf
    }
    this.tracks[track] = bufs
    if (!this.track) this.track = track
  }
  /** the track to play: if it's playing, the other's taken up from the same moment */
  use(track) {
    if (track === this.track) return
    this.track = track
    if (!this.src || !this.tracks[track]) return
    const when = this.ctx.currentTime + 0.05
    this.start((this.src.from + (when - this.src.when)) % LOOP, when)
  }
  /** a lane heard (on) or not */
  hear(bus, on) {
    this.lanes[bus] = on
    const g = this.src && this.src.gains[bus]
    if (!g) return
    const now = this.ctx.currentTime
    g.gain.cancelScheduledValues(now)
    g.gain.setValueAtTime(g.gain.value, now)
    g.gain.linearRampToValueAtTime(on ? 1 : 0, now + 0.012)
  }
  clock() {
    const ctx = this.ctx
    const ct = ctx.currentTime
    const ts = ctx.state === 'running' && ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null
    if (!ts || !(ts.performanceTime > 0)) return ct
    // (a read while a block renders comes a quantum or two short: keep the largest lead of the last 500 ms)
    const p = performance.now()
    const lead = ct - ts.contextTime
    const L = this.lead
    if (!L || lead > L.s - 1e-7 || p - L.at > 500) this.lead = { s: lead, at: p }
    const since = Math.max(0, (p - ts.performanceTime) / 1000)
    return Math.min(ct + 0.05, Math.max(ct, ts.contextTime + this.lead.s + since))
  }
  /** the film's time as it's heard (null when it isn't playing) */
  time() {
    if (!this.src) return null
    const heard = this.clock() - (this.ctx.outputLatency || 0)
    return (this.src.from + Math.max(0, heard - this.src.when)) % LOOP
  }
  /** play from the film's time t (a fade of a few ms, so it never clicks) */
  play(t) {
    if (!this.ctx) return
    this.start(((t % LOOP) + LOOP) % LOOP, this.ctx.currentTime + 0.05)
  }
  // (the track's stems from `from` (s of the loop), at the context's `when`; what was playing let go there)
  start(from, when) {
    const bufs = this.tracks[this.track]
    if (!bufs || !this.ctx) return
    this.stop(when)
    const ctx = this.ctx
    const fade = ctx.createGain()
    fade.connect(ctx.destination)
    fade.gain.setValueAtTime(0, when)
    fade.gain.linearRampToValueAtTime(1, when + 0.012)
    const sources = []
    const gains = {}
    for (const [b, buf] of Object.entries(bufs)) {
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const g = ctx.createGain()
      g.gain.value = this.lanes[b] === false ? 0 : 1
      src.connect(g).connect(fade)
      src.start(when, from)
      sources.push(src)
      gains[b] = g
    }
    this.src = { sources, gains, fade, when, from }
  }
  stop(at = null) {
    if (!this.src) return
    const now = Math.max(this.ctx.currentTime, at ?? 0)
    const { fade, sources } = this.src
    fade.gain.cancelScheduledValues(now)
    fade.gain.setValueAtTime(at == null ? fade.gain.value : 1, now)
    fade.gain.linearRampToValueAtTime(0, now + 0.015)
    for (const src of sources) src.stop(now + 0.02)
    this.src = null
  }
}
