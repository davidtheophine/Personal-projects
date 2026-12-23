/**
 * Anthem: cinematic, soaring and hopeful, an orchestra rising with pride. B minor climbing to D major.
 *
 * The motif (five notes, short-LONG-short-short-LONG): up a fifth, then up the scale to the octave, 1 5 6 7 8. The open
 * only asks it (1 5 6 5, the oboe in B minor at the first line; the solo violin a third higher at the second, hanging
 * on the leading note); the horns ask it again in the montage (9.55); at Mint's mark (14.40) they finish it in D major,
 * its octave the peak (16.30).
 *
 * The tempo map: the montage's 16ths are the pulse, every cut six of them (a dotted quarter, the felt beat), the long
 * shot ten, the accelerating cuts four each and the last six, into 14.40; a smooth curve (a natural spline through
 * the cuts) so the 16ths speed up and breathe between them, never jump: about 94 → 117 → 93 → 107 BPM in the
 * montage, 107 → 140 into the landing. Then broader at the mark (the last pulse becomes its beat, 95 BPM).
 *
 * The harmony: a bass that climbs from B to B under the montage (Bm, A/C#, Bm/D, Em7, F#, G, A, Asus4) and swerves
 * at the long shot (G/B); then climbs again, faster (Em7, F#m7, G, A, A7sus4: the horns' pickup is its fourth) and
 * lands on D; D/F# under the held fifth, G under the peak, D for the button.
 */
import type { Piece } from "../../film"
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"

// --- the film's times (from the scenes; these are only the fallbacks) ---
const MONTAGE = [3.4, 4.35, 5.25, 6.1, 6.9, 7.7, 8.65, 9.55, 10.4, 11.8, 12.35, 12.85, 13.3, 13.75, 14.4]
/** each cut's 16th from 3.40: eight shots of six, the long one ten, four fast ones of four, the last six */
const POS = [0, 6, 12, 18, 24, 30, 36, 42, 48, 58, 62, 66, 70, 74, 80]

type Times = { cuts: number[]; first: number; second: number; flip: number; lockup: number; end: number; touches: number[] }
function timesOf(f: FilmTimes): Times {
  const c = f.cuts.filter((t) => t >= 3.39 && t <= 14.41)
  const cuts = c.length === MONTAGE.length ? c : MONTAGE
  const at = (id: string, d: number) => f.cue(id)?.from ?? d
  const after = f.cuts.find((t) => t > cuts[cuts.length - 1] + 0.5) ?? 16.9
  const touches = f.cues.filter((q) => /tap|press|swipe|tick|glint|roll|settle|whoosh|click/.test(q.label) && q.from > 3.5 && q.from < 17.5).map((q) => q.from)
  return { cuts, first: at("c-open-first", 0.3), second: at("c-open-second", 1.9), flip: at("c-mint-flip", 14.7), lockup: at("c-mint-lockup", 16.3), end: after, touches }
}

// --- the tempo map: 16ths (from 3.40) to film seconds ---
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
function tempoOf(T: Times) {
  const S = spline(POS, T.cuts)
  const land = T.cuts[T.cuts.length - 1]
  // the landing: twelve 16ths to the lockup, four to the button, then on at that
  const L = [[80, land], [92, T.lockup], [96, T.end]] as const
  return (p: number) => {
    if (p <= 80) return S(p)
    for (let i = 1; i < L.length; i++) if (p <= L[i][0]) return L[i - 1][1] + ((p - L[i - 1][0]) * (L[i][1] - L[i - 1][1])) / (L[i][0] - L[i - 1][0])
    return T.end + ((p - 96) * (T.end - T.lockup)) / 4
  }
}

