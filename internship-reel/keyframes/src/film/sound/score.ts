/**
 * The spotting: what the film sounds like, cue by cue. The scenes own *when* (their `cues`, each on the frame its
 * picture changes); this owns *what*: the sound, its level, where it sits left to right and how much room it gets.
 * A re-timed scene carries its sounds with it.
 *
 * The rule: only what makes a sound in life (a finger on the glass, a switch, a key, the coin), quiet and true to its
 * material. The rest (light, a sheet rising, a cut, a badge) is the music's. Words get none.
 *
 * Levels are by loudness, not gain (mix.ts): `lufs` is the hit's loudest 100 ms, K-weighted, so a short tap at −33
 * peaks far higher than a swell at −33. They're set to sit under music to come; the SFX alone play quiet.
 * A role (`tap`) names a family of takes in sounds.ts (`tap-1`, `tap-2`…), played round-robin so repeats differ.
 */
import type { Piece } from "../film"
import { SOUND, SOUNDS } from "./sounds"
import type { Bus } from "./sounds"

export type Hit = {
  /** `sfx-<cue>`, then `sfx-<cue>-2`…: stable while the spotting is, so his notes stay on their clip */
  id: string
  /** the cue it sits on */
  cue: string
  /** the sound's key in sounds.ts */
  sound: string
  /** film s where its sound's `hit` lands */
  at: number
  /** when its picture changes: its cue's start (a hit on it lands on the first frame after, never before) */
  seen?: number
  /** the sound starts at `at` instead (a span: a feed, a flurry, a swipe's friction), its hit landing after */
  starts?: boolean
  /** it's meant to lead into its moment (air into a cut, a swish into a snap): heard a little before it's seen */
  leads?: boolean
  /** its loudest moment, momentary LUFS */
  lufs: number
  bus?: Bus
  /** −1 (left) … 1; a pair pans across the hit */
  pan?: number | [number, number]
  /** playback rate (pitch and length together) */
  rate?: number
  /** how much goes to the room (0 … 1) */
  send?: number
  /** cut short this long after its start, faded over `fadeOut` (0.04 s unless set) */
  len?: number
  fadeIn?: number
  fadeOut?: number
  hp?: number
  lp?: number
}

/** The small real room on the sends: its recording's key, a pre-delay, kept between `low` and `high` Hz, at `db` */
export const ROOM_IR = { key: "room-ir", pre: 0.012, low: 250, high: 9000, db: -6 }

/** The effects alone are lifted this much (dB) over where they'll sit under the music, so they can be judged as they
    are: it comes off when the score is written */
const LIFT = 6
/** Under the music (levelled to −15 LUFS where it plays), the effects sit this much over their levels here */
export const UNDER_MUSIC = 3

/** The export's frame rate: a hit lands on the first frame its picture has changed in, never a frame early */
const FPS = 30
export const onFrame = (t: number) => Math.ceil(t * FPS - 1e-6) / FPS

/** A role's takes in sounds.ts, in order: the key itself, or `<role>-1`, `<role>-2`… */
const takesOf = (role: string) => (SOUND.has(role) ? [role] : SOUNDS.filter((s) => new RegExp(`^${role}-\\d+$`).test(s.key)).map((s) => s.key))

/** Where a touch on the phone sits in the stereo: the phone is centred and about a fifth of the frame wide */
const phonePan = (x: number) => +((x - 0.5) * 0.4).toFixed(2)

/** `take`: which of the role's takes (else the next in turn); `starts`: the sound starts at `at` (a span: a feed, a
    flurry), instead of its hit landing there */
type Opts = Omit<Hit, "id" | "cue" | "sound" | "at" | "lufs" | "seen"> & { take?: number }

/** The film's hits, from its cues (every scene's, by id). Cues a version lacks are skipped, and so are roles with no
    takes yet, so the score always mixes */
