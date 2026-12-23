/**
 * Engine (round 2, minimal and powerful): drums and low strings with one piano voice, every sound acoustic. E minor
 * (Aeolian), a kick on every cut.
 *
 * The idea: three piano notes, E B A (up a fifth, down a step), one note a shot, the fourth shot left empty; under it
 * the low strings' one line, which holds E, steps down to D, drops to the floor and climbs E F# G A B through the
 * build, lands a semitone up on C (14.40), steps up to D (16.30, the lift) and home to E (16.90). The motif comes back
 * at 14.40 in octaves and finally ends on E: E B A E, its last note the button.
 *
 * The tempo map: each montage shot is two beats (a 2/4 bar), pinned on its cut, so the kick is on every cut and the
 * pulse rides the editor's own accelerando (126 → 150 BPM over 0.95 … 0.80 s shots). Until 7.70 nothing plays
 * between the cuts, so only the cuts carry the pulse; the hats come in at 7.70 on the off-beats as it resets to 126 and
 * the push 126 → 133 → 141 → 150 is heard into the build (the long shot 10.40 is three and a half beats, so 11.80
 * lands on an "and", a push). The build is stop-time (a hit on each cut, a free snare roll rising); the landing is
 * four beats of 126 from 14.40 to 16.30.
 *
 * Parts: the kit (kick, then off-beat hats at 7.70, a backbeat at 9.55, one roll into 14.40, a cymbal swell over
 * the breath), the low strings (basses and cellos; violas join for the landing's open fifths), the piano. The piano
 * rests through the build so three parts at most sound before 14.40; from 14.40 a concert bass drum adds weight.
 */
import type { Piece } from "../../film"
import type { MusicEvent } from "../engine"
import type { FilmTimes, Track } from "../tracks"
import { grid } from "../write"

// --- the film's times (read from the scenes; these are the fallbacks) ---
const MONTAGE = [3.4, 4.35, 5.25, 6.1, 6.9, 7.7, 8.65, 9.55, 10.4, 11.8, 12.35, 12.85, 13.3, 13.75, 14.4]
/** the montage's cuts up to 11.80 as beats from 3.40: two a shot, three and a half for the long one */
const BEATS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 19.5]

type Times = { cuts: number[]; first: number; second: number; lockup: number; end: number }
function timesOf(f: FilmTimes): Times {
  const c = f.cuts.filter((t) => t >= 3.39 && t <= 14.41)
  const cuts = c.length === MONTAGE.length ? c : MONTAGE
  const at = (id: string, d: number) => f.cue(id)?.from ?? d
  const end = f.cuts.find((t) => t > cuts[cuts.length - 1] + 1.5) ?? 16.9
  return { cuts, first: at("c-open-first", 0.3), second: at("c-open-second", 1.9), lockup: at("c-mint-lockup", 16.3), end }
}

// a player's small unevenness: velocity nudges in turn (±0.04), the same every render
const NUDGE = [0.02, -0.03, 0.01, 0.035, -0.015, 0, -0.04, 0.025, -0.01, 0.03, -0.025, 0.015]

