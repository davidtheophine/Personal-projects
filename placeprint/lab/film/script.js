// The film's one timeline. Every time in it is here (seconds, on a 120 BPM grid: a beat is 0.5 s), and
// every value that moves is a pure function of t, so playing, scrubbing and the export show the same
// frames. It opens on the range of it, then tells how a print is made, in one take, and how it's built:
//   places, each its own print, cut on the star faster and faster, the last cut to the bare ground;
//   the ground rises as plaster; clouds come in on the wind from upwind and are combed by it into its
//   lines, which the hills bend; the eye goes slowly down to them, close, where they run as polished
//   wire; the strands are laid along them in the colours of the air they bring; the eye draws back as
//   the colour rises, and it all presses flat into the print, with its star and its words; the print
//   opens into its levels in 3D (the release page's own view and springs), turns, and closes into the
//   poster, where the place's name gives way to the line (LINE) and the print sinks away under it, white
//   on the ground; then the first place again.
import { Spring } from '../app/Levels.jsx'
import { FORMAT } from './format.js'

export const FPS = 60
export const BEAT = 0.5

// the colour's scene, quicker: its story was made 3.5 s long and plays in 2.5 (David, 2026-12-18: "make
// this part a bit faster"). Every time in the story below is as it was made, played through K: the colour's
// stretch pressed into its new time, everything after it moved up (each move keeps its own ease, only
// shorter, so nothing lurches where the stretch starts)
const COLOUR = { from: 4.75, to: 8.25, takes: 2.5 }
/** a story time as it was made → as it plays */
export const K = (t) =>
  t <= COLOUR.from ? t : t <= COLOUR.to ? COLOUR.from + ((t - COLOUR.from) * COLOUR.takes) / (COLOUR.to - COLOUR.from) : t - (COLOUR.to - COLOUR.from - COLOUR.takes)

// (the story's scenes on its own clock, from its first frame; it starts as the cuts end, at STORY_AT)
const STORY_SCENES = [
  { key: 'ground', name: 'Ground', from: 0, to: 1 },
  { key: 'wind', name: 'Wind', from: 1, to: 2.75 },
  { key: 'strands', name: 'Strands', from: 2.75, to: 4.75 },
  { key: 'colour', name: 'Colour', from: 4.75, to: K(8.25) },
  { key: 'print', name: 'Print', from: K(8.25), to: K(8.75) },
]
export const STORY_AT = 4.5 // the cuts' end (HOME), where the story starts
export const LAND = K(8.5) // the eye's at rest over the print from here (the story's own clock)
export const STORY_END = K(8.75) // (on its clock) the story's last frame: the print, the very one the levels hold
// the 3D stack: the print, landed, opens at once into its levels; turns, and is closed into the poster
export const OPEN = STORY_AT + STORY_END
export const CLOSE = OPEN + 2.25
// the close: away from rest quickly but not at once (a short ease in, so its names go over a few
// frames, not one), then a long landing without creeping; still quicker than the open
export const CLOSE_T = 0.9
export const POSTER = CLOSE + CLOSE_T // the poster, home, to the end
// (held 4.1 s, two bars longer than it was, for the line at the end to be read and the print to sink away
// under it: LINE, below; the loop is still a whole number of the Weather's bars of 1.5 s)
export const LOOP = Math.round((POSTER + 4.1) * FPS) / FPS
export const FRAMES = Math.round(LOOP * FPS)
export const SCENES = [
  { key: 'places', name: 'Places', from: 0, to: STORY_AT },
  ...STORY_SCENES.map((c) => ({ ...c, from: c.from + STORY_AT, to: c.to + STORY_AT })),
  { key: 'levels', name: 'Levels', from: OPEN, to: POSTER },
  { key: 'poster', name: 'Poster', from: POSTER, to: LOOP },
]
export const sceneAt = (t) => SCENES.find((s) => t >= s.from && t < s.to) || SCENES[SCENES.length - 1]

