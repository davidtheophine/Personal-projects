import { useId } from "react"
import { ATTRIBUTES, COFFEES, roastOf } from "../data"
import type { Coffee, MarkProps, MarkSize } from "../types"
import { EDGE, fillFor, needsEdge } from "./fill"
import { petal, radarPoints, reach, rimPoints, roundedPath, spokeAngle, type Pt } from "./geometry"
import s from "./radar.module.css"

/**
 * The radar, drawn in SVG as Figma holds it: a hairline rim and spokes on plain white or black, the coffee's shape
 * (a vector with rounded points, or five petals) filled with one linear gradient of its families, and the measures'
 * names at hero size only. At row size, the shape alone.
 */

export type RadarOpts = {
  form?: "spider" | "petals"
  /** the outline of your usual coffee (the library's average), a hairline across the shape */
  usual?: boolean
  /** the rim's pentagon as a hairline (the Mark), or none (the spokes alone, a dot at each end) */
  plate?: "none" | "rim"
  /** spokes and names where the size has them, always (the system frame), or never */
  frame?: "auto" | "always" | "never"
}

type SizeSpec = { mx: number; my: number; corner: number; gap: number; frame: boolean; names: boolean }
/** Per size: the margins the pentagon keeps (the names need the hero's), the corner radius, the petals' gap */
export const SIZE: Record<MarkSize, SizeSpec> = {
  hero: { mx: 78, my: 24, corner: 6, gap: 5, frame: true, names: true },
  card: { mx: 8, my: 8, corner: 4, gap: 3, frame: true, names: false },
  row: { mx: 2, my: 2, corner: 2, gap: 1.75, frame: false, names: false },
}
/** The petals: wedges 62° wide in each 72° slot, an even gap between them, corners 1.3 × the size's radius */
export const PETAL = { half: (31 * Math.PI) / 180, round: 1.3 }

/** The rim's corners are 1.5 × the shape's; a spoke stops where the rounded corner crosses it (0.236 × the radius in) */
const RIM_ROUND = 1.5
const RIM_INSET = 1 / Math.sin((54 * Math.PI) / 180) - 1
/** Alone (row size, no rim), the shape is drawn 15% larger and centred on itself, the same for every coffee */
const ALONE_GROW = 1.15

/** A regular pentagon of radius R is 1.902 R wide and 1.809 R tall */
const WIDE = 2 * Math.sin((72 * Math.PI) / 180)
const TALL = 1 + Math.cos((36 * Math.PI) / 180)

/** Your usual coffee: the average of the library's measures */
export const USUAL: number[] = ATTRIBUTES.map((a) => COFFEES.reduce((sum, c) => sum + c.taste[a.id], 0) / COFFEES.length)

export const tasteOf = (c: Coffee) => ATTRIBUTES.map((a) => c.taste[a.id])

/** The radar's place in a box: its radius, and its hub, so the pentagon sits centred, a touch above the middle */
export function layout(size: MarkSize, w: number, h: number) {
  const sp = SIZE[size]
  const R = Math.max(4, Math.min((w - 2 * sp.mx) / WIDE, (h - 2 * sp.my) / TALL))
  const cx = w / 2
  const cy = h / 2 + ((1 - Math.cos((36 * Math.PI) / 180)) / 2) * R - (size === "row" ? 0 : 1)
  return { R, cx, cy, sp }
}

/** The coffee's shape at a hub and radius: its paths (Figma's vectors) and the polygons its gradient is measured on */
export function shapeOf(c: Coffee, form: "spider" | "petals", cx: number, cy: number, R: number, sp: SizeSpec): { paths: string[]; polys: Pt[][] } {
  const values = tasteOf(c)
  if (form === "petals") {
    const ps = values.map((v, i) => petal(cx, cy, i, reach(v, R), { half: PETAL.half, gap: sp.gap, round: sp.corner * PETAL.round, inner: sp.corner * 0.4 }))
    return { paths: ps.map((p) => p.d), polys: ps.map((p) => p.poly) }
  }
  const pts = radarPoints(values, cx, cy, R)
  return { paths: [roundedPath(pts, sp.corner)], polys: [pts] }
}

/** The shape alone: a touch larger, scaled down only if it wouldn't fit, and centred on its own box rather than the unseen rim */
function alone(c: Coffee, form: "spider" | "petals", w: number, h: number, R: number, sp: SizeSpec) {
  const box = (r: number) => {
    const pts = shapeOf(c, form, 0, 0, r, sp).polys.flat()
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  }
  const b = box(R * ALONE_GROW)
  const k = Math.min(1, (w - 2 * sp.mx) / (b.x1 - b.x0), (h - 2 * sp.my) / (b.y1 - b.y0))
  const r = R * ALONE_GROW * k
  const b2 = box(r)
  return { R: r, cx: w / 2 - (b2.x0 + b2.x1) / 2, cy: h / 2 - (b2.y0 + b2.y1) / 2 }
}

