/**
 * The film's sound, mixed offline in the browser: every hit of the score (score.ts) played from its recording
 * (sounds.ts, cut by scripts/sfx.mjs into media/sfx/), a stem per bus, into exactly the film's length. Each hit is set by
 * loudness, not by gain: its recording's loudest 100 ms is measured (K-weighted LUFS, as BS.1770's, over the ear's
 * own window: the standard's 400 ms reads a 40 ms tap 6 dB quieter than it sounds) and turned to the hit's `lufs`, so
 * a tap and a coin keep their level whatever their files' levels. A short real room (the score's `ROOM_IR`)
 * goes on each bus's sends. Then the master: true peaks (4× oversampled) kept under CEILING by a look-ahead limiter that
 * only touches what would go over, its gain applied to every stem, so the stems always sum to the mix. The effects alone
 * aren't loudness-normalised (they stay where they'll sit under the music); with a track's stems (music/engine.ts) the
 * whole is levelled to LOUD first (adapted from the Placeprint film's sound.js).
 */
import { BUSES, RATE, SOUND } from "./sounds"
import type { Sound } from "./sounds"
import { ROOM_IR } from "./score"
import type { Hit } from "./score"

export const CEILING = -1 // dBTP
/** with music, the film's integrated loudness (LUFS): where the social apps play it */
export const LOUD = -15
const TAIL = 0 // the film ends on silence: nothing is rendered past it
const dB = (d: number) => 10 ** (d / 20)
const toDb = (g: number) => 20 * Math.log10(Math.max(g, 1e-12))

export type Stereo = [Float32Array, Float32Array]
export type Mix = {
  /** the stems (the effects' buses, and a track's), levelled as the mix is (they sum to it) */
  stems: Record<string, Stereo>
  mix: Stereo
  /** what the master did and measured */
  peak: number
  lufs: number
  reduced: number
  /** each hit as placed: its sound's loudest moment and the gain it took */
  placed: { id: string; mmax: number; gain: number }[]
}

// --- the recordings, decoded once ---
type Banked = { buf: AudioBuffer; mmax: number }
const BANK = new Map<string, Promise<Banked>>()
function banked(key: string, base: string): Promise<Banked> {
  let p = BANK.get(key)
  if (!p) {
    p = (async () => {
      const r = await fetch(`${base}media/sfx/${key}.flac`)
      if (!r.ok) throw new Error(`no sound ${key} (${r.status}): run node scripts/sfx.mjs`)
      const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: RATE, sampleRate: RATE })
      const buf = await ctx.decodeAudioData(await r.arrayBuffer())
      return { buf, mmax: loudest(buf) }
    })()
    BANK.set(key, p)
  }
  return p
}

// the K-weighting (BS.1770) at 48 kHz: a high shelf for the head, then a high-pass
const K = [
  [[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]],
  [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]],
]
function kWeight(x: Float32Array) {
  const n = x.length
  const y = new Float64Array(n)
  const st = K.map(() => [0, 0, 0, 0])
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
/** a recording's loudest 100 ms, K-weighted LUFS, as it's heard centred (a mono one half to each side: the panner
    splits it equal-power, so its power heard is its own, not twice it) */
function loudest(buf: AudioBuffer) {
  const n = buf.length
  const P = new Float64Array(n)
  const chs = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c))
  for (const x of chs) {
    const k = kWeight(x)
    for (let i = 0; i < n; i++) P[i] += k[i] * k[i]
  }
  const W = Math.round(0.1 * RATE)
  let sum = 0
  let most = 0
  for (let i = 0; i < n; i++) {
    sum += P[i] - (i >= W ? P[i - W] : 0)
    if (sum > most) most = sum
  }
  return -0.691 + 10 * Math.log10(most / W + 1e-20)
}

/** integrated loudness (LUFS, BS.1770: 400 ms blocks every 100 ms, gated at −70 and 10 LU under the rest) */
export function loudness(ch: Float32Array[]) {
  const n = ch[0].length
  const P = new Float64Array(n)
  for (const x of ch) {
    const k = kWeight(x)
    for (let i = 0; i < n; i++) P[i] += k[i] * k[i]
  }
  const cum = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + P[i]
  const W = Math.round(0.4 * RATE)
  const z: number[] = []
  for (let s = 0; s + W <= n; s += Math.round(0.1 * RATE)) z.push((cum[s + W] - cum[s]) / W)
  const L = (v: number) => -0.691 + 10 * Math.log10(v)
  const mean = (xs: number[]) => xs.reduce((p, q) => p + q, 0) / xs.length
  const loud = z.filter((v) => L(v) > -70)
  if (!loud.length) return -Infinity
  const gate = L(mean(loud)) - 10
  return L(mean(loud.filter((v) => L(v) > gate)))
}

