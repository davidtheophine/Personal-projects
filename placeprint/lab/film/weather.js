// The film's second track, Weather: woodwinds and brass, the timpani and a log drum, in C minor and in
// three (a bar of three beats is a second and a half at the film's 120 BPM, so the loop is eleven of
// them), on the film's own cues (cues.js), with the same sounds as Chords (score.js sfx). Every note a
// recording (VSCO 2 CE): no synthesis, nothing licensed. It doesn't play the cuts (the paper does that):
// it moves in its own time under them, and only the story's turns are its own.
//
// The places are the weather turning: the clarinet's figure in eighths, six to a bar, over the bassoon
// going down to A flat and up to B flat (i, VI, VII), the log drum on the bar; the flute catches it a
// sixteenth late in the third bar, the horns swell, the timpani roll, and the cut to the bare ground lands
// on a bare fifth, C and G (neither minor nor major), the brass and a struck drum. The wind holds it open
// in fourths (F, B flat, E flat over C: its wires, the Aeolian harp, tuned in with them). The figure
// comes back on A flat as the strands come, and the muted trumpet sings over it (G, C, B flat, G); the
// strands shine on a triangle rolled; laid in colour, it blooms on E flat, the horns swelling. The colour
// climbs A flat, B flat, C with its fourth (VI, VII, I), the trumpet going up G, C, D under the flute an
// octave higher, the timpani rolling into the land, which is C major: the fourth falls to the third (the
// minor gone), and the trumpet's E is the land's own note. The levels are the figure in the major, on the
// flute, the pointer's run in its eighths; the close falls to A flat, and the poster rings on it, the
// trumpet's G and C leading into the loop's start, C minor again (VI to i).
//
// Each event is sound.js's: at (s: where its hit lands), and a note (inst, note, vel) or a recording
// (key, lufs), with how it's shaped.
import { CLOSE, HOME, LOOP, OPEN, POSTER, STORY } from './script.js'
import { BLOOM, III, IV, LANDS, S16, STRANDS, T, V, WIND, grid } from './cues.js'
import { midiOf } from './sounds.js'

const BAR = 1.5 // a bar of three
const E8 = 0.25 // an eighth

// the figure: an eighth each, six to a bar, the notes of the chord it's on at each (and in the major, the
// flute's, an octave up)
const FIGURE = {
  Cm: ['C4', 'G4', 'D5', 'Eb5', 'D5', 'G4'], // C minor, its ninth
  Ab: ['C4', 'Ab4', 'Eb5', 'G5', 'Eb5', 'Ab4'], // A flat, its seventh
  AbLow: ['Ab3', 'Eb4', 'C5', 'Eb5', 'C5', 'Eb4'], // A flat from under it (the trumpet's G over it, a seventh, not a second)
  Bb: ['D4', 'Bb4', 'D5', 'F5', 'D5', 'Bb4'],
  Eb: ['Eb4', 'Bb4', 'F5', 'G5', 'F5', 'Bb4'], // E flat, its ninth
  Csus: ['C4', 'G4', 'D5', 'F5', 'D5', 'G4'], // C with its fourth (and ninth)
  C: ['C5', 'G5', 'D6', 'E6', 'D6', 'G5'], // the first bar's, in the major
  F: ['C5', 'A5', 'E6', 'G6', 'E6', 'A5'], // F over C, its seventh
}
// the colour's climb, brass: each chord tongued, louder as it goes (vel), into the land
const CLIMB = [
  [III, { tuba: ['Ab1'], trombone: ['Ab2', 'Eb3'], horn: ['Eb3', 'Ab3', 'C4'] }, 0.48], // A flat
  [IV, { tuba: ['Bb1'], trombone: ['Bb2', 'F3'], horn: ['F3', 'Bb3', 'D4'] }, 0.54], // B flat
  [V, { tuba: ['C2'], trombone: ['C3', 'G3'], horn: ['F3', 'C4', 'D4'] }, 0.6], // C, its fourth held
  [LANDS, { tuba: ['C2'], trombone: ['G2', 'C3'], horn: ['E3', 'G3', 'C4'] }, 0.68], // C: the fourth to the third
]
// the trumpet's line (and the flute's, an octave up) up the climb
const LINE = new Map([[III, 'G4'], [IV, 'C5'], [V, 'D5'], [LANDS, 'E5']])
// how loud each passage is played (dB, from its start: a note takes its own's), set so the paper and the
// air sit in it as they do in Chords (the loudness sheet each export prints)
const LIFT = [[0, 4.8], [HOME, 2.3], [WIND, 4.3], [BLOOM, 5.3], [III, 1.8], [LANDS, -1.2], [OPEN, 5.8], [CLOSE, 3.3]]
const liftAt = (t) => LIFT.filter(([from]) => from <= t + 1e-6).pop()[1]

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const up = (note, semis) => {
  const m = midiOf(note) + semis
  return `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`
}
// a swell: an envelope rising from `from` dB to its full level over `over` s, even in dB (from `at`)
const swell = (over, from = -24, at = 0, steps = 8) => [...Array(steps + 1)].map((_, k) => [at + (over * k) / steps, from * (1 - k / steps)])

