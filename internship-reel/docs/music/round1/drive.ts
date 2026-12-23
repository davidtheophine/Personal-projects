/**
 * Drive: bright, driving and confident, a pop record played by real players. D major, 4/4 at about 128 BPM.
 *
 * The hook (eight notes and a landing, the tresillo then a turn): 1 5 3 | 4 3 2 1 2 | 5, D A F# G F# E D E, landing
 * on A. The open states it slowly (its head under the first line, its tail under the second, its A on 3.40); the
 * montage plays it in piano octaves, displaced like a singer's phrase so each phrase starts on a cut (7.70, 8.65); the
 * lift turns its head Lydian (E B G#, rising to A on 10.40); 14.40 states it whole, piano octaves and glockenspiel,
 * its last note lifted to B over E/D for the lockup (16.30), and D for the button (16.90).
 *
 * The tempo map: the montage's 16ths at about 128, each cut pinned to the 16th it falls on (0 8 16 23 30 37 45 53 60
 * 72 from 3.40: beats 1 and 3, then 1, 2a, 4&, then phrase starts on 2e and 4e, the lift on 2e, 10.40 on 4, 11.80 on 3),
 * each pin let off up to 8 ms of its cut so the tempo stays within 125–132, a smooth curve (monotone cubic) through
 * them so it never steps, and every note on a cut put exactly on it. The open accelerates into it (112 → 120 → 127).
 * The fill (11.80–14.40) is stop-time: hits on each accelerating cut, no pulse to bend, a snare roll into the landing.
 * The landing bar at 126, the last beat broadening into the button.
 *
 * The harmony: a bass that rises under the montage (D, F#m7, Gmaj9, A, Bm7), falls (Bm7/A, Gmaj7, Em7), brightens Em7
 * to E/G# for the lift (G to G#, the track's colour), climbs E F# G G# A through the fill and lands on D; D G D/F#
 * Asus4 under the hook, E/D (Lydian) under the lockup, D the button.
 *
 * Ensemble: upright piano (chords in 8ths, then the hook in octaves), pizzicato bass owning the low end, cello and
 * violin pizzicato hocketing 16ths, the drum kit, a string pad from the lift (tremolo in the fill), glockenspiel on
 * accents only, timpani and a concert bass drum on the structural hits, a suspended-cymbal swell into 14.40.
 */
import type { Piece } from "../../film"
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"

// --- the film's times (read from the scenes; these are the fallbacks) ---
const MONTAGE = [3.4, 4.35, 5.25, 6.1, 6.9, 7.7, 8.65, 9.55, 10.4, 11.8, 12.35, 12.85, 13.3, 13.75, 14.4]
/** the montage's cuts up to 11.80 as beats from 3.40 (their 16ths / 4), and how far each pin is let off its cut (s) */
const BEAT = [0, 2, 4, 5.75, 7.5, 9.25, 11.25, 13.25, 15, 18]
const SLACK = [0.0078, -0.008, 0.008, -0.008, 0.0037, 0.008, -0.008, 0.008, -0.008, -0.0042]

type Times = { cuts: number[]; first: number; second: number; lockup: number; end: number; touches: number[] }
function timesOf(f: FilmTimes): Times {
  const c = f.cuts.filter((t) => t >= 3.39 && t <= 14.41)
  const cuts = c.length === MONTAGE.length ? c : MONTAGE
  const at = (id: string, d: number) => f.cue(id)?.from ?? d
  const end = f.cuts.find((t) => t > cuts[cuts.length - 1] + 1.5) ?? 16.9
  // the interactions' moments in the montage (the effects play a fingertip there): the kit's hats give them room
  const touches = f.cues.filter((q) => q.from > 3.5 && q.from < 14 && !/^c-(open|mint)/.test(q.id) && !cuts.some((c) => Math.abs(c - q.from) < 0.02)).map((q) => q.from)
  return { cuts, first: at("c-open-first", 0.3), second: at("c-open-second", 1.9), lockup: at("c-mint-lockup", 16.3), end, touches }
}

/** a monotone cubic (PCHIP) through (x, y): a smooth tempo that never steps; straight on past its ends */
function pchip(xs: number[], ys: number[]) {
  const n = xs.length
  const h = xs.slice(1).map((x, i) => x - xs[i])
  const d = h.map((hi, i) => (ys[i + 1] - ys[i]) / hi)
  const m = xs.map((_, i) => {
    if (i === 0) return d[0]
    if (i === n - 1) return d[n - 2]
    const w1 = 2 * h[i] + h[i - 1]
    const w2 = h[i] + 2 * h[i - 1]
    return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
  })
  return (x: number) => {
    if (x <= xs[0]) return ys[0] + (x - xs[0]) * m[0]
    if (x >= xs[n - 1]) return ys[n - 1] + (x - xs[n - 1]) * m[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i]
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]
  }
}