// --- the prints ---
// the hero, the place the story's told with (Fuji, whose ground and snow make the print's best story),
// and the places the cuts run through: each its own print, its colourway one along the wheel from the
// last, so the places change at every cut while the colour sweeps round
export const HERO = { id: 'fuji', reach: 'city', colour: 'lagoon' }
export const LAYOUT = 'monument' // the words on every print, the same arrangement on each, so the cuts match: Monument
// the cuts: two on the beat, four on the eighths, then twenty on the sixteenths, the last to the
// bare ground on the downbeat
const CUTS = [0.5, 0.5, 0.25, 0.25, 0.25, 0.25, ...Array(20).fill(0.125)]
export const PLACES_FROM = 0
const PLACES = [
  // (the two slow ones by name: the cities everyone knows; each colourway one along the wheel from the last)
  { id: 'newyork', reach: 'city', colour: 'reef' },
  { id: 'london', reach: 'city', colour: 'emerald' },
  { id: 'tokyo', reach: 'city', colour: 'chartreuse' },
  { id: 'rio', reach: 'city', colour: 'berry' },
  { id: 'capetown', reach: 'region', colour: 'dusk' },
  { id: 'reykjavik', reach: 'city', colour: 'pearl' },
  { id: 'hongkong', reach: 'city', colour: 'aurora' },
  { id: 'lisbon', reach: 'city', colour: 'abyss' },
  { id: 'merzouga', reach: 'sky', colour: 'polar' },
  { id: 'paris', reach: 'city', colour: 'lagoon' },
  { id: 'cairo', reach: 'city', colour: 'reef' },
  { id: 'everest', reach: 'region', colour: 'emerald' },
  { id: 'istanbul', reach: 'city', colour: 'chartreuse' },
  { id: 'seoul', reach: 'city', colour: 'berry' },
  { id: 'sydney', reach: 'city', colour: 'dusk' },
  { id: 'oslo', reach: 'city', colour: 'aurora' },
  { id: 'tromso', reach: 'region', colour: 'pearl' },
  { id: 'suva', reach: 'city', colour: 'abyss' },
  { id: 'vancouver', reach: 'sky', colour: 'polar' },
  { id: 'toronto', reach: 'city', colour: 'lagoon' },
  { id: 'mexicocity', reach: 'city', colour: 'reef' },
  { id: 'buenosaires', reach: 'city', colour: 'emerald' },
  { id: 'honolulu', reach: 'city', colour: 'chartreuse' },
  { id: 'canyon', reach: 'region', colour: 'berry' },
  { id: 'ushuaia', reach: 'region', colour: 'dusk' },
  { id: 'azores', reach: 'region', colour: 'aurora' },
]
export const MONTAGE = (() => {
  let at = PLACES_FROM
  return PLACES.map((p, i) => {
    const m = { ...p, at, dur: CUTS[i] }
    at += CUTS[i]
    return m
  })
})()
export const HOME = MONTAGE[MONTAGE.length - 1].at + MONTAGE[MONTAGE.length - 1].dur // the cut to the ground, on the downbeat
if (Math.abs(HOME - STORY_AT) > 1e-9) throw new Error(`the cuts end at ${HOME}, the story starts at ${STORY_AT}`)

// --- easing (Emil's curves) ---
function bezier(x1, y1, x2, y2) {
  const ax = 3 * x1 - 3 * x2 + 1
  const bx = 3 * x2 - 6 * x1
  const cx = 3 * x1
  const ay = 3 * y1 - 3 * y2 + 1
  const by = 3 * y2 - 6 * y1
  const cy = 3 * y1
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const fx = ((ax * t + bx) * t + cx) * t - x
      const d = (3 * ax * t + 2 * bx) * t + cx
      if (Math.abs(fx) < 1e-7 || Math.abs(d) < 1e-7) break
      t -= fx / d
    }
    return ((ay * t + by) * t + cy) * t
  }
}
export const easeOut = bezier(0.23, 1, 0.32, 1)
export const easeInOut = bezier(0.77, 0, 0.175, 1)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const sine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1))
const lerp = (a, b, k) => a + (b - a) * k
/** 0 before a, 1 after b, eased between */
const span = (t, a, b, ease = sine) => ease(clamp((t - a) / (b - a), 0, 1))
export const RAD = Math.PI / 180

