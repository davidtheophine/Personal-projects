// Loom, a second take. Strings and concert harp, a solo violin as the voice and two horns for the colour, in
// D flat major over the film's 120 BPM, in free time: the harmony turns where the picture does. Every note a
// recording (VSCO 2 CE), nothing synthesised. One tune, five notes: D flat, E flat, A flat, then G flat falling
// to F. The harp plays it on the first cuts, the violin sings it whole on the strands, and the harp climbs it
// again on the levels.
//
// The places walk down to the ground: the bass falls a step at each turn of the cuts (D flat, C, B flat, A flat)
// and, under the flicked cards, the strings grow, muted, while the violins rise in tremolo (F, G flat, A flat)
// to the dominant, its leading tone C at last at 4 s. The cut to the bare plaster is a turn, not a stop: the
// chord lands one step lower, on G flat, and the C steps up to D flat. It is G flat 6/9, five notes with no
// half steps (the white chord), struck low and heavy (basses, cellos, the timpani, the harp's lowest strings),
// then hushed within a quarter second, rising again as the plaster rises. The wind lifts the floor to B flat
// and the high D flat starts to tremble with the combing; the Aeolian harp is tuned in with it, on A flat.
// The strands put E flat underneath (E flat minor: the wires), and the solo violin takes the air's D flat and
// sings the tune whole, slowly, a note as the shine rises and is full.
//
// The colour is the warmest moment: the tune's G flat, the wires' minor third, falls to F, the colour's major
// third, and the strings open to D flat major, plain and wide, low D flat to high F. The swish is tuned to
// D flat; the harp rolls the chord up from it and two horns come in softly on its third and fifth. It comes
// from E flat minor, not from its dominant: that is kept for the stamp. The climb is G flat, E flat over G
// (the horns' G is the lift), A flat; the violin rises A flat, B flat, to its one high note, E flat, while
// the harp's last notes glint on the strands' last passes. Then a breath: everything lets go but the violin,
// which leans into the stamp. The print lands on D flat, the loop's only V to I, the stamp tuned to its
// fifth, and the violin falls to D flat as the print opens.
//
// The levels are the tune on the harp, climbing a note as each level slides out (the light a glint, the print
// the violin). For the close the strings drop back, then bow G flat again and swell with the stack to its
// quickest, where the low woosh, the bass and the timpani land together; the book is tuned to the same chord.
// The poster spreads the ground's white chord up the harp, and the violin answers with the tune's second
// note, E flat, holding it open into the loop, where the harp's D flat begins the tune again.
import { BEAT, CLOSE, HOME, LOOKS, LOOP, MONTAGE, OPEN, POSTER, STORY } from '../script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments, glintTimes, grid } from '../cues.js'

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