// --- a little life: the same every render ---
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- the harmony, a chord a cut (3.40 … 13.75) ---
type Chord = {
  name: string
  bass: string // the double basses' pizz
  cpizz: string[] // the cellos' pizz, in 8ths
  vpizz: [string, string, string] // the violins' pizz cell: low, middle, high
  pad?: string[] // held strings (cello, viola, viola, violin)
  timp?: [string, number] // a stroke on the cut
}
const CHORDS: Chord[] = [
  { name: "Bm", bass: "B1", cpizz: ["B2", "F#3", "B3"], vpizz: ["B4", "D5", "F#5"], pad: ["B2", "F#3", "B3", "D4"], timp: ["B2", 0.74] },
  { name: "A/C#", bass: "C#2", cpizz: ["C#3", "E3", "A3"], vpizz: ["A4", "C#5", "E5"], pad: ["C#3", "E3", "A3", "C#4"], timp: ["E3", 0.48] },
  { name: "Bm/D", bass: "D2", cpizz: ["D3", "F#3", "B3"], vpizz: ["B4", "D5", "F#5"], pad: ["D3", "F#3", "B3", "D4"], timp: ["D3", 0.58] },
  { name: "Em7", bass: "E2", cpizz: ["E3", "G3", "B3"], vpizz: ["B4", "D5", "G5"], pad: ["E3", "G3", "B3", "D4"], timp: ["E3", 0.42] },
  { name: "F#", bass: "F#2", cpizz: ["F#3", "C#4", "A#3"], vpizz: ["A#4", "C#5", "F#5"], pad: ["C#3", "F#3", "A#3", "C#4"], timp: ["F#2", 0.62] },
  { name: "G", bass: "G2", cpizz: ["G3", "D4", "B3"], vpizz: ["B4", "D5", "G5"], pad: ["D3", "G3", "B3", "D4"], timp: ["D3", 0.45] },
  { name: "A", bass: "A2", cpizz: ["A3", "E4", "C#4"], vpizz: ["A4", "C#5", "E5"], pad: ["E3", "A3", "C#4", "E4"], timp: ["A2", 0.64] },
  { name: "Asus4", bass: "A2", cpizz: ["A3", "E4", "D4"], vpizz: ["A4", "D5", "E5"], pad: ["E3", "A3", "D4", "E4"], timp: ["A2", 0.5] },
  { name: "G/B", bass: "B2", cpizz: ["B3", "G3", "D4"], vpizz: ["B4", "D5", "G5"], pad: ["D3", "G3", "B3", "D4"], timp: ["B2", 0.6] },
  // the climb into the mark (tremolo voicings below)
  { name: "Em7", bass: "E2", cpizz: ["E3", "B3"], vpizz: ["B4", "E5", "G5"], timp: ["E3", 0.6] },
  { name: "F#m7", bass: "F#2", cpizz: ["F#3", "C#4"], vpizz: ["C#5", "E5", "A5"], timp: ["F#2", 0.63] },
  { name: "G", bass: "G2", cpizz: ["G3", "D4"], vpizz: ["D5", "G5", "B5"], timp: ["D3", 0.66] },
  { name: "A", bass: "A2", cpizz: ["A3", "E4"], vpizz: ["C#5", "E5", "A5"], timp: ["A2", 0.64] },
  { name: "A7sus4", bass: "A2", cpizz: ["A3", "D4"], vpizz: ["D5", "G5", "A5"], timp: ["A2", 0.6] },
]
/** the climb's tremolo chords, each rising: cello, viola, viola, violin II, violin I */
const CLIMB = [
  ["E3", "B3", "D4", "E4", "G4"],
  ["F#3", "C#4", "E4", "F#4", "A4"],
  ["G3", "B3", "D4", "G4", "B4"],
  ["A3", "C#4", "E4", "A4", "C#5"],
  ["A3", "D4", "E4", "G4", "D5"],
]

