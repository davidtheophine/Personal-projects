// Landfall: a hymn for strings, two horns and an oboe, in A flat major, on the film's own turns (no bar
// lines of its own: the harmony moves where the picture does, over the film's 120 BPM). Every note a
// recording (VSCO 2 CE): no synthesis, nothing licensed. Few notes: the paper, the wind and the slides are
// its rhythm, and it plays none of the cuts.
//
// The idea: the music tries to come home three times. The places are a string chorale under the paper,
// its bass climbing C, D flat, E flat (I6, IV, V) while the oboe sings the tune's head over it, E flat,
// F, A flat, then sighs to G; it rises back to A flat as the cut to the bare ground turns away, onto F minor
// (V to vi), and the ground stands pale and open. The wind is B flat minor 9 (ii), and its wires, the
// Aeolian harp, are tuned onto its fifth, F; the strands are the dominant (E flat 13, its fourth held over
// from the wind) and the violins' A flat, taken from the oboe at the ground, gives way to G as the shine
// is full. The oboe comes back with the glints.
// Laid in colour, the music turns away a second time, warmly: onto F flat (E) 6/9, the flat sixth, every
// voice sinking a step while the bass lifts one, the horns coming in, and the oboe dips to D flat with the
// swish, which is tuned onto that note. Then the climb, the bass going up D flat, D, E flat (IV, V of V,
// V) while the oboe sings the head again, E flat, F, A flat, a step louder each time; a breath; and the print lands on A flat at
// last (V to I), the stamp tuned to its root, the oboe on its one high note, C. The levels open the chord
// out into octaves and fifths and the oboe comes down C, B flat on the slides; the violins go down A flat,
// G, G flat, F, E flat through the close (G flat 6/9, flat VII: the book's notes, F sharp and C sharp,
// are its root and fifth) and the poster (D flat 6/9: IV, a stack of fifths, open), and land on the loop's
// first chord, A flat over C, where the places begin again.
//
// Each event is sound.js's: at (s: where its hit lands), and a note (inst, note, vel or lufs) with how
// it's shaped.
import { LOOKS, LOOP, OPEN, CLOSE, HOME, POSTER, STORY } from '../script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments } from '../cues.js'

// --- the times it moves on ---
const [SHINE, SHINE_FULL] = STORY.shine.up.map(T) // the glints run along the wires; and they're full
const BREATH = LANDS - 0.2 // everything let go, just before the land
const SLIDE = (k) => LOOKS.from + LOOKS.each * k + 0.15 // the k-th level slid out under the pointer
const BOOK = closeMoments().lands // the stack shut
const P2 = 2 // the places: the cards come in sixteenths
const P3 = 3 // the dominant, its fourth held
const P4 = 3.75 // and let go (its fourth falling to the third: the tune's sigh)

