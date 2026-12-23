/**
 * Pulse: piano and strings, a post-minimalist drive. A Aeolian, turning resolute on Mint's mark.
 *
 * The idea: one figure, the piano's broken octaves on A in eighths. It enters on the cut to the montage and never
 * changes its notes; it only gets louder, lower and wider (A2–A3 in the montage, A1–A2 in the build, A1–A3 on the
 * mark). Every cut from 3.40 to 16.90 falls on one of its eighths.
 *
 * The tempo map: three eighths a shot through the montage (a dotted quarter a cut), five for the long shot, two for
 * each accelerating cut, three into the mark; then nine to the lockup and three to the button. A smooth curve (a
 * natural spline through the cuts) so the eighths speed up and breathe between them, never jump: 320 ms at 3.40,
 * 257 by 6.90, broadening to 322 into "Swipe actions." (7.70), then pressing on to 214 at the mark and 200 at the end.
 *
 * The rhythm: the octaves alternate in twos against the shots' threes, so the low A falls on every other cut (where
 * the bass moves) and the high A on the cuts between: a hemiola that never needs a stab. The build drops the figure
 * an octave and turns it round, the low A on every cut.
 *
 * The harmony: an A pedal in the piano over a bass that steps down A G F E D in open fifths and octaves (a note per
 * two shots), the cellos climbing C D E F G in the build to A on the mark (the piano's A3 its top, the cellos an
 * octave under). The violins' line is three pitches: E, F (the minor sixth) and back to E, held over the build; E
 * again on the mark, lifting to F sharp (the sixth made major, over D) on the lockup, and home to E on the button.
 */
import type { Piece } from "../../film"
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"

// --- the film's times (from the scenes; these are only the fallbacks) ---
const MONTAGE = [3.4, 4.35, 5.25, 6.1, 6.9, 7.7, 8.65, 9.55, 10.4, 11.8, 12.35, 12.85, 13.3, 13.75, 14.4]
/** each cut's eighth from 3.40: eight shots of three, the long one five, four fast ones of two, the last three */
const POS = [0, 3, 6, 9, 12, 15, 18, 21, 24, 29, 31, 33, 35, 37, 40]
/** the lockup's eighth and the button's */
const LOCK = 49
const BUTTON = 52

type Times = { cuts: number[]; first: number; second: number; lockup: number; end: number }
function timesOf(f: FilmTimes): Times {
  const c = f.cuts.filter((t) => t >= 3.39 && t <= 14.41)
  const cuts = c.length === MONTAGE.length ? c : MONTAGE
  const at = (id: string, d: number) => f.cue(id)?.from ?? d
  const land = cuts[cuts.length - 1]
  const end = f.cuts.find((t) => t > land + 1.5) ?? 16.9
  return { cuts, first: at("c-open-first", 0.3), second: at("c-open-second", 1.9), lockup: at("c-mint-lockup", 16.3), end }
}

/** a natural cubic spline through (x, y), carried on straight past its ends */
function spline(xs: number[], ys: number[]) {
  const n = xs.length
  const h = xs.slice(1).map((x, i) => x - xs[i])
  const mu = new Array(n).fill(0)
  const z = new Array(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    const al = (3 / h[i]) * (ys[i + 1] - ys[i]) - (3 / h[i - 1]) * (ys[i] - ys[i - 1])
    const l = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1]
    mu[i] = h[i] / l
    z[i] = (al - h[i - 1] * z[i - 1]) / l
  }
  const c = new Array(n).fill(0)
  const b = new Array(n - 1).fill(0)
  const d = new Array(n - 1).fill(0)
  for (let j = n - 2; j >= 0; j--) {
    c[j] = z[j] - mu[j] * c[j + 1]
    b[j] = (ys[j + 1] - ys[j]) / h[j] - (h[j] * (c[j + 1] + 2 * c[j])) / 3
    d[j] = (c[j + 1] - c[j]) / (3 * h[j])
  }
  const endSlope = b[n - 2] + 2 * c[n - 2] * h[n - 2] + 3 * d[n - 2] * h[n - 2] ** 2
  return (x: number) => {
    if (x <= xs[0]) return ys[0] + b[0] * (x - xs[0])
    if (x >= xs[n - 1]) return ys[n - 1] + endSlope * (x - xs[n - 1])
    let j = 0
    while (j < n - 2 && x >= xs[j + 1]) j++
    const dx = x - xs[j]
    return ys[j] + b[j] * dx + c[j] * dx * dx + d[j] * dx * dx * dx
  }
}
/** the eighths: an eighth's index from 3.40 to its film s, every pinned one exactly on its cut */
function eighthsOf(T: Times) {
  const xs = [...POS, LOCK, BUTTON]
  const ys = [...T.cuts, T.lockup, T.end]
  const S = spline(xs, ys)
  return (k: number) => {
    const i = xs.indexOf(k)
    return i >= 0 ? ys[i] : S(k)
  }
}

