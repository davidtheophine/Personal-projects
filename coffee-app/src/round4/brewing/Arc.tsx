import { useId } from "react"
import { advance } from "./stages"

/**
 * A wide, shallow arc of lines low on the screen that slides under a still white pin at its crest, like a Pomodoro
 * timer (his Ruler on the sheet, laid out in time). The lines hang from the arc toward its centre, lengthening and
 * brightening toward the pin; the ones already passed take a colour (the coffee's own gradient, by where they stand).
 * Each run of lines is named on the curve, glyph by glyph, under its first line. No disc, no pill.
 *
 * Figma: a 402-wide frame, clip content; the lines are rectangles rotated about the arc's centre (radius 560); the
 * names are text on a path (or each glyph rotated by hand); the pin a 3 × 40 white rectangle at the crest.
 */
/** a run of lines and its name; `strong` names always show (the run on now, or the time a brew starts) */
export type ArcRun = { label: string; a: number; b: number; strong?: boolean }

const R = 560
const W = 402
const CX = W / 2
const CREST = 10

export function BrewArc({ runs, p, span, colour, done, paintAll, h = 88, pitch = 7 }: {
  /** the runs of lines, as 0–1 of the whole */
  runs: ArcRun[]
  /** where now is (0–1); the pin sits on it */
  p: number
  /** the whole's length along the arc, px */
  span: number
  /** a passed line's colour, by where it stands (0–1); null: the line stays dim */
  colour: (t: number) => string | null
  done?: boolean
  /** colour every line its colour gives, passed or not (a scheduled brew waiting at the end of the hours) */
  paintAll?: boolean
  h?: number
  pitch?: number
}) {
  const id = useId().replace(/:/g, "")
  const cy = CREST + R
  const gapPx = 9
  const pt = (rad: number, a: number) => ({ x: CX + rad * Math.sin(a), y: cy - rad * Math.cos(a) })
  const angleAt = (t: number) => ((t - p) * span) / R
  const reach = (CX + 10) / R
  const lines: { a: number; t: number }[] = []
  runs.forEach((r, i) => {
    const px0 = r.a * span + (i > 0 ? gapPx / 2 : 0)
    const px1 = r.b * span - (i < runs.length - 1 ? gapPx / 2 : 0)
    const n = Math.max(1, Math.floor((px1 - px0) / pitch) + 1)
    for (let k = 0; k < n; k++) {
      const px = px0 + (n > 1 ? ((px1 - px0) * k) / (n - 1) : 0)
      lines.push({ t: px / span, a: (px - p * span) / R })
    }
  })
  const labelR = R - 50
  // the names that fit: each from its run's first line, never into the next one's (the run on now wins), and only
  // where the whole word is on the arc
  const named: { r: ArcRun; i: number; on: boolean; a0: number; a1: number }[] = []
  runs.forEach((r, i) => {
    if (!r.label) return
    const a0 = angleAt(r.a) + (i > 0 ? gapPx / 2 / R : 0)
    const a1 = a0 + (advance(r.label, 13) + 10) / labelR
    if (a0 < -reach + 0.02 || a1 > reach - 0.02) return
    const on = !done && p >= r.a && p < r.b
    while (named.length && named[named.length - 1].a1 > a0) {
      const last = named[named.length - 1]
      if ((on || r.strong) && !last.r.strong) named.pop()
      else return
    }
    named.push({ r, i, on, a0, a1 })
  })
  return (
    <svg width={W} height={h} viewBox={`0 0 ${W} ${h}`} style={{ display: "block", overflow: "hidden" }} aria-hidden>
      <defs>
        {runs.map((r, i) => {
          const a0 = angleAt(r.a) + (i > 0 ? gapPx / 2 / R : 0)
          const s = pt(labelR, a0)
          const e = pt(labelR, a0 + 1.2)
          return <path key={i} id={`${id}-${i}`} d={`M${s.x} ${s.y} A${labelR} ${labelR} 0 0 1 ${e.x} ${e.y}`} />
        })}
      </defs>
      {lines.map((l, i) => {
        if (Math.abs(l.a) > reach) return null
        const near = Math.max(0, 1 - Math.abs(l.a * R) / 70)
        const len = 12 + 18 * near * near
        const lit = done || paintAll || l.t <= p
        const col = lit ? colour(l.t) : null
        const edge = Math.min(1, (reach - Math.abs(l.a)) / 0.12)
        const o = pt(R, l.a)
        const n = pt(R - len, l.a)
        return (
          <line
            key={i}
            x1={o.x}
            y1={o.y}
            x2={n.x}
            y2={n.y}
            stroke={col ?? "#fff"}
            strokeOpacity={(col ? 1 : 0.16 + 0.22 * near) * edge}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )
      })}
      {named.map(({ r, i, on }) => (
        <text key={i} style={{ font: "500 13px Inter, system-ui, sans-serif" }} fill={on ? "#fff" : "rgba(255,255,255,0.38)"}>
          <textPath href={`#${id}-${i}`}>{r.label}</textPath>
        </text>
      ))}
      {!done && <line x1={CX} y1={CREST - 4} x2={CX} y2={CREST + 34} stroke="#fff" strokeWidth={3} strokeLinecap="round" />}
    </svg>
  )
}