// --- the chords: [beat it starts, its piano voicing (bars 1–2, both hands), its pizz motor (cello 8ths, violin e/a)] ---
type Chord = { from: number; comp: string[]; lh: string[]; cello: [string, string]; vln: [string, string] }
const CHORDS: Chord[] = [
  { from: -99, comp: ["A3", "D4", "E4", "F#4"], lh: ["D3", "A3"], cello: ["D3", "A3"], vln: ["A4", "F#5"] }, // Dadd9
  { from: 2, comp: ["A3", "C#4", "E4", "F#4"], lh: ["F#3", "C#4"], cello: ["F#3", "C#4"], vln: ["A4", "E5"] }, // F#m7
  { from: 4, comp: ["A3", "B3", "D4", "F#4"], lh: ["D3", "B3"], cello: ["D3", "B3"], vln: ["B4", "F#5"] }, // Gmaj9
  { from: 5.75, comp: ["A3", "C#4", "E4", "A4"], lh: ["E3", "C#4"], cello: ["E3", "A3"], vln: ["C#5", "E5"] }, // A
  { from: 7.5, comp: ["A3", "B3", "D4", "F#4"], lh: ["F#3", "D4"], cello: ["B2", "F#3"], vln: ["B4", "F#5"] }, // Bm7
  { from: 10, comp: ["G3", "B3", "D4", "F#4"], lh: ["D3", "B3"], cello: ["D3", "B3"], vln: ["B4", "F#5"] }, // Gmaj7
  { from: 12, comp: ["G3", "B3", "D4", "E4"], lh: ["G3", "D4"], cello: ["E3", "B3"], vln: ["B4", "G5"] }, // Em7
  { from: 13.25, comp: ["G#3", "B3", "E4", "G#4"], lh: ["G#3", "E4"], cello: ["E3", "B3"], vln: ["B4", "G#5"] }, // E/G# (the lift)
  { from: 15, comp: ["G3", "A3", "D4", "E4"], lh: ["G3", "D4"], cello: ["A3", "E4"], vln: ["D5", "E5"] }, // A7sus4
  { from: 16.5, comp: ["G3", "A3", "C#4", "E4"], lh: ["G3", "C#4"], cello: ["A3", "E4"], vln: ["C#5", "E5"] }, // A7
  { from: 24, comp: ["A3", "D4", "F#4"], lh: ["D3", "A3"], cello: ["D3", "A3"], vln: ["A4", "F#5"] }, // D (the landing)
  { from: 26, comp: ["B3", "D4", "G4"], lh: ["D3", "B3"], cello: ["G3", "D4"], vln: ["B4", "G5"] }, // G
  { from: 27, comp: ["A3", "D4", "F#4"], lh: ["D3", "A3"], cello: ["F#3", "D4"], vln: ["A4", "F#5"] }, // D/F#
  { from: 27.5, comp: ["A3", "D4", "E4"], lh: ["E3", "A3"], cello: ["A3", "E4"], vln: ["D5", "E5"] }, // Asus4
  { from: 28, comp: ["B3", "E4", "G#4"], lh: ["E3", "B3"], cello: ["D3", "B3"], vln: ["B4", "G#5"] }, // E/D (the lockup)
]
const chordAt = (b: number) => [...CHORDS].reverse().find((c) => b >= c.from - 1e-6)!

