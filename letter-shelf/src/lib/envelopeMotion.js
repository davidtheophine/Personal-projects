// An envelope opening and closing, on one clock: the choreography the studio previews and the
// app will play. Every part overlaps the next, so it reads as one movement and nothing waits:
//
// Open: the envelope turns over, its flap swinging open as soon as its back comes round; then it
// drops past the bottom of the screen to wait there, and the letter, left behind as it falls
// away, lifts and unfolds in the same movement.
// Close: the letter folds as the envelope rises to meet it, and the two arrive together; then the
// flap shuts as the envelope turns back over onto its shelf.
//
// Each part is a progress value, 0 on the shelf and 1 with the letter open:
//   turn    the envelope turned over (0 its front toward you, 1 its back)
//   flap    its top flap (0 shut, 1 swung open onto the front panel's plane)
//   drop    the envelope dropped to wait at the bottom of the screen
//   rise    the letter lifted from the pocket to where it's read
//   o1, o2  the letter's two creases (0 folded, 1 open; the unfold's spring carries them a hair
//           past 1, the paper's flutter)
//   recede  the shelves falling back behind the letter
// from a time in ms since the open (or the close) began. Pure maths, all worklets, so the app can
// drive the whole thing from one clock on the UI thread.

/** pt of the envelope's top edge that shows above the bottom of the screen while it waits. */
export const ENVELOPE_PEEK = 40
/** pt the envelope sinks back into the page as it drops, behind the letter. */
export const ENVELOPE_SINK = 40
/** pt the envelope rises toward you at the middle of turning over. */
export const TURN_LIFT = 40
/** pt the letter lifts from its place in the pocket to where it's read. */
export const OPEN_RISE = 44
/** pt the letter comes toward you as it lifts and unfolds. */
export const LETTER_LIFT = 24

// The curves (the animate skill's own): strong ease-in-out for moves on screen, a strong
// ease-out for arriving, and the iOS drawer curve for the envelope settling at the bottom.
export const EASE_IN_OUT = [0.77, 0, 0.175, 1]
export const EASE_OUT = [0.23, 1, 0.32, 1]
export const DRAWER = [0.32, 0.72, 0, 1]

function clamp01(x) {
  'worklet'
  return Math.min(1, Math.max(0, x))
}

// A CSS cubic-bezier easing (x1, y1, x2, y2) at x, solved by bisection (robust for any curve).
export function bezier(c, x) {
  'worklet'
  if (x <= 0) return 0
  if (x >= 1) return 1
  const ax = 3 * c[0]
  const bx = 3 * (c[2] - c[0]) - ax
  const cx = 1 - ax - bx
  let lo = 0
  let hi = 1
  let t = x
  for (let i = 0; i < 26; i++) {
    t = (lo + hi) / 2
    const xt = ((cx * t + bx) * t + ax) * t
    if (xt < x) lo = t
    else hi = t
  }
  const ay = 3 * c[1]
  const by = 3 * (c[3] - c[1]) - ay
  const cy = 1 - ay - by
  return ((cy * t + by) * t + ay) * t
}

/**
 * A spring released from 0 toward 1: damping ratio `zeta`, staying within 1% of 1 after
 * `settle` ms. Below a ratio of 1 it overshoots and comes back.
 */
export function spring(ms, settle, zeta) {
  'worklet'
  if (ms <= 0) return 0
  const t = ms / 1000
  const T = Math.max(0.01, settle / 1000)
  if (zeta >= 0.999) {
    const w = 6.64 / T
    return 1 - Math.exp(-w * t) * (1 + w * t)
  }
  const z = Math.max(0.05, zeta)
  const k = Math.sqrt(1 - z * z)
  const w = Math.log(100 / k) / (z * T)
  const wd = w * k
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / k) * Math.sin(wd * t))
}

/**
 * When each part of the open starts and how long it runs, in ms, from the app's tuning
 * ({ liftMs, flapMs, pullMs, unfoldMs, bounce, stagger }).
 */
export function openTimes(tn) {
  'worklet'
  const turn = { at: 0, ms: tn.liftMs * 0.9 }
  // the flap starts as the back comes round (half way over) and is open as it lands
  const flap = { at: turn.ms * 0.4, ms: tn.flapMs * 0.85 }
  // the envelope drops as it lands, and the letter it leaves behind lifts and unfolds with it
  const drop = { at: turn.ms * 0.87, ms: tn.pullMs * 0.6 }
  const rise = { at: drop.at + 50, ms: tn.pullMs * 0.5 }
  const crease1 = { at: drop.at + 70, ms: tn.unfoldMs * 0.8 }
  const crease2 = { at: crease1.at + tn.stagger, ms: tn.unfoldMs * 0.8 }
  const recede = { at: 0, ms: turn.ms + 80 }
  const total = Math.max(drop.at + drop.ms, rise.at + rise.ms, crease2.at + crease2.ms)
  return { turn, flap, drop, rise, crease1, crease2, recede, total }
}

/**
 * The close's parts: the letter folds as the envelope rises to meet it (it gives the last few
 * degrees of the fold as it goes in, as paper does), then the flap shuts as it turns back.
 */