// --- the story's camera: a smooth curve through a few poses, each channel a cubic through them, with a
// set speed at each pose (carry: 0 at rest there, 1 the monotone curve's own speed, so it never
// overshoots a pose: the eye can't dip into the ground). Between poses it gathers pace and settles
// into the next one's speed: one long, even move each time, never a lurch or a stop on the way ---
function spline(ts, ys, carry) {
  const n = ts.length
  const h = []
  const d = []
  for (let i = 0; i < n - 1; i++) {
    h.push(ts[i + 1] - ts[i])
    d.push((ys[i + 1] - ys[i]) / h[i])
  }
  const m = new Array(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue
    const w1 = 2 * h[i] + h[i - 1]
    const w2 = h[i] + 2 * h[i - 1]
    m[i] = carry[i] * ((w1 + w2) / (w1 / d[i - 1] + w2 / d[i]))
  }
  // (at either end, moving on at the end segment's own pace times its carry: 0, at rest)
  m[0] = carry[0] * d[0]
  m[n - 1] = carry[n - 1] * d[n - 2]
  return (t) => {
    if (t <= ts[0]) return ys[0] + m[0] * (t - ts[0])
    if (t >= ts[n - 1]) return ys[n - 1]
    let i = 0
    while (i < n - 2 && t >= ts[i + 1]) i++
    const s = (t - ts[i]) / h[i]
    const s2 = s * s
    const s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h[i] * m[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h[i] * m[i + 1]
  }
}
// (the same, for other keyed things that rest at their ends: the light's turn)
function pchip(ts, ys) {
  return spline(ts, ys, ts.map((_, i) => (i === 0 || i === ts.length - 1 ? 0 : 1)))
}

// the print lying flat under the eye, filling the stage's print box (stage.js RECT: 900 of its 1080 px
// tall, at 16:9): a 30° eye this far off sees 1.8 print widths top to bottom
export const FOV = 30 * RAD
export const FLAT = ((0.75 * FORMAT.h) / FORMAT.rect.h) / Math.tan(FOV / 2)

/**
 * The camera's poses and the moves between them, from what the place is (P: { hw the heading that runs
 * the wind left to right, peak and flank: points on its ground (print widths, z its height when risen) }).
 * A pose: [x, y, z, el°, heading°, distance, fov°]. Each move carries the eye from where it was to its
 * own pose (null: that one's left as it is) over its time, on one ease (cruise: its pace rises from rest,
 * holds, falls back to rest, the share of its time each takes), and the moves overlap, so one hands its
 * pace on to the next.
 */
export function cameraKeys(P) {
  const hw = P.hw / RAD
  // (it turns one way all through, toward the print's own north-up, which it lands on: so it never turns
  // back, and has less to turn as it pulls back)
  const s = Math.sign(hw) || 1
  const L = STORY.lift
  const f = [P.flank[0], P.flank[1], P.flank[2] * L]
  const k = [P.peak[0], P.peak[1], P.peak[2] * L]
  const close = (t, pose) => onPrint([t, ...pose], P, L).slice(1)
  // its headings as it comes in, close, creeps on and pulls back: looking across the wind (the wind
  // running left to right), turning one way toward north-up; or, in an upright frame (format.js along),
  // straight up the print's long side, north, all the way, so the model stands square in the frame and is
  // seen whole across, and the eye only comes in, rises and goes back (Fuji's wind, 11° off north, runs
  // its strands up the frame)
  const H = FORMAT.along ? [0, 0, 0, 0] : [hw + 22 * s, hw + 17 * s, hw + 4 * s, hw - 14 * s]
  return {
    // the ground, three-quarters on from the start (the cut to it is the loop's), drifting in as the
    // clouds come and are combed into the wind's lines
    // (as far back, and as high, as the format needs to take it in: format.js far and high)
    from: [k[0] * 0.3, k[1] * 0.3, k[2] * 0.3, 41 + FORMAT.high, H[0], 2.2 * FORMAT.far, 30],
    moves: [
      { at: [-1.2, 3.6], ease: [0, 0.5], to: [k[0] * 0.4, k[1] * 0.4, k[2] * 0.4, 38 + FORMAT.high, H[1], 1.95 * FORMAT.far, 30] },
      // down to the wires, slowly from the drift and braking long, close along the print near its edge
      // (each close pose slides just far enough that no corner of the frame sees past it)
      { at: [1.95, 4.5], ease: [0.45, 0.5], to: close(4.5, [...f, 30, H[2], 0.42, 30]) },
      // creeping on along them as the strands come
      { at: [3.847, K(7.1)], ease: [0.5, 0.5], to: close(K(7.1), [...f, 29, H[3], 0.34, 30]) },
      // back out, one long breath, and on up over the print as it presses flat: going back first and
      // rising after, so the coloured ground goes by whole, three-quarters on
      { at: [4.7, K(8.3)], ease: [0.5, 0.45], to: [0, 0, 0, null, null, FLAT, null] },
      { at: [K(5.9), LAND], ease: [0.45, 0.5], to: [null, null, null, 90, 0, null, null] },
    ],
  }
}
/**
 * A camera key slid sideways (its target, and the eye with it) until every corner of the frame meets
 * the ground before it leaves the print, in steps of 1/200 of its width: P.heightAt(x, y) the ground's
 * height there (times L, as risen), P.aspect the frame's.
 */
function onPrint(key, P, L) {
  const [t, x0, y0, , el, hd, d, fov] = key
  if (!P.heightAt) return key
  const ce = Math.cos(el * RAD)
  const se = Math.sin(el * RAD)
  const ch = Math.cos(hd * RAD)
  const sh = Math.sin(hd * RAD)
  const fwd = [ce * sh, ce * ch, -se]
  const right = [ch, -sh, 0]
  const up = [se * sh, se * ch, ce] // (right × fwd, as the eye's)
  const tv = Math.tan((fov * RAD) / 2)
  const th = tv * (P.aspect || 16 / 9)
  const m = 0.01 // (and this far in from it)
  const inside = (p) => Math.abs(p[0]) < 0.5 - m && Math.abs(p[1]) < 0.75 - m
  // which way each corner that sees past the print would have the frame go
  const past = (x, y, z) => {
    const pos = [x - fwd[0] * d, y - fwd[1] * d, z - fwd[2] * d]
    const go = [0, 0]
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const r = [0, 1, 2].map((i) => fwd[i] + right[i] * a * th + up[i] * b * tv)
      let was = false
      for (let q = 0; q < 6; q += 0.002) {
        const p = [pos[0] + r[0] * q, pos[1] + r[1] * q, pos[2] + r[2] * q]
        const now = inside(p)
        if (now && p[2] < P.heightAt(p[0], p[1]) * L) break // (it meets the ground: fine)
        if (was && !now) {
          if (Math.abs(p[0]) >= 0.5 - m) go[0] -= Math.sign(p[0])
          else go[1] -= Math.sign(p[1])
          break
        }
        was = was || now
        if (p[2] < 0) break
      }
    }
    return go
  }
  let x = x0
  let y = y0
  for (let i = 0; i < 60; i++) {
    const go = past(x, y, P.heightAt(x, y) * L)
    if (!go[0] && !go[1]) break
    x += 0.005 * Math.sign(go[0])
    y += 0.005 * Math.sign(go[1])
  }
  return [t, x, y, P.heightAt(x, y) * L, el, hd, d, fov]
}

