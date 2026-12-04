// An envelope opening into a sheet, and the sheet put away again, on one clock (the studio's
// Open & close; the app's next). The middle of the screen, where the envelope sits on its shelf,
// is where the letter comes from and goes back to; every part overlaps the next, nothing waits:
//
// Open: the envelope turns over on its shelf, its flap swinging open as its back comes round,
// then drops briskly away off the bottom of the screen. The letter stays where it was, in the
// middle, so it slides out of the pocket as the envelope falls away — and the moment it's clear,
// while the envelope's still falling, it springs open like an accordion from the middle, up and
// down at once, coming toward you until it fills the screen: a sheet of paper, its handle pressed
// into its top.
// Close (a pull down from the top): the paper folds back into the middle, the top coming down and
// the bottom up, every crease at once, as it settles back. The envelope comes up from below the
// screen at its own slower pace, floating clear below the letter — never touching it — and as
// the letter shuts it slides up round it, takes it where it is, and turns back over onto its
// shelf, its flap shutting as it turns.
//
// A pose (3D: y down the screen, z toward you, pt):
//   turn, flap        the envelope turned over (0 its front toward you) and its flap open
//   envTop, envZ      the envelope's top edge (its pocket's mouth)
//   letterY, letterZ  the top of the letter's middle panel (its packet, folded)
//   fold              how folded the letter is (0 open … 1 folded)
//   u                 how far it's scrolled, open
//   recede            the shelves falling back behind it
//   envAlpha, letterAlpha  1, but for Reduce Motion's crossfade
// Pure maths, worklets, so the app can drive it from one clock on the UI thread.

import { DRAWER, EASE_IN_OUT, EASE_OUT, ENVELOPE_SINK, TURN_LIFT, bezier, spring } from './envelopeMotion.js'
import { PANEL, foldOpens, sheetWindow } from './sheetFold.js'

/** pt: the paper's top edge on screen once it's a sheet (just under the status bar). */
export const SHEET_TOP = 58
/** pt of the screen either side of the sheet: enough to see the paper's edges. */
export const SHEET_INSET = 8
/** pt of paper below the letter's last line, on screen, scrolled to its end: clear of the home bar. */
export const SHEET_END = 64
/** pt of pull down from the top that folds the sheet most of the way into its packet. */
export const PULL_FULL = 340

function clamp01(x) {
  'worklet'
  return Math.min(1, Math.max(0, x))
}

function eased(ms, at, dur, curve) {
  'worklet'
  return bezier(curve, clamp01((ms - at) / dur))
}

/**
 * Where everything goes, for a screen { w, h, cy, P (the lens) }, the envelope { w, h, tip: how far
 * its open flap stands above its mouth }, and the letter, W wide and L long, its last line ending
 * `contentEnd` pt down it.
 */
export function sheetLayout(screen, env, W, L, contentEnd = L) {
  'worklet'
  const s = (screen.w - 2 * SHEET_INSET) / W
  // toward you until the paper fills the screen's width. Every sheet comes up from the foot of the
  // screen, its last line resting SHEET_END above it and the paper running on past: a long one
  // reaches up to just under the status bar (and scrolls), a short one only as far as it needs
  const lift = screen.P * (1 - 1 / s)
  const topSeen = Math.max(SHEET_TOP, screen.h - SHEET_END - contentEnd * s)
  const short = topSeen > SHEET_TOP + 0.5
  const top = screen.cy + (topSeen - screen.cy) / s
  const win = sheetWindow(L)
  const restTop = screen.cy - env.h / 2
  const pocketY = env.h - PANEL - 3
  // folded, the letter is its middle panel (the one the rest fold onto), in the pocket in the
  // middle of the screen; open, that panel's where it's read
  const inTop = restTop + pocketY
  const anchor = top + win.anchor * PANEL
  // the sheet runs on past the foot of the screen, like a sheet that's attached there: scrolled
  // all the way, its last line rests SHEET_END above the foot, and the paper never comes up off it
  const view = (screen.h - SHEET_TOP) / s
  const range = Math.max(0, Math.min(L - view - 2 / s, contentEnd + SHEET_END / s - view))
  // the envelope out of sight below the screen, its open flap and all: where it comes up from,
  // and where it drops to
  const offTop = screen.h + 140
  const dropTop = offTop
  // the packet's front: the top panel, its letterhead
  const face = 0
  return { s, lift, top, topSeen, short, win, panels: win.panels, restTop, pocketY, inTop, anchor, face, offTop, dropTop, range: short ? 0 : range, cy: screen.cy, envH: env.h, tip: env.tip ?? 0.64 * env.h }
}

