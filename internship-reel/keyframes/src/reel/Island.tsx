import { PRS } from "../private/content"
import { along, day } from "./kit"

/**
 * His site's dark island as the timeline: one tick for each of the 35 merged PRs at its date, May 25 to Dec 23.
 * The ticks a shot is about rise and take the post's colour; a shot without PRs (a prototype, a led project) marks
 * its own date. Native size 760 × 60; `scale` grows it.
 */
export function Island({
  cx,
  cy,
  scale = 1,
  lit = [],
  marks = [],
  shown,
  label,
  colour,
}: {
  /** its centre in the frame */
  cx: number
  cy: number
  scale?: number
  /** PR numbers lit */
  lit?: number[]
  /** other dates lit (ISO) */
  marks?: string[]
  /** how many of the lit ticks have risen so far, in date order (a count); all if left out */
  shown?: number
  /** the date at its left */
  label?: string
  colour: string
}) {
  const W = 760
  const H = 60
  const left = label ? 28 + label.length * 10.4 + 26 : 36
  const right = 36
  const span = W - left - right
  const litSet = new Set(lit)
  // PRs on one day sit side by side
  const seen = new Map<string, number>()
  // with a count, the lit ticks rise one by one in date order
  const order = PRS.filter((p) => litSet.has(p.n)).map((p) => p.n)
  const ticks = PRS.map((p) => {
    const k = seen.get(p.date) ?? 0
    seen.set(p.date, k + 1)
    const on = litSet.has(p.n) && (shown === undefined || order.indexOf(p.n) < shown)
    return { x: left + along(p.date) * span + k * 4, on }
  })
  return (
    <div
      style={{
        position: "absolute",
        left: cx - W / 2,
        top: cy - H / 2,
        width: W,
        height: H,
        borderRadius: H / 2,
        background: "#0b0b0b",
        transform: `scale(${scale})`,
        transformOrigin: "50% 50%",
      }}
    >
      {label && (
        <div className="mono" style={{ position: "absolute", left: 28, top: 0, height: H, display: "flex", alignItems: "center", color: "rgb(255 255 255 / 0.92)", fontSize: 17 }}>
          {label}
        </div>
      )}
      {ticks.map((tk, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: tk.x,
            bottom: 17,
            width: 2,
            height: tk.on ? 24 : 10,
            borderRadius: 1,
            background: tk.on ? colour : "rgb(255 255 255 / 0.26)",
          }}
        />
      ))}
      {marks.map((d, i) => (
        <div key={`m${i}`} style={{ position: "absolute", left: left + along(d) * span - 1, bottom: 17, width: 4, height: 24, borderRadius: 2, background: colour }} />
      ))}
    </div>
  )
}

export const islandLabel = (iso?: string) => (iso ? day(iso) : "")
