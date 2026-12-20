// Loom: the strands are strings. The string sections, a solo double bass, the concert harp and a solo
// violin, in D flat major, over the film's 120 BPM in free time: the harmony turns where the picture does.
// Every note a recording (VSCO 2 CE): nothing synthesised. One tune, on the solo violin: D flat, E flat,
// A flat, then G flat falling to F (1 2 5, 4 3): hinted, sung whole as the colour is laid, completed as
// the print lands.
//
// The places walk down to the ground: the bass falls a step at each turn of the cuts (D flat, C, B flat,
// A flat: I, V6, vi9, V13sus) while the upper strings breathe out and back over it, and the harp hints the
// tune's head (D flat, E flat, A flat) on the three slow page turns. Under the flicked cards the violins
// rise in tremolo, louder, and the cut to the bare plaster lands one step lower still, on G flat: a hush,
// G flat 6/9 (the five notes of a pentatonic, no half steps: the white chord), the harp's lowest strings,
// a triangle's light and the sand. The wind keeps those notes and puts E flat under them (E flat minor,
// open fifths low: its wires), and the Aeolian harp is tuned in with them, on A flat with B flat and
// G flat either side. The strands keep the same notes on a new floor, A flat (ii to V), and the solo
// violin comes in as they do, singing the tune whole: D flat, E flat, A flat as the shine rises (the wind
// harp's own note; the violins' tremolo is the shine), G flat as it's full, falling to F as the colour is
// laid: the first half step in five seconds, the colour's. The swish is tuned to D flat, the harp plucks
// it, and lays the chord (D flat over F, its major seventh glinting) a note on each tenth of the strands'
// front: an arpeggio that blooms. The climb is the bass going up by step, G flat, G, A flat (IV, V of V,
// V), the violin rising A flat, B flat, to its one high note, E flat, as the print presses flat; the sus
// resolves as the words appear, and the print lands on D flat (V to I, the loop's one full cadence), the
// stamp tuned to its fifth, its E flat the violin's held ninth, which falls to D flat as the print opens.
// The levels are the tune on the harp, a note on each sheet as it slides out; the close swells into
// G flat major 9 at its quickest, the book shut tuned to its G flat triad and spread up the harp to the
// poster, which rests on the ground's white chord again, G flat 6/9, the violin's E flat over it ringing
// on into the loop's start, where it falls to the harp's D flat (IV to I).
import { CLOSE, HOME, LOOKS, LOOP, POSTER, STORY } from '../script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments, glintTimes, grid } from '../cues.js'

const SHINE = grid(T(STORY.shine.up[0])) // the shine rises
const SHONE = grid(T(STORY.shine.up[1])) // and is full
const WORDS = grid(T(STORY.paper[0])) // the print's words appear
const LINES_IN = T(STORY.windIn[1]) // the wind's lines all in
const CM = closeMoments() // the close: its quickest (the low woosh), and shut (the book)
const SLIDES = [0, 1, 2, 3, 4, 5].map((k) => LOOKS.from + LOOKS.each * k + 0.15) // each level slid out, stopping

