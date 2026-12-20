// Loom: the strands are strings. The string sections, a solo double bass, the concert harp and a solo
// violin, in D flat major, over the film's 120 BPM in free time: the harmony turns where the picture does.
// Every note a recording (VSCO 2 CE): nothing synthesised. One tune: D flat, E flat, A flat, then G flat
// falling to F (1 2 5, 4 3). The harp plays it whole at the start, the solo violin sings it as the colour
// is laid and finishes it as the print lands, and the harp climbs it again up the levels.
//
// The places: the harp plays the tune on the first five cuts, a note on each, then leaves the cuts alone.
// Under it the bass walks down a step at each turn (D flat, C, B flat, A flat: I, V6, vi9, V13sus), the
// strings muted so the page turns and the cards keep their own sound. Under the cards the bass and cellos
// grow, the violins' tremolo rises F, G flat, A flat, and the violas' A flat rises to C. The cut to the
// bare plaster is struck: the bass and cellos' G flat hit and dropped at once, a soft timpani and a gong
// (tuned to D flat) under it, the harp's lowest strings, a triangle; then the hush grows as the ground
// rises. That chord, G flat 6/9, is the white chord: five notes, no half steps. The wind puts E flat
// under the same notes (E flat minor), the violins' tremolo breathing on its third and seventh with the
// combing, and the Aeolian harp is tuned in on A flat. The strands move to A flat (V): the solo violin
// comes in with them and sings the tune, the violas under it an octave down, and the shine is the
// violins' tremolo on E flat and B flat (the wind harp's own B flat). As the colour is laid the violin
// falls G flat to F, the swish is tuned to D flat, and the harp rolls the whole D flat chord from its
// bottom string up to the swish's D flat in one gesture, ringing to the climb. The climb: the bass rises
// G flat, G, A flat (IV, V of V, V), the violin A flat, B flat, to its high E flat as the print presses
// flat, the harp's last four tenths rising into it. The sus resolves as the star appears; then all but
// the violin's E flat lets go, and the words appear in near-silence. The print lands on D flat (V to I,
// the loop's one full cadence): the stamp tuned to its fifth, the cellos, violas, bass and harp on D
// flat, the violin's E flat falling to D flat as it opens. Up the levels the harp climbs the tune's
// notes, one as each level slides out, with a glint on the light's level and the violin's high E flat on
// the print's. The close is bowed in softly and swells to its peak on the low woosh, where the bass's
// G flat comes in (G flat major 7, IV); it holds, dying away, through the book shut (tuned to its G flat
// triad), and the poster spreads the white chord up the harp, the violin's soft E flat over it. All of
// it ends just before the loop but the cellos' D flat, which carries into the start, where the harp's
// D flat begins the tune again (IV to I).
import { CLOSE, HOME, LOOKS, LOOP, OPEN, POSTER, STORY } from '../script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments, glintTimes, grid } from '../cues.js'
import { midiOf } from '../sounds.js'

const RISEN = T(STORY.rise[1]) // the ground fully risen
const LINES_IN = T(STORY.windIn[1]) // the wind's lines all in
const SHINE = grid(T(STORY.shine.up[0])) // the shine rises
const SHONE = grid(T(STORY.shine.up[1])) // and is full
const STAR = T(STORY.mark[0]) // the print's star appears
const BREATH = LANDS - 0.2 // all but the violin's E flat let go: the words appear in near-silence
const CM = closeMoments() // the close: its quickest (the low woosh), and shut (the book)
const SLIDES = [0, 1, 2, 3, 4, 5].map((k) => LOOKS.from + LOOKS.each * k + 0.15) // each level slid out, stopping
const SEAM = LOOP - 0.1 // the poster's voices end here, so the loop's start is clean

