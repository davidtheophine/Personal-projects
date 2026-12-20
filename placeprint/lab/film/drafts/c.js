// Landfall: the music moves as the picture moves. A cinematic cue for the full orchestra (strings, horns,
// trombone and tuba, flute, oboe, a solo violin, the concert harp, glockenspiel, timpani), in A flat major
// at the film's 120 BPM, in free metre: the harmony turns where the picture turns, and how loud, how high and
// how many play follows how much the picture moves. Every note a recording (VSCO 2 CE).
//
// One motif ties it: a rising fourth and two steps, E flat, A flat, B flat, C (5 1 2 3), or left open on
// the B flat (5 1 2), a question. Its keys are the story's: the white ground's C, then F, D flat, and the
// print's A flat, each a step flatter (more colour) than the last.
//
// The places: the strings bowed tremolo and a timpani roll swell under the cuts, over E flat in the bass
// (the dominant, held all the way, so the whole montage leans toward A flat and doesn't get there). Their
// top voice is the motif slowed right down, E flat, A flat (as the cuts double), B flat (as they double
// again, then an octave up); the chords over the E flat go A flat, D flat, E flat 9 sus, and its fourth
// falls to the third (E flat 9) half a second before the cut.
// The cut to the bare ground is a sudden hush: everything stops, and what's left, very soft, is C major,
// the white keys for the white plaster: each voice a step from where it was (E flat up to E, D flat down to
// C, F down to E, B flat up to C), the motif's C arriving at last, but as a new key's root, on a flute,
// while the low C swells up as the ground rises.
// The wind holds it open in fifths, C G D A over C, with the Aeolian harp tuned in (its three wires F, G,
// A: the chord's fourth, fifth and sixth); as the metal lines come in a solo violin, a thin line, sings the
// motif in C (G C D) and reaches E as the eye comes close. The strands are F major 9 (the harp's wires now
// its root, ninth and third), the strings swelling with the camera's slide; as the glints run along the
// wires the harp and glockenspiel play the motif four times as fast, C F G A, the Aeolian harp's own
// notes an octave up. The colour is the bloom: D flat major 9, every A falling to A flat, every E to E flat
// and the violas' C up to D flat as the colour comes, the swish tuned to its D flat, a harp rolled with
// it, and the motif sung warm and low by the horns and cellos, A flat, D flat, E flat, F, a note each time
// the colour's front passes a tenth of the field.
// The climb is the motif again, high, on the flute, the solo violin and the violins in tremolo (the places'
// swell, arriving now), E flat, A flat, B flat, over a bass rising F, G flat, G (F minor 9, G flat major
// 9, E flat 9 over G); the brass come in a step at a time, each chord a step from the last (the horns F
// A flat C, F A flat B flat, F G B flat, E flat A flat C), a harp rises on the colour's last passes, and
// the timpani roll into the land: A flat major, the motif's C on top, the stamp tuned to its root and
// struck with the timpani's A flat.
// The levels are light: the bass gone, D flat over A flat in the cellos as the opened stack comes to rest,
// and as each level slides out, one note on that slide, a new colour each, rising up the stack: the ground
// a harp, the wind a flute, the colours an oboe, the strands the solo violin, the light the glockenspiel,
// and the print all of them at once. The close gathers on G flat major 9 (the strings and horns swelling
// as the stack folds, the double bass's G flat on the low woosh, the book shutting on the chord's own
// notes) and the poster opens on A flat major 9 (G flat to A flat), a harp rolled up, and a horn calls the
// motif's question, E flat, A flat, B flat, held into the loop's start, where it's the ninth of the places'
// first chord.
import { CLOSE, HOME, LOOKS, LOOP, MONTAGE, OPEN, POSTER, STORY } from '../script.js'
import { BLOOM, III, IV, LANDS, STRANDS, T, V, WIND, closeMoments, glintTimes } from '../cues.js'

// --- the picture's times the music turns on ---
const R1 = MONTAGE.find((m) => m.dur < 0.5).at // the cuts quicken (eighths)
const R2 = MONTAGE.find((m) => m.dur < 0.25).at // and again (sixteenths)
const RISEN = T(STORY.rise[1]) // the ground fully risen
const AJAR = OPEN + 0.5 // the stack at rest, open
const LINES = STORY.windIn.map(T) // the metal lines come in, and are all in (the camera moves in)
const SHINE = STORY.shine.up.map(T) // the glints run along the wires, to full
const SLIDE = (k) => LOOKS.from + LOOKS.each * k + 0.15 // each level slid out (the slide's hit)

