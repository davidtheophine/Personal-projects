import { useId, useMemo } from "react"
import { coffeeTone, toLab } from "../data"
import type { Coffee } from "../types"
import { Rings } from "./Contour"
import { contrast, INK } from "./labels"
import { ringPath, type Stack } from "./stack"
import { baselines, flatLayout, groundsUnder, reads, sized, type Flat, type FlatOpts } from "./flat"

/**
 * Printed: the notes set larger, straight onto the rings, and blended into them so every letter takes the colour of
 * the ring it lies on, a step lighter or deeper (his rule: words go on the picture, no band behind them). On a deep
 * ring the word is Plus lighter (a grey added to the ring), on a pale one Plus darker (a grey taken away). The
 * browser has no Plus darker, so it's drawn exactly with two Difference layers either side of a Plus lighter one:
 * 1 − ((1 − ring) + a) is the ring less a.
 */
export const PRINT: FlatOpts = { size: 18, weight: 500, lead: 1.12, pad: 1, gap: 5, tracking: -0.005 }
/** How far a word steps from the ring under it: the least that reads (at `aim`:1 against the ring), within these */
export const STEP = { aim: 3.2, min: 0.3, max: 0.72 }

const toRGB = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const hexOf = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("")
const shift = (hex: string, a: number) => hexOf(toRGB(hex).map((v) => v + a))
const grey = (a: number) => hexOf([a, a, a])

/** Lighter or deeper, and by how much: the least step that reads over every ring under the word. A word on lemon
 * can't go deeper in its own colour (lemon less any grey is olive), so it's set solid in the coffee's deepest tone */
export function printStep(c: Coffee, bg: string[], dark?: boolean): { up: boolean; a: number; solid?: string } {
  const lum = bg.map((b) => toRGB(b).reduce((x, v) => x + v, 0) / 3)
  const up = lum.reduce((a, b) => a + b, 0) / lum.length < 0.55
  const yellow = bg.filter((b) => {
    const [L, A, B] = toLab(b)
    const h = (Math.atan2(B, A) * 180) / Math.PI
    return L > 0.8 && Math.hypot(A, B) > 0.05 && h > 70 && h < 120
  }).length
  if (!up && yellow > bg.length * 0.3) {
    const ink = [coffeeTone(c, 1, !!dark), coffeeTone(c, 1, false)].sort((x, y) => reads(y, bg) - reads(x, bg))[0]
    return { up, a: 0, solid: reads(ink, bg) >= 3 ? ink : INK.dark }
  }
  // each way, the least step that reads; then the way that keeps the ring's own hue (raspberry deepened goes maroon,
  // lightened it stays pink)
  const least = (dir: boolean) => {
    for (let a = STEP.min; a <= STEP.max + 1e-9; a += 0.02) if (Math.min(...bg.map((b) => contrast(shift(b, dir ? a : -a), b))) >= STEP.aim) return a
    return null
  }
  const drift = (dir: boolean, a: number) =>
    bg.reduce((sum, b) => {
      const [, A0, B0] = toLab(b), [, A1, B1] = toLab(shift(b, dir ? a : -a))
      const d = Math.abs(((Math.atan2(B1, A1) - Math.atan2(B0, A0) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
      return sum + d
    }, 0) / bg.length
  const ways = [up, !up].map((dir) => ({ dir, a: least(dir) })).filter((x): x is { dir: boolean; a: number } => x.a !== null)
  if (!ways.length) return { up, a: STEP.max }
  ways.sort((x, y) => drift(x.dir, x.a) - drift(y.dir, y.a))
  return { up: ways[0].dir, a: ways[0].a }
}

export function PrintWords({ coffee, st, dark, flats: given }: { coffee: Coffee; st: Stack; dark?: boolean; flats?: Flat[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const flats = useMemo(() => given ?? flatLayout(coffee, st, sized(PRINT, st)), [given, coffee, st])
  const steps = flats.map((f) => printStep(coffee, groundsUnder(st, f), dark))
  const rim = ringPath(st.segs, st.pivot, 1)
  // the Difference layers stop short of the rim (2–4 px), so the rings' own soft edge is never inverted
  const inside = ringPath(st.segs, st.pivot, 1 - 4 / Math.max(40, st.R))
  const t = `translate(${st.dx} ${st.dy})`
  // each word clipped to the rim on its own: a clip on a group would isolate it, and its blends would see nothing
  const text = (f: Flat, fill: string, blend: string) => {
    const ys = baselines(f)
    return (
      <text fill={fill} textAnchor="middle" clipPath={`url(#${id}r)`} style={{ font: `${PRINT.weight} ${f.size}px/1 Inter, system-ui, sans-serif`, letterSpacing: `${PRINT.tracking}em`, mixBlendMode: blend as React.CSSProperties["mixBlendMode"] }}>
        {f.lines.map((l, j) => (
          <tspan key={j} x={f.x} y={ys[j]}>
            {l}
          </tspan>
        ))}
      </text>
    )
  }
  const all = flats.map((f, k) => ({ f, s: steps[k] }))
  const deeper = all.filter((x) => !x.s.up && !x.s.solid)
  const lighter = all.filter((x) => x.s.up)
  const solid = all.filter((x) => x.s.solid)
  return (
    <g style={{ isolation: "isolate" }} data-words="print">
      <defs>
        <clipPath id={`${id}r`}>
          <path transform={t} d={rim} />
        </clipPath>
      </defs>
      <Rings st={st} />
      {deeper.length > 0 && (
        <>
          <path transform={t} d={inside} fill="#fff" shapeRendering="crispEdges" style={{ mixBlendMode: "difference" }} />
          {deeper.map(({ f, s }, k) => (
            <g key={k}>{text(f, grey(s.a), "plus-lighter")}</g>
          ))}
          <path transform={t} d={inside} fill="#fff" shapeRendering="crispEdges" style={{ mixBlendMode: "difference" }} />
        </>
      )}
      {lighter.map(({ f, s }, k) => (
        <g key={k}>{text(f, grey(s.a), "plus-lighter")}</g>
      ))}
      {solid.map(({ f, s }, k) => (
        <g key={k}>{text(f, s.solid!, "normal")}</g>
      ))}
    </g>
  )
}