/** How open each of the letter's creases is, for how folded it is (0 open … 1 folded). */
export function sheetOpens(lay, fold) {
  'worklet'
  return foldOpens(fold, lay.panels)
}

/** The envelope's depth: lifted as it turns, sunk back the further down it's gone. */
function envDepth(lay, top, turn) {
  'worklet'
  const down = clamp01((top - lay.restTop) / (lay.offTop - lay.restTop))
  return TURN_LIFT * Math.sin(Math.PI * turn) - ENVELOPE_SINK * down * down
}

// pt the envelope floats below the folding letter, rising — its open flap's tip clear of the
// paper's lowest edge — before it takes it
const FLOAT_GAP = 30

// a plain S-curve: gentle at both ends
function sway(ms, at, dur) {
  'worklet'
  const t = clamp01((ms - at) / dur)
  return t * t * (3 - 2 * t)
}

// A critically damped spring released toward 1, reaching it exactly at `settle` ms: it leaves
// at once and eases in, as paper springs open when it's let go.
function release(ms, settle) {
  'worklet'
  if (ms <= 0) return 0
  if (ms >= settle) return 1
  return spring(ms, settle, 1) / spring(settle, settle, 1)
}

/** At rest on the shelf. */
export function shelfPose(lay) {
  'worklet'
  return { turn: 0, flap: 0, envTop: lay.restTop, envZ: 0, letterY: lay.inTop, letterZ: 0.6, fold: 1, u: 0, recede: 0, envAlpha: 1, letterAlpha: 1 }
}

/** The open's parts, in ms: when each starts and how long it runs. */
export function sheetOpenTimes() {
  'worklet'
  return {
    turn: { at: 0, ms: 400 },
    flap: { at: 160, ms: 320 },
    // it drops once the flap's open, so the letter only leaves through an open flap — and
    // briskly, so the letter's out while the envelope's still falling
    drop: { at: 280, ms: 420 },
    // clear of the pocket by about 460 ms: at once it springs open, and comes toward you as it does
    settle: { at: 440, ms: 460 },
    lift: { at: 460, ms: 430 },
    unfold: { at: 462, ms: 440 },
    recede: { at: 0, ms: 560 },
    total: 902,
  }
}

/** The pose `ms` into opening (past its end it holds open, ready to read). */
export function sheetOpenPose(ms, lay) {
  'worklet'
  const T = sheetOpenTimes()
  const turn = eased(ms, T.turn.at, T.turn.ms, EASE_IN_OUT)
  const envTop = lay.restTop + (lay.dropTop - lay.restTop) * eased(ms, T.drop.at, T.drop.ms, EASE_IN_OUT)
  const w = eased(ms, T.lift.at, T.lift.ms, EASE_IN_OUT)
  const fold = 1 - release(ms - T.unfold.at, T.unfold.ms)
  return {
    turn,
    flap: spring(ms - T.flap.at, T.flap.ms, 0.8),
    envTop,
    envZ: envDepth(lay, envTop, turn),
    // the letter stays in the middle as the envelope falls away from it
    letterY: lay.inTop + (lay.anchor - lay.inTop) * eased(ms, T.settle.at, T.settle.ms, EASE_IN_OUT),
    letterZ: 0.6 + (lay.lift - 0.6) * w,
    fold,
    u: 0,
    recede: eased(ms, T.recede.at, T.recede.ms, EASE_OUT),
    envAlpha: 1,
    letterAlpha: 1,
  }
}

// --- turned over first --------------------------------------------------------------------------
// A tap turns the envelope over where it sits: its back toward you, a little nearer, the shelves
// falling back a way. Lifting its flap opens it: the flap goes with the finger, and let go past a
// point it carries on open, the envelope drops away and the letter springs open as before. Let go
// short of it, the flap falls shut again; a tap turns the envelope back over onto its shelf.