// the strings' chords: each section's notes (bass: the solo double bass), the layer they're bowed in (1 soft,
// 2 loud; or by section), and how the notes that leave there go: go (s: their release; 0.4 unless said),
// early (s: they end this much before), bow (every note bowed again), attack (s: the new notes'), comp
// (false: the new notes left to swell in as recorded), lp (Hz: the new notes muted). A note the same
// section keeps sounds on, one bow, round the loop too
const LOW = { bass: 2, cello: 2 } // the cards' build, in the low strings
const MUTE = [950, 1600] // the places' strings, muted (Hz: under the pages, then the cards), so the paper keeps its band
const CHORDS = [
  [0, { bass: ['Db2'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['C4', 'F4'] }, 1, { early: 0.1, go: 0.25, lp: MUTE[0], comp: false }], // D flat major 7 (I)
  [1, { bass: ['C2'], cello: ['Ab2', 'Eb3'], viola: ['Ab3'], violin: ['C4', 'Gb4'] }, 1, { go: 0.2, lp: MUTE[0] }], // A flat 7 over C (V6/5)
  [2, { bass: ['Bb1'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['C4', 'F4'] }, LOW, { go: 0.2, lp: MUTE[1] }], // B flat minor 9 (vi)
  [3, { bass: ['Ab1'], cello: ['Gb2', 'Db3'], viola: ['Ab3'], violin: ['Bb3', 'F4'] }, LOW, { go: 0.2, lp: MUTE[1] }], // A flat 13 sus 4 (V)
  [4, { bass: ['Ab1'], cello: ['Gb2', 'C3'], viola: ['Ab3'], violin: ['Bb3', 'F4'] }, LOW, { go: 0.2, lp: MUTE[1] }], // its 4 to its 3: A flat 13
  [HOME, { cello: ['Db3'], viola: ['Bb3'], violin: ['Eb4', 'Ab4', 'Db5'] }, 1, { go: 0.06, attack: 0.03 }], // G flat 6/9 (IV); its bass and cellos' G flat struck by hand
  [WIND, { bass: ['Eb2'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'Gb4'] }, 1], // E flat minor 7 (ii)
  [STRANDS, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Bb3'], violin: ['Db4', 'Gb4'] }, 1], // A flat 9 sus 4 (V)
  [BLOOM, { bass: ['F1'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['Db4', 'F4'] }, { bass: 1, cello: 2, viola: 2, violin: 2 }], // D flat over F (I6)
  [III, { bass: ['Gb1'], cello: ['Gb2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // G flat major 7 (IV)
  [IV, { bass: ['G1'], cello: ['Bb2', 'Eb3'], viola: ['G3'], violin: ['Db4', 'F4'] }, 2], // E flat 9 over G (V of V)
  [V, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Ab3'], violin: ['Db4', 'Gb4'] }, 2], // A flat 9 sus 4 (V)
  [STAR, { bass: ['Ab1'], cello: ['Bb2', 'Eb3'], viola: ['Ab3'], violin: ['C4', 'Gb4'] }, 2, { attack: 0.03 }], // its 4 to its 3: A flat 9
  [BREATH, {}, 1, { go: 0.06 }], // the breath
  [LANDS, { bass: ['Db2'], cello: ['Ab2', 'Db3'], viola: ['Ab3'], violin: ['Db4', 'F4'] }, { bass: 1, cello: 2, viola: 2, violin: 2 }, { attack: 0.03 }], // D flat (I)
  [SLIDES[2], { bass: ['Db2'], cello: ['Ab2', 'Eb3'], viola: ['Ab3'], violin: ['Db4', 'F4'] }, 1], // its ninth, at the colours
  [CLOSE, { cello: ['Gb2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2, { bow: true, attack: 0.25, comp: false, go: 0.15 }], // G flat major 7 (IV), bowed in
  [CM.fast, { bass: ['Gb1'], cello: ['Gb2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'F4'] }, 2], // and its bass, on the low woosh
  [POSTER, { bass: ['Gb1'], cello: ['Gb2', 'Db3'], viola: ['Bb3'], violin: ['Db4', 'Eb4'] }, 1], // G flat 6 (IV; 6/9 with the harp)
]
const BOW = -29 // a string note's level (LUFS), on which SWELL rides
const SOLO = 9 // the solo violin over the sections (dB)
// how loud the strings are through the film (dB, at these times; round the loop). At a turn the curve
// moves in 0.02 s: the notes that leave there let go from where they were
const SWELL = [
  [0, -5], [1, -1.5], [2, 0.5], [3, 3], [HOME - 0.02, 5], // the walk down, growing under the cards
  [HOME, -5], [RISEN, -2.5], [WIND, -4], [LINES_IN, -3], [STRANDS, -5.5], [SHONE, -4.5], // the hush; the wind, the strands
  [BLOOM, -2.5], [III, -2.5], [V, -1.5], [BREATH, -1], [LANDS, 3], [LANDS + 0.7, 1], // laid, the climb, the land
  [LOOKS.from, 1.5], [SLIDES[4], 1.5], [CLOSE - 0.02, -5], [CLOSE, -8], [CM.fast, 6.5], [CM.lands, -3], [POSTER, -4], [SEAM, -2.5], [LOOP, -5], // the levels, the close's swell
]
const at01 = (pts, s) => {
  if (s <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) {
    const [a, x] = pts[i - 1]
    const [b, y] = pts[i]
    return x + ((y - x) * (s - a)) / Math.max(1e-6, b - a)
  }
  return pts[pts.length - 1][1]
}
const swellAt = (t) => at01(SWELL, ((t % LOOP) + LOOP) % LOOP)
// a fresh string note's own swell undone, so a new chord tone is there on its turn: the slow takes' levels
// after their onset (at AT s), against their loudest (dB, measured on each recording), lifted to WANT (a
// bow's start, then full; at most 14 dB). The quick takes (the loud violas and cellos, the bass) get a little.
const AT = [0, 0.15, 0.3, 0.5, 0.75, 1, 1.5]
const SLOW = {
  'violin 1': { A3: [-23, -20, -17, -12, -13, -9, -5], B3: [-28, -23, -14, -17, -12, -10, -8], D4: [-21, -14, -11, -6, -8, -6, -3], 'F#4': [-21, -21, -12, -11, -9, -6, -3], A4: [-16, -13, -15, -9, -9, -6, -7], C5: [-17, -7, -7, -4, -3, -3, -3], E5: [-21, -20, -11, -12, -6, -5, -3] },
  'violin 2': { A3: [-17, -11, -6, -5, -2, -4, -5], B3: [-13, -8, -8, -3, 0, -1, 0], D4: [-10, -5, 0, -6, -1, -4, -1], 'F#4': [-10, -8, -6, -5, -1, 1, -3], A4: [-8, -5, -5, -3, -1, -1, -1], C5: [-7, -6, -3, -5, -2, -4, 2], E5: [-9, -2, -3, -4, -2, -3, -1] },
  'viola 1': { E3: [-22, -21, -15, -13, -9, -10, -4], G3: [-17, -15, -12, -10, -6, -8, -3], B3: [-13, -7, -8, -6, -8, -2, 1], D4: [-29, -20, -12, -11, -7, -8, -6], F4: [-19, -15, -11, -5, -5, -3, -1], A4: [-14, -8, -5, -2, 0, 0, -6] },
  'cello 1': { E2: [-11, -9, -5, -3, -5, -2, 0], G2: [-17, -11, -7, -4, -3, 0, -2], B2: [-17, -7, -4, -2, -6, -1, -1], D3: [-16, -11, -11, -5, -7, -6, -5], F3: [-8, -9, -11, -5, -3, -5, -7] },
}
const WANT = [[0, -4], [0.15, -2], [0.3, -1], [0.5, 0]]
const QUICK = { viola: [[0, 2], [0.1, 0]], cello: [[0, 2], [0.1, 0]], bass: [[0, 4], [0.2, 2], [0.4, 0.5], [0.6, 0]] }
const near = (m, k) => Math.abs(midiOf(k) - m) + (midiOf(k) > m ? 0.1 : 0) // (as the engine picks a recording)
const compOf = (inst, layer, note, most = 14) => {
  const t = SLOW[`${inst} ${layer}`]
  if (!t) return QUICK[inst] || [[0, 0]]
  const m = midiOf(note)
  const k = Object.keys(t).sort((a, b) => near(m, a) - near(m, b))[0]
  let top = -99 // (its level as a swell: only rising)
  return [...AT.map((s, i) => ((top = Math.max(top, t[k][i])), [s, Math.min(most, Math.max(0, at01(WANT, s) - top))])), [2, 0]]
}

// the tune, on the solo violin: [note, at, vel, { held (s), go (s), attack, cents, db }] (held: into the next by JOIN)
const JOIN = 0.1
const TUNE = [
  ['Db5', STRANDS, 0.5, { attack: 0.08, db: 2 }], ['Eb5', STRANDS + 0.5, 0.52, { db: 2 }], ['Ab5', SHINE, 0.56], ['Gb5', SHONE, 0.56, { cents: 15 }], // sung whole
  ['F5', BLOOM, 0.56, { db: 1 }], // laid
  ['Ab5', III, 0.58, { db: 1.5 }], ['Bb5', IV, 0.62, { db: 2.5 }], ['Eb6', V, 0.68, { db: 3.5 }], // the climb, to its high note
  ['Db6', OPEN, 0.5, { held: 0.7, go: 0.9, db: 2.5 }], // the land's E flat falling to D flat, as it opens
]
// the harp: the whole tune on the first five cuts; the colour laid in one roll from the swish
const HOOK = [['Db5', 0, 0.64], ['Eb5', 0.5, 0.66], ['Ab5', 1, 0.7], ['Gb5', 1.5, 0.66], ['F5', 2, 0.62]]
const ROLL = ['Db2', 'Ab2', 'Db3', 'F3', 'Ab3', 'C4', 'F4', 'Ab4', 'Db5']
const LEVELS = ['Db5', 'Eb5', 'Ab5', 'Bb5', 'Db6', 'Eb6'] // up the stack, from the ground to the print

export default {
  key: 'draft-d',
  name: 'Loom',
  buses: [['strings', 'Strings'], ['solo', 'Solo violin'], ['harp', 'Harp'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']],
  harp: 122, // the Aeolian harp centred on A flat (G5 −22 c, up 122 c; its neighbours a tone either side: B flat, G flat)
  tune: { stamp: -14, swish: 47, close: -25, 'low-woosh': 150 }, // the stamp on A flat (and E flat), the swish on D flat, the book on G flat, B flat, D flat, the low woosh on G flat
  music(E) {
    const harp = (note, at, vel, o = {}) => E.push({ inst: 'harp', note, at, vel, ...o })
    const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs, bus: 'perc', ...o })

    // --- the strings, voice-led through their chords, round the loop ---
    const last = CHORDS[CHORDS.length - 1]
    const ring = [[last[0] - LOOP, ...last.slice(1)], ...CHORDS, ...CHORDS.map(([t, ...r]) => [t + LOOP, ...r])]
    for (const inst of ['bass', 'cello', 'viola', 'violin']) {
      const open = new Map()
      const leave = (note, h, t, o) => {
        if (h.at < -1e-6 || h.at >= LOOP - 1e-6) return
        const end = t - (o.early || 0)
        const held = end - 0.02 // (where it's let go from)
        const comp = h.comp ? compOf(inst, h.layer, note, h.comp) : null
        const knots = [h.at, ...SWELL.flatMap(([s]) => [s, s + LOOP]), ...(comp ? comp.map(([s]) => h.at + s) : []), held, end].filter((s) => s >= h.at && s <= end)
        const env = [...new Set(knots)].sort((a, b) => a - b).map((s) => [s - h.at, swellAt(Math.min(s, held)) + (comp ? at01(comp, s - h.at) : 0)])
        E.push({ inst, note, at: h.at, layer: h.layer, lufs: BOW + (inst === 'bass' ? 2 : 0), env, dur: end - h.at, release: o.go ?? 0.4, attack: h.attack, lp: h.lp })
      }
      for (const [t, parts, layer, o = {}] of ring) {
        const notes = parts[inst] || []
        for (const [n, h] of open) if (o.bow || !notes.includes(n)) (leave(n, h, t, o), open.delete(n))
        for (const n of notes) if (!open.has(n)) open.set(n, { at: t, layer: typeof layer === 'number' ? layer : layer[inst] || 1, attack: o.attack ?? 0.12, comp: o.comp === false ? 0 : o.comp ?? 14, lp: o.lp })
      }
    }

    // --- the places: the harp sings the whole tune on the first five cuts, its lowest strings under it ---
    HOOK.forEach(([n, at, vel], i) => harp(n, at, vel, i < HOOK.length - 1 ? { dur: HOOK[i + 1][1] - at + 0.05, release: 0.3 } : { dur: 0.9, release: 0.6 }))
    ;[['Db2', 0, 1], ['C2', 1, 2], ['Bb1', 2, 3]].forEach(([n, a, b]) => harp(n, a, 0.5, { dur: b - a, release: 0.35 }))
    // under the cards the violins rise in tremolo, muted (F, G flat, A flat), the violas' A flat rising to C
    // (the leading tone, on top), cut off at the ground; the crescendo is in the bass and cellos
    const rise = (s) => -16 + (10 * (s - 2)) / (HOME - 2) // dB, from the cards' start to the cut
    ;[['F5', 2, 3], ['Gb5', 3, 4], ['Ab5', 4, HOME]].forEach(([n, a, b]) => {
      E.push({ inst: 'violin-trem', note: n, at: a, layer: a < 3 ? 1 : 2, lufs: -30, lp: 1800, env: [[0, rise(a)], [b - a, rise(b)]], dur: b - a + (b === HOME ? -0.01 : 0.04), release: b === HOME ? 0.05 : 0.12, attack: 0.08 })
    })
    E.push({ inst: 'viola-trem', note: 'Ab4', at: 3, layer: 1, lufs: -31, lp: 1800, env: [[0, -12], [1, -9]], dur: 1.04, release: 0.12, attack: 0.2 })
    E.push({ inst: 'viola-trem', note: 'C5', at: 4, layer: 2, lufs: -31, lp: 1800, env: [[0, -8], [HOME - 4, -6]], dur: HOME - 4 - 0.01, release: 0.05, attack: 0.06 })

    // --- the ground: struck (sfp: the bass and cellos' G flat, a soft timpani, the gong under it, the harp's
    // lowest strings), then hushed, rising with the plaster; a triangle's light ---
    const SFP = [[0, 6], [0.2, -9], [0.45, -9], [RISEN - HOME, 1], [WIND - HOME, swellAt(WIND)]]
    for (const [inst, note, db] of [['bass', 'Gb1', 2], ['cello', 'Gb2', 0]]) E.push({ inst, note, at: HOME, layer: 2, lufs: BOW + db, env: SFP, dur: WIND - HOME, release: 0.4, attack: 0.02 })
    E.push({ inst: 'timpani', note: 'Gb2', at: HOME, vel: 0.6, send: 0.3, dur: 1.2, release: 0.8 })
    sound('gong', HOME, -30, { lp: 1200, cents: -60, dur: 1.6, release: 1.2 }) // (its D, a quarter tone flat, put on D flat)
    ;['Gb1', 'Db2'].forEach((n) => harp(n, HOME, 0.7, { dur: WIND - HOME, release: 0.35 }))
    sound('tri-1', HOME, -36, { send: 0.45, pan: 0.2 })

    // --- the wind: its third and seventh in the violins' tremolo, breathing with the combing ---
    const AIR = [[0, -8], [0.3, -2], [0.7, -6], [1.0, -6], [1.45, 0], [1.75, -4]]
    for (const n of ['Gb4', 'Db5']) E.push({ inst: 'violin-trem', note: n, at: WIND, layer: 1, lufs: -25, attack: 0.15, env: AIR, dur: STRANDS - WIND, release: 0.8 })
    harp('Eb2', WIND, 0.42, { dur: STRANDS - WIND, release: 0.35 })

    // --- the strands: the solo violin comes in with them, the tune whole (the violas under it, an octave
    // down, soft); the shine in the violins' tremolo, its B flat on the wind harp's ---
    harp('Ab1', STRANDS, 0.46, { dur: BLOOM - STRANDS, release: 0.35 })
    TUNE.forEach(([n, at, vel, o = {}], i) => {
      E.push({ inst: 'solo-violin', note: n, at, vel, db: SOLO + (o.db || 0), attack: o.attack ?? 0.15, cents: o.cents, dur: o.held ?? TUNE[i + 1][1] - at + JOIN, release: o.go ?? 0.15 })
    })
    TUNE.slice(0, 7).forEach(([n, at], i) => {
      const to = i < 6 ? TUNE[i + 1][1] : V
      const lower = n.slice(0, -1) + (Number(n.slice(-1)) - 1)
      E.push({ inst: 'viola', note: lower, at, layer: 1, lufs: BOW - 7, lp: 2000, env: compOf('viola', 1, lower).map(([s, d]) => [s, d + swellAt(at)]), dur: to - at + 0.08, release: 0.2, attack: 0.15 })
    })
    for (const [n, b, cents] of [['Eb5', 'Db5', 0], ['Bb5', 'Ab5', -28]]) {
      E.push({ inst: 'violin-trem', note: n, at: SHINE, layer: 1, lufs: -31, attack: 0.3, cents, env: [[0, -14], [SHONE - SHINE, 0], [BLOOM - SHINE, -3]], dur: BLOOM - SHINE + 0.02, release: n === b ? 0.1 : 0.15 })
      E.push({ inst: 'violin-trem', note: b, at: BLOOM, layer: 1, lufs: b === 'Db5' ? -28 : -31, env: b === 'Db5' ? [[0, 0], [0.75, -10]] : [[0, -3], [0.75, -12]], dur: 0.75, release: 0.6 })
    }
    E.push({ inst: 'glock', note: 'Bb6', at: SHONE, vel: 0.32, cents: -28, dur: BLOOM + 0.3 - SHONE, release: 0.6 }) // a glint, as the shine is full

    // --- laid, in colour: one roll up the harp from the swish's D flat, rung to the climb; then the front's
    // last four tenths rising into the top of it; the harp's D flat falls to C as the star appears ---
    ROLL.forEach((n, k) => harp(n, BLOOM + 0.02 * k, 0.55 + 0.01 * k + (n.startsWith('Db') ? 0.06 : 0), { dur: III - BLOOM - 0.02 * k, release: 0.4 }))
    const until = { Bb4: BREATH, Db5: STAR, F5: BREATH, G5: V }
    glintTimes(V).filter((t) => t >= IV).forEach((t, i) => {
      const n = ['Bb4', 'Db5', 'F5', 'G5'][Math.min(i, 3)]
      harp(n, t, 0.46 + 0.03 * i, { dur: until[n] - t, release: until[n] === BREATH ? 0.06 : 0.3 })
    })
    harp('Ab5', V, 0.52, { dur: BREATH - V, release: 0.06 }) // (the G rising to it)
    harp('C5', STAR, 0.5, { dur: BREATH - STAR, release: 0.06 })

    // --- the land: the stamp in cleared air, on D flat; the harp's D flat, damped as it opens ---
    ;[['Db4', 0.66], ['Db5', 0.6]].forEach(([n, vel]) => harp(n, LANDS, vel, { dur: OPEN + 0.1 - LANDS, release: 0.3 }))

    // --- the levels: the tune on the harp, climbing with the pointer, a note as each level slides out; the
    // light's with a glint, the print's with the violin's E flat ---
    SLIDES.forEach((t, i) => harp(LEVELS[i], t, 0.48 + 0.024 * i, { dur: SEAM - t, release: 0.25 }))
    E.push({ inst: 'glock', note: 'Db6', at: SLIDES[4], vel: 0.22, dur: SEAM - SLIDES[4], release: 0.25 })
    E.push({ inst: 'solo-violin', note: 'Eb6', at: SLIDES[5], vel: 0.42, db: SOLO - 4, attack: 0.12, dur: 0.55, release: 0.45 })

    // --- the close bowed in, cresting on the low woosh, held through the book; the poster: the ground's
    // white chord spread up the harp, the violin's E flat over it, falling to the harp's D flat at the start ---
    ;['Gb2', 'Db3', 'Bb3', 'Eb4', 'Ab4', 'Db5'].forEach((n, k) => {
      const at = POSTER + 0.05 * k
      harp(n, at, 0.46 + 0.02 * k, { dur: SEAM - at, release: 0.25 })
    })
    E.push({ inst: 'solo-violin', note: 'Eb5', at: POSTER, vel: 0.4, db: SOLO - 3, attack: 0.35, dur: LOOP - POSTER - 0.1, release: 0.12 })
    return E
  },
}
