// A record's strand: one spiral from the outer edge to the run-out, written and read at a constant
// surface speed (David, 2026-12-14: "this pattern is directly getting printed onto the vinyl… onto a
// thread, an individual strand on that vinyl"). The head stays on one radius line and steps inward one
// lane a turn; the platter turns under it, slower at the edge, quicker near the label, so a second of
// sound is always the same length of strand.
//
// The record's own frame: (x, y) cm from the spindle, angles counter-clockwise seen from its face. The
// strand starts on R_OUT at STRAND_START, the head's angle (9 o'clock on the label), so a record seated
// at its start stands upright, and its angle grows as it runs in; s (cm) is its length from there.
// θ turns past its start, its radius is R_OUT − LANE·θ/2π, so a turn further in is a lane further in.
//
//   radiusAt(s), lengthAt(r), angleAt(s)   the strand's centre line
//   strandAt(x, y) → { s, across }          a point of the record: the strand's s at its angle on that
//                                           turn, and how far out from its middle (cm)
//   platterAngle(s)                         the record's turn (counter-clockwise, radians) that puts s
//                                           under the head; it falls as s grows: the record turns
//                                           clockwise
//   sAt(t), timeAt(s)                       the clock: SPEED cm a second from the strand's start
//
// The strand is a string of frames (David, 2026-12-14: "a ring of the same pattern… actively printing
// frame by frame… then we can get all the particle movements as well, along with the beats"): every
// PITCH cm holds one print of the plate, TILE cm square, printed as the head passes it, with a
// hairline of groove before the next. A frame every FRAME_T s, so the sand's movement and the beats
// run along it.
//
//   tileAt(s), tileStart(k), tileEnd(k)     the frame at s, and where frame k's print lies
//   tilesFor(duration)                      the frames a take that long printed (every one the head
//                                           reached)
//   layersFor({ duration, frames, frameT | cuts })   the picture each frame shows (−1: none): a take
//                                           printed frame by frame has one a frame; an older take, one
//                                           a figure (at its cuts), repeated along the frames it held

export const RECORD_R = 15 // the disc, cm (a twelve-inch record)
export const LABEL_R = 5 // its label
export const SPINDLE_R = 0.36
export const R_OUT = 14.2 // the strand's first turn (its middle)
export const R_IN = 8.25 // its last: the run-out, where the column's side leaves room for the head's right half (turntable.js: the head is centred on its print point)
export const LANE = 1.0 // a turn's width, cm: one strand
export const TILE = 0.9 // a frame's print, square, in the strand
export const PITCH = 1.0 // a frame's place along the strand: its print and the hairline of groove after it
export const SPEED = 3.4 // cm of strand a second: a record holds 2 min, a minute writes half of it
export const HEAD_ANGLE = Math.PI // the head's radius line in the record's frame: straight left from the hub, at 9 o'clock (v10: the head rides a boom out of the column's left side; the record turns clockwise, so the strand runs straight up past it)
export const STRAND_START = HEAD_ANGLE // where the strand starts on the label: where the head is, so a record seated at its start stands upright (spin 0), as it does in the row
export const LENGTH = (Math.PI * (R_OUT * R_OUT - R_IN * R_IN)) / LANE
export const CAPACITY = LENGTH / SPEED // seconds a record holds
export const TURNS = (R_OUT - R_IN) / LANE
export const FRAME_T = PITCH / SPEED // seconds a frame
export const TILES = Math.ceil(LENGTH / PITCH) // the frames a record holds
const GAP = PITCH - TILE

const TAU = 2 * Math.PI

export const radiusAt = (s) => Math.sqrt(Math.max(0, R_OUT * R_OUT - (LANE * s) / Math.PI))
export const lengthAt = (r) => (Math.PI * (R_OUT * R_OUT - r * r)) / LANE
export const angleAt = (s) => (TAU * (R_OUT - radiusAt(s))) / LANE
export const sAt = (t) => SPEED * t
export const timeAt = (s) => s / SPEED
export const platterAngle = (s) => HEAD_ANGLE - STRAND_START - angleAt(s)

export function strandAt(x, y) {
  const rho = Math.hypot(x, y)
  let psi = (Math.atan2(y, x) - STRAND_START) % TAU
  if (psi < 0) psi += TAU
  const turn = Math.round((R_OUT - rho) / LANE - psi / TAU)
  const r = R_OUT - (LANE * (psi + TAU * turn)) / TAU
  return { s: lengthAt(r), across: rho - r, turn }
}

export const tileAt = (s) => Math.floor(s / PITCH)
export const tileStart = (k) => k * PITCH + GAP / 2
export const tileEnd = (k) => tileStart(k) + TILE
export const tilesFor = (duration) => Math.max(0, Math.ceil((sAt(duration) - GAP / 2) / PITCH - 1e-9))

/** The picture each of a take's frames shows (Int16Array, −1: none). A take printed frame by frame
 * keeps a picture a frame (frameT s apart: picture k is frame k at this layout, else the one at that
 * time); an older take kept a picture a figure, starting at its cuts, which repeats along the frames
 * its figure held. */
export function layersFor({ duration, frames, frameT = 0, cuts = null }) {
  const n = tilesFor(duration)
  const out = new Int16Array(n).fill(-1)
  if (!(frames > 0)) return out
  const same = frameT > 0 && Math.abs(frameT - FRAME_T) < 1e-9
  let j = 0
  for (let k = 0; k < n; k++) {
    if (same) {
      out[k] = k < frames ? k : -1
      continue
    }
    const t = (tileStart(k) + TILE / 2) / SPEED // the head in the frame's middle
    if (frameT > 0) j = Math.floor(t / frameT)
    else if (cuts) while (j < cuts.length - 2 && t >= cuts[j + 1]) j++
    out[k] = Math.min(frames - 1, j)
  }
  return out
}
