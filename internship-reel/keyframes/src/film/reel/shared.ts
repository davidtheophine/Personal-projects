import type { CSSProperties, ReactNode } from "react"
import type { Beat, Piece } from "../film"
import { FEATURES } from "./data"
import { H, W } from "./kit"

/**
 * Round 4's clock and the parts every scene shares. Each scene is its own file in scenes/, owns its span [from, to)
 * and draws nothing outside it; Reel.tsx shows whichever scene t falls in.
 */
export const T = { open: 0, montage: 3.4, mint: 14.4, prs: 22.6, watch: 26.4, at: 30.4, end: 33.5, length: 41.5 }
/** The scenes in order (David, Dec 21: Mint right after the interactions); each ends where the next starts */
export const ORDER = ["open", "montage", "mint", "prs", "watch", "at", "end"] as const
export const endOf = (k: (typeof ORDER)[number]) => {
  const i = ORDER.indexOf(k)
  return i < ORDER.length - 1 ? T[ORDER[i + 1]] : T.length
}

/** The film's one phone: every single phone in it (the montage, the first pull request, watchlists, Active Trader,
    the end's bookend) is a screen exactly PHONE.w × PHONE.h, centred here, whatever the recording's aspect (shot.tsx
    fits each one in). The 35 pull requests open from exactly this rect, so the cut between them is a match cut. */
export const PHONE = { h: 860, w: 406, cx: W / 2, cy: H / 2 }

/** The Mint mark's place and size on Mint's first frame (after the montage's last phone): centred at (cx, cy), `d`
    wide. */
export const MARK = { cx: W / 2, cy: H / 2, d: 340 }

/**
 * How the montage ends, at endOf("montage") (= T.mint since Mint follows it): one phone, one clip, one camera move.
 * - The camera pulls back across the whole montage at a steady d(ln scale)/dt = lnRate, so the montage's phone is
 *   exp(-lnRate × (END − t)) × PHONE at time t and exactly PHONE at END. The next scene opens still moving at that
 *   rate (Mint carries the pull-back on and eases it through zero): no stop, no reversal.
 * - The montage's last shot is `clip`, showing clip time `clipAt` at END, with its status bar and island.
 * - Behind it, the montage's last ground is `ground` (GROUNDS id), drawn like the kit Ground (40 px bleed each side,
 *   cover) and scaled about the phone's centre at half the rate (`groundLnRate`), reaching scale 1 at END.
 * - MontageShot (Montage.tsx) draws any montage frame, for scenes that cut to or from it (the End's bookend).
 */
export const HANDOFF = { lnRate: -0.0105, clip: "bar-select", clipAt: 0.9, ground: "deep-teal", groundLnRate: -0.00525 }

/** One type system: every line is LINE.size, in one of three places, and every small label LABEL.size, bottom left at
    LABEL_AT. The places: centred on the top row at LINE.top (`centre(LINE.top)`) by default; beside the phone
    (`beside()`: centred in the space right of its body, on its centre line) whenever a full-size PHONE is on screen,
    since it reaches the top row; the frame's centre only for lockups on white or paper (the open, Mint's, the end's) */
export const LINE = { size: 46, top: 96 }
export const LABEL = { size: 24 }
/** Where a label sits, always: bottom left of the frame (the montage's place) */
export const LABEL_AT = { left: 96, bottom: 84 }

export const INK = "#0b0b0b"
export const WHITE = "#fff"
export const PAPER = "#f3f3f3"
/** Words on a picture: white, added to it (plus-lighter) at less than full strength so the picture's colour shows */
export const LIT = "rgb(255 255 255 / 0.86)"
export const LIT_QUIET = "rgb(255 255 255 / 0.42)"
/** Dark words on white or paper (blended multiply by Words) */
export const QUIET = "rgb(11 11 11 / 0.42)"

/** A row across the frame at `top`, its content centred */
export const centre = (top: number): CSSProperties => ({ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", gap: "0.26em" })
/** A line beside the full-size phone: centred in the space right of its body, on the phone's centre line */
export const beside = (): CSSProperties => ({ position: "absolute", left: PHONE.cx + 260, right: 0, top: PHONE.cy - LINE.size * 0.6, display: "flex", justifyContent: "center" })

/**
 * Whether a feature's screens may show unveiled in the public cut. Set by hand from features.json's `released` notes
 * (reading them by pattern got it wrong: "all clients planned for January 2027" read as released):
 * - watchlists: web is internal only (employees since Dec 7), mobile is behind a flag → veiled
 * - activeTrader: unreleased, an exploration with a fictional persona → veiled
 * - mint: design-system foundations he already shows publicly on his portfolio (the intro film) → shown
 */
const RELEASED: Record<keyof typeof FEATURES, boolean> = { watchlists: false, activeTrader: false, mint: true }
export const released = (k: keyof typeof FEATURES) => RELEASED[k] ?? false
/** Confidential features: their screens are veiled in EVERY cut, internal too (Active Trader: paused, David Dec 21) */
const CONFIDENTIAL: Partial<Record<keyof typeof FEATURES, boolean>> = { activeTrader: true }
/** Whether a feature's screens are veiled in this cut: confidential always, unreleased in the public cut */
export const veiled = (k: keyof typeof FEATURES, pub: boolean) => !!CONFIDENTIAL[k] || (pub && !released(k))

export type Media = { id: string; src: string; w: number; h: number; from?: number; to?: number }
/** A feature's clip, still, screen or object by its id (features.json) */
export const media = (k: keyof typeof FEATURES, id: string): Media | undefined => {
  const f = FEATURES[k] as Record<string, unknown> | undefined
  for (const list of Object.values(f ?? {})) if (Array.isArray(list)) for (const m of list) if (m && typeof m === "object" && (m as { id?: string }).id === id) return m as Media
  return undefined
}
export const lengthOf = (m?: { from?: number; to?: number }) => (m?.from !== undefined && m?.to !== undefined ? m.to - m.from : 0)

/** A piece on one of the rig's lanes */
export const piece = (id: string, from: number, to: number, label: string, detail?: string): Piece => ({ id, from: +from.toFixed(2), to: +to.toFixed(2), label, detail })

export type SceneProps = { t: number; pub: boolean }
/**
 * One scene of the film. `Render` draws the whole 1920 × 1080 frame for t in [from, to). The rig reads `beats` (the
 * keyframes in the sidebar, ids stable: comments are filed under them) and the lanes' pieces (`moves`, `words`,
 * `footage`), each in film seconds.
 */
export type Scene = {
  id: string
  label: string
  from: number
  to: number
  Render: (p: SceneProps) => ReactNode
  beats: Beat[]
  moves?: Piece[]
  words?: Piece[]
  footage?: Piece[]
  /** Sound cues for the SFX pass to come (none are played yet): each hit an effect will sit on, a tap, a swipe, a
      cut, the coin's toss and landing, as `cue()`s. The rig shows them on its Sound cues lane. */
  cues?: Piece[]
}

/** A sound cue at `t` (a point on the Sound cues lane, a frame long): `what` names the sound it wants (tap, swipe,
    whoosh, cut, clink, settle…), `detail` what makes it */
export const cue = (id: string, t: number, what: string, detail?: string): Piece => piece(id, t, t + 1 / 30, what, detail)