/** pt the envelope comes toward you, turned over, so its back is seen a little closer. */
export const BACK_Z = 110
/** How far the shelves fall back while it's turned over (1: as far as when it's open). */
export const BACK_RECEDE = 0.5
/** ms to turn over (and back). */
export const TURN_MS = 440
/** Of the flap: let go with it past this much open, and the letter comes out. */
export const FLAP_COMMIT = 0.38

/** How far it's turned over, `ms` into the turn (0 its front … 1 its back toward you). */
export function turnOf(ms) {
  'worklet'
  return eased(ms, 0, TURN_MS, EASE_IN_OUT)
}

/** Turned over (`turn` 0 → 1) where it sits, nearer as it turns, its flap lifted `flap` (0 … 1). */
export function sheetBackPose(lay, turn, flap) {
  'worklet'
  const z = BACK_Z * turn + TURN_LIFT * Math.sin(Math.PI * turn)
  return { turn, flap, envTop: lay.restTop, envZ: z, letterY: lay.inTop, letterZ: z + 0.6, fold: 1, u: 0, recede: BACK_RECEDE * turn, envAlpha: 1, letterAlpha: 1 }
}

/**
 * How open the flap is with the finger `lift` pt above where it took hold: the flap's tip, `tip`
 * pt below its fold when shut, goes with the finger, up over the fold and on to stand above it.
 */
export function flapFor(lift, tip) {
  'worklet'
  const c = 1 - Math.max(0, lift) / Math.max(1, tip)
  return Math.acos(Math.max(-1, Math.min(1, c))) / Math.PI
}

/** The lift that has the flap `flap` open (flapFor's inverse). */
export function liftFor(flap, tip) {
  'worklet'
  return Math.max(1, tip) * (1 - Math.cos(Math.PI * clamp01(flap)))
}

/** The rest of the open, from turned over with its flap `flap0` open, in ms. */
export function sheetOutTimes(flap0) {
  'worklet'
  const f = clamp01(flap0 || 0)
  // the flap the rest of the way open (quicker the further it's been lifted); the envelope drops
  // once it's most of the way, so the letter only ever leaves through an open flap
  const flapMs = 120 + 200 * (1 - f)
  const d = 0.45 * flapMs
  return {
    flap: { at: 0, ms: flapMs },
    drop: { at: d, ms: 420 },
    settle: { at: d + 160, ms: 460 },
    lift: { at: d + 180, ms: 430 },
    unfold: { at: d + 182, ms: 440 },
    recede: { at: 0, ms: 520 },
    total: d + 182 + 440,
  }
}

/** The pose `ms` into the open from turned over, its flap let go `flap0` open. */
export function sheetOutPose(ms, lay, flap0) {
  'worklet'
  const T = sheetOutTimes(flap0)
  const f = clamp01(flap0 || 0)
  const dropT = eased(ms, T.drop.at, T.drop.ms, EASE_IN_OUT)
  const envTop = lay.restTop + (lay.dropTop - lay.restTop) * dropT
  const down = clamp01((envTop - lay.restTop) / (lay.offTop - lay.restTop))
  // near you while it was turned over, it goes back as it drops — the letter with it while it's
  // still in the pocket, then on toward you as it opens
  const near = BACK_Z * (1 - dropT)
  const w = eased(ms, T.lift.at, T.lift.ms, EASE_IN_OUT)
  return {
    turn: 1,
    flap: f + (1 - f) * spring(ms - T.flap.at, T.flap.ms, 0.8),
    envTop,
    envZ: near - ENVELOPE_SINK * down * down,
    letterY: lay.inTop + (lay.anchor - lay.inTop) * eased(ms, T.settle.at, T.settle.ms, EASE_IN_OUT),
    letterZ: (near + 0.6) * (1 - w) + lay.lift * w,
    fold: 1 - release(ms - T.unfold.at, T.unfold.ms),
    u: 0,
    recede: BACK_RECEDE + (1 - BACK_RECEDE) * eased(ms, T.recede.at, T.recede.ms, EASE_OUT),
    envAlpha: 1,
    letterAlpha: 1,
  }
}