function engine(f: FilmTimes): MusicEvent[] {
  const T = timesOf(f)
  const C = T.cuts
  const LAND = C[14]
  const g = grid(BEATS.map((b, i) => [b, C[i]] as [number, number]))
  const L = grid([[0, LAND], [4, T.lockup]]) // the landing: four beats from 14.40 to the lockup
  const ev: MusicEvent[] = []
  let n = 0
  const v = (x: number) => Math.min(1, Math.max(0.05, x + NUDGE[n++ % NUDGE.length]))

  // --- the kit: tight and dry, in the middle (hats right of it) ---
  const kick = (at: number, vel: number, o: Partial<MusicEvent> = {}) => ev.push({ at, inst: "kick", note: "C4", vel: v(vel), db: -5, ...o })
  const snare = (at: number, vel: number, o: Partial<MusicEvent> = {}) => ev.push({ at, inst: "snare", note: "C4", vel: v(vel), db: -5.5, ...o })
  // (the hats kept above the fingertips' 2–6 kHz)
  const hat = (at: number, vel: number) => ev.push({ at, inst: "hatc", note: "C4", vel: v(vel), hp: 5200, db: -1 })
  // --- the low strings: basses and cellos (violas for the landing), short and heavy when a hit, held when a line ---
  const bow = (at: number, inst: string, note: string, vel: number, dur: number, o: Partial<MusicEvent> = {}) =>
    ev.push({ at, inst, note, vel: v(vel), dur, attack: 0.005, ...o })
  // --- the piano: one voice ---
  const piano = (at: number, note: string, vel: number, dur: number, o: Partial<MusicEvent> = {}) =>
    ev.push({ at, inst: "piano", note, vel: v(vel), dur, release: 0.35, pan: -0.06, send: 0.28, ...o })

  // ===== the open: two low piano notes under the lines (E, then B: the motif's leap, slowly), a heartbeat into 3.40 =====
  piano(T.first, "E2", 0.34, T.second - T.first + 0.2, { send: 0.4, release: 0.6, db: -5 })
  piano(T.second, "B1", 0.38, C[0] - T.second, { send: 0.4, release: 0.5, db: -8 })
  kick(g.at(-2), 0.3, { db: -12 })
  kick(g.at(-1), 0.4, { db: -10 })

  // ===== 3.40: the entrance. The kick on every cut; nothing between them until 7.70 =====
  for (let i = 0; i < 9; i++) kick(C[i], i === 0 ? 0.88 : i === 5 || i === 7 ? 0.8 : 0.74)
  kick(g.at(18), 0.72) // (the long shot's third beat)

  // the strings' pedal: E (basses E2, cellos an octave up), struck hard on 3.40 and held, growing; D from 9.55
  const sfz = (len: number, from: number, to: number): [number, number][] => [[0, 0], [0.22, -5], [0.9, from], [len, to]]
  bow(C[0], "bass", "E2", 0.78, C[7] - C[0] - 0.03, { env: sfz(C[7] - C[0], -9, -5), release: 0.25 })
  bow(C[0], "cello", "E3", 0.74, C[7] - C[0] - 0.03, { env: sfz(C[7] - C[0], -9, -5), release: 0.25, pan: 0.3 })
  bow(C[7], "bass", "D2", 0.8, C[9] - C[7] - 0.03, { env: sfz(C[9] - C[7], -6, -3), release: 0.15 })
  bow(C[7], "cello", "D3", 0.76, C[9] - C[7] - 0.03, { env: sfz(C[9] - C[7], -6, -3), release: 0.15, pan: 0.3 })

  // the motif, E B A, one note a shot, the fourth shot empty: 3.40, 6.90, then 10.40 (the long shot: B on its third
  // beat, A pushed onto 11.80 with the build's first hit)
  const MOTIF = ["E4", "B4", "A4"]
  const statement = (ats: number[], vel: number, lastDur: number) =>
    ats.forEach((at, i) => piano(at, MOTIF[i], vel + 0.02 * i, i < 2 ? ats[i + 1] - at : lastDur))
  statement([C[0], C[1], C[2]], 0.54, C[4] - C[2])
  statement([C[4], C[5], C[6]], 0.57, C[8] - C[6])
  statement([C[8], g.at(18), C[9]], 0.6, 1.0)

  // ===== 7.70: the hats on the off-beats (and the empty second beat, until the snare takes it at 9.55) =====
  for (let s = 5; s < 9; s++) {
    const b = BEATS[s]
    const len = BEATS[s + 1] - b
    for (let e = 0.5; e < len; e += 0.5) {
      const onBeat = e % 1 === 0
      const snareBeat = s >= 7 && onBeat && e % 2 === 1
      const kickBeat = onBeat && e % 2 === 0
      if (kickBeat || b + e === 18.5) continue // (and a gap before the long shot's last backbeat: the push into 11.80 set up)
      if (snareBeat) snare(g.at(b + e), 0.62 + 0.02 * (s - 7))
      else hat(g.at(b + e), onBeat ? 0.28 : 0.36)
    }
  }

  // ===== the build: stop-time. A kick and a low string hit on each cut, climbing to B; a snare roll rising =====
  const CLIMB: [string, string][] = [["E1", "E2"], ["F#1", "F#2"], ["G1", "G2"], ["A1", "A2"], ["B1", "B2"]]
  for (let i = 0; i < 5; i++) {
    const at = C[9 + i]
    const gap = C[10 + i] - at
    const last = i === 4
    kick(at, 0.8 + 0.025 * i, { hp: 75 }) // (the basses own the floor here)
    const dur = last ? 0.2 : Math.min(0.3, 0.6 * gap)
    bow(at, "bass", CLIMB[i][0], 0.72 + 0.035 * i, dur, { release: last ? 0.14 : 0.22 })
    bow(at, "cello", CLIMB[i][1], 0.72 + 0.035 * i, dur, { release: last ? 0.14 : 0.22, pan: 0.3 })
  }
  // the roll: from 12.85, faster (7 → 24 a second) and louder, cut off 0.28 s before the landing: the breath
  const r0 = C[11]
  const r1 = LAND - 0.28
  for (let t = r0, k = 0; t < r1; k++) {
    const p = (t - r0) / (r1 - r0)
    snare(t, 0.2 + 0.44 * p ** 1.4 + (k % 2 ? -0.02 : 0.02), { db: -7.5 + 1.5 * p, pan: k % 2 ? 0.05 : -0.01, dur: p > 0.7 ? 0.12 : undefined })
    t += 1 / (7 * (24 / 7) ** p)
  }
  // the suspended cymbal rolled up to its peak on 14.40 (it's all that sounds in the breath)
  ev.push({ at: LAND, key: "swell-short", lufs: -30.5, pan: -0.15, send: 0.3, bus: "perc" })

  // ===== 14.40: the landing. Full kit, C in open fifths, the motif in piano octaves, the concert bass drum =====
  kick(LAND, 0.92, { db: -8 })
  snare(LAND, 0.84, { db: -9 })
  ev.push({ at: LAND, key: "drum-7", lufs: -30.5, pan: 0.05, send: 0.3, bus: "perc" })
  const held = T.lockup - LAND - 0.02
  const land = (at: number, notes: [string, string][], vel: number, dur: number, o: Partial<MusicEvent>) =>
    notes.forEach(([inst, note], i) => bow(at, inst, note, vel - 0.02 * i, dur, { pan: inst === "cello" ? 0.3 : inst === "viola" ? -0.24 : 0.1, ...o }))
  land(LAND, [["bass", "C2"], ["cello", "C3"], ["viola", "G3"], ["viola", "C4"]], 0.9, held, { env: [[0, 0], [0.25, -4], [0.9, -5], [held, -4.5]], release: 0.12, db: 1 })
  // the groove: four on the floor, the backbeat, hats on the off-beats
  for (let b = 1; b < 4; b++) {
    kick(L.at(b), 0.8)
    if (b % 2) snare(L.at(b), 0.74)
  }
  for (let b = 0.5; b < 4; b += 1) hat(L.at(b), 0.44)
  // the motif in octaves: E on 14.40, B on the third beat, A on the lockup, E on 16.90
  const octave = (at: number, note: string, vel: number, dur: number) => {
    piano(at, note, vel, dur, { pan: -0.08, db: -5 })
    piano(at, note.replace(/\d$/, (o) => String(+o + 1)), vel - 0.04, dur, { pan: -0.02, db: -5.5 })
  }
  octave(LAND, "E4", 0.74, L.at(2) - LAND)
  octave(L.at(2), "B4", 0.72, T.lockup - L.at(2))

  // ===== 16.30: the lift. Up a step to D, an open hat =====
  const lift = T.end - T.lockup - 0.02
  kick(T.lockup, 0.82)
  ev.push({ at: T.lockup, inst: "hato", note: "C4", vel: 0.56, db: -2, hp: 3000 })
  land(T.lockup, [["bass", "D2"], ["cello", "D3"], ["viola", "A3"], ["viola", "D4"]], 0.8, lift, { env: [[0, 0], [0.2, -3], [lift, -1.5]], release: 0.08 })
  octave(T.lockup, "A4", 0.7, lift)

  // ===== 16.90: one clean last hit, home on E, the basses down to the floor; gone by about 17.4 =====
  kick(T.end, 0.9, { db: -8 })
  ev.push({ at: T.end, key: "drum-5", lufs: -31, pan: 0.05, send: 0.3, bus: "perc", dur: 0.35, release: 0.2 })
  land(T.end, [["bass", "E1"], ["bass", "E2"], ["cello", "E3"], ["viola", "B3"]], 0.9, 0.18, { release: 0.3 })
  octave(T.end, "E4", 0.72, 0.22)
  return ev
}