// --- how loud the strings are through the film (dB, at these times; round the loop) ---
const DYN = [
  [0, -5.5], [P2, -1.5], [P3, 0], [P4, 1.5], [HOME - 0.05, 3], // the places, growing into the ground's cut
  [HOME + 0.4, -3], [WIND, -3.5], [STRANDS, -3], [SHINE_FULL, -1.5], // the ground, hushed; the wind; the shine
  [BLOOM, 0.5], [BLOOM + 0.6, -0.5], [III, -1], [BREATH, 1.5], // laid, in colour; the climb
  [LANDS, 2], [OPEN + 0.3, 0], [SLIDE(0), -1], [CLOSE, -2.5], [POSTER, -3], [LOOP, -5], // the land, the levels, the close, the poster
]
const dynAt = (t) => {
  const u = ((t % LOOP) + LOOP) % LOOP
  for (let i = 1; i < DYN.length; i++)
    if (u <= DYN[i][0]) {
      const [a, da] = DYN[i - 1]
      const [b, db] = DYN[i]
      return da + ((db - da) * (u - a)) / (b - a)
    }
  return DYN[DYN.length - 1][1]
}
// the curve as a note's env (s from its time): the knots inside it, round the loop; and, for the violins and
// the bass, their takes' own swell undone (their bows take most of a second to reach full: measured, the
// violins' about 8 dB, the bass's about 4), so a chord is there on its turn
const SWELL_UNDONE = { violin: [[0, 7], [0.3, 4], [0.8, 0]], bass: [[0, 4], [0.4, 1], [0.8, 0]] }
const envOf = (at, end, inst) => {
  const fix = SWELL_UNDONE[inst] || [[0, 0]]
  const fixAt = (s) => {
    if (s >= fix[fix.length - 1][0]) return fix[fix.length - 1][1]
    const i = fix.findIndex(([x]) => x > s)
    const [a, da] = fix[i - 1]
    const [b, db] = fix[i]
    return da + ((db - da) * (s - a)) / (b - a)
  }
  const knots = [...[0, LOOP].flatMap((o) => DYN.map(([t]) => t + o - at)), ...fix.map(([s]) => s)]
  const inside = [...new Set(knots.filter((s) => s > 1e-6 && s < end - at - 1e-6))].sort((a, b) => a - b)
  return [0, ...inside, end - at].map((s) => [s, dynAt(at + s) + fixAt(s)])
}
const BOW = -25 // a string note's level (LUFS) at 0 dB on the curve
// the chorale: each voice its notes, [from, to, note], each bowed full (the soft takes swell in over a
// second, late for the turns) and played as loud as the curve says; at the loop, bowed again
const VOICES = {
  // the bass, a solo double bass
  bass: [
    [0, P2, 'C2'], [P2, P3, 'Db2'], [P3, HOME, 'Eb2'], [HOME, WIND, 'F1'],
    [WIND, STRANDS, 'Bb1'], [STRANDS, BLOOM, 'Eb2'], [BLOOM, III, 'E2'],
    [III, IV, 'Db2'], [IV, V, 'D2'], [V, BREATH, 'Eb2'], [LANDS, CLOSE, 'Ab1'],
    [CLOSE, POSTER, 'Gb1'], [POSTER, LOOP, 'Db2'],
  ],
  // the tenor, cellos (up the climb, with the bass an octave over it: D flat, D, E flat, and the land)
  cello: [
    [0, P3, 'Ab2'], [P3, HOME, 'Db3'], [HOME, WIND, 'C3'], [WIND, IV, 'Db3'],
    [IV, V, 'D3'], [V, BREATH, 'Eb3'], [LANDS, LOOP, 'Ab2'],
  ],
  // the alto, violas
  viola: [[0, P3, 'Eb3'], [P3, BLOOM, 'F3'], [BLOOM, III, 'Gb3'], [III, BREATH, 'F3'], [LANDS, LOOP, 'Eb3']],
  // the second violins
  violin: [
    [0, P2, 'Bb3'], [P2, P3, 'C4'], [P3, HOME, 'Bb3'], [HOME, WIND, 'Ab3'], [WIND, BLOOM, 'C4'],
    [BLOOM, III, 'B3'], [III, IV, 'C4'], [IV, BREATH, 'Bb3'], [LANDS, OPEN, 'Bb3'],
    [OPEN, CLOSE, 'Eb4'], [CLOSE, LOOP, 'Bb3'],
  ],
  // and the first: from the ground (taking the oboe's A flat), and the line down the levels and the close
  // (A flat, G, G flat, F), which the oboe ends on the loop's E flat
  firsts: [
    [HOME, SHINE_FULL, 'Ab4'], [SHINE_FULL, BLOOM, 'G4'], [BLOOM, BREATH, 'Ab4'],
    [LANDS, SLIDE(2), 'Ab4'], [SLIDE(2), CLOSE, 'G4'], [CLOSE, POSTER, 'Gb4'], [POSTER, LOOP, 'F4'],
  ],
}
// each voice's level against the rest (dB)
const TRIM = { bass: -1, cello: -1, viola: -1.5, violin: -1, firsts: 0.5 }