export const ANTHEM: Track = {
  key: "anthem",
  name: "Anthem",
  mood: "Cinematic and soaring: an orchestra rising. B minor to D major, a tempo map 94–140 BPM on the cuts (each a dotted quarter), pizzicato and marimba ostinati, timpani, horns with the theme, a tutti landing on Mint's mark",
  buses: [
    ["pizz", "Pizzicato"],
    ["strings", "Strings"],
    ["brass", "Brass"],
    ["winds", "Winds"],
    ["solo", "Solo violin"],
    ["mallets", "Marimba, glock"],
    ["harp", "Harp"],
    ["perc", "Timpani, drums"],
  ],
  span: [0, 17],
  sections: (f) => {
    const T = timesOf(f)
    const c = T.cuts
    return [
      { id: "m-anthem-intro", from: 0, to: c[0], label: "Intro", detail: "the oboe asks the motif in B minor over held strings, the solo violin answers higher; a timpani roll into the cut" },
      { id: "m-anthem-groove", from: c[0], to: c[7], label: "Groove", detail: "pizzicato and marimba ostinati, a timpani stroke and a new bass note on every cut, the bass climbing B to B" },
      { id: "m-anthem-theme", from: c[7], to: c[9], label: "Horns", detail: "the horns state the motif, the strings swerve to G for the long shot" },
      { id: "m-anthem-lift", from: c[9], to: c[14], label: "Lift", detail: "tremolo strings and a timpani roll, a higher chord on every cut, the tempo pressing on into the mark" },
      { id: "m-anthem-landing", from: c[14], to: T.lockup, label: "Landing", detail: "the tutti in D major on the mark (gong, cymbal swell, glock): the horns finish the motif" },
      { id: "m-anthem-lockup", from: T.lockup, to: 17, label: "Lockup", detail: "the motif's peak over G as the lockup forms, the button on D at the cut" },
    ] satisfies Piece[]
  },
  music: (f) => {
    const T = timesOf(f)
    const at = tempoOf(T)
    const c = T.cuts
    const land = c[14]
    const rand = rng(1440)
    const ev: MusicEvent[] = []
    /** humanised: ±ms off the grid, velocity ±amt (hits stay exact: pass ms 0) */
    const hum = (t: number, ms = 5) => t + (rand() * 2 - 1) * ms * 0.001
    const vary = (v: number, amt = 0.06) => Math.max(0.05, Math.min(1, v + (rand() * 2 - 1) * amt))
    const nearTouch = (t: number, w = 0.045) => T.touches.some((x) => Math.abs(x - t) < w)
    const add = (e: MusicEvent) => ev.push(e)
    const note = (inst: string, n: string, t: number, vel: number, dur?: number, o: Partial<MusicEvent> = {}) => add({ inst, note: n, at: t, vel, dur, ...o })

    // ================= the open: 0 – 3.40 =================
    const a1 = T.first
    const a2 = T.second
    // held strings: Bm(add9), common tones held into G, then F# (the dominant) before the cut
    const padO = (n: string, inst: string, from: number, to: number, v: number, o: Partial<MusicEvent> = {}) => note(inst, n, from, v, to - from, { attack: 0.45, release: 0.7, bus: "strings", ...o })
    padO("B2", "cello", a1, a2 + 0.05, 0.34)
    padO("F#3", "viola", a1, a2 + 0.05, 0.3)
    padO("B3", "viola", a1 + 0.04, c[0] - 0.62, 0.28)
    padO("D4", "violin", a1 + 0.08, c[0] - 0.62, 0.24)
    padO("G2", "cello", a2, c[0] - 0.62, 0.36, { attack: 0.3 })
    padO("D3", "viola", a2, c[0] - 0.62, 0.3, { attack: 0.3 })
    const v5 = c[0] - 0.65 // F#: the dominant, for the cut
    padO("F#2", "cello", v5, c[0], 0.42, { attack: 0.25, release: 0.25 })
    padO("C#3", "cello", v5, c[0], 0.36, { attack: 0.25, release: 0.25 })
    padO("A#3", "viola", v5, c[0], 0.34, { attack: 0.25, release: 0.25 })
    padO("C#4", "violin", v5, c[0], 0.3, { attack: 0.25, release: 0.25 })
    // the harp on each line: a chord rolled up from the bass
    const roll = (ns: string[], t: number, v: number, gap = 0.045) => ns.forEach((n, i) => note("harp", n, t + i * gap, vary(v - i * 0.02, 0.03), undefined, { bus: "harp", pan: 0.32, send: 0.42 }))
    roll(["B1", "F#2", "B2", "D3"], a1, 0.42)
    roll(["G1", "D2", "B2", "D3"], a2, 0.42)
    // the oboe asks it (1 5 6 5, B minor), the solo violin answers a third higher (1 5 6 7, over G, to F#)
    const ob = (n: string, t: number, d: number, v: number) => note("oboe", n, t, v, d, { bus: "winds", pan: 0.08, send: 0.45, release: 0.45 })
    ob("B4", a1, 0.24, 0.46)
    ob("F#5", a1 + 0.27, 0.6, 0.54)
    ob("G5", a1 + 0.9, 0.17, 0.5)
    ob("F#5", a1 + 1.08, 0.72, 0.46)
    const sv = (n: string, t: number, d: number, v: number, o: Partial<MusicEvent> = {}) => note("solo-violin", n, t, v, d, { bus: "solo", pan: -0.16, send: 0.46, ...o })
    sv("D5", a2, 0.25, 0.46)
    sv("A5", a2 + 0.27, 0.53, 0.54)
    sv("B5", a2 + 0.82, 0.17, 0.52)
    sv("C#6", a2 + 1.0, c[0] - (a2 + 1.0), 0.58, { env: [[0, -3], [c[0] - a2 - 1.0, 1]] })
    // …and it climbs into the cut, a held D over the montage's first bar, fading
    sv("D6", c[0], 1.6, 0.56, { env: [[0, 0], [0.5, -4], [1.6, -14]], release: 0.6 })
    // a timpani roll on F# and a short cymbal swell, both peaking on the cut
    note("timp-roll", "F#2", c[0] - 0.9, 0.62, 0.87, { bus: "perc", env: [[0, -22], [0.55, -9], [0.87, -1]], release: 0.03 })
    add({ key: "swell-short", at: c[0], lufs: -34, bus: "perc", pan: 0.2, send: 0.4 })
    // the cut: the low strings dig in on B with the timpani
    note("cello", "B2", c[0], 0.62, 0.32, { bus: "strings", release: 0.3, attack: 0.005 })
    note("bass", "B1", c[0], 0.58, 0.32, { bus: "strings", release: 0.3, attack: 0.005, hp: 38 })

    // ================= the montage and the climb: 3.40 – 14.40 =================
    /** the overall rise: 0 at the cut in, 1 at the mark */
    const rise = (t: number) => Math.max(0, Math.min(1, (t - c[0]) / (land - c[0])))
    for (let i = 0; i < 14; i++) {
      const ch = CHORDS[i]
      const p0 = POS[i]
      const len = POS[i + 1] - p0
      const t0 = c[i]
      const t1 = c[i + 1]
      const climb = i >= 9
      // the violins' pizz: 16ths, cells of three (L H M), the fast shots in twos (L H M H)
      const [L, M, H] = ch.vpizz
      const cell = len === 4 ? [L, H, M, H] : len === 10 ? [L, H, M, L, H, M, L, H, M, H] : [L, H, M, L, H, M]
      for (let j = 0; j < len; j++) {
        // (the plucks leave the last two 16ths before the mark to the flute's run: a breath, so the tutti lands)
        if (i === 13 && j >= len - 2) continue
        const t = j === 0 ? t0 : hum(at(p0 + j), 4)
        const strong = j === 0 ? 0.16 : (len === 4 ? j === 2 : j % 3 === 0) ? 0.07 : 0
        let v = vary(0.38 + 0.22 * rise(t) + strong, 0.05)
        const near = j > 0 && nearTouch(t, 0.075)
        if (near) v *= 0.6
        note("violin-pizz", cell[j], t, v, undefined, { bus: "pizz", pan: -0.34, send: 0.28, lp: near ? 2400 : undefined })
        // the marimba under it: one note on the second cut (4.35, else lost in the 16ths), the cells' starts from 5.25,
        // every note from F# (6.90), softer
        const doubled = i >= 4 || (i >= 2 && (len === 4 ? j % 2 === 0 : j % 3 === 0)) || (i === 1 && j === 0)
        if (doubled && !near) note("marimba", cell[j], t === t0 ? t0 : hum(at(p0 + j), 3), vary(0.3 + 0.18 * rise(t) + strong * 0.6, 0.05), undefined, { bus: "mallets", pan: 0.3, send: 0.26 })
      }
      // the cellos' pizz in 8ths, the basses' on the cut
      ch.cpizz.forEach((n, k) => {
        if (2 * k >= len) return
        const t = k === 0 ? t0 : hum(at(p0 + 2 * k), 4)
        note("cello-pizz", n, t, vary(k === 0 ? 0.66 + 0.2 * rise(t) : 0.48 + 0.15 * rise(t), 0.05), undefined, { bus: "pizz", pan: 0.24 })
      })
      if (len === 10) for (const k of [3, 4]) note("cello-pizz", ch.cpizz[k - 2], hum(at(p0 + 2 * k), 4), vary(0.5, 0.05), undefined, { bus: "pizz", pan: 0.24 })
      note("bass-pizz", ch.bass, t0, vary(0.46 + 0.12 * rise(t0), 0.03), undefined, { bus: "pizz", pan: 0.08, hp: 45 })
      // the timpani's stroke on every cut, strong and weak in turn
      if (ch.timp) note("timpani", ch.timp[0], t0, i === 0 ? ch.timp[1] - 0.04 : ch.timp[1], undefined, { bus: "perc" })
      // held strings change on every cut in the montage
      if (ch.pad && !climb) {
        const lv = 0.3 + 0.16 * rise(t0)
        ch.pad.forEach((n, k) => {
          const inst = k === 0 ? "cello" : k === 3 ? "violin" : "viola"
          // from the horns' entrance the violins' voice doubles them an octave up (written below)
          if (k === 3 && i >= 7) return
          note(inst, n, t0, vary(lv, 0.03), t1 - t0 + 0.04, { bus: "strings", attack: 0.07, release: 0.35 })
        })
      }
      // the climb: tremolo strings, a higher chord on every cut, swelling
      if (climb) {
        const k = i - 9
        const lv = 0.48 + 0.24 * (k / 4) - (k === 4 ? 0.04 : 0)
        const insts = ["cello-trem", "viola-trem", "viola-trem", "violin-trem", "violin-trem"]
        const pans = [0.26, -0.04, 0.06, -0.18, -0.38]
        CLIMB[k].forEach((n, q) =>
          note(insts[q], n, t0, vary(lv + (q === 4 ? 0.04 : 0), 0.03), t1 - t0 + 0.03, { bus: "strings", attack: 0.03, release: 0.25, pan: pans[q], env: [[0, -1.5], [t1 - t0, 0.4]] }),
        )
        // the basses held under it, dropping an octave at G for the approach to the dominant
        const bn = ["E2", "F#2", "G1", "A1", "A1"][k]
        note("bass", bn, t0, vary(0.5 + 0.3 * (k / 4), 0.02), t1 - t0 + 0.03, { bus: "strings", attack: 0.03, release: 0.3 })
      }
    }

    // the violins' descant, held over the montage (from F#: C# D E … D)
    const desc: [number, string][] = [[4, "C#5"], [5, "D5"], [6, "E5"], [8, "D5"]]
    desc.forEach(([i, n], k) => {
      const to = k + 1 < desc.length ? c[desc[k + 1][0]] : c[9]
      note("violin", n, c[i], vary(0.4 + 0.05 * k, 0.02), to - c[i] + 0.05, { bus: "strings", attack: 0.12, release: 0.4, pan: -0.36, lp: 5000 })
    })
    // the harp joins at the A (8.65): the cellos' pizz an octave up, in 8ths, to the climb
    for (let p = POS[6]; p < POS[9]; p += 2) {
      const i = POS.findIndex((x, k) => x <= p && p < POS[k + 1])
      const ch = CHORDS[i]
      const k = ((p - POS[i]) / 2) % ch.cpizz.length
      const n = ch.cpizz[k]
      const hi = n.replace(/(\d)$/, (d) => String(+d + 1))
      note("harp", hi, p === POS[i] ? c[i] : hum(at(p), 4), vary(0.4, 0.05), undefined, { bus: "harp", pan: 0.36 })
    }

    // the horns ask the motif (9.55): D (the sus4) — A over G/B — B — A, into the climb
    const hornQ: [number, string, number][] = [
      [POS[7], "D3", 0.56],
      [POS[8], "A3", 0.66],
      [POS[8] + 6, "B3", 0.64],
      [POS[8] + 8, "A3", 0.62],
    ]
    // …and climbs with the bass to the dominant (the pickup into the mark is the theme's, below)
    const hornClimb: [number, string, number][] = [
      [POS[9], "E3", 0.6],
      [POS[10], "F#3", 0.63],
      [POS[11], "G3", 0.66],
      [POS[12], "A3", 0.7],
    ]
    const hornLine = [...hornQ, ...hornClimb]
    hornLine.forEach(([p, n, v], k) => {
      const t = POS.includes(p) ? c[POS.indexOf(p)] : at(p)
      const to = k + 1 < hornLine.length ? at(hornLine[k + 1][0]) : c[13]
      // two horns in unison, a little apart (the second a dynamic softer, so they never sum as one)
      note("horn", n, t, v, to - t + 0.03, { bus: "brass", pan: -0.22, cents: -3, release: 0.3 })
      note("horn", n, t + 0.014, v - 0.06, to - t + 0.02, { bus: "brass", pan: -0.4, cents: 5, release: 0.3, layer: v < 0.65 ? 1 : 2 })
    })
    // the violins' held voice doubles the horns an octave up, to the climb
    hornQ.forEach(([p, n, v], k) => {
      const t = POS.includes(p) ? c[POS.indexOf(p)] : at(p)
      const to = k + 1 < hornQ.length ? at(hornQ[k + 1][0]) : c[9]
      note("violin", n.replace(/(\d)$/, (d) => String(+d + 1)), t, v - 0.16, to - t + 0.04, { bus: "strings", attack: 0.06, release: 0.3, pan: -0.24 })
    })
    // trombones under the long shot (G/B), soft, then the climb's weight from G
    const tbn = (ns: string[], t: number, to: number, v: number, o: Partial<MusicEvent> = {}) => ns.forEach((n, q) => note("trombone", n, t + q * 0.006, vary(v, 0.02), to - t + 0.03, { bus: "brass", attack: 0.08, release: 0.35, ...o }))
    tbn(["B2", "D3", "G3"], c[8], c[9], 0.36, { attack: 0.25 })
    tbn(["D3", "G3", "B3"], c[11], c[12], 0.46)
    tbn(["E3", "A3", "C#4"], c[12], c[13], 0.54)
    tbn(["E3", "G3", "D4"], c[13], land - 0.02, 0.6, { env: [[0, -2], [land - c[13], 0]] })
    note("tuba", "A1", c[12], 0.5, land - c[12] - 0.02, { bus: "brass", env: [[0, -3], [land - c[12], 0]] })
    // the timpani roll on the dominant from A, swelling into the mark (strokes on its cuts, above)
    note("timp-roll", "A2", c[12] + 0.02, 0.66, land - c[12] - 0.05, { bus: "perc", env: [[0, -16], [land - c[12] - 0.5, -9], [land - c[12] - 0.05, -4]], release: 0.03 })
    // the flute runs up the last pulse to the theme's A, the clarinet a third under it
    ;["B4", "C#5", "D5", "E5", "F#5", "G5"].forEach((n, j) => note("flute", n, j === 0 ? c[13] : hum(at(POS[13] + j), 3), 0.44 + 0.05 * j, 0.1, { bus: "winds", pan: -0.2 }))
    ;["G4", "A4", "B4", "C#5", "D5", "E5"].forEach((n, j) => note("clarinet", n, j === 0 ? c[13] : hum(at(POS[13] + j), 3), 0.38 + 0.05 * j, 0.1, { bus: "winds", pan: -0.04 }))
    // the concert bass drum, felt more than heard: the entrance, the bar lines, the climb
    const drum = (k: string, t: number, lufs: number) => add({ key: k, at: t, lufs, bus: "perc", pan: 0.04, send: 0.3, hp: 32 })
    drum("drum-5", c[0], -30)
    ;[4, 6, 8].forEach((i) => drum("drum-3", c[i], -36))
    drum("drum-3", c[9], -33)
    drum("drum-5", c[11], -31)
    drum("drum-5", c[13], -32)
    // the suspended cymbal, rolled up through the climb to the mark
    add({ key: "swell", at: land, lufs: -30, bus: "perc", pan: 0.18, send: 0.4 })

    // ================= the landing: 14.40 – 17 =================
    const lp = (q: number) => at(80 + q) // 16ths from the mark
    const lock = T.lockup
    const end = T.end
    // the theme, finished: D (the pickup, on the last cut) — A (the mark) — B C# — D (the peak, the lockup)
    const theme: [number, string][] = [[-6, "D"], [0, "A"], [10, "B"], [11, "C#"], [12, "D"]]
    const tOf = (q: number) => (q === -6 ? c[13] : q === 0 ? land : q === 12 ? lock : lp(q))
    // (the peak a little under the mark: it's the second lift, the mark the first)
    const line = (inst: string, base: number, v: number, o: Partial<MusicEvent> = {}, unison = 0, pickup = false, peak = -0.04) =>
      theme.forEach(([q, n], k) => {
        if (k === 0 && !pickup) return
        const oc = base + (n === "C#" || k === 4 ? 1 : 0)
        const t = tOf(q)
        const to = k + 1 < theme.length ? tOf(theme[k + 1][0]) : end
        note(inst, `${n}${oc}`, t + (k ? unison : 0), k === 0 ? v - 0.12 : k === 4 ? v + peak : v, to - t + 0.02, o)
      })
    // horns, four in two unisons; the violins II an octave up; violins I (tremolo), oboe and flute two
    line("horn", 3, 0.86, { bus: "brass", pan: -0.2, cents: -3, release: 0.35 }, 0, true, -0.08)
    line("horn", 3, 0.74, { bus: "brass", pan: -0.42, cents: 5, release: 0.35, layer: 2 }, 0.024, true, -0.08)
    line("violin", 4, 0.9, { bus: "strings", pan: -0.2, attack: 0.04, release: 0.4 })
    line("violin-trem", 5, 0.92, { bus: "strings", pan: -0.38, attack: 0.03, release: 0.4 })
    line("oboe", 5, 0.68, { bus: "winds", pan: 0.04, release: 0.35 })
    line("flute-long", 5, 0.64, { bus: "winds", pan: -0.16, release: 0.4 })
    // the harmony: D (held), G under the peak; violas, cellos, basses, trombones, tuba
    const hold = (inst: string, ns: string[], t: number, to: number, v: number, o: Partial<MusicEvent> = {}) => ns.forEach((n, q) => note(inst, n, t + q * 0.004, vary(v, 0.02), to - t + 0.02, { bus: "strings", attack: 0.03, release: 0.4, ...o }))
    const six = lp(6) // D/F#: the bass climbs under the held fifth
    hold("viola", ["F#3", "A3", "F#4"], land, lock, 0.86)
    hold("violin-trem", ["F#5"], land, lock, 0.8, { pan: -0.12 })
    hold("viola", ["G3", "B3", "G4"], lock, end, 0.7)
    hold("cello", ["D3"], land, lock, 0.88)
    hold("cello", ["G2", "D3"], lock, end, 0.7)
    hold("cello-trem", ["A3"], land, lock, 0.62)
    hold("cello-trem", ["B3"], lock, end, 0.56)
    hold("bass", ["D2"], land, six, 0.82, { hp: 36 })
    hold("bass", ["F#2"], six, lock, 0.78, { hp: 36 })
    hold("bass", ["G1"], lock, end, 0.66, { hp: 40 })
    tbn(["D3", "F#3", "A3"], land + 0.008, lock, 0.72, { attack: 0.04 })
    tbn(["D3", "G3", "B3"], lock, end, 0.7, { attack: 0.05 })
    note("tuba", "D2", land, 0.74, six - land + 0.02, { bus: "brass", attack: 0.03 })
    note("tuba", "F#2", six, 0.68, lock - six + 0.02, { bus: "brass", attack: 0.05 })
    note("tuba", "G2", lock, 0.62, end - lock + 0.02, { bus: "brass", attack: 0.05 })
    note("bass-pizz", "F#2", six, 0.58, undefined, { bus: "pizz", pan: 0.08, hp: 40 })
    note("timpani", "F#2", six, 0.48, undefined, { bus: "perc" })
    // the pizz and marimba go on, broader, in D then G
    for (let q = 0; q < 16; q++) {
      const t = q === 0 ? land : q === 12 ? lock : hum(lp(q), 4)
      const cellD = q < 12 ? ["D5", "A5", "F#5", "A5"] : ["D5", "B5", "G5", "B5"]
      const n = cellD[q % 4]
      const strong = q % 4 === 0 ? 0.12 : 0
      let v = vary(0.5 + strong * 0.8, 0.04)
      if (q && nearTouch(t)) v *= 0.55
      note("violin-pizz", n, t, v, undefined, { bus: "pizz", pan: -0.34, send: 0.28 })
      if (q % 2 === 0) note("marimba", n, t, vary(0.36 + strong * 0.6, 0.03), undefined, { bus: "mallets", pan: 0.3 })
      if (q % 2 === 0) note("cello-pizz", q < 12 ? ["D3", "A3"][(q / 2) % 2] : ["G2", "D3"][(q / 2) % 2], t, vary(0.6, 0.03), undefined, { bus: "pizz", pan: 0.24 })
    }
    note("bass-pizz", "D2", land, 0.7, undefined, { bus: "pizz", pan: 0.08, hp: 40 })
    note("bass-pizz", "G2", lock, 0.6, undefined, { bus: "pizz", pan: 0.08, hp: 40 })
    // the mark: timpani and the bass drum, the gong, the cymbal's peak (above), triangle and glock
    note("timpani", "D3", land, 0.76, undefined, { bus: "perc" })
    drum("drum-7", land, -29.5)
    add({ key: "gong", at: land, lufs: -31, bus: "perc", pan: -0.1, send: 0.45 })
    add({ key: "tri-3", at: land, lufs: -33, bus: "perc", pan: 0.3 })
    const glock = (n: string, t: number, v: number) => note("glock", n, t, v, undefined, { bus: "mallets", pan: 0.18, send: 0.5 })
    glock("D7", land, 0.5)
    glock("A6", land + 0.004, 0.4)
    // the flip to paper
    glock("F#6", T.flip, 0.5)
    add({ key: "tri-1", at: T.flip, lufs: -36, bus: "perc", pan: 0.34 })
    glock("A6", lp(6), 0.42)
    // the harp: up the D chord on the mark, up the G chord into the lockup
    ;["A2", "D3", "F#3", "A3", "D4", "F#4", "A4", "D5"].forEach((n, k) => note("harp", n, land + k * 0.028, vary(0.5 - k * 0.01, 0.02), undefined, { bus: "harp", pan: 0.34 }))
    const up9 = ["G3", "B3", "D4", "G4", "B4", "D5", "G5", "B5", "D6"]
    up9.forEach((n, k) => note("harp", n, lock - (up9.length - 1 - k) * 0.03, vary(0.36 + k * 0.012, 0.02), undefined, { bus: "harp", pan: 0.34 }))
    // the lockup: the peak's glock, a triangle; a short timpani roll into the button
    glock("D7", lock, 0.5)
    glock("G6", lock + 0.004, 0.4)
    add({ key: "tri-2", at: lock, lufs: -35, bus: "perc", pan: 0.3 })
    note("timpani", "D3", lock, 0.56, undefined, { bus: "perc" })
    note("timp-roll", "D3", lock + 0.14, 0.56, end - lock - 0.17, { bus: "perc", env: [[0, -18], [end - lock - 0.17, -3]], release: 0.03 })
    add({ key: "swell-short", at: end, lufs: -31, bus: "perc", pan: 0.2, send: 0.4 })

    // ================= the button: 16.90 =================
    // (an orchestra, not a sampler: each section a few ms apart, its notes spread a little)
    let lag = 0
    const B = (inst: string, ns: string[], v: number, d: number | undefined, o: Partial<MusicEvent> = {}) => {
      const at0 = end + lag
      lag = (lag + 0.007) % 0.028
      ns.forEach((n, q) => note(inst, n, at0 + q * 0.006, v, d, o))
    }
    B("horn", ["D3", "F#3", "A3", "D4"], 0.68, 0.2, { bus: "brass", release: 0.4 })
    B("trombone", ["D3", "F#3", "A3"], 0.66, 0.2, { bus: "brass", release: 0.35 })
    B("tuba", ["D2"], 0.66, 0.2, { bus: "brass", release: 0.35 })
    B("violin-trem", ["A5", "D6"], 0.8, 0.22, { bus: "strings", release: 0.35, pan: -0.38 })
    B("violin", ["F#4", "D5"], 0.78, 0.22, { bus: "strings", release: 0.35, pan: -0.2 })
    B("viola", ["A3", "F#4"], 0.76, 0.22, { bus: "strings", release: 0.35 })
    B("cello", ["D3"], 0.8, 0.22, { bus: "strings", release: 0.35 })
    B("bass", ["D2"], 0.8, 0.22, { bus: "strings", release: 0.35 })
    B("oboe", ["D6"], 0.62, 0.2, { bus: "winds", release: 0.3 })
    B("flute-long", ["A5"], 0.58, 0.2, { bus: "winds", release: 0.3 })
    B("violin-pizz", ["D5", "A5"], 0.52, undefined, { bus: "pizz", pan: -0.34 })
    B("cello-pizz", ["D3"], 0.62, undefined, { bus: "pizz", pan: 0.24 })
    B("bass-pizz", ["D2"], 0.58, undefined, { bus: "pizz", pan: 0.08, hp: 40 })
    B("marimba", ["D5"], 0.38, undefined, { bus: "mallets", pan: 0.3 })
    B("harp", ["D2", "D3"], 0.62, undefined, { bus: "harp", pan: 0.34 })
    note("timpani", "D3", end + 0.004, 0.62, undefined, { bus: "perc" })
    drum("drum-5", end, -33)
    add({ key: "tri-4", at: end, lufs: -34, bus: "perc", pan: 0.3 })
    glock("D7", end, 0.6)
    // (the held notes over the lockup let go into the button; the lot rings out in the hall by about 17.4 s)
    // the montage and the climb a touch up against the mark, so the tutti needn't be pushed into the limiter
    for (const e of ev) if (e.at >= c[0] && e.at < land - 0.001) e.db = (e.db ?? 0) + 0.4
    // and nothing rings on past the button's ring (the gong, the timpani, the glock): all let go by about 17.4 s
    const stop = end + 0.25
    for (const e of ev)
      if (e.dur == null || e.at + e.dur > stop) {
        e.dur = Math.max(0.04, stop - e.at)
        e.release = Math.min(e.release ?? 0.3, 0.3)
      }
    return ev
  },
}
