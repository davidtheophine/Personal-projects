// A pattern: how sound becomes a figure. The Pattern Rig saves these (flat JSON), and every look in
// the Look Lab plays one.
//
// The units, in signal order (they are the lab's aspects):
//   Input   gain, tilt EQ, compressor, gate, and the amp: a fixed level or Auto (real gear)
//   Motion  the silent bow while no sound has the plate: hold one resonance, or walk them (resting
//           a few seconds on each, so the salt keeps flowing from figure to figure), how it moves
//           between them (a jump, a glide of its pitch, or two bows crossfading) and how long that
//           takes, and the detail it plays at (lines across the plate)
//   Pitch   straight | snap | fold | fold + snap | plate notes    the sound changes: "moved" is shown
//   Split   none | by band | by note, onto 1–4 plates              the photo changes: plates overlap
//   Plate   real or textbook model, shape, material, size, thickness, Q, drive point, driver
//   Sand    threshold, hop, drift, repose, powder, beats throw it
//   Camera  shutter (live, a still per beat, a long exposure), exposure, sand speed and the noise cap (marked)
//   Look    how the sand is shown: as salt (a camera's picture of it) or in one of David's looks from
//           the Look Lab (patterns/look.js); it stays as it is through presets and saved picks
//
// The plate and the sand are always simulated faithfully. Only Sand speed, the noise cap and the
// Textbook model bend the physics (the noise cap only the picture of it), and the honesty line says so.
import { RANGES, ROOMS } from '../audio/signals.js'
import { bowNotes } from '../engine/bow.js'
import { MATERIALS } from '../engine/materials.js'
import { crossovers } from '../engine/crossover.js'
import { MEDIA, layerLoad, liquidOf, mediumOf } from '../engine/liquid.js'
import { LAYOUTS, blockPosts } from '../engine/sheet.js'
import { LOOK_KEYS, lookDesign, rigLook } from './look.js'

export const DRIVE_POINTS = {
  centre: { label: 'Centre', at: [0, 0] },
  off: { label: 'Off-centre', at: [0.17, 0.09] },
  diagonal: { label: 'Diagonal', at: [0.14, 0.14] },
  edge: { label: 'Edge', at: [0.47, 0.21] },
}
// a disc only reaches its rings from the centre, so "off" sits at 0.3 R there
const CIRCLE_POINTS = { centre: [0, 0], off: [0.15, 0.04], diagonal: [0.1, 0.1], edge: [0.45, 0] }

