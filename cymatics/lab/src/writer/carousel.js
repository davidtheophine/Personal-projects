// The row of records floating over the machine (David, 2026-12-14: "a carousel of records and vinyls,
// floating horizontally in the air… browse through it left to right"). The blank is always first;
// then the written ones, newest first. One is in focus at a time, forward of the rest; drag, flick, the
// wheel or the arrows move along the row, and it always comes to rest on a record.
//
// A cover flow (v11; David: "the one in the center to be the focused one, so it's completely flat,
// while the other ones are almost stacked and turn vertically… as you move them, the one in focus
// should always turn to face"): the record in focus faces you square, forward of the rest; the others
// stand in a stack either side, a few cm apart, each turned on its vertical axis toward the middle.
// As the row moves, a record coming out of a stack turns to face you as it reaches the middle, and the
// one leaving turns into the other stack. Its turn is where it is along the row, so it never spins
// round its own middle and never passes through its neighbour (writer-check row).
//
//   const R = new Row()
//   R.setCount(n)
//   R.pos, R.vel        where the row is (in records: 2.5 is half-way from the third to the fourth),
//                       and how fast it's moving (records a second)
//   R.focus             the record in focus (the nearest)
//   R.grab(); R.drag(d); R.release(v)   a hand on it: d records since the last drag, v its speed at
//                       the release (records a second); past either end it gives a little
//   R.go(i), R.nudge(k) glide to record i, or k records on
//   R.step(dt)
//
//   slot(o) → { x, z, yaw, hidden }   where a record o places from the focus sits (cm, from the row's
//                       middle; yaw, radians: the stacks turn toward the middle); past VISIBLE it tucks
//                       in behind the last, hidden once it's covered
//   VISIBLE             how many either side are in the picture
export const VISIBLE = 4
const GAP = 27 // cm from the record in focus to the first of each stack: their rims 6.6 cm apart seen from the front
const PITCH = 6 // cm between the stacked ones: a fifth of a record, almost stacked
const FORWARD = 12 // the record in focus stands this far forward of the stacks
const SIDE_YAW = 1.2 // the stacks' turn toward the middle (radians, 69°): their faces still read, never edge-on
const TUCK = 6 // past the last in the picture, a record goes this far straight back behind it, then it's hidden
const BEND = 1 - PITCH / GAP // the way in from a stack: quick at first, down to the stack's own pace at its edge
const OMEGA = 11 // the glide's spring (rad/s): critically damped, at rest in about half a second
const CARRY = 0.28 // a flick carries on for its speed × this
const GIVE = 0.45 // past either end, at most this far

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const ease = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1)
  return u * u * (3 - 2 * u)
}
const give = (e) => (GIVE * e) / (e + 2 * GIVE)

export class Row {
  constructor() {
    this.count = 1
    this.pos = 0
    this.vel = 0
    this.raw = 0
    this.target = 0
    this.held = false
  }

  get focus() {
    return clamp(Math.round(this.pos), 0, this.count - 1)
  }

  setCount(n) {
    this.count = Math.max(1, n)
    if (!this.held) this.target = clamp(this.target ?? Math.round(this.pos), 0, this.count - 1)
  }

  banded(x) {
    const hi = this.count - 1
    if (x < 0) return -give(-x)
    if (x > hi) return hi + give(x - hi)
    return x
  }

  grab() {
    this.held = true
    this.raw = this.pos
    this.vel = 0
    this.target = null
  }

  drag(d) {
    if (!this.held) this.grab()
    this.raw += d
    this.pos = this.banded(this.raw)
  }

  release(v = 0) {
    this.held = false
    this.vel = v
    this.target = clamp(Math.round(this.pos + v * CARRY), 0, this.count - 1)
  }

  go(i) {
    this.held = false
    this.target = clamp(Math.round(i), 0, this.count - 1)
  }

  nudge(k) {
    this.go((this.target ?? this.focus) + k)
  }

  step(dt) {
    if (this.held || this.target == null) return
    const n = Math.max(1, Math.ceil(dt / (1 / 240)))
    const h = dt / n
    for (let i = 0; i < n; i++) {
      const a = -OMEGA * OMEGA * (this.pos - this.target) - 2 * OMEGA * this.vel
      this.vel += a * h
      this.pos += this.vel * h
    }
    if (Math.abs(this.pos - this.target) < 1e-5 && Math.abs(this.vel) < 1e-4) {
      this.pos = this.target
      this.vel = 0
    }
  }
}

export function slot(o) {
  const a = Math.abs(o)
  const sign = Math.sign(o)
  if (a > VISIBLE) {
    // past the last in the picture it tucks in straight behind it, as turned as it, and it's hidden only
    // once it's covered, so no record pops in or out of view (writer-check row)
    const end = slot(sign * VISIBLE)
    return { x: end.x, z: end.z - TUCK * Math.min(1, a - VISIBLE), yaw: end.yaw, hidden: a > VISIBLE + 1 }
  }
  const e = ease(0, 1, a)
  const x = sign * (a <= 1 ? GAP * a * (1 + BEND * (1 - a)) : GAP + PITCH * (a - 1))
  return { x, z: FORWARD * (1 - e), yaw: -sign * SIDE_YAW * e, hidden: false }
}
