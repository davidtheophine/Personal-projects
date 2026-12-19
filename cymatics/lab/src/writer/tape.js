// The tape on the main thread: a roll's sound through the writer-tape worklet, on the session's
// AudioContext. Playing, the film's position comes from it; scrubbing, it follows the film.
//
//   const tape = await Tape.create(ctx)
//   tape.load(audioBuffer, end?)   its sound, up to `end` (s) if given: a roll's sound ends with its
//                           film (a file stopped partway keeps all its bytes, but plays to its end)
//   tape.play(at?)          from at (seconds), or where it is
//   tape.pause()
//   tape.seek(t)            there at once, silently (playing on from there, or held)
//   tape.scrubTo(t)         while the film is dragged: the sound follows it, at the hand's speed
//   tape.release(playing, at)   let go: spin back up to speed (0.25 s), or settle at `at` (s) and
//                           stay stopped there
//   tape.position           seconds, extrapolated between the worklet's reports on the audio clock
//                           run on smoothly between its steps (clock.js)
//   tape.onEnd(fn)
//   tape.seq                the last message sent; a report from before it is ignored (it may still
//                           say ended after play() has started it again)
import { AudioClock } from './clock.js'
import workletUrl from './tape-worklet.js?worker&url'

const loaded = new WeakSet()

export class Tape {
  static async create(ctx) {
    if (!loaded.has(ctx)) {
      await ctx.audioWorklet.addModule(workletUrl)
      loaded.add(ctx)
    }
    return new Tape(ctx)
  }

  constructor(ctx) {
    this.ctx = ctx
    this.clock = new AudioClock(ctx)
    // (not to the speakers: the session takes it as its source, so the plate hears it and so do you)
    this.node = new AudioWorkletNode(ctx, 'writer-tape', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] })
    this.last = { t: 0, speed: 0, at: 0 }
    this.playing = false
    this.duration = 0
    this.endFns = new Set()
    this.seq = 0
    this.node.port.onmessage = (e) => {
      const m = e.data
      if (m.type !== 'pos' || m.seq < this.seq) return
      const wasEnded = this.last.ended
      this.last = m
      if (m.ended && !wasEnded) {
        this.playing = false
        for (const fn of this.endFns) fn()
      }
    }
  }

  load(buffer, end = Infinity) {
    const n = Math.min(buffer.length, Math.ceil(Math.max(0, end) * buffer.sampleRate))
    const channels = []
    for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) channels.push(buffer.getChannelData(c).slice(0, n))
    this.duration = n / buffer.sampleRate
    this.send({ type: 'load', channels, fs: buffer.sampleRate }, channels.map((c) => c.buffer))
    this.last = { t: 0, speed: 0, at: this.ctx.currentTime }
  }

  play(at) {
    if (Number.isFinite(at)) this.send({ type: 'seek', t: at })
    this.send({ type: 'play', rate: 1 })
    this.last = { t: Number.isFinite(at) ? at : this.position, speed: 1, at: this.ctx.currentTime }
    this.playing = true
  }

  pause() {
    this.send({ type: 'hold' })
    this.last = { t: this.position, speed: 0, at: this.ctx.currentTime }
    this.playing = false
  }

  seek(t) {
    this.send({ type: 'seek', t })
    this.last = { ...this.last, t, at: this.ctx.currentTime, ended: false }
  }

  scrubTo(t) {
    this.send({ type: 'follow', t })
    this.playing = false
  }

  release(playing, at) {
    if (playing) {
      this.send({ type: 'play', rate: 1, ramp: 0.25 })
      this.playing = true
    } else if (Number.isFinite(at)) this.send({ type: 'follow', t: at }) // it settles where the hand left it (and goes quiet as it stops)
    else this.send({ type: 'hold' })
  }

  send(m, transfer) {
    this.node.port.postMessage({ ...m, seq: ++this.seq }, transfer ?? [])
  }

  get position() {
    const L = this.last
    const t = L.t + Math.max(0, this.clock.now() - (L.at || 0)) * (this.playing ? L.speed || 1 : 0)
    return Math.max(0, Math.min(this.duration, t))
  }

  onEnd(fn) {
    this.endFns.add(fn)
    return () => this.endFns.delete(fn)
  }

  dispose() {
    this.node.disconnect()
    this.node.port.onmessage = null
  }
}