export function scoreOf(cues: Piece[], length: number, o: { lift?: number } = {}): Hit[] {
  /** (lifted LIFT while they're heard alone; under the music, UNDER_MUSIC) */
  const lift = o.lift ?? LIFT
  const by = new Map(cues.map((c) => [c.id, c]))
  const hits: Hit[] = []
  const turn = new Map<string, number>()
  const count = new Map<string, number>()

  /** a hit of `role` on `cue`, at `at` (film s, a function of the cue, or the cue's frame) */
  const hit = (cue: string, role: string, lufs: number, at?: number | ((c: Piece) => number), o: Opts = {}) => {
    const c = by.get(cue)
    if (!c) return
    const takes = takesOf(role)
    if (!takes.length) return
    const { take, ...rest } = o
    const starts = o.starts
    let i = take
    if (i === undefined) {
      i = turn.get(role) ?? 0
      turn.set(role, i + 1)
    }
    const n = (count.get(cue) ?? 0) + 1
    count.set(cue, n)
    const sound = takes[i % takes.length]
    const t = (typeof at === "function" ? at(c) : (at ?? onFrame(c.from))) + (starts ? SOUND.get(sound)!.hit / (o.rate ?? 1) : 0)
    hits.push({ id: n > 1 ? `sfx-${cue}-${n}` : `sfx-${cue}`, cue, sound, at: t, seen: c.from, lufs: lufs + lift, ...rest })
  }
  /** the cue's start, on its frame */
  const on = (c: Piece) => onFrame(c.from)
  /** a frame after the cue's own moment, off the frame grid: for runs of hits faster than the frames (a counter, a
      flurry of keys), whose rhythm snapping to frames would break, and still never heard before their frame */
  const after = (c: Piece) => c.from + 1 / FPS
  /** the cue's span, as a length for a hit that starts on it */
  const lenOf = (cue: string) => {
    const c = by.get(cue)
    return c ? c.to - c.from : undefined
  }

  // --- the room: a quiet real room under everything, up over the white open, out with the picture ---
  const room = takesOf("room")[0]
  if (room) hits.push({ id: "sfx-room", cue: "room", sound: room, at: 0, lufs: -50 + lift, bus: "room", fadeIn: 1.2, len: 41.0, fadeOut: 1.4 })

  // (only what makes a sound in life: a finger on the glass, a switch, a key, the coin. Light, a sheet rising, a
  //  receipt drawn on a screen, a badge, a cut: the music's, not a recording's. His note, 2026-12-22: the textures
  //  read as random sounds; the Mint switches, that sound like what they are, didn't)

  // --- the montage: the finger on the glass, each cut on its touch ---
  hit("c-gyro-wallet-green", "tap", -28, undefined, { pan: phonePan(0.85), send: 0.08 })
  hit("c-trade-bloom-nvda", "press", -27, undefined, { pan: phonePan(0.81), send: 0.08 })
  hit("c-glance", "tap", -28, undefined, { pan: phonePan(0.88), send: 0.08 })
  hit("c-word-burst-late", "slide", -30, undefined, { pan: [phonePan(0.85), phonePan(0.5)], starts: true })
  hit("c-peek", "press", -27, undefined, { pan: phonePan(0.4), send: 0.08 })
  hit("c-swipe-watch-swipe", "slide", -30, undefined, { pan: [phonePan(0.6), phonePan(0.3)], starts: true })
  hit("c-swipe-account", "slide", -30, undefined, { pan: phonePan(0.27), rate: 1.08, starts: true })
  hit("c-swipe-account-1", "slide", -30, undefined, { pan: phonePan(0.27), rate: 1.08, starts: true })
  hit("c-swipe-up-sell-long-1", "slide", -30, on, { pan: phonePan(0.5), starts: true })
  hit("c-laser-clean3", "tap", -28, undefined, { send: 0.08 })

  // --- Mint: each part the control it imitates ---
  hit("c-mint-switch", "switch-on", -28, on, { send: 0.08 })
  hit("c-mint-chip", "button", -28, on, { send: 0.08 })
  hit("c-mint-segmented", "click", -29, on, { send: 0.08 })
  hit("c-mint-range", "tick", -34, on)
  hit("c-mint-range", "ratchet", -36, (c) => onFrame(c.from + 0.03), { len: lenOf("c-mint-range"), fadeOut: 0.04, starts: true })
  hit("c-mint-range", "tick", -34, (c) => onFrame(c.to))
  hit("c-mint-to-dark", "theme-on", -27, on, { send: 0.1 })
  hit("c-mint-switch-dark", "switch-on", -28, on, { send: 0.08 })
  hit("c-mint-to-light", "theme-off", -27, on, { send: 0.1 })

  // --- watchlists: the trackpad, six laptop keys; on the phone, fingertips ---
  hit("c-watch-click", "trackpad", -29, on, { pan: -0.1 })
  for (const id of ["c-watch-type", ...[1, 2, 3, 4, 5].map((k) => `c-watch-type-${k}`)]) hit(id, "key", -30, on, { pan: -0.04 })
  hit("c-watch-create", "trackpad", -29, on, { pan: 0.05 })
  // "Growth" on the phone's keys comes five letters in a sixth of a second: a tap on every other one, off the frame grid
  ;["c-watch-type-mob", ...[1, 2, 3, 4].map((k) => `c-watch-type-mob-${k}`)].forEach((id, i) => i % 2 === 0 && hit(id, "tap", -34, after, { pan: phonePan(0.5), rate: 1.15 }))
  hit("c-watch-save", "tap", -28, on, { pan: phonePan(0.85), send: 0.08 })
  hit("c-watch-down", "slide", -33, on, { rate: 0.9, starts: true })

  // --- the end: the coin flicked, ringing, landing, hopping, spinning down to still; then silence ---
  hit("c-end-toss", "coin-flick", -28, on, { send: 0.3 })
  hit("c-end-land", "coin-land", -26, on, { send: 0.2 })
  hit("c-end-hop", "coin-hop", -30, on, { send: 0.2 })
  hit("c-end-settle", "coin-settle", -29, (c) => onFrame(c.to), { send: 0.2 })

  return hits.filter((h) => h.at < length)
}
