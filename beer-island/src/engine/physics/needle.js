// The compass needle: the bottle's angle in the screen plane, radians CLOCKWISE from screen-up.
//
//   track  a damped spring chasing the target along the shortest arc (a compass card's feel:
//          ζ ≈ 0.72 gives one small overshoot, then rest)
//   spin   "spin the bottle": it arrives already turning clockwise, the spin decays like a
//          bottle on a table, and the spring catches it on the bearing
//   search turning fast while the bar isn't known yet; windDown() then slows it onto the
//          bearing from the speed it has, the way a spun bottle comes to rest
//
// Events: 'tick' every 45° while spinning (haptic detents that slow with the bottle),
// 'land' once when a spin has settled.
import { TAU, clamp, wrapPi } from './rng.js'

// windDown's shape: the angle runs goal − D·(1 − t/T)^p. p = 2 is a constant drag (a firm stop),
// 4 a long creep at the end; between them it keeps to about the asked duration.
const WIND_P = [2, 4]
const WIND_HANDOFF = 0.05 // rad from the bearing: the track spring takes it from here (their pulls match)

export class Needle {
  constructor({ omega = 5.2, zeta = 0.78, decay = 1.45, capture = 2.6 } = {}) {
    this.omega = omega
    this.zeta = zeta
    this.decay = decay // spin velocity e-folding rate, 1/s
    this.capture = capture // rad/s: below this the spring takes over
    this.angle = 0
    this.vel = 0
    this.acc = 0
    this.target = 0
    this.lastCarry = 0
    this.mode = 'track'
    this.landPending = false
    this.lastTick = 0
    this.listeners = {}
  }

  on(name, fn) {
    ;(this.listeners[name] ||= []).push(fn)
    return () => (this.listeners[name] = this.listeners[name].filter((f) => f !== fn))
  }

  emit(name, data) {
    for (const fn of this.listeners[name] || []) fn(data)
  }

  // `carry` (radians): how far the phone itself turned under the bottle since the last call
  // (the host reads it off the gyro). The needle turns back across the screen by it at once, so
  // it holds its direction in the world the way a compass needle does when you turn the compass,
  // instead of being dragged round and swinging back on its spring. The rest of a change in the
  // target (a new bar, the compass correcting the gyro) still goes through the spring. A wind-down
  // follows the target by itself, so it isn't carried again.
  setTarget(a, carry = 0) {
    const c = Number.isFinite(carry) ? carry : 0
    this.lastCarry = c
    if (c && !(this.mode === 'spin' && this.wind)) {
      this.angle += c
      if (this.mode === 'settle') this.settleTo += c
    }
    this.target = a
  }

  snap(a) {
    this.angle = a
    this.target = a
    this.vel = 0
    this.acc = 0
    this.wind = null
    this.mode = 'track'
  }

  // Searching: keep turning while we don't know where the bar is yet (no haptic ticks: it can
  // last a few seconds), getting up to `speed` (rad/s) at `ramp` (1/s). spin() then winds it
  // down onto the real bearing.
  search(speed = 6, ramp = 2.2) {
    this.wind = null
    this.mode = 'search'
    this.searchSpeed = speed
    this.searchRamp = ramp
    this.landPending = true
  }

  // Start a spin that lands on the current target after about `turns` full turns. Already
  // turning (searching, or mid-spin): keep the angle and speed, and pick the decay that brings
  // it to rest on the target, so there's no jump.
  spin(turns = 3) {
    if (this.mode === 'search' || this.vel > this.capture) return this.windDown(turns)
    this.wind = null
    this.spinDecay = this.decay
    const total = Math.max(1, turns) * TAU
    // velocity decays as v0·e^(−λt): it travels v0/λ before stopping, and the spring catches it
    // with `capture/λ` still to go, so start that far back from the target.
    const v0 = this.decay * total
    const remainAtCapture = this.capture / this.decay
    this.angle = this.target - total + remainAtCapture * 0.35
    this.vel = v0
    this.mode = 'spin'
    this.lastTick = Math.floor(this.angle / (Math.PI / 4))
    this.landPending = true
  }

