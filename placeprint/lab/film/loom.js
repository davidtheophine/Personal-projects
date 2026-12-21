// The film's third track, Loom. Strings and concert harp, a solo violin as the voice and two horns for the colour,
// in D flat major over the film's 120 BPM, in free time: the harmony turns where the picture does. Every note a
// recording (VSCO 2 CE), nothing synthesised. One tune, five notes: D flat, E flat, A flat, then G flat falling
// to F. The harp plays it on the first cuts, the violin sings it whole on the strands, and the harp climbs it
// again on the levels.
//
// The loop opens on a dark, muted D flat chord with F on top, there from the first frame and kept under the
// turning pages, and the harp's tune over it. The places walk down to the ground: the bass falls a step at each
// turn of the cuts (D flat, C, B flat, A flat) and, under the flicked cards, the strings grow, muted, while the
// violins rise in tremolo (F, G flat, A flat) to the dominant, its leading tone C at last at 4 s. The cut to the
// bare plaster is a turn, not a stop: the chord lands one step lower, on G flat, and the C steps up to D flat.
// It is G flat 6/9, five notes with no half steps (the white chord), struck low and heavy (basses, cellos, the
// timpani, the harp's lowest strings), then hushed within a quarter second, rising again as the plaster rises.
// The wind lifts the floor to a quiet B flat and the high D flat starts to tremble with the combing; the
// Aeolian harp is tuned in with it, on A flat, and carries the wind. The strands put E flat underneath (E flat
// minor: the wires), and the solo violin takes the air's D flat and sings the tune whole, slowly, a note as
// the shine rises and is full. The shine trembles high on E flat and B flat, and on the swish steps down to
// D flat and A flat: the colour's chord arrives from above.
//
// The colour is the warmest moment: the tune's G flat, the wires' minor third, falls to F, the colour's major
// third, and the strings open to D flat major, plain and wide, low D flat to high F. The swish is tuned to
// D flat; the harp rolls the chord up from it and two horns swell in on its third and fifth, heard as horns
// until the climb, where they stand back for the violin. It comes from E flat minor, not from its dominant:
// that is kept for the stamp. The climb is G flat, E flat over G (the harp's G on the strands' pass and the
// horns' G are the lift), A flat; the violin rises A flat, B flat, to its one high note, E flat, while the
// harp's last notes glint on the strands' last passes. The print's star is a sigh in the harp and the violas,
// D flat falling to C. Then a breath: everything lets go but the violin, which leans into the stamp. The
// print lands on D flat, the loop's only V to I, the stamp tuned to its fifth, and the violin falls to D flat
// as the print opens.
//
// The levels are the tune on the harp, a note a little louder as each level slides out (the light adds a
// glint). On the last slide the strings bow G flat again and swell with the closing stack to its quickest,
// where the low woosh, the bass and the timpani land together; the timpani is damped before the book, which is
// tuned to the same chord and heard clear. The poster spreads the ground's white chord up the harp, and the
// violin answers with the tune's second note, E flat, held open toward the loop. The harp's B flat, E flat and
// A flat ring on into the first frame, inside the opening chord, as the harp's D flat begins the tune again;
// the strings lift into the seam, so the loop comes round without a dip.
import { BEAT, CLOSE, HOME, LOOKS, LOOP, MONTAGE, OPEN, POSTER, STORY } from './script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments, glintTimes, grid } from './cues.js'

// --- the picture's times ---
const EIGHTHS = MONTAGE.find((m) => m.dur < 0.5).at // the cuts quicken (1.0)
const CARDS = MONTAGE.find((m) => m.dur < 0.25).at // and the cards begin (2.0)
const SUS = CARDS + 1 // the dominant, its fourth held (3.0)
const LEAD = HOME - 0.5 // and its leading tone, at last (4.0)
const RISEN = T(STORY.rise[1]) // the ground fully risen (5.3)
const LINES_IN = T(STORY.windIn[1]) // the wind's lines all in (6.95)
const SHINE = grid(T(STORY.shine.up[0])) // the shine rises (8.125)
const SHONE = grid(T(STORY.shine.up[1])) // and is full (8.75)
const STAR = T(STORY.mark[0]) // the print's star (11.68)
const BREATH = LANDS - 0.2 // everything lets go but the violin (11.8)
const CM = closeMoments() // the close: its quickest (the low woosh, 14.77) and shut (the book, 15.19)
const SLIDES = [0, 1, 2, 3, 4, 5].map((k) => LOOKS.from + LOOKS.each * k + 0.15) // each level slid out
const CLOSING = SLIDES[5] // the close's chord, bowed in on the last slide, already rising as the stack moves (14.4)
// (the cellos' G flat and D flat come in 5 ms after it: tuned recordings lock in phase with the solo bass's overtones, and here
// they add; bowed exactly on the slide they cancel, and the poster's low strings lose 6 dB)
const CELLOS_IN = CLOSING + 0.005

