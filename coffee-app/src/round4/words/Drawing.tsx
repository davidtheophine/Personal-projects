import { useId } from "react"
import { Rings } from "../../coffee/contour/Contour"
import { FLOOR, SPOKES, ringPath, sharesOf, spokeAngle, stackOf } from "../../coffee/contour/stack"
import { ATTRIBUTES, coffeeTone, familyOf } from "../../coffee/data"
import type { AttributeId, Coffee, FamilyId } from "../../coffee/types"

/**
 * The coffee as a technical drawing: its Contour with the five axes its outline is built on (Contour's encoding:
 * acidity at the top, then aroma, sweetness, body, bitterness clockwise; a measure's point sits at R × (0.34 + 0.66 ×
 * the measure) along its axis), drawn as hairlines with their names, so the shape reads as the taste. No words on the
 * rings themselves, and no grid: every coffee is drawn about the same centre at the same R, so size means taste.
 *
 * Two styles:
 * - `key`    the axes come out from under the rings as hairlines, a tick where a measure of 1 would reach, the name
 *            past it, level
 * - `sheet`  the axes are centre lines (long dash, dot) through the rings to a centre mark, each measure's point on the
 *            outline marked, and a leader from it to its name and its plain word at the drawing's edge
 */
export type DrawingStyle = "key" | "sheet"

const LABEL = { size: 13, value: 15, gap: 6 }
const name = (id: AttributeId) => ATTRIBUTES.find((a) => a.id === id)!.name
/** a measure's plain word: its high end from 0.5 up ("Bright"), its low end below ("Soft") */
export const plainWord = (id: AttributeId, v: number) => {
  const a = ATTRIBUTES.find((x) => x.id === id)!
  return v >= 0.5 ? a.high : a.low
}

/** the drawing's measures for a column `w` wide: R, the centre, and the height it needs */
export function drawingBox(style: DrawingStyle, w: number) {
  const R = style === "key" ? 118 : 106
  const out = style === "key" ? R + 16 : R + 8
  const top = style === "key" ? 20 : 40
  const cy = top + out
  const h = Math.round(cy + out * Math.sin((54 * Math.PI) / 180) + (style === "key" ? 22 : 30))
  return { R, out, cx: w / 2, cy, h }
}

/** `w` is the phone's width (402): the side names reach to `inset` from its edges */
export function Drawing({ coffee: c, w, dark = true, style, inset = 16 }: { coffee: Coffee; w: number; dark?: boolean; style: DrawingStyle; inset?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const { R, out, cx, cy, h } = drawingBox(style, w)
  const B = Math.round(R * 2.6)
  const st = { ...stackOf(c, "hero", B, B, dark, { R }), dx: cx, dy: cy }
  const rim = ringPath(st.segs, st.pivot, 1)
  const axes = SPOKES.map((sid, i) => {
    const a = spokeAngle(i)
    const u = { x: Math.cos(a), y: Math.sin(a) }
    const v = c.taste[sid]
    return { id: sid, a, u, v, at: R * (FLOOR + (1 - FLOOR) * v) }
  })
  const P = (r: number, u: { x: number; y: number }) => ({ x: cx + u.x * r, y: cy + u.y * r })
  const dim = "rgba(255,255,255,0.56)"
  const line = "rgba(255,255,255,0.34)"
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${c.name}: ${axes.map((x) => `${name(x.id)} ${plainWord(x.id, x.v).toLowerCase()}`).join(", ")}`} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <clipPath id={`${id}rim`}>
          <path d={rim} transform={`translate(${cx} ${cy})`} />
        </clipPath>
      </defs>
      {/* the axes, under the rings: they show from the outline outward */}
      <g stroke={line} strokeWidth={0.75} fill="none" strokeDasharray={style === "sheet" ? "10 3 1.5 3" : undefined}>
        {axes.map((x) => {
          const e = P(out - (style === "key" ? 8 : 0), x.u)
          return <line key={x.id} x1={cx} y1={cy} x2={e.x} y2={e.y} />
        })}
      </g>
      {style === "key" &&
        axes.map((x) => {
          // a measure of 1 reaches here: a 6 px tick across the axis
          const p = P(R, x.u)
          const n = { x: -x.u.y * 3, y: x.u.x * 3 }
          return <line key={x.id} x1={p.x - n.x} y1={p.y - n.y} x2={p.x + n.x} y2={p.y + n.y} stroke={line} strokeWidth={0.75} />
        })}
      <Rings st={st} dark={dark} />
      {style === "sheet" && (
        <>
          {/* the centre lines carry on across the rings in a dark ink, and the centre is marked */}
          <g clipPath={`url(#${id}rim)`} stroke="rgba(0,0,0,0.34)" strokeWidth={0.75} fill="none" strokeDasharray="10 3 1.5 3">
            {axes.map((x) => {
              const e = P(out, x.u)
              return <line key={x.id} x1={cx} y1={cy} x2={e.x} y2={e.y} />
            })}
            <path d={`M${cx - 6} ${cy}H${cx + 6}M${cx} ${cy - 6}V${cy + 6}`} strokeDasharray="none" stroke="rgba(0,0,0,0.5)" />
          </g>
          {axes.map((x) => {
            const p = P(x.at, x.u)
            return <circle key={x.id} cx={p.x} cy={p.y} r={2.25} fill="#000" stroke="#fff" strokeWidth={1} />
          })}
          <Leaders axes={axes} P={P} out={out} x0={inset} x1={w - inset} cx={cx} line={line} dim={dim} />
        </>
      )}
      {style === "key" &&
        axes.map((x) => {
          const e = P(out, x.u)
          const anchor = x.u.x > 0.3 ? "start" : x.u.x < -0.3 ? "end" : "middle"
          const y = x.u.y < -0.5 ? e.y - 4 : x.u.y > 0.5 ? e.y + 12 : e.y + 4.5
          return (
            <text key={x.id} x={e.x + (anchor === "start" ? 2 : anchor === "end" ? -2 : 0)} y={y} textAnchor={anchor} fill={dim} style={{ font: `400 ${LABEL.size}px Inter, system-ui, sans-serif` }}>
              {name(x.id)}
            </text>
          )
        })}
    </svg>
  )
}