// (each note played as a player would: a few ms either way, a little louder or softer; the same each render)
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Weather's music, onto E */
export function weather(E) {
  if (Math.abs(LOOP / BAR - Math.round(LOOP / BAR)) > 1e-6) throw new Error(`Weather is in bars of ${BAR} s: the loop (${LOOP} s) isn't a whole number of them`)
  const R = rng(20261219)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  // a note (or a chord of them); `tight`: exactly on its time (a cue's)
  const play = (inst, notes, at, vel, o = {}) => {
    const { tight = false, ...rest } = o
    ;[].concat(notes).forEach((n) =>
      E.push({ inst, note: n, at: at + (tight ? 0 : (R() - 0.5) * 0.008), vel: clamp(vel + (R() - 0.5) * 0.05, 0.05, 1), db: liftAt(at), ...rest }),
    )
  }
  const sound = (key, at, lufs, o = {}) => E.push({ key, at, lufs: lufs + liftAt(at), bus: 'perc', send: 0.35, pan: 0.2, ...o })
  const nextBar = (t) => Math.ceil(t / BAR - 1e-6) * BAR
  // the figure, on `inst`, in eighths from a to b (b not), on the chords as they come ([from, name]...),
  // its vel at each (t, its place in the bar), up `octave` octaves
  const figure = (inst, a, b, chords, vel, o = {}) => {
    for (let t = Math.ceil(a / E8 - 1e-6) * E8; t < b - 1e-6; t += E8) {
      const name = chords.filter(([at]) => at <= t + 1e-6).pop()[1]
      const k = Math.round(t / E8) % 6
      const { shift = 0, late = 0, ...rest } = o
      play(inst, up(FIGURE[name][k], shift), t + late, vel(t, k), rest)
    }
  }
  const accent = (k) => (k === 0 ? 0.08 : k === 3 ? 0.04 : 0)

  // --- the places: the figure on C minor, A flat, B flat, a bar each, the bassoon under it ---
  const PLACES = [[0, 'Cm'], [BAR, 'Ab'], [2 * BAR, 'Bb']]
  figure('clarinet', 0, HOME, PLACES, (t, k) => 0.36 + (0.16 * t) / HOME + accent(k))
  // the flute, a sixteenth behind it an octave up, in the last bar
  figure('flute', 2 * BAR, HOME, PLACES, (t) => 0.28 + (0.12 * (t - 2 * BAR)) / BAR, { shift: 12, late: S16 })
  ;[['C3', 0.4], ['Ab2', 0.44], ['Bb2', 0.5]].forEach(([n, v], i) => play('bassoon', n, i * BAR, v, { dur: BAR - 0.06, release: 0.18 }))
  // the log drum on the bar (in the last, on the beat, its pickup into the cut on the sixteenth before)
  ;[[0, 0.38], [BAR, 0.42], [2 * BAR, 0.48], [2 * BAR + 0.5, 0.4], [2 * BAR + 1, 0.46], [HOME - S16, 0.36]].forEach(([t, v]) => play('logdrum', 'C3', t, v))
  // the horns swell through the last bar, the timpani roll its last two beats, into the cut
  play('horn', ['D3', 'F3', 'Bb3'], 2 * BAR, 0.5, { attack: 0.3, env: swell(HOME - 2 * BAR, -20), dur: HOME - 2 * BAR - 0.03, release: 0.1 })
  play('timp-roll', 'C3', HOME - 1, 0.7, { env: swell(1, -22), dur: HOME - (HOME - 1) - 0.02, release: 0.04, tight: true })

  // --- the ground: a bare fifth, the brass and a struck drum, held into the wind's chord as it falls away ---
  const ring = WIND - HOME + 0.35
  const away = [[0, 0], [0.5, -2], [ring, -7]]
  play('tuba', 'C2', HOME, 0.64, { dur: ring, release: 0.9, env: away, tight: true })
  play('trombone', ['G2', 'C3'], HOME, 0.6, { dur: ring, release: 0.9, env: away, tight: true })
  play('horn', ['G3', 'C4'], HOME, 0.62, { dur: ring, release: 0.9, env: away, tight: true })
  play('timpani', 'C3', HOME, 0.82, { tight: true })

  // --- the wind: fourths, F, B flat, E flat over C, held open (its wires, the harp, in them) ---
  const air = STRANDS - WIND
  play('bassoon', 'C3', WIND, 0.24, { attack: 0.4, dur: air, release: 0.5 }) // (soft: its own fifth overtone is an E)
  play('clarinet-long', 'F4', WIND, 0.34, { attack: 0.5, dur: air, release: 0.5 })
  play('flute-long', 'Bb4', WIND, 0.32, { attack: 0.6, dur: air, release: 0.5 })
  play('flute-long', 'Eb5', WIND + 0.75, 0.46, { attack: 0.5, dur: air - 0.75, release: 0.6 })

  // --- the strands: the figure again on A flat, the trumpet over it; laid, it blooms on E flat; then the
  // climb, A flat, B flat, C with its fourth, into the land ---
  const STORYC = [[STRANDS, 'AbLow'], [BLOOM, 'Eb'], [III, 'AbLow'], [IV, 'Bb'], [V, 'Csus']]
  figure('clarinet', STRANDS, LANDS, STORYC, (t, k) => {
    const u = clamp((t - STRANDS) / (LANDS - STRANDS), 0, 1)
    return 0.3 + 0.24 * u * u + accent(k)
  })
  play('bassoon', 'Ab2', STRANDS, 0.34, { attack: 0.1, dur: BLOOM - STRANDS, release: 0.3 })
  // the trumpet's song, from the strands' first bar: G, C, B flat, G (held into the bloom)
  const sing = nextBar(STRANDS)
  ;[['G4', 0, 0.75, 0.46], ['C5', 0.75, 0.25, 0.5], ['Bb4', 1, 0.5, 0.48], ['G4', 1.5, III - sing - 1.5 - 0.1, 0.46]].forEach(([n, at, d, v]) =>
    play('trumpet', n, sing + at, v, { dur: d + 0.03, release: at === 1.5 ? 0.35 : 0.08 }),
  )
  // the shine: a triangle rolled up to it, let go as it passes
  const [shineFrom, shineTop] = STORY.shine.up.map(T)
  sound('tri-roll', shineFrom, -38, { env: swell(shineTop - shineFrom, -18), dur: shineTop - shineFrom, release: 0.6, send: 0.45, pan: 0.24 })
  // laid, in colour: E flat, its ninth; the horns swell in, the flute over them
  const bloom = III - BLOOM
  play('horn', ['G3', 'Bb3', 'D4'], BLOOM, 0.46, { attack: 0.25, env: swell(0.7, -14), dur: bloom, release: 0.25 })
  play('flute-long', 'D6', BLOOM, 0.34, { attack: 0.4, dur: bloom, release: 0.35 })
  play('tuba', 'Eb2', BLOOM, 0.4, { attack: 0.08, dur: bloom, release: 0.2 })
  play('bassoon', 'Bb2', BLOOM, 0.34, { dur: bloom, release: 0.2 })
  play('timpani', 'Eb3', BLOOM, 0.42, { tight: true })
  sound('tri-2', BLOOM, -35, { send: 0.45 })
  // the climb, the trumpet's line up it (the flute an octave over), the timpani rolling into the land
  CLIMB.forEach(([t, parts, vel], i) => {
    const last = i === CLIMB.length - 1
    const d = last ? 1.1 : CLIMB[i + 1][0] - t + 0.015 // (each let go as the next speaks)
    const release = last ? 0.9 : 0.09
    for (const [inst, notes] of Object.entries(parts)) play(inst, notes, t, vel, { dur: d, release, tight: last })
    play('trumpet', LINE.get(t), t, vel + 0.02, { dur: d, release, tight: last })
    play('flute-long', up(LINE.get(t), 12), t, vel - 0.12, { dur: d, release, tight: last })
  })
  play('timp-roll', 'C3', V, 0.72, { env: swell(LANDS - V, -20), dur: LANDS - V - 0.02, release: 0.04, tight: true })

  // --- the land: C major, pressed into the print (the clarinet on its fifth, a drum, the triangle) ---
  play('clarinet-long', 'G4', LANDS, 0.5, { dur: 1.1, release: 0.9, tight: true })
  play('timpani', 'C3', LANDS, 0.8, { tight: true })
  sound('tri-3', LANDS, -32, { send: 0.45 })

  // --- the levels: the figure in the major, on the flute (C, then F over C), the clarinets holding its
  // thirds, the bassoon on C, the horns soft under the F ---
  const LEVELS = [[LANDS, 'C'], [nextBar(LANDS + 0.01), 'F']]
  figure('flute', grid(OPEN + 0.2), CLOSE, LEVELS, (t, k) => 0.34 + accent(k) * 0.75)
  play('clarinet-long', ['E4', 'G4'], grid(OPEN + 0.2), 0.27, { attack: 0.3, dur: LEVELS[1][0] - grid(OPEN + 0.2), release: 0.3 })
  play('clarinet-long', ['F4', 'A4'], LEVELS[1][0], 0.27, { attack: 0.15, dur: CLOSE - LEVELS[1][0], release: 0.3 })
  play('bassoon', 'C3', LEVELS[1][0], 0.28, { attack: 0.1, dur: CLOSE - LEVELS[1][0], release: 0.3 })
  play('horn', ['F3', 'A3', 'C4'], LEVELS[1][0], 0.3, { attack: 0.3, dur: CLOSE - LEVELS[1][0], release: 0.25 })

  // --- the close falls to A flat, and the poster rings on it, the flute on its ninth; the trumpet's G and
  // C lead into the loop's start ---
  const held = LOOP - CLOSE - 0.1
  play('horn', ['Eb3', 'Ab3', 'C4'], CLOSE, 0.36, { attack: 0.12, dur: held, release: 0.55 })
  play('tuba', 'Ab1', CLOSE, 0.36, { attack: 0.08, dur: held, release: 0.5 })
  play('clarinet-long', 'G4', CLOSE, 0.28, { attack: 0.2, dur: held, release: 0.5 })
  play('flute-long', 'Bb5', POSTER, 0.3, { attack: 0.5, dur: LOOP - POSTER - 0.1, release: 0.55 })
  const call = Math.ceil(POSTER / 0.5 - 1e-6) * 0.5 // (its first beat)
  play('trumpet', 'G4', call, 0.42, { dur: 0.78, release: 0.08 })
  play('trumpet', 'C5', call + 0.75, 0.44, { dur: 0.6, release: 0.4 })
  return E
}
