// The tape's sound, sample by sample (tape-worklet.js runs it; writer-check tests it in Node).
//
// The film is the sound, so playing it back is a tape passing a head: at speed when it plays, at the
// hand's speed (backwards too) while it's dragged, still when it's stopped. A tape head's output
// follows the tape's speed, so a slow drag is quiet and a still tape is silent; the level is smoothed
// over 5 ms so nothing clicks.
//
//   const core = new TapeCore([Float32Array per channel], fs)
//   core.play(rate = 1, ramp = 0)   play at rate (negative: backwards), reaching it over ramp seconds
//   core.follow(t)                  follow the hand to t seconds: a critically damped pull (30 ms)
//   core.hold()                     stop where it is
//   core.seek(t)
//   core.render(outs, n)            n samples into each output channel (a mono tape plays on all)
//   core.position, core.speed (×), core.duration, core.ended

const FOLLOW_S = 0.03
const FADE_S = 0.005

export class TapeCore {
  constructor(channels, fs) {
    this.ch = channels
    this.fs = fs
    this.len = channels[0]?.length ?? 0
    this.pos = 0 // samples
    this.vel = 0 // samples a sample
    this.mode = 'hold'
    this.rate = 0
    this.target = 0
    this.gain = 0
    this.ended = false
    this.rampN = 0
    this.rampLeft = 0
    this.rampFrom = 0
    this.omega = 1 / (FOLLOW_S * fs)
    this.fadeK = 1 - Math.exp(-1 / (FADE_S * fs))
  }

  get position() {
    return this.pos / this.fs
  }

  get speed() {
    return this.vel
  }

  get duration() {
    return this.len / this.fs
  }

  seek(t) {
    this.pos = Math.max(0, Math.min(this.len, t * this.fs))
    this.ended = false
  }

  play(rate = 1, ramp = 0) {
    this.mode = 'play'
    this.rate = rate
    this.ended = false
    if (ramp > 0) {
      this.rampN = Math.max(1, Math.round(ramp * this.fs))
      this.rampLeft = this.rampN
      this.rampFrom = this.vel
    } else {
      this.rampLeft = 0
      this.vel = rate
    }
  }

  follow(t) {
    this.mode = 'follow'
    this.target = Math.max(0, Math.min(this.len, t * this.fs))
    this.ended = false
  }

  hold() {
    this.mode = 'hold'
    this.vel = 0
  }

  render(outs, n) {
    const { ch, len, omega, fadeK } = this
    const nch = ch.length
    for (let i = 0; i < n; i++) {
      if (this.mode === 'play') {
        if (this.rampLeft > 0) {
          const u = 1 - (this.rampLeft - 1) / this.rampN
          const e = u * u * (3 - 2 * u)
          this.vel = this.rampFrom + (this.rate - this.rampFrom) * e
          this.rampLeft--
        } else this.vel = this.rate
        this.pos += this.vel
      } else if (this.mode === 'follow') {
        this.vel += omega * omega * (this.target - this.pos) - 2 * omega * this.vel
        this.pos += this.vel
      } else this.vel = 0
      if (this.pos >= len) {
        this.pos = len
        if (this.vel > 0) this.vel = 0
        if (this.mode === 'play') this.ended = true
      } else if (this.pos <= 0) {
        this.pos = 0
        if (this.vel < 0) this.vel = 0
      }
      const want = this.mode === 'hold' || this.ended ? 0 : Math.min(1, Math.abs(this.vel))
      this.gain += (want - this.gain) * fadeK
      if (want === 0 && this.gain < 1e-4) this.gain = 0
      const i0 = Math.floor(this.pos)
      const f = this.pos - i0
      for (let c = 0; c < outs.length; c++) {
        const x = ch[Math.min(c, nch - 1)]
        const s = i0 < len ? x[i0] * (1 - f) + x[Math.min(i0 + 1, len - 1)] * f : 0
        outs[c][i] = this.gain === 0 ? 0 : s * this.gain
      }
    }
  }
}
