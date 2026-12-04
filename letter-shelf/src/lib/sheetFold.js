// The letter read as a sheet, the way the studio's Open & close plays it: the whole letter is
// one long sheet, the screen showing about five of the panels it was folded in.
//
// In its envelope those five are folded as an accordion round the middle one: creases turn and
// turn about, so the panels above the middle fold down in front of it and the panels below fold
// up behind it, and the whole thing closes like bellows, every crease at once, into the middle.
// The middle panel never moves: that's where the letter sits in its envelope, and where it
// opens from. Folded, the packet's front is the letter's top panel, its letterhead (and its
// handle) facing you; the rest of the letter is tucked under the window's foot.
//
// Out of the envelope it opens out from the middle and lies flat to be read: one page, that
// moves as a whole as you scroll — its top edge, letterhead and handle going up and off the
// screen, its foot coming up from below — as a sheet of paper you slide up would.
//
// Local coordinates, before it's placed in 3D: the window's top at y = 0, the open sheet in
// z = 0, y down the screen and z toward you; v runs down the sheet from its top edge. Strips
// are fold.js's ({ va, vb, y0, z0, theta, k }), so pieceMatrix, paintOrder and the light apply.

import { CLOSED_BAND, brightness } from './fold.js'
import { arc } from './scrollFold.js'

/** pt: the panels the letter was folded in (the typesetter sets the sheet in whole panels). */
export const PANEL = 160
/** The most panels the window folds: about what the screen shows. */
export const WINDOW_PANELS = 5
const MAX_TURN = (8 * Math.PI) / 180
const MIN_STRIP = 0.5
const TUCK = 1.2 // pt: the half-turn under the foot when it's all folded (the rest pressed flat behind)
const FOOT_TURN = 20 // pt: that half-turn, open (off the foot of the screen)
// Paper isn't board: it bends, it doesn't hinge. Folding, a crease is a rounded bend, sharp only
// once it's pressed flat; the panels between bow a little, alternately, as thin paper does on the
// move (and more the faster it moves: `flex`). Scrolled, the top panel turns back over a soft roll,
// its free edge lagging behind the turn (`curl`), the panel read before it wrapped round behind.
const ROUND = 9 // pt more of a crease's half-width at the middle of a fold (a soft bend, not a hinge)
const BOW = (7 * Math.PI) / 180 // a panel's ends turned this much either way at the middle of a fold
const FLEX = (9 * Math.PI) / 180 // and this much more at full flex
const BOW_STRIPS = 9 // pieces a bowing panel is cut into (odd: one sits square on its middle)
const ROLL = 11 // pt: the radius paper rolls back over at the top as it's read
const CURL = 0.45 // rad: how far a turning panel's free edge lags at full curl
const STUB = 36 // pt of the panel read before that's drawn, wrapped round behind

function clamp01(x) {
  'worklet'
  return Math.min(1, Math.max(0, x))
}

