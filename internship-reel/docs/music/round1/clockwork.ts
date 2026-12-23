/**
 * Clockwork: playful, clever, precise and joyful. A machine of mallets and plucks in F (Mixolydian: its E♭), on a
 * sixteenth clock whose bars are the shots. Each shot is a gear: its sixteenths grouped 3+2+2, 2+2+3 or 3+3+2, a new
 * chord and register on its cut, its figure starting again there.
 *
 * The motif is a chain of falling thirds, each a step lower (C–A, B♭–G, A–F: degrees 5 3, 4 2, 3 1), in the rhythm
 * "DA-da · DA-da · DA-da". It's played as a hocket: the marimba strikes each group's first note (the tooth), the harp
 * the third under it, and the gaps are filled by a third player (violin pizz, then a cheeky clarinet). Every gear is
 * the motif on its chord. A music box states it at 0.30, the harp answers it upside down (rising) at 1.90, and at
 * 14.40 it lands rising, over the falling gears, with the strings.
 *
 * The clock: shots of 7 sixteenths speeding up 110 → 131 BPM (the machine spinning up), then 8, 8, 7, 12 around
 * 128, the tempo eased across every cut rather than stepped (clock()). The last five cuts are stop-time: the band
 * stops, a hit lands on each, the bass climbing B♭ → E under a tremolo swell, a wind-up run into 14.40. The landing
 * runs at 126: 16 sixteenths to the lockup (16.30), then a 3+2 pickup to the button (16.90).
 */
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"
import { midi, up } from "../write"

/** A sixteenth clock through pins ([sixteenth, film s], in order): each stretch between two pins holds its count of
    sixteenths exactly, and the tempo eases across the pins instead of stepping (smoothed, each stretch refitted to
    its pins, until it settles). Past the ends it goes on at the end's tempo */
function clock(pins: [number, number][]) {
  const s0 = pins[0][0]
  const n = pins[pins.length - 1][0] - s0
  let d = new Array<number>(n).fill(0)
  for (let i = 0; i + 1 < pins.length; i++) for (let k = pins[i][0]; k < pins[i + 1][0]; k++) d[k - s0] = (pins[i + 1][1] - pins[i][1]) / (pins[i + 1][0] - pins[i][0])
  for (let it = 0; it < 200; it++) {
    const e = d.map((x, k) => (k === 0 || k === n - 1 ? x : (d[k - 1] + 2 * x + d[k + 1]) / 4))
    for (let i = 0; i + 1 < pins.length; i++) {
      const [a, ta] = pins[i]
      const [b, tb] = pins[i + 1]
      let sum = 0
      for (let k = a; k < b; k++) sum += e[k - s0]
      for (let k = a; k < b; k++) e[k - s0] *= (tb - ta) / sum
    }
    d = e
  }
  const T = [pins[0][1]]
  for (const x of d) T.push(T[T.length - 1] + x)
  return (s: number) => {
    const k = s - s0
    if (k <= 0) return T[0] + k * d[0]
    if (k >= n) return T[n] + (k - n) * d[n - 1]
    const i = Math.floor(k)
    return T[i] + (k - i) * d[i]
  }
}

/** a small seeded random, so every render is the same performance */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One gear: its groups (sixteenths), each group's tooth (the marimba) and its partner (the harp: the third under,
    or over when the motif's turned up), the bass on the cut and on the last group, the cello pizz on the second
    group, the log drum's pitch, and what plucks the gaps (a 3-group's third sixteenth) */
type Gear = {
  g: number[]
  teeth: [string, string][]
  bass: string[]
  cello: string
  log: string
  fill?: string[]
  /** who fills: violin pizz or the clarinet */
  filler?: "violin-pizz" | "clarinet"
  /** the glock doubles the teeth (or only the first, on the cut) */
  glock?: "all" | "cut"
  flute?: boolean
}