  // Wind a search (or any fast turn) down onto the bearing like a bottle spun on a table: from
  // the speed it has, so there's no jump, slowing all the way, always forward, and stopping
  // exactly on the bearing after about `turns` turns and `seconds`. It holds on to the bearing
  // if the phone turns meanwhile (a spun bottle keeps its spin in the room). Ticks every 45°.
  // Not turning at all: settle() instead.
  windDown(turns = 1.5, seconds = 2.4) {
    if (this.mode !== 'search' && this.mode !== 'spin' && Math.abs(this.vel) < this.capture) return this.settle()
    const v0 = Math.max(this.vel, this.capture * 1.6)
    const ahead = (((this.target - this.angle) % TAU) + TAU) % TAU
    let D = ahead + TAU * Math.max(0, Math.round((turns * TAU - ahead) / TAU))
    if (D < 1.2) D += TAU // always a visible slow-down
    const p = clamp((v0 * seconds) / D, WIND_P[0], WIND_P[1])
    this.wind = { from: this.angle, D, T: (p * D) / v0, p, t: 0, target: this.target }
    this.vel = v0
    this.mode = 'spin'
    this.lastTick = Math.floor(this.angle / (Math.PI / 4))
    this.landPending = true
  }

  // Settle out of a search onto the bearing, gently: keep turning the way it's going if the bar
  // is up to ~0.6 of a turn ahead, else come back the short way; ease in on a critically damped
  // spring whose speed is capped, so a far bearing is a calm turn, not a whip round. 'land'
  // fires when it's there.
  settle() {
    const ahead = (((this.target - this.angle) % TAU) + TAU) % TAU
    const forward = this.vel >= 0 ? ahead : ahead - TAU
    const delta = Math.abs(forward) < 1.2 * Math.PI ? forward : wrapPi(this.target - this.angle)
    this.settleTo = this.angle + delta
    this.wind = null
    this.mode = 'settle'
    this.landPending = true
  }

  step(dt) {
    const v0 = this.vel
    if (this.mode === 'settle') {
      // a critically damped spring on the unwrapped goal (speed capped), then the track spring
      const w = 2.6
      const cap = 2.4
      const err = this.settleTo - this.angle
      this.vel += (w * w * err - 2 * w * this.vel) * dt
      this.vel = Math.max(-cap, Math.min(cap, this.vel))
      this.angle += this.vel * dt
      if (Math.abs(err) < 0.25 && Math.abs(this.vel) < 0.8) this.mode = 'track'
    } else if (this.mode === 'search') {
      this.vel += (this.searchSpeed - this.vel) * (1 - Math.exp(-dt * (this.searchRamp || 2.2)))
      this.angle += this.vel * dt
    } else if (this.mode === 'spin' && this.wind) {
      const w = this.wind
      w.from += wrapPi(this.target - w.target) // the phone turned: the bearing moved with it
      w.target = this.target
      w.t = Math.min(w.T, w.t + dt)
      const u = 1 - w.t / w.T
      const left = w.D * Math.pow(u, w.p)
      this.angle = w.from + w.D - left
      this.vel = ((w.p * w.D) / w.T) * Math.pow(u, w.p - 1)
      const tick = Math.floor(this.angle / (Math.PI / 4))
      if (tick !== this.lastTick) {
        this.lastTick = tick
        this.emit('tick', { speed: this.vel })
      }
      if (left < WIND_HANDOFF) {
        this.wind = null
        this.mode = 'track'
      }
    } else if (this.mode === 'spin') {
      const k = this.spinDecay || this.decay
      const e = Math.exp(-k * dt)
      // exact integral of the exponential decay over the step
      this.angle += (this.vel * (1 - e)) / k
      this.vel *= e
      const tick = Math.floor(this.angle / (Math.PI / 4))
      if (tick !== this.lastTick) {
        this.lastTick = tick
        this.emit('tick', { speed: this.vel })
      }
      if (this.vel < this.capture) this.mode = 'track'
    } else {
      // semi-implicit spring on the wrapped error (stable at 240 Hz for these ω)
      const err = wrapPi(this.target - this.angle)
      const a = this.omega * this.omega * err - 2 * this.zeta * this.omega * this.vel
      this.vel += a * dt
      this.angle += this.vel * dt
      if (this.landPending && Math.abs(this.vel) < 0.35 && Math.abs(wrapPi(this.target - this.angle)) < 0.06) {
        this.landPending = false
        this.emit('land', {})
      }
    }
    // keep the angle bounded without a visible jump
    if (Math.abs(this.angle) > 64 * TAU) this.angle = wrapPi(this.angle)
    this.acc = (this.vel - v0) / Math.max(dt, 1e-6)
    return this
  }
}