export const BASE = {
  kind: 'bench',
  // Voice & room: the test sound (it stays as it is through templates and suggestions; on the mic,
  // the voice and the room are yours). audio/signals.js SINGER, ROOMS
  voiceRange: 'tenor', // 'bass' | 'tenor' | 'alto' | 'soprano'
  vowel: 'phrase', // 'phrase' (its own vowels) | 'a' | 'e' | 'i' | 'o' | 'u'
  breath: 0.15, // 0–1
  vibrato: 35, // cents
  press: 0.6, // 0 soft and round … 1 pressed and bright
  room: 'quiet', // 'quiet' | 'hum' | 'fan' | 'street' | 'cafe'
  roomDb: -24, // the room under the sound, dB
  // Input
  gainDb: 0,
  tiltDb: 0,
  compress: 0,
  gateDb: -60,
  levelMode: 'fixed', // 'fixed': level g at the drive point for a full-scale signal; 'auto': the plate shakes at target
  level: 6,
  target: 4, // rms g over the plate
  // Motion: the silent bow (engine/bow.js) whenever no sound has the plate
  bow: 'walk', // 'hold': one resonance, then it eases off and the figure keeps | 'walk': on to the next, again and again
  bowEvery: 5, // s it rests on each resonance (0: never rests, when it glides or blends)
  bowMove: 'glide', // how it moves on: 'jump' at once | 'glide' its pitch slides there | 'blend' two bows crossfade
  bowGlide: 3, // s the glide or blend takes
  detail: 6, // the lines each figure draws across the plate (the bow plays resonances near it)
  bowPath: 'step', // 'step': neighbours in turn, up then down | 'leap': a fixed shuffle
  // Pitch
  pitch: 'bench',
  window: 150, // cents
  outside: 'keep',
  foldLo: 300,
  foldHi: 1200,
  notesLo: 110,
  notesHi: 880,
  glideMs: 0, // how long a moved note takes to reach its new pitch (an autotune's retune speed): 0 at once
  noteHoldS: 0, // Plate notes: each figure rests at least this long before the next note moves it
  pick: 'all', // snap and fold: what each plate rings, 'all' it hears | 'loudest' (its loudest partial only: one clean figure at a time)
  // Split
  split: 'none',
  plates: 1,
  xoverLo: 300, // the crossover's cuts (engine/crossover.js): two plates split half-way between these, three at
  xoverHi: 1800, // them, four at them and xoverMid
  xoverMid: 0, // four plates' middle cut (0: half-way, in pitch, between the other two)
  // Plate
  model: 'real',
  shape: 'square', // 'square' | 'circle'; the Wall also makes 'sheet' (engine/sheet.js)
  // a sheet (the Wall's): its posts' wiring 'together' | 'rows' | 'checker' | 'mixed', the block it
  // repeats in (squares a side, 1–4), how far each post wanders off its square's centre (0–1) and
  // the seed that places them
  bloch: 'together',
  block: 4,
  wander: 0,
  postSeed: 1,
  layout: 'wild', // how its posts sit (engine/sheet.js LAYOUTS); wander is how far off their centres
  material: 'steel',
  sizeCm: 24,
  thicknessMm: 0.8,
  q: 0, // 0: the material's own
  drive: 'centre',
  driver: 'shaker',
  // what's on the plate (engine/liquid.js MEDIA): grains, 'salt' or 'sand' (the Sand unit's
  // Grains), or a liquid layer (its mass rides on the plate: every resonance sits lower), the Wall's
  medium: 'salt',
  // Sand
  threshold: 1,
  hop: 0.09,
  drift: 0.1,
  repose: 32,
  powder: 0,
  beatThrow: 0,
  // Camera
  shutter: 'live', // 'live' | 'beat' | 'long'
  exposureS: 8, // a long exposure's length
  plateView: 'one', // several plates: 'one' (in one exposure, their salt on one picture) | 'side' (side by side)
  ev: 0, // exposure, stops
  speed: 1, // sand speed: a marked physics liberty
  clarity: 0, // the noise cap: salt that hasn't gathered fades from the picture (0 off, 1 only lines): a marked liberty
  moveLight: 1, // moving salt's brightness against still salt's (1 the same; lower dims the dance): a marked liberty
  // Look (patterns/look.js): 'salt', or one of David's looks from the Look Lab
  look: 'inks',
}

const T = (kind, o) => ({ ...BASE, kind, ...o })

/** One per kind, from the honest baseline toward the most interesting. */
export const TEMPLATES = [
  { key: 'bench', label: 'Bench', design: T('bench', {}) },
  { key: 'big', label: 'Big plate', design: T('big', { material: 'brass', sizeCm: 50, thicknessMm: 1.2 }) },
  { key: 'tuned', label: 'Tuned', design: T('tuned', { pitch: 'snap', window: 150, levelMode: 'auto' }) },
  { key: 'three', label: 'Three plates', design: T('three', { split: 'band', plates: 3, levelMode: 'auto' }) },
  { key: 'notes', label: 'Plate notes', design: T('notes', { pitch: 'notes', levelMode: 'auto' }) },
  { key: 'portrait', label: 'Portrait', design: T('portrait', { pitch: 'notes', drive: 'off', levelMode: 'auto', shutter: 'long', exposureS: 12 }) },
]

