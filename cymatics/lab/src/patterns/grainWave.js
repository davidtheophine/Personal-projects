// The timeline's sound. Two shapes (the Ribbon, below, and the Score) in two kinds of look: grains, as
// the salt is, or sharp (LOOKS, further down: a translucent sheet with crisp edges, David's choice
// over the grains on 2026-12-07). The grains first, as they were made (after the references David sent on
// 2026-12-07: waves of white stipple on black, ribbons of particles turning in space, a mist round
// them). It's a band of grains in 3D, seen from a little above, turning as it runs: face-on its
// grains spread across its width, edge-on they pile into a bright fold; its near edge is drawn in
// bigger, brighter grains than its far one, and a sparse curtain hangs from it to the middle line.
// Everything in it is read off the sound:
//   its height    how loud, moment by moment: through a gentle curve, and on the mic an automatic
//                 gain (the loudest of the last few seconds fills the lane), so ordinary speech
//                 draws big waves, not small hills (David, 2026-12-07: "too faint… always showing
//                 the smaller hills")
//   its waves     long and slow, tightening as the pitch rises (a note an octave up: waves 1/√2 as
//                 long); a sound with no pitch (a drum, a hiss) keeps an even, middling wave
//   its width     the harmonics: a bright vowel (i, a pressed voice) fans the band out, u keeps it
//                 slim; its threads are the harmonics, the 1st (the note) to the 9th, each as strong
//                 as its harmonic
//   its dust      the noise in the sound, breath, the room, a drum's hit: grains thrown off the band
//   silence       a faint dotted wire along the middle
//   its light     near grains bright, far ones dim, a few points brighter still (David: "varying
//                 brightnesses… ethereal"; "almost like a 3D space within those particles"); a note
//                 it holds glows, brightest as it gets its name (held 0.12 s, as the names are)
//
// It's drawn column by column (one CSS pixel each) into a strip of its own, so a clip's is made once
// and the mic's only gains its newest columns: the mic's ribbon scrolls, it doesn't boil.
//
//   const strip = new GrainStrip()
//   strip.size(W, H, dpr)        a new size clears it (true if it did)
//   strip.ring = true            the mic's: column c sits at c mod W, the oldest overwritten
//   strip.colS = 12 / W          how many seconds of sound a column is (for the notes' glow)
//   strip.add(c, s)              column c (an integer along the sound), s = { level, f, harm(k), noise }:
//                                level 0–1 (loudness), f the pitch in Hz (0 for none), harm(k) the k-th
//                                harmonic's strength 0–1, noise 0–1, onset (the score: a syllable or
//                                beat starts here)
//   strip.mode = 'score'         the Score (below) instead of the ribbon; strip.range its pitch range
//                                [lo, hi] in log2 Hz (a file's), null to follow the voice (the mic's)
//   strip.look = 'edge'          a sharp look (LOOKS: 'edge', 'silk') instead of 'grain'; set it, as
//                                the mode, before the first add() (a new one needs a reset())
//   strip.flush()                draws what was added
//   strip.tops[c mod W]          how far column c reaches above the middle (px), for the notes' names
//   strip.blit(ctx, from, to, x, y, alpha)   strip columns [from, to) drawn at (x, y), in CSS px
//   strip.blitRing(ctx, newest, x, y)        the ring, its newest column at the right
// the grains' brightnesses (white's alpha), in steps: a grain's light 0–1 picks one, eased so the
// dark end has the most steps
const STEPS = 14
export const BRIGHTS = Array.from({ length: STEPS }, (_, i) => 0.035 + 0.925 * (i / (STEPS - 1)) ** 1.15)
const STRANDS = 9
const TWIST = 0.36 // each strand's phase a little behind the last: a ribbon that twists

const clamp01 = (v) => Math.max(0, Math.min(1, v))

// an integer hash, 0–1 (seeded by the column along the sound and the grain), so a grain keeps its
// place from frame to frame and as the mic's ribbon scrolls
function hash(a, b) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// a grain's own light: most middling, a few bright points (a fourth power of an even draw)
const sparkle = (h) => 0.35 + 0.65 * h ** 4
// a thread's light along its length: smooth value noise over ~16 columns, so each thread brightens
// and dims as it runs, like a fibre catching the light, rather than flickering grain by grain
function thread(c, k) {
  const u = c / 16 + k * 7.31
  const i = Math.floor(u)
  const f = u - i
  const e = f * f * (3 - 2 * f)
  const v = hash(i, 900 + k) * (1 - e) + hash(i + 1, 900 + k) * e
  return 0.3 + 0.7 * v ** 1.2
}
// a standard normal draw from two even ones, kept within ±3
const gauss = (a, b) => Math.max(-3, Math.min(3, Math.sqrt(-2 * Math.log(1e-6 + a)) * Math.cos(2 * Math.PI * b)))

// how bright the sound is (0–1): the harmonics above the note, the nearer ones counting most
function richness(s) {
  let rich = 0
  if (s.f > 0) for (let k = 2; k <= STRANDS; k++) rich += clamp01(s.harm(k)) / (k - 1)
  else rich = 0.6
  return clamp01(rich / 1.6)
}

// The Ribbon's shape at one column, advancing its waves and its turn: its middle line yc, its
// half-width, its turn (cos, sin), how loud (L), its wave's height A. s.level is the display level
// (add() curves and gains it).
function ribbonGeom(st, H, s) {
  const mid = H / 2
  const half = H / 2 - 4
  const L = clamp01(s.level)
  // long waves, so the band has room to turn (about 1.5 lane-heights at A3)
  const lam = s.f > 0 ? Math.max(44, Math.min(180, 96 * Math.sqrt(220 / s.f))) : 76
  st.phase += (2 * Math.PI) / lam
  // the band turns a little more slowly than it waves: an edge-on fold about every wave and a bit
  st.turn += (2 * Math.PI) / (lam * 1.15)
  const A = L * half * 0.5
  // its width: the harmonics above the note, the nearer ones counting most
  const rich = richness(s)
  return { mid, H, L, A, rich, width: L * half * (0.22 + 0.26 * rich) + 1.2, yc: mid + A * Math.sin(st.phase), cos: Math.cos(st.turn), sin: Math.sin(st.turn) }
}