// the true peak's between-sample values, 4× (at i + ¼, ½, ¾): a Lanczos-8 kernel
const TAPS = 8
const PHASES = [0.25, 0.5, 0.75].map((f) => {
  const h: number[] = []
  const sinc = (v: number) => (v === 0 ? 1 : Math.sin(Math.PI * v) / (Math.PI * v))
  for (let k = -TAPS + 1; k <= TAPS; k++) h.push(sinc(k - f) * sinc((k - f) / TAPS))
  return h
})
function truePeaks(ch: Float32Array[]) {
  const n = ch[0].length
  const tp = new Float32Array(n)
  for (const x of ch)
    for (let i = 0; i < n; i++) {
      let m = Math.abs(x[i])
      // (only near what could pass the ceiling: between-sample peaks are at most a few dB over the samples)
      if (m > 0.25)
        for (const h of PHASES) {
          let y = 0
          for (let k = 0; k < h.length; k++) {
            const j = Math.min(n - 1, Math.max(0, i + k - TAPS + 1))
            y += x[j] * h[k]
          }
          if (Math.abs(y) > m) m = Math.abs(y)
        }
      if (m > tp[i]) tp[i] = m
    }
  return tp
}
export const truePeakDb = (ch: Float32Array[]) => toDb(truePeaks(ch).reduce((p, q) => Math.max(p, q), 0))

/** a gain under the mix wherever its true peak would pass `ceiling` (dBTP): the least gain needed within LOOK either
    side, averaged over the same (so it eases down before a peak, never lets one through), let back up over RELEASE */
const LOOK = 0.0025
const RELEASE = 0.08
function limiter(tp: Float32Array, ceiling: number) {
  const n = tp.length
  const c = dB(ceiling)
  const need = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const p = Math.max(tp[i], tp[Math.max(0, i - 1)])
    need[i] = p > c ? c / p : 1
  }
  const L = Math.round(LOOK * RATE)
  // the least within ±L of each sample (only round the samples that need any)
  const low = new Float32Array(n).fill(1)
  for (let i = 0; i < n; i++)
    if (need[i] < 1) for (let k = Math.max(0, i - L); k <= Math.min(n - 1, i + L); k++) if (need[i] < low[k]) low[k] = need[i]
  // averaged over ±L (a running sum)
  const ease = new Float32Array(n)
  let s = 0
  for (let k = 0; k <= Math.min(n - 1, L); k++) s += low[k]
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - L)
    const b = Math.min(n - 1, i + L)
    ease[i] = s / (b - a + 1)
    if (i + L + 1 < n) s += low[i + L + 1]
    if (i - L >= 0) s -= low[i - L]
  }
  const r = 1 - Math.exp(-1 / (RELEASE * RATE))
  const gain = new Float32Array(n)
  let v = 1
  for (let i = 0; i < n; i++) {
    v = Math.min(ease[i], v + (1 - v) * r)
    gain[i] = v
  }
  return gain
}

// --- one hit, on a context ---
function biquad(ctx: BaseAudioContext, type: BiquadFilterType, f: number) {
  const b = ctx.createBiquadFilter()
  b.type = type
  b.frequency.value = Math.min(f, RATE * 0.45)
  b.Q.value = Math.SQRT1_2
  return b
}
/** the room on a bus's sends: its recorded response, after a short pre-delay, kept out of the lows and the top */
function room(ctx: BaseAudioContext, ir: AudioBuffer, out: AudioNode) {
  const input = ctx.createGain()
  const pre = ctx.createDelay(1)
  pre.delayTime.value = ROOM_IR.pre
  const conv = ctx.createConvolver()
  conv.buffer = ir
  const level = ctx.createGain()
  level.gain.value = dB(ROOM_IR.db)
  input.connect(pre).connect(conv).connect(biquad(ctx, "highpass", ROOM_IR.low)).connect(biquad(ctx, "lowpass", ROOM_IR.high)).connect(level).connect(out)
  return input
}

/** where a hit starts and stops (film s): its sound's hit lands on `at`, at its rate; cut short `len` after its start */
export function spanOf(h: Hit, s: Sound, duration?: number) {
  const rate = h.rate ?? 1
  const start = h.at - s.hit / rate
  const natural = start + (duration ?? s.cut[1] - s.cut[0]) / rate
  return { start, to: h.len != null ? Math.min(natural, start + h.len) : natural }
}