/**
 * The presets (the row at the top of the controls): five whole patterns on the base of David's own
 * favourite ("Snapped · 3 plates by band · Steel 24 cm", 2026-12-07): every plate square, driven by a
 * force at its centre, all of them in one live exposure, the amp riding each plate at 4 g, a sand
 * that gathers quicker and scatters less than his. No long exposures, no figures held until the
 * beat, nothing off-centre, no discs (his, 2026-12-07). Custom is David's own (the shell keeps it).
 *
 * All five hear the music through Snap or Fold, never Plate notes (David, the evening of 2026-12-07:
 * Plate notes was "moving really slowly"; snap and fold give "a lot more variability… synced"):
 * every partial of the sound, with its own loudness, so the figures change with the harmony and the
 * bass and pulse with the beats. The cost is noise: a plate that rings several notes at once rings a
 * mixture, and a mixture's nodal set is points, so its salt draws dots. Two cures, both marked:
 *   Its loudest   (pick) each plate rings only the loudest partial in its band: one clean shape at
 *                 a time, changing whenever the loudest note does (pitchRig.js keepLoudest)
 *   Moving salt   (moveLight) the hopping grains shine dimmer, so a beat reads as a soft shimmer and
 *                 the lines it settles into shine (David's idea: "when they move, they get a bit less
 *                 bright"); a liberty of the picture
 * and the sand runs 1.6× (a liberty of the physics) so a figure forms before the next one comes.
 *   Bands    his: bass, middle and treble each on a plate of its own, snapped, every note it hears at
 *            once. The busiest and the liveliest; its dancing salt dimmed the least
 *   Lace     fine lace on a 30 cm plate: four plates in a high band (1.6–3.4 kHz, every partial
 *            folded into it), each its loudest, snapped: a crisp, fine figure that keeps moving
 *   Weave    four plates folded into 400–1,600 Hz, each its loudest as it is (unsnapped: the plate
 *            picks the resonance nearest it): crisp woven curves, the one that changes the most
 *   Duet     two plates folded into 300–1,200 Hz, snapped (±60 cents, the rest dropped), each its
 *            loudest: two bold, clear figures
 *   Bold     a thick plate (30 cm, 1.2 mm) in sand, folded low (200–900 Hz), each its loudest: a
 *            few big strokes
 * Each preset's silent bow (Motion) keeps its own detail, so the idle look between songs stays.
 */
const BASE_LIVE = {
  kind: 'three', model: 'real', shape: 'square', drive: 'centre', driver: 'force', plateView: 'one', shutter: 'live', exposureS: 8,
  split: 'band', plates: 3, levelMode: 'auto', target: 4, compress: 0.6, gateDb: -60, gainDb: 0, tiltDb: 6,
  pitch: 'snap', window: 150, outside: 'drop', pick: 'all', glideMs: 0, noteHoldS: 0, foldLo: 300, foldHi: 1200, notesLo: 110, notesHi: 880,
  material: 'steel', sizeCm: 24, thicknessMm: 0.8, q: 0, xoverLo: 500, xoverHi: 1600,
  medium: 'salt', threshold: 1, hop: 0.065, drift: 0.15, repose: 32, powder: 0, beatThrow: 0, speed: 1.6, ev: 0, clarity: 0.4, moveLight: 0.35,
  bow: 'walk', bowMove: 'glide', bowGlide: 1.5, bowEvery: 1.5, detail: 6, bowPath: 'step',
}
export const PRESETS = [
  {
    key: 'bands',
    label: 'Bands',
    line: 'Yours: bass, middle and treble each on a plate of its own, snapped onto its resonances, every note it hears at once. The busiest and liveliest; the dancing salt dims, so the lines it settles into shine.',
    design: T('three', { ...BASE_LIVE, moveLight: 0.45 }),
  },
  {
    key: 'lace',
    label: 'Lace',
    line: 'Fine lace on a 30 cm plate: four plates in a high band, each ringing only its loudest note, snapped onto a resonance. Every figure is one clean shape, and it moves with the music.',
    design: T('three', { ...BASE_LIVE, plates: 4, sizeCm: 30, pitch: 'foldSnap', window: 300, outside: 'keep', pick: 'loudest', foldLo: 1600, foldHi: 3400, xoverLo: 1900, xoverHi: 2870, detail: 12.5 }),
  },
  {
    key: 'weave',
    label: 'Weave',
    line: 'Four plates folded into 400–1,600 Hz, each ringing its loudest note as it is, so the plate picks the resonance nearest it: crisp woven curves, the one that changes most.',
    design: T('three', { ...BASE_LIVE, plates: 4, sizeCm: 27, pitch: 'fold', pick: 'loudest', foldLo: 400, foldHi: 1600, xoverLo: 560, xoverHi: 1140, detail: 8 }),
  },
  {
    key: 'duet',
    label: 'Duet',
    line: 'Two plates, folded and snapped, each ringing its loudest note: two bold, clear figures that trade places with the tune.',
    design: T('three', { ...BASE_LIVE, plates: 2, pitch: 'foldSnap', window: 60, pick: 'loudest', foldLo: 300, foldHi: 1200, xoverLo: 400, xoverHi: 900, detail: 7 }),
  },
  {
    key: 'bold',
    label: 'Bold',
    line: 'A thick steel plate in sand, folded low, each plate ringing its loudest note: a few big strokes that swap with the bass and the tune.',
    design: T('three', { ...BASE_LIVE, sizeCm: 30, thicknessMm: 1.2, medium: 'sand', pitch: 'fold', pick: 'loudest', foldLo: 200, foldHi: 900, xoverLo: 330, xoverHi: 545, detail: 4.5 }),
  },
]