// --- how loud the strings are through the film (dB on BOW, at these times; round the loop) ---
const BOW = -29
const SWELL = [
  [0, -1.5], [EIGHTHS, 0], [CARDS, 0.5], [SUS, 2], [HOME - 0.05, 4], // the places, growing under the cards
  [HOME, -2.5], [RISEN, 0.5], [WIND, -3.5], [LINES_IN, -2.5], [STRANDS, -6], [SHONE, -5], [BLOOM - 0.02, -4.5], // the hush; the wind; the strands
  [BLOOM, -1], [BLOOM + 0.6, -1], [III, -2], [IV, -1.5], [V, -0.5], [BREATH, 0], // the colour, the climb
  [LANDS, 5.5], [LANDS + 0.7, 2], [LOOKS.from, 1], [SLIDES[5], -2], [CLOSE - 0.02, -4], [CLOSE, -7], [CM.fast, 4.5], [CM.lands, -3.5], [POSTER, -4], [LOOP, -2.5], // land, levels, close, poster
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
    [0, EIGHTHS, 'Db2', { comp: true }], [EIGHTHS, CARDS, 'C2'], [CARDS, SUS, 'Bb1', L2], [SUS, HOME, 'Ab1', L2], // the walk down
    [HOME, WIND, 'Gb1', { layer: 2, env: SFP, attack: 0.02 }], [WIND, STRANDS, 'Bb1', { comp: true }], [STRANDS, BLOOM, 'Eb2', { comp: true }], // the floor rising
    [BLOOM, III, 'Db2', L2], [III, IV, 'Gb1', L2], [IV, V, 'G1', L2], [V, BREATH, 'Ab1', L2], // the colour, the climb
    [LANDS, CLOSE, 'Db2', { attack: 0.15 }], [CM.fast, LOOP - 0.1, 'Gb1', { layer: 2, attack: 0.08, release: 0.25 }], // the land (swelling in after the thump); the low woosh
  ],
  cello: [
    [0, CARDS, 'Ab2', { comp: true }], [CARDS, SUS, 'Ab2', L2], [SUS, HOME, 'Gb2', L2], [HOME, WIND, 'Gb2', { layer: 2, env: SFP, attack: 0.02 }],
    [STRANDS, BLOOM, 'Bb2', { comp: true }], [BLOOM, III, 'Ab2', L2], [III, IV, 'Gb2', L2], [IV, BREATH, 'Bb2', L2],
    [LANDS, CLOSE, 'F3', L2], [CLOSE, LOOP - 0.1, 'Gb2', { layer: 2, attack: 0.25, release: 0.25 }],
    // the upper part
    [EIGHTHS, CARDS, 'Eb3', { comp: true }], [CARDS, LEAD, 'Db3', L2], [LEAD, HOME, 'C3', L2], [HOME, BLOOM, 'Db3'],
    [BLOOM, IV, 'Db3', L2], [IV, BREATH, 'Eb3', L2], [LANDS, CLOSE, 'Db3', L2], [CLOSE, LOOP + EIGHTHS, 'Db3', { layer: 2, attack: 0.25 }], // (round the loop in one bow)
  ],
  viola: [
    [0, HOME, 'Ab3', { comp: true }], [HOME, STRANDS, 'Ab3'], [STRANDS, BLOOM, 'Bb3', { comp: true }], [BLOOM, STAR, 'Db4', L2], [STAR, BREATH, 'C4', { layer: 2, attack: 0.05 }],
    [LANDS, SLIDES[2], 'Db4', { layer: 2, attack: 0.05 }], [SLIDES[2], CLOSE, 'Bb3'], [CLOSE, LOOP - 0.1, 'Bb3', { layer: 2, attack: 0.25, release: 0.25 }],
  ],
  violin: [
    // the upper line
    [0, EIGHTHS, 'F4', { comp: true }], [EIGHTHS, CARDS, 'Gb4', { comp: true }], [CARDS, HOME, 'F4'], [HOME, BLOOM, 'Eb4'],
    [BLOOM, V, 'F4', { layer: 2 }], [V, BREATH, 'Gb4', L2], [LANDS, CLOSE, 'Ab4', { layer: 2, attack: 0.05 }], [CLOSE, POSTER, 'F4', { layer: 2, attack: 0.25 }], [POSTER, LOOP - 0.1, 'Eb4', { release: 0.25 }],
    // the lower line
    [0, SUS, 'C4', { comp: true }], [SUS, WIND, 'Bb3'], [STRANDS, BLOOM, 'Gb4', { comp: true }], [BLOOM, III, 'Ab4', L2], [III, BREATH, 'Bb4', L2],
    [LANDS, CLOSE, 'F4', { layer: 2, attack: 0.05 }], [CLOSE, LOOP - 0.1, 'Ab4', { layer: 2, attack: 0.25, release: 0.25 }],
    // and the ground's high D flat, the dominant's C stepping up into the white chord
    [HOME, WIND, 'Db5', { attack: 0.03 }],
  ],
}

// --- the tune, on the solo violin: [note, at, vel, held to, how] (each note joined into the next) ---
const SOLO = 9.5 // dB over its own level
const TUNE = [
  ['Db5', STRANDS, 0.5, SHINE - 0.375], ['Eb5', SHINE - 0.375, 0.52, SHINE], ['Ab5', SHINE, 0.56, SHONE], ['Gb5', SHONE, 0.56, BLOOM, { cents: 15 }], // sung whole
  ['F5', BLOOM, 0.58, III], // the colour: G flat, the wires' minor third, falls to F, the colour's major third
  ['Ab5', III, 0.58, IV], ['Bb5', IV, 0.62, V], ['Eb6', V, 0.68, OPEN, { env: [[0, 0], [BREATH - V, 0], [LANDS - V, 2.5], [OPEN - V, 1]] }], // the climb, to its high note, held through the breath (leaning into the stamp) and the land
  ['Db6', OPEN, 0.56, OPEN + 0.7, { release: 0.9, db: -3 }], // and falling to D flat as the print opens
]

