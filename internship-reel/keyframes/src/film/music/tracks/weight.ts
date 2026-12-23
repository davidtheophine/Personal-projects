/**
 * Weight: grand, slow, inevitable, proud. Low brass, timpani and low strings in D.
 *
 * The idea: three notes in the horns, up a fifth and down a third, D A F (1 5 ♭3), stated once, low and in unison,
 * at 7.70. At Mint's mark (14.40) the brass state it whole, an octave higher in the trumpets over the horns, as
 * D A F♯: the same three notes with the third raised, the minor turned resolute.
 *
 * The pulse is a heartbeat: a felt bass drum with a short bass and cello note in octaves, one stroke on every cut, so
 * the tempo map is the cuts themselves. 63 → 75 BPM over the first five shots (each about 5 % quicker), back to 63
 * at the motif, quickening on through the long shot (a stroke at its middle, 86) and into the build (109 → 133),
 * 92 over the breath, then 95 across the landing. Every cut 3.40 … 14.40 is a stroke.
 *
 * The harmony, open fifths and octaves, changing only on the structural cuts: a bass that falls by thirds through
 * the montage and climbs by step into the landing. D (3.40), G (7.70), B♭ (9.55), C (11.80, the build), D major
 * (14.40), G over the D (16.30), D in octaves (16.90).
 */
import type { Piece } from "../../film"
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"
import { grid } from "../write"

// --- the film's times (from the scenes; these are only the fallbacks) ---
const MONTAGE = [3.4, 4.35, 5.25, 6.1, 6.9, 7.7, 8.65, 9.55, 10.4, 11.8, 12.35, 12.85, 13.3, 13.75, 14.4]

type Times = { cuts: number[]; land: number; lockup: number; end: number; second: number }
function timesOf(f: FilmTimes): Times {
  const c = f.cuts.filter((t) => t >= 3.39 && t <= 14.41)
  const cuts = c.length === MONTAGE.length ? c : MONTAGE
  const land = cuts[cuts.length - 1]
  const lockup = f.cue("c-mint-lockup")?.from ?? 16.3
  const end = f.cuts.find((t) => t > lockup + 0.2) ?? 16.9
  return { cuts, land, lockup, end, second: f.cue("c-open-second")?.from ?? 1.9 }
}

/** the heartbeats: beat 0 the entrance (3.40), one on every cut, one more in the long shot's middle (beat 9), the
    landing (beat 15), two more to the lockup (beat 18) and the last hit (beat 19) */
function tempoOf(T: Times) {
  const c = T.cuts
  const step = (T.lockup - T.land) / 3
  const beats = [...c.slice(0, 9), (c[8] + c[9]) / 2, ...c.slice(9, 14), T.land, T.land + step, T.land + 2 * step, T.lockup, T.end]
  return grid(beats.map((t, i) => [i, t] as [number, number]))
}

// --- a little life: the same every render ---
let seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const vary = (v: number, d = 0.04) => Math.round((v + (rnd() * 2 - 1) * d) * 1000) / 1000