/** a move's ease (u 0..1): its pace rises from rest along a cosine for aIn of its time, holds, and falls
 * back along one for aOut; so it never starts or stops with a jolt, and its top pace is only
 * 1 / (1 - (aIn + aOut) / 2) of its mean */
export function cruise(u, aIn, aOut) {
  if (u <= 0) return 0
  if (u >= 1) return 1
  const V = 1 / (1 - (aIn + aOut) / 2)
  if (u < aIn) return V * (u / 2 - (aIn / (2 * Math.PI)) * Math.sin((Math.PI * u) / aIn))
  if (u <= 1 - aOut) return V * (aIn / 2 + u - aIn)
  const w = 1 - u
  return 1 - V * (w / 2 - (aOut / (2 * Math.PI)) * Math.sin((Math.PI * w) / aOut))
}

/** the eye at t, from cameraKeys: each channel carried by its moves; the distance by ratios (a move in
 * looks as quick near as far), and the target by how far the eye is (so it slides across the screen at
 * the move's own pace, near or far, rather than racing as the eye comes close) */
export function cameraOf({ from, moves }) {
  const legs = []
  let prev = from
  for (const m of moves) {
    const to = m.to.map((v, j) => (v == null ? prev[j] : v))
    const dl = Math.log(to[5]) - Math.log(prev[5])
    legs.push({ ...m, a: prev, b: to, dl })
    prev = to
  }
  // (how far along its way the target is when the distance is u of its way: the distance's share)
  const slide = (u, dl) => (Math.abs(dl) < 1e-4 ? u : (Math.exp(dl * u) - 1) / (Math.exp(dl) - 1))
  return (t) => {
    const p = from.slice()
    p[5] = Math.log(from[5])
    for (const L of legs) {
      const u = cruise((t - L.at[0]) / (L.at[1] - L.at[0]), L.ease[0], L.ease[1])
      if (u <= 0) continue
      const v = slide(u, L.dl)
      for (let j = 0; j < 3; j++) p[j] += (L.b[j] - L.a[j]) * v
      p[3] += (L.b[3] - L.a[3]) * u
      p[4] += (L.b[4] - L.a[4]) * u
      p[5] += L.dl * u
      p[6] += (L.b[6] - L.a[6]) * u
    }
    return { T: [p[0], p[1], p[2]], el: p[3] * RAD, hd: p[4] * RAD, d: Math.exp(p[5]), fov: p[6] * RAD }
  }
}

