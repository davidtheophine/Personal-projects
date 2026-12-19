// The sea: ONE body of water with momentum, not a stack of separate waves. Pure (no GL), so
// it's unit-tested; the shaders (shaders/swash.glsl.js) draw its edge.
//
// The waterline is a row of points across the shore (SEA_COLS of them). Each has a position y
// (pt beyond the resting waterline: + is up the beach, - is the sea drawn back past it) and a
// speed, and moves under forces:
// - On the sand, gravity down the slope pulls the water back (a steady pull plus one that grows
//   the further up it is, so a small lap is gentle and a full wash comes back fast), and the bed
//   drags on it a little.
// - Past the resting line, water running back into the sea is braked hard (it runs into the
//   incoming sea), then the sea refills slowly (a weak spring back to the line).
// - Neighbouring points pull on each other, so the edge stays smooth and a push spreads.
// - Waves are pushes: smooth force pulses, at irregular times and strengths (in sets, like a
//   real sea), arriving a little sooner or later and stronger or weaker along the shore.
// - A full wash is one big push. It flows over the bottom of the screen, gravity brings it back,
//   its momentum carries it on past the resting line and off the top of the screen, and the sea
//   slowly washes back in.
// - A finger holding the sea is a stiff spring toward where it's pulled to, strongest under the
//   finger, so the water bulges there, follows the finger sideways and keeps sloshing.
// Everything is a force, so nothing ever jumps or snaps: speeds change smoothly, always.
//
// Units: pt and seconds; time constants scale with the Speed slider (waveSpeed, 1.64 = 1x).

export const SEA_COLS = 14
export const PHASE = { IDLE: 0, PULL: 1, UPRUSH: 2, BACKWASH: 4 }

const COMMIT_FRACTION = 0.3 // let go past this share of the beach (or flick) and it's a full wash
const FLICK_SPEED = 900 // pt/s downward at release also commits
const SPEED_REF = 1.64 // waveSpeed at which the constants below are 1x

// forces (at 1x; rates scale with k, accelerations with k^2)
const G0 = 22 // pt/s^2, the steady pull of the slope back toward the sea
const WB = 1.28 // 1/s, the pull that grows with how far up the beach the water is
const CB = 0.22 // 1/s, the bed's drag on the water
const WS = 0.72 // 1/s, the sea refilling to the resting line after being drawn back
const CS = 4.2 // 1/s, braking of water running back into the sea
const CI = 0.35 // 1/s, drag on the sea flowing back in
const KY = 3.0 // 1/s^2, neighbouring points pulling on each other
const KV = 1.0 // 1/s, ...and on each other's speed
const WP = 10 // 1/s, a finger holding the water (not scaled: it follows the finger)
const ZP = 0.85
const WASH_PUSH = 0.32 // s, how long a full wash's push lasts (it gets up to speed over this)
// the forces above as one set; every Sea gets its own copy (sea.forces) so one can be tuned live
export const FORCES = Object.freeze({ G0, WB, CB, WS, CS, CI })

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth01 = (x) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

// acceleration of the water at one point (pt/s^2), from the beach, the sea and friction
export function restoring(y, v, k, f = FORCES) {
  const spring = y > 0 ? f.G0 * smooth01(y / 4) + f.WB * f.WB * y : f.WS * f.WS * y
  // braking blends in past the resting line (none on the sand, full 60 pt beyond it)
  const sea = 1 - smooth01((y + 60) / 80)
  const drag = f.CB + ((v < 0 ? f.CS : f.CI) - f.CB) * sea
  return -spring * k * k - drag * k * v
}

// a smooth random curve across the shore, about -1..1, for per-point variation
function shoreCurve(random, step = 160) {
  const knots = Array.from({ length: 12 }, () => random() * 2 - 1)
  return (x) => {
    const g = Math.max(0, x / step)
    const i = Math.floor(g)
    const f = g - i
    const a = knots[i % 12]
    const b = knots[(i + 1) % 12]
    return a + (b - a) * smooth01(f)
  }
}