// the strings' chords: each section's notes (bass: the solo double bass) and the layer they're bowed in
// (1 soft, 2 loud). A note the same section keeps into the next chord sounds on, one bow; round the loop too
const CHORDS = [
  [0, { bass: ['Db2'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['C4', 'F4'] }, 1], // D flat major 7 (I)
  [1, { bass: ['C2'], cello: ['Ab2', 'Eb3'], viola: ['Ab3'], violin: ['C4', 'Gb4'] }, 1], // A flat 7 over C (V6)
  [2, { bass: ['Bb1'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['C4', 'F4'] }, 1], // B flat minor 9 (vi)
  [3, { bass: ['Ab1'], cello: ['Gb2', 'Db3'], viola: ['Ab3'], violin: ['Bb3', 'F4'] }, 2], // A flat 13 sus 4 (V)
  [HOME, { bass: ['Gb1'], cello: ['Gb2', 'Db3'], viola: ['Bb3'], violin: ['Eb4', 'Ab4'] }, 1], // G flat 6/9 (IV)
  [WIND, { bass: ['Eb2'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'Gb4'] }, 1], // E flat minor 9 (ii)
  [STRANDS, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'Gb4'] }, 1], // A flat 9 sus 4 (V)
  [BLOOM, { bass: ['F1'], cello: ['Ab2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // D flat 6/9 over F (I6)
  [III, { bass: ['Gb1'], cello: ['Ab2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // G flat major 9 (IV)
  [IV, { bass: ['G1'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // E flat 9 over G (V of V)
  [V, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'Gb4'] }, 2], // A flat 9 sus 4 (V)
  [WORDS, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['C4', 'Gb4'] }, 2], // the 4 to the 3: A flat 9
  [LANDS, { bass: ['Db2'], cello: ['Ab2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // D flat 6/9 (I)
  [SLIDES[2], { bass: ['Db2'], cello: ['Ab2', 'Eb3'], viola: ['Ab3'], violin: ['Db4', 'F4'] }, 1], // its sixth to its fifth, at the colours
  [CLOSE, { bass: ['Gb1'], cello: ['Ab2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 1], // G flat major 9 (IV)
  [POSTER, { bass: ['Gb1'], cello: ['Ab2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'Eb4'] }, 1], // G flat 6/9 (IV)
]
const BOW = -29 // a string note's level (LUFS), on which SWELL rides
const SOLO = 10 // the solo violin over the sections (dB)
// how loud the strings are through the film (dB, at these times; round the loop)
const SWELL = [
  [0, -1.5], [1, 0], [2, 0.5], [3, 2], [HOME - 0.05, 4], // the walk down, growing under the cards
  [HOME, -5], [WIND, -4], [LINES_IN, -3], [STRANDS, -5.5], [SHONE, -4.5], // the hush; the wind, the strands
  [BLOOM, -2], [III, -1.5], [V, -0.5], [LANDS - 0.02, 1.5], [LANDS + 0.7, -0.5], // laid, the climb, the land
  [LOOKS.from, -1.5], [CLOSE, -3.5], [CM.fast, -2], [CM.lands, -3], [POSTER, -4], [LOOP, -2], // the close's swell
]
const swellAt = (t) => {
  const u = ((t % LOOP) + LOOP) % LOOP
  for (let i = 1; i < SWELL.length; i++) if (u <= SWELL[i][0]) {
    const [a, x] = SWELL[i - 1]
    const [b, y] = SWELL[i]
    return x + ((y - x) * (u - a)) / Math.max(1e-6, b - a)
  }
  return SWELL[SWELL.length - 1][1]
}

// the tune, on the solo violin: [note, at, vel, held (s), let go over (s), dB, comes in over (s)] (held: to the next, unless said)
const TUNE = [
  ['Db5', STRANDS, 0.5], ['Eb5', STRANDS + 0.5, 0.52], ['Ab5', SHINE, 0.56], ['Gb5', SHONE, 0.56], // sung whole
  ['F5', BLOOM, 0.56], // laid
  ['Ab5', III, 0.56], ['Bb5', IV, 0.6], ['Eb6', V, 0.68], // the climb, to its high note
  ['Db6', LANDS + 0.25, 0.5, 0.7, 0.9], // the land's E flat falling to D flat, as it opens
  ['Eb5', POSTER, 0.4, LOOP - POSTER - 0.12, 0.5, -4, 0.35], // and, as the poster rests, E flat again, to fall to the harp's D flat at the loop's start
]
// the harp: the tune's head on the slow page turns; the colour laid, a note on each tenth of the front
// (D flat over F, then E flat 9 over G); the tune again on the levels, a note as each one slides out
const HINT = [['Db5', 0], ['Eb5', 0.5], ['Ab5', 1]]
const LAID = { early: ['Ab4', 'C5', 'Eb5', 'F5'], late: ['Bb4', 'Db5', 'F5', 'G5'] }
const LEVELS = ['Db5', 'Eb5', 'Ab5', 'Gb5', 'F5', 'Eb5']

export default {
  key: 'draft-a',
  name: 'Loom',
  buses: [['strings', 'Strings'], ['solo', 'Solo violin'], ['harp', 'Harp'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']],
  harp: 122, // the Aeolian harp centred on A flat (G5 −22 c, up 122 c; its neighbours a tone either side: B flat, G flat)
  tune: { stamp: -14, swish: 47, close: -25 }, // the stamp on A flat (and E flat), the swish on D flat, the book on G flat, B flat, D flat
  music(E) {
    const harp = (note, at, vel, o = {}) => E.push({ inst: 'harp', note, at, vel, ...o })
    const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs, bus: 'perc', ...o })

    // --- the strings, voice-led through their chords, round the loop ---
    const ring = [[CHORDS[CHORDS.length - 1][0] - LOOP, ...CHORDS[CHORDS.length - 1].slice(1)], ...CHORDS, ...CHORDS.map(([t, ...r]) => [t + LOOP, ...r])]
    for (const inst of ['bass', 'cello', 'viola', 'violin']) {
      const open = new Map()
      const leave = (note, h, t) => {
        if (h.at < -1e-6 || h.at >= LOOP - 1e-6) return
        const pts = [...new Set([h.at, ...SWELL.flatMap(([s]) => [s, s + LOOP]).filter((s) => s > h.at && s < t), t])]
        E.push({ inst, note, at: h.at, layer: h.layer, lufs: BOW + (inst === 'bass' ? 2 : 0), env: pts.map((s) => [s - h.at, swellAt(s)]), dur: t - h.at, release: 0.4, attack: h.at === HOME ? 0.03 : 0.12 })
      }
      for (const [t, parts, layer] of ring) {
        const notes = parts[inst] || []
        for (const [n, h] of open) if (!notes.includes(n)) (leave(n, h, t), open.delete(n))
        for (const n of notes) if (!open.has(n)) open.set(n, { at: t, layer })
      }
    }

    // --- the places: under the cards, the violins rise in tremolo (F, G flat, A flat), cut off at the ground ---
    const trem = [['F5', 2, 3], ['Gb5', 3, 4], ['Ab5', 4, HOME]]
    trem.forEach(([n, a, b]) => {
      const rise = (s) => -16 + (16 * (s - 2)) / (HOME - 2) // dB, from the cards' start to the cut
      E.push({ inst: 'violin-trem', note: n, at: a, layer: a < 3 ? 1 : 2, lufs: -30, env: [[0, rise(a)], [b - a, rise(b)]], dur: b - a + (b === HOME ? -0.01 : 0.04), release: b === HOME ? 0.05 : 0.12, attack: 0.08 })
    })
    E.push({ inst: 'viola-trem', note: 'Ab4', at: 3, layer: 1, lufs: -31, env: [[0, -12], [HOME - 3, 0]], dur: HOME - 3 - 0.01, release: 0.05, attack: 0.2 })
    // the harp: the tune's head on the slow page turns
    HINT.forEach(([n, at], i) => harp(n, at, 0.55 + 0.04 * i, { dur: n === 'Db5' ? 1 - at : 1.6, release: n === 'Db5' ? 0.3 : 1.2 })) // (its D flat damped as the C comes)
    // and its lowest strings, on the floor the strings stand on at each turn, each damped as the next comes
    const FLOOR = [
      [['Db2'], 0, 0.5], [['C2'], 1, 0.5], [['Bb1'], 2, 0.5], [['Ab1'], 3, 0.52], // the walk down
      [['Gb1', 'Db2'], HOME, 0.64], [['Eb2'], WIND, 0.42], [['Ab1'], STRANDS, 0.46], // the ground, the wind, the strands
      [['F2'], BLOOM, 0.56], [['Gb2'], III, 0.5], [['G2'], IV, 0.52], [['Ab2'], V, 0.56], // laid, and the climb
      [['Db2', 'Ab2'], LANDS, 0.64], [[], CLOSE], // the land
    ]
    FLOOR.forEach(([notes, at, vel], i) => {
      if (!notes.length) return
      notes.forEach((n) => harp(n, at, vel, { dur: FLOOR[i + 1][1] - at, release: 0.35 }))
    })

    // --- the ground: a triangle's light ---
    sound('tri-1', HOME, -36, { send: 0.45, pan: 0.2 })

    // --- the wind: its air, the sections bowed tremolo, soft, as its lines come in ---
    E.push({ inst: 'viola-trem', note: 'Bb3', at: WIND + 0.35, layer: 1, lufs: -32, attack: 0.6, env: [[0, -10], [LINES_IN - WIND - 0.35, 0], [STRANDS - WIND - 0.35, -4]], dur: STRANDS - WIND - 0.35, release: 0.8 })
    E.push({ inst: 'cello-trem', note: 'Eb3', at: WIND + 0.35, layer: 1, lufs: -33, attack: 0.6, env: [[0, -10], [LINES_IN - WIND - 0.35, 0], [STRANDS - WIND - 0.35, -4]], dur: STRANDS - WIND - 0.35, release: 0.8 })

    // --- the strands: the solo violin comes in with them, the tune whole; the shine in the violins' tremolo ---
    TUNE.forEach(([n, at, vel, held, go, db = 0, attack], i) => {
      E.push({ inst: 'solo-violin', note: n, at, vel, db: SOLO + db, attack, dur: held ?? TUNE[i + 1][1] - at + 0.06, release: go ?? 0.12 })
    })
    for (const [n, b] of [['Eb5', 'Eb5'], ['Bb5', 'Ab5']]) {
      E.push({ inst: 'violin-trem', note: n, at: SHINE, layer: 1, lufs: -31, attack: 0.3, env: [[0, -14], [SHONE - SHINE, 0], [BLOOM - SHINE, -3]], dur: BLOOM - SHINE + 0.02, release: n === b ? 0.1 : 0.15 })
      E.push({ inst: 'violin-trem', note: b, at: BLOOM, layer: 1, lufs: -31, env: [[0, -3], [0.75, -12]], dur: 0.75, release: 0.6 })
    }
    E.push({ inst: 'glock', note: 'Bb6', at: SHONE, vel: 0.32 }) // a glint, as the shine is full

    // --- laid, in colour: the harp on the swish's D flat, then a note on each tenth of the front, damped
    // where the next chord would fight it ---
    harp('Db5', BLOOM, 0.5, { dur: IV - BLOOM, release: 0.4 })
    const glints = glintTimes(V)
    const early = glints.filter((t) => t < III)
    const late = glints.filter((t) => t >= IV)
    const until = { C5: III, Ab4: IV, G5: V, Db5: WORDS, Bb4: LANDS } // (the rest ring on)
    const pluck = (n, t, vel) => harp(n, t, vel, until[n] ? { dur: Math.max(0.1, until[n] - t), release: 0.35 } : {})
    early.forEach((t, i) => pluck(LAID.early[Math.min(i, LAID.early.length - 1)], t, 0.44 + 0.03 * i))
    late.forEach((t, i) => pluck(LAID.late[Math.min(i, LAID.late.length - 1)], t, 0.46 + 0.03 * i))
    harp('Ab5', V, 0.52) // (the G rising to it)

    // --- the levels: the tune on the harp, a note as each level slides out ---
    SLIDES.forEach((t, i) => harp(LEVELS[i], t, 0.44 + 0.02 * i, LEVELS[i] === 'Gb5' ? { dur: SLIDES[i + 1] - t, release: 0.3 } : {}))

    // --- the book shut, and the poster: the ground's white chord spread up the harp from the book's thud
    // (its lowest string with it) to the poster's rest, ringing on into the loop's start ---
    const spread = ['Gb2', 'Db3', 'Bb3', 'Eb4', 'Ab4']
    spread.forEach((n, i) => {
      const at = CM.lands + ((POSTER - CM.lands) * i) / (spread.length - 1)
      harp(n, at, 0.44 + 0.02 * i, { dur: LOOP - at, release: 0.5 })
    })
    return E
  },
}