// --- how loud the strings are through the film (dB on BOW, at these times; round the loop) ---
const BOW = -29
const SWELL = [
  [0, -0.5], [EIGHTHS, 0], [CARDS, 0.5], [SUS, 2], [HOME - 0.05, 4], // the places, growing under the cards
  [HOME, -2.5], [RISEN, 1], [WIND, -2.8], [LINES_IN, -1.8], [STRANDS, -6], [SHONE, -5], [BLOOM - 0.02, -4.5], // the hush; the wind; the strands
  [BLOOM, -4.5], [BLOOM + 0.6, -4.5], [III, -5], [IV, -4.5], [V, -3.5], [BREATH, -3], // the colour, the climb
  [LANDS, 5.5], [LANDS + 0.7, 2], [LOOKS.from, 1.5], [SLIDES[4], 1.5], [CLOSING - 0.02, -1.5], [CLOSING, -6], [CM.fast, 6.5], [CM.lands, -5], [POSTER, -3], [LOOP - 0.5, -2.5], [LOOP, -2.5], // land, levels, close, poster (lifting into the loop)
]
const curveAt = (c, s) => {
  if (s <= c[0][0]) return c[0][1]
  for (let i = 1; i < c.length; i++) if (s <= c[i][0]) {
    const [a, x] = c[i - 1]
    const [b, y] = c[i]
    return x + ((y - x) * (s - a)) / Math.max(1e-6, b - a)
  }
  return c[c.length - 1][1]
}
const swellAt = (t) => curveAt(SWELL, ((t % LOOP) + LOOP) % LOOP)
// a soft take swells in over most of a second (measured: 6–8 dB short at first): undone, for the new notes on a turn
const COMP = [[0, 6], [0.3, 4], [0.7, 1.5], [1.1, 0]]
// the ground's weight: struck, a hush within a quarter second, rising as the plaster rises
const SFP = [[0, 4], [0.25, -6.5], [RISEN - HOME, 0], [WIND - HOME, -1.5]]

// --- the strings, voice by voice: [from, to, note, how] (a note held from chord to chord is one bow) ---
const L2 = { layer: 2 }
const VOICES = {
  bass: [
    [0, EIGHTHS, 'Db2', { comp: true, lp: 600, cut: [0, -0.0054] }], [EIGHTHS, CARDS, 'C2'], [CARDS, SUS, 'Bb1', L2], [SUS, HOME, 'Ab1', L2], // the walk down
    [HOME, WIND, 'Gb1', { layer: 2, env: SFP, attack: 0.02 }], [WIND, STRANDS, 'Bb1', { db: -3 }], [STRANDS, BLOOM, 'Eb2', { comp: true }], // the floor rising
    [BLOOM, III, 'Db2', L2], [III, IV, 'Gb1', L2], [IV, V, 'G1', L2], [V, BREATH, 'Ab1', L2], // the colour, the climb
    [LANDS, CLOSING, 'Db2', { attack: 0.15 }], [CM.fast, LOOP - 0.1, 'Gb1', { layer: 2, attack: 0.08, release: 0.12 }], // the land (swelling in after the thump); the low woosh
  ],
  cello: [
    [0, CARDS, 'Ab2', { comp: true, lp: 600 }], [CARDS, SUS, 'Ab2', L2], [SUS, HOME, 'Gb2', L2], [HOME, WIND, 'Gb2', { layer: 2, env: SFP, attack: 0.02 }],
    [STRANDS, BLOOM, 'Bb2', { comp: true }], [BLOOM, III, 'Ab2', L2], [III, IV, 'Gb2', L2], [IV, BREATH, 'Bb2', L2],
    [LANDS, CLOSING, 'F3', L2], [CELLOS_IN, LOOP - 0.1, 'Gb2', { layer: 2, attack: 0.3, release: 0.12 }],
    // the upper part
    [EIGHTHS, CARDS, 'Eb3', { comp: true }], [CARDS, LEAD, 'Db3', L2], [LEAD, HOME, 'C3', L2], [HOME, BLOOM, 'Db3'],
    [BLOOM, IV, 'Db3', L2], [IV, BREATH, 'Eb3', L2], [LANDS, CLOSING, 'Db3', L2], [CELLOS_IN, LOOP + EIGHTHS, 'Db3', { layer: 2, attack: 0.3, lp: 800 }], // (round the loop in one bow)
  ],
  viola: [
    [0, HOME, 'Ab3', { lp: 800 }], [HOME, STRANDS, 'Ab3'], [STRANDS, BLOOM, 'Bb3', { comp: true }], [BLOOM, STAR, 'Db4', L2], [STAR, BREATH, 'C4', { layer: 2, attack: 0.05 }],
    [LANDS, SLIDES[2], 'Db4', { layer: 2, attack: 0.05 }], [SLIDES[2], CLOSING, 'Bb3'], [CLOSING, LOOP, 'Bb3', { layer: 2, attack: 0.3, release: 0.3 }],
  ],
  violin: [
    // the upper line
    [0, EIGHTHS, 'F4', { cut: [0.5, 0.37], lp: 400, db: 10 }], [EIGHTHS, CARDS, 'Gb4', { comp: true }], [CARDS, HOME, 'F4'], [HOME, BLOOM, 'Eb4'],
    [BLOOM, V, 'F4', { layer: 2 }], [V, BREATH, 'Gb4', L2], [LANDS, CLOSING, 'Ab4', { layer: 2, attack: 0.05 }], [CLOSING, POSTER, 'F4', { layer: 2, attack: 0.3 }], [POSTER, LOOP, 'Eb4', { release: 0.3 }],
    // the lower line
    [0, SUS, 'C4', { cut: [0.5, 0.43], lp: 500, db: 1 }], [SUS, WIND, 'Bb3'], [STRANDS, BLOOM, 'Gb4', { comp: true }], [BLOOM, III, 'Ab4', L2], [III, BREATH, 'Bb4', L2],
    [LANDS, CLOSING, 'F4', { layer: 2, attack: 0.05 }], [CLOSING, LOOP, 'Ab4', { layer: 2, attack: 0.3, release: 0.3 }],
    // and the ground's high D flat, the dominant's C stepping up into the white chord
    [HOME, WIND, 'Db5', { attack: 0.03 }],
  ],
}