// the gears, a shot each (3.40 … 10.40): phrase one in 7s, speeding up; phrase two in 3+3+2, the lift at the eighth
const GEARS: Gear[] = [
  // F: the motif where the music box left it, low-middle
  { g: [3, 2, 2], teeth: [["C5", "A4"], ["Bb4", "G4"], ["A4", "F4"]], bass: ["F2", "C3"], cello: "C3", log: "F3", glock: "cut" },
  // C/E: up a gear, the grouping turned round
  { g: [2, 2, 3], teeth: [["G5", "E5"], ["F5", "D5"], ["E5", "C5"]], bass: ["E2", "G2"], cello: "C3", log: "E3" },
  // Dm7: back down; violin pizz in the gap
  { g: [3, 2, 2], teeth: [["A4", "F4"], ["G4", "E4"], ["F4", "D4"]], bass: ["D2", "A2"], cello: "F3", log: "D3", fill: ["C5"], filler: "violin-pizz" },
  // B♭: the motif's E♭, F Mixolydian's colour
  { g: [2, 2, 3], teeth: [["F5", "D5"], ["Eb5", "C5"], ["D5", "Bb4"]], bass: ["Bb1", "F2"], cello: "D3", log: "D3", fill: ["C5"], filler: "violin-pizz" },
  // Csus → C: the motif turned up (rising thirds), the glock joining: it winds into phrase two
  { g: [3, 2, 2], teeth: [["C5", "E5"], ["D5", "F5"], ["E5", "G5"]], bass: ["C2", "G2"], cello: "Bb2", log: "E3", fill: ["Bb4"], filler: "violin-pizz", glock: "all" },
  // F/A: phrase two, 3+3+2, an octave up; the clarinet takes the gaps
  { g: [3, 3, 2], teeth: [["C6", "A5"], ["Bb5", "G5"], ["A5", "F5"]], bass: ["A1", "F2"], cello: "C3", log: "F3", fill: ["C5", "Eb5"], filler: "clarinet", glock: "all" },
  // B♭add9
  { g: [3, 3, 2], teeth: [["F5", "D5"], ["Eb5", "C5"], ["D5", "Bb4"]], bass: ["Bb1", "F2"], cello: "D3", log: "D3", fill: ["D5", "F5"], filler: "clarinet", glock: "all" },
  // E♭ (Lydian: its A): the lift, high, the flute and the strings in
  { g: [3, 2, 2], teeth: [["Bb5", "G5"], ["A5", "F5"], ["G5", "Eb5"]], bass: ["Eb2", "Bb2"], cello: "G2", log: "D#3", fill: ["G5"], filler: "clarinet", glock: "all", flute: true },
  // Dm7 → Dm7/C: the long shot, four teeth (3+3+3+3), the bass walking
  { g: [3, 3, 3, 3], teeth: [["A5", "F5"], ["G5", "E5"], ["F5", "D5"], ["E5", "C5"]], bass: ["D2", "A2", "C2", "G2"], cello: "F3", log: "D3", fill: ["D5", "F5", "C5", "Bb4"], filler: "clarinet", glock: "all", flute: true },
]

/** where each player sits and which stem it's on */
const SEAT: Record<string, { bus: string; pan: number }> = {
  marimba: { bus: "mallets", pan: -0.16 },
  glock: { bus: "mallets", pan: 0.18 },
  harp: { bus: "harp", pan: 0.32 },
  "violin-pizz": { bus: "pizz", pan: -0.36 },
  "cello-pizz": { bus: "pizz", pan: 0.26 },
  "bass-pizz": { bus: "pizz", pan: 0.06 },
  clarinet: { bus: "winds", pan: -0.24 },
  flute: { bus: "winds", pan: -0.1 },
  violin: { bus: "strings", pan: -0.32 },
  viola: { bus: "strings", pan: -0.08 },
  cello: { bus: "strings", pan: 0.24 },
  bass: { bus: "strings", pan: 0.1 },
  "violin-trem": { bus: "strings", pan: -0.32 },
  "viola-trem": { bus: "strings", pan: -0.08 },
  "cello-trem": { bus: "strings", pan: 0.24 },
  "solo-violin": { bus: "strings", pan: -0.14 },
  logdrum: { bus: "perc", pan: 0.24 },
  clap: { bus: "drums", pan: 0.02 },
  claps: { bus: "drums", pan: 0 },
  snap: { bus: "drums", pan: 0.3 },
  rim: { bus: "drums", pan: -0.18 },
  shaker: { bus: "drums", pan: -0.32 },
}