// a curve in film time ([t, dB]…) at t, and made a note's own (env: from its time)
const at = (curve, t) => {
  if (t <= curve[0][0]) return curve[0][1]
  for (let i = 1; i < curve.length; i++)
    if (t <= curve[i][0]) {
      const [t1, d1] = curve[i - 1]
      const [t2, d2] = curve[i]
      return d1 + ((d2 - d1) * (t - t1)) / (t2 - t1)
    }
  return curve[curve.length - 1][1]
}
const own = (curve, t0) => curve.map(([t, d]) => [t - t0, d])
// a curve crossfaded (equal power) from one layer to the next over [a, b]: the soft layer's (out) or the loud's (in)
const fade = (curve, a, b, dir) => {
  const ts = [...new Set([...curve.map(([t]) => t), ...[0, 1, 2, 3, 4, 5, 6].map((k) => a + ((b - a) * k) / 6)])].sort((p, q) => p - q)
  return ts.map((t) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)))
    const g = dir === 'out' ? Math.cos((Math.PI / 2) * u) : Math.sin((Math.PI / 2) * u)
    return [t, at(curve, t) + Math.max(-40, 20 * Math.log10(Math.max(g, 1e-3)))]
  })
}

// how loud the strings play through the film (dB on BOW), following the picture's motion: the swell
// under the cuts; the hush; the ground rising; the camera moving in, close; the bloom; the climb into
// the land; light for the levels; the close gathering as the stack folds; the poster at rest
const BOW = -27
const LIFT = 2.5 // dB on every note: the music against the effects as Chords has it
const SWELL = [
  [0, -2.5], [R1, -1.5], [R2, 0], [R2 + 1, 1.5], [HOME - 0.5, 2.5], [HOME - 0.02, 3.5],
  [HOME, -4], [RISEN, -3], [WIND, -2.5], [6.3, -2], [LINES[1], -1.5], [STRANDS, -1], [STRANDS + 0.35, 0.5], [SHINE[0] + 0.1, -1.5], [SHINE[1], -1], [BLOOM - 0.1, 0],
  [BLOOM, 0], [BLOOM + 0.6, -0.5], [III, -2], [IV, -1.5], [V, -1], [LANDS - 0.05, 0], [LANDS, 0.5], [LANDS + 0.5, -2.5], [OPEN + 0.4, -5],
  [AJAR + 0.2, -7], [CLOSE, -7], [CLOSE + 0.45, 0], [POSTER - 0.25, -4], [POSTER, -3], [LOOP - 0.3, -6], [LOOP, -8],
]

