// A piece of driftwood lying on the beach. Tap it and it lifts and turns in your hand; from then
// on you draw with its tip, which rides a little ahead of your finger (up and to the left, the
// way a pencil sits in a right hand) so you can see it cut the sand. "Put down" drops it where
// it is. Lying on the sand it can be dragged (it trails behind the finger like a towed log,
// scuffing a faint track), and a full wash floats it a little way up the beach and back.
//
// Pure: no GL, no React, so it's unit-tested; SandEngine turns the pose into shader uniforms and
// the swept track into stamps. Positions are pt (top-left origin, y down), heights are pt above
// the sand. The axis runs from the TIP (thin and pointed, the end that draws) to the BUTT.

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const mix = (a, b, t) => a + (b - a) * t
// shortest signed turn from angle a to angle b
const turn = (a, b) => ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI

export const STICK = {
  length: 210, // pt
  slop: 16, // pt of touch slop around it
  reach: 62, // pt from the finger to the tip while held, as seen from above
  holdAzimuth: (55 * Math.PI) / 180, // direction from the tip to the butt while held: down-right
  holdTilt: (36 * Math.PI) / 180, // how steeply it's held
  hover: 7, // pt the tip lifts between strokes
  edge: 10, // pt the tip keeps from the left edge of the screen
}

// the tip and butt radii for a given tip width (the Draw → Stick tip slider)
export const stickRadii = (width) => {
  const r0 = Math.max(1.5, width * 0.49)
  return [r0, r0 * 1.65]
}

export class Stick {
  constructor({ random = Math.random, width = 9 } = {}) {
    this.random = random
    this.seed = 1 + Math.floor(random() * 97)
    this.width = width
    this.tip = { x: 0, y: 0 }
    this.az = 0
    this.k = 0 // 0 lying .. 1 held (sprung, so putting it down has a little bounce)
    this.kv = 0
    this.lift = 0 // tip height while held
    this.held = false
    this.fingerDown = false
    this.target = null // { x, y, az, tau }: where the tip is flying to
    this.locked = false // rigidly following the finger (during a stroke)
    this.strokeAz = STICK.holdAzimuth
    this.drag = null
    this.vel = { x: 0, y: 0 }
    this.spin = 0
    this.spinDir = 1
    this.pushing = false
    this.wet = 0
    this.bounds = null
    this.landing = false
    this.events = [] // 'lifted' | 'landed', for haptics
    this.trail = [] // segments the stick swept across the sand (lying and dragged)
  }

  get radii() {
    return stickRadii(this.width)
  }

  // lay it on the beach for a W x H screen whose sea rests at seaY
  place(W, H, seaY) {
    this.bounds = { W, H, seaY }
    const az = (-10 * Math.PI) / 180
    const cx = W * 0.56
    const cy = H * 0.853
    this.az = az
    this.tip = { x: cx - Math.cos(az) * STICK.length * 0.5, y: cy - Math.sin(az) * STICK.length * 0.5 }
    this.k = 0
    this.kv = 0
    this.held = false
    this.target = null
    this.keepOnBeach()
  }

  resize(W, H, seaY) {
    if (!this.bounds) return this.place(W, H, seaY)
    this.bounds = { W, H, seaY }
    this.keepOnBeach()
  }

  get tilt() {
    return this.k * STICK.holdTilt
  }

  // the axis as seen from above, with heights: what the shader draws
  get axis() {
    const [r0, r1] = this.radii
    const L = STICK.length
    const tilt = this.tilt
    const lp = L * Math.cos(tilt)
    const end = { x: this.tip.x + Math.cos(this.az) * lp, y: this.tip.y + Math.sin(this.az) * lp }
    const h0 = mix(r0, this.lift, this.k)
    const h1 = h0 + L * Math.sin(tilt) + (1 - this.k) * (r1 - r0)
    return { tip: { ...this.tip }, end, h0, h1, r0, r1 }
  }

  get center() {
    const a = this.axis
    return { x: (a.tip.x + a.end.x) * 0.5, y: (a.tip.y + a.end.y) * 0.5 }
  }

  get lying() {
    return !this.held && this.k < 0.02 && !this.landing
  }

  // nearest point on the axis to (x, y): distance and t (0 tip .. 1 butt)
  nearest(x, y) {
    const { tip, end } = this.axis
    const dx = end.x - tip.x
    const dy = end.y - tip.y
    const L2 = Math.max(dx * dx + dy * dy, 1e-6)
    const t = clamp(((x - tip.x) * dx + (y - tip.y) * dy) / L2, 0, 1)
    const px = tip.x + dx * t
    const py = tip.y + dy * t
    return { d: Math.hypot(x - px, y - py), t, px, py }
  }

  radiusAt(t) {
    const [r0, r1] = this.radii
    return mix(r0, r1, Math.pow(t, 0.8))
  }

  // can a touch here pick it up or drag it?
  hit(x, y) {
    if (!this.lying) return false
    const n = this.nearest(x, y)
    return n.d < this.radiusAt(n.t) + STICK.slop
  }