function place(ctx: BaseAudioContext, h: Hit, s: Sound, b: Banked, out: AudioNode, hall: AudioNode | null) {
  const rate = h.rate ?? 1
  const { start, to } = spanOf(h, s, b.buf.duration)
  const src = ctx.createBufferSource()
  src.buffer = b.buf
  src.playbackRate.value = rate
  let node: AudioNode = src
  for (const [type, f] of [["highpass", h.hp], ["lowpass", h.lp]] as const)
    if (f) {
      const q = biquad(ctx, type, f)
      node.connect(q)
      node = q
    }
  const amp = ctx.createGain()
  const pan = ctx.createStereoPanner()
  node.connect(amp)
  amp.connect(pan)
  pan.connect(out)
  const send = h.send ?? 0
  if (send > 0 && hall) {
    const g = ctx.createGain()
    g.gain.value = send
    pan.connect(g)
    g.connect(hall)
  }
  const gain = dB(h.lufs - b.mmax)
  // its envelope: faded in (if asked), held, faded out over `fadeOut` to its stop
  const a = h.fadeIn ?? 0
  const f = h.fadeOut ?? (h.len != null ? 0.04 : 0)
  const t0 = Math.max(0, start)
  amp.gain.setValueAtTime(a > 0 ? 0 : gain, t0)
  if (a > 0) amp.gain.linearRampToValueAtTime(gain, t0 + a)
  if (f > 0) {
    amp.gain.setValueAtTime(gain, Math.max(t0 + a, to - f))
    amp.gain.linearRampToValueAtTime(0, to)
  }
  const p = Array.isArray(h.pan) ? h.pan : [h.pan ?? 0, h.pan ?? 0]
  pan.pan.setValueAtTime(p[0], t0)
  if (p[1] !== p[0]) pan.pan.linearRampToValueAtTime(p[1], to)
  // (a hit that would start before the film starts is cut in where the film starts)
  src.start(t0, start < 0 ? -start * rate : 0)
  src.stop(to + 0.01)
  return gain
}

/** The film's sound: the score's hits, a stem per bus, mastered */
/** `music`: a track's stems, levelled to LOUD over `span` (where it plays), the effects at their own level beside them */
export async function mixOf(hits: Hit[], length: number, base = "./", onStep?: (done: number, of: number) => void, o: { music?: Record<string, Stereo>; span?: [number, number] } = {}): Promise<Mix> {
  const keys = [...new Set([...hits.map((h) => h.sound), ROOM_IR.key])]
  let done = 0
  const bank = new Map<string, Banked>()
  await Promise.all(
    keys.map(async (k) => {
      bank.set(k, await banked(k, base))
      onStep?.(++done, keys.length)
    }),
  )
  const n = Math.round((length + TAIL) * RATE)
  const placed: Mix["placed"] = []
  const raw: Record<string, Stereo> = {}
  for (const { id: bus } of BUSES) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: n, sampleRate: RATE })
    const out = ctx.createGain()
    out.connect(ctx.destination)
    const hall = room(ctx, bank.get(ROOM_IR.key)!.buf, out)
    for (const h of hits) {
      const s = SOUND.get(h.sound)!
      if ((h.bus ?? s.bus) !== bus) continue
      const b = bank.get(h.sound)!
      placed.push({ id: h.id, mmax: b.mmax, gain: toDb(place(ctx, h, s, b, out, hall)) })
    }
    const r = await ctx.startRendering()
    raw[bus] = [r.getChannelData(0).slice(), r.getChannelData(1).slice()]
  }
  // a track's stems beside the effects', the music levelled to LOUD where it plays
  if (o.music) {
    const ms = Object.entries(o.music).map(([bus, st]) => [`music-${bus}`, [st[0].slice(0, n), st[1].slice(0, n)]] as [string, Stereo])
    const [a, b] = (o.span ?? [0, length]).map((t) => Math.min(n, Math.max(0, Math.round(t * RATE))))
    const alone: Stereo = [new Float32Array(b - a), new Float32Array(b - a)]
    for (const [, st] of ms) for (let c = 0; c < 2; c++) for (let i = a; i < b; i++) alone[c][i - a] += st[c][i]
    const g = dB(LOUD - loudness(alone))
    for (const [id, st] of ms) {
      for (const ch of st) for (let i = 0; i < n; i++) ch[i] *= g
      raw[id] = st
    }
  }
  const ids = Object.keys(raw)
  // the master: the sum, its true peaks under the ceiling (a little under, for the encoder)
  const sum: Stereo = [new Float32Array(n), new Float32Array(n)]
  for (const id of ids) for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) sum[c][i] += raw[id][c][i]
  const under = limiter(truePeaks(sum), CEILING - 0.3)
  let least = 1
  for (let i = 0; i < n; i++) least = Math.min(least, under[i])
  const apply = (ch: Stereo): Stereo => [ch[0].map((v, i) => v * under[i]), ch[1].map((v, i) => v * under[i])]
  const mix = apply(sum)
  const stems = Object.fromEntries(ids.map((id) => [id, apply(raw[id])]))
  return { stems, mix, peak: truePeakDb(mix), lufs: loudness(mix), reduced: -toDb(least), placed }
}

/** a WAV of the channels (PCM, 24-bit) */
export function wav(ch: Float32Array[], bits = 24) {
  const n = ch[0].length
  const C = ch.length
  const B = bits / 8
  const size = n * C * B
  const buf = new ArrayBuffer(44 + size)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, "RIFF")
  v.setUint32(4, 36 + size, true)
  str(8, "WAVE")
  str(12, "fmt ")
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, C, true)
  v.setUint32(24, RATE, true)
  v.setUint32(28, RATE * C * B, true)
  v.setUint16(32, C * B, true)
  v.setUint16(34, bits, true)
  str(36, "data")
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
