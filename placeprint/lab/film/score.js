// The film's score: what sounds when, on the film's own times (script.js, through cues.js), so a retimed film
// takes its sound with it. Three tracks, each its own music over the same sounds (sfx: the paper, the wind,
// the stamp, the levels' slips and the close), all at the film's 120 BPM (a beat is half a second, a
// sixteenth an eighth). Loom is the film's own (the rig's first, and the export's MP4s); the others are
// there to compare:
//   Chords   (here) piano and strings in A major, held chords that turn at the film's stages, a note on
//            every cut
//   Weather  (weather.js) woodwinds and brass in C minor, in three, a figure that moves under the cuts
//            and a muted trumpet over it, landing in C major
//   Loom     (loom.js) the harp, the strings and a solo violin in D flat, in free time: one five-note tune,
//            the harmony turning where the picture does, the stamp, the swish, the book and the wind's
//            harp tuned into its chords
//
// Chords: two builds that rhyme. The places climb the scale a beat at a time under the cuts (A B C# D E),
// a note on every cut (the figure B E C# E) and the print turned over on every cut, with a cymbal rolled
// up into the cut to the bare ground, which lands deceptively: on F#m11 (V to vi), the drum and a gong
// under it. The wind comes in on Dmaj9 and sounds its wires; the strands shine on its Lydian #11 and are
// laid on Amaj9, a glint each time their front goes a tenth further, the places' figure again; the colour
// climbs C#m7, Dmaj9, E9sus4, and the print lands home on A (V to I, the sus resolving), stamped. Both
// builds end with the top voice going up a step to C#6. The levels open on a breath of air, the pointer's
// run up them is an Amaj9 arpeggio, the close falls to Dmaj9, and the poster settles on Amaj9 (IV to I),
// ringing on into the loop's start.
//
// Each event is sound.js's: at (s: where its hit lands), and a note (inst, note, vel) or a recording
// (key, lufs), with how it's shaped.
import { CLOSE, HOME, K, LOOKS, LOOP, MONTAGE, OPEN, POSTER, STORY } from './script.js'
import { BLOOM, III, IV, LANDS, S16, STRANDS, T, V, WIND, closeMoments, glintTimes, grid } from './cues.js'
import { weather } from './weather.js'
import LOOM from './loom.js'
import { DRAFTS } from './drafts/index.js'