  // the azimuth it's held at for a finger at x: turned so the tip stays on screen near the left edge
  holdAzimuthFor(fx) {
    const base = STICK.holdAzimuth
    if (fx - Math.cos(base) * STICK.reach >= STICK.edge) return base
    return Math.acos(clamp((fx - STICK.edge) / STICK.reach, -1, 1))
  }

  // where the tip is for a finger at (fx, fy), held at azimuth az
  tipFor(fx, fy, az = this.strokeAz) {
    return { x: fx - Math.cos(az) * STICK.reach, y: fy - Math.sin(az) * STICK.reach }
  }

  // --- held ------------------------------------------------------------------------------------

  pickUp() {
    if (this.held || !this.bounds) return false
    this.held = true
    this.drag = null
    this.vel = { x: 0, y: 0 }
    this.spin = 0
    // it turns in your hand about its middle as it lifts
    const c = this.center
    const az = this.holdAzimuthFor(c.x)
    const half = STICK.length * Math.cos(STICK.holdTilt) * 0.5
    this.target = { x: c.x - Math.cos(az) * half, y: c.y - Math.sin(az) * half, az, tau: 0.085 }
    this.strokeAz = az
    this.locked = false
    this.events.push('lifted')
    return true
  }

  putDown() {
    if (!this.held) return false
    this.held = false
    this.fingerDown = false
    this.locked = false
    this.target = null
    this.landing = true
    return true
  }

  // a finger touched down while holding it: the stick flies to the finger
  aim(fx, fy) {
    if (!this.held) return
    this.fingerDown = true
    const az = this.holdAzimuthFor(fx)
    this.strokeAz = az
    const tip = this.tipFor(fx, fy, az)
    this.target = { x: tip.x, y: tip.y, az, tau: 0.02 }
    this.locked = false
  }

  // a stroke starts: from here the tip is rigidly tied to the finger, so the line is drawn
  // exactly where the stick is
  lock() {
    if (!this.held || !this.target) return
    this.tip = { x: this.target.x, y: this.target.y }
    this.az = this.target.az
    this.lift = 0
    this.locked = true
  }

  // the finger moved: returns the tip, which is where the stroke goes
  follow(fx, fy) {
    const tip = this.tipFor(fx, fy)
    if (!this.held) return tip
    this.target = { x: tip.x, y: tip.y, az: this.strokeAz, tau: 0.02 }
    if (this.locked) this.tip = { ...tip }
    return tip
  }

  // the finger lifted: the stick hovers where it is
  release() {
    this.fingerDown = false
    this.locked = false
    if (this.target) this.target = { ...this.target, tau: 0.03 }
  }

  // --- lying: dragged like a towed log ---------------------------------------------------------

  dragStart(x, y) {
    if (!this.lying) return false
    const n = this.nearest(x, y)
    this.drag = { t: n.t, ox: x - n.px, oy: y - n.py }
    this.vel = { x: 0, y: 0 }
    this.spin = 0
    return true
  }

  dragMove(x, y) {
    const g = this.drag
    if (!g) return
    const L = STICK.length
    const before = this.samplePoints()
    // the grabbed point follows the finger; the middle trails it at a fixed distance (a tractrix),
    // so a stick pulled by one end swings round behind the finger and one pushed in the middle
    // just slides
    const gx = x - g.ox
    const gy = y - g.oy
    const c = this.center
    const arm = (0.5 - g.t) * L // signed distance from the grab point to the middle, along the axis
    let dirX = Math.cos(this.az)
    let dirY = Math.sin(this.az)
    if (Math.abs(arm) > 1) {
      const vx = c.x - gx
      const vy = c.y - gy
      const len = Math.hypot(vx, vy)
      if (len > 1e-3) {
        const s = Math.sign(arm)
        dirX = (vx / len) * s
        dirY = (vy / len) * s
      }
    }
    this.az = Math.atan2(dirY, dirX)
    const cx = gx + dirX * arm
    const cy = gy + dirY * arm
    this.tip = { x: cx - dirX * L * 0.5, y: cy - dirY * L * 0.5 }
    this.keepOnBeach()
    // the track it scuffs in the sand
    const after = this.samplePoints()
    for (let i = 0; i < before.length; i++) {
      const [x0, y0, r] = before[i]
      const [x1, y1] = after[i]
      if (Math.hypot(x1 - x0, y1 - y0) > 0.5) this.trail.push({ x0, y0, x1, y1, r })
    }
  }

  dragEnd() {
    this.drag = null
  }

  // three points along the underside that touch the sand, with the width they press
  samplePoints() {
    const { tip, end } = this.axis
    return [0.2, 0.5, 0.8].map((t) => [mix(tip.x, end.x, t), mix(tip.y, end.y, t), this.radiusAt(t) * 0.55])
  }

