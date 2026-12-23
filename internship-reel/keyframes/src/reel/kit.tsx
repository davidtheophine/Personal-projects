import type { CSSProperties, ReactNode } from "react"
import SIZES from "../private/media-sizes.json"
import { POSTS, PRS, SHOTS } from "../private/content"
import type { Aspect, Audience, Dir, Moment, Post, Shot, Still } from "./types"

/* ---------- time ---------- */

/** Where each moment sits in its shot, as a fraction of its length */
export const MOMENT_T: Record<Moment, number> = { in: 0.1, hold: 0.5, out: 0.92 }
/** A line's entry: 8 frames at 30 fps */
export const ENTER = 8 / 30

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
export const easeInOut = (t: number) => {
  const x = clamp(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/** Everything a direction needs to draw one frame */
export type FrameProps = {
  shot: Shot
  post: Post
  /** 0..1 through the shot, and the same in seconds */
  t: number
  ts: number
  moment: Moment
  aspect: Aspect
  audience: Audience
  W: number
  H: number
  /** The shot after this one in its post (the calendar's board shows its plate coming) */
  next?: Shot
}

export const frameSize = (aspect: Aspect) => (aspect === "16:9" ? { W: 1920, H: 1080 } : { W: 1080, H: 1350 })

/**
 * A moment's time in its shot, 0..1. In is the first frame where the line has landed (its 8 frames, and two more for
 * each line under it), unless the shot holds its line back for a cold open, when In comes before the line.
 */
export function momentT(shot: Shot, moment: Moment) {
  if (moment !== "in") return MOMENT_T[moment]
  const enter = shot.enter ?? 0
  return enter >= 0.3 ? MOMENT_T.in : Math.max(MOMENT_T.in, (enter + 0.42) / shot.dur)
}

export function frameProps(shot: Shot, moment: Moment, aspect: Aspect, audience: Audience): FrameProps {
  const post = POSTS[shot.post - 1]
  const t = momentT(shot, moment)
  const inPost = SHOTS.filter((s) => s.post === shot.post)
  const next = inPost[inPost.indexOf(shot) + 1]
  return { shot, post, t, ts: t * shot.dur, moment, aspect, audience, ...frameSize(aspect), next }
}

/** The camera on the subject at t: it moves at one speed the whole shot, so it never stops */
export function camera(shot: Shot, t: number) {
  const c = shot.camera ?? {}
  const s = c.s ? lerp(c.s[0], c.s[1], t) : 1
  const x = c.x ? lerp(c.x[0], c.x[1], t) : 0
  const y = c.y ? lerp(c.y[0], c.y[1], t) : 0
  return { s, x, y, transform: `translate(${x}px, ${y}px) scale(${s})` }
}

/** The line's entry, 0..1 */
export const entry = (shot: Shot, ts: number) => easeOut((ts - (shot.enter ?? 0)) / ENTER)

/** The figure at ts: it counts once over the first half of the shot and holds */
export function count(shot: Shot, ts: number) {
  if (!shot.number) return 0
  const { from = 0, to } = shot.number
  return Math.round(lerp(from, to, easeOut((ts - 0.1) / (shot.dur * 0.5))))
}

/** The line in this audience's words */
export const lineOf = (shot: Shot, audience: Audience) => (audience === "internal" && shot.lineInternal) || shot.line || ""

/** Public words for a title that names unreleased work */
export const publicTitle = (title: string, audience: Audience) =>
  audience === "public" ? title.replace(/Custom watchlists/g, "Watchlists") : title

/* ---------- dates ---------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
export const day = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number)
  return `${MONTHS[m - 1]} ${d}`
}
export const day2 = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number)
  return `${MONTHS[m - 1]} ${String(d).padStart(2, "0")}`
}
export const monthOf = (iso: string) => Number(iso.split("-")[1])
/** The internship's span, for the island: May 25 to Dec 23 */
const START = Date.UTC(2026, 4, 25)
const END = Date.UTC(2026, 11, 23)
export const along = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return clamp((Date.UTC(y, m - 1, d) - START) / (END - START))
}
export const prDate = (n: number) => PRS.find((p) => p.n === n)?.date

/* ---------- stills ---------- */

const sizes = SIZES as unknown as Record<string, [number, number]>
const fileOf = (src: string) => (sizes[`${src}.jpg`] ? `${src}.jpg` : `${src}.png`)
export const sizeOf = (src: string) => sizes[fileOf(src)] ?? [1000, 1000]
const base = import.meta.env.BASE_URL

/**
 * A still filling a w × h box with its crop, centred (cover). Unreleased work stays out of focus in Public, and
 * scales up a little so the blur has no edge.
 */
export function Picture({
  still,
  w,
  h,
  radius = 0,
  audience,
  style,
  className,
}: {
  still: Still
  w: number
  h: number
  radius?: number
  audience: Audience
  style?: CSSProperties
  className?: string
}) {
  const [iw, ih] = sizeOf(still.src)
  const [cx, cy, cw, ch] = still.crop ?? [0, 0, 1, 1]
  const s = Math.max(w / (cw * iw), h / (ch * ih))
  const dw = iw * s
  const dh = ih * s
  const left = w / 2 - (cx + cw / 2) * dw
  const top = h / 2 - (cy + ch / 2) * dh
  const veiled = audience === "public" && still.unreleased
  return (
    <div className={className} style={{ position: "relative", width: w, height: h, borderRadius: radius, overflow: "hidden", ...style }}>
      <img
        src={`${base}media/${fileOf(still.src)}`}
        alt=""
        draggable={false}
        style={{
          position: "absolute",
          left: Math.min(0, Math.max(w - dw, left)),
          top: Math.min(0, Math.max(h - dh, top)),
          width: dw,
          height: dh,
          maxWidth: "none",
          filter: veiled ? `blur(${Math.round(h * 0.03)}px) saturate(0.9)` : undefined,
          transform: veiled ? "scale(1.12)" : undefined,
        }}
      />
    </div>
  )
}

/** The stills of a moment (a trio has three) */
export const stillsAt = (shot: Shot, moment: Moment): Still[] => shot.media?.[moment] ?? shot.media?.hold ?? []

/* ---------- type ---------- */

/**
 * One line of type entering from behind a mask edge: it slides up into place over 8 frames and holds.
 * `p` is its entry, 0..1.
 */
export function Line({ p, children, style, className }: { p: number; children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <div className={className} style={{ overflow: "hidden", paddingBottom: "0.14em", marginBottom: "-0.14em", ...style }}>
      <div style={{ transform: `translateY(${(1 - p) * 112}%)`, willChange: "transform" }}>{children}</div>
    </div>
  )
}

/** A sentence broken into lines of at most `max` characters at word breaks, as even as that many lines allow */
export function splitLines(text: string, max: number): string[] {
  const wrap = (m: number) => {
    const lines: string[] = []
    let cur = ""
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${w}` : w
      if (cur && next.length > m) {
        lines.push(cur)
        cur = w
      } else cur = next
    }
    if (cur) lines.push(cur)
    return lines
  }
  const best = wrap(max)
  // the narrowest measure that still takes no more lines evens them out
  for (let m = max - 1; m > 0; m--) {
    const tryLines = wrap(m)
    if (tryLines.length > best.length || tryLines.some((l) => l.length > m && !l.includes(" "))) return wrap(m + 1)
  }
  return best
}

/**
 * A sentence of type, each line entering from behind its own mask edge, two frames after the one above it. `at` is
 * when the first line starts, in seconds from the cut. Lines never wrap on their own: `width` sets where they break.
 */
export function Words({
  text,
  ts,
  at = 0,
  size,
  width,
  className = "geist",
  weight = 500,
  tracking = "-0.03em",
  lh = 1.06,
  color,
  charW = 0.56,
  style,
}: {
  text: string
  ts: number
  at?: number
  size: number
  width: number
  className?: string
  weight?: number
  tracking?: string
  lh?: number
  color?: string
  charW?: number
  style?: CSSProperties
}) {
  const lines = splitLines(text, Math.max(6, Math.floor(width / (size * charW))))
  return (
    <div style={style}>
      {lines.map((l, i) => (
        <Line key={i} p={easeOut((ts - at - (i * 2) / 30) / ENTER)}>
          <div className={className} style={{ fontSize: size, fontWeight: weight, letterSpacing: tracking, lineHeight: lh, color, whiteSpace: "nowrap" }}>
            {l}
          </div>
        </Line>
      ))}
    </div>
  )
}

/** The shot's place in its post: its start, in seconds */
export function startOf(shot: Shot) {
  let t = 0
  for (const s of SHOTS) {
    if (s === shot) return t
    if (s.post === shot.post) t += s.dur
  }
  return t
}
export const postLength = (n: number) => SHOTS.filter((s) => s.post === n).reduce((a, s) => a + s.dur, 0)
export const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`

export const DIRS: { id: Dir; label: string }[] = [
  { id: "calendar", label: "The calendar" },
  { id: "fields", label: "Colour fields" },
  { id: "changelog", label: "The changelog" },
]

export const RULES: Record<number, string> = {
  1: "one idea per post",
  2: "match cuts on position and momentum",
  3: "one current: left; pull for arrival",
  4: "hard cuts, about 2 s",
  5: "real UI, cropped tight",
  6: "transitions from the UI's own shapes",
  7: "a smooth layer over the recordings",
  8: "one line at a time",
  9: "a few named moves",
  10: "one colour per post",
  11: "numbers play once",
  12: "open mid-gesture, end on a hold",
  13: "reads with the sound off",
  14: "every frame a poster",
}