/** How folded the letter is `ms` into the open from turned over. */
export function outFold(ms, flap0) {
  'worklet'
  const T = sheetOutTimes(flap0)
  return 1 - release(ms - T.unfold.at, T.unfold.ms)
}

/** The close's parts, in ms. */
export function sheetCloseTimes() {
  'worklet'
  return {
    fold: { at: 0, ms: 420 },
    settle: { at: 0, ms: 420 },
    // the envelope comes up from below the screen at its own, slower pace while the paper folds:
    // peeking up into view, its open flap floating clear below the letter as it shuts ...
    rise: { at: 100, ms: 300 },
    // ... and once it has shut, it slides up the rest of the way and takes it (its pocket only
    // ever takes a packet: rising round paper still folding, it would cut through it)
    take: { at: 380, ms: 255 },
    flap: { at: 600, ms: 300 }, // shutting as soon as the letter's in, shut before the back turns away
    turn: { at: 660, ms: 330 },
    recede: { at: 640, ms: 350 },
    total: 990,
  }
}

/**
 * The pose `ms` into closing. Nothing overshoots on the way back: a fold pressed past shut, or
 * a flap past the pocket, would pass through the paper.
 */
export function sheetClosePose(ms, lay) {
  'worklet'
  const T = sheetCloseTimes()
  // up into view to float below the letter — its open flap's tip clear of it — then up round it
  const floatTop = lay.inTop + PANEL + FLOAT_GAP + lay.tip
  const envTop = lay.offTop + (floatTop - lay.offTop) * sway(ms, T.rise.at, T.rise.ms) + (lay.restTop - floatTop) * eased(ms, T.take.at, T.take.ms, EASE_IN_OUT)
  const turn = 1 - eased(ms, T.turn.at, T.turn.ms, EASE_IN_OUT)
  const settle = eased(ms, T.settle.at, T.settle.ms, EASE_IN_OUT)
  const fold = eased(ms, T.fold.at, T.fold.ms, EASE_IN_OUT)
  const letterZ = lay.lift + (0.6 - lay.lift) * settle
  const rising = ms < T.take.at + T.take.ms
  // rising to it, the envelope comes up at the letter's own depth, so the letter goes into a
  // pocket its own size seen from here — never wider, its edges never past the envelope's
  const envZ = rising ? letterZ - 0.6 : envDepth(lay, envTop, turn)
  return {
    turn,
    flap: 1 - spring(ms - T.flap.at, T.flap.ms, 1),
    envTop,
    envZ,
    letterY: lay.anchor + (lay.inTop - lay.anchor) * settle,
    letterZ: rising ? letterZ : envZ + 0.6,
    fold,
    u: 0,
    recede: 1 - eased(ms, T.recede.at, T.recede.ms, EASE_IN_OUT),
    envAlpha: 1,
    letterAlpha: 1,
  }
}

/** How folded the letter is `ms` into the open (1 in its envelope … 0 open), without a layout. */
export function openFold(ms) {
  'worklet'
  const T = sheetOpenTimes()
  return 1 - release(ms - T.unfold.at, T.unfold.ms)
}

/** How folded it is `ms` into the close (0 open … 1 folded). */
export function closeFold(ms) {
  'worklet'
  const T = sheetCloseTimes()
  return eased(ms, T.fold.at, T.fold.ms, EASE_IN_OUT)
}

/** Open and read: the sheet, scrolled u. */
export function sheetPose(lay, u) {
  'worklet'
  const p = sheetOpenPose(1e9, lay)
  p.u = u
  return p
}

/**
 * Reduce Motion: no turning, rolling or travel. The envelope stays on its shelf and fades as
 * the sheet fades in, open, where it's read (and back, closing).
 */
export function reducedPose(lay, opening, ms) {
  'worklet'
  const t = eased(ms, 0, 220, EASE_OUT)
  const k = opening ? t : 1 - t
  const open = sheetPose(lay, 0)
  return { ...shelfPose(lay), letterY: open.letterY, letterZ: open.letterZ, fold: 0, recede: k, envAlpha: 1 - k, letterAlpha: k, reduced: true }
}