  // the faint dent it leaves lying in one place
  footprint() {
    const { tip, end } = this.axis
    const segs = []
    const n = 6
    for (let i = 0; i < n; i++) {
      const a = i / n
      const b = (i + 1) / n
      segs.push({
        x0: mix(tip.x, end.x, a), y0: mix(tip.y, end.y, a),
        x1: mix(tip.x, end.x, b), y1: mix(tip.y, end.y, b),
        r: this.radiusAt((a + b) / 2) * 0.6,
      })
    }
    return segs
  }

  // a lying stick may stick out past the edge of the screen, but its middle stays on the beach
  // (so it can always be grabbed) and clear of the sea band. A held one goes where the hand is.
  keepOnBeach() {
    if (!this.bounds || this.held) return
    const { W, H, seaY } = this.bounds
    const m = 24
    const c = this.center
    const cx = clamp(c.x, m, W - m)
    const cy = clamp(c.y, Math.min(seaY + 110, H - m), H - m)
    this.tip = { x: this.tip.x + cx - c.x, y: this.tip.y + cy - c.y }
  }

  // --- time --------------------------------------------------------------------------------------

  // water: { covered, vel, pushing } — is the sea over the stick, how fast it's running (pt/s,
  // + up the beach), and is it a wash strong enough to move driftwood (not an idle lap)
  update(dt, water = null, dryTime = 3) {
    dt = clamp(dt, 0, 1 / 20)
    // hold blend: a spring, underdamped when putting it down so it lands with a small bounce
    const kT = this.held ? 1 : 0
    const w = 15
    const zeta = this.held ? 0.9 : 0.55
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      this.kv += (w * w * (kT - this.k) - 2 * zeta * w * this.kv) * h
      this.k += this.kv * h
      if (!this.held && this.k < 0) {
        this.k = 0
        if (this.kv < 0) {
          if (this.landing) {
            this.landing = false
            this.events.push('landed')
          }
          this.kv = -this.kv * 0.22
        }
      }
    }
    if (!this.held && this.landing && this.k < 0.002 && Math.abs(this.kv) < 0.02) {
      this.landing = false
      this.events.push('landed')
    }
    if (!this.held && !this.landing && this.k < 0.002 && Math.abs(this.kv) < 0.01) {
      this.k = 0
      this.kv = 0
    }
    this.k = Math.min(this.k, 1.05)

    // lift: on the sand while drawing, just above it in between
    const liftT = this.held && !this.fingerDown ? STICK.hover : 0
    this.lift += (liftT - this.lift) * (1 - Math.exp(-dt / 0.06))

    // fly to the target pose (picking up, or to a finger that touched down)
    if (this.target && !this.locked) {
      const a = 1 - Math.exp(-dt / this.target.tau)
      this.tip = { x: mix(this.tip.x, this.target.x, a), y: mix(this.tip.y, this.target.y, a) }
      this.az += turn(this.az, this.target.az) * a
    }

    // water: a full wash floats it up the beach a little, the backwash brings most of it back
    const covered = !!(water && water.covered)
    const push = !!(water && water.pushing && covered) && this.lying && !this.drag
    if (push && !this.pushing) this.spinDir = this.random() < 0.5 ? -1 : 1
    this.pushing = push
    if (push) {
      // the same both ways, so over many washes it wanders but doesn't creep up or down the beach
      const target = water.vel * 0.2
      const a = 1 - Math.exp(-dt * 5)
      this.vel.y += (target - this.vel.y) * a
      this.vel.x += (this.spinDir * 0.12 * Math.abs(target) - this.vel.x) * a
      this.spin = this.spinDir * Math.abs(this.vel.y) * 0.0011
    } else {
      const f = Math.exp(-dt * 7)
      this.vel.x *= f
      this.vel.y *= f
      this.spin *= f
    }
    if (this.lying && (Math.abs(this.vel.x) + Math.abs(this.vel.y) > 0.05 || Math.abs(this.spin) > 1e-4)) {
      const c = this.center
      const L = STICK.length
      this.az += this.spin * dt
      const cx = c.x + this.vel.x * dt
      const cy = c.y + this.vel.y * dt
      this.tip = { x: cx - Math.cos(this.az) * L * 0.5, y: cy - Math.sin(this.az) * L * 0.5 }
      this.keepOnBeach()
    }
    if (covered && this.k < 0.5) this.wet = 1
    else this.wet = Math.max(0, this.wet - dt / (6 + dryTime * 2))
  }

  drainEvents() {
    const out = this.events
    this.events = []
    return out
  }

  drainTrail() {
    const out = this.trail
    this.trail = []
    return out
  }
}

// What the sea is doing at the stick (wave.js): whether the water's edge there is past it, how
// fast the water runs there, and whether it's a wash that can float wood (idle laps can't).
export function waterOver(stick, sea) {
  const c = stick.center
  return {
    covered: sea.seaY + sea.yAt(c.x) > c.y,
    vel: sea.vAt(c.x),
    pushing: !!sea.pull || !!sea.washing,
  }
}