/**
 * Curated combinations for the suggestions: real rigs that make readable figures. Each touches a
 * few units; the lab applies them to the unlocked ones only.
 */
export const LOOKS = [
  { name: 'Snap, wide', pitch: 'snap', window: 300, outside: 'keep', levelMode: 'auto', target: 4 },
  { name: 'Snap, strict', pitch: 'snap', window: 60, outside: 'drop', levelMode: 'auto', target: 5 },
  { name: 'Fold to the clear band', pitch: 'fold', foldLo: 300, foldHi: 1200, levelMode: 'auto', target: 4 },
  { name: 'Fold, then snap', pitch: 'foldSnap', foldLo: 400, foldHi: 1600, window: 200, outside: 'keep', levelMode: 'auto', target: 4 },
  { name: 'Brass, 50 cm', material: 'brass', sizeCm: 50, thicknessMm: 1.2, shape: 'square', q: 0 },
  { name: 'Glass, soft', material: 'glass', sizeCm: 30, thicknessMm: 2, shape: 'square', q: 0 },
  { name: 'Thin aluminium', material: 'aluminium', sizeCm: 30, thicknessMm: 1, shape: 'square', q: 0 },
  { name: 'Low Q steel', material: 'steel', q: 120, threshold: 1, hop: 0.09 },
  { name: 'Off-centre', drive: 'off', driver: 'shaker' },
  { name: 'On the diagonal', drive: 'diagonal', driver: 'shaker' },
  { name: 'Disc, off-centre', shape: 'circle', drive: 'off', sizeCm: 30 },
  { name: 'Disc, rings', shape: 'circle', drive: 'centre', sizeCm: 30 },
  { name: 'Wave driver', driver: 'driver' },
  { name: 'Two plates by note', split: 'note', plates: 2, levelMode: 'auto', target: 4 },
  { name: 'Three bands', split: 'band', plates: 3, xoverLo: 300, xoverHi: 1800, levelMode: 'auto', target: 4 },
  { name: 'Long exposure', shutter: 'long', exposureS: 8, ev: 0 },
  { name: 'A still per beat', shutter: 'beat', ev: 0 },
  { name: 'Fine sand', threshold: 0.8, hop: 0.06, drift: 0.14, repose: 30, powder: 0 },
  { name: 'Salt and powder', powder: 0.25, threshold: 1, hop: 0.09, drift: 0.1 },
  { name: 'Compressed, bright', compress: 0.6, tiltDb: 6, gainDb: 0 },
  { name: 'Hot plate', levelMode: 'auto', target: 9 },
  { name: 'The textbook', model: 'textbook', shape: 'square' },
  { name: 'A slow walk', bow: 'walk', bowEvery: 9, bowPath: 'step', bowMove: 'glide', bowGlide: 4 },
  { name: 'Restless', bow: 'walk', bowEvery: 2.5, bowPath: 'leap', bowMove: 'jump' },
  { name: 'Lace', bow: 'walk', detail: 11, bowEvery: 5 },
  { name: 'Bold figures', detail: 3.5, bowEvery: 6 },
  { name: 'Off-centre lace', drive: 'off', detail: 10, bow: 'walk', bowEvery: 4 },
  { name: 'Diagonal walk', drive: 'diagonal', detail: 8, bow: 'walk', bowPath: 'leap' },
  { name: 'One figure, held', bow: 'hold' },
  { name: 'Never still', bow: 'walk', bowMove: 'glide', bowEvery: 0, bowGlide: 6, bowPath: 'step' },
  { name: 'Slow dissolve', bow: 'walk', bowMove: 'blend', bowEvery: 3, bowGlide: 10, bowPath: 'step' },
  { name: 'Sweeping leaps', bow: 'walk', bowMove: 'glide', bowEvery: 2, bowGlide: 8, bowPath: 'leap' },
  { name: 'Quick blends', bow: 'walk', bowMove: 'blend', bowEvery: 1.5, bowGlide: 1.5, bowPath: 'leap' },
]

