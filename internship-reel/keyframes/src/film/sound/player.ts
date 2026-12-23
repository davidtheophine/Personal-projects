/**
 * The mix's stems played on the rig, together, a lane each (heard or not, at once). It plays at 1× only, and the film
 * follows it: time() is the film's time as it's heard now, from the context's clock run on smoothly between its audio
 * blocks (currentTime only moves a block at a time, 16–21 ms, and a read mid-render comes a quantum or two short: so
 * the largest lead of the last 500 ms is kept), less the output's latency (Bluetooth's is a fifth of a second).
 * From the Placeprint film's Player, without its loop.
 */
import { RATE } from "./sounds"
import type { Mix } from "./mix"

export class SoundPlayer {
  ctx: AudioContext | null = null
  bufs: Partial<Record<string, AudioBuffer>> = {}
  heard: Partial<Record<string, boolean>> = {}
  volume = 1
  private src: { sources: AudioBufferSourceNode[]; gains: Partial<Record<string, GainNode>>; fade: GainNode; when: number; from: number } | null = null
  private lead: { s: number; at: number } | null = null

  /** the mix's stems, ready to play (the context is made on the first play: a page may only sound once clicked) */
  load(mix: Mix) {
    this.bufs = {}
    for (const [b, ch] of Object.entries(mix.stems) as [string, [Float32Array, Float32Array]][]) {
      const buf = new AudioBuffer({ numberOfChannels: 2, length: ch[0].length, sampleRate: RATE })
      buf.copyToChannel(ch[0] as Float32Array<ArrayBuffer>, 0)
      buf.copyToChannel(ch[1] as Float32Array<ArrayBuffer>, 1)
      this.bufs[b] = buf
    }
  }
  get ready() {
    return Object.keys(this.bufs).length > 0
  }
  get playing() {
    return !!this.src
  }
  /** a lane heard (on) or not, at once (a few ms' fade, so it never clicks) */
  hear(bus: string, on: boolean) {
    this.heard[bus] = on
    const g = this.src?.gains[bus]
    if (!g || !this.ctx) return
    const now = this.ctx.currentTime
    g.gain.cancelScheduledValues(now)
    g.gain.setValueAtTime(g.gain.value, now)
    g.gain.linearRampToValueAtTime(on ? 1 : 0, now + 0.012)
  }
  private clock() {
    const ctx = this.ctx!
    const ct = ctx.currentTime
    const ts = ctx.state === "running" && ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null
    if (!ts || !(ts.performanceTime! > 0)) return ct
    const p = performance.now()
    const lead = ct - ts.contextTime!
    const L = this.lead
    if (!L || lead > L.s - 1e-7 || p - L.at > 500) this.lead = { s: lead, at: p }
    const since = Math.max(0, (p - ts.performanceTime!) / 1000)
    return Math.min(ct + 0.05, Math.max(ct, ts.contextTime! + this.lead!.s + since))
  }
  /** the film's time as it's heard (null when it isn't playing) */
  time() {
    if (!this.src || !this.ctx) return null
    const heard = this.clock() - (this.ctx.outputLatency || 0)
    return this.src.from + Math.max(0, heard - this.src.when)
  }
  /** play from the film's time t */
  async play(t: number) {
    if (!this.ready) return
    if (!this.ctx) this.ctx = new AudioContext({ sampleRate: RATE, latencyHint: "interactive" })
    if (this.ctx.state !== "running") await this.ctx.resume()
    this.start(Math.max(0, t), this.ctx.currentTime + 0.05)
  }
  private start(from: number, when: number) {
    const ctx = this.ctx!
    this.stop(when)
    const fade = ctx.createGain()
    fade.connect(ctx.destination)
    fade.gain.setValueAtTime(0, when)
    fade.gain.linearRampToValueAtTime(this.volume, when + 0.012)
    const sources: AudioBufferSourceNode[] = []
    const gains: Partial<Record<string, GainNode>> = {}
    for (const [b, buf] of Object.entries(this.bufs) as [string, AudioBuffer][]) {
      if (from >= buf.duration) continue
      const src = ctx.createBufferSource()
      src.buffer = buf
      const g = ctx.createGain()
      g.gain.value = this.heard[b] === false ? 0 : 1
      src.connect(g).connect(fade)
      src.start(when, from)
      sources.push(src)
      gains[b] = g
    }
    this.src = { sources, gains, fade, when, from }
  }
  stop(at: number | null = null) {
    if (!this.src || !this.ctx) return
    const now = Math.max(this.ctx.currentTime, at ?? 0)
    const { fade, sources } = this.src
    fade.gain.cancelScheduledValues(now)
    fade.gain.setValueAtTime(at == null ? fade.gain.value : this.volume, now)
    fade.gain.linearRampToValueAtTime(0, now + 0.015)
    for (const s of sources) s.stop(now + 0.02)
    this.src = null
  }
}
