import { useId, type CSSProperties } from "react"
import type { MotifKind } from "./tokens"

/**
 * The three motifs, from the bags' labels, drawn flat on a 100 × 100 box. Each is a list of mask ops, painted in order:
 * "on" prints, "off" cuts (the jasmine's eye, the gaps between berries), so one geometry gives the inline SVG, the
 * small marks and the CSS mask the print layer uses. In Figma: one vector each, a component set `Motif` with a
 * `kind` property, gaps as boolean subtracts.
 */
type Op = { paint: "on" | "off"; circle?: [number, number, number]; d?: string }

const rad = (deg: number) => (deg * Math.PI) / 180
const pt = (deg: number, r: number, c = 50) => [c + r * Math.cos(rad(deg)), c + r * Math.sin(rad(deg))] as const
const f = (n: number) => n.toFixed(2)

function jasmine(): Op[] {
  // five round petals around an open eye
  const petals: Op[] = [0, 1, 2, 3, 4].map((k) => {
    const [x, y] = pt(-90 + k * 72, 23.5)
    return { paint: "on", circle: [x, y, 19] }
  })
  return [...petals, { paint: "off", circle: [50, 50, 6.5] }]
}

function berries(): Op[] {
  // a cluster of overlapping circles; each later berry cuts a thin gap into the ones it overlaps
  // the biggest berry hangs lowest and in front, so where the cluster meets the type it does so with one clean arc
  const b: [number, number, number][] = [
    [34, 30, 15],
    [60, 22, 12],
    [80, 42, 12],
    [18, 52, 12],
    [50, 46, 14],
    [74, 60, 12],
    [44, 72, 20],
  ]
  const ops: Op[] = []
  for (const [x, y, r] of b) {
    ops.push({ paint: "off", circle: [x, y, r + 2.2] })
    ops.push({ paint: "on", circle: [x, y, r] })
  }
  return ops
}

function hibiscus(): Op[] {
  // a wide five-petal star: pointed tips, full sides, a small open eye
  const ri = 17
  const ro = 48
  let d = ""
  for (let k = 0; k < 5; k++) {
    const t = -90 + k * 72
    const [ax, ay] = pt(t - 36, ri)
    const [c1x, c1y] = pt(t - 30, ro * 0.98)
    const [tx, ty] = pt(t, ro)
    const [c2x, c2y] = pt(t + 30, ro * 0.98)
    const [bx, by] = pt(t + 36, ri)
    d += `${k === 0 ? "M" : "L"}${f(ax)} ${f(ay)} Q${f(c1x)} ${f(c1y)} ${f(tx)} ${f(ty)} Q${f(c2x)} ${f(c2y)} ${f(bx)} ${f(by)} `
  }
  return [{ paint: "on", d: d + "Z" }, { paint: "off", circle: [50, 50, 5] }]
}

const OPS: Record<MotifKind, Op[]> = { jasmine: jasmine(), berries: berries(), hibiscus: hibiscus() }
const ROTATE: Record<MotifKind, number> = { jasmine: 0, berries: 0, hibiscus: 14 }

/** Where each shape really starts and ends inside its 100 box, top to bottom (for placing it against the type) */
export const EXTENT: Record<MotifKind, { top: number; bottom: number }> = {
  jasmine: { top: 0.075, bottom: 0.885 },
  berries: { top: 0.1, bottom: 0.92 },
  hibiscus: { top: 0.03, bottom: 0.95 },
}

function opMarkup(op: Op) {
  const fill = op.paint === "on" ? "white" : "black"
  if (op.circle) return `<circle cx='${f(op.circle[0])}' cy='${f(op.circle[1])}' r='${f(op.circle[2])}' fill='${fill}'/>`
  return `<path d='${op.d}' fill='${fill}'/>`
}

/** A data URL of the motif as an alpha mask (white where it prints), for CSS `mask-image` */
export function motifMaskUrl(kind: MotifKind) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><mask id='m'><rect width='100' height='100' fill='black'/><g transform='rotate(${ROTATE[kind]} 50 50)'>${OPS[kind].map(opMarkup).join("")}</g></mask><rect width='100' height='100' fill='white' mask='url(%23m)'/></svg>`
  return `url("data:image/svg+xml;utf8,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}")`
}

/**
 * The motif as inline SVG in `currentColor`: solid ("print") or as the 14% screen (ink dots on a 45° lattice, a
 * pitch in screen px so every size prints the same screen). `pitch` is the lattice in px at the drawn size.
 */
export function Motif({ kind, size, look = "print", pitch = 6, dot = 0.9, line = 1.5, style, className }: { kind: MotifKind; size: number; look?: "print" | "screen" | "line"; pitch?: number; dot?: number; line?: number; style?: CSSProperties; className?: string }) {
  const id = useId().replace(/:/g, "")
  const unit = size / 100
  const p = pitch / unit
  const r = dot / unit
  return (
    <svg className={className} style={style} width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <defs>
        <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
          <rect x="-10" y="-10" width="120" height="120" fill="black" />
          <g transform={`rotate(${ROTATE[kind]} 50 50)`}>
            {look === "line"
              ? OPS[kind].map((op, i) => {
                  // drawn: each shape a ring over the ones before it; the cuts stay as rings, the gaps drop
                  if (op.paint === "off" && kind === "berries") return null
                  const w = line / unit
                  const p = { stroke: "white", strokeWidth: w, fill: op.paint === "on" ? "black" : "none" }
                  return op.circle ? <circle key={i} cx={op.circle[0]} cy={op.circle[1]} r={op.circle[2] - w / 2} {...p} /> : <path key={i} d={op.d} {...p} />
                })
              : OPS[kind].map((op, i) =>
                  op.circle ? <circle key={i} cx={op.circle[0]} cy={op.circle[1]} r={op.circle[2]} fill={op.paint === "on" ? "white" : "black"} /> : <path key={i} d={op.d} fill={op.paint === "on" ? "white" : "black"} />,
                )}
          </g>
        </mask>
        {look === "screen" && (
          <pattern id={`p${id}`} patternUnits="userSpaceOnUse" width={p} height={p}>
            <circle cx={0} cy={0} r={r} fill="currentColor" />
            <circle cx={p} cy={0} r={r} fill="currentColor" />
            <circle cx={0} cy={p} r={r} fill="currentColor" />
            <circle cx={p} cy={p} r={r} fill="currentColor" />
            <circle cx={p / 2} cy={p / 2} r={r} fill="currentColor" />
          </pattern>
        )}
      </defs>
      <rect x="-10" y="-10" width="120" height="120" fill={look === "screen" ? `url(#p${id})` : "currentColor"} mask={`url(#m${id})`} />
    </svg>
  )
}