// a force pulse: sin^2 over d seconds (zero force and zero change of force at both ends)
const pulse = (t, d) => (t > 0 && t < d ? Math.pow(Math.sin((Math.PI * t) / d), 2) : 0)

// how high one point gets (pt) from (y0, v0) under a push of peak acceleration A for d s:
// for choosing the push that makes a wave reach a given height
function peakOf(y0, v0, A, d, k, f) {
  let y = y0
  let v = v0
  let peak = y0
  const h = 1 / 240
  for (let n = 0, t = 0; n < 6000; n++, t += h) {
    v += (A * pulse(t, d) + restoring(y, v, k, f)) * h
    y += v * h
    if (y > peak) peak = y
    if (t > d && v < 0) break
  }
  return peak
}
function pushFor(R, y0, v0, d, k, f = FORCES) {
  if (peakOf(y0, v0, 0, d, k, f) >= R) return 0
  let lo = 0
  let hi = 200
  while (peakOf(y0, v0, hi, d, k, f) < R && hi < 1e6) hi *= 2
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    if (peakOf(y0, v0, mid, d, k, f) < R) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export class Sea {
  constructor({ seaY = 100, height = 800, width = 400, random = Math.random } = {}) {
    this.random = random
    this.forces = { ...FORCES }
    this.seaY = seaY
    this.height = height
    this.width = width
    this.clock = 0
    this.lobeClock = 0 // how far the little lobes along the edge have drifted (faster when stirred)
    this.y = new Float64Array(SEA_COLS)
    this.v = new Float64Array(SEA_COLS)
    this.fresh = new Float64Array(SEA_COLS) // 0..1: how freshly the water has run up (its foam)
    this.shift = new Float64Array(SEA_COLS) // how far the water has carried its foam (lags y)
    // how the edge looks, eased in time so nothing about it switches in a frame, however fast the
    // water moves: draining (0..1), water lingering in the hollows (0..1), its lobes' size
    this.ebb = new Float64Array(SEA_COLS)
    this.hold = new Float64Array(SEA_COLS)
    this.lobes = new Float64Array(SEA_COLS).fill(0.25)
    this.pushes = [] // { t, d, A[], lag[] }: waves pushing the water up the beach
    this.pull = null
    this.washing = null // { t0, minY }: a full wash in progress, until the sea has washed back in
    this.washes = 0 // full washes started (the haptics listen for this)
    this.surges = 0 // idle waves started
    this.lastSurge = 0 // how far that one was meant to reach (pt)
    this.nextSurgeAt = 1 + this.random() * 1.5
    this.setLeft = 0 // waves left in the current set
    this.settling = false
    this.frozen = false
    this.lastParams = null
    this.out = new Float32Array(SEA_COLS * 4)
    this.outB = new Float32Array(SEA_COLS * 4)
    this.mean = { y: 0, v: 0 }
  }

  configure({ seaY, height, width }) {
    this.seaY = seaY
    this.height = height
    if (width) this.width = width
  }

  get beach() {
    return Math.max(1, this.height - this.seaY)
  }

  colX(i) {
    return (i / (SEA_COLS - 1)) * this.width
  }

  k(p = this.lastParams) {
    return clamp((p ? p.waveSpeed : SPEED_REF) / SPEED_REF, 0.2, 2)
  }

  // where the middle of the waterline is (pt from the top) and how fast it moves (pt/s)
  get front() {
    return this.seaY + this.mean.y
  }

  get vel() {
    return this.mean.v
  }

  // the waterline at x (pt beyond the resting line) and its speed: the same curve the shader
  // draws through the points (Catmull-Rom)
  yAt(x) {
    return this.sample(this.y, x)
  }

  vAt(x) {
    return this.sample(this.v, x)
  }

  sample(arr, x) {
    const g = clamp((x / this.width) * (SEA_COLS - 1), 0, SEA_COLS - 1)
    const i = Math.min(SEA_COLS - 2, Math.floor(g))
    const t = g - i
    const p0 = arr[Math.max(0, i - 1)]
    const p1 = arr[i]
    const p2 = arr[i + 1]
    const p3 = arr[Math.min(SEA_COLS - 1, i + 2)]
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  }

  get active() {
    return !this.frozen
  }

  get phase() {
    if (this.pull) return PHASE.PULL
    if (this.washing) return this.mean.v >= 0 ? PHASE.UPRUSH : PHASE.BACKWASH
    return PHASE.IDLE
  }

  // --- input -------------------------------------------------------------------------------

  // a finger grabs the sea at (x, y): the water is held from where it is now
  pullStart(x, y) {
    if (this.frozen) return
    // a wash already running up can't be grabbed
    if (this.washing && this.clock - this.washing.t0 < 1.2 / this.k() && this.mean.v > 150) return
    // (held from wherever it is: even drawn back past the line, it's caught where it is)
    this.pull = { startY: y, x, base: this.mean.y, D: this.mean.y, t0: this.clock }
    this.pushes = []
    this.washing = null
  }

  pullMove(x, y) {
    const pl = this.pull
    if (!pl) return
    pl.x = x
    const offset = Math.max(0, y - pl.startY)
    // a little resistance the further you pull, like dragging something heavy
    pl.D = pl.base + offset / (1 + offset / (this.beach * 1.6))
  }

  pullEnd(vy = 0) {
    const pl = this.pull
    if (!pl) return
    this.pull = null
    const fx = clamp(Math.round((pl.x / this.width) * (SEA_COLS - 1)), 0, SEA_COLS - 1)
    const held = this.y[fx]
    if (held > COMMIT_FRACTION * this.beach || vy > FLICK_SPEED) this.startWash()
    // let go early: nothing to do, the sea simply washes back by itself
  }

  // a full wash: from rest, mid-lap, or from water being held
  trigger() {
    if (this.frozen) return
    if (this.washing && this.mean.v > 150) return // one is already running up
    this.pull = null
    this.startWash()
  }

  startWash() {
    const p = this.lastParams
    const k = this.k(p)
    const reach = p ? p.reach : 1.12
    const R = reach * this.beach
    const vary = shoreCurve(this.random, 170)
    const lagC = shoreCurve(this.random, 220)
    const A = []
    const lag = []
    // from rest the edge arrives point by point; held water just goes, all of it at once
    const fromRest = this.mean.y < 5
    for (let i = 0; i < SEA_COLS; i++) {
      const x = this.colX(i)
      const Ri = R * (1 + 0.1 * vary(x))
      A.push(pushFor(Ri, this.y[i], this.v[i], WASH_PUSH / k, k, this.forces))
      lag.push(fromRest ? ((0.12 * (lagC(x) + 1)) / 2) / k : 0)
    }
    this.pushes = [{ t: this.clock, d: WASH_PUSH / k, A, lag }]
    this.washing = { t0: this.clock, minY: Infinity }
    this.washes++
  }

  // one idle wave: mostly small, in sets with a few bigger ones now and then; it pushes the
  // water wherever it is (running back, or drawn back past the line) back up the beach
  startSurge(p) {
    const k = this.k(p)
    const r = this.random()
    if (this.setLeft <= 0 && this.random() < 0.22) this.setLeft = 2 + Math.floor(this.random() * 2)
    const set = this.setLeft > 0 ? 1.5 + 0.4 * this.random() : 1
    if (this.setLeft > 0) this.setLeft--
    const reach = p.lapReach ?? 1
    let R = reach * (18 + 70 * Math.pow(r, 1.6)) * set * (0.45 + 0.55 * p.idleLaps)
    if (this.settling) R = Math.min(R, 22 * reach) // the first wave after a wash is a small one
    this.settling = false
    const d = (0.9 + 0.7 * this.random()) / Math.sqrt(k)
    const vary = shoreCurve(this.random, 150)
    const lagC = shoreCurve(this.random, 200)
    const base = pushFor(R, Math.max(0, this.mean.y), this.mean.v, d, k, this.forces)
    const A = []
    const lag = []
    for (let i = 0; i < SEA_COLS; i++) {
      const x = this.colX(i)
      A.push(base * (1 + 0.3 * vary(x)))
      lag.push(((0.42 * (lagC(x) + 1)) / 2) / Math.sqrt(k))
    }
    this.pushes.push({ t: this.clock, d, A, lag })
    this.surges++
    this.lastSurge = R
    // the next one: irregular, sooner within a set
    const gap = this.setLeft > 0 ? 1.8 + 1.4 * this.random() : 2.6 + 4.4 * this.random()
    this.nextSurgeAt = this.clock + gap / (0.55 + 0.45 * p.idleLaps) / Math.sqrt(k)
  }

  // --- simulation --------------------------------------------------------------------------

  update(dt, p) {
    this.lastParams = p
    if (this.frozen) return this.state
    dt = clamp(dt, 0, 1 / 20)
    const k = this.k(p)
    const steps = Math.max(1, Math.ceil(dt * 240))
    const h = dt / steps
    for (let s = 0; s < steps; s++) this.step(h, k, p)

    // the sea's mood: laps while idle, none during a pull or a wash
    let my = 0
    let mv = 0
    for (let i = 0; i < SEA_COLS; i++) {
      my += this.y[i]
      mv += this.v[i]
    }
    this.mean = { y: my / SEA_COLS, v: mv / SEA_COLS }
    if (this.washing) {
      const w = this.washing
      w.minY = Math.min(w.minY, this.mean.y)
      const age = this.clock - w.t0
      const back = w.minY < -15 && this.mean.y > -12 && Math.abs(this.mean.v) < 40
      if ((age > 3 / k && back) || age > 16 / k) {
        this.washing = null
        this.settling = true
        this.nextSurgeAt = this.clock + (0.8 + 0.8 * this.random()) / Math.sqrt(k)
      }
    }
    if (this.pull || this.washing || p.idleLaps <= 0) {
      if (this.pull || this.washing) this.nextSurgeAt = Math.max(this.nextSurgeAt, this.clock + 0.6)
      else this.nextSurgeAt = this.clock + 0.5
    } else if (this.clock >= this.nextSurgeAt) {
      this.startSurge(p)
    }
    this.pushes = this.pushes.filter((u) => this.clock - u.t < u.d + Math.max(...u.lag) + 0.05)
    return this.state
  }

  step(h, k, p) {
    const N = SEA_COLS
    const y = this.y
    const v = this.v
    const t = this.clock
    const pl = this.pull
    const acc = new Float64Array(N)
    for (let i = 0; i < N; i++) {
      let a
      if (pl) {
        // held: a stiff spring to where the finger has pulled it, strongest under the finger,
        // and it keeps sloshing gently while held
        const x = this.colX(i)
        const dx = (x - pl.x) / 150
        const w = 0.62 + 0.38 * Math.exp(-dx * dx)
        const amp = (2.5 + 0.025 * pl.D) * smooth01(pl.D / 40)
        const slosh = amp * (0.6 * Math.sin(t * 2.1 + i * 0.9) + 0.4 * Math.sin(t * 3.4 - i * 1.7 + 1.3))
        const target = pl.D * w + slosh
        a = WP * WP * (target - y[i]) - 2 * ZP * WP * v[i]
      } else {
        a = restoring(y[i], v[i], k, this.forces)
      }
      // the waves pushing it up the beach
      for (const u of this.pushes) a += u.A[i] * pulse(t - u.t - u.lag[i], u.d)
      // neighbours
      const yl = y[Math.max(0, i - 1)]
      const yr = y[Math.min(N - 1, i + 1)]
      const vl = v[Math.max(0, i - 1)]
      const vr = v[Math.min(N - 1, i + 1)]
      a += KY * k * k * (yl + yr - 2 * y[i]) + KV * k * (vl + vr - 2 * v[i])
      acc[i] = a
    }
    for (let i = 0; i < N; i++) {
      v[i] += acc[i] * h
      y[i] += v[i] * h
      // foam: fresh as the water runs up (the faster, the fresher), thinning as it drains
      const up = Math.max(0, v[i])
      this.fresh[i] += ((up / 120) * (1 - this.fresh[i]) * 3 - this.fresh[i] * (v[i] < 0 ? 0.7 : 0.12)) * h
      this.fresh[i] = clamp(this.fresh[i], 0, 1)
      // what the water carries (foam, its rippled surface) lags a little behind its edge
      this.shift[i] += (y[i] - this.shift[i]) * (1 - Math.exp(-h / 0.45))
      // running back down the sand (not the sea drawn back past the line): combed into flow
      // lines, and holding water in the hollows that drains away a moment after the edge passes
      const draining = smooth01((-v[i] - 8) / 62) * smooth01(y[i] / 30)
      this.ebb[i] += (draining - this.ebb[i]) * (1 - Math.exp(-h / 0.22))
      const holdT = draining * smooth01((y[i] - 10) / 40)
      this.hold[i] += (holdT - this.hold[i]) * (1 - Math.exp(-h / (holdT > this.hold[i] ? 0.25 : 0.6)))
      // its little lobes are gentle at the resting line and grow in as it comes up the beach
      const lobesT = 0.25 + 0.75 * smooth01(y[i] / 60)
      this.lobes[i] += (lobesT - this.lobes[i]) * (1 - Math.exp(-h / 0.3))
    }
    this.clock = t + h
    const stir = pl ? 1 : this.washing ? 0.8 : 0.25
    this.lobeClock += h * (0.5 + 2.5 * stir)
  }

  // what the shaders need, per point: (y, speed, freshness, carried shift) and (draining,
  // lingering, lobe size, unused), packed
  get state() {
    const o = this.out
    const b = this.outB
    for (let i = 0; i < SEA_COLS; i++) {
      o[i * 4] = this.y[i]
      o[i * 4 + 1] = this.v[i]
      o[i * 4 + 2] = this.fresh[i]
      o[i * 4 + 3] = this.shift[i]
      b[i * 4] = this.ebb[i]
      b[i * 4 + 1] = this.hold[i]
      b[i * 4 + 2] = this.lobes[i]
      b[i * 4 + 3] = 0
    }
    return {
      shore: o,
      shoreB: b,
      phase: this.phase,
      front: this.front,
      vel: this.vel,
      clock: this.clock % 2048,
      lobeClock: this.lobeClock % 2048,
      active: this.active,
    }
  }

  // a calm sea: the water at rest on its line, nothing coming in yet (dev scripts)
  reset() {
    for (const a of [this.y, this.v, this.fresh, this.shift, this.ebb, this.hold]) a.fill(0)
    this.lobes.fill(0.25)
    this.pushes = []
    this.pull = null
    this.washing = null
    this.mean = { y: 0, v: 0 }
    this.nextSurgeAt = this.clock + 0.5
  }

  // For screenshots: replay a full wash from a calm sea with a fixed step and hold it at
  // `frac` of the way through (0 = launch, ~0.2 = flowing over the bottom, ~0.45 = drawn back
  // off the top, 1 = washed back in).
  freezeAt(frac, p) {
    this.frozen = false
    for (const a of [this.y, this.v, this.fresh, this.shift, this.ebb, this.hold]) a.fill(0)
    this.lobes.fill(0.25)
    this.pushes = []
    this.pull = null
    this.washing = null
    const idle = { ...p, idleLaps: 0 }
    this.lastParams = idle
    this.startWash()
    const total = 7 / this.k(idle)
    const steps = Math.round(clamp(frac, 0, 0.999) * total * 60)
    for (let i = 0; i < steps; i++) this.update(1 / 60, idle)
    this.frozen = true
    return this.state
  }
}

export const WAVE_TIMING = { COMMIT_FRACTION, FLICK_SPEED, WASH_PUSH, SPEED_REF }