/** Fill in a pattern from a saved file or the inbox: defaults for anything missing. */
export function normalize(d) {
  const out = { ...BASE, ...(d || {}) }
  if (!MATERIALS[out.material]) out.material = 'steel'
  if (!DRIVE_POINTS[out.drive]) out.drive = 'centre'
  if (out.model === 'textbook') out.shape = 'square'
  out.plates = Math.max(1, Math.min(4, Math.round(out.plates)))
  if (out.bow !== 'hold' && out.bow !== 'walk') out.bow = 'walk'
  if (out.bowPath !== 'step' && out.bowPath !== 'leap') out.bowPath = 'step'
  if (!['jump', 'glide', 'blend'].includes(out.bowMove)) out.bowMove = 'glide'
  const every = Number(out.bowEvery)
  out.bowEvery = Math.max(out.bowMove === 'jump' ? 1 : 0, Math.min(30, Number.isFinite(every) ? every : 5))
  out.bowGlide = Math.max(0.3, Math.min(30, Number(out.bowGlide) || 3))
  out.detail = Math.max(2, Math.min(20, Number(out.detail) || 6))
  out.glideMs = Math.max(0, Math.min(4000, Number(out.glideMs) || 0))
  out.noteHoldS = Math.max(0, Math.min(6, Number(out.noteHoldS) || 0))
  if (out.pick !== 'all' && out.pick !== 'loudest') out.pick = 'all'
  if (!RANGES[out.voiceRange]) out.voiceRange = 'tenor'
  if (!['phrase', 'a', 'e', 'i', 'o', 'u'].includes(out.vowel)) out.vowel = 'phrase'
  if (!ROOMS[out.room]) out.room = 'quiet'
  const clampTo = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : d))
  out.breath = clampTo(out.breath, 0, 1, 0.15)
  out.vibrato = clampTo(out.vibrato, 0, 150, 35)
  out.press = clampTo(out.press, 0, 1, 0.6)
  out.roomDb = clampTo(out.roomDb, -48, -3, -24)
  out.clarity = clampTo(out.clarity, 0, 1, 0)
  out.moveLight = clampTo(out.moveLight, 0.1, 1, 1)
  out.xoverMid = Number(out.xoverMid) > 0 ? clampTo(out.xoverMid, 80, 5000, 0) : 0
  if (!LAYOUTS[out.layout]) out.layout = 'wild'
  if (!MEDIA[out.medium]) out.medium = 'salt'
  if (!LOOK_KEYS.includes(out.look)) out.look = BASE.look
  if (out.split === 'none') out.plates = 1
  else if (out.plates < 2) out.plates = 2
  return out
}

/** The plates this pattern drives: plate.js specs (split plates are copies of the one plate). */
export function plateSpecs(d) {
  const n = d.split === 'none' ? 1 : d.plates
  const sheet = d.shape === 'sheet'
  const at = sheet ? [0, 0] : d.shape === 'circle' ? CIRCLE_POINTS[d.drive] : DRIVE_POINTS[d.drive]?.at
  // a sheet: the plate is its block of C×C squares (it repeats block by block), a post under every
  // square, all on one shaker through a lever frame (plate.js makePlate). An even block holds the
  // rows' and the checker's signs itself; an odd one repeats with them flipped (the Bloch phase)
  const C = sheet ? blockOf(d) : 1
  const rule = d.bloch || 'together'
  const spec = {
    model: sheet ? 'real' : d.model,
    shape: sheet ? 'sheet' : d.model === 'textbook' ? 'square' : d.shape,
    ...(sheet
      ? {
          bloch: rule === 'mixed' || C % 2 === 0 ? 'together' : rule,
          block: C,
          posts: blockPosts(C, rule, d.wander ?? 0, d.postSeed ?? 1, d.layout ?? 'wild').map(({ at: p, sign }) => ({ at: p, sign })),
        }
      : {}),
    material: d.material,
    size: (C * d.sizeCm) / 100,
    thickness: d.thicknessMm / 1000,
    Q: d.q > 0 ? d.q : null,
    drive: { at: at ?? [0, 0], kind: d.driver },
    fmax: 6000,
  }
  const load = layerLoad(liquidOf(d.medium))
  if (load > 0) spec.load = load
  return Array.from({ length: n }, () => spec)
}

/** A sheet's block: squares a side, 1–4. */
export function blockOf(d) {
  return Math.max(1, Math.min(4, Math.round(d.block ?? 1)))
}

/**
 * The band of lines across the plate the bow plays in: [lo, hi]. Detail 6 is each medium's own
 * band (salt 4.5–7.5; water's ripples read best on coarser figures, so it scales from its own).
 */