/** Is the letter in its envelope's pocket? (Then it's drawn between the pocket's layers.) */
export function sheetInPocket(lay, pose) {
  'worklet'
  return pose.letterY + PANEL > pose.envTop + 0.5 && pose.letterY < pose.envTop + lay.envH - 1 && pose.envTop < lay.offTop - 1
}

// x for which the curve is at y (it only rises): the time a progress is reached
function unease(curve, y) {
  'worklet'
  if (y <= 0) return 0
  if (y >= 1) return 1
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (bezier(curve, mid) < y) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/**
 * How far a pull down from the top has the close got: ms into it, for pt pulled on screen. The
 * fold goes with the finger from the first point of the pull (three quarters folded at a full
 * pull), and the rest of the close keeps pace with it, so letting go carries on from there.
 */
export function pullTime(pt) {
  'worklet'
  const T = sheetCloseTimes()
  return T.fold.at + T.fold.ms * unease(EASE_IN_OUT, 0.75 * clamp01(pt / PULL_FULL))
}

/**
 * The preview's loop: open, read (it scrolls down a little and back, its top curling over),
 * put away, rest on the shelf — and round, ending where it began.
 */
export function sheetCycle() {
  'worklet'
  const open = sheetOpenTimes().total
  const close = sheetCloseTimes().total
  const read = 2600
  const rest = 900
  return { open, read, close, rest, total: open + read + close + rest }
}

export function sheetCyclePose(ms, lay, reduce = false) {
  'worklet'
  const C = sheetCycle()
  const t = ((ms % C.total) + C.total) % C.total
  if (t < C.open) return reduce ? reducedPose(lay, true, t) : sheetOpenPose(t, lay)
  if (t < C.open + C.read) {
    // read: the page slides up a way, rests, and comes back down to the top
    const r = t - C.open
    const down = eased(r, 350, 850, EASE_IN_OUT)
    const back = eased(r, 1550, 800, EASE_IN_OUT)
    const reach = Math.min(320, lay.range)
    return reduce ? reducedPose(lay, true, 1e9) : sheetPose(lay, reach * (down - back))
  }
  if (t < C.open + C.read + C.close) return reduce ? reducedPose(lay, false, t - C.open - C.read) : sheetClosePose(t - C.open - C.read, lay)
  return shelfPose(lay)
}

/** The loop's moments, labelled, for the preview's timeline. */
export function sheetCyclePhases() {
  const C = sheetCycle()
  const o = sheetOpenTimes()
  const c = sheetCloseTimes()
  const back = C.open + C.read
  return [
    { key: 'turn', label: 'Turns over, flap opening', at: 0, open: true },
    { key: 'out', label: 'Drops away from the letter', at: o.drop.at, open: true },
    { key: 'unfold', label: 'Opens out from the middle', at: o.unfold.at, open: true },
    { key: 'read', label: 'Read: the page slides up', at: C.open + 350, open: true },
    { key: 'fold', label: 'Folds into the middle', at: back, open: false },
    { key: 'rise', label: 'The envelope comes up, floating below', at: back + c.rise.at + 100, open: false },
    { key: 'take', label: 'It slides up round the letter', at: back + c.take.at, open: false },
    { key: 'shelf', label: 'Turns back onto the shelf', at: back + c.turn.at, open: false },
  ]
}

// --- how open the flap is, by phase (for its give: MailShelf's frame callback) -----------------

/** The flap `ms` into the open from the shelf (0 shut … 1 open). */
export function openFlap(ms) {
  'worklet'
  const T = sheetOpenTimes()
  return spring(ms - T.flap.at, T.flap.ms, 0.8)
}

/** The flap `ms` into the open from turned over, let go `flap0` open. */
export function outFlapAt(ms, flap0) {
  'worklet'
  const T = sheetOutTimes(flap0)
  const f = clamp01(flap0 || 0)
  return f + (1 - f) * spring(ms - T.flap.at, T.flap.ms, 0.8)
}

/** The flap `ms` into the close. */
export function closeFlap(ms) {
  'worklet'
  const T = sheetCloseTimes()
  return 1 - spring(ms - T.flap.at, T.flap.ms, 1)
}