export default {
  key: 'draft-e',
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
        const { layer = 1, attack = 0.12, release = to === BREATH ? 0.06 : 0.4, comp = false, env } = o
        const muted = from < HOME - 0.01 && to > CARDS + 0.01 ? (inst === 'violin' || inst === 'viola' ? 1700 : 1100) : 0 // (the strings under the cards: muted)
        const len = to - from
        let pts = env
        if (!pts) {
          const knots = [0, len, ...SWELL.flatMap(([t]) => [t - from, t + LOOP - from]).filter((s) => s > 0 && s < len), ...(comp ? COMP.map(([s]) => s).filter((s) => s < len) : [])]
          pts = [...new Set(knots)].sort((a, b) => a - b).map((s) => [s, swellAt(from + s) + (comp ? curveAt(COMP, s) : 0)])
        }
        E.push({ inst, note, at: from, layer, lufs: BOW + (inst === 'bass' ? 2 : 0), env: pts, dur: len, release, attack, ...(muted ? { lp: muted } : {}) })
      }

    // --- the places: the harp sings the whole tune on the first cuts (a melody, not a note a cut) ---
    ;['Db5', 'Eb5', 'Ab5', 'Gb5', 'F5'].forEach((n, k) => harp(n, k * BEAT, 0.7 + 0.02 * k, k < 4 ? { dur: BEAT + 0.05, release: 0.3 } : { dur: 1.2, release: 0.6 }))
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
    for (const [n, c] of [['Eb5', 0], ['Bb5', -28]])
      E.push({ inst: 'violin-trem', note: n, at: SHINE, layer: 1, lufs: -31, cents: c, attack: 0.3, env: [[0, -14], [SHONE - SHINE, 0], [BLOOM - SHINE, -3], [BLOOM - SHINE + 0.6, -14]], dur: BLOOM - SHINE + 0.5, release: 0.4 })
    E.push({ inst: 'glock', note: 'Bb6', at: SHONE, vel: 0.32, cents: -28, dur: III - SHONE, release: 1 }) // a glint as the shine is full, on the wind harp's B flat

    // --- the colour: D flat major, plain and wide, rolled up the harp from the swish; two horns come in on its third and fifth ---
    ;['Db2', 'Db3', 'F3', 'Db4', 'F4', 'Db5'].forEach((n, k) => harp(n, BLOOM + 0.03 * k, 0.52 + 0.012 * k, { dur: IV - BLOOM - 0.03 * k, release: 0.35 }))
    // the horns, in thirds, up the climb: F A flat (I, IV), E flat G (V of V), E flat A flat (V), let go for the breath
    const horn = (note, from, to, vel) => E.push({ inst: 'horn', note, at: from, vel, db: 2, dur: to - from, release: to === BREATH ? 0.08 : 0.15, attack: from === BLOOM ? 0.3 : 0.12 })
    horn('F3', BLOOM, IV, 0.32), horn('Eb3', IV, BREATH, 0.34)
    horn('Ab3', BLOOM, IV, 0.32), horn('G3', IV, V, 0.4), horn('Ab3', V, BREATH, 0.36)
    // the colour's last passes, rising into the climb's top (the G, the lift, rising to A flat)
    const late = glintTimes(V).filter((t) => t >= IV)
    late.forEach((t, k) => harp(['Bb4', 'Db5', 'F5', 'G5'][k], t, 0.48 + 0.03 * k, { dur: (k === 3 ? V : BREATH) - t, release: k === 3 ? 0.2 : 0.06 }))
    harp('Ab5', V, 0.56, { dur: BREATH - V, release: 0.06 })

    // --- the land: the stamp in cleared air, D flat, the harp's root octaves; the violin's E flat over it falls as it opens ---
    harp('Db3', LANDS, 0.62, { dur: OPEN + 0.1 - LANDS, release: 0.3 })
    harp('Db4', LANDS, 0.64, { dur: OPEN + 0.1 - LANDS, release: 0.3 })
    harp('F4', LANDS, 0.6, { dur: OPEN + 0.1 - LANDS, release: 0.3 })

    // --- the levels: the tune on the harp, climbing with the pointer, a note as each slides out; the light a glint, the print the violin ---
    ;['Db5', 'Eb5', 'Ab5', 'Bb5', 'Db6', 'Eb6'].forEach((n, i) => harp(n, SLIDES[i], 0.48 + 0.024 * i, { dur: POSTER - SLIDES[i], release: 0.4 }))
    E.push({ inst: 'glock', note: 'Db6', at: SLIDES[4], vel: 0.24 })
    E.push({ inst: 'solo-violin', note: 'Eb6', at: SLIDES[5], vel: 0.56, db: SOLO - 11, dur: 0.5, release: 0.5, attack: 0.1 })

    E.push({ inst: 'timpani', note: 'Gb2', at: CM.fast, vel: 0.42, send: 0.3, dur: 0.8, release: 0.8 })

    // --- the poster: the ground's white chord spread up the harp after the book, to the tune's first note; the violin
    // answers with its second, and holds it, open, into the loop, where it falls to the harp's D flat ---
    ;['Gb2', 'Db3', 'Bb3', 'Eb4', 'Ab4', 'Db5'].forEach((n, k) => {
      const at = POSTER + 0.05 * k
      harp(n, at, 0.46 + 0.02 * k, { dur: LOOP - 0.1 - at, release: 0.25 })
    })
    E.push({ inst: 'solo-violin', note: 'Eb5', at: POSTER + 0.35, vel: 0.48, db: SOLO - 2, dur: LOOP - 0.12 - POSTER - 0.35, release: 0.12 })
    return E
  },
}