// --- a little life: the same every render ---
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export const PULSE: Track = {
  key: "pulse",
  name: "Pulse",
  mood: "Piano and strings, a post-minimalist drive: one figure (the piano's broken octaves on A, in eighths on every cut) getting louder, lower and wider over a stepping bass; A Aeolian, resolute on the mark",
  buses: [
    ["piano", "Piano"],
    ["low", "Low strings"],
    ["violins", "Violins"],
    ["perc", "Timpani, drums"],
  ],
  span: [0, 17],
  sections: (f) => {
    const T = timesOf(f)
    const c = T.cuts
    return [
      { id: "m-pulse-open", from: 0, to: c[0], label: "Open", detail: "a soft low piano octave under each line (A, then F), the violins' high E barely there, nothing before the cut" },
      { id: "m-pulse-montage", from: c[0], to: c[9], label: "Pulse", detail: "the piano's broken octaves on A enter on the cut, an eighth on every cut; the low strings step down A G F E D; the violins' E from 9.55" },
      { id: "m-pulse-build", from: c[9], to: c[14], label: "Build", detail: "the pulse drops an octave, its low A on every cut; the cellos climb C D E F G under the violins' held E; a breath before the mark" },
      { id: "m-pulse-landing", from: c[14], to: T.lockup, label: "Mark", detail: "piano octaves, the strings' open A, timpani, bass drum and a cymbal swell on the mark; the pulse goes on, wider" },
      { id: "m-pulse-lift", from: T.lockup, to: 17, label: "Lift", detail: "the violins lift E to F sharp over D on the lockup; one last A on the cut rings out" },
    ] satisfies Piece[]
  },
  music: (f) => {
    const T = timesOf(f)
    const c = T.cuts
    const E = eighthsOf(T)
    const land = c[14]
    const rand = rng(340)
    const ev: MusicEvent[] = []
    /** humanised: ±ms off the grid, velocity ±amt (hits stay exact) */
    const hum = (t: number, ms = 4) => t + (rand() * 2 - 1) * ms * 0.001
    const vary = (v: number, amt = 0.03) => Math.max(0.05, Math.min(1, v + (rand() * 2 - 1) * amt))
    const add = (e: MusicEvent) => ev.push(e)
    const note = (inst: string, n: string, t: number, vel: number, dur?: number, o: Partial<MusicEvent> = {}) => add({ inst, note: n, at: t, vel, dur, ...o })
    const onCut = (k: number) => POS.includes(k)
    const tOf = (k: number) => (onCut(k) ? c[POS.indexOf(k)] : k === LOCK ? T.lockup : k === BUTTON ? T.end : hum(E(k), 3))
    const len = (k: number) => E(k + 1) - E(k)
    // the piano's place: low notes a little left, high a little right, as heard from the hall
    const PAN: Record<string, number> = { A1: -0.14, A2: -0.07, A3: 0.08, F1: -0.14, F2: -0.07 }
    const piano = (n: string, t: number, v: number, d: number, o: Partial<MusicEvent> = {}) => note("piano", n, t, v, d, { bus: "piano", pan: PAN[n] ?? 0, ...o })

    // ================= the open: 0 – 3.40 =================
    // a soft low octave under each line, A then F; the violins' high E between them, barely there
    piano("A1", T.first, 0.3, T.second - T.first - 0.05, { send: 0.42, release: 0.5, lp: 1600, db: -5 })
    piano("A2", T.first + 0.012, 0.26, T.second - T.first - 0.05, { send: 0.42, release: 0.5, lp: 1800, db: -5 })
    piano("F1", T.second, 0.31, c[0] - T.second - 0.42, { send: 0.42, release: 0.3, lp: 1600, db: -5 })
    piano("F2", T.second + 0.012, 0.27, c[0] - T.second - 0.42, { send: 0.42, release: 0.3, lp: 1800, db: -5 })
    note("violin", "E5", T.first + 0.25, 0.2, c[0] - 0.55 - (T.first + 0.25), { bus: "violins", attack: 1.2, release: 0.5, hp: 500, lp: 4000, pan: -0.3, send: 0.5, db: -3, env: [[0, 0], [1.4, 0], [2.6, -6]] })

    // ================= the pulse: 3.40 – 11.80 =================
    // broken octaves A2–A3, three eighths a shot: the low A on the even eighths (every other cut, where the bass moves)
    for (let k = 0; k <= 28; k++) {
      const t = tOf(k)
      const low = k % 2 === 0
      const p = (t - c[0]) / (c[9] - c[0])
      const v = vary(0.46 + 0.16 * p + (onCut(k) ? 0.18 : 0) + (low ? 0.02 : 0), 0.025)
      piano(low ? "A2" : "A3", t, v, len(k) * (low ? 1.6 : 0.95), { lp: 2200 + 900 * p, hp: 75, send: 0.28 })
      // (on a cut, both octaves struck together: the figure's own accent, so every cut is heard without a stab)
      if (onCut(k)) piano(low ? "A3" : "A2", t, vary(v - 0.08, 0.02), len(k) * 0.95, { lp: 2200 + 900 * p, hp: 75, send: 0.28 })
    }
    // the entrance: a felt bass drum under the first low A and the bass
    add({ key: "drum-5", at: c[0], lufs: -31, dur: 1.4, release: 0.5, bus: "perc", pan: 0.04, send: 0.32, hp: 30 })
    // the bass steps down a note per two shots, cellos and basses in octaves and open fifths, heavy on the cut
    const LOW: [number, string, string][] = [
      [0, "A1", "A2"],
      [2, "G1", "D3"],
      [4, "F1", "C3"],
      [6, "E1", "E3"],
      [8, "D2", "D3"],
    ]
    LOW.forEach(([i, cb, vc], q) => {
      const t = c[i]
      const to = q + 1 < LOW.length ? c[LOW[q + 1][0]] : c[9]
      const d = to - t + 0.03
      const v = 0.58 + 0.04 * q
      const shape: [number, number][] = [[0, 0], [0.3, -4.5], [d, -3.5]]
      note("bass", cb, t, vary(v, 0.02), d, { bus: "low", attack: 0.005, release: 0.4, env: shape, pan: 0.12, hp: 28, db: 1.5 })
      note("cello", vc, t, vary(v - 0.04, 0.02), d, { bus: "low", attack: 0.005, release: 0.4, env: shape, pan: 0.3 })
    })
    // the violins' line: E (9.55), F over D for the long shot, back to E for the build
    const vn = { bus: "violins", pan: -0.32, hp: 250, send: 0.42 }
    note("violin", "E5", c[7], 0.36, c[8] - c[7] + 0.06, { ...vn, attack: 0.6, release: 0.35, lp: 4500 })
    note("violin", "F5", c[8], 0.44, c[9] - c[8] + 0.06, { ...vn, attack: 0.2, release: 0.35, lp: 4800, env: [[0, -2], [c[9] - c[8], 0]] })

    // ================= the build: 11.80 – 14.40 =================
    // the figure drops an octave and turns round: the low A1 on every cut, A2 between; louder each cut
    for (let k = 29; k <= 37; k++) {
      const t = tOf(k)
      const low = onCut(k)
      const j = (k - 29) / 8
      const v = low ? vary(0.72 + 0.12 * j, 0.015) : vary(0.6 + 0.1 * j, 0.025)
      // (the last, on 13.75, is let go: the breath)
      const d = k === 37 ? 0.18 : len(k) * (low ? 1.5 : 0.9)
      piano(low ? "A1" : "A2", t, v, d, { lp: 3000 + 1500 * j, send: 0.28, release: k === 37 ? 0.08 : 0.3 })
    }
    // the cellos climb a step a cut, C D E F G, short and heavy; G let go for the breath
    const CLIMB = ["C3", "D3", "E3", "F3", "G3"]
    CLIMB.forEach((n, q) => {
      const t = c[9 + q]
      const last = q === CLIMB.length - 1
      const d = last ? 0.2 : c[10 + q] - t + 0.02
      note("cello", n, t, vary(0.66 + 0.06 * q, 0.015), d, { bus: "low", attack: 0.005, release: last ? 0.08 : 0.22, env: [[0, 0], [0.18, -3], [d, -2]], pan: 0.28 })
    })
    // the violins' E held over the climb, swelling, cut for the breath
    note("violin", "E5", c[9], 0.56, c[13] + 0.15 - c[9], { ...vn, attack: 0.12, release: 0.1, lp: 5200, env: [[0, -6], [c[13] + 0.15 - c[9], -1]] })
    // the breath (about 14.05 – 14.40): only a cymbal rising into the mark
    add({ key: "swell-short", at: land, offset: 0.8, attack: 0.06, dur: 1.1, release: 0.9, lufs: -31, bus: "perc", pan: 0.2, send: 0.45 })

    // ================= the mark: 14.40 =================
    // the piano's three As, the strings' open A (the basses back in, the cellos on A2 under the piano's A3), timpani, bass drum.
    // (the size is the strings' held A, the piano and drums only its edge: so the master needn't squash the hit)
    const hit = { lp: 4800, send: 0.34, db: -4 }
    piano("A1", land, 0.9, 0.7, hit)
    piano("A2", land, 0.88, 0.55, hit)
    piano("A3", land, 0.85, 0.18, hit)
    // (held at full on the mark, easing off to the lockup, so the mark is the loudest and the lockup a lift from under it)
    const held = (end: number): [number, number][] => [[0, 0], [0.6, -1.5], [T.lockup - land, -5], [end, -4]]
    // (the basses 2 dB under where they were: the mark was nearly all below 120 Hz)
    note("bass", "A1", land, 0.92, T.end - land + 0.02, { bus: "low", attack: 0.005, release: 0.25, env: held(T.end - land), pan: 0.12, hp: 28, db: 1.5 })
    note("cello", "A2", land, 0.9, T.lockup - land + 0.03, { bus: "low", attack: 0.005, release: 0.25, env: held(T.lockup - land + 0.03), pan: 0.3, db: 2.5 })
    note("violin", "A4", land, 0.88, T.end - land + 0.02, { ...vn, pan: -0.2, attack: 0.005, release: 0.25, env: held(T.end - land), db: 2.5 })
    note("violin", "E5", land, 0.92, T.lockup - land + 0.03, { ...vn, attack: 0.005, release: 0.2, env: held(T.lockup - land + 0.03), db: 2.5 })
    note("timpani", "A2", land, 0.84, 1.1, { bus: "perc", release: 0.6, db: -5 })
    add({ key: "drum-7", at: land, lufs: -34, dur: 1.6, release: 0.6, bus: "perc", pan: 0.04, send: 0.35, hp: 30 })
    // the pulse goes on, wider: A1 and A3, under the held chord, into the lockup
    for (let k = 41; k < BUTTON - 1; k++) {
      const t = tOf(k)
      const low = k % 2 === 0
      const v = k === LOCK ? 0.74 : vary(k < LOCK ? 0.62 : 0.68, 0.02) + (low ? 0.04 : 0)
      piano(low ? "A1" : "A3", t, v, len(k) * (low ? 1.5 : 0.9), { lp: 4000, send: 0.3, db: -3 })
    }

    // ================= the lockup: 16.30 =================
    // the violins lift a step, E to F sharp (the sixth made major); the cellos move to D under it; a timpani stroke
    note("violin", "F#5", T.lockup, 0.78, T.end - T.lockup + 0.02, { ...vn, attack: 0.02, release: 0.25, lp: 6000, env: [[0, -3], [0.6, -2]] })
    note("cello", "D3", T.lockup, 0.74, T.end - T.lockup + 0.02, { bus: "low", attack: 0.005, release: 0.25, env: [[0, -1], [0.25, -4], [T.end - T.lockup, -3]], pan: 0.3 })
    note("timpani", "D3", T.lockup, 0.62, 0.45, { bus: "perc", release: 0.4, db: -4 })

    // ================= the button: 16.90 =================
    // one last A, everyone, short: it rings out in the hall
    const end = T.end
    const last = { lp: 4800, send: 0.36, release: 0.22, db: -5.5 }
    piano("A1", end, 0.88, 0.28, last)
    piano("A2", end, 0.85, 0.28, last)
    piano("A3", end, 0.8, 0.28, last)
    note("bass", "A1", end, 0.9, 0.2, { bus: "low", attack: 0.005, release: 0.25, pan: 0.12, hp: 28, db: 1 })
    note("cello", "A2", end, 0.88, 0.2, { bus: "low", attack: 0.005, release: 0.25, pan: 0.3 })
    note("violin", "A4", end, 0.86, 0.2, { ...vn, pan: -0.2, attack: 0.005, release: 0.25 })
    note("violin", "E5", end, 0.9, 0.2, { ...vn, attack: 0.005, release: 0.25 })
    note("timpani", "A2", end, 0.86, 0.3, { bus: "perc", release: 0.2, db: -5.5 })
    add({ key: "drum-7", at: end, lufs: -34.5, dur: 0.35, release: 0.15, bus: "perc", pan: 0.04, send: 0.35, hp: 30 })

    // nothing rings on past the button's ring: all let go by about 17.4 s
    const stop = end + 0.22
    for (const e of ev)
      if (e.dur == null || e.at + e.dur > stop) {
        e.dur = Math.max(0.04, stop - e.at)
        e.release = Math.min(e.release ?? 0.3, 0.25)
      }
    return ev
  },
}