/** the film's moments the music is written to */
function moments(f: FilmTimes) {
  const montage = f.scenes.find((s) => s.id === "s-montage") ?? { from: 3.4, to: 14.4 }
  const cuts = f.cuts.filter((t) => t >= montage.from - 1e-6 && t < montage.to - 1e-6)
  const land = montage.to
  const lockup = f.cue("c-mint-lockup")?.from ?? land + 1.9
  const end = f.cuts.find((t) => t > lockup + 0.1) ?? lockup + 0.6
  return { first: f.cue("c-open-first")?.from ?? 0.3, second: f.cue("c-open-second")?.from ?? 1.9, cuts, land, lockup, end }
}

function score(f: FilmTimes): MusicEvent[] {
  const m = moments(f)
  const E: MusicEvent[] = []
  const rnd = random(1207)
  const FPS = 30
  // the touches the effects play (a finger on the glass): the band gives them room
  // (a tap's click is at its frame; a swipe's slide starts there and peaks a little after)
  const touches = f.cues.filter((c) => /tap|press|swipe|roll/.test(c.label) && c.from < m.end).map((c) => ({ at: Math.ceil(c.from * FPS - 1e-6) / FPS, long: /swipe|roll/.test(c.label) }))
  /** a bright note at `t` would cover a touch: one lands just after it (inside its ring), or a swipe is sliding */
  const crowded = (t: number, ring = 0.12) => touches.some((x) => x.at - t > -0.03 && x.at - t < (x.long ? Math.max(0.05, ring - 0.05) : ring)) || touches.some((x) => x.long && t - x.at > 0 && t - x.at < 0.25)
  const LOW = new Set(["bass-pizz", "cello-pizz", "bass", "cello", "cello-trem"])
  const KIT = new Set(["clap", "claps", "snap", "rim", "shaker"])

  /** a note, a little off the grid (±4 ms) and its velocity humanised; `exact`: on its time (the hits) */
  const play = (at: number, inst: string, note: string, vel: number, o: Partial<MusicEvent> = {}, exact = false) => {
    let v = vel + (rnd() - 0.5) * 0.14
    // (a short bright note on a touch is left out; the rest play under it, softer; held notes are dipped instead: pad())
    const rings = KIT.has(inst) || inst === "glock" || inst === "flute" || inst === "clarinet"
    if (!exact && !LOW.has(inst) && !o.dur && crowded(at, rings ? 0.28 : 0.12)) {
      if (rings) return
      v *= 0.55
    }
    const seat = SEAT[inst] ?? { bus: undefined, pan: undefined }
    const low = inst === "bass-pizz" ? { db: -6, hp: 40, dur: 0.42, release: 0.16 } : {}
    E.push({ at: exact ? at : at + (rnd() - 0.5) * 0.008, inst, note, vel: Math.max(0.06, Math.min(1, v)), bus: seat.bus, pan: seat.pan, ...low, ...o })
  }
  const hit = (at: number, inst: string, note: string, vel: number, o: Partial<MusicEvent> = {}) => play(at, inst, note, vel, o, true)
  const chord = (at: number, inst: string, notes: string[], vel: number, o: Partial<MusicEvent> = {}, exact = true) =>
    notes.forEach((n, i) => play(at + (inst === "harp" ? i * 0.011 : 0), inst, n, vel - i * 0.03, o, exact && i === 0))
  const sound = (at: number, key: string, lufs: number, o: Partial<MusicEvent> = {}) => E.push({ at, key, lufs, ...o })
  const kit = (at: number, inst: string, vel: number, exact = false) => play(at, inst, "C4", vel, {}, exact)

  // --- the clock: the open and the montage's gears, a sixteenth at a time ---
  const groove = m.cuts.slice(0, GEARS.length + 1) // 3.40 … 11.80: nine gears and where they stop
  const PREFER = [7, 7, 7, 7, 7, 8, 8, 7, 12]
  const counts = groove.slice(1).map((t, i) => {
    const gap = t - groove[i]
    const want = PREFER[i] ?? Math.round(gap / 0.12)
    return 15 / (gap / want) > 100 && 15 / (gap / want) < 145 ? want : Math.max(4, Math.round(gap / 0.12))
  })
  const S: number[] = [23]
  for (const c of counts) S.push(S[S.length - 1] + c)
  const C = clock([[0, m.first], [12, m.second], ...S.map((s, i) => [s, groove[i]] as [number, number])])

  // ================= the open (0 – 3.40): a music box, the harp's answer, a tick-tock winding up =================
  // the motif as a music box: even eighths, the marimba and the glock an octave over it
  const BOX = ["C", "A", "Bb", "G", "A", "F"]
  BOX.forEach((n, i) => {
    const at = C(2 * i)
    const v = [0.44, 0.36, 0.4, 0.34, 0.38, 0.42][i]
    play(at, "marimba", `${n}5`.replace("Bb5", "Bb4").replace(/^(A|G|F)5$/, "$14"), v, {}, i === 0)
    play(at, "glock", `${n}6`.replace(/^(A|G|F|Bb)6$/, "$15"), v - 0.08, { send: 0.55 }, i === 0)
  })
  // a soft open fifth under it, and the harp's low C as the motif turns
  chord(m.first, "harp", ["F2", "C3"], 0.32, { send: 0.45 })
  // the harp answers: the motif upside down (rising thirds), in its own rhythm, doubled an octave up
  ;[["F4", 0], ["A4", 1], ["G4", 3], ["Bb4", 4], ["A4", 6], ["C5", 7]].forEach(([n, p], i) => {
    const at = C(12 + (p as number))
    play(at, "harp", n as string, 0.5 + i * 0.015, {}, p === 0)
    play(at, "harp", (n as string).replace("4", "5").replace("C5", "C6"), 0.34, { pan: 0.4 }, p === 0)
  })
  play(C(15), "harp", "C2", 0.36, { send: 0.4 })
  // the tick-tock: tocks low (cello pizz, the log drum), ticks higher (marimba, violin pizz), rising, eighths then sixteenths
  const TICK: [number, "tock" | "tick", string][] = [[15, "tock", "G3"], [17, "tick", "C4"], [19, "tock", "A3"], [20, "tick", "D4"], [21, "tock", "Bb3"], [22, "tick", "E4"]]
  TICK.forEach(([s, kind, n], i) => {
    const v = 0.34 + i * 0.05
    if (kind === "tock") {
      play(C(s), "cello-pizz", n, v)
      play(C(s), "logdrum", "D3", v - 0.06)
    } else {
      play(C(s), "marimba", n, v)
      play(C(s), "violin-pizz", n, v - 0.04)
      kit(C(s), "rim", v + 0.2)
    }
  })

  // ================= the montage's gears (3.40 – 11.80) =================
  GEARS.forEach((G, k) => {
    if (k >= S.length - 1) return
    const s = S[k]
    const T = (p: number) => C(s + p)
    const starts = G.g.reduce<number[]>((a, n) => [...a, a[a.length - 1] + n], [0]).slice(0, -1)
    const last = starts[starts.length - 1]
    const phrase2 = k >= 5
    const lift = k >= 7
    const lvl = phrase2 ? 0.54 + k * 0.025 : 0.48 + k * 0.035
    // (the glock's lowest bar is G5: teeth under F5 are doubled an octave up, all of the gear's, so it keeps its shape)
    const glockUp = G.teeth.some(([top]) => midi(top) < midi("F5"))
    // the bass: on the cut, then on the last group (the long gear walks: a note a group)
    G.bass.forEach((b, i) => {
      const p = G.bass.length > 2 ? starts[i] : i === 0 ? 0 : last
      play(T(p), "bass-pizz", b, i === 0 ? Math.min(0.76, lvl + 0.16) : Math.min(0.62, lvl), {}, p === 0)
    })
    play(T(starts[1]), "cello-pizz", G.cello, lvl - 0.02)
    // the teeth and their partners: the motif, hocketed
    starts.forEach((p, j) => {
      const [top, under] = G.teeth[j]
      const first = p === 0
      play(T(p), "marimba", top, first ? lvl + 0.12 : lvl - (lift ? 0.04 : 0), {}, first)
      play(T(p + 1), "harp", under, lvl + 0.04)
      if (G.glock === "all" || (G.glock === "cut" && first)) play(T(p), "glock", glockUp ? up(top, 12) : top, (first ? 0.38 : 0.3) + (lift ? 0.04 : 0), { dur: 0.16, release: 0.4 }, first)
      if (G.flute) play(T(p), "flute", top, lvl - 0.06 + (first ? 0.06 : 0), {}, first)
    })
    // the gaps: each 3-group's third sixteenth
    const gaps = starts.filter((_, j) => G.g[j] === 3).map((p) => p + 2)
    gaps.forEach((p, i) => {
      const n = G.fill?.[i]
      if (n && G.filler) play(T(p), G.filler, n, G.filler === "clarinet" ? lvl - 0.02 : lvl - 0.08)
    })
    // the log drum and the clap on the last group, the snap on the second
    play(T(last), "logdrum", G.log, lvl - 0.08)
    kit(T(last), "clap", lvl + 0.2)
    kit(T(starts[1]), "snap", lvl + 0.1)
    if (G.g.length > 3) kit(T(starts[2]), "clap", lvl + 0.1)
    // phrase one: a cross-stick ticks in the gaps the violins haven't taken
    if (!phrase2) gaps.forEach((p, i) => !G.fill?.[i] && kit(T(p), "rim", lvl + 0.12))
    // phrase two: the shaker, every sixteenth, leaning on the groups
    if (phrase2) for (let p = 0; p < G.g.reduce((a, b) => a + b, 0); p++) kit(T(p), "shaker", starts.includes(p) ? 0.66 : 0.46)
  })
  // the entrance: a felt drum and a triangle under the first gear's cut; the triangle again at phrase two and the lift
  sound(groove[0], "drum-3", -31)
  const damped = { pan: 0.3, dur: 0.12, release: 0.3 }
  sound(groove[0], "tri-1", -36, damped)
  if (groove[5]) sound(groove[5], "tri-2", -35, damped)
  if (groove[7]) sound(groove[7], "tri-3", -33, damped)
  // the lift's strings (9.55): E♭add9, then Dm7 and Dm7/C under the long shot
  const duck = (from: number, to: number): [number, number][] => {
    const env: [number, number][] = [[0, 0]]
    for (const x of touches) if (x.at > from + 0.05 && x.at < to) env.push([x.at - from - 0.06, 0], [x.at - from, -5], [x.at - from + (x.long ? 0.3 : 0.15), -5], [x.at - from + (x.long ? 0.45 : 0.3), 0])
    return env.length > 1 ? env : []
  }
  const pad = (from: number, to: number, notes: [string, string][], vel: number, attack = 0.08) =>
    notes.forEach(([inst, n]) => play(from, inst, n, vel, { dur: to - from, attack, release: 0.35, env: duck(from, to + 0.35) }, false))
  if (groove[7] && groove[9]) {
    pad(groove[7], groove[8], [["cello", "Eb3"], ["viola", "G3"], ["viola", "Bb3"], ["violin", "F4"], ["violin", "Bb4"]], 0.52, 0.18)
    const mid = C(S[8] + 6)
    pad(groove[8], mid, [["cello", "D3"], ["viola", "F3"], ["viola", "A3"], ["violin", "A4"], ["violin", "C5"]], 0.56)
    pad(mid, groove[9], [["cello", "C3"], ["viola", "F3"], ["viola", "A3"], ["violin", "A4"], ["violin", "C5"]], 0.58)
  }

  // ================= stop-time (11.80 – 14.40): the band stops; a hit on each cut =================
  const stops = m.cuts.slice(GEARS.length) // 11.80 12.35 12.85 13.30 13.75
  type Hit = { bass: string; cello: string[]; vln: string[]; mar: string[]; harp: string[]; trem: [string, string][]; log: string }
  const HITS: Hit[] = [
    // B♭maj7, G7/B, C, Dm7, C7/E: the bass climbing B♭ B C D E, the top in tenths over it (D D E F G)
    { bass: "Bb1", cello: ["F2", "D3"], vln: ["A4", "D5"], mar: ["Bb3", "F4", "A4", "D5"], harp: ["Bb2", "F3", "D4", "A4"], trem: [["cello-trem", "Bb2"], ["cello-trem", "F3"], ["viola-trem", "D4"], ["violin-trem", "A4"], ["violin-trem", "D5"]], log: "D3" },
    { bass: "B1", cello: ["G2", "F3"], vln: ["B4", "D5"], mar: ["B3", "F4", "G4", "D5"], harp: ["G2", "D3", "F3", "B3"], trem: [["cello-trem", "B2"], ["cello-trem", "F3"], ["viola-trem", "D4"], ["violin-trem", "G4"], ["violin-trem", "D5"]], log: "D3" },
    { bass: "C2", cello: ["G2", "E3"], vln: ["C5", "E5"], mar: ["C4", "G4", "C5", "E5"], harp: ["C3", "G3", "E4", "C5"], trem: [["cello-trem", "C3"], ["cello-trem", "G3"], ["viola-trem", "E4"], ["violin-trem", "G4"], ["violin-trem", "E5"]], log: "E3" },
    { bass: "D2", cello: ["A2", "F3"], vln: ["C5", "F5"], mar: ["D4", "A4", "C5", "F5"], harp: ["D3", "A3", "F4", "C5"], trem: [["cello-trem", "D3"], ["cello-trem", "A3"], ["viola-trem", "F4"], ["violin-trem", "A4"], ["violin-trem", "F5"]], log: "D3" },
    { bass: "E2", cello: ["C3", "Bb3"], vln: ["Bb4", "G5"], mar: ["E4", "Bb4", "C5", "G5"], harp: ["E3", "C4", "G4", "Bb4"], trem: [["cello-trem", "E3"], ["cello-trem", "C4"], ["viola-trem", "Bb4"], ["violin-trem", "E5"], ["violin-trem", "G5"]], log: "E3" },
  ]
  stops.slice(0, HITS.length).forEach((t, i) => {
    const h = HITS[i]
    const next = stops[i + 1] ?? m.land
    const v = 0.44 + i * 0.055
    const stop = { dur: Math.min(0.3, next - t), release: 0.14 }
    hit(t, "bass-pizz", h.bass, v + 0.12)
    chord(t, "cello-pizz", h.cello, v, stop)
    chord(t, "violin-pizz", h.vln, v, stop)
    chord(t, "marimba", h.mar.slice(1), v - 0.04)
    chord(t, "harp", h.harp, v - 0.1, { dur: next - t, release: 0.2 })
    hit(t, "logdrum", h.log, v - 0.06)
    if (i > 0) kit(t, "snap", v + 0.14, true)
    if (i >= 3) kit(t, "clap", v + 0.1, true)
    // the tremolo under the hits: from nearly nothing, swelling cut by cut
    h.trem.forEach(([inst, n]) => hit(t, inst, n, 0.14 + i * 0.075, { dur: next - t, attack: 0.03, release: 0.12, env: [[0, -7], [next - t, 0]] }))
    // a chromatic tick into each of the last three
    if (i >= 1 && i + 1 < HITS.length) {
      const top = HITS[i + 1].vln[1]
      const below = { E5: "D#5", F5: "E5", G5: "F#5" }[top]
      if (below) play(next - (next - t) / 4, "marimba", below, 0.42 + i * 0.04)
    }
  })
  // the wind-up into the landing: a run up a sixth in the last gap, the shaker climbing, the cymbal rolled to it
  const lastStop = stops[HITS.length - 1] ?? m.land - 0.65
  const RUN = ["C5", "D5", "E5", "F5", "G5"]
  RUN.forEach((n, i) => {
    const at = lastStop + ((i + 1) * (m.land - lastStop)) / 6
    play(at, "marimba", n, 0.48 + i * 0.06)
    play(at, "harp", n, 0.44 + i * 0.06)
    if (i >= 2) play(at, "violin-pizz", n, 0.46 + i * 0.05)
    kit(at, "shaker", 0.3 + i * 0.08)
  })
  sound(m.land, "swell-short", -35)

  // ================= the landing (14.40 – 16.90): the motif rising, the full choir, warm strings =================
  const L = clock([[0, m.land], [16, m.lockup], [21, m.end]])
  // the melody: rising thirds (A–C, B♭–D, C–E), then F at the lockup, a tick (E) and F on the button
  const TUNE: [number, string][] = [[0, "A5"], [2, "C6"], [6, "Bb5"], [8, "D6"], [12, "C6"], [14, "E6"], [16, "F6"], [19, "E6"], [21, "F6"]]
  TUNE.forEach(([s, n], i) => {
    const at = L(s)
    const len = (TUNE[i + 1] ? L(TUNE[i + 1][0]) : at + 0.3) - at
    const on = s === 0 || s === 16 || s === 21
    const v = s === 16 ? 0.7 : s > 16 ? 0.62 : 0.72
    const end = s === 21 ? { dur: 0.26, release: 0.24 } : {}
    play(at, "glock", n, v - 0.28, s === 21 ? end : { dur: 0.3, release: 0.5 }, on)
    play(at, "flute", n, v - 0.04, end, on)
    play(at, "harp", n, v - 0.18, end, on)
    play(at, "clarinet", n.replace("6", "5").replace("A5", "A4").replace("Bb5", "Bb4"), v - 0.12, end, on)
    if (s < 21) play(at, "solo-violin", n, 0.5, { dur: len, attack: 0.05, release: 0.25 }, on)
  })
  // the gears under it: falling thirds on each chord, the marimba's tooth, the harp's partner, violin pizz in the gaps
  const LAND: { s: number; g: number[]; teeth: [string, string][]; bass: string[]; fill: string[] }[] = [
    { s: 0, g: [3, 3], teeth: [["C5", "A4"], ["A4", "F4"]], bass: ["F2", "C3"], fill: ["F5", "C5"] },
    { s: 6, g: [3, 3], teeth: [["Bb4", "G4"], ["G4", "E4"]], bass: ["E2", "C3"], fill: ["E5", "C5"] },
    { s: 12, g: [2, 2], teeth: [["A4", "F4"], ["F4", "D4"]], bass: ["D2", "A2"], fill: [] },
    { s: 16, g: [3], teeth: [["D5", "Bb4"]], bass: ["Bb1"], fill: ["F5"] },
    { s: 19, g: [2], teeth: [["E5", "C5"]], bass: ["C2"], fill: [] },
  ]
  LAND.forEach((G, k) => {
    const starts = G.g.reduce<number[]>((a, n) => [...a, a[a.length - 1] + n], [0]).slice(0, -1).map((p) => G.s + p)
    starts.forEach((s, j) => {
      const on = s === 0 || s === 16 || s === 19
      const late = s >= 19 ? -0.1 : 0
      play(L(s), "marimba", G.teeth[j][0], 0.66 + late, {}, on)
      play(L(s + 1), "harp", G.teeth[j][1], 0.56 + late)
      play(L(s), "bass-pizz", G.bass[j], (j === 0 ? 0.72 : 0.58) + late, {}, on)
      if (G.g[j] === 3 && G.fill[j]) play(L(s + 2), "violin-pizz", G.fill[j], 0.56)
    })
    play(L(G.s), "cello-pizz", G.bass[0].replace(/\d/, (o) => String(+o + 1)), 0.52, {}, G.s === 0 || G.s === 16 || G.s === 19)
    // clap on each gear's last group, snap on its first
    kit(L(starts[starts.length - 1]), "clap", 0.84)
    if (starts.length > 1) kit(L(starts[0]), "snap", 0.74)
    play(L(starts[starts.length - 1]), "logdrum", ["F3", "E3", "D3", "D3", "E3"][k], 0.56)
  })
  for (let s = 0; s < 21; s++) kit(L(s), "shaker", [0, 3, 6, 9, 12, 14, 16, 19].includes(s) ? 0.72 : 0.5)
  // the strings: warm, wide, the bass bowed under them; up a step at the lockup
  const SWELL: [number, number, string[]][] = [
    [0, 6, ["F2", "C3", "F3", "A3", "A4", "C5"]],
    [6, 12, ["E2", "C3", "G3", "Bb3", "G4", "C5"]],
    [12, 16, ["D2", "D3", "F3", "A3", "A4", "C5"]],
    [16, 19, ["Bb1", "D3", "F3", "Bb3", "D5", "F5"]],
    [19, 21, ["C2", "E3", "G3", "C4", "C5", "E5"]],
  ]
  const PARTS = ["bass", "cello", "cello", "viola", "violin", "violin"]
  SWELL.forEach(([a, b, notes], i) => {
    const from = L(a)
    const to = L(b)
    notes.forEach((n, j) => play(from, PARTS[j], n, i === 0 ? 0.76 : i === 4 ? 0.58 : 0.64, { dur: to - from + 0.02, attack: i === 0 ? 0.02 : 0.05, release: b === 21 ? 0.14 : 0.3 }, true))
  })
  // the landing's hit: the felt drum, the triangle, a harp sweep up the chord
  sound(m.land, "drum-5", -29)
  sound(m.land, "tri-4", -34, { pan: 0.3 })
  play(m.land, "claps", "C4", 0.8, { db: -4 }, true)
  hit(m.land, "bass-pizz", "F1", 0.66)
  ;["F2", "C3", "F3", "A3", "C4", "F4"].forEach((n, i) => play(m.land + i * 0.028, "harp", n, 0.5, {}, i === 0))
  // the lockup: a harp sweep up B♭, the triangle
  ;["Bb2", "F3", "Bb3", "D4", "F4", "Bb4", "D5"].forEach((n, i) => play(m.lockup + i * 0.03, "harp", n, 0.5, {}, i === 0))
  sound(m.lockup, "tri-3", -34, { pan: 0.3 })
  play(m.lockup, "claps", "C4", 0.7, { db: -5 }, true)
  kit(m.lockup, "clap", 0.7, true)
  // the button (16.90): F, short, everyone; it rings a little and is gone by 17.4
  const b = m.end
  const short = { dur: 0.22, release: 0.25 }
  hit(b, "bass-pizz", "F1", 0.68, short)
  hit(b, "bass-pizz", "F2", 0.48, short)
  chord(b, "cello-pizz", ["F2", "C3"], 0.54, short)
  chord(b, "violin-pizz", ["A4", "F5"], 0.54, short)
  chord(b, "marimba", ["C4", "A4"], 0.54, short)
  chord(b, "harp", ["F2", "C3", "A3", "F4"], 0.46, { dur: 0.3, release: 0.25 })
  hit(b, "glock", "C7", 0.28, { dur: 0.3, release: 0.25 })
  hit(b, "logdrum", "F3", 0.48)
  play(b, "claps", "C4", 0.66, { db: -5 }, true)
  kit(b, "snap", 0.6, true)
  sound(b, "tri-2", -35, { pan: 0.3, dur: 0.3, release: 0.25 })
  sound(b, "drum-3", -34, { dur: 0.3, release: 0.25 })

  return E
}