// --- the story's channels ---
export const STORY = {
  lift: 1.6, // the relief as tall as the levels draw it, and this much again, so it reads as a model
  rise: [0, 0.8], // the ground rises at once (ease out, from the cut), and presses flat again (press)
  press: [K(7.8), LAND],
  base: 0.03, // the block under it (the levels' BASE)
  // the clouds the wind brings: a bank blown in from upwind at a steady speed (its front from just short
  // of the print's upwind edge to its downwind one, in), high, casting their shadows, the hills pushing
  // them aside as they push the wind (bend); behind a second front (comb) drawn out along the wind's
  // lines and down onto them in streaks (combLong: how long that takes, along the wind; smear: how far
  // each streak is drawn out; streak: how wide, of the lines' gap), each thinning into its line just
  // ahead of the line's head (condense: how far ahead) and gone into it behind; then slowing to the
  // wind's own stream (flow, field units a second). How big its masses are (scale: a field unit) and
  // how ragged its front
  // how far their shapes follow the wind's stream lines (0: its straight way; 1: wholly, which draws them
  // out into curtains where the air's slow)
  cloud: { in: [0.2, 1.4], comb: [0.85, 1.95], ragged: 0.3, high: 0.08, combLong: 0.25, smear: 0.3, streak: 0.34, condense: 0.18, scale: 4.5, flow: 0.3, follow: 0.5 },
  // the wind's lines come in from upwind, each a little ahead of or behind the front (it goes from
  // just short of the print's upwind edge to past its downwind one), carrying the warmth of the air
  // they bring; the ground's contours give way to them
  windIn: [1.35, 2.45],
  straggle: 0.3,
  windTip: 0.02,
  windGo: [K(7.0), K(7.8)], // and go (where the strands haven't already taken them)
  apart: [16, 5], // css px between them, seen whole and close in (closer: more of them)
  // as polished wire: how wide (css px), how sharp the sun's glint along it, how dark its shadow on the
  // plaster, how much of the air's warmth bleeds into the plaster under them
  wire: { width: 3.0, glint: 240, shadow: 0.28, wash: 0 },
  // its metal: how light (OKLab L), how silver it turns where it runs across the light and how sharply
  // (lower: longer stretches), its top's half width and edge (0..1 of it), how much lighter and how
  // coloured the air's warmth makes it
  metal: { back: 0.24, silver: 0.55, sharp: 18, top: 0.3, edge: 0.4, warmL: 0.06, tint: 0.7, ink: 1 },
  // (ink: 1 makes it of the print's own colour where it lies, 0 the dark wire; run: light running down
  // it, how bright, how many to a field unit, how much quicker than it flows, how sharp; flash: how
  // bright each strand flashes as it's laid)
  run: { amount: 1.4, many: 28, speed: 1.6, sharp: 6 },
  flash: 0.5,
  // the light the wires and the strands shine with: the hour's sun turned round (° about the vertical,
  // [t, °]): across the wires as the eye comes in, so their glints run; slowly on across them close in;
  // home to the sun before the print lands
  light: [
    [0.8, 60],
    [3.847, -40],
    [4.381, -52],
    [K(6.5), -85],
    [K(7.9), 20],
    [LAND, 0],
  ],
  // and the strands' shine lifted through the story (the print's own sheen, polish and glints by the time
  // it lands): up as the eye comes close, down as it presses flat
  shine: { sheen: 0.7, polish: 0.8, glints: 0.8, up: [3.61, 4.263], down: [K(7.8), K(8.25)] },
  // the plaster lit as a model's on a turntable is: from the eye's upper left (upwind), raking, so its
  // hills read as hills whichever way the hour's sun is; the sheet's relief too, until it's pressed flat
  // and lit by the sun as the print is
  rake: { turn: -45, alt: 32 },
  // and it isn't quite straight: a fine waviness along it (how much it turns, rad; how many to a dash)
  // breaks its shine into glints
  wave: { turn: 0.18, many: 5 },
  // the air's warmth bleeds into them behind their heads: this long after, this softly (field units)
  bleed: { lag: 1.0, soft: 0.24 },
  // how fast they stream (along the wind, field units a second, at its middling speed): quick seen
  // whole, calmer close in
  flow: { wide: 1.0, close: 0.3 },
  bend: [0.55, 1.6], // the hills push the wind aside: the clouds first, then its lines, bent
  // the strands laid, along the wind (field units): from the upwind edge, slowing as they reach the
  // close view, across it, then on to the downwind edge ([t, where, 1: from the close view's mark])
  // (the eye's watched the wire a while before they reach it, and it watches them come)
  form: [
    [K(4.75), -0.5, 0],
    [K(5.3), -0.1, 1],
    [K(6.4), 0.1, 1],
    [K(7.9), 0.8, 0],
  ],
  spread: 0.12, // how far each strand leads or trails the front
  lag: 0.03, // the finer ones, after
  tip: 0.004,
  fine: [3.551, 4.263, K(6.7), K(7.7)], // close in, the print's own strands and a little finer: each one a thread
  fineCap: 1.5,
  focus: [3.432, 4.322, K(6.5), K(7.7)], // soft away from the eye's mark close in
  soft: 1.4,
  // going in, the ground beyond the eye's mark falls away into the room's dark (from this many times
  // the mark's distance to this many, at most this much; coming as the eye goes down to the wires and
  // going as it pulls back)
  depth: { from: 1.0, to: 1.85, most: 0.82, at: [2.839, 4.026, K(6.6), K(8)] },
  warmth: 0.85, // the wind's lines show the air's warmth this strongly where it changes most (its 90th percentile)
  eye: [K(7.8), LAND], // to the print's own eye
  mark: [K(8.15), K(8.35)], // its star
  paper: [K(8.25), K(8.5)], // and its words (the levels' print, as the stack holds it), quickly, so they're read
  shadow: [0, 0.3, K(8.2), LAND], // the print's shadow on the page: going as it lifts, coming as it lands
  gloss: { way: [0.86, -0.5], speed: 2.0, still: 0.35 }, // the places' light (glossAt): which way it runs, how fast (tilt a second), the quick cuts' tilt
}
const formAt = (t, mark) => {
  const F = STORY.form
  if (t <= F[0][0]) return -2
  if (t >= F[F.length - 1][0]) return F[F.length - 1][1] + 1 + (t - F[F.length - 1][0]) // (all laid, and stays so)
  let i = 0
  while (i < F.length - 2 && t >= F[i + 1][0]) i++
  const [t0, a0, ra] = F[i]
  const [t1, b0, rb] = F[i + 1]
  const a = a0 + ra * mark
  const b = b0 + rb * mark
  const u = (t - t0) / (t1 - t0)
  // in fast and slowing; across steadily; then away, gathering speed
  const e = i === 0 ? easeOut(u) : i === F.length - 2 ? u * u : u
  return lerp(a, b, e)
}
const closeAt = (t) => span(t, STORY.focus[0], STORY.focus[1]) * (1 - span(t, STORY.focus[2], STORY.focus[3]))
// how far the wind's lines have streamed by t: its rate, quick seen whole and calmer close in, summed
const FLOW = (() => {
  const step = 1 / 240
  const n = Math.ceil(STORY_END / step) + 2
  const out = new Float64Array(n)
  for (let i = 1; i < n; i++) {
    const tm = (i - 0.5) * step
    out[i] = out[i - 1] + step * lerp(STORY.flow.wide, STORY.flow.close, closeAt(tm))
  }
  return { step, out }
})()
const flowAt = (t) => {
  const f = clamp(t / FLOW.step, 0, FLOW.out.length - 1.001)
  const i = Math.floor(f)
  return FLOW.out[i] + (FLOW.out[i + 1] - FLOW.out[i]) * (f - i)
}
// the hour's sun (toward it: x east, y north, z up) turned about the vertical by deg
const swungLight = (L, deg) => {
  const a = deg * RAD
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [L[0] * c - L[1] * s, L[0] * s + L[1] * c, L[2]]
}
// the raking light, from the eye's upper left (hd: the eye's heading)
const rakeOf = (hd) => {
  const az = hd + STORY.rake.turn * RAD
  const alt = STORY.rake.alt * RAD
  return [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)]
}
const mixDir = (a, b, k) => {
  const v = [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return v.map((c) => c / l)
}
// (the light's turn, through its keys without overshooting, at rest at either end)
let lightKeys = null
let lightTurn = null
const LIGHT_TURN = (t) => {
  if (lightKeys !== STORY.light) {
    lightKeys = STORY.light
    lightTurn = pchip(lightKeys.map((k) => k[0]), lightKeys.map((k) => k[1]))
  }
  return lightTurn(t)
}
// the wind's front: steady across the print, easing only at its ends
const windEase = (x) => lerp(x, sine(x), 0.5)
/** the clouds' fronts at t (ext: how far the print reaches along the wind): the bank's, blown in at a
 * steady speed, and the comb's; and how far the bank's drifted (it rides at its front's speed, so its
 * masses come in whole, then slows to the wind's own stream once it's in) */
function cloudsAt(t, ext) {
  const C = STORY.cloud
  const from = -ext - 0.2
  const to = ext + 0.1
  const v = (to - from) / (C.in[1] - C.in[0])
  const front = lerp(from, to, clamp((t - C.in[0]) / (C.in[1] - C.in[0]), 0, 1))
  const tau = 0.35
  const past = Math.max(0, t - C.in[1])
  const drift = v * Math.min(t, C.in[1]) + C.flow * past + (v - C.flow) * tau * (1 - Math.exp(-past / tau))
  const comb = lerp(-ext - 0.05, ext + C.combLong + 0.05, span(t, C.comb[0], C.comb[1], windEase))
  return { front, drift, comb }
}
/** the story at t, for a place (P: cameraKeys' and its along: the camera's mark along the wind; advect:
 * the spread of the air's warmth the wind brings); clouds: whether the wind comes as clouds (else its
 * lines come in alone) */
export function storyAt(t, cam, P, clouds = true) {
  const S = STORY
  const up = easeOut(clamp((t - S.rise[0]) / (S.rise[1] - S.rise[0]), 0, 1))
  const rise = S.lift * up * (1 - span(t, S.press[0], S.press[1], easeInOut))
  const c = cam(t)
  const close = closeAt(t)
  // (how far the print reaches along the wind either side of its middle, field units)
  const w = P.wind || [1, 0]
  const ext = 0.3067 * Math.abs(w[0]) + 0.46 * Math.abs(w[1])
  const frontAt = (u) => lerp(-ext - 0.05, ext + S.straggle + 0.05, span(u, S.windIn[0], S.windIn[1], windEase))
  const front = frontAt(t)
  const gain = S.warmth / Math.max((P.advect && P.advect.p90) || 0.5, 0.05)
  const C = S.cloud
  const cl = cloudsAt(t, ext)
  const cloudOn = clouds && t < S.windIn[1] + 0.3 ? 1 : 0
  return {
    cam: c,
    rise,
    base: S.base * rise,
    bend: span(t, S.bend[0], S.bend[1], easeInOut),
    wind: span(t, S.windIn[0] - 0.1, S.windIn[0] + 0.1) * (1 - span(t, S.windGo[0], S.windGo[1])),
    windIn: [front, S.straggle, S.windTip],
    windApart: lerp(S.apart[0], S.apart[1], close),
    flow: flowAt(t),
    // (the clouds: their front, how ragged, the front they're combed behind, how far they've drifted;
    // how much of them, how high they come, how long their combing takes)
    cloud: [cl.front, C.ragged, cl.comb, cl.drift],
    cloudK: [cloudOn, C.high, C.combLong, C.follow],
    cloudS: [C.scale, C.smear, C.streak, C.condense],
    // (the front is where the middling strand's tip is: each leads or trails it by up to half its spread)
    form: [formAt(t, P.along) + S.spread / 2 + S.lag / 2, S.spread, S.lag, S.tip],
    chroma: [2, 0.35], // (the strands come in their colours: the colourway's, by the ground's height)
    // (the warmth comes with the wind's lines, bleeding in behind their heads)
    tint: [frontAt(t - S.bleed.lag) - 0.5 * S.straggle, S.bleed.soft, 1, gain],
    wire: [S.wire.width, S.wire.glint, S.wire.shadow, S.wire.wash],
    wireM: [S.metal.back, S.metal.silver, S.metal.sharp, S.metal.ink],
    wireR: [S.run.amount, S.run.many, S.run.speed, S.run.sharp],
    flash: S.flash,
    wireE: [S.metal.top, S.metal.edge, S.metal.warmL, S.metal.tint],
    wireS: [S.wave.turn, S.wave.many],
    light: swungLight(P.sun, LIGHT_TURN(t)),
    plasterL: rakeOf(c.hd),
    reliefL: mixDir(rakeOf(c.hd), P.sun, span(t, S.press[0], S.press[1], easeInOut)),
    shine: { k: span(t, S.shine.up[0], S.shine.up[1]) * (1 - span(t, S.shine.down[0], S.shine.down[1])), sheen: S.shine.sheen, polish: S.shine.polish, glints: S.shine.glints },
    eye: 1 - span(t, S.eye[0], S.eye[1]),
    focus: [c.d, S.soft * close],
    depth: [S.depth.from, S.depth.to, S.depth.most * span(t, S.depth.at[0], S.depth.at[1], easeInOut) * (1 - span(t, S.depth.at[2], S.depth.at[3], easeInOut))],
    mark: span(t, S.mark[0], S.mark[1]),
    shade: Math.min(1, rise),
    sheet: 1,
    fine: lerp(9, S.fineCap, span(t, S.fine[0], S.fine[1]) * (1 - span(t, S.fine[2], S.fine[3]))),
    paper: span(t, S.paper[0], S.paper[1]),
    shadow: (1 - span(t, S.shadow[0], S.shadow[1])) + span(t, S.shadow[2], S.shadow[3]),
  }
}

// --- Places: hard cuts locked on the star, a slow push in through them, home on an axial cut ---
export const PUSH = 0.035 // ×1.00 → ×1.035 about the star across the cuts (the cut home is back to ×1)
const PUSH_RAMP = 0.5
export function pushAt(t) {
  if (t < PLACES_FROM || t >= HOME) return 0
  const e = t - PLACES_FROM
  const T = HOME - PLACES_FROM
  const v = PUSH / (T - PUSH_RAMP / 2)
  return e < PUSH_RAMP ? (v * e * e) / (2 * PUSH_RAMP) : v * (e - PUSH_RAMP / 2)
}
/** the place that shows at t, during the cuts */
export function montageAt(t) {
  let i = 0
  while (i + 1 < MONTAGE.length && t >= MONTAGE[i + 1].at) i++
  return i
}

// --- the 3D stack: the release page's open and close (OPEN, CLOSE, CLOSE_T, POSTER: at the top), a slow
// turn, a pointer's run up the names ---
export const closeEase = bezier(0.45, 0, 0.12, 1)
export const YAW = -32 // the release page's (app/Levels.jsx YAW)
export const PITCH = 24 // (and PITCH)
export const HOVER = 0.12 // how far a level under the pointer comes out (the release page's 0.09, a little further so it reads)
export const TURN = { from: OPEN + 0.4, to: POSTER, by: -32 } // on round the way the open turned it (still turning as it closes, so it never stops dead)
export const yawAt = (t) => (YAW + TURN.by * sine((t - TURN.from) / (TURN.to - TURN.from))) * RAD
// the pointer runs up the names column, the ground first (the order the story made them in), a level
// every 250 ms, then off
export const LOOKS = { from: OPEN + 0.75, each: 0.25, leave: OPEN + 2.25 }
export const hoverAt = (t) => (t < LOOKS.from || t >= LOOKS.leave ? null : 5 - Math.min(5, Math.floor((t - LOOKS.from) / LOOKS.each)))

/**
 * The light run over the flat prints, the way the release page's pointer runs it (the tilt each is
 * drawn with: the eye's offset over it). Each place's print as it shows: through its resting light half
 * way, so it catches the light as it's cut to; the quickest cuts too quick for that, each held at a tilt
 * of its own, one way then the other. And the poster at the end, one slow pass from rest. null: none.
 */
export function glossAt(t) {
  const G = STORY.gloss
  if (t >= POSTER) {
    const u = (t - POSTER) / (LOOP - POSTER)
    const k = 0.55 * u * u
    return [G.way[0] * k, G.way[1] * k]
  }
  if (t < PLACES_FROM || t >= HOME) return null
  const i = montageAt(t)
  const m = MONTAGE[i]
  const k = m.dur < 0.25 ? G.still * (i % 2 ? 1 : -1) : G.speed * (t - (m.at + m.dur / 2))
  return [G.way[0] * k, G.way[1] * k]
}

// --- the line at the end (David, 2026-12-21: "on that last Mount Fuji poster instead of 'Mount Fuji'", then
// "'Try your location' and 'Give nature a paintbrush' right above and below [the star]… more visually stunning…
// The poster itself then just fades to black while the text becomes white, and the video ends"): once the
// poster is still, the place's words go (a little up as they fade, quicker than the line comes); the line's
// two halves come in over and under the star, as big as the first fills the print's measure (the second
// broken in two so it can be), rising a little into
// place (the first on the violin's E flat, POSTER + 0.35); then the print sinks into the ground as the words
// turn white, and the film ends on them. Type only fades and slides. dy in the poster's units (1000 across).
export const LINE = { text: 'Try your location.\nGive nature\na paintbrush.', out: POSTER + 0.1, outT: 0.25, rise: 0.3, in: POSTER + 0.35, each: 0.22, inT: 0.6, dark: POSTER + 1.6, darkT: 0.9 }
const UP = 8 // how far the place's words rise as they go
const RISE = 14 // and how far below its place each of the line's comes in from
/**
 * The words on the poster at t, from LINE.out on (null before): out, how much of the place's words is left
 * ({ a, dy }); line(i), its i-th line's ({ a, dy }); rise, how far the print's quiet under the words has gone
 * over from the name's to the line's (0..1); dark, how far the print has sunk into the ground (0..1); white,
 * how far the line's ink has turned white (0..1).
 */
export function lineAt(t) {
  if (t < LINE.out) return null
  const o = easeOut(clamp((t - LINE.out) / LINE.outT, 0, 1))
  const rise = easeOut(clamp((t - LINE.out - LINE.outT * 0.6) / LINE.rise, 0, 1))
  const line = (i) => {
    const u = easeOut(clamp((t - LINE.in - LINE.each * i) / LINE.inT, 0, 1))
    return { a: u, dy: RISE * (1 - u) }
  }
  const dark = easeInOut(clamp((t - LINE.dark) / LINE.darkT, 0, 1))
  const white = easeInOut(clamp((t - LINE.dark - 0.15) / (LINE.darkT - 0.15), 0, 1))
  return { out: { a: 1 - o, dy: -UP * o }, line, rise, dark, white }
}
/** which print shows (-1 the hero) and how far in the camera is (about the star) */
export function placesAt(t) {
  if (t < PLACES_FROM || t >= HOME) return { print: -1, zoom: 1 }
  return { print: montageAt(t), zoom: 1 + pushAt(t) }
}

// every spring the stack moves by, as its view steps them (once a frame, at 60 fps), from rest at t = 0
const LEVELS_N = 6
const table = (() => {
  const open = new Spring(0, 0.95, 0.04)
  const pull = Array.from({ length: LEVELS_N }, () => new Spring(0, 0.3))
  const look = Array.from({ length: LEVELS_N }, () => new Spring(0, 0.3))
  const inspect = new Spring(0, 0.3)
  const openAt = Math.round(OPEN * FPS)
  const closeAt = Math.round(CLOSE * FPS)
  let want = false
  const rows = []
  for (let n = 0; n <= FRAMES; n++) {
    rows.push({ open: open.x, openV: open.v, pull: pull.map((s) => s.x), look: look.map((s) => s.x), inspect: inspect.x })
    if (n === openAt) {
      want = true
      open.tune(0.95, 0.04).to = 1
    }
    if (n === closeAt) want = false // (the close itself is the curve, in springsAt)
    const hov = want ? hoverAt(n / FPS) : null
    for (let j = 0; j < LEVELS_N; j++) {
      pull[j].tune(0.3).to = j === hov ? HOVER : 0
      look[j].to = j === hov ? 1 : 0
    }
    inspect.to = hov != null ? 1 : 0
    const dt = 1 / FPS
    for (const s of [open, inspect, ...pull, ...look]) s.step(dt)
  }
  return rows
})()

/** the stack's springs at t (exact on the frames; between them, the nearest two blended) */
export function springsAt(t) {
  const f = clamp(t * FPS, 0, FRAMES)
  const n = Math.min(FRAMES - 1, Math.floor(f))
  const k = f - n
  const a = table[n]
  const b = table[n + 1]
  const mix = (x, y) => x + (y - x) * k
  let open = mix(a.open, b.open)
  let openV = mix(a.openV, b.openV)
  if (t >= CLOSE) {
    const o0 = table[Math.round(CLOSE * FPS)].open
    const u = (t - CLOSE) / CLOSE_T
    const h = 1e-4
    open = o0 * (1 - closeEase(u))
    openV = (-o0 * (closeEase(u + h) - closeEase(u))) / (h * CLOSE_T)
  }
  return {
    open,
    openV,
    pull: a.pull.map((x, i) => mix(x, b.pull[i])),
    look: a.look.map((x, i) => mix(x, b.look[i])),
    inspect: mix(a.inspect, b.inspect),
  }
}

/** everything that's on the stage at t, but the story's own (storyAt, which needs its place) */
export function frameAt(t) {
  t = ((t % LOOP) + LOOP) % LOOP
  const places = placesAt(t)
  return {
    t,
    scene: sceneAt(t),
    story: t >= STORY_AT && t < STORY_AT + STORY_END, // the story's canvas is what shows (its own clock: t - STORY_AT)
    print: places.print, // -1: the hero
    zoom: places.zoom,
    yaw: yawAt(t),
    pitch: PITCH,
    ...springsAt(t),
  }
}