export const ENGINE: Track = {
  key: "engine",
  name: "Engine",
  mood: "Drums and low strings with one piano voice, E minor, a dry kick on every cut: E B A on the piano, the strings' line climbing to C, D and home.",
  buses: [
    ["piano", "Piano"],
    ["strings", "Low strings"],
    ["drums", "Drums"],
    ["perc", "Cymbal, bass drum"],
  ],
  span: [0, 17],
  sections: (f: FilmTimes): Piece[] => {
    const T = timesOf(f)
    const C = T.cuts
    return [
      { id: "m-engine-open", from: 0, to: C[0], label: "Open", detail: "Two low piano notes under the two lines, E then B, and a soft kick heartbeat into the cut." },
      { id: "m-engine-pulse", from: C[0], to: C[5], label: "Pulse", detail: "A kick on every cut, the low strings' E struck and held, the piano's E B A one note a shot." },
      { id: "m-engine-drive", from: C[5], to: C[9], label: "Drive", detail: "Hats on the off-beats, the strings step down to D, a backbeat from 9.55, pushing into the build." },
      { id: "m-engine-build", from: C[9], to: C[14], label: "Build", detail: "A kick and a low string hit on each cut, climbing E to B; a snare roll rises, then a breath with only the cymbal." },
      { id: "m-engine-landing", from: C[14], to: 17, label: "Landing", detail: "The full kit, C in the strings, E B A in piano octaves; up a step to D at the lockup, one last E at 16.90." },
    ]
  },
  music: engine,
}