// one column of the Ribbon in grains, through emit(x, y, size, light 0–1); `glow` is the note's (0
// off a note, 1 as it blooms); returns how far the column reaches above the middle
function ribbonGrains(g, c, x, s, glow, emit) {
  const { mid, L, A, width, yc } = g
  const cosT = g.cos
  const sinT = g.sin
  const lit = (0.5 + 0.5 * L) * (0.85 + 0.3 * glow)
  // in a quiet moment the band thins out to a dotted wire
  const present = 0.05 + 0.95 * clamp01(L * 3)
  let top = Math.max(0, mid - yc)
  const place = (d) => {
    // a place across the band (d, −1 far edge … 1 near edge, turned by θ): its height and nearness
    const y = yc + d * width * cosT
    const near = 0.5 + 0.5 * d * sinT
    if (mid - y > top) top = mid - y
    return [y, near]
  }
  // the surface: grains strewn across the band
  const N = Math.round((3 + 30 * L) * present)
  for (let j = 0; j < N; j++) {
    const [y, near] = place(2 * hash(c, 2000 + j) - 1)
    const sp = sparkle(hash(c, 2100 + j))
    emit(x + hash(c, 2200 + j) - 0.5, y + (hash(c, 2300 + j) - 0.5) * 0.8, 0.4 + 1.1 * near * (0.55 + 0.45 * hash(c, 2400 + j)), lit * (0.1 + 0.9 * near) * sp)
  }
  // the threads, one per harmonic, at fixed places across the band: a grain in nearly every column,
  // so they read as lines; a loud harmonic's thread is bright, a quiet one's sparse
  for (let k = 0; k < STRANDS; k++) {
    const w = s.f > 0 ? clamp01(s.harm(k + 1)) : 0.3
    if (hash(c, k * 11 + 1) > (0.35 + 0.65 * w) * present) continue
    const [y, near] = place(-1 + (2 * (k + 0.5)) / STRANDS)
    const th = thread(c, k)
    emit(x + hash(c, k * 11 + 3) - 0.5, y + (hash(c, k * 11 + 2) - 0.5) * 0.6, 0.55 + 1.0 * near * (0.6 + 0.4 * th), lit * (0.3 + 0.7 * w) * (0.2 + 0.8 * near) * (0.55 + 0.45 * th) * 1.3)
  }
  // the curtain: a sparse veil hanging from the band toward the middle line, dimmer as it falls
  const veil = Math.round((A / 9) * present)
  for (let j = 0; j < veil; j++) {
    const t = hash(c, 2500 + j) ** 0.7
    const y = mid + (yc - mid) * (1 - t)
    emit(x + hash(c, 2600 + j) - 0.5, y, 0.45 + 0.35 * hash(c, 2700 + j), lit * 0.32 * (1 - 0.75 * t) * sparkle(hash(c, 2800 + j)))
  }
  // a mist round the band: fine, faint grains, thick at it and thinning away
  const mist = Math.round((A / 3) * present)
  for (let j = 0; j < mist; j++) {
    const [y0, near] = place(2 * hash(c, 1000 + j) - 1)
    const g2 = gauss(hash(c, 1200 + j), hash(c, 1300 + j))
    emit(x + hash(c, 1400 + j) - 0.5, y0 + g2 * (1.5 + 0.08 * A), 0.4 + 0.3 * hash(c, 1500 + j), lit * 0.26 * (0.4 + 0.6 * near) * (1 - Math.abs(g2) / 3.5) * sparkle(hash(c, 1600 + j)))
  }
  // dust: the noise in the sound, thrown off the band (dim: it isn't the note)
  const dust = clamp01(s.noise) * L * 4
  for (let j = 0; j < 4; j++) {
    if (hash(c, 500 + j) > dust - j) continue
    const spread = (hash(c, 600 + j) - 0.5) * 2
    emit(x + hash(c, 700 + j) - 0.5, mid + spread * Math.max(A * 1.4, 6), 0.5 + 0.4 * hash(c, 800 + j), 0.3 * (0.3 + 0.7 * L) * sparkle(hash(c, 850 + j)))
  }
  return top
}

// --- the Score (David, 2026-12-07: the ribbon's waves were "super repetitive"; they were a clock,
// not the sound). The same band, but every shape in it is read off the sound:
//   its height    the tune: the band's middle line rides the pitch (a file on its own range, the
//                 mic on a window of 18 semitones that follows the voice), held where a sound has
//                 no pitch, a thin wire in the silences
//   its thickness the loudness, really: a whisper stays thin (the mic's gain is slow, 20 s)
//   its twists    the syllables and beats: each onset, or a new note, turns the band over in about
//                 0.28 s (at most one every 0.2 s), so it passes edge-on (a crease) and lies
//                 face-on, wide, while a note holds; busy music keeps it turning, an onset in the
//                 middle of a twist carrying the turn on; a held note sways a little
//   its light     the harmonics (the grains' threads; the sharp looks' light reaching across it);
//                 its dust the noise
const TWIST_S = 0.28
const TWIST_GAP = 0.2 // the least time between two twists
const REST = 0.38 // a held note's tilt: one edge nearer than the other
export const SCORE_SPAN = 18 // the mic's window, in semitones

