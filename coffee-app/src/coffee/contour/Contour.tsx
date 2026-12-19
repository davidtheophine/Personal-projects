import { useId } from "react"
import type { Coffee } from "../types"
import { LABEL, labelsOf } from "./labels"
import { ringPath, type Stack } from "./stack"

/**
 * The stack drawn: every ring the same path scaled about the pivot, each a flat opaque fill, rim first so the core
 * sits on top. `paper` lays each ring on the one below like a cut sheet: a tight shadow where it touches and a faint
 * wide one (Figma: two drop shadows on every ring).
 */
export function Rings({ st, paper, dark }: { st: Stack; paper?: boolean; dark?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  return (
    <g transform={`translate(${st.dx} ${st.dy})`}>
      {paper && (
        <defs>
          <filter id={`${id}p`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feDropShadow dx="0" dy={PAPER.near.y} stdDeviation={PAPER.near.blur / 2} floodColor="#000" floodOpacity={dark ? PAPER.near.darkAlpha : PAPER.near.alpha} />
            <feDropShadow dx="0" dy={PAPER.far.y} stdDeviation={PAPER.far.blur / 2} floodColor="#000" floodOpacity={dark ? PAPER.far.darkAlpha : PAPER.far.alpha} />
          </filter>
        </defs>
      )}
      {st.scales.map((s, i) => (
        <path key={i} d={ringPath(st.segs, st.pivot, s)} fill={st.steps[i].colour} filter={paper ? `url(#${id}p)` : undefined} />
      ))}
    </g>
  )
}

/** The cut-paper shadows, as Figma's drop shadow effects in black (blur is Figma's, twice SVG's standard deviation) */
export const PAPER = {
  near: { y: 1, blur: 2, alpha: 0.2, darkAlpha: 0.55 },
  far: { y: 3, blur: 8, alpha: 0.07, darkAlpha: 0.35 },
}

/** Its notes, each along the middle of its family's band */
export function Labels({ coffee, st }: { coffee: Coffee; st: Stack }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const labels = labelsOf(coffee, st)
  return (
    <g>
      <defs>
        {labels.map((l, k) => (
          <path key={k} id={`${id}l${k}`} d={l.d} />
        ))}
      </defs>
      {labels.map((l, k) => (
        <text key={k} fill={l.ink} style={{ font: `400 ${LABEL.size}px/1 Inter, system-ui, sans-serif`, letterSpacing: "0.01em" }} dominantBaseline="central">
          <textPath href={`#${id}l${k}`} startOffset="50%" textAnchor="middle">
            {l.word}
          </textPath>
        </text>
      ))}
    </g>
  )
}