// the oboe's song: the tune's head over the places (E flat, F, A flat, and its sigh, G, A flat, onto the
// ground's F minor); again with the glints, and up the climb, a little louder (E flat, F, A flat), on to its
// one high note, C, on the land; then down the levels, C, B flat, A flat: [from, to, note, vel, swell (s, from
// -10 dB)]. (It sings in its middle octave: lower, its takes speak mostly their third harmonic)
const SONG = [
  [0, P2, 'Eb5', 0.44, 0.25],
  [P2, P3, 'F5', 0.46, 0],
  [P3, P4, 'Ab5', 0.49, 0],
  [P4, HOME, 'G5', 0.48, 0],
  [HOME, WIND - 0.25, 'Ab5', 0.45, 0],
  [SHINE, BLOOM, 'Eb5', 0.46, SHINE_FULL - SHINE],
  [BLOOM, III, 'Db5', 0.5, 0],
  [III, IV, 'Eb5', 0.52, 0],
  [IV, V, 'F5', 0.56, 0],
  [V, BREATH, 'Ab5', 0.6, 0],
  [LANDS, SLIDE(0), 'C6', 0.7, 0],
  [SLIDE(0), BOOK, 'Bb5', 0.46, 0],
  [BOOK, LOOP - 0.2, 'Ab5', 0.39, 0],
]
// two horns, in the colour and on the land: [from, to, note, vel]
const HORNS = [
  [BLOOM, III, 'B3', 0.44], [BLOOM, BREATH, 'Ab3', 0.46], // (the colour's third and fifth; the second held up the climb)
  [LANDS, OPEN + 0.5, 'Ab3', 0.58], [LANDS, OPEN + 0.5, 'C4', 0.56],
]

export default {
  key: 'draft-b',
  name: 'Landfall',
  buses: [['strings', 'Strings'], ['winds', 'Oboe'], ['brass', 'Horns'], ['foley', 'Foley'], ['air', 'Air']],
  // the Aeolian harp's cluster (its middle G, a little flat, with F, A flat and A) put on F: the wind's
  // fifth (B flat minor 9), the strands' ninth (E flat 13)
  harp: -178,
  // the stamp on A flat (the land's root); the swish on C sharp (D flat: the colour's sixth, the oboe's
  // note); the book's F sharp and C sharp in tune (the close's root and fifth)
  tune: { stamp: -14, swish: 47, close: -14 },
  music(E) {
    // the strings, a note a bow, each held as long as its voice keeps it, and let go as the next comes: over
    // 0.4 s, or quickly when the next is a semitone off it, and always quickly in the bass (no smear)
    const midi = (n) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12 * Number(n.slice(-1))
    for (const [inst, notes] of Object.entries(VOICES))
      for (const [from, to, note] of notes) {
        const next = notes.find(([f]) => Math.abs(f - (to % LOOP)) < 1e-6)
        const rub = next && Math.abs(midi(next[2]) - midi(note)) === 1
        const leaving = to === BREATH ? 0.12 : inst === 'bass' ? 0.18 : rub ? 0.18 : to === P4 ? 0.15 : to === LOOP ? 0.3 : 0.4
        E.push({ inst: inst === 'firsts' ? 'violin' : inst, note, at: from, layer: 2, lufs: BOW + TRIM[inst], env: envOf(from, to + leaving, inst === 'firsts' ? 'violin' : inst), dur: to - from, release: leaving, attack: 0.1 })
      }
    // the oboe, over them
    for (const [from, to, note, vel, swell] of SONG) {
      const env = swell ? [[0, -10], [swell, 0]] : [[0, 0]]
      E.push({ inst: 'oboe', note, at: from, vel, dur: to - from, release: to === BREATH ? 0.1 : to === WIND - 0.25 ? 0.6 : 0.35, env, db: note === 'C6' ? 10 : 8 })
    }
    // the horns
    for (const [from, to, note, vel] of HORNS)
      E.push({ inst: 'horn', note, at: from, vel, dur: to - from, release: to === BREATH ? 0.12 : 0.6, attack: from === BLOOM ? 0.25 : 0.05 })
    return E
  },
}