// the Score's frame in a strip H px tall: its middle line, the band's widest half-width, and how far
// the band's middle travels either way (the pitch range's bottom at mid + travel, its top at
// mid − travel), so the chart's note lines sit where the band does
export function scoreFrame(H) {
  const mid = H / 2
  const half = H / 2 - 3
  const maxW = half * 0.46
  return { mid, half, maxW, travel: Math.max(4, half - maxW * 0.7 - 2) }
}

// the Score's shape at one column, advancing its twist and sway (ev: a twist starts here)
function scoreGeom(st, H, s, ev, colS) {
  const { mid, maxW, travel } = scoreFrame(H)
  const L = clamp01(s.level)
  const rich = richness(s)
  const width = L * maxW * (0.55 + 0.45 * rich) + 1.2
  const yc = mid - (st.u - 0.5) * 2 * travel
  // the twist: an onset turns the band over (half a turn, eased) from where it is to the next rest,
  // so one that comes mid-twist carries the turn on rather than starting it again
  st.sway += (2 * Math.PI * colS) / 2.6
  const rest = REST + 0.3 * Math.sin(st.sway)
  if (ev) {
    st.from = st.tw < 1 ? st.turn : st.base + rest
    st.base += Math.PI
    st.tw = 0
  }
  let turn = st.base + rest
  if (st.tw < 1) {
    st.tw = Math.min(1, st.tw + colS / TWIST_S)
    const e = st.tw * st.tw * (3 - 2 * st.tw)
    turn = st.from + (turn - st.from) * e
  }
  st.turn = turn
  return { mid, H, L, rich, maxW, width, yc, cos: Math.cos(turn), sin: Math.sin(turn) }
}

// one column of the Score in grains (as ribbonGrains)
function scoreGrains(g, c, x, s, glow, emit) {
  const { mid, H, L, maxW, width, yc } = g
  const cosT = g.cos
  const sinT = g.sin
  const lit = (0.5 + 0.5 * L) * (0.85 + 0.3 * glow)
  const present = 0.05 + 0.95 * clamp01(L * 3)
  let top = -Infinity
  const place = (d) => {
    const y = yc + d * width * cosT
    const near = 0.5 + 0.5 * d * sinT
    if (mid - y > top) top = mid - y
    return [y, near]
  }
  const N = Math.round((3 + 30 * L) * present)
  for (let j = 0; j < N; j++) {
    const [y, near] = place(2 * hash(c, 2000 + j) - 1)
    const sp = sparkle(hash(c, 2100 + j))
    emit(x + hash(c, 2200 + j) - 0.5, y + (hash(c, 2300 + j) - 0.5) * 0.8, 0.4 + 1.1 * near * (0.55 + 0.45 * hash(c, 2400 + j)), lit * (0.1 + 0.9 * near) * sp)
  }
  for (let k = 0; k < STRANDS; k++) {
    const w = s.f > 0 ? clamp01(s.harm(k + 1)) : 0.3
    if (hash(c, k * 11 + 1) > (0.35 + 0.65 * w) * present) continue
    const [y, near] = place(-1 + (2 * (k + 0.5)) / STRANDS)
    const th = thread(c, k)
    emit(x + hash(c, k * 11 + 3) - 0.5, y + (hash(c, k * 11 + 2) - 0.5) * 0.6, 0.55 + 1.0 * near * (0.6 + 0.4 * th), lit * (0.3 + 0.7 * w) * (0.2 + 0.8 * near) * (0.55 + 0.45 * th) * 1.3)
  }
  // the curtain: a sparse veil under the band, as loud as it is, dimmer as it falls
  const lower = yc + width * Math.abs(cosT)
  const veil = Math.round(L * 7 * present)
  for (let j = 0; j < veil; j++) {
    const t = hash(c, 2500 + j) ** 0.8
    emit(x + hash(c, 2600 + j) - 0.5, lower + t * Math.max(0, H - 2 - lower) * 0.7, 0.45 + 0.35 * hash(c, 2700 + j), lit * 0.28 * (1 - 0.8 * t) * sparkle(hash(c, 2800 + j)))
  }
  const mist = Math.round(L * maxW * 0.35 * present)
  for (let j = 0; j < mist; j++) {
    const [y0, near] = place(2 * hash(c, 1000 + j) - 1)
    const g2 = gauss(hash(c, 1200 + j), hash(c, 1300 + j))
    emit(x + hash(c, 1400 + j) - 0.5, y0 + g2 * (1.5 + 0.1 * width), 0.4 + 0.3 * hash(c, 1500 + j), lit * 0.26 * (0.4 + 0.6 * near) * (1 - Math.abs(g2) / 3.5) * sparkle(hash(c, 1600 + j)))
  }
  const dust = clamp01(s.noise) * L * 4
  for (let j = 0; j < 4; j++) {
    if (hash(c, 500 + j) > dust - j) continue
    const spread = (hash(c, 600 + j) - 0.5) * 2
    emit(x + hash(c, 700 + j) - 0.5, yc + spread * Math.max(width * 1.8, 6), 0.5 + 0.4 * hash(c, 800 + j), 0.3 * (0.3 + 0.7 * L) * sparkle(hash(c, 850 + j)))
  }
  return top
}