export default {
  key: 'draft-c',
  name: 'Landfall',
  buses: [['strings', 'Strings'], ['brass', 'Brass'], ['winds', 'Woodwinds'], ['solo', 'Solo violin'], ['harp', 'Harp'], ['perc', 'Percussion'], ['foley', 'Foley'], ['air', 'Air']],
  // the Aeolian harp's three wires (F, G -26 c, A -53 c as recorded) up 26 c: F, G, A, the wind's
  // fourth, fifth and sixth over C, and the strands' root, ninth and third in F major 9
  harp: 26,
  // the stamp on A flat (the land's root), the swish on D flat (the bloom's root), the book on G flat
  // major 9's G flat, B flat and D flat, the low woosh on the close's G flat in the bass
  tune: { stamp: -14, swish: 47, close: -20, 'low-woosh': 150 },
  music(E) {
    const from = E.length // (the effects' are before)
    const C = closeMoments()
    const play = (inst, note, t, o = {}) => E.push({ inst, note, at: t, ...o })
    // a section's part through its chords ([t, notes]…): a note kept from one chord to the next sounds on
    // (one bow), one that leaves is let go as the next comes, the rest at `until`; at BOW + db, on the
    // curve (SWELL unless said)
    const part = (inst, steps, until, o = {}) => {
      const { db = 0, curve = SWELL, change = 0.3, release = 0.5, layer, attack } = o
      const open = new Map()
      const go = (n, from, to, rel) => E.push({ inst, note: n, at: from, dur: to - from, release: rel, lufs: BOW + db, env: own(curve, from), ...(layer ? { layer } : {}), ...(attack != null ? { attack } : {}) })
      for (const [t, notes] of steps) {
        for (const [n, from] of open)
          if (!notes.includes(n)) {
            go(n, from, t, change)
            open.delete(n)
          }
        for (const n of notes) if (!open.has(n)) open.set(n, t)
      }
      for (const [n, from] of open) go(n, from, until, release)
    }
    // the same, swelling from the soft layer into the loud one over [a, b]
    const swelling = (inst, steps, until, a, b, o = {}) => {
      const curve = o.curve || SWELL
      part(inst, steps, until, { ...o, layer: 1, curve: fade(curve, a, b, 'out') })
      part(inst, steps, until, { ...o, layer: 2, curve: fade(curve, a, b, 'in') })
    }

    // --- the places: tremolo and a roll swelling over E flat, the motif slowed in the top voice, cut dead
    // on the bare ground ---
    const cut = { change: 0.25, release: 0.05 }
    swelling('cello-trem', [[0, ['Bb2', 'Eb3']], [R1, ['Eb3']], [R2 + 1, ['Bb2', 'Eb3']]], HOME, R2, R2 + 1.6, cut)
    swelling('viola-trem', [[0, ['Ab3', 'C4', 'Eb4']], [R1, ['Ab3', 'Db4', 'F4']], [HOME - 0.5, ['G3', 'Db4', 'F4']]], HOME, R2, R2 + 1.6, cut)
    swelling('violin-trem', [[R1, ['Ab4']], [R2, ['Bb4']], [R2 + 1, ['Bb4', 'Bb5']]], HOME, R2 + 0.5, R2 + 1.8, { ...cut, db: -1 })
    swelling('bass', [[0, ['Eb2']]], HOME, R2, R2 + 1.6, { ...cut, db: 1 })
    const roll = [[R2, -22], [R2 + 1.25, -10], [HOME - 0.5, -4], [HOME - 0.02, 0]]
    play('timp-roll', 'Eb3', R2, { layer: 1, lufs: -24, dur: HOME - R2, release: 0.04, env: own(fade(roll, R2 + 0.9, R2 + 1.7, 'out'), R2) })
    play('timp-roll', 'Eb3', R2, { layer: 2, lufs: -24, dur: HOME - R2, release: 0.04, env: own(fade(roll, R2 + 0.9, R2 + 1.7, 'in'), R2) })

    // --- the ground: a hush, C major, each voice a step from where it was; the flute's C; the low C
    // swelling as the ground rises. The wind: open fifths over C (the Aeolian harp's F G A in them) ---
    const rising = [[HOME, -26], [RISEN, -5], [WIND, -4.5], [6.3, -4], [LINES[1], -3], [STRANDS, -1.5]]
    part('bass', [[HOME, ['C2']], [STRANDS, ['F1']], [BLOOM, ['Db2']], [III, ['F1']], [IV, ['Gb1']], [V, ['G1']], [LANDS, ['Ab1']]], AJAR, { db: 1, change: 0.25, release: 0.6, curve: [...rising, ...SWELL.filter(([t]) => t > STRANDS)] })
    part('cello', [[HOME, ['C3']], [WIND, ['G2']], [STRANDS, ['F2']]], BLOOM, { db: -1, change: 0.4, curve: rising })
    part('cello', [[HOME, ['E3']], [WIND, ['D3']], [STRANDS, ['E3']]], BLOOM, { db: -2, change: 0.4 })
    part('viola', [[HOME, ['G3', 'C4', 'E4']], [WIND, ['A3', 'D4', 'G4']], [STRANDS, ['A3', 'C4', 'G4']], [BLOOM, ['Ab3', 'Db4', 'F4']], [III, ['Ab3', 'C4', 'Eb4']], [IV, ['Ab3', 'Db4', 'F4']], [V, ['G3', 'Db4', 'F4']], [LANDS, ['Ab3', 'C4', 'Eb4']]], AJAR, { db: -3, change: 0.3, release: 0.4 })
    part('violin', [[HOME, ['C5']]], WIND + 0.2, { db: -3, release: 0.7 })
    part('flute-long', [[HOME, ['C6']]], WIND + 0.3, { db: -4, release: 0.9, attack: 0.25 })
    // the solo violin: the motif in C as the metal lines come in, reaching E as the eye comes close
    const solo = (n, t, until, vel, o = {}) => play('solo-violin', n, t, { vel, dur: until - t, release: 0.25, ...o })
    solo('G4', LINES[0], LINES[0] + 0.25, 0.48)
    solo('C5', LINES[0] + 0.25, LINES[1], 0.52)
    solo('D5', LINES[1], STRANDS, 0.54)
    solo('E5', STRANDS, SHINE[0], 0.56, { release: 0.6 })

    // --- the strands: F major 9, the violins coming in with the camera; the glints, the motif four times
    // as fast on the harp and glockenspiel (C F G A, the Aeolian harp's notes an octave up) ---
    part('violin', [[STRANDS, ['A4', 'C5']], [SHINE[0], ['A4', 'C5', 'E5']], [BLOOM, ['Ab4', 'C5', 'Eb5']], [IV, ['Ab4', 'Bb4', 'Db5']], [V, ['G4', 'Bb4', 'Db5']], [LANDS, ['Ab4', 'C5']]], AJAR, { db: -3, change: 0.3, release: 0.4 })
    ;['C6', 'F6', 'G6', 'A6'].forEach((n, k) => {
      const t = SHINE[0] + ((SHINE[1] - SHINE[0]) * k) / 3
      play('harp', n, t, { vel: 0.4 + 0.05 * k, dur: BLOOM - t, release: 0.25 })
      play('glock', n, t, { vel: 0.22 + 0.03 * k, dur: BLOOM - t, release: 0.25 })
    })

    // --- the bloom: D flat major 9, the swish its D flat, a harp rolled with it; the motif low and warm
    // on the horns and cellos, a note each time the colour's front passes a tenth ---
    ;['Db2', 'Ab2', 'F3', 'C4', 'Eb4', 'Ab4', 'Db5', 'F5'].forEach((n, k) => play('harp', n, BLOOM + 0.022 * k, { vel: 0.38, dur: III - BLOOM - 0.022 * k, release: 0.35 }))
    const front = glintTimes(V).filter((t) => t > BLOOM && t < III)
    const sung = [BLOOM, ...front.slice(-3)] // A flat on the bloom, then D flat, E flat, F on the front
    ;['Ab2', 'Db3', 'Eb3', 'F3'].forEach((n, k) => {
      const until = k < 3 ? sung[k + 1] : III
      play('cello', n, sung[k], { lufs: BOW, dur: until - sung[k] + 0.02, release: k < 3 ? 0.12 : 0.3, env: own(SWELL, sung[k]) })
      if (k < 3) play('horn', n, sung[k], { vel: 0.46, dur: until - sung[k] + 0.02, release: 0.1, db: 1 })
    })

    // --- the climb: the motif high on the flute and solo violin over a bass rising F, G flat, G; the brass
    // a step at a time; the timpani rolling into the land, A flat, stamped ---
    part('cello', [[III, ['F2']], [IV, ['Gb2']], [V, ['G2']], [LANDS, ['Ab2', 'Eb3']], [AJAR, ['Ab2', 'Db3', 'F3']], [CLOSE, ['Gb2', 'Db3', 'F3']], [POSTER, ['Ab2', 'Eb3']]], LOOP - 0.1, { db: -1, change: 0.25, release: 0.7 })
    const climb = [[III, 0.5], [IV, 0.56], [V, 0.62], [LANDS, 0.74]]
    const brass = (inst, notes, o = {}) =>
      climb.forEach(([t, vel], i) => {
        const n = notes[i]
        if (!n) return
        const last = i === climb.length - 1
        ;[].concat(n).forEach((x) => play(inst, x, t, { vel: vel + (o.vel || 0), dur: last ? 0.3 : climb[i + 1][0] - t + 0.02, release: last ? 0.45 : 0.08, db: o.db || 0 }))
      })
    brass('horn', [['F3', 'Ab3', 'C4'], ['F3', 'Ab3', 'Bb3'], ['F3', 'G3', 'Bb3'], ['Eb3', 'Ab3', 'C4']], { db: -3 })
    brass('trombone', ['Eb3', 'Db3', 'Db3', 'Eb3'], { db: -3 })
    brass('tuba', [null, 'Gb2', 'G2', 'Ab1'], { db: -3 })
    const line = ['Eb5', 'Ab5', 'Bb5', 'C6']
    climb.forEach(([t, vel], i) => {
      const until = i < 3 ? climb[i + 1][0] : LANDS + 0.4
      play('flute-long', line[i], t, { vel: vel, dur: until - t + 0.02, release: i < 3 ? 0.1 : 0.35, db: 3 })
      play('solo-violin', line[i], t, { vel: vel + 0.04, dur: until - t + 0.02, release: i < 3 ? 0.1 : 0.35, db: 3 })
      play('violin-trem', line[i], t, { lufs: BOW - 2, dur: until - t + 0.02, release: i < 3 ? 0.1 : 0.35, env: own(SWELL, t) })
    })
    // and the colour's last passes, a harp rising into the top of the climb
    glintTimes(V).filter((t) => t > IV && t < V).forEach((t, k, all) => play('harp', ['Db5', 'F5', 'Ab5'][k + 3 - all.length], t, { vel: 0.34 + 0.04 * k, dur: V - t, release: 0.2 }))
    const rollUp = [[V, -18], [LANDS - 0.02, 0]]
    play('timp-roll', 'Eb3', V, { layer: 2, lufs: -26, dur: LANDS - V, release: 0.03, env: own(rollUp, V) })
    play('timpani', 'Ab2', LANDS, { vel: 0.78, dur: AJAR + 0.5 - LANDS, release: 0.8 })

    // --- the levels: light (no bass), D flat over the cellos' A flat; a note on each level's slide, a
    // new colour each, rising up the stack ---
    part('viola', [[AJAR, ['Ab3']], [CLOSE, ['Ab3', 'Bb3']], [POSTER, ['G3', 'C4']], [LOOP - 0.5, ['Ab3', 'C4']]], LOOP - 0.1, { db: -2, change: 0.3, release: 0.7 })
    play('harp', 'Eb4', SLIDE(0), { vel: 0.56, dur: CLOSE - SLIDE(0), release: 0.4 }) // the ground
    play('flute', 'Ab4', SLIDE(1), { vel: 0.5, dur: 0.22, release: 0.15 }) // the wind
    play('oboe', 'Bb4', SLIDE(2), { vel: 0.45, dur: 0.22, release: 0.2 }) // the colours
    play('solo-violin', 'C5', SLIDE(3), { vel: 0.46, dur: 0.24, release: 0.25 }) // the strands
    play('glock', 'Eb6', SLIDE(4), { vel: 0.28, dur: LOOP - SLIDE(4), release: 0.4 }) // the light
    // the print: all of them at once
    play('harp', 'F5', SLIDE(5), { vel: 0.5, dur: POSTER - SLIDE(5), release: 0.3 })
    play('glock', 'F6', SLIDE(5), { vel: 0.22, dur: POSTER - SLIDE(5), release: 0.3 })
    play('flute', 'F5', SLIDE(5), { vel: 0.4, dur: 0.3, release: 0.2 })
    play('oboe', 'F5', SLIDE(5), { vel: 0.35, dur: 0.3, release: 0.2 })
    play('solo-violin', 'F5', SLIDE(5), { vel: 0.38, dur: 0.3, release: 0.3 })

    // --- the close: G flat major 9 gathering as the stack folds, the double bass on the low woosh, the
    // book on the chord; the poster: A flat major 9, a harp rolled up, the horn's question ---
    part('violin', [[CLOSE, ['Db5', 'F5']], [POSTER, ['C5', 'Eb5']]], LOOP - 0.1, { db: -4, change: 0.3, release: 0.7, attack: 0.2 })
    play('bass', 'Gb1', C.fast, { lufs: BOW, dur: POSTER - C.fast, release: 0.3, env: own(SWELL, C.fast) })
    play('bass', 'Ab1', POSTER, { lufs: BOW - 1, dur: LOOP - 0.1 - POSTER, release: 0.7, env: own(SWELL, POSTER) })
    ;['Gb3', 'Bb3', 'Db4'].forEach((n) => play('horn', n, CLOSE, { vel: 0.36, attack: 0.25, dur: POSTER - CLOSE, release: 0.4, env: own([[CLOSE, -10], [CLOSE + 0.45, 0], [C.lands, -3], [POSTER, -5]], CLOSE) }))
    ;['Ab1', 'Eb2', 'Ab2', 'Eb3', 'C4', 'Eb4', 'Bb4', 'C5', 'Eb5'].forEach((n, k) => play('harp', n, POSTER + 0.025 * k, { vel: 0.36, dur: LOOP - POSTER - 0.025 * k, release: 0.45 }))
    play('horn', 'Eb3', POSTER + 0.1, { vel: 0.42, dur: 0.24, release: 0.1 })
    play('horn', 'Ab3', POSTER + 0.35, { vel: 0.44, dur: 0.27, release: 0.1 })
    play('horn', 'Bb3', POSTER + 0.6, { vel: 0.44, dur: LOOP - POSTER - 0.6, release: 0.8 })
    for (let i = from; i < E.length; i++) E[i].db = (E[i].db || 0) + LIFT
    return E
  },
}
