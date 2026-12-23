import type { CSSProperties } from "react"
import { clamp, easeOut, seg } from "../../../kit"
import { blendFor, display } from "../../kit"

/**
 * The kit's Words (each word coming into focus out of a slight blur, settling up a few px), with the gap between
 * words as a setting: a long quiet line ripples in quicker, so the line after it can arrive as its own beat.
 */
export function Words({
  t,
  at,
  text,
  lead = [],
  size = 46,
  ink = "#0b0b0b",
  quiet = "rgb(11 11 11 / 0.42)",
  weight = 400,
  stagger = 0.07,
  focus = 0.5,
  style,
}: {
  t: number
  at: number
  text: string
  lead?: string[]
  size?: number
  ink?: string
  quiet?: string
  weight?: number
  stagger?: number
  focus?: number
  style?: CSSProperties
}) {
  const words = text.split(" ")
  return (
    <div style={{ ...display(size, weight, ink), mixBlendMode: blendFor(ink), ...style }}>
      {words.map((w, i) => {
        const p = easeOut(seg(t, at + i * stagger, at + i * stagger + focus))
        const bare = w.replace(/[.,]$/, "")
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              marginRight: i < words.length - 1 ? "0.26em" : 0,
              opacity: clamp(p * 1.4),
              filter: p < 0.999 ? `blur(${(1 - p) * 10}px)` : undefined,
              transform: `translateY(${(1 - p) * 0.22}em)`,
              color: lead.length === 0 || lead.some((l) => l.replace(/[.,]$/, "") === bare) ? ink : quiet,
            }}
          >
            {w}
          </span>
        )
      })}
    </div>
  )
}