export const CLOCKWORK: Track = {
  key: "clockwork",
  name: "Clockwork",
  mood: "Playful, clever, precise and joyful: interlocking marimba, harp and pizzicato in F Mixolydian, the shots as gears (7, then 3+3+2 sixteenths) spinning up 110 → 131 BPM, stop-time on the last cuts, a warm landing at 126",
  buses: [
    ["mallets", "Mallets"],
    ["harp", "Harp"],
    ["pizz", "Pizzicato"],
    ["strings", "Strings"],
    ["winds", "Winds"],
    ["perc", "Percussion"],
    ["drums", "Drums"],
  ],
  span: [0, 17],
  sections: (f) => {
    const m = moments(f)
    const c = m.cuts
    return [
      { id: "m-clockwork-box", from: 0, to: c[0], label: "Music box", detail: "The motif (falling thirds) on marimba and glock, the harp answers it upside down, a tick-tock winds up into the cut" },
      { id: "m-clockwork-gears", from: c[0], to: c[5], label: "Gears", detail: "Bass pizz and the hocket come in: every cut a new gear (chord, register, 7-sixteenth grouping), speeding up" },
      { id: "m-clockwork-lift", from: c[5], to: c[9], label: "Lift", detail: "3+3+2 gears, a cheeky clarinet in the gaps; at 9.55 strings and flute lift it" },
      { id: "m-clockwork-stop", from: c[9], to: m.land, label: "Stop-time", detail: "The band stops: a hit on each faster cut, the bass climbing B♭ to E, a wind-up run" },
      { id: "m-clockwork-landing", from: m.land, to: m.lockup, label: "Landing", detail: "The motif rises over the full mallet choir and warm strings" },
      { id: "m-clockwork-lockup", from: m.lockup, to: 17, label: "Lockup", detail: "Up to B♭, a 3+2 pickup, the F button on the cut" },
    ]
  },
  music: score,
}