// --- the sharp looks (David, 2026-12-07: the grains "look very smudgy… let's try a sharper look";
// his references were translucent ribbons turning in the dark, with "sharp edges and tasteful
// gradients that fade away"). The same band, drawn as a sheet of fine strands across its width,
// each a line a device pixel wide, added up column by column and toned (1 − e^−v):
//   its edges   crisp lines, the near edge brighter than the far one
//   its face    lit from its near edge, the light fading across it and away to almost nothing; it
//               reaches further for a bright, harmonic-rich sound than for a pure one
//   its folds   the band is a little cupped across, so where it turns edge-on it folds over rather
//               than pinching to a point, and its strands crowd into a sharp crease
//   its dust    a few crisp points for the noise in the sound
// Each device column is drawn from the exact shape at its two edges, so the strip and the mic's
// ring tile without seams. Nothing in it is random but the dust, seeded by the column.
//   cup    how cupped the band is across (the fold's depth, in half-widths)
//   fade   how far the light reaches from the near edge (in half-widths, before the harmonics)
//   body   the light all across the face (what the creases are made of)
//   fill   the face's brightness; rim, far: the near edge's line, and the far edge's share of it;
//   rimW   the edge lines' thickness, in device pixels
//   strike how much of the face's light is the strike: brightest at the crease where a syllable or
//          beat turned it, fading along the note (τ STRIKE_S), so the light gathers at the folds
//
// The Chart is the technical drawing of the same band (David, 2026-12-07: "sharper and more like the
// charts here… like a technical drawing", after a line chart with a solid and a dashed series and a
// stock chart's thin white line). Nothing but lines, a device pixel or two wide, and no light:
//   the tune     one line along the band's middle: white while the sound has a pitch, a thinner grey
//                where it has none (a drum, a hiss, a chord the tracker can't follow: it holds its
//                last height), dotted in a silence; dashes are only ever the far edge
//   the band     flat (cup 0) and drawn by its two edges, as wide as the sound is loud: the near edge
//                a solid grey line, the far edge dashed, the hidden-line convention; a twist crosses
//                them through the tune line, an X at each syllable or beat
//   line, held, quiet, edge   each line's opacity where it's whole (far: the far edge's share of edge);
//                lineW, heldW, edgeW their widths in CSS px at 2×; dash, dot: on and off, CSS px
// The note lines, the seconds and the key points (the held notes) are drawn round it by the timeline.
export const LOOKS = {
  chart: {
    chart: true, cup: 0, line: 0.96, lineW: 2.2, held: 0.5, heldW: 1.5, quiet: 0.3, edge: 0.5, far: 0.6, edgeW: 1.1,
    dash: [3, 2], dot: [1, 2.5], dust: 0.16,
  },
  // after the diamond reference: crisp rims, a short gradient off the near edge into the dark
  edge: { cup: 0.4, fade: 0.15, body: 0.02, fill: 0.9, rim: 1.0, far: 0.45, rimW: 1.3, strike: 0.7 },
  // after the rounded reference: a softer veil, the light reaching further, rounder folds, soft rims
  silk: { cup: 0.75, fade: 0.3, body: 0.012, fill: 0.55, rim: 0.7, far: 0.5, rimW: 1.9, strike: 0.6 },
}
const FILL_N = 96 // strands across the face (about one per device pixel at its widest)
const STRIKE_S = 0.5

// the band's profile across, for a place d ∈ [−1, 1] (1 the edge on top when it lies face-on): its
// height above the middle line, in half-widths (y = yc − width · f)
const profile = (d, cos, sin, cup) => d * cos - cup * (d * d - 1 / 3) * sin

// how far a sharp column reaches above the lane's middle (px), for the notes' names
function sharpTop(g, cup) {
  let m = Math.max(profile(-1, g.cos, g.sin, cup), profile(1, g.cos, g.sin, cup))
  if (cup * g.sin > 1e-6) {
    const d = g.cos / (2 * cup * g.sin)
    if (d > -1 && d < 1) m = Math.max(m, profile(d, g.cos, g.sin, cup))
  }
  return g.mid - (g.yc - g.width * m)
}

// a strand's run through one device column, from y0 to y1 (device px), at `a` per pixel of its
// length and t pixels thick, added into F with exact box coverage
function run(F, Hd, y0, y1, a, t) {
  const dy = Math.abs(y1 - y0)
  const h = Math.max(t, dy + t)
  const m = (y0 + y1) / 2
  const lo = m - h / 2
  const hi = m + h / 2
  const per = (a * t * Math.sqrt(1 + dy * dy)) / h
  const r1 = Math.min(Hd - 1, Math.ceil(hi) - 1)
  for (let r = Math.max(0, Math.floor(lo)); r <= r1; r++) {
    const cover = Math.min(hi, r + 1) - Math.max(lo, r)
    if (cover > 0) F[r] += per * cover
  }
}

// `total` ink spread evenly over the rows a line from y0 to y1, t pixels thick, covers (a part of a
// device column: what's left of a run once its dashes are cut out)
function deposit(F, Hd, y0, y1, total, t) {
  const h = Math.max(t, Math.abs(y1 - y0) + t)
  const m = (y0 + y1) / 2
  const lo = m - h / 2
  const hi = m + h / 2
  const per = total / h
  const r1 = Math.min(Hd - 1, Math.ceil(hi) - 1)
  for (let r = Math.max(0, Math.floor(lo)); r <= r1; r++) {
    const cover = Math.min(hi, r + 1) - Math.max(lo, r)
    if (cover > 0) F[r] += per * cover
  }
}

// a run through one device column in dashes: `s0` is how far along the line (device px) it starts,
// `on` and `period` the dash and its repeat; each dash's piece of the column is laid down on its own,
// so a steep line breaks into dashes as a flat one does
function dashRun(F, Hd, y0, y1, a, t, s0, on, period) {
  const len = Math.sqrt(1 + (y1 - y0) * (y1 - y0))
  const s1 = s0 + len
  for (let k = Math.floor(s0 / period); k * period < s1; k++) {
    const a0 = Math.max(s0, k * period)
    const a1 = Math.min(s1, k * period + on)
    if (a1 <= a0) continue
    const ta = (a0 - s0) / len
    const tb = (a1 - s0) / len
    deposit(F, Hd, y0 + (y1 - y0) * ta, y0 + (y1 - y0) * tb, a * t * (a1 - a0), t)
  }
}

