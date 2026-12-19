import { useId } from "react"
import { textArc } from "./geometry"
import type { Placed } from "./Wheel"
import s from "./wheel.module.css"

/** Words set on the arc glyph by glyph (SVG textPath; Figma's text on a path) */
export function ArcText({ cx, cy, words, size, weight = 600, fill, opacity }: { cx: number; cy: number; words: Placed[]; size: number; weight?: 400 | 600; fill: string; opacity?: number }) {
  const uid = useId().replace(/:/g, "")
  return (
    <>
      <defs>
        {words.map((wd, i) => (
          <path key={i} id={`${uid}-w${i}`} d={textArc(cx, cy, wd.r, wd.a, wd.half + 4, wd.top)} />
        ))}
      </defs>
      {words.map((wd, i) => (
        <text key={i} className={s.note} fontSize={size} fontWeight={weight} fill={fill} fillOpacity={opacity}>
          <textPath href={`#${uid}-w${i}`} startOffset="50%" textAnchor="middle">
            {wd.word}
          </textPath>
        </text>
      ))}
    </>
  )
}
