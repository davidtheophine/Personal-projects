// The tape's AudioWorklet: TapeCore on the audio thread. Messages in: { type: 'load', channels, fs },
// { type: 'play', rate, ramp }, { type: 'follow', t }, { type: 'hold' }, { type: 'seek', t }, each
// with its seq. Out, about 60 times a second and after each message: { type: 'pos', t, speed, ended,
// at, seq } (at: currentTime; seq: the last message it has heard, so a report from before one can be
// told apart).
import { TapeCore } from './tapeCore.js'

class WriterTape extends AudioWorkletProcessor {
  constructor() {
    super()
    this.core = null
    this.blocks = 0
    this.seq = 0
    this.port.onmessage = (e) => {
      const m = e.data
      if (Number.isFinite(m.seq)) this.seq = m.seq
      if (m.type === 'load') {
        this.core = new TapeCore(m.channels, m.fs)
        return
      }
      const c = this.core
      if (!c) return
      if (m.type === 'play') c.play(m.rate ?? 1, m.ramp ?? 0)
      else if (m.type === 'follow') c.follow(m.t)
      else if (m.type === 'hold') c.hold()
      else if (m.type === 'seek') c.seek(m.t)
      this.report()
    }
  }

  report() {
    const c = this.core
    if (c) this.port.postMessage({ type: 'pos', t: c.position, speed: c.speed, ended: c.ended, at: currentTime, seq: this.seq })
  }

  process(_inputs, outputs) {
    const out = outputs[0]
    if (!this.core || !out?.length) return true
    this.core.render(out, out[0].length)
    if (++this.blocks % 6 === 0) this.report()
    return true
  }
}

registerProcessor('writer-tape', WriterTape)
