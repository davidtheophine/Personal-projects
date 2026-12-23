/**
 * The music, played offline in the browser: a track's events (notes on its instruments, or sounds by key) each
 * played from the nearest recorded note at the rate that tunes it, its onset on its time, set by loudness at its
 * velocity, let go over its release, a stem per bus with the hall on its sends. Ported from the Placeprint film's
 * sound.js (its plan, sampleFor, measure, place, gainCurve), without its loop. The master is mix.ts's: the music's
 * stems go in with the effects', levelled and limited together.
 */
import type { Stereo } from "../sound/mix"
import { INST, midiOf, RATE, SOUNDS } from "./bank.js"
import type { MusicSound } from "./bank.js"

/** One thing a track plays: a note on an instrument, or a sound by its key */
export type MusicEvent = {
  /** film s: where its onset (a note's) or its hit (a sound's) lands */
  at: number
  inst?: string
  note?: string
  key?: string
  /** 0 … 1 */
  vel?: number
  /** held this long (s), then let go over its release; else it rings out */
  dur?: number
  layer?: number
  rr?: number
  cents?: number
  /** its level, instead of its velocity's */
  lufs?: number
  /** a nudge on its level (dB) */
  db?: number
  pan?: number | [number, number]
  send?: number
  bus?: string
  hp?: number
  lp?: number
  attack?: number
  release?: number
  /** its level's shape: [s from `at`, dB] */
  env?: [number, number][]
  /** s cut into its recording */
  offset?: number
}

const HALL = { key: "hall", pre: 0.025, low: 180, high: 9000, db: 0 }
const dB = (d: number) => 10 ** (d / 20)
const BY_KEY = new Map(SOUNDS.map((s) => [s.key, s]))
type Take = { key: string; layer: number; rr: number; cents: number; midi: number }
const BANK: Record<string, Take[]> = {}
for (const s of SOUNDS) if (s.inst) (BANK[s.inst] ||= []).push({ key: s.key, layer: s.layer ?? 1, rr: s.rr ?? 1, cents: s.cents ?? 0, midi: midiOf(s.note!) })

/** the recording a note's played from: the nearest note recorded (from below if two are as near: it's pitched up),
    in the layer asked for or the nearest it has, its rr-th take in turn; and the rate that tunes it to the note */
function sampleFor(inst: string, note: string, layer: number, rr = 1) {
  const all = BANK[inst]
  if (!all) throw new Error(`the track asks for an instrument there isn't: ${inst}`)
  const midi = midiOf(note)
  const far = (s: Take) => Math.abs(s.midi - midi) + (s.midi > midi ? 0.1 : 0)
  const best = Math.min(...all.map(far))
  const near = all.filter((x) => far(x) === best)
  const lay = near.sort((a, b) => Math.abs(a.layer - layer) - Math.abs(b.layer - layer) || b.layer - a.layer)[0].layer
  const takes = near.filter((x) => x.layer === lay).sort((a, b) => a.rr - b.rr)
  const s = takes[(rr - 1) % takes.length]
  return { key: s.key, rate: 2 ** ((midi - s.midi) / 12 - s.cents / 1200) }
}

type Planned = MusicEvent & { key: string; rate: number; lufs: number; isNote: boolean; bus: string }
/** the events made playable: each a recording, its rate, its level (a note played again takes its next take) */
function plan(events: MusicEvent[]): Planned[] {
  const turn = new Map<string, number>()
  const rr = new Array(events.length).fill(1)
  for (const i of events.map((_, k) => k).sort((a, b) => events[a].at - events[b].at)) {
    const e = events[i]
    if (!e.inst) continue
    const k = `${e.inst} ${e.note}`
    turn.set(k, (turn.get(k) || 0) + 1)
    rr[i] = turn.get(k)
  }
  return events.map((raw, i) => {
    const e = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined)) as MusicEvent // (so a default stands)
    if (e.inst) {
      const I = INST[e.inst]
      if (!I) throw new Error(`the track asks for an instrument there isn't: ${e.inst}`)
      const vel = e.vel ?? 0.5
      const { key, rate } = sampleFor(e.inst, e.note!, e.layer ?? I.layer(vel), e.rr ?? rr[i])
      return { attack: I.attack, release: I.release, send: I.send, pan: I.pan, bus: I.bus, lp: I.lp ? I.lp(vel) : undefined, ...e, key, rate: rate * 2 ** ((e.cents || 0) / 1200), lufs: e.lufs ?? I.lufs(vel), isNote: true }
    }
    if (!e.key || !BY_KEY.has(e.key)) throw new Error(`the track asks for a sound there isn't: ${e.key}`)
    return { bus: "perc", ...e, key: e.key, rate: 2 ** ((e.cents || 0) / 1200), lufs: e.lufs ?? -30, isNote: false }
  })
}