export function closeTimes(tn) {
  'worklet'
  const crease2 = { at: 0, ms: 300 }
  const crease1 = { at: 15, ms: 300 }
  const drop = { at: 0, ms: tn.pullMs * 0.53 }
  const rise = { at: 0, ms: tn.pullMs * 0.44 }
  const turn = { at: drop.at + drop.ms * 0.82, ms: tn.liftMs * 0.9 }
  // shut by the time its back turns away (half way over)
  const flap = { at: turn.at - 30, ms: tn.flapMs * 0.62 }
  const recede = { at: turn.at, ms: turn.ms + 40 }
  return { turn, flap, drop, rise, crease1, crease2, recede, total: Math.max(turn.at + turn.ms, recede.at + recede.ms) }
}

function eased(ms, part, curve) {
  'worklet'
  return bezier(curve, clamp01((ms - part.at) / part.ms))
}

/** The pose `ms` into opening (past its total it holds open, the springs settling). */
export function openPose(ms, tn) {
  'worklet'
  const T = openTimes(tn)
  return {
    turn: eased(ms, T.turn, EASE_IN_OUT),
    flap: spring(ms - T.flap.at, T.flap.ms, 0.8),
    drop: eased(ms, T.drop, DRAWER),
    rise: eased(ms, T.rise, EASE_OUT),
    o1: spring(ms - T.crease1.at, T.crease1.ms, tn.bounce),
    o2: spring(ms - T.crease2.at, T.crease2.ms, tn.bounce),
    recede: eased(ms, T.recede, EASE_OUT),
  }
}

/**
 * The pose `ms` into closing. Nothing overshoots on the way back: a crease folded past shut, or
 * a flap pressed past the pocket, would pass through the paper.
 */
export function closePose(ms, tn) {
  'worklet'
  const T = closeTimes(tn)
  return {
    turn: 1 - eased(ms, T.turn, EASE_IN_OUT),
    flap: 1 - spring(ms - T.flap.at, T.flap.ms, 1),
    drop: 1 - eased(ms, T.drop, EASE_IN_OUT),
    rise: 1 - eased(ms, T.rise, EASE_IN_OUT),
    o1: 1 - spring(ms - T.crease1.at, T.crease1.ms, 1),
    o2: 1 - spring(ms - T.crease2.at, T.crease2.ms, 1),
    recede: 1 - eased(ms, T.recede, EASE_IN_OUT),
  }
}

/**
 * Where the envelope and its letter are, for a screen ({ cy: the shelf's centre line, h: the
 * screen's height, P: the lens }), the envelope's size and the folded letter's height.
 */
export function envelopeLayout(screen, env = { w: 360, h: 172 }, letterH = 160) {
  'worklet'
  const restTop = screen.cy - env.h / 2
  const pocketY = env.h - letterH - 3
  // the envelope's top edge ENVELOPE_PEEK above the screen's foot, seen at its sunk depth
  const peekTop = screen.cy + ((screen.h - ENVELOPE_PEEK - screen.cy) * (screen.P + ENVELOPE_SINK)) / screen.P
  const inCy = restTop + pocketY + letterH / 2
  return { restTop, peekTop, pocketY, inCy, outCy: inCy - OPEN_RISE, letterH, envH: env.h }
}

/** The envelope's top edge (the pocket's mouth), for a pose. */
export function envelopeTop(lay, pose) {
  'worklet'
  return lay.restTop + (lay.peekTop - lay.restTop) * pose.drop
}

/** The letter's centre line (folded or open, it stays centred on it). */
export function letterCentre(lay, pose) {
  'worklet'
  return lay.inCy + (lay.outCy - lay.inCy) * pose.rise
}

/** Is any of the letter in the pocket? Then it's drawn between the pocket's layers. */
export function isInPocket(lay, pose) {
  'worklet'
  return letterCentre(lay, pose) + lay.letterH / 2 > envelopeTop(lay, pose) + 0.5
}

/**
 * One whole loop, for a preview: open, hold to read, close, rest on the shelf, again. Returns
 * how long each part is.
 */
export function cycle(tn, holdOpen = 1400, holdShut = 900) {
  'worklet'
  const open = openTimes(tn).total
  const close = closeTimes(tn).total
  return { open, close, holdOpen, holdShut, total: open + holdOpen + close + holdShut }
}

/** The pose at `ms` into the loop (any time: it wraps). */
export function cyclePose(ms, tn, holdOpen = 1400, holdShut = 900) {
  'worklet'
  const C = cycle(tn, holdOpen, holdShut)
  const t = ((ms % C.total) + C.total) % C.total
  if (t < C.open + C.holdOpen) return openPose(t, tn)
  return closePose(Math.min(t - C.open - C.holdOpen, C.close + C.holdShut), tn)
}

/** The loop's moments, labelled, with when each starts: for the preview's timeline. */
export function cyclePhases(tn, holdOpen = 1400, holdShut = 900) {
  const C = cycle(tn, holdOpen, holdShut)
  const o = openTimes(tn)
  const c = closeTimes(tn)
  const back = C.open + C.holdOpen
  return [
    { key: 'turn', label: 'Turns over, flap opening', at: o.turn.at, open: true },
    { key: 'drop', label: 'Drops as the letter unfolds', at: o.drop.at, open: true },
    { key: 'read', label: 'Open to read', at: C.open, open: true },
    { key: 'fold', label: 'Folds as the envelope rises', at: back + c.crease2.at, open: false },
    { key: 'back', label: 'Flap shuts as it turns back', at: back + c.flap.at, open: false },
    { key: 'shelf', label: 'On the shelf', at: back + C.close, open: false },
  ]
}