function smooth(e0, e1, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function bandStrips(phi, b) {
  'worklet'
  const byTurn = Math.ceil(Math.abs(phi) / MAX_TURN)
  const byWidth = Math.max(1, Math.floor((2 * b) / MIN_STRIP))
  return Math.max(1, Math.min(byTurn, byWidth))
}

/**
 * The panel the rest of a K-panel window fold onto. The creases turn and turn about from it, so
 * the sheet's top panel — the email's header — ends up outermost, facing you, only when an even
 * number of panels lie above it: five fold into the middle (2), four onto their third (2), and a
 * short sheet of three or two onto its top (0), its header staying where it is as the rest open
 * out below it.
 */
export function anchorOf(K) {
  'worklet'
  return K >= 4 ? 2 : 0
}

/**
 * The window for a sheet L pt long: how many of its panels it folds (five at most), its height,
 * and the panel the rest fold onto (anchorOf).
 */
export function sheetWindow(L, panel0) {
  'worklet'
  // (a default parameter's value isn't captured into a worklet, so it's read here, in the body)
  const panel = panel0 ?? PANEL
  const panels = Math.max(1, Math.min(WINDOW_PANELS, Math.round(L / panel)))
  return { panels, height: panels * panel, anchor: anchorOf(panels) }
}

/** Every crease folded the same way at once, an accordion: f 0 open … 1 folded. */
export function foldOpens(f, K) {
  'worklet'
  const out = []
  for (let k = 1; k < K; k++) out.push(1 - clamp01(f))
  return out
}

/**
 * The creases the window folds on, 1 … K−1, each { v, phi, b, sign, shut } for a pose's
 * openness. They turn and turn about from the anchor (anchorOf): the one just above it folds the
 * paper toward you (its faces meet, sign +1), the next away (its backs meet, −1), and so on, down
 * through it and on.
 */
export function sheetCreases(K, opens, soft, panel0) {
  'worklet'
  // (a default parameter's value isn't captured into a worklet, so it's read here, in the body)
  const panel = panel0 ?? PANEL
  const middle = anchorOf(K)
  const out = []
  for (let k = 1; k < K; k++) {
    const o = clamp01(opens[k - 1] ?? 1)
    const shut = 1 - o
    // a rounded bend while it's moving, tightening to a crease as it's pressed shut
    const b = CLOSED_BAND + (Math.max(soft, CLOSED_BAND) - CLOSED_BAND) * o + ROUND * Math.sin(Math.PI * shut) * (1 - shut)
    out.push({ v: k * panel, phi: Math.PI * shut, b, sign: (middle - k) % 2 === 0 ? 1 : -1, shut })
  }
  return out
}

/**
 * The open sheet, scrolled u. The page slides up as a whole; at the window's top it folds back,
 * at its creases but as paper does, not board: the panel at the top turns back on the crease below
 * it as that crease comes up — over a rounded roll (ROLL), not a hinge — flat when the crease is a
 * panel down, edge-on halfway, lying behind the page as the crease reaches the top; its free edge
 * lags the turn (`curl`, with the scroll's speed). Past the first panel, the one read before it is
 * wrapped round behind it in a roll the same size, so the page's top is always a soft roll.
 */
function openStrips(L, u, panel, Hw, curl) {
  'worklet'
  const out = []
  if (u <= 1e-6) {
    const vb = Math.min(L, Hw)
    if (vb > 0) out.push({ va: 0, vb, y0: 0, z0: 0, theta: 0, k: 1 })
    return out
  }
  const j = Math.floor(u / panel)
  const vj = j * panel
  const vh = Math.min(L, (j + 1) * panel)
  const f = Math.min(1, (u - vj) / panel)
  const phi = Math.PI * f
  const bh = (ROLL * phi) / 2 // the hinge's roll, either side of the crease
  const bt = j > 0 ? (ROLL * Math.PI) / 2 : 0 // the roll the panel read before wraps round
  const top = j > 0 ? Math.max(0, vj - bt - STUB) : 0
  const bodyA = vj + bt
  const bodyB = Math.max(bodyA, vh - bh)
  const lagEnd = curl * CURL * (bodyB > bodyA ? 1 : 0)
  // the heading at v (down the sheet): the page flat; the hinge's roll turning it φ; the panel,
  // its free end lagging; and the roll round behind into the panel read before
  // (the panel's turn, never forward of the page nor past lying flat behind it)
  const turned = (lag) => Math.min(Math.PI, Math.max(0, phi - lag))
  const heading = (v) => {
    if (v >= vh + bh) return 0
    if (v >= vh - bh) return phi * (1 - smooth(vh - bh, vh + bh, v))
    const lag = bodyB > bodyA ? lagEnd * Math.pow(Math.min(1, Math.max(0, (bodyB - v) / (bodyB - bodyA))), 2) : 0
    if (v >= bodyA || j === 0) return turned(lag)
    // into the roll round behind: half a turn more, the way the paper turns back
    return turned(lagEnd) + Math.PI * (1 - smooth(vj - bt, vj + bt, v))
  }
  // where to cut: the page in one piece, each roll and the panel finely
  const vs = []
  const span = (a, b, n) => {
    if (b <= a + 1e-6) return
    if (!vs.length || Math.abs(vs[vs.length - 1] - a) > 1e-6) vs.push(a)
    for (let i = 1; i <= n; i++) vs.push(a + ((b - a) * i) / n)
  }
  if (j > 0) {
    span(top, vj - bt, 1)
    span(vj - bt, vj + bt, 12)
  }
  span(bodyA, bodyB, Math.abs(lagEnd) > 1e-3 ? 6 : 1)
  span(bodyB, vh + bh, Math.max(1, Math.ceil(phi / MAX_TURN)))
  const end = Math.min(L, vh + bh + Hw)
  span(vh + bh, end, 1)
  if (vs.length < 2) return out
  // from the page's top (where it lies, slid up u), up through the rolls and the panel
  const n = vs.length
  const ys = new Array(n)
  const zs = new Array(n)
  let iPage = 0
  for (let i = 0; i < n; i++) if (Math.abs(vs[i] - (vh + bh)) < 1e-6) iPage = i
  ys[iPage] = vs[iPage] - u
  zs[iPage] = 0
  for (let i = iPage - 1; i >= 0; i--) {
    const len = vs[i + 1] - vs[i]
    const th = heading((vs[i] + vs[i + 1]) / 2)
    ys[i] = ys[i + 1] - len * Math.cos(th)
    zs[i] = zs[i + 1] - len * Math.sin(th)
  }
  for (let i = iPage + 1; i < n; i++) {
    ys[i] = vs[i] - u
    zs[i] = 0
  }
  for (let i = 0; i < n - 1; i++) {
    const ey = ys[i + 1] - ys[i]
    const ez = zs[i + 1] - zs[i]
    out.push({ va: vs[i], vb: vs[i + 1], y0: ys[i], z0: zs[i], theta: Math.atan2(ez, ey), k: Math.hypot(ey, ez) / (vs[i + 1] - vs[i]) })
  }
  return out
}

/**
 * The sheet laid out: open (every crease 1), one flat page scrolled `u` (it slides as a whole);
 * folding (u is 0 then), its creases close from wherever they are, the middle panel staying where
 * it lies open.
 *
 * pose: { u, opens: [crease 1 … K−1] (0 folded … 1 open), soft: an open crease's half-width
 * (pt) }. Returns { strips, panels, height, anchor, shut, creases }.
 */
export function layoutSheetView(L, pose, panel0) {
  'worklet'
  // (a default parameter's value isn't captured into a worklet, so it's read here, in the body)
  const panel = panel0 ?? PANEL
  const { panels: K, height: Hw, anchor } = sheetWindow(L, panel)
  const creases = sheetCreases(K, pose.opens || [], pose.soft ?? 5, panel)
  let shut = 0
  for (const c of creases) shut = Math.max(shut, c.shut)
  if (shut < 1e-4) return { strips: openStrips(L, Math.max(0, pose.u || 0), panel, Hw, pose.curl || 0), panels: K, height: Hw, anchor, shut: 0, creases }
  // the sheet's heading at v, from the middle panel (flat, facing you) out: each crease above
  // it turns the paper above it, each below turns the paper below it
  // and each panel bowing, alternately one way and the other: a triangle wave in the heading, so
  // where one panel's bow ends the next one's begins (no kink at the crease), and flat (zero) on
  // every panel's middle — the anchor panel's stays square on
  const bow = BOW * Math.sin(Math.PI * shut) * (1 - shut) * 1.6 + FLEX * (pose.flex || 0) * Math.sin(Math.PI * Math.min(1, shut * 1.2))
  const heading = (v) => {
    let th = 0
    for (let k = 1; k < K; k++) {
      const c = creases[k - 1]
      const past = smooth(c.v - c.b, c.v + c.b, v)
      if (k <= anchor) th -= c.sign * c.phi * (1 - past)
      else th += c.sign * c.phi * past
    }
    if (bow !== 0) {
      const q = Math.min(K, Math.max(0, v / panel))
      const p = Math.min(K - 1, Math.floor(q))
      const t = q - p - 0.5 // −½ … ½ across the panel
      th += bow * 2 * t * ((p - anchor) % 2 === 0 ? 1 : -1)
    }
    return th
  }
  // cut the window's part of the sheet: each panel in one flat piece, each crease's bend finely
  const vs = [0]
  const span = (a, b, n) => {
    for (let i = 1; i <= n; i++) vs.push(a + ((b - a) * i) / n)
  }
  const pieces = Math.abs(bow) > 1e-4 ? BOW_STRIPS : 1
  let at = 0
  for (const c of creases) {
    span(at, c.v - c.b, pieces)
    span(c.v - c.b, c.v + c.b, bandStrips(c.phi, c.b))
    at = c.v + c.b
  }
  span(at, Hw, pieces)
  // integrate down from the top edge, then move it so the middle panel lies where it does open
  const n = vs.length
  const ys = new Array(n)
  const zs = new Array(n)
  ys[0] = 0
  zs[0] = 0
  for (let i = 1; i < n; i++) {
    const len = vs[i] - vs[i - 1]
    const th = heading((vs[i] + vs[i - 1]) / 2)
    ys[i] = ys[i - 1] + len * Math.cos(th)
    zs[i] = zs[i - 1] + len * Math.sin(th)
  }
  // the middle panel's own middle: on its flat part whatever the bends either side
  const vm = (anchor + 0.5) * panel
  let j = 1
  while (j < n - 1 && vs[j] < vm) j++
  const t = (vm - vs[j - 1]) / (vs[j] - vs[j - 1])
  const dy = vm - (ys[j - 1] + (ys[j] - ys[j - 1]) * t)
  const dz = -(zs[j - 1] + (zs[j] - zs[j - 1]) * t)
  const strips = []
  for (let i = 0; i < n - 1; i++) {
    const ey = ys[i + 1] - ys[i]
    const ez = zs[i + 1] - zs[i]
    strips.push({ va: vs[i], vb: vs[i + 1], y0: ys[i] + dy, z0: zs[i] + dz, theta: Math.atan2(ez, ey), k: Math.hypot(ey, ez) / (vs[i + 1] - vs[i]) })
  }
  // the rest of the letter, under the window's foot: its half-turn tightens as the sheet folds,
  // going round behind from wherever the last panel's foot has got to
  if (L > Hw + 1e-6) {
    const rf = TUCK + (FOOT_TURN - TUCK) * (1 - shut)
    const from = strips.length
    arc(strips, Hw, rf, Hw, Hw + Math.PI * rf, Hw, 1, L)
    const ox = ys[n - 1] + dy - Hw
    const oz = zs[n - 1] + dz
    for (let i = from; i < strips.length; i++) {
      strips[i].y0 += ox
      strips[i].z0 += oz
    }
  }
  return { strips, panels: K, height: Hw, anchor, shut, creases }
}

/**
 * Light along the folding sheet, for one side (1 its front, −1 its back): each strip as it
 * faces the light (fold.js's brightness), and the inside of each closing fold in its own shadow
 * — on the front where the fold brings the letter's faces together, on the back where it
 * brings its backs together.
 */
export function sheetShade(layout, L, side, light) {
  'worklet'
  const pos = []
  const val = []
  const cs = light.creaseShadow ?? 0.3
  for (const s of layout.strips) {
    const v = (s.va + s.vb) / 2
    let b = brightness(s.theta, side, light)
    for (const c of layout.creases || []) {
      if (c.shut <= 0 || (c.sign ?? 1) !== side) continue
      const q = (v - c.v) / (c.b + 6)
      b *= 1 - cs * c.shut * Math.exp(-q * q)
    }
    const p = Math.min(1, Math.max(0, v / L))
    if (pos.length && p <= pos[pos.length - 1] + 1e-7) continue
    pos.push(p)
    val.push(b)
  }
  if (!pos.length || pos[0] > 0) {
    pos.unshift(0)
    val.unshift(val[0] ?? 1)
  }
  if (pos[pos.length - 1] < 1) {
    pos.push(1)
    val.push(val[val.length - 1])
  }
  return { pos, val }
}
