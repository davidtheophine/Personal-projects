// The sheet's scroll, as a phone scrolls: it follows the finger 1:1, and a flick coasts — slowing
// by ×0.998 a millisecond, UIScrollView's normal rate. Past its top it stretches with iOS's rubber
// band and springs back; its far end is a stop (`endStop`, on by default): the sheet is attached
// to the foot of the screen, so it never comes up off it. pt and ms throughout.

const DECAY = 0.998
const RUBBER = 0.55 // iOS's rubber-band constant
const SPRING = (2 * Math.PI) / 380 // the spring back from past an end, critically damped
const MAX_V = 8 // pt/ms: no flick is faster than this
const STILL_MS = 90 // a finger that rested this long before lifting threw nothing

// how far the sheet goes for x pt of pull past an end (d: the window's height)
export const rubber = (x, d) => (1 - 1 / ((x * RUBBER) / d + 1)) * d
// and back: the pull that stretches it y pt
const unrubber = (y, d) => y / (RUBBER * Math.max(1e-6, 1 - y / d))

export function makeScroller() {
  return {
    u: 0, // what's shown: pt scrolled (past 0 or `range` while stretched)
    v: 0, // pt/ms
    raw: 0, // where the finger has taken it, before the rubber band
    range: Infinity,
    dim: 600,
    dragging: false,
    moving: false,
    t: 0,
    y: 0,
    samples: [],
    endStop: true,
    show(raw) {
      if (raw < 0) return -rubber(-raw, this.dim)
      if (raw > this.range) return this.endStop ? this.range : this.range + rubber(raw - this.range, this.dim)
      return raw
    },
    pull(u) {
      if (u < 0) return -unrubber(-u, this.dim)
      if (u > this.range) return this.range + unrubber(u - this.range, this.dim)
      return u
    },
    down(y, t) {
      this.dragging = true
      this.moving = false
      this.v = 0
      this.y = y
      this.raw = this.pull(this.u)
      this.samples = [[t, this.raw]]
    },
    // k: screen px per pt
    move(y, t, k) {
      if (!this.dragging) return
      this.raw -= (y - this.y) / k
      if (this.endStop) this.raw = Math.min(this.raw, this.range)
      this.y = y
      this.u = this.show(this.raw)
      this.samples.push([t, this.raw])
      while (this.samples.length > 2 && t - this.samples[0][0] > 100) this.samples.shift()
    },
    up(t) {
      if (!this.dragging) return
      this.dragging = false
      const s = this.samples
      const [t0, r0] = s[0]
      const [t1, r1] = s[s.length - 1]
      let v = t1 > t0 && t - t1 < STILL_MS ? (r1 - r0) / (t1 - t0) : 0
      v = Math.max(-MAX_V, Math.min(MAX_V, v))
      // stretched, the sheet moves less than the finger: so does its flick
      if (this.u < 0 || this.u > this.range) v *= 0.35
      this.v = v
      this.moving = true
      this.t = t
    },
    wheel(dy, k) {
      this.moving = false
      this.v = 0
      this.u = Math.max(0, Math.min(this.range, this.u + dy / k))
      this.raw = this.u
    },
    jump(u) {
      this.u = this.raw = u
      this.v = 0
      this.moving = false
    },
    /** One frame: coast, or spring back from past an end. True while it's still moving. */
    step(now) {
      if (this.dragging) return false
      // an end that moved (a shorter letter) leaves it past it: spring back
      if (!this.moving && (this.u < -0.01 || this.u > this.range + 0.01)) {
        this.moving = true
        this.t = now
      }
      if (!this.moving) return false
      let dt = Math.min(48, Math.max(0, now - this.t))
      this.t = now
      while (dt > 0) {
        const h = Math.min(8, dt)
        dt -= h
        const edge = this.u < 0 ? 0 : this.u > this.range ? this.range : null
        if (edge === null) {
          this.u += this.v * h
          this.v *= Math.pow(DECAY, h)
          // coasting into the far end: it stops there
          if (this.endStop && this.u > this.range) {
            this.u = this.range
            this.v = 0
          }
        } else {
          this.v += (-SPRING * SPRING * (this.u - edge) - 2 * SPRING * this.v) * h
          this.u += this.v * h
        }
      }
      const edge = this.u < 0 ? 0 : this.u > this.range ? this.range : null
      if (edge === null && Math.abs(this.v) < 0.004) this.moving = false
      if (edge !== null && Math.abs(this.u - edge) < 0.15 && Math.abs(this.v) < 0.01) {
        this.u = edge
        this.v = 0
        this.moving = false
      }
      this.raw = this.u
      return this.moving
    },
  }
}
