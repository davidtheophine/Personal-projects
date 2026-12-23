/** The reel's vocabulary: a shot is a pure function of its time, drawn by one of three directions */

export type Moment = "in" | "hold" | "out"
export type Dir = "calendar" | "fields" | "changelog"
export type Aspect = "16:9" | "4:5"
export type Audience = "public" | "internal"

/** A region of a still, as fractions of its width and height: x, y, w, h */
export type Crop = [number, number, number, number]

export type Still = {
  /** A file in public/media without its extension (scripts/media.mjs) */
  src: string
  /** What to frame: the shot fills its box with this region, centred */
  crop?: Crop
  /** Not public yet: in Public it stays out of focus */
  unreleased?: boolean
}

export type Kind =
  | "phone" // one screen, cropped tight
  | "number" // a figure that counts once
  | "trio" // three screens at once
  | "pair" // two screens at once
  | "doc" // a page (the statement)
  | "wide" // a wide picture: a desktop screen, a film
  | "relay" // one card, its material changing at the same place
  | "morph" // a raw recording turning into its mockup
  | "lockup" // the series' end card
  | "finale" // the last post's end: all the work, then thank you

/** A cut, and the rule it keeps */
export type Cut = { how: string; rule: number }

export type Shot = {
  /** In the address and on comments: keep it once he has commented */
  id: string
  post: 1 | 2 | 3 | 4
  /** In the sidebar */
  label: string
  /** Seconds on screen */
  dur: number
  kind: Kind
  /** When the work happened (the calendar and the island place it): "2026-08-07" */
  date?: string
  /** The pictures at each moment; a trio or pair has several */
  media?: Partial<Record<Moment, Still[]>>
  /** The subject's shape, width over height (its stills fill it) */
  box?: number
  /** The one line of type, and its Internal wording if that differs */
  line?: string
  lineInternal?: string
  /** When the line enters, in seconds from the cut (8 frames, a masked slide) */
  enter?: number
  /** Colour fields' display word (Faculty Glyphic) */
  display?: string
  /** A figure that counts once and holds */
  number?: { to: number; from?: number }
  /** The PRs this shot is cut from (the changelog's rows; the island's lit ticks) */
  prs?: number[]
  /** The camera on the subject, start → end of the shot: scale, and x / y in frame pixels. It never stops in a shot */
  camera?: { s?: [number, number]; x?: [number, number]; y?: [number, number] }
  /** What happens, in a line */
  beat: string
  /** What each direction puts on screen */
  picture: Record<Dir, string>
  /** The move, in each direction */
  move: Record<Dir, string>
  cutIn: Cut
  cutOut: Cut
  sound: string
  /** The facts used, and where they come from */
  facts: string
}

export type Post = {
  n: 1 | 2 | 3 | 4
  name: string
  /** The post's one idea, as its first line */
  idea: string
  /** OKLCH hue of its colour */
  hue: number
  /** Colour fields: the ground and the ink on it */
  field: string
  ink: string
  /** Its colour softened for a dark ground (island ticks, the changelog's marks) */
  soft: string
}

export type PR = { n: number; date: string; title: string; titlePublic?: string; repo?: "marketplace" }