export function Radar({ coffee, size, w, h, dark, form = "spider", usual = false, plate = "rim", frame = "auto" }: MarkProps & RadarOpts) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "")
  const base = layout(size, w, h)
  const sp = base.sp
  const showFrame = frame === "always" || (frame === "auto" && sp.frame)
  const showNames = frame === "always" ? size !== "row" : frame === "auto" && sp.names
  const { R, cx, cy } = showFrame ? base : alone(coffee, form, w, h, base.R, sp)
  const values = tasteOf(coffee)
  const ink = dark ? "#FFFFFF" : "#111113"
  const { paths, polys } = shapeOf(coffee, form, cx, cy, R, sp)
  const fill = fillFor(coffee, polys, { dark })
  const edge = needsEdge(coffee, dark)
  const rim = rimPoints(cx, cy, R)
  const spokeEnd = plate === "none" ? rim : rimPoints(cx, cy, R - sp.corner * RIM_ROUND * RIM_INSET)
  const strongest = values.indexOf(Math.max(...values))
  const label = `${coffee.name}: tastes of ${coffee.families.map((f) => f.family).join(", ")}; ${roastOf(coffee.roast).name.toLowerCase()} roast`

  return (
    <svg className={s.svg} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} data-dark={dark || undefined}>
      <defs>
        <linearGradient id={`g${uid}`} gradientUnits="userSpaceOnUse" x1={fill.from[0]} y1={fill.from[1]} x2={fill.to[0]} y2={fill.to[1]}>
          {fill.stops.map((st, i) => (
            <stop key={i} offset={st.offset} stopColor={st.colour} />
          ))}
        </linearGradient>
        {(usual || edge) && (
          <clipPath id={`c${uid}`}>
            {paths.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </clipPath>
        )}
      </defs>
      {showFrame && plate !== "none" && (
        <path d={roundedPath(rim, sp.corner * RIM_ROUND)} fill="none" stroke={ink} strokeOpacity={dark ? 0.16 : 0.1} />
      )}
      {showFrame && spokeEnd.map((p, i) => <line key={i} x1={cx} y1={cy} x2={p[0]} y2={p[1]} stroke={ink} strokeOpacity={dark ? 0.16 : 0.1} />)}
      {showFrame && plate === "none" && rim.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={1.5} fill={ink} fillOpacity={dark ? 0.3 : 0.2} />)}
      <g fill={`url(#g${uid})`}>
        {paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {/* a dim neutral would sink into its ground: a 1 px edge inside the shape, in the ink (Figma: stroke, inside, 1) */}
      {edge && (
        <g fill="none" stroke={ink} strokeOpacity={EDGE} strokeWidth={2} clipPath={`url(#c${uid})`}>
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      )}
      {usual && showFrame && <Usual d={roundedPath(radarPoints(USUAL, cx, cy, R), sp.corner)} clip={`url(#c${uid})`} dark={dark} hero={size === "hero"} />}
      {showNames &&
        ATTRIBUTES.map((a, i) => {
          const at = nameAt(i, cx, cy, R)
          return (
            <text key={a.id} className={i === strongest ? `${s.name} ${s.lead}` : s.name} x={at.x} y={at.y} textAnchor={at.anchor}>
              {a.name}
            </text>
          )
        })}
    </svg>
  )
}

/** Where a measure's name sits: above the top spoke, beside the upper two, under the lower two (a baseline, 10 px off the rim) */
export function nameAt(i: number, cx: number, cy: number, R: number): { x: number; y: number; anchor: "start" | "middle" | "end" } {
  const px = cx + R * Math.cos(spokeAngle(i))
  const py = cy + R * Math.sin(spokeAngle(i))
  if (i === 0) return { x: px, y: py - 10, anchor: "middle" }
  if (i === 1) return { x: px + 10, y: py + 4, anchor: "start" }
  if (i === 4) return { x: px - 10, y: py + 4, anchor: "end" }
  return { x: px, y: py + 20, anchor: "middle" }
}

/** The usual coffee's outline: ink outside the shape, white across it, so the line reads on both */
function Usual({ d, clip, dark, hero }: { d: string; clip: string; dark?: boolean; hero: boolean }) {
  return (
    <g fill="none" strokeWidth={hero ? 1.25 : 1} strokeLinejoin="round">
      <path d={d} stroke={dark ? "#fff" : "#111113"} strokeOpacity={dark ? 0.36 : 0.26} />
      <path d={d} stroke={dark ? "#000" : "#fff"} strokeOpacity={dark ? 0.45 : 0.7} clipPath={clip} />
    </g>
  )
}