function music(f: FilmTimes): MusicEvent[] {
  seed = 11
  const T = timesOf(f)
  const g = tempoOf(T)
  const ev: MusicEvent[] = []
  const add = (e: MusicEvent) => ev.push(e)
  const B = (b: number) => g.at(b)
  const land = B(15)
  const off = B(14.5) // the brass let go an eighth after the last fast cut: the breath

  // --- the open: a low D, pp, and a bowed cymbal breathing in, cut just before the entrance ---
  add({ at: 0.3, inst: "bass", note: "D2", vel: 0.3, db: -8, dur: B(0) - 0.3, attack: 1.6, release: 0.4, env: [[0, -2], [2.6, 0]] })
  add({ at: B(0) - 0.14, key: "bowed", lufs: -44, dur: 0, release: 0.1, pan: 0.32, send: 0.5 })

  // --- 3.40, the entrance: the low brass on D in octaves, the timpani, the bass drum ---
  const e = B(0)
  for (const [inst, note, vel] of [["tuba", "D2", 0.82], ["trombone", "D2", 0.86], ["trombone", "D3", 0.84], ["horn", "D3", 0.8]] as const)
    add({ at: e, inst, note, vel: vary(vel, 0.02), dur: 0.5, release: 0.55, attack: 0.01 })
  add({ at: e, inst: "timpani", note: "D3", vel: 0.78, dur: 1.4, release: 1, pan: -0.16 })
  add({ at: e, key: "drum-5", lufs: -28, pan: 0.12, send: 0.4 })
  // the horns hold out of it, soft: the D, then the fifth above it from the next cut
  add({ at: e, inst: "horn", note: "D3", vel: 0.3, attack: 0.9, dur: B(5) - e - 0.05, release: 0.6, env: [[0, -3], [3.5, 0]] })
  add({ at: B(1), inst: "horn", note: "A3", vel: 0.28, attack: 0.7, dur: B(5) - B(1) - 0.05, release: 0.6, pan: -0.36, env: [[0, -4], [2.8, 0]] })

  // --- the heartbeat: on every stroke from 3.40 to the long shot's middle, quiet at first ---
  const root = (b: number) => (b < 5 ? ["D2", "D3"] : b < 7 ? ["G1", "G2"] : ["A#1", "A#2"])
  for (let b = 0; b <= 9; b++) {
    const t = B(b)
    const [lo, hi] = root(b)
    const v = 0.4 + 0.022 * b
    add({ at: t, inst: "bass", note: lo, vel: vary(v, 0.03), dur: 0.34, attack: 0.005, release: 0.35 })
    add({ at: t, inst: "cello", note: hi, vel: vary(v - 0.08, 0.03), dur: 0.3, attack: 0.005, release: 0.3 })
    if (b > 0) add({ at: t, key: "drum-3", lufs: vary(-37.5 + 0.65 * b, 0.4), pan: 0.12, send: 0.4 })
  }

  // --- 7.70: the trombones in octaves under the horns' motif (G, then B♭ at 9.55) ---
  add({ at: B(5), inst: "trombone", note: "G2", vel: 0.44, attack: 0.08, dur: B(7) - B(5) - 0.05, release: 0.5, env: [[0, 0], [1.6, -2]] })
  add({ at: B(5), inst: "trombone", note: "G3", vel: 0.42, attack: 0.08, dur: B(7) - B(5) - 0.05, release: 0.5, env: [[0, 0], [1.6, -2]] })
  add({ at: B(7), inst: "trombone", note: "A#2", vel: 0.47, attack: 0.08, dur: B(10) - B(7) - 0.08, release: 0.45, env: [[0, 0], [2.0, -1]] })
  add({ at: B(7), inst: "trombone", note: "A#3", vel: 0.45, attack: 0.08, dur: B(10) - B(7) - 0.08, release: 0.45, env: [[0, 0], [2.0, -1]] })
  // the motif, low, in unison: D (7.70) A (8.65) F (9.55), the F held into the B♭ as its fifth
  add({ at: B(5), inst: "horn", note: "D3", vel: 0.6, attack: 0.03, dur: B(6) - B(5) - 0.06, release: 0.4, pan: -0.32 })
  add({ at: B(6), inst: "horn", note: "A3", vel: 0.64, attack: 0.03, dur: B(7) - B(6) - 0.06, release: 0.4, pan: -0.32 })
  add({ at: B(7), inst: "horn", note: "F3", vel: 0.62, attack: 0.03, dur: B(10) - B(7) - 0.12, release: 0.5, pan: -0.32, env: [[0, 0], [0.8, -2.5], [2.1, -6]] })

  // --- the build, 11.80: C in octaves and fifths, the tuba under it, growing to the breath; the timpani on each
  // accelerating cut. Each note twice: the soft take fading as the loud one grows (a real crescendo, not a fader) ---
  const b0 = B(10)
  const long = off - b0
  for (const [inst, note] of [["tuba", "C2"], ["trombone", "C3"], ["trombone", "G3"], ["horn", "G3"], ["horn", "C4"]] as const) {
    const db = inst === "tuba" ? 4 : 0 // (the tuba under the build: its root felt)
    add({ at: b0, inst, note, vel: vary(0.42, 0.02), db, attack: 0.06, dur: long, release: 0.12, env: [[0, 0], [1.0, 1], [1.7, -5], [long, -14]] })
    add({ at: b0, inst, note, vel: vary(0.9, 0.02), db, attack: 0.06, dur: long, release: 0.12, env: [[0, -28], [0.9, -17], [1.6, -10], [long - 0.1, -5]] })
  }
  for (let b = 10; b <= 14; b++) {
    const k = b - 10
    add({ at: B(b), inst: "timpani", note: "C3", vel: vary(0.55 + 0.055 * k, 0.015), dur: 0.32, release: 0.4, pan: -0.16 })
    add({ at: B(b), key: "drum-5", lufs: -35.5 + 1.1 * k, pan: 0.12, send: 0.4 })
  }
  // the breath: only the roll and the cymbal rise into the landing
  add({ at: off - 0.05, inst: "timp-roll", note: "D3", vel: 0.85, attack: 0.1, dur: land - off + 0.03, release: 0.03, pan: -0.16, env: [[0, -26], [0.2, -12], [land - off + 0.03, -1]] })
  add({ at: land, key: "swell-short", lufs: -32, pan: 0.25, send: 0.4 })

  // --- 14.40, the landing: D major in the trombones over the tuba; the motif whole, D A F♯, the trumpets an octave
  // over the horns; the timpani, the big bass drum, the gong; the heartbeat under it, soft ---
  const lock = T.lockup
  add({ at: land, inst: "tuba", note: "D2", vel: 0.95, db: 3, dur: T.end - land - 0.08, release: 0.12, env: [[0, 0], [1.0, -2], [lock - land - 0.1, -4], [lock - land + 0.05, -2], [T.end - land, -3]] })
  for (const [note, pan] of [["D3", 0.18], ["F#3", 0.26], ["A3", 0.34]] as const)
    add({ at: land, inst: "trombone", note, vel: vary(0.94, 0.02), dur: lock - land - 0.05, release: 0.3, pan, env: [[0, 0], [1.0, -1.5], [1.8, -2.5]] })
  const motif = ["D", "A", "F#"]
  motif.forEach((n, i) => {
    const t = B(15 + i)
    const d = B(16 + i) - t - (i === 2 ? 0.05 : 0.04)
    add({ at: t, inst: "trumpet", note: `${n}4`, vel: vary(0.9, 0.02), attack: 0.02, dur: d, release: 0.3, pan: 0.04 })
    add({ at: t, inst: "horn", note: `${n}3`, vel: vary(0.88, 0.02), attack: 0.02, dur: d, release: 0.35, pan: -0.32 })
  })
  add({ at: land, inst: "timpani", note: "D3", vel: 0.9, dur: lock - land - 0.1, release: 1, pan: -0.16 })
  add({ at: land, key: "drum-7", lufs: -27, pan: 0.12, send: 0.45 })
  add({ at: land, key: "gong", lufs: -29, hp: 90, pan: -0.24, send: 0.5, dur: 2.5, release: 0.4, env: [[0, 0], [1.5, -4], [2.5, -12]] })
  for (const b of [16, 17]) add({ at: B(b), key: "drum-3", lufs: -35, pan: 0.12, send: 0.4 })

  // --- 16.30, the lockup: a higher chord, G over the D (the F♯ rising to G, the A to B) ---
  const top = T.end - lock - 0.08
  for (const [inst, note, pan] of [["trombone", "D3", 0.18], ["trombone", "G3", 0.26], ["trombone", "B3", 0.34], ["horn", "G3", -0.36], ["horn", "D4", -0.28], ["trumpet", "G4", 0.0], ["trumpet", "B4", 0.08]] as const)
    add({ at: lock, inst, note, vel: vary(0.8, 0.02), db: -1.5, attack: 0.03, dur: top, release: 0.12, pan })
  add({ at: lock, inst: "timpani", note: "D3", vel: 0.72, dur: 0.4, release: 0.3, pan: -0.16 })
  add({ at: lock, key: "drum-5", lufs: -32, pan: 0.12, send: 0.4 })

  // --- 16.90, one clean last hit: D in octaves, short, ringing out in the hall, gone by 17.4 ---
  const end = T.end
  for (const [inst, note, pan] of [["tuba", "D2", 0.34], ["trombone", "D2", 0.22], ["trombone", "D3", 0.3], ["horn", "D3", -0.34], ["horn", "D4", -0.28], ["trumpet", "D4", 0.04]] as const)
    add({ at: end, inst, note, vel: vary(0.9, 0.02), attack: 0.01, dur: 0.16, release: 0.28, pan, send: 0.22 })
  add({ at: end, inst: "timpani", note: "D3", vel: 0.82, dur: 0.22, release: 0.25, pan: -0.16, send: 0.22 })
  add({ at: end, key: "drum-7", lufs: -30, pan: 0.12, send: 0.25, dur: 0.25, release: 0.25 })

  return ev
}

function sections(f: FilmTimes): Piece[] {
  const T = timesOf(f)
  const g = tempoOf(T)
  return [
    { id: "m-weight-open", from: 0, to: g.at(0), label: "Low D", detail: "a held low D in the basses, pp, and a bowed cymbal breathing in" },
    { id: "m-weight-heartbeat", from: g.at(0), to: g.at(10), label: "Heartbeat", detail: "brass and timpani on D, then a bass drum and low strings on every cut under held horns and trombones; the motif at 7.70" },
    { id: "m-weight-build", from: g.at(10), to: T.land, label: "Build", detail: "C in the brass growing, the timpani on each accelerating cut, a breath, a roll" },
    { id: "m-weight-landing", from: T.land, to: T.end + 0.5, label: "Landing", detail: "D major with the motif high in the brass, the gong; G over D at 16.30; a last D at 16.90" },
  ]
}

export const WEIGHT: Track = {
  key: "weight",
  name: "Weight",
  mood: "Low brass, timpani and a heartbeat in D minor, slow and proud, landing in D major",
  buses: [
    ["strings", "Low strings"],
    ["brass", "Brass"],
    ["perc", "Timpani and drums"],
  ],
  span: [0, 17],
  sections,
  music,
}