export function bowBand(d, mediumLines = [4.5, 7.5]) {
  const k = (d.detail ?? 6) / 6
  return [mediumLines[0] * k, mediumLines[1] * k]
}

/**
 * Plate notes' ladder: the resonances the silent bow plays at this pattern's detail (Motion), so a
 * sung note draws the bow's figures. Hz, low to high.
 */
export function ladderFor(d, plate, res) {
  return bowNotes(plate, res, bowBand(d, mediumOf(d.medium).bow.lines)).map((r) => r.f)
}

/** The rig chain's settings (rigChain.js). */
export function rigConfig(d) {
  return {
    gateDb: d.gateDb,
    pitch: { mode: d.pitch, window: d.window, outside: d.outside, fold: { lo: d.foldLo, hi: d.foldHi }, range: { lo: d.notesLo, hi: d.notesHi }, glide: (d.glideMs ?? 0) / 1000, hold: d.pitch === 'notes' ? d.noteHoldS || 0 : 0, loudest: d.pick === 'loudest' },
    split: { mode: d.split, freqs: crossovers(d) },
  }
}

/** The crossover frequencies for a band split, low to high: one between each pair of plates. */
export { crossovers }

/** Each plate's amp: { level (g at full scale), auto (target rms g, or 0) }. */
export function levelsOf(d) {
  const n = d.split === 'none' ? 1 : d.plates
  return Array.from({ length: n }, () => ({ level: d.level, auto: d.levelMode === 'auto' ? d.target : 0 }))
}

/** The test sound's singer and room (audio/signals.js makeSignal). */
export function sourceOf(d) {
  return {
    singer: { range: d.voiceRange, vowel: d.vowel, breath: d.breath, vibrato: d.vibrato, press: d.press },
    room: { kind: d.room, db: d.roomDb },
  }
}
export const sourceKeyOf = (d) => JSON.stringify(sourceOf(d))

/** The native input nodes (AudioIn.setInput). */
export function inputConfig(d) {
  return { gainDb: d.gainDb, tiltDb: d.tiltDb, compress: d.compress, gateDb: d.gateDb }
}

/** The sand's parameters (render/Grains.js params). */
export function sandParams(d) {
  return { threshold: d.threshold, hop: d.hop, drift: d.drift, repose: d.repose, speed: d.speed }
}

const PITCH_NAMES = { bench: 'Straight', snap: 'Snapped', fold: 'Folded', foldSnap: 'Folded, snapped', notes: 'Plate notes' }

/** The pattern's name: what the rig does, then the plate. */
export function nameOf(d) {
  const pitch = (PITCH_NAMES[d.pitch] ?? d.pitch) + (d.pick === 'loudest' && (d.pitch === 'snap' || d.pitch === 'fold' || d.pitch === 'foldSnap') ? ', loudest' : '')
  // Plate notes gives each plate its own note, so how it would split doesn't matter
  const split = d.split === 'none' ? '' : d.pitch === 'notes' ? ` · ${d.plates} plates` : ` · ${d.plates} plates by ${d.split}`
  const plate = `${MATERIALS[d.material]?.label ?? d.material} ${d.sizeCm} cm${d.shape === 'circle' ? ' disc' : ''}`
  const model = d.model === 'textbook' ? ' · textbook' : ''
  const cam = d.shutter === 'long' ? ' · long exposure' : d.shutter === 'beat' ? ' · per beat' : ''
  const grains = d.medium === 'sand' ? ' · sand' : ''
  return `${pitch}${split} · ${plate}${model}${grains}${cam}`
}

const nice1 = (v) => (Math.round(v * 10) / 10).toString()

/**
 * "The plate hears: …", the honesty line: every liberty the rig takes, from the pattern and the
 * rig's live numbers (stats from the worklet's snapshot, plates' auto gains in dB).
 */