// the ink a fully covered pixel needs to show at opacity `alpha` once it's toned (1 − e^−v)
const inkFor = (alpha) => -Math.log(1 - Math.min(0.995, Math.max(0, alpha)))

export class GrainStrip {
  constructor() {
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.W = 0
    this.H = 0
    this.dpr = 1
    this.ring = false
    this.src = null
    this.tops = new Float32Array(1)
    // per column: the band's middle (CSS px down the strip) and the score's pitch window [lo, hi]
    // (log2 Hz) it was drawn on, for the chart's key points and note lines
    this.ycs = new Float32Array(1)
    this.los = new Float32Array(1)
    this.his = new Float32Array(1)
    this.frame = scoreFrame(1)
    // the chart's lines' lengths so far (the tune, the d = 1 edge, the d = −1 edge), for their dashes
    this.arc = new Float64Array(3)
    this.heard = 0
    this.st = { phase: 0, turn: 0 }
    // 'ribbon' (waves on a clock) or 'score' (the tune, the syllables); a new mode clears the strip
    this.mode = 'ribbon'
    // the score's pitch range [lo, hi] in log2 Hz (a file's own); null follows the voice (the mic)
    this.range = null
    // 'grain' (stipple) or a sharp look (LOOKS: 'edge', 'silk'); a new look clears the strip
    this.look = 'grain'
    // the sharp looks' state: the strip's pixels (only alpha changes; white throughout), one device
    // column's light, the two columns before the newest (a column is drawn once the next is known),
    // the strands' heights at a column's two edges, and the device columns waiting to be put
    this.img = null
    this.F = null
    this.gA = null
    this.gB = null
    this.ya = new Float32Array(FILL_N + 2)
    this.yb = new Float32Array(FILL_N + 2)
    this.dirty = [Infinity, -Infinity]
    this.eased = { level: 0, f: 0, noise: 0, H: new Float32Array(STRANDS + 1), harm: (k) => this.eased.H[k] }
    this.colS = 0.01
    this.peak = 0 // the mic's: the loudest of the last few seconds (its automatic gain)
    // the note being held (a run within half a semitone of its running middle, as heldNotes counts
    // them) and its glow
    this.note = { sum: 0, n: 0, glow: 0 }
    this.last = -Infinity // the last column added
    this.buckets = BRIGHTS.map(() => [])
    this.clears = []
    this.emit = (x, y, size, bright) => {
      const b = this.buckets[Math.max(0, Math.min(BRIGHTS.length - 1, Math.round(bright * (BRIGHTS.length - 1))))]
      b.push(x, y, size)
      // the ring's seam: a grain over its edge is drawn on the other side too
      if (!this.ring) return
      if (x - size / 2 < 0) b.push(x + this.W, y, size)
      if (x + size / 2 > this.W) b.push(x - this.W, y, size)
    }
  }

  size(W, H, dpr) {
    W = Math.max(1, Math.round(W))
    H = Math.max(1, Math.round(H))
    if (W === this.W && H === this.H && dpr === this.dpr) return false
    this.W = W
    this.H = H
    this.dpr = dpr
    this.canvas.width = Math.round(W * dpr)
    this.canvas.height = Math.round(H * dpr)
    this.frame = scoreFrame(H)
    this.reset()
    return true
  }