/**
 * The sheet's leaders: from a measure's point out along its axis past the rim, then level to the drawing's edge,
 * where its name sits over the landing and its plain word under it. Acidity's leader rises to its words over the top
 */
function Leaders({ axes, P, out, x0, x1, cx, line, dim }: { axes: { id: AttributeId; u: { x: number; y: number }; v: number; at: number }[]; P: (r: number, u: { x: number; y: number }) => { x: number; y: number }; out: number; x0: number; x1: number; cx: number; line: string; dim: string }) {
  return (
    <g>
      {axes.map((x) => {
        const p = P(x.at + 3, x.u)
        const e = P(out, x.u)
        const word = plainWord(x.id, x.v)
        const font = (size: number) => ({ font: `400 ${size}px Inter, system-ui, sans-serif` })
        if (Math.abs(x.u.x) < 0.3) {
          return (
            <g key={x.id}>
              <line x1={p.x} y1={p.y} x2={e.x} y2={e.y} stroke={line} strokeWidth={0.75} />
              <text x={cx} y={e.y - 24} textAnchor="middle" fill={dim} style={font(LABEL.size)}>
                {name(x.id)}
              </text>
              <text x={cx} y={e.y - 6} textAnchor="middle" fill="#fff" style={font(LABEL.value)}>
                {word}
              </text>
            </g>
          )
        }
        const right = x.u.x > 0
        return (
          <g key={x.id}>
            <polyline points={`${p.x},${p.y} ${e.x},${e.y} ${right ? x1 : x0},${e.y}`} fill="none" stroke={line} strokeWidth={0.75} />
            <text x={right ? x1 : x0} y={e.y - 5} textAnchor={right ? "end" : "start"} fill={dim} style={font(LABEL.size)}>
              {name(x.id)}
            </text>
            <text x={right ? x1 : x0} y={e.y + 16} textAnchor={right ? "end" : "start"} fill="#fff" style={font(LABEL.value)}>
              {word}
            </text>
          </g>
        )
      })}
    </g>
  )
}

/** The key's entries, rim to core: each family's colour as it sits in this coffee (the middle of its share of the
 * gradient), its name, and its notes */
export function keyOf(c: Coffee, dark = true): { family: FamilyId; colour: string; name: string; notes: string }[] {
  return sharesOf(c, dark).map((sh) => ({
    family: sh.family,
    colour: coffeeTone(c, (sh.x0 + sh.x1) / 2, dark),
    name: familyOf(sh.family).name,
    notes: c.notes.filter((n) => n.family === sh.family).map((n) => n.word).join(", "),
  }))
}

/** Its taste in a sentence, strongest first: what's high, then what's low ("Fragrant, bright and sweet; mild and light-bodied") */
export function tasteSentence(c: Coffee) {
  const word: Record<AttributeId, [string, string]> = {
    acidity: ["soft", "bright"],
    sweetness: ["dry", "sweet"],
    body: ["light\u2011bodied", "full\u2011bodied"],
    bitterness: ["mild", "bitter"],
    aroma: ["quiet", "fragrant"],
  }
  const ids = Object.keys(word) as AttributeId[]
  const highs = ids.filter((i) => c.taste[i] >= 0.6).sort((a, b) => c.taste[b] - c.taste[a]).map((i) => word[i][1])
  const lows = ids.filter((i) => c.taste[i] <= 0.36).sort((a, b) => c.taste[a] - c.taste[b]).map((i) => word[i][0])
  const join = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`)
  const s = [join(highs), join(lows)].filter(Boolean).join("; ")
  return s ? s[0].toUpperCase() + s.slice(1) + "." : "Balanced on every measure."
}