// --- the recordings, decoded once ---
type Banked = { buf: AudioBuffer; mmax: number; onset: number }
const DECODED = new Map<string, Promise<Banked>>()
function banked(s: MusicSound, base: string): Promise<Banked> {
  let p = DECODED.get(s.key)
  if (!p) {
    p = (async () => {
      const r = await fetch(`${base}media/music/${s.key}.flac`)
      if (!r.ok || /text\/html/.test(r.headers.get("content-type") || "")) throw new Error(`no recording ${s.key}: run node scripts/music-bank.mjs`)
      const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: RATE, sampleRate: RATE })
      const buf = await ctx.decodeAudioData(await r.arrayBuffer())
      return { buf, ...measure(buf, s.inst ? 3 : buf.duration, (s.inst && INST[s.inst].onset) || 0.1) }
    })()
    DECODED.set(s.key, p)
  }
  return p
}

// the K-weighting (BS.1770) at 48 kHz
const K = [
  [[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]],
  [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]],
]
function kWeight(x: Float32Array) {
  const y = new Float64Array(x.length)
  const st = K.map(() => [0, 0, 0, 0])
  for (let i = 0; i < x.length; i++) {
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
/** a recording's loudest 400 ms in its first `upto` s (K-weighted LUFS, heard centred: a mono one's power its own),
    and its onset (s: where it first reaches `at` of its first 1.5 s' peak) */
function measure(buf: AudioBuffer, upto: number, at = 0.1) {
  const n = Math.min(buf.length, Math.round(upto * RATE))
  const chs = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c).subarray(0, n))
  const P = new Float64Array(n)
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
  find: for (let i = 0; i < lead; i++)
    for (const x of chs)
      if (Math.abs(x[i]) > at * peak) {
        onset = i / RATE
        break find
      }
  return { mmax: -0.691 + 10 * Math.log10(most / Math.round(0.4 * RATE) + 1e-20), onset }
}

function biquad(ctx: BaseAudioContext, type: BiquadFilterType, f: number) {
  const q = ctx.createBiquadFilter()
  q.type = type
  q.frequency.value = Math.min(f, RATE * 0.45)
  q.Q.value = Math.SQRT1_2
  return q
}
function hall(ctx: BaseAudioContext, ir: AudioBuffer, out: AudioNode) {
  const input = ctx.createGain()
  const pre = ctx.createDelay(1)
  pre.delayTime.value = HALL.pre
  const conv = ctx.createConvolver()
  conv.normalize = true
  conv.buffer = ir
  const level = ctx.createGain()
  level.gain.value = dB(HALL.db)
  input.connect(pre).connect(conv).connect(biquad(ctx, "highpass", HALL.low)).connect(biquad(ctx, "lowpass", HALL.high)).connect(level).connect(out)
  return input
}