// a small seeded random, so every render is the same take
function rand(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function drive(f: FilmTimes): MusicEvent[] {
  const T = timesOf(f)
  const C = T.cuts
  // the tempo map: the open's two lines and the montage's pins, the landing bar steady, the button a beat broadened
  const spb = (T.lockup - C[14]) / 4
  const pins: [number, number][] = [[-6, T.first], [-3, T.second], ...BEAT.map((b, i) => [b, C[i] + SLACK[i]] as [number, number]), [24, C[14]], [25, C[14] + spb]]
  const smooth = pchip(
    pins.map((p) => p[0]),
    pins.map((p) => p[1]),
  )
  // from 14.40: the landing bar steady to the lockup, then one broader beat to the button
  const curve = (b: number) => (b < 24 ? smooth(b) : b < 28 ? C[14] + (b - 24) * spb : T.lockup + (b - 28) * (T.end - T.lockup))
  // a beat on a cut (or a line, the lockup, the button) is played exactly on it
  const exact = new Map<number, number>([[-6, T.first], [-3, T.second], ...BEAT.map((b, i) => [b, C[i]] as [number, number]), [24, C[14]], [28, T.lockup], [29, T.end]])
  const onCut = (b: number) => [...exact.keys()].some((k) => Math.abs(k - b) < 1e-6)
  const P = (b: number) => {
    for (const [k, t] of exact) if (Math.abs(k - b) < 1e-6) return t
    return curve(b)
  }
  const len = (b: number, beats: number) => P(b + beats) - P(b)

  // (each note's nudge drawn from its own seed, so changing one note leaves every other note's take alone)
  const R = (key: string) => {
    let h = 20261222
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x9e3779b1)
    return rand(h)
  }
  const ev: MusicEvent[] = []
  /** the arc: the groove enters under the landing and rises to it (dB on every note, by its time) */
  const ARC: [number, number][] = [[3.3, -3], [6.85, -2.4], [6.9, -2], [9.5, -1.5], [9.55, -0.6], [11.75, 0], [11.8, -1.8], [14.3, -1.2], [14.4, 2.2], [17.5, 2.2]]
  const arc = (t: number) => {
    if (t <= ARC[0][0]) return 0
    for (let i = 1; i < ARC.length; i++)
      if (t <= ARC[i][0]) return ARC[i - 1][1] + ((ARC[i][1] - ARC[i - 1][1]) * (t - ARC[i - 1][0])) / (ARC[i][0] - ARC[i - 1][0])
    return ARC[ARC.length - 1][1]
  }
  const nearTouch = (t: number) => T.touches.some((q) => t > q - 0.06 && t < q + 0.09)
  /** a note on beat b (or at s seconds): off the cuts nudged a few ms and its velocity varied, as played */
  const note = (b: number | { s: number }, inst: string, n: string, vel: number, o: Partial<MusicEvent> = {}) => {
    const fixed = typeof b !== "number" || onCut(b)
    const at = typeof b === "number" ? P(b) : b.s
    const r = R(`${inst}|${n}|${at.toFixed(4)}`)
    const jitter = fixed ? 0 : (r() - 0.5) * 0.008
    const v = Math.max(0.05, Math.min(1, vel + (r() - 0.5) * 0.1))
    // (a hat or the shaker under a fingertip's click is played softer, so the click is heard)
    const duck = (inst === "hatc" || inst === "shaker" || inst === "hato") && nearTouch(at) ? -5 : 0
    ev.push({ at: at + jitter, inst, note: n, vel: v, ...o, db: (o.db ?? 0) + arc(at) + duck })
  }
  const sound = (s: number, key: string, lufs: number, o: Partial<MusicEvent> = {}) => ev.push({ at: s, key, lufs: lufs + arc(s), ...o })
  // (the kick and the backbeat a little under their velocity: their peaks drive the limiter)
  const TRIM: Record<string, number> = { kick: -2.5, snare: -1.5, claps: -1.5, clap: -1 }
  const drum = (b: number | { s: number }, inst: string, vel: number, o: Partial<MusicEvent> = {}) => note(b, inst, "C4", vel, { bus: "drums", db: TRIM[inst] ?? 0, ...o })

  const PIANO = { bus: "piano", hp: 50 }
  const BASS = { bus: "bass", send: 0.14 }
  const PIZZ = { bus: "pizz" }
  const STR = { bus: "strings" }
  const PERC = { bus: "perc" }

  // ===================== the open: the hook asked slowly, a chord opening up into 3.40 =====================
  // the first line: an open D (add 9) and the hook's head, D A F#, in the tresillo
  for (const [n, v] of [["D3", 0.32], ["A3", 0.28], ["E4", 0.24]] as const) note(-6, "piano", n, v, { ...PIANO, dur: len(-6, 3) + 0.6 })
  note(-6, "piano", "D5", 0.4, { ...PIANO, dur: 1.4 })
  note(-5.25, "piano", "A5", 0.43, { ...PIANO, dur: 1.2 })
  note(-4.5, "piano", "F#5", 0.38, { ...PIANO, dur: 1.6 })
  // the second line: G/B, and the tail, G F# E D E
  for (const [n, v] of [["B2", 0.32], ["G3", 0.28], ["D4", 0.26]] as const) note(-3, "piano", n, v, { ...PIANO, dur: len(-3, 1.5) })
  note(-3, "piano", "G5", 0.42, { ...PIANO, dur: 0.6 })
  note(-2.5, "piano", "F#5", 0.38, { ...PIANO, dur: 0.2 })
  note(-2.25, "piano", "E5", 0.36, { ...PIANO, dur: 0.2 })
  note(-2, "piano", "D5", 0.4, { ...PIANO, dur: 0.45 })
  note(-1.5, "piano", "E5", 0.42, { ...PIANO, dur: 0.7 })
  // A7sus4 under it, and the pulse starting: 8ths, then 16ths, rising
  for (const [n, v] of [["A2", 0.34], ["G3", 0.28], ["D4", 0.27]] as const) note(-1.5, "piano", n, v, { ...PIANO, dur: len(-1.5, 1.5) })
  for (const [b, v] of [[-2, 0.26], [-1.5, 0.3], [-1, 0.34], [-0.75, 0.38], [-0.5, 0.42], [-0.25, 0.47]] as const)
    for (const n of ["A3", "E4"]) note(b, "piano", n, v, { ...PIANO, dur: 0.09 })
  // strings: a held chord (G/B, then A sus) swelling, the violins coming in on top, cut off by the groove
  const openStr = (b0: number, b1: number, inst: string, n: string, v: number, from: number) => {
    const d = P(b1) - P(b0)
    note(b0, inst, n, v, { ...STR, dur: d, release: 0.12, attack: 0.25, env: [[0, from], [d, 0]] })
  }
  openStr(-3, -1.5, "cello", "B2", 0.32, -10)
  openStr(-3, -1.5, "viola", "D4", 0.3, -10)
  openStr(-1.5, 0, "cello", "A2", 0.42, -8)
  openStr(-1.5, 0, "viola", "E4", 0.4, -9)
  openStr(-1.5, 0, "violin", "A4", 0.42, -12)
  openStr(-1, 0, "violin", "D5", 0.44, -12)
  // a pizzicato run up the A7 into 3.40, and a suspended cymbal rolled up to it
  for (const [b, c, vl, v] of [[-1, "A2", "A3", 0.45], [-0.75, "C#3", "C#4", 0.52], [-0.5, "E3", "E4", 0.58], [-0.25, "G3", "G4", 0.66]] as const) {
    note(b, "cello-pizz", c, v, PIZZ)
    note(b, "violin-pizz", vl, v - 0.05, PIZZ)
  }
  sound(C[0], "swell-short", -33, PERC)
  // and the kit's snare, a soft roll in the last beat
  for (const [b, v] of [[-1, 0.28], [-0.75, 0.34], [-0.5, 0.42], [-0.25, 0.5]] as const) drum(b, "snare", v)

  // ===================== 3.40: the groove =====================
  // the hook's landing A over the downbeat, timpani and a concert bass drum under it
  note(0, "piano", "A5", 0.62, { ...PIANO, dur: 0.6 })
  note(0, "piano", "A4", 0.55, { ...PIANO, dur: 0.6 })
  note(0, "glock", "A6", 0.5, { ...PERC, pan: 0.25 })
  note(0, "timpani", "D3", 0.62, PERC)
  sound(C[0], "drum-5", -32, { ...PERC, hp: 40, env: [[0, 0], [0.5, -6], [1.4, -30]] })

  // the piano's chords in 8ths, bars 1–2 (3.40–6.90): both hands, pushes on 2a and 4& (held over the beat after)
  const compBeats: [number, number, number][] = [] // [beat, vel, beats held]
  for (const b of [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) compBeats.push([b, b % 1 === 0 ? (onCut(b) ? 0.66 : 0.58) : 0.48, 0.3])
  compBeats.push([5.75, 0.68, 0.7], [6.5, 0.5, 0.3], [7, 0.58, 0.3], [7.5, 0.7, 0.9])
  for (const [b, v, h] of compBeats) for (const n of chordAt(b).comp) note(b, "piano", n, v, { ...PIANO, dur: len(b, h) })
  // the left hand under it on the downbeats of the chords
  for (const b of [0, 2, 4, 5.75, 7.5]) note(b, "piano", chordAt(b).lh[0], 0.5, { ...PIANO, dur: len(b, 1) })

  // bars 3–4 and the long shot (6.90–11.80): the left hand keeps the chords in 8ths, lighter, under the hook
  for (let b = 8.5; b < 18 - 1e-6; b += 0.5) {
    if (Math.abs(b - 13) < 1e-6) continue // (a breath before the lift)
    const c = chordAt(b)
    const v = (b % 1 === 0 ? 0.5 : 0.42) + (b >= 15 ? 0.06 * ((b - 15) / 3) : 0)
    for (const n of c.lh) note(b, "piano", n, v, { ...PIANO, dur: len(b, 0.3) })
  }
  // the lift's chord struck on its cut, and 10.40's
  for (const n of chordAt(13.25).comp) note(13.25, "piano", n, 0.62, { ...PIANO, dur: len(13.25, 0.7) })
  for (const n of chordAt(15).comp) note(15, "piano", n, 0.54, { ...PIANO, dur: len(15, 0.9) })

  // the hook in piano octaves: its head from 7.70 (2e), its tail from 8.65 (4e), the head Lydian on the lift
  const hook = (b: number, n: string, v: number, beats: number, glock = false, db = 0) => {
    note(b, "piano", n, v, { ...PIANO, dur: len(b, beats), db })
    note(b, "piano", n.replace(/\d$/, (o) => String(+o - 1)), v - 0.08, { ...PIANO, dur: len(b, beats), db: db - 1 })
    const lift = b > 13 && b < 16
    if (glock) note(b, "glock", n.replace(/\d$/, (o) => String(+o + 1)), v - 0.14, { ...PERC, pan: 0.25, dur: lift ? 0.12 : 0.3, release: lift ? 0.35 : 0.7, db: b === 24 ? -2 : lift ? -2 : 0 })
  }
  for (const [b, n, d] of [[9.25, "D5", 0.7], [10, "A5", 0.7], [10.75, "F#5", 0.45]] as const) hook(b, n, 0.6, d)
  for (const [b, n, d] of [[11.25, "G5", 0.45], [11.75, "F#5", 0.22], [12, "E5", 0.22], [12.25, "D5", 0.45], [12.75, "E5", 0.45]] as const) hook(b, n, 0.58, d)
  for (const [b, n, d] of [[13.25, "E5", 0.7], [14, "B5", 0.7], [14.75, "G#5", 0.22]] as const) hook(b, n, 0.66, d)
  hook(15, "A5", 0.64, 1.45, true)
  // the long shot: down the scale into the fill
  for (const [b, n, d] of [[16.5, "G5", 0.45], [17, "F#5", 0.9]] as const) hook(b, n, 0.6, d)

  // ===================== the pizzicato bass: owns the low end =====================
  const bass: [number, string, number][] = [
    // bars 1–2: 8ths, rising D F# G A B, octave pops on the off-beats
    [0, "D2", 0.8], [0.5, "D2", 0.58], [1, "D3", 0.6], [1.5, "D2", 0.56],
    [2, "F#2", 0.78], [2.5, "F#2", 0.58], [3, "F#3", 0.6], [3.5, "F#2", 0.56],
    [4, "G2", 0.8], [4.5, "G2", 0.58], [5, "G3", 0.6], [5.75, "A2", 0.8], [6.5, "A2", 0.6], [7, "A3", 0.6],
    [7.5, "B2", 0.82],
    // bars 3–4: falling B A G, flicks to the octave on the cuts; the lift on G#, 10.40 on A
    [8.5, "B2", 0.6], [9, "B2", 0.62], [9.25, "B3", 0.7], [9.5, "A2", 0.6],
    [10, "G2", 0.76], [10.5, "G2", 0.58], [11, "G2", 0.6], [11.25, "G3", 0.7], [11.5, "F#2", 0.58],
    [12, "E2", 0.78], [12.5, "E2", 0.58], [13.25, "G#2", 0.86], [13.5, "G#2", 0.56], [14, "G#2", 0.62], [14.5, "B2", 0.58],
    // the long shot: A in 8ths, rising
    [15, "A2", 0.86], [15.5, "A2", 0.6], [16, "A3", 0.62], [16.5, "A2", 0.64], [17, "A2", 0.68], [17.5, "A3", 0.7],
  ]
  for (const [b, n, v] of bass) note(b, "bass-pizz", n, v, BASS)

  // ===================== the pizzicato motor: cellos on the 8ths from 5.25, violins on the e and a from 6.90 =====================
  for (let s = 16; s < 72; s++) {
    const b = s / 4
    if (b >= 12.75 && b < 13.25) continue // (the breath before the lift)
    const c = chordAt(b)
    const k = s % 4
    const lift = b >= 13.25 ? 0.05 : 0
    if (k === 0 || k === 2) note(b, "cello-pizz", c.cello[k === 0 ? 0 : 1], (k === 0 ? 0.5 : 0.42) + lift, PIZZ)
    else if (b >= 7.5) note(b, "violin-pizz", c.vln[k === 1 ? 0 : 1], (k === 3 ? 0.44 : 0.38) + lift, PIZZ)
  }

  // ===================== the kit =====================
  const kicks = [0, 2, 4, 5.75, 7.5, 9.25, 10, 11.25, 12, 13.25, 14, 15, 16, 16.5, 17, 17.5]
  for (const b of kicks) {
    // (off the cuts, near a fingertip's click, the soft take: less click to cover it)
    if (!onCut(b) && nearTouch(P(b))) drum(b, "kick", 0.56, { db: -1 })
    else drum(b, "kick", onCut(b) ? (b === 15 ? 0.8 : 0.88) : 0.78, b === 15 ? { db: -3.5 } : {})
  }
  // the backbeat: a clap from 3.40, the snare joining it at 5.25 (none on 9.43: the breath before the lift)
  for (const b of [1, 3, 5, 7, 9, 11, 15]) {
    if (b > 1 && b !== 15) drum(b, "clap", 0.66)
    if (b >= 4) drum(b, "snare", 0.7, b === 15 ? { db: -2.5 } : {})
  }
  // closed hats: 8ths in bar 1, 16ths from 5.25; open hats on the lift and the long shot's off-beats
  for (let s = 0; s < 72; s++) {
    const b = s / 4
    if (b < 4 && s % 2) continue
    if (b >= 12.75 && b < 13.5) continue
    if ([15.5, 17.5].includes(b)) continue
    drum(b, "hatc", s % 4 === 0 ? 0.52 : s % 2 === 0 ? 0.44 : 0.3)
  }
  drum(13.25, "hato", 0.72)
  // (no backbeat on 11.33, a fingertip's swipe: a snare drag into the fill instead)
  for (const [b, v] of [[17.5, 0.46], [17.75, 0.56]] as const) drum(b, "snare", v, nearTouch(P(b)) ? { db: -4.5 } : {})
  for (const [b, v] of [[15.5, 0.56], [17.5, 0.66]] as const) drum(b, "hato", v, { dur: 0.22 })
  // the shaker from 6.90
  for (let s = 30; s < 72; s++) {
    const b = s / 4
    if (b >= 12.75 && b < 13.25) continue
    drum(b, "shaker", s % 2 === 0 ? 0.42 : 0.3)
  }

  // ===================== the lift (9.55): strings and glockenspiel arrive, E/G# =====================
  note(13.25, "timpani", "E3", 0.56, PERC)
  const pad = (b0: number, b1: number, inst: string, n: string, v: number, o: Partial<MusicEvent> = {}) =>
    note(b0, inst, n, v, { ...STR, dur: P(b1) - P(b0), ...o })
  /** a held chord's shape (beats b0 → b1, points [s from its start, dB]), leaning back under each swipe in it (5 dB, or deep) */
  const leaning = (b0: number, b1: number, base: [number, number][], deep = 5): [number, number][] => {
    const t0 = P(b0)
    const d = P(b1) - t0
    const at = (x: number) => {
      if (x <= base[0][0]) return base[0][1]
      for (let i = 1; i < base.length; i++) if (x <= base[i][0]) return base[i - 1][1] + ((base[i][1] - base[i - 1][1]) * (x - base[i - 1][0])) / (base[i][0] - base[i - 1][0])
      return base[base.length - 1][1]
    }
    const qs = T.touches.map((q) => q - t0).filter((x) => x > 0.05 && x < d)
    const dip = (x: number) => Math.min(0, ...qs.map((q) => (x < q - 0.04 || x > q + 0.35 ? 0 : x < q ? (-deep * (x - q + 0.04)) / 0.04 : x < q + 0.15 ? -deep : (-deep * (q + 0.35 - x)) / 0.2)))
    const keys = [...new Set([0, d, ...base.map((p) => p[0]), ...qs.flatMap((q) => [q - 0.04, q, q + 0.15, q + 0.35])])].filter((x) => x >= 0 && x <= d).sort((a, b) => a - b)
    return keys.map((x) => [x, at(x) + dip(x)])
  }
  const swellIn = leaning(13.25, 15, [[0, -7], [0.3, 0]])
  const DARK = { lp: 3000 }
  pad(13.25, 15, "cello", "G#2", 0.5, { env: swellIn, ...DARK })
  pad(13.25, 15, "viola", "B3", 0.48, { env: swellIn, ...DARK })
  pad(13.25, 15, "viola", "E4", 0.48, { env: swellIn, ...DARK })
  pad(13.25, 15, "violin", "G#4", 0.5, { env: swellIn, ...DARK })
  pad(13.25, 15, "violin", "B4", 0.5, { env: swellIn, ...DARK })
  // 10.40: A7sus4, its fourth falling to the third at 11.0, growing into the fill; it leans back under each swipe
  const grow = (b0: number, b1: number) => leaning(b0, b1, [[0, 0], [P(b1) - P(b0), 2.5]], 8)
  pad(15, 18, "cello", "A2", 0.55, { env: grow(15, 18), lp: 2500, db: -2 })
  pad(15, 18, "viola", "A3", 0.52, { env: grow(15, 18), lp: 2500, db: -2 })
  pad(15, 18, "viola", "E4", 0.52, { env: grow(15, 18), lp: 2500, db: -2 })
  pad(15, 16.5, "violin", "D5", 0.54, { env: grow(15, 16.5), lp: 2500, db: -2 })
  pad(16.5, 18, "violin", "C#5", 0.58, { env: grow(16.5, 18), lp: 2500, db: -2 })
  pad(15, 18, "violin", "E5", 0.54, { env: grow(15, 18), lp: 2500, db: -2 })
  // the long suspended-cymbal swell, peaking on 14.40
  sound(C[14], "swell", -30, PERC)

  // ===================== the fill (11.80–14.40): stop-time hits on the accelerating cuts, the bass climbing =====================
  const FILL: { s: number; bass: string; top: string; chord: string[]; trem: [string, string, string, string]; timp: string }[] = [
    { s: C[9], bass: "E2", top: "E5", chord: ["G3", "B3", "D4"], trem: ["E3", "G4", "B4", "E5"], timp: "E3" },
    { s: C[10], bass: "F#2", top: "F#5", chord: ["A3", "C#4", "E4"], trem: ["F#3", "A4", "C#5", "F#5"], timp: "F#3" },
    { s: C[11], bass: "G2", top: "G5", chord: ["B3", "D4", "F#4"], trem: ["G3", "B4", "D5", "G5"], timp: "G3" },
    { s: C[12], bass: "G#2", top: "G#5", chord: ["B3", "E4", "G#4"], trem: ["G#3", "B4", "E5", "G#5"], timp: "G#3" },
    { s: C[13], bass: "A2", top: "A5", chord: ["G3", "C#4", "E4"], trem: ["A3", "C#5", "E5", "A5"], timp: "A3" },
  ]
  FILL.forEach((h, i) => {
    const k = i / (FILL.length - 1) // 0 … 1: louder each hit
    const next = i < FILL.length - 1 ? FILL[i + 1].s : C[14]
    const at = { s: h.s }
    const last = i === FILL.length - 1
    note(at, "bass-pizz", h.bass, 0.8 + 0.12 * k, BASS)
    note(at, "cello-pizz", h.bass.replace("2", "3"), 0.6 + 0.2 * k, PIZZ)
    for (const n of h.chord) note(at, "piano", n, 0.6 + 0.15 * k, { ...PIANO, dur: 0.25 })
    const topDur = last ? next - h.s - 0.12 : next - h.s - 0.04
    note(at, "piano", h.top, 0.66 + 0.16 * k, { ...PIANO, dur: topDur, ...(last ? { release: 0.08 } : {}) })
    note(at, "piano", h.top.replace("5", "4"), 0.6 + 0.16 * k, { ...PIANO, dur: topDur, ...(last ? { release: 0.08 } : {}) })
    note(at, "timpani", h.timp, 0.5 + 0.25 * k, PERC)
    // (the last hit's strings and tops stop a breath before 14.40: a suck-out, so the landing hits from silence)
    const d = next - h.s - (last ? 0.11 : 0)
    const tdb = 0
    const tremEnv: [number, number][] = last ? [[0, 0], [0.12, -7], [d, 2.5]] : [[0, 0], [0.12, -5], [d, 1]]
    note(at, "cello-trem", h.trem[0], 0.6 + 0.25 * k, { ...STR, dur: d, env: tremEnv, attack: 0.02, ...(last ? { release: 0.08 } : {}), db: tdb })
    note(at, "viola-trem", h.trem[1], 0.58 + 0.25 * k, { ...STR, dur: d, env: tremEnv, attack: 0.02, ...(last ? { release: 0.08 } : {}), db: tdb })
    note(at, "violin-trem", h.trem[2], 0.58 + 0.25 * k, { ...STR, dur: d, env: tremEnv, attack: 0.02, ...(last ? { release: 0.08 } : {}), db: tdb })
    note(at, "violin-trem", h.trem[3], 0.6 + 0.25 * k, { ...STR, dur: d, env: tremEnv, attack: 0.02, ...(last ? { release: 0.08 } : {}), db: tdb })
    // (the kit's hits grow by velocity, their level held: the harder takes are the spikiest)
    drum(at, "kick", 0.84 + 0.1 * k, { db: -2.5 - 1.5 * k })
    if (i > 0) drum(at, "snare", 0.66 + 0.2 * k, { db: -1.5 - 2 * k })
    if (i > 1) drum(at, "claps", 0.6 + 0.2 * k, { db: -1.5 - 1.5 * k })
  })
  // 13.75 → 14.40: a timpani roll on A and a snare roll, up to the landing
  const gap = C[14] - C[13]
  note({ s: C[13] + 0.05 }, "timp-roll", "A2", 0.56, { ...PERC, dur: gap - 0.12, release: 0.05, env: [[0, -12], [gap - 0.14, 1]] })
  // (the snare in 16th triplets from the half-way, a crescendo, stopping a breath before the landing)
  for (let k = 1; k <= 6; k++) drum({ s: C[13] + gap * (0.25 + (0.6 * k) / 6) }, "snare", 0.5 + 0.07 * k, { db: -0.5 })
  note({ s: C[13] + (gap * 4) / 6 }, "bass-pizz", "B2", 0.62, BASS)
  note({ s: C[13] + (gap * 5) / 6 }, "bass-pizz", "C#3", 0.7, BASS)

  // ===================== 14.40: the landing, the hook whole =====================
  note(24, "timpani", "D3", 0.7, { ...PERC, db: -3.5 })
  note(24, "timpani", "D2", 0.56, { ...PERC, db: -3.5 })
  sound(C[14], "drum-7", -30, { ...PERC, hp: 38, env: [[0, 0], [0.6, -6], [1.6, -30]] })
  const H: [number, string, number][] = [
    [24, "D5", 0.7], [24.75, "A5", 0.7], [25.5, "F#5", 0.45], [26, "G5", 0.45], [26.5, "F#5", 0.22], [26.75, "E5", 0.22], [27, "D5", 0.45], [27.5, "E5", 0.45],
  ]
  for (const [b, n, d] of H) hook(b, n, b === 24 ? 0.82 : 0.75, d, true, b === 26 ? -2.5 : -1.5)
  hook(28, "B5", 0.78, 0.95, true, -2.5) // the lockup: lifted to B over E/D
  // the violins (arco) sing the hook's skeleton an octave under the piano: sustained weight, no new peaks
  for (const [b0, b1, n] of [[24, 24.75, "D4"], [24.75, 25.5, "A4"], [25.5, 26, "F#4"], [26, 26.5, "G4"], [26.5, 27, "E4"], [27, 27.5, "D4"], [27.5, 28, "E4"], [28, 29, "B4"]] as const)
    note(b0, "violin", n, 0.66, { ...STR, dur: P(b1) - P(b0), attack: 0.04, release: 0.12, pan: -0.3, db: -1 })
  // the left hand in 8ths, the pizz bass, the motor in 16ths
  for (let b = 24; b < 28 - 1e-6; b += 0.5) for (const n of chordAt(b).lh) note(b, "piano", n, b % 1 === 0 ? 0.54 : 0.46, { ...PIANO, dur: len(b, 0.3) })
  const landBass: [number, string, number][] = [
    [24, "D2", 0.86], [24.5, "D2", 0.62], [25, "D3", 0.66], [25.5, "D2", 0.62],
    [26, "G2", 0.82], [26.5, "G2", 0.62], [27, "F#2", 0.72], [27.5, "A2", 0.78],
    [28, "D2", 0.86], [28.5, "A2", 0.6], [28.75, "C#3", 0.66],
  ]
  for (const [b, n, v] of landBass) note(b, "bass-pizz", n, v, BASS)
  for (let s = 96; s < 112; s++) {
    const b = s / 4
    const c = chordAt(b)
    const k = s % 4
    if (k === 0 || k === 2) note(b, "cello-pizz", c.cello[k === 0 ? 0 : 1], k === 0 ? 0.58 : 0.5, PIZZ)
    else note(b, "violin-pizz", c.vln[k === 1 ? 0 : 1], k === 3 ? 0.52 : 0.46, PIZZ)
  }
  // the strings' chords under it
  const landPad: [number, number, [string, string][]][] = [
    [24, 26, [["cello", "D3"], ["viola", "A3"], ["viola", "D4"], ["violin", "A4"], ["violin", "F#5"]]],
    [26, 27, [["cello", "G2"], ["viola", "B3"], ["viola", "D4"], ["violin", "B4"], ["violin", "G5"]]],
    [27, 27.5, [["cello", "F#2"], ["viola", "A3"], ["viola", "D4"], ["violin", "A4"], ["violin", "F#5"]]],
    [27.5, 28, [["cello", "A2"], ["viola", "A3"], ["viola", "E4"], ["violin", "D5"], ["violin", "E5"]]],
    [28, 29, [["cello", "D3"], ["viola", "E4"], ["viola", "G#4"], ["violin", "B4"], ["violin", "E5"]]],
  ]
  for (const [b0, b1, ns] of landPad) for (const [inst, n] of ns) pad(b0, b1, inst, n, b0 === 28 ? 0.72 : 0.66, { attack: 0.03, release: 0.25 })
  // the kit: four on the floor, the backbeat with claps, 16th hats with open ones on the off-beats, the shaker
  for (const b of [24, 25, 26, 27, 28]) drum(b, "kick", b === 24 || b === 28 ? 0.86 : 0.8, { db: b === 25 || b === 27 ? -4.5 : b === 28 ? -4.5 : -3 })
  for (const b of [25, 27]) {
    drum(b, "snare", 0.64, { db: -5 })
    drum({ s: P(b) + 0.006 }, "claps", 0.55, { db: -4 }) // (a hair after the snare, as a second player's)
  }
  drum(24, "claps", 0.64, { db: -2 })
  for (let s = 96; s < 112; s++) {
    const b = s / 4
    if (s % 4 === 2) drum(b, "hato", 0.6)
    else drum(b, "hatc", s % 4 === 0 ? 0.52 : 0.34)
    drum(b, "shaker", s % 2 === 0 ? 0.44 : 0.32)
  }

  // ===================== 16.30: the lockup lifts (E/D), 16.90: the button (D) =====================
  sound(T.lockup, "swell-short", -36, PERC)
  for (const n of chordAt(28).comp) note(28, "piano", n, 0.6, { ...PIANO, dur: len(28, 0.9), db: -1 })
  note(28, "piano", "D3", 0.56, { ...PIANO, dur: len(28, 0.9), db: -1 })
  drum(28, "hato", 0.66, { db: -1 })
  drum(28, "claps", 0.56, { db: -3.5 })
  for (const [b, v] of [[28.5, 0.44], [28.75, 0.52]] as const) drum(b, "snare", v)
  // the button: everyone, short, ringing out by about 17.4
  const ring: [number, number][] = [[0, 0], [0.18, -3], [0.5, -26]]
  for (const n of ["D3", "A3", "D4", "F#4", "A4", "D5"]) note(29, "piano", n, n === "D5" ? 0.74 : 0.64, { ...PIANO, dur: 0.5, env: ring, db: -2.5 })
  note(29, "glock", "D7", 0.56, { ...PERC, pan: 0.25, db: -2 })
  note(29, "bass-pizz", "D2", 0.84, { ...BASS, db: -1.5 })
  note(29, "bass-pizz", "D3", 0.64, { ...BASS, db: -1.5 })
  note(29, "cello-pizz", "D3", 0.64, { ...PIZZ, db: -2 })
  note(29, "violin-pizz", "D5", 0.58, { ...PIZZ, db: -3 })
  note(29, "violin-pizz", "A4", 0.54, { ...PIZZ, db: -3 })
  note(29, "timpani", "D3", 0.7, { ...PERC, db: -2.5 })
  sound(T.end, "drum-5", -34, { ...PERC, hp: 40, env: [[0, 0], [0.3, -6], [0.6, -30]] })
  for (const [inst, n] of [["cello", "D3"], ["viola", "A3"], ["viola", "D4"], ["violin", "F#4"], ["violin", "D5"]] as const)
    note(29, inst, n, 0.62, { ...STR, dur: 0.22, release: 0.3, attack: 0.02, db: -1 })
  drum(29, "kick", 0.86, { db: -4.5 })
  drum(29, "snare", 0.7, { db: -4 })
  drum(29, "claps", 0.62, { db: -3 })

  // the pizz bass let go just before its next note (so the low end stays one clear line), the cellos' motor short
  const bassNotes = ev.filter((e) => e.inst === "bass-pizz").sort((a, b) => a.at - b.at)
  bassNotes.forEach((e, i) => {
    const next = bassNotes.slice(i + 1).find((x) => x.at > e.at + 0.03)
    if (e.dur == null) e.dur = Math.min(0.55, next ? next.at - e.at - 0.02 : 0.55)
    if (/3$/.test(e.note!)) e.db = (e.db ?? 0) - 2.5 // (its octave pops: a lighter flick, and the high pizz is spiky)
    e.release ??= 0.08
  })
  for (const e of ev) if (e.inst === "cello-pizz" && e.dur == null && e.at > C[0] + 1) Object.assign(e, { dur: 0.32, release: 0.14 })
  return ev
}

export const DRIVE: Track = {
  key: "drive",
  name: "Drive",
  mood: "Bright, driving and confident: a pop record played by real players. D major, 4/4 at about 128 BPM (a tempo map on the cuts); upright piano chords then the hook in octaves, pizzicato bass and a hocketing pizz motor, the drum kit, strings from the lift, glockenspiel on the accents.",
  buses: [
    ["piano", "Piano"],
    ["bass", "Pizz bass"],
    ["pizz", "Pizz motor"],
    ["strings", "Strings"],
    ["perc", "Glock, timpani, cymbal"],
    ["drums", "Drums"],
  ],
  span: [0, 17],
  sections: (f: FilmTimes): Piece[] => {
    const T = timesOf(f)
    const C = T.cuts
    return [
      { id: "m-drive-intro", from: 0, to: C[0], label: "Intro", detail: "Soft piano asks the hook, its head under the first line and its tail under the second; strings and a cymbal swell rise into the cut." },
      { id: "m-drive-groove", from: C[0], to: C[7], label: "Groove", detail: "Piano 8ths, pizz bass and the kit land on 3.40; a layer arrives every couple of cuts; the hook in piano octaves from 7.70." },
      { id: "m-drive-lift", from: C[7], to: C[9], label: "Lift", detail: "Strings arrive as Em turns to E/G#; the hook's head goes Lydian and rises to A on 10.40, the glockenspiel with it." },
      { id: "m-drive-fill", from: C[9], to: C[14], label: "Fill", detail: "Stop-time: a hit on every accelerating cut, the bass climbing E F# G G# A under a cymbal swell, a snare roll that stops a breath before the landing." },
      { id: "m-drive-landing", from: C[14], to: T.lockup, label: "Landing", detail: "The hook whole in piano octaves and glockenspiel, the violins under it, over the full band." },
      { id: "m-drive-lockup", from: T.lockup, to: 17, label: "Lockup", detail: "A bright E/D lift under the lockup, then a short D button on 16.90 that rings out." },
    ]
  },
  music: drive,
}
