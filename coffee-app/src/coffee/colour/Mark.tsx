import { useId } from "react"
import type { MarkProps, MarkSize } from "../types"
import { partsOf, rim, type Part } from "./palette"

/**
 * Colour: the coffee as a colour study, after Albers' Homage to the Square. Its strongest family is the field, each
 * next one a rectangle set inside the last with the box's proportions, so every colour's visible area is its share of
 * the taste. Each sits centred across and low in the one around it (¾ of the spare height above, as Albers did). The
 * roast is the depth of all of them, along each family's own ramp (palette.ts). At hero size each colour carries its
 * notes, printed on it in the ink that reads there.
 */

export const RADIUS: Record<MarkSize, number> = { hero: 20, card: 14, row: 10 }
const PAD = 14
const LABEL = 13
const CAP = 0.727 * LABEL

export type Box = { x: number; y: number; w: number; h: number; part: Part }

/** The nested rectangles: each one's area is the share of every family from it inward */
export function nest(parts: Part[], w: number, h: number): Box[] {
  const boxes: Box[] = []
  let rest = 1
  parts.forEach((part, i) => {
    if (i === 0) boxes.push({ x: 0, y: 0, w, h, part })
    else {
      const p = boxes[i - 1]
      const s = Math.sqrt(rest)
      const bw = w * s
      const bh = h * s
      boxes.push({ x: p.x + (p.w - bw) / 2, y: p.y + 0.75 * (p.h - bh), w: bw, h: bh, part })
    }
    rest -= part.weight
  })
  return boxes
}

/** A label that fits its colour's own band, or none: the notes, else the first one */
function labelFor(b: Box, next: Box | undefined) {
  const band = (next ? next.y : b.y + b.h) - b.y
  if (band < PAD + LABEL + 6) return null
  const room = b.w - PAD * 2
  const width = (t: string) => t.length * LABEL * 0.58
  const all = b.part.words.join(", ")
  if (width(all) <= room) return all
  return width(b.part.words[0]) <= room ? b.part.words[0] : null
}

export function Mark({ coffee, size, w, h, dark }: MarkProps) {
  const id = useId()
  const boxes = nest(partsOf(coffee, dark), w, h)
  const r = RADIUS[size]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${coffee.name}: ${coffee.notes.map((n) => n.word).join(", ")}`} style={{ display: "block" }}>
      <defs>
        <clipPath id={id}>
          <rect width={w} height={h} rx={r} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        {boxes.map((b) => (
          <rect key={b.part.family} x={b.x} y={b.y} width={b.w} height={b.h} fill={b.part.colour} />
        ))}
      </g>
      {size === "hero" &&
        boxes.map((b, i) => {
          const text = labelFor(b, boxes[i + 1])
          return text ? (
            <text key={b.part.family} x={b.x + PAD} y={b.y + PAD + CAP} fill={b.part.ink} style={{ font: `600 ${LABEL}px/1 Inter, system-ui, sans-serif`, letterSpacing: "-0.006em", fontFeatureSettings: '"cv11" 1' }}>
              {text}
            </text>
          ) : null
        })}
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r - 0.5} fill="none" stroke={rim(dark)} />
    </svg>
  )
}