  reset() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.tops = new Float32Array(this.W)
    this.ycs = new Float32Array(this.W).fill(NaN)
    this.los = new Float32Array(this.W).fill(NaN)
    this.his = new Float32Array(this.W).fill(NaN)
    this.arc.fill(0)
    this.heard = 0
    this.st.phase = 0
    this.st.turn = 0
    // the score's: its height (0 low – 1 high, eased), the mic's window centre, the twist, the sway,
    // the last pitches (a median of three, so an octave slip doesn't spike), the onset spacing
    Object.assign(this.st, { u: 0.5, centre: 0, base: 0, tw: 1, from: 0, sway: 0, fs: [], since: 1e9, wasQuiet: true })
    this.peak = 0
    this.note = { sum: 0, n: 0, glow: 0 }
    this.last = -Infinity
    for (const b of this.buckets) b.length = 0
    this.clears.length = 0
    this.gA = null
    this.gB = null
    this.dirty[0] = Infinity
    this.dirty[1] = -Infinity
    if (this.img) this.img = null // made again, empty, at the next sharp column
  }

  add(c, s) {
    // the display level: on the mic, against the loudest of the last ~5 s (never less than 0.3, so
    // a quiet room stays a wire); then a gentle curve, so the middle of the range draws tall
    let lv = clamp01(s.level)
    const score = this.mode === 'score'
    if (this.ring) {
      // the score's gain is slow and modest, so loud and quiet stay apart
      this.peak = Math.max(lv, this.peak * Math.exp(-this.colS / (score ? 20 : 5)))
      lv = clamp01(lv / Math.max(score ? 0.5 : 0.3, this.peak))
    }
    lv = lv ** 0.75
    // the moment eased in over a few columns (about 35 ms on the mic's), so the strands run on
    // rather than jumping from one analyser frame to the next
    const m = this.eased
    const a = this.last === -Infinity ? 1 : 0.35
    m.level += (lv - m.level) * a
    for (let k = 1; k <= STRANDS; k++) m.H[k] += ((s.f > 0 ? s.harm(k) : 0) - m.H[k]) * a
    m.f = s.f
    m.noise = s.noise
    m.onset = !!s.onset
    s = m
    // the note's glow: it blooms once the note has held 0.12 s (when it gets its name), settles to
    // 0.55 over the next second or so, and fades in 40 ms, out in 160 ms
    const nt = this.note
    let newNote = false
    if (s.f > 0 && s.level > 0.02) {
      const l = Math.log2(s.f)
      if (nt.n > 0 && Math.abs(l - nt.sum / nt.n) * 12 > 0.5) {
        // a new note after one that held ~60 ms (not the tracker's wobble): the score twists
        newNote = nt.n * this.colS > 0.06
        nt.sum = 0
        nt.n = 0
      }
      nt.sum += l
      nt.n++
    } else {
      nt.sum = 0
      nt.n = 0
    }
    const heldS = nt.n * this.colS
    const held = Math.max(0, Math.min(1, (heldS - 0.04) / 0.08))
    const want = held * (0.55 + 0.45 * Math.exp(-Math.max(0, heldS - 0.12) / 0.6))
    nt.glow += (want - nt.glow) * (1 - Math.exp(-this.colS / (want > nt.glow ? 0.04 : 0.16)))
    const W = this.W
    const rx = ((c % W) + W) % W
    const sharp = this.look !== 'grain' && !!LOOKS[this.look]
    // the ring overwrites its oldest: each pixel column is cleared two columns ahead of the newest,
    // before anything new can reach it (the sharp looks overwrite their columns whole)
    if (this.ring && !sharp) this.clears.push((rx + 2) % W)
    let g
    if (score) {
      const st = this.st
      // its height: the median of the last three pitches, on the file's range or the voice's window
      if (s.f > 0 && s.level > 0.02) {
        st.fs.push(Math.log2(s.f))
        if (st.fs.length > 3) st.fs.shift()
        const l = [...st.fs].sort((a, b) => a - b)[st.fs.length >> 1]
        if (!this.range) st.centre = st.centre ? st.centre + (l - st.centre) * (1 - Math.exp(-this.colS / 4)) : l
        const [lo, hi] = this.range ?? [st.centre - SCORE_SPAN / 24, st.centre + SCORE_SPAN / 24]
        st.u += (clamp01((l - lo) / (hi - lo)) - st.u) * 0.3
      } else st.fs.length = 0
      // the window this column is drawn on (the chart's note lines follow it)
      const win = this.range ?? (st.centre ? [st.centre - SCORE_SPAN / 24, st.centre + SCORE_SPAN / 24] : null)
      this.los[rx] = win ? win[0] : NaN
      this.his[rx] = win ? win[1] : NaN
      // a twist: an onset, a new note, or a sound starting out of a quiet; never two within TWIST_GAP
      const quiet = s.level < 0.06
      st.since += this.colS
      const ev = (s.onset || newNote || (st.wasQuiet && !quiet)) && st.since > TWIST_GAP
      if (ev) st.since = 0
      st.wasQuiet = quiet
      g = scoreGeom(st, this.H, s, ev, this.colS)
    } else {
      g = ribbonGeom(this.st, this.H, s)
      this.los[rx] = NaN
      this.his[rx] = NaN
    }
    this.ycs[rx] = g.yc
    if (!sharp) {
      this.tops[rx] = score ? scoreGrains(g, c, rx + 0.5, s, nt.glow, this.emit) : ribbonGrains(g, c, rx + 0.5, s, nt.glow, this.emit)
      this.last = c
      return
    }
    g.c = c
    g.rx = rx
    g.glow = nt.glow
    g.noise = s.noise
    // whether the tune line has a pitch here, eased over ~30 ms (the Chart's white or grey)
    this.heard += ((s.f > 0 ? 1 : 0) - this.heard) * (1 - Math.exp(-this.colS / 0.03))
    g.heard = this.heard
    // how long since the band last turned (the Score's twists; the Ribbon has none: even light)
    g.struck = score ? Math.exp(-this.st.since / STRIKE_S) : 0.5
    this.tops[rx] = sharpTop(g, LOOKS[this.look].cup)
    // the column before is drawn now that the shape at its right edge is known; this one waits,
    // blank (on the ring it still holds the oldest sound, a lap ago)
    if (this.gB && this.gB.c === c - 1) this.sharpColumn(this.gA && this.gA.c === c - 2 ? this.gA : this.gB, this.gB, g)
    if (this.ring) this.sharpClear(rx)
    this.gA = this.gB
    this.gB = g
    this.last = c
  }

  // the sharp looks' pixels, made (empty, white) for the strip's size
  sharpImage() {
    const cw = this.canvas.width
    const ch = this.canvas.height
    if (this.img && this.img.width === cw && this.img.height === ch) return this.img
    this.img = this.ctx.createImageData(cw, ch)
    const d = this.img.data
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255
      d[i + 1] = 255
      d[i + 2] = 255
    }
    if (!this.F || this.F.length !== ch) this.F = new Float32Array(ch)
    return this.img
  }

  // strip column rx's device columns, emptied
  sharpClear(rx) {
    const img = this.sharpImage()
    const cw = img.width
    const ch = img.height
    const j0 = Math.round(rx * this.dpr)
    const j1 = Math.min(cw, Math.round((rx + 1) * this.dpr))
    for (let j = j0; j < j1; j++) for (let r = 0; r < ch; r++) img.data[(r * cw + j) * 4 + 3] = 0
    this.touch(j0, j1)
  }

  // device columns [j0, j1) changed: put them with the others at the next flush (a gap, as at the
  // ring's wrap, puts what's waiting first)
  touch(j0, j1) {
    const dt = this.dirty
    if (dt[1] >= dt[0] && (j0 > dt[1] + 1 || j1 < dt[0] - 1)) this.putDirty()
    dt[0] = Math.min(dt[0], j0)
    dt[1] = Math.max(dt[1], j1 - 1)
  }

  putDirty() {
    const dt = this.dirty
    if (dt[1] >= dt[0] && this.img) this.ctx.putImageData(this.img, 0, 0, dt[0], 0, dt[1] - dt[0] + 1, this.img.height)
    dt[0] = Infinity
    dt[1] = -Infinity
  }

  // Column gB in a sharp look, between gA (the column before) and gC (the one after): each of its
  // device columns from the strands' heights at its two edges (an edge half-way between two
  // columns' middles), then toned into the strip's pixels.
  sharpColumn(gA, gB, gC) {
    const P = LOOKS[this.look]
    if (P.chart) return this.chartColumn(gA, gB, gC, P)
    const img = this.sharpImage()
    const F = this.F
    const cw = img.width
    const ch = img.height
    const dpr = this.dpr
    const rx = gB.rx
    const j0 = Math.round(rx * dpr)
    const j1 = Math.min(cw, Math.round((rx + 1) * dpr))
    if (j1 <= j0) return
    // its light, from its own moment: the face lit from its near edge, fading across
    const L = gB.L
    const lit = (0.5 + 0.5 * L) * (0.85 + 0.3 * gB.glow)
    const present = clamp01(L * 3)
    const nearP = clamp01(0.5 + gB.sin / 0.7) // the share of the light on the d = 1 edge
    const nearM = 1 - nearP
    const lam = P.fade * (0.55 + 0.9 * gB.rich)
    // the strike's share: the light gathers where the band last turned
    const strike = 1 - P.strike + P.strike * gB.struck
    // per strand, so a face-on band is as bright per pixel however wide it is
    const per = P.fill * lit * strike * (0.12 + 0.88 * L) * ((2 * gB.width * dpr) / FILL_N)
    const rim = P.rim * lit * (0.55 + 0.45 * strike) * (0.1 + 0.9 * present)
    const rimP = rim * (P.far + (1 - P.far) * nearP)
    const rimM = rim * (P.far + (1 - P.far) * nearM)
    const ya = this.ya
    const yb = this.yb
    // the strands' heights at a place u ∈ [0, 1] across the column (its middle at ½), device px
    const heights = (u, out) => {
      const lo = u < 0.5
      const g0 = lo ? gA : gB
      const g1 = lo ? gB : gC
      const t = lo ? u + 0.5 : u - 0.5
      const yc = g0.yc + (g1.yc - g0.yc) * t
      const w = g0.width + (g1.width - g0.width) * t
      const cos = g0.cos + (g1.cos - g0.cos) * t
      const sin = g0.sin + (g1.sin - g0.sin) * t
      for (let i = 0; i < FILL_N; i++) out[i] = (yc - w * profile(-1 + (2 * (i + 0.5)) / FILL_N, cos, sin, P.cup)) * dpr
      out[FILL_N] = (yc - w * profile(1, cos, sin, P.cup)) * dpr
      out[FILL_N + 1] = (yc - w * profile(-1, cos, sin, P.cup)) * dpr
    }
    heights((j0 / dpr) - rx, yb)
    for (let j = j0; j < j1; j++) {
      ya.set(yb)
      heights(((j + 1) / dpr) - rx, yb)
      F.fill(0)
      for (let i = 0; i < FILL_N; i++) {
        const d = -1 + (2 * (i + 0.5)) / FILL_N
        const b = nearP * Math.exp((d - 1) / lam) + nearM * Math.exp((-1 - d) / lam) + P.body
        run(F, ch, ya[i], yb[i], per * b, 1)
      }
      run(F, ch, ya[FILL_N], yb[FILL_N], rimP, P.rimW)
      run(F, ch, ya[FILL_N + 1], yb[FILL_N + 1], rimM, P.rimW)

      // the noise: a crisp point or two near the band, in the column's first device column
      if (j === j0) {
        const dust = clamp01(gB.noise) * L * 2
        for (let k = 0; k < 2; k++) {
          if (hash(gB.c, 500 + k) > dust - k) continue
          const spread = (hash(gB.c, 600 + k) - 0.5) * 2
          const r = Math.floor((gB.yc + spread * Math.max(gB.width * 1.8, 6)) * dpr)
          if (r >= 0 && r < ch) F[r] += 0.32 * (0.3 + 0.7 * L) * (0.6 + 0.4 * hash(gB.c, 850 + k))
        }
      }
      const data = img.data
      for (let r = 0; r < ch; r++) {
        const v = F[r]
        data[(r * cw + j) * 4 + 3] = v > 0 ? Math.round(255 * (1 - Math.exp(-v))) : 0
      }
    }
    this.touch(j0, j1)
  }

  // Column gB in the Chart (as sharpColumn): the tune line and the band's two edges, each a line
  // through every device column from its height at the column's left edge to its right edge, dashed
  // by its length so far (this.arc), so its dashes run on unbroken from column to column.
  chartColumn(gA, gB, gC, P) {
    const img = this.sharpImage()
    const F = this.F
    const cw = img.width
    const ch = img.height
    const dpr = this.dpr
    const rx = gB.rx
    const j0 = Math.round(rx * dpr)
    const j1 = Math.min(cw, Math.round((rx + 1) * dpr))
    if (j1 <= j0) return
    const L = gB.L
    const present = clamp01(L * 3)
    // the tune: white on a pitched sound, a thinner grey on an unpitched one (eased between over a
    // few columns), dotted where it's quiet
    const hd = gB.heard
    const aTune = inkFor((P.held + (P.line - P.held) * hd) * present)
    const aQuiet = inkFor(P.quiet * (1 - present))
    // the edges: the near one solid, the far one dashed (a share each, so the hand-over at a face-on
    // moment, mid-twist, is a few columns long, not a jump)
    const sNear = clamp01(0.5 + gB.sin / 0.12) // the d = 1 edge's share of being the near one
    const aEdge = inkFor(P.edge * present)
    const aFar = inkFor(P.edge * P.far * present)
    const dash = [P.dash[0] * dpr, (P.dash[0] + P.dash[1]) * dpr]
    const dot = [P.dot[0] * dpr, (P.dot[0] + P.dot[1]) * dpr]
    const lineW = (P.heldW + (P.lineW - P.heldW) * hd) * (dpr / 2)
    const edgeW = P.edgeW * (dpr / 2)
    const ya = this.ya
    const yb = this.yb
    // the lines' heights at a place u ∈ [0, 1] across the column (its middle at ½), device px: the
    // tune, the d = 1 edge, the d = −1 edge
    const heights = (u, out) => {
      const lo = u < 0.5
      const g0 = lo ? gA : gB
      const g1 = lo ? gB : gC
      const t = lo ? u + 0.5 : u - 0.5
      const yc = g0.yc + (g1.yc - g0.yc) * t
      const wc = (g0.width * g0.cos) + (g1.width * g1.cos - g0.width * g0.cos) * t
      out[0] = yc * dpr
      out[1] = (yc - wc) * dpr
      out[2] = (yc + wc) * dpr
    }
    heights(j0 / dpr - rx, yb)
    const arc = this.arc
    for (let j = j0; j < j1; j++) {
      ya.set(yb)
      heights((j + 1) / dpr - rx, yb)
      F.fill(0)
      // the edges, under the tune
      for (let k = 1; k <= 2; k++) {
        const near = k === 1 ? sNear : 1 - sNear
        const s0 = arc[k]
        arc[k] += Math.sqrt(1 + (yb[k] - ya[k]) ** 2)
        if (near > 0.002 && aEdge > 0) run(F, ch, ya[k], yb[k], aEdge * near, edgeW)
        if (near < 0.998 && aFar > 0) dashRun(F, ch, ya[k], yb[k], aFar * (1 - near), edgeW, s0, dash[0], dash[1])
      }
      const s0 = arc[0]
      arc[0] += Math.sqrt(1 + (yb[0] - ya[0]) ** 2)
      if (aTune > 0) run(F, ch, ya[0], yb[0], aTune, lineW)
      if (aQuiet > 0) dashRun(F, ch, ya[0], yb[0], aQuiet, lineW * 0.7, s0, dot[0], dot[1])
      // the noise: a crisp point or two near the band, in the column's first device column
      if (j === j0) {
        const dust = clamp01(gB.noise) * L * 2
        for (let k = 0; k < 2; k++) {
          if (hash(gB.c, 500 + k) > dust - k) continue
          const spread = (hash(gB.c, 600 + k) - 0.5) * 2
          const r = Math.floor((gB.yc + spread * Math.max(gB.width * 1.8, 6)) * dpr)
          if (r >= 0 && r < ch) F[r] += inkFor(P.dust * (0.6 + 0.4 * hash(gB.c, 850 + k)))
        }
      }
      const data = img.data
      for (let r = 0; r < ch; r++) {
        const v = F[r]
        data[(r * cw + j) * 4 + 3] = v > 0 ? Math.round(255 * (1 - Math.exp(-v))) : 0
      }
    }
    this.touch(j0, j1)
  }

  // where pitch l (log2 Hz) sits in column c's window, in CSS px down the strip (the band's middle
  // there, if it were on that pitch); NaN outside the window or where the column has none
  pitchY(l, c) {
    const W = this.W
    const rx = ((c % W) + W) % W
    const lo = this.los[rx]
    const hi = this.his[rx]
    if (!(hi > lo)) return NaN
    const u = (l - lo) / (hi - lo)
    if (u < -1e-6 || u > 1 + 1e-6) return NaN
    return this.frame.mid - (u - 0.5) * 2 * this.frame.travel
  }

  flush() {
    if (this.look !== 'grain' && LOOKS[this.look]) {
      // a clip's last column has no next: it's drawn against itself
      if (!this.ring && this.gB && !this.gB.done) {
        this.sharpColumn(this.gA && this.gA.c === this.gB.c - 1 ? this.gA : this.gB, this.gB, this.gB)
        this.gB.done = true
      }
      this.putDirty()
      return
    }
    const g = this.ctx
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    for (const x of this.clears) g.clearRect(x, 0, 1, this.H)
    this.clears.length = 0
    this.buckets.forEach((b, i) => {
      if (!b.length) return
      g.fillStyle = `rgba(255,255,255,${BRIGHTS[i]})`
      g.beginPath()
      // round grains (stipple), a grain's size its diameter
      for (let j = 0; j < b.length; j += 3) {
        const r = b[j + 2] / 2
        g.moveTo(b[j] + r, b[j + 1])
        g.arc(b[j], b[j + 1], r, 0, 2 * Math.PI)
      }
      g.fill()
      b.length = 0
    })
  }

  blit(ctx, from, to, x, y, alpha = 1) {
    if (to <= from) return
    const d = this.dpr
    ctx.globalAlpha = alpha
    ctx.drawImage(this.canvas, from * d, 0, (to - from) * d, this.H * d, x, y, to - from, this.H)
    ctx.globalAlpha = 1
  }

  // the ring, oldest at x and newest at x + W, after column `newest`; its two oldest pixel columns
  // are left out (the newest's grains spill into one, the clearing ahead has emptied the other)
  blitRing(ctx, newest, x, y) {
    const W = this.W
    const from = (((newest + 3) % W) + W) % W
    const n = W - 2
    const first = Math.min(n, W - from)
    this.blit(ctx, from, from + first, x + 2, y)
    this.blit(ctx, 0, n - first, x + 2 + first, y)
  }
}