/** an event's gain over time (0 … 1, at the times it changes): fade in, its shape, its release */
function gainCurve(e: Planned, t0: number, end: number, r: number) {
  const a = e.attack || 0
  const env = (e.env || []).map(([t, d]) => [e.at + t, dB(d)] as [number, number]).sort((p, q) => p[0] - q[0])
  const shape = (t: number) => {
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
  const go = (t: number) => (r <= 0 || t <= end ? 1 : t >= end + r ? 0 : t <= end + 0.3 * r ? 1 - (0.6 * (t - end)) / (0.3 * r) : 0.4 * (1 - (t - end - 0.3 * r) / (0.7 * r)))
  const come = (t: number) => (a > 0 ? Math.min(1, Math.max(0, (t - t0) / a)) : 1)
  const stop = end + r
  const keys = new Set([t0, stop, end])
  if (a > 0) keys.add(t0 + a)
  if (r > 0) keys.add(end + 0.3 * r)
  for (const [t] of env) keys.add(t)
  return [...keys]
    .filter((t) => t >= t0 && t <= stop)
    .sort((p, q) => p - q)
    .map((t) => [t, come(t) * shape(t) * go(t)] as [number, number])
}

/** one event on the context: from its recording, at its rate, its onset (a note's) or hit on its time, filtered, at
    its level and pan, faded in, shaped, let go (left alone, it plays to its recording's end) */
function place(ctx: BaseAudioContext, e: Planned, s: Banked & { hit?: number }, out: AudioNode, room: AudioNode | null) {
  const off = e.offset || 0
  const hit = e.isNote ? s.onset : (s.hit ?? s.onset)
  const t0 = e.at - (hit - off) / e.rate
  const natural = t0 + (s.buf.duration - off) / e.rate
  const cut = e.dur != null && e.at + e.dur < natural
  const end = cut ? e.at + e.dur! : natural
  const r = cut ? (e.release ?? 0.3) : 0
  const stop = end + r
  if (stop <= 0) return
  const src = ctx.createBufferSource()
  src.buffer = s.buf
  src.playbackRate.value = e.rate
  let node: AudioNode = src
  for (const [type, f] of [["highpass", e.hp], ["lowpass", e.lp]] as const)
    if (f) {
      const b = biquad(ctx, type, f)
      node.connect(b)
      node = b
    }
  const amp = ctx.createGain()
  const pan = ctx.createStereoPanner()
  node.connect(amp)
  amp.connect(pan)
  pan.connect(out)
  if (e.send && room) {
    const g = ctx.createGain()
    g.gain.value = e.send
    pan.connect(g)
    g.connect(room)
  }
  const g = dB(e.lufs - s.mmax + (e.db || 0))
  const curve = gainCurve({ ...e, attack: e.attack ?? (off > 0 ? 0.01 : 0) }, t0, end, r)
  const at = (t: number) => Math.max(0, t)
  amp.gain.setValueAtTime(g * curve[0][1], at(curve[0][0]))
  for (let i = 1; i < curve.length; i++) amp.gain.linearRampToValueAtTime(g * curve[i][1], at(curve[i][0]))
  const p = Array.isArray(e.pan) ? e.pan : [e.pan || 0, e.pan || 0]
  pan.pan.setValueAtTime(p[0], at(t0))
  if (p[1] !== p[0]) pan.pan.linearRampToValueAtTime(p[1], at(end))
  // (one that would start before the film starts is cut in where it starts)
  src.start(at(t0), off + (t0 < 0 ? -t0 * e.rate : 0))
  src.stop(stop + 0.01)
}

/** What a track asked for that isn't recorded yet (an instrument still being sourced): skipped, and said */
export const missing = new Set<string>()
const known = (e: MusicEvent) => {
  const ok = e.inst ? !!INST[e.inst] && !!BANK[e.inst] : !!e.key && BY_KEY.has(e.key)
  if (!ok) missing.add(e.inst ?? e.key ?? "?")
  return ok
}

/** A track's events played: a stem per bus, into exactly `length` s (what rings past the film's end is cut) */
export async function renderMusic(events: MusicEvent[], length: number, base = "./", onStep?: (done: number, of: number) => void): Promise<Record<string, Stereo>> {
  missing.clear()
  const planned = plan(events.filter((e) => e.at < length && known(e)))
  if (missing.size) console.warn(`[music] not recorded yet, skipped: ${[...missing].join(", ")}`)
  const keys = [...new Set([...planned.map((e) => e.key), HALL.key])]
  let done = 0
  const bank = new Map<string, Banked & { hit?: number }>()
  await Promise.all(
    keys.map(async (k) => {
      const s = BY_KEY.get(k)!
      bank.set(k, { ...(await banked(s, base)), hit: s.inst ? undefined : s.hit })
      onStep?.(++done, keys.length)
    }),
  )
  const n = Math.round(length * RATE)
  const stems: Record<string, Stereo> = {}
  for (const bus of [...new Set(planned.map((e) => e.bus))]) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: n, sampleRate: RATE })
    const out = ctx.createGain()
    out.connect(ctx.destination)
    const room = hall(ctx, bank.get(HALL.key)!.buf, out)
    for (const e of planned) if (e.bus === bus) place(ctx, e, bank.get(e.key)!, out, room)
    const r = await ctx.startRendering()
    stems[bus] = [r.getChannelData(0).slice(), r.getChannelData(1).slice()]
  }
  return stems
}