// --- the tune, on the solo violin: [note, at, vel, held to, how] (each note joined into the next) ---
const SOLO = 9.5 // dB over its own level
const TUNE = [
  ['Db5', STRANDS, 0.5, SHINE - 0.375, { db: 2 }], ['Eb5', SHINE - 0.375, 0.52, SHINE, { db: 2 }], ['Ab5', SHINE, 0.56, SHONE], ['Gb5', SHONE, 0.56, BLOOM, { cents: 15 }], // sung whole
  ['F5', BLOOM, 0.58, III, { db: 2 }], // the colour: G flat, the wires' minor third, falls to F, the colour's major third
  ['Ab5', III, 0.58, IV, { db: 0.5 }], ['Bb5', IV, 0.62, V, { db: 1.5 }], ['Eb6', V, 0.68, OPEN, { db: 2.5, env: [[0, 0], [BREATH - V, 0], [LANDS - V, 2.5], [OPEN - V, 1]] }], // the climb, to its high note, held through the breath (leaning into the stamp) and the land
  ['Db6', OPEN, 0.56, OPEN + 0.7, { release: 0.9, db: -3 }], // and falling to D flat as the print opens
]

export default {
  key: 'loom',
  name: 'Loom',
  buses: [['strings', 'Strings'], ['solo', 'Solo violin'], ['harp', 'Harp'], ['brass', 'Horns'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']],
  harp: 122, // the Aeolian harp on A flat, with B flat and G flat a tone either side
  tune: { stamp: -14, swish: 47, close: -25, 'low-woosh': 150 }, // stamp A flat, swish D flat, book G flat B flat D flat, low woosh G flat
  music(E) {
    const harp = (note, at, vel, o = {}) => E.push({ inst: 'harp', note, at, vel, ...o })
    const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs, bus: 'perc', ...o })

    // --- the strings ---
    for (const [inst, notes] of Object.entries(VOICES))
      for (const [from, to, note, o = {}] of notes) {
        const { layer = 1, attack = 0.12, release = to === BREATH ? 0.06 : to === CLOSING ? 0.3 : 0.4, comp = false, env, db = 0, lp, cut } = o
        const muted = lp || (from < HOME - 0.01 && to > CARDS + 0.01 ? (inst === 'violin' || inst === 'viola' ? 1700 : 1100) : 0) // (the strings under the cards: muted)
        // cut: [s into the recording, s its onset is put before the note]: a soft take heard from past its swell, from the note's first instant
        const [offset, early] = cut || [0, 0]
        const len = to - from
        let pts = env
        if (!pts) {
          const knots = [0, len, ...SWELL.flatMap(([t]) => [t - from, t + LOOP - from]).filter((s) => s > 0 && s < len), ...(comp ? COMP.map(([s]) => s).filter((s) => s < len) : [])]
          pts = [...new Set(knots)].sort((a, b) => a - b).map((s) => [s, swellAt(from + s) + (comp ? curveAt(COMP, s) : 0)])
        }
        E.push({ inst, note, at: from - early, layer, lufs: BOW + (inst === 'bass' ? 2 : 0) + db, env: pts.map(([s, d]) => [s + early, d]), dur: len + early, release, attack, ...(offset ? { offset } : {}), ...(muted ? { lp: muted } : {}) })
      }

    // --- the places: the harp sings the whole tune on the first cuts (a melody, not a note a cut) ---
    ;['Db5', 'Eb5', 'Ab5', 'Gb5', 'F5'].forEach((n, k) => harp(n, k * BEAT, [0.66, 0.68, 0.72, 0.7, 0.62][k], k < 4 ? { dur: BEAT + 0.05, release: 0.3 } : { dur: 1.2, release: 0.6 }))
    // under the cards the violins rise in tremolo (F, G flat, A flat: the tune's 3 4 5), muted, cut off at the ground
    const rise = (s) => -16 + (9 * (s - CARDS)) / (HOME - CARDS)
    ;[['F5', CARDS, SUS], ['Gb5', SUS, LEAD], ['Ab5', LEAD, HOME]].forEach(([n, a, b]) =>
      E.push({ inst: 'violin-trem', note: n, at: a, layer: a < SUS ? 1 : 2, lufs: -30, lp: 1150, env: [[0, rise(a)], [b - a, rise(b)]], dur: b - a + (b === HOME ? -0.01 : 0.04), release: b === HOME ? 0.05 : 0.12, attack: 0.08 }),
    )
    E.push({ inst: 'viola-trem', note: 'Ab4', at: SUS, layer: 1, lufs: -31, lp: 1150, env: [[0, -12], [LEAD - SUS, -8]], dur: LEAD - SUS + 0.04, release: 0.12, attack: 0.2 })
    E.push({ inst: 'viola-trem', note: 'C5', at: LEAD, layer: 2, lufs: -31, lp: 1150, env: [[0, -8], [HOME - LEAD, -6]], dur: HOME - LEAD - 0.01, release: 0.05, attack: 0.06 })

    // --- the ground: weight, then the hush (the low strings struck and let go, the timpani, the harp's lowest) ---
    harp('Gb1', HOME, 0.76, { dur: WIND - HOME, release: 0.4 })
    harp('Db2', HOME, 0.7, { dur: WIND - HOME, release: 0.4 })
    E.push({ inst: 'timpani', note: 'Gb2', at: HOME, vel: 0.56, send: 0.3, dur: 1.6, release: 1 })
    sound('tri-1', HOME, -36, { send: 0.45, pan: 0.2 })

    // --- the wind: the ground's high D flat starts to tremble, the air on G flat and D flat, breathing with the combing ---
    for (const n of ['Gb4', 'Db5'])
      E.push({ inst: 'violin-trem', note: n, at: WIND, layer: 1, lufs: -32, lp: 2500, attack: 0.1, env: [[0, -8], [0.3, -2], [0.7, -6], [1.0, -6], [1.45, 0], [1.75, -4]], dur: STRANDS - WIND + 0.15, release: 0.5 })

    // --- the strands: the solo violin takes the air's D flat and sings the tune whole; the shine in tremolo ---
    TUNE.forEach(([n, at, vel, until, o = {}], i) => {
      const { release = 0.2, db = 0, cents, env } = o
      E.push({ inst: 'solo-violin', note: n, at, vel, db: SOLO + db, dur: until - at + (i < TUNE.length - 1 ? 0.12 : 0), release, attack: i === 0 ? 0.08 : 0.15, ...(cents ? { cents } : {}), ...(env ? { env } : {}) })
    })
    // the shine in tremolo, on E flat and the wind harp's B flat, stepping down into the colour (to D flat, the swish's, and A flat)
    for (const [n, b, cents] of [['Eb5', 'Db5', 0], ['Bb5', 'Ab5', -28]]) {
      E.push({ inst: 'violin-trem', note: n, at: SHINE, layer: 1, lufs: -31, attack: 0.3, cents, env: [[0, -14], [SHONE - SHINE, 0], [BLOOM - SHINE, -3]], dur: BLOOM - SHINE + 0.02, release: 0.15 })
      E.push({ inst: 'violin-trem', note: b, at: BLOOM, layer: 1, lufs: b === 'Db5' ? -28 : -31, env: b === 'Db5' ? [[0, 0], [0.75, -10]] : [[0, -3], [0.75, -12]], dur: 0.75, release: 0.6 })
    }
    E.push({ inst: 'glock', note: 'Bb6', at: SHONE, vel: 0.32, cents: -28, dur: BLOOM - SHONE, release: 0.6 }) // a glint as the shine is full, on the wind harp's B flat, damped on the swish

    // --- the colour: D flat major, plain and wide, rolled up the harp from the swish; two horns come in on its third and fifth ---
    ;['Db2', 'Db3', 'F3', 'Db4', 'F4', 'Db5'].forEach((n, k) => harp(n, BLOOM + 0.03 * k, 0.4 + 0.012 * k, { dur: IV - BLOOM - 0.03 * k, release: 0.35 }))
    // the horns, in thirds, up the climb: F A flat (I, IV), E flat G (V of V), E flat A flat (V), let go for the breath. They're
    // heard as horns where they're new (the colour's third and fifth, to III), then stand back so the climb is the violin's
    const NEW = [[0, 0], [III - BLOOM, 0], [III - BLOOM + 0.25, -3]]
    const horn = (note, from, to, vel, db, env) => E.push({ inst: 'horn', note, at: from, vel, db, dur: to - from, release: to === BREATH ? 0.08 : 0.15, attack: from === BLOOM ? 0.6 : 0.12, ...(env ? { env } : {}) })
    horn('F3', BLOOM, IV, 0.32, 4, NEW), horn('Eb3', IV, BREATH, 0.34, -2)
    horn('Ab3', BLOOM, IV, 0.32, 4, NEW), horn('G3', IV, V, 0.4, -2), horn('Ab3', V, BREATH, 0.36, -2)
    // the colour's last passes, rising into the climb's top (the G, the lift, rising to A flat)
    const late = glintTimes(V).filter((t) => t >= IV)
    late.forEach((t, k) => harp(['G4', 'Db5', 'F5', 'G5'][k], t, 0.45 + 0.03 * k, { dur: ([V, STAR, BREATH, V][k]) - t, release: k === 0 || k === 3 ? 0.2 : 0.06 }))
    harp('Ab5', V, 0.53, { dur: BREATH - V, release: 0.06 })
    harp('C5', STAR, 0.5, { dur: BREATH - STAR, release: 0.06 }) // the star: the harp's D flat falls to C with the viola's (4 to 3)

    // --- the land: the stamp in cleared air, D flat, the harp's root octaves; the violin's E flat over it falls as it opens ---
    harp('Db3', LANDS, 0.62, { dur: OPEN + 0.1 - LANDS, release: 0.3 })
    harp('Db4', LANDS, 0.64, { dur: OPEN + 0.1 - LANDS, release: 0.3 })
    harp('F4', LANDS, 0.6, { dur: OPEN + 0.1 - LANDS, release: 0.3 })

    // --- the levels: the tune on the harp, climbing with the pointer, a note as each slides out, each a little louder; the light adds a glint ---
    ;['Db5', 'Eb5', 'Ab5', 'Bb5', 'Db6', 'Eb6'].forEach((n, i) => harp(n, SLIDES[i], 0.52 + 0.024 * i, { dur: POSTER - SLIDES[i], release: 0.4 }))
    E.push({ inst: 'glock', note: 'Db6', at: SLIDES[4], vel: 0.24, dur: LOOP - 0.1 - SLIDES[4], release: 0.25 })

    E.push({ inst: 'timpani', note: 'Gb2', at: CM.fast, vel: 0.42, send: 0.3, dur: CM.lands - 0.09 - 0.08 - CM.fast, release: 0.08 }) // (damped before the book)

    // --- the poster: the ground's white chord spread up the harp after the book, to the tune's first note; the violin
    // answers with its second, and holds it, open, into the loop, where it falls to the harp's D flat ---
    ;['Gb2', 'Db3', 'Bb3', 'Eb4', 'Ab4', 'Db5'].forEach((n, k) => {
      const at = POSTER + 0.05 * k
      const on = ['Bb3', 'Eb4', 'Ab4'].includes(n) // (the loop's first chord's 6th, 9th and 5th: they ring on into it)
      harp(n, at, 0.52 + 0.02 * k, on ? { dur: LOOP + 0.3 - at, release: 0.5 } : { dur: LOOP - 0.1 - at, release: n === 'Gb2' ? 0.12 : 0.25 })
    })
    E.push({ inst: 'solo-violin', note: 'Eb5', at: POSTER + 0.35, vel: 0.48, db: SOLO, dur: LOOP - 0.12 - POSTER - 0.35, release: 0.12 })
    return E
  },
}