// every track: its music (onto the shared sounds), its buses (its stems, the rig's lanes, in order), and
// the shared sounds tuned to it: the Aeolian harp (cents: Chords' into Dmaj9, its D as it sounds;
// Weather's E flat major 9, C minor's; Loom's on A flat) and, by kind, any other (tune: { stamp: cents, ... })
export const ALL = [
  LOOM, // (the film's own, first: its buses, tuning and music in loom.js)
  { key: 'chords', name: 'Chords', buses: [['piano', 'Piano'], ['strings', 'Strings'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']], harp: 432, music: (E) => chords(E) },
  { key: 'weather', name: 'Weather', buses: [['winds', 'Woodwinds'], ['brass', 'Brass'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']], harp: 532, music: weather },
  // (tracks still being written, film/drafts/: rendered by scripts/film-draft.mjs, not on the rig)
  ...DRAFTS.map((d) => ({ ...d, draft: true })),
]
/** the tracks the rig and the export have */
export const TRACKS = ALL.filter((t) => !t.draft)

/** a track's score: every event, in no order */
export function score(track = 'chords') {
  const tr = ALL.find((t) => t.key === track)
  if (!tr) throw new Error(`no track called ${track}`)
  const E = sfx(tr)
  tr.music(E)
  return E
}

// --- the sounds every track has ---
/** the paper, the wind, the stamp, the levels' slips and slides, the close (tuned to the track tr) */
export function sfx(tr = ALL[0]) {
  const E = []
  const kind = (key) => key.replace(/-\d+$/, '')
  const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs, ...o, cents: (o.cents || 0) + ((tr.tune && tr.tune[kind(key)]) || 0) })
  // the print turned over on every cut: a sketchbook's pages for the slow cuts, sheets for the eighths,
  // index cards flicked for the sixteenths, left and right
  MONTAGE.forEach((m, i) => {
    const k = i / (MONTAGE.length - 1)
    const kind = m.dur >= 0.5 ? 'turn' : m.dur >= 0.25 ? 'sheet' : 'card'
    const take = `${kind}-${(i % (kind === 'card' ? 8 : 4)) + 1}`
    sound(take, m.at, kind === 'turn' ? -27 : kind === 'sheet' ? -28 : -29 + 2 * k, { pan: kind === 'card' ? (i % 2 ? 0.15 : -0.15) : 0, send: 0.1, bus: 'foley' })
  })
  // the ground: the plaster rising
  sound('grains', HOME, -33, { offset: 0.35, dur: 0.8, release: 0.4, pan: 0.1, bus: 'air' })
  // the wind: a gust across (it blows left to right), a breeze under it, and its wires sounding, an
  // Aeolian harp (tuned into the track's chord)
  sound('gust', T(1.8), -26, { dur: T(3.8) - T(1.8), release: 1.2, pan: [-0.5, 0.3], send: 0.1, bus: 'air' })
  sound('breeze', T(1.1), -33, { attack: 0.6, dur: T(K(5.3)) - T(1.1), release: 0.8, bus: 'air' })
  const comb = T(STORY.cloud.comb[0])
  sound('harp', comb, -31, { attack: 1.1, dur: BLOOM - comb, release: 0.65, cents: tr.harp ?? 432, send: 0.15, bus: 'air' })
  // laid: a swish as the strands come; the print pressed: a rubber stamp
  sound('swish', BLOOM, -31, { send: 0.1, bus: 'foley' })
  sound('stamp', LANDS, -25, { send: 0.15, bus: 'foley' })
  // the levels: open on a breath of air, the layers slipping apart; a sheet slid as each comes out under
  // the pointer; the close (its quickest moment, and where it lands)
  sound('woosh', OPEN + 0.2, -25, { send: 0.1, bus: 'foley' })
  ;[0.12, 0.22, 0.32].forEach((d, i) => sound('slip', OPEN + d, -33 - i, { pan: -0.2 + 0.2 * i, send: 0.1, bus: 'foley' }))
  for (let k = 0; k < 6; k++) sound('slide', LOOKS.from + LOOKS.each * k + 0.15, -37, { offset: 0.94, pan: 0.18, send: 0.1, bus: 'foley' })
  const c = closeMoments()
  sound('low-woosh', c.fast, -28, { send: 0.1, bus: 'foley' })
  sound('close', c.lands, -26, { send: 0.15, bus: 'foley' })
  return E
}

// --- Chords ---

// the piano's pedal, changed with the harmony: a note rings on until the next change
const PEDAL = [1, 2, 3, 4, HOME, WIND, BLOOM, III, IV, V, LANDS, CLOSE, POSTER, LOOP + 0.95]
const held = (t) => (PEDAL.find((p) => p > t + 1e-6) ?? t + 4) - t

// the strings' chords: each section's notes (bass: a solo double bass; the rest, sections) and the layer
// they're bowed in (1 soft, 2 loud). A note held into the next chord sounds on, one bow; one that leaves
// is let go as the next comes; one that comes is bowed in to speak on the chord
const CHORDS = [
  [2, { bass: ['C#2'], viola: ['B3', 'E4'] }, 1],
  [3, { bass: ['D2'], viola: ['B3', 'E4'] }, 1],
  [4, { bass: ['E2'], viola: ['B3', 'E4'] }, 1],
  [HOME, { bass: ['F#1'], cello: ['F#2', 'B2'], viola: ['E3', 'A3'], violin: ['C#4'] }, 2], // F#m11, in fourths
  [WIND, { bass: ['D2'], cello: ['A2', 'E3'], viola: ['F#3', 'A3'], violin: ['C#4'] }, 1], // Dmaj9
  [STRANDS, { bass: ['D2'], cello: ['A2', 'E3'], viola: ['F#3', 'A3'], violin: ['C#4', 'G#4'] }, 1], // and its #11
  [BLOOM, { bass: ['A1'], cello: ['A2', 'E3'], viola: ['B3'], violin: ['C#4', 'G#4', 'E5'] }, 2], // Amaj9
  [III, { bass: ['C#2'], cello: ['G#2', 'E3'], viola: ['B3'], violin: ['C#4', 'G#4', 'E5'] }, 1], // C#m7
  [IV, { bass: ['D2'], cello: ['A2', 'E3'], viola: ['A3'], violin: ['C#4', 'F#4', 'E5'] }, 1], // Dmaj9
  [V, { bass: ['E2'], cello: ['B2', 'E3'], viola: ['A3', 'D4'], violin: ['F#4', 'E5'] }, 2], // E9sus4
  [LANDS, { bass: ['A1'], cello: ['A2', 'E3'], viola: ['A3', 'C#4'], violin: ['E4', 'E5'] }, 2], // A, the 4 to the 3
  [CLOSE, { bass: ['D2'], cello: ['A2', 'E3'], viola: ['F#3', 'C#4'], violin: ['F#4', 'E5'] }, 1], // Dmaj9
  [POSTER, { bass: ['A1'], cello: ['A2', 'E3'], viola: ['G#3', 'C#4'], violin: ['B4', 'E5'] }, 1], // Amaj9
]
const STRINGS_END = LOOP - 0.2 // (let go over 0.6 s, into the loop's start)
const BOW = -28 // a string note's level (LUFS), on which SWELL rides
// how loud the strings are through the film (dB, at these times)
const SWELL = [
  [1.6, -8], [2, -5], [4.45, -1], // the violas under the sixteenths, growing into the ground's cut
  [HOME, 0], [HOME + 0.8, -4], [STRANDS, -3], [T(STORY.shine.up[1]), -1], // the drop, settling; the shine
  [BLOOM, 1], [T(K(6.1)), -1.5], [III, -1.5], [V, 0], [LANDS - 0.05, 2], [LANDS + 0.6, 0], // laid, the climb, the land
  [CLOSE - 0.1, -1.5], [CLOSE, -2], [POSTER, -3], [STRINGS_END, -3.5],
]

// the places' figure, a note on each cut: the eighths and sixteenths walk B E C# E over the bass, and
// climb the E chord into the cut to the ground
const FIGURE = ['E5', 'B4', 'C#5', 'E5', 'B4', 'C#5', 'B4', 'E5', 'C#5', 'E5', 'B4', 'E5', 'C#5', 'E5', 'A4', 'E5', 'C#5', 'E5', 'A4', 'E5', 'C#5', 'E5', 'B4', 'E5', 'G#5', 'B5']
// and the glints as the strands are laid, the same figure over the chord they fall in
const GLINTS = new Map([
  [BLOOM, ['E5', 'B4', 'C#5', 'E5']],
  [III, ['E5', 'B4', 'C#5', 'E5']],
  [IV, ['A4', 'E5', 'C#5', 'E5', 'F#5']],
])
// the run up into the land, from V: as many of its last notes as there are sixteenths to the land
const RUN = ['B4', 'D5', 'E5', 'F#5', 'A5', 'B5']

/** Chords' music, onto E */
function chords(E) {
  const piano = (t, notes, vel, o = {}) =>
    [].concat(notes).forEach((n, i) => {
      const at = t + (o.roll || 0) * i
      E.push({ inst: 'piano', note: n, at, vel, dur: held(at) })
    })
  const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs, ...o })

  // --- the places ---
  if (FIGURE.length !== MONTAGE.length) throw new Error(`the places' figure has ${FIGURE.length} notes for ${MONTAGE.length} cuts`)
  ;[['A1', 'A2', 0.4], ['B1', 'B2', 0.44], ['C#2', 'C#3', 0.5], ['D2', 'D3', 0.55], ['E2', 'E3', 0.62]].forEach(([a, b, v], i) => piano(i, [a, b], v))
  MONTAGE.forEach((m, i) => {
    const k = i / (MONTAGE.length - 1)
    const beat = Math.abs(m.at * 2 - Math.round(m.at * 2)) < 1e-6
    piano(m.at, FIGURE[i], 0.4 + 0.28 * k + (beat ? 0.03 : 0))
  })
  sound('drum-3', 2, -31, { send: 0.25, bus: 'perc' })
  sound('drum-3', 3, -30, { send: 0.25, bus: 'perc' })
  sound('drum-5', 4, -27, { send: 0.25, bus: 'perc' })
  // (the roll stops just short of its crash: the ground's cut is the crash)
  sound('swell', HOME, -24, { dur: -0.02, release: 0.04, send: 0.2, bus: 'perc' })

  // --- the ground ---
  piano(HOME, ['F#1', 'F#2'], 0.8)
  piano(HOME, 'C#6', 0.58)
  sound('drum-7', HOME, -24, { send: 0.25, bus: 'perc' })
  sound('gong', HOME, -29, { lp: 1400, dur: 1.5, release: 3, send: 0.3, bus: 'perc' })

  // --- the wind ---
  piano(WIND, ['D2', 'A2'], 0.38)

  // --- the strands shine as the eye comes close: the cymbal bowed, three glints of the glockenspiel ---
  sound('bowed', T(STORY.shine.up[1]), -33, { dur: 0.6, release: 1.4, send: 0.3, bus: 'perc' })
  const shine = grid(T(STORY.shine.up[0]))
  ;['E6', 'G#6', 'C#7'].forEach((n, i) => E.push({ inst: 'glock', note: n, at: shine + 0.25 * i, vel: 0.45 + 0.05 * i }))

  // --- laid, and the colour: the chord rolled, then a glint each time their front goes a tenth further
  // (on the sixteenths, as it slows across the close view and gathers pace away); the left hand climbing
  // again, and a run up into the land ---
  piano(BLOOM, ['A1', 'A2', 'E3', 'B3', 'C#4', 'G#4', 'C#5'], 0.55, { roll: 0.018 })
  const glints = glintTimes(V)
  const chordsAt = [...GLINTS.keys()]
  glints.forEach((t, i) => {
    const c = chordsAt.filter((x) => x <= t + 1e-6).pop()
    const nth = glints.filter((g) => g < t && g >= c).length
    const cell = GLINTS.get(c)
    piano(t, cell[nth % cell.length], 0.32 + (0.14 * i) / Math.max(1, glints.length - 1))
  })
  piano(III, ['C#2', 'C#3'], 0.42)
  piano(IV, ['D2', 'D3'], 0.46)
  piano(V, ['E2', 'E3'], 0.55)
  const run = RUN.slice(-Math.max(1, Math.min(RUN.length, Math.round((LANDS - V) / S16))))
  run.forEach((n, i) => piano(V + S16 * i, n, 0.48 + 0.035 * (i + RUN.length - run.length)))
  E.push({ inst: 'glock', note: 'C#7', at: grid(T((STORY.mark[0] + STORY.mark[1]) / 2)), vel: 0.55 }) // its star
  sound('swell-short', LANDS, -27, { send: 0.2, bus: 'perc' })

  // --- the land: home, pressed into the print ---
  piano(LANDS, ['A1', 'A2'], 0.82)
  piano(LANDS, ['E4', 'A4', 'B4', 'C#5'], 0.55)
  piano(LANDS, 'C#6', 0.66)
  sound('drum-5', LANDS, -27, { send: 0.25, bus: 'perc' })

  // --- the levels: the pointer's run up them, an Amaj9 arpeggio; the close on Dmaj9 ---
  ;['A4', 'C#5', 'E5', 'G#5', 'B5', 'C#6'].forEach((n, k) => piano(LOOKS.from + LOOKS.each * k, n, 0.36 + 0.025 * k))
  piano(CLOSE, ['D3', 'A3', 'C#4', 'E4'], 0.36)

  // --- the poster ---
  piano(POSTER, ['A1', 'A2', 'E3', 'G#3', 'C#4', 'B4', 'C#6'], 0.48, { roll: 0.02 })

  // --- the strings, voice-led through their chords ---
  for (const inst of ['bass', 'cello', 'viola', 'violin']) {
    const open = new Map() // note → when it came, its layer
    const leave = (note, h, t, release) =>
      E.push({ inst, note, at: h.at, layer: h.layer, lufs: BOW + (inst === 'bass' ? 2 : 0), env: SWELL.map(([s, d]) => [s - h.at, d]), dur: t - h.at, release })
    for (const [t, parts, layer] of CHORDS) {
      const notes = parts[inst] || []
      for (const [n, h] of open)
        if (!notes.includes(n)) {
          leave(n, h, t, 0.4)
          open.delete(n)
        }
      for (const n of notes) if (!open.has(n)) open.set(n, { at: t, layer })
    }
    for (const [n, h] of open) leave(n, h, STRINGS_END, 0.6)
  }
  return E
}