export function honesty(d, stats = {}, { resonances = 0, gains = [], room = 'quiet' } = {}) {
  const parts = []
  if (d.pitch === 'bench' && d.split === 'none') parts.push('your sound, as it is')
  if (room !== 'quiet' && ROOMS[room]) parts.push(`${ROOM_WORDS[room]} ${Math.abs(d.roomDb)} dB under it`)
  if (d.pitch === 'snap' || d.pitch === 'foldSnap') {
    const moved = stats.moved ?? 0
    parts.push(`notes moved ${Math.round(moved)} cents on average${stats.maxMoved ? `, up to ${Math.round(stats.maxMoved)}` : ''}`)
  }
  if (d.pitch === 'fold' || d.pitch === 'foldSnap') parts.push(`octaves folded into ${d.foldLo}–${d.foldHi} Hz`)
  if (d.pick === 'loudest' && (d.pitch === 'snap' || d.pitch === 'fold' || d.pitch === 'foldSnap')) parts.push(d.split === 'none' ? 'only its loudest note rung' : 'each plate ringing only its loudest note')
  if (d.pitch === 'notes') {
    const n = d.split === 'none' ? 1 : d.plates
    const each = n > 1 ? `, each plate ringing a neighbouring one` : ''
    const so = stats.notes ? (d.noteHoldS > 0 && stats.moves != null ? ` (${stats.notes} notes so far, ${stats.moves} figures)` : ` (${stats.notes} notes so far)`) : ''
    parts.push(`your melody, replayed on ${resonances ? `${resonances} of the plate’s` : 'the plate’s'} resonances${each}${so}`)
    if (d.noteHoldS > 0) parts.push(`each figure held ${nice1(d.noteHoldS)} s after it forms, so quicker notes wait or are skipped`)
  }
  const over = d.glideMs < 1000 ? `${Math.round(d.glideMs)} ms` : `${(d.glideMs / 1000).toFixed(1).replace(/\.0$/, '')} s`
  if (d.pitch === 'notes' && d.glideMs > 0) parts.push(`each note crossfading into the next over ${over}`)
  else if (d.pitch !== 'bench' && d.glideMs > 0) parts.push(`each moved note gliding to its pitch over ${over}`)
  if (d.split !== 'none' && d.pitch === 'notes') parts.push(`${d.plates} plates, ${d.plateView === 'side' ? 'side by side' : 'in one exposure'}`)
  else if (d.split !== 'none') parts.push(`split by ${d.split} onto ${d.plates} plates, ${d.plateView === 'side' ? 'side by side' : 'in one exposure'}`)
  if (d.compress > 0.05) parts.push('compressed')
  if (Math.abs(d.tiltDb) > 0.5) parts.push(d.tiltDb > 0 ? `brightened ${d.tiltDb.toFixed(0)} dB` : `darkened ${(-d.tiltDb).toFixed(0)} dB`)
  if (d.levelMode === 'auto') {
    const g = gains.length ? gains.reduce((a, b) => a + b, 0) / gains.length : null
    parts.push(`the amp holds the plate at ${d.target} g${g !== null ? ` (${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(0)} dB)` : ''}`)
  }
  if (d.model === 'textbook') parts.push('the textbook cos·cos model, not the plate')
  if (d.speed !== 1) parts.push(`sand ${d.speed}× real speed`)
  if (d.beatThrow > 0) parts.push('beats throw the sand')
  if (d.shutter === 'long') parts.push(`a ${d.exposureS} s exposure`)
  if (d.shutter === 'beat') parts.push('a still per beat')
  return parts.join(' · ')
}

const ROOM_WORDS = { hum: 'a room’s hum', fan: 'a fan', street: 'the street', cafe: 'a café' }

/** Which liberties bend the physics (shown in a stronger ink in the honesty line). */
export function physicsLiberties(d) {
  const out = []
  if (d.model === 'textbook') out.push('textbook model')
  if (d.speed !== 1) out.push('sand speed')
  return out
}

/**
 * What only the picture bends (the camera's side of the honesty line): the noise cap hides salt that
 * hasn't gathered into a line, Moving salt dims it while it hops, and a look draws it in dots of
 * colour. The grains themselves move as they would.
 */
export function pictureLiberties(d) {
  const out = []
  const look = lookDesign(d.look)
  if (look) {
    // a look draws every grain (or one in so many) as a dot coloured by where it lies; the noise
    // cap and Moving salt are the salt picture's, so the look's own dimmer stands instead
    out.push(`drawn in ${rigLook(d.look).label}`)
    if (look.moving < 1) out.push(`moving salt dimmed to ${Math.round(look.moving * 100)}%`)
    return out
  }
  if (d.clarity > 0) out.push(`salt not yet in a line hidden (noise cap ${Math.round(d.clarity * 100)})`)
  if ((d.moveLight ?? 1) < 1) out.push(`moving salt dimmed to ${Math.round(d.moveLight * 100)}%`)
  return out
}
