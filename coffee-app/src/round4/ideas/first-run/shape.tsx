import { animate } from "motion/react"
import { useEffect, useState } from "react"
import { ringPath, stackOf } from "../../../coffee/contour/stack"
import type { Coffee } from "../../../coffee/types"
import { coffeeOf } from "../../data"
import s from "./firstRun.module.css"

/**
 * The pairing shape: proof of the right machine without a code. The phone and the machine work out one shape from
 * the key they share, and both draw it. It's built the way a coffee's Contour is (src/coffee/contour/stack.ts): an
 * outline through five points, copied smaller and smaller about an off-centre pivot. But it isn't a coffee, so it
 * has no coffee's colours: white hairlines on black, a contour map drawn on the machine's own display and on the
 * phone, the rim a touch heavier, the summit a dot.
 *
 * The shapes are curated, not random ("random jitter makes no sense"): four that differ at a glance (where the dents
 * are, which way the rings bunch). "It doesn't" moves on to the next, as if it were the next Ondo nearby.
 */
type Taste = Coffee["taste"]
const SHAPES: { taste: Taste; axes: Coffee["axes"] }[] = [
  // a tall crest leaning up and left, a deep dent at the lower left
  { taste: { acidity: 0.98, aroma: 0.42, sweetness: 0.9, body: 0.18, bitterness: 0.62 }, axes: { bright: 0.9, wild: 0.22 } },
  // squat and wide, bunched low and to the right
  { taste: { acidity: 0.22, aroma: 0.95, sweetness: 0.5, body: 0.92, bitterness: 0.35 }, axes: { bright: 0.12, wild: 0.85 } },
  // a heart-like notch at the top, rings to the left
  { taste: { acidity: 0.15, aroma: 0.85, sweetness: 0.95, body: 0.55, bitterness: 0.9 }, axes: { bright: 0.5, wild: 0.05 } },
  // a leaning drop, rings bunched up and to the right
  { taste: { acidity: 0.8, aroma: 0.9, sweetness: 0.2, body: 0.7, bitterness: 0.25 }, axes: { bright: 0.85, wild: 0.9 } },
]
export const SHAPE_COUNT = SHAPES.length
/** the rings drawn: the rim, then six more to the summit */
const RINGS = 7

/** a coffee-shaped object for Contour's maths (its colours are never drawn) */
const asCoffee = (i: number): Coffee => ({ ...coffeeOf("geisha"), ...SHAPES[((i % SHAPES.length) + SHAPES.length) % SHAPES.length] })

/**
 * The shape in a box (SVG units), as a <g>: put it in any <svg>. `weight` scales the hairlines (the display's units
 * are smaller than the phone's px). Live, the rings open out of the summit, core first, 60 ms apart (Contour's own
 * motion); `still`, they're simply there
 */
export function ShapeRings({ session, box, weight = 1, still, dim }: { session: number; box: { x: number; y: number; w: number; h: number }; weight?: number; still: boolean; dim?: boolean }) {
  const st = stackOf(asCoffee(session), "card", box.w, box.h, true, { n: RINGS })
  const ox = box.x + st.dx
  const oy = box.y + st.dy
  return (
    <g transform={`translate(${ox} ${oy})`} className={dim ? s.shapeDim : undefined}>
      {st.scales.map((sc, i) => (
        <Ring key={`${session}-${i}`} d={(k) => ringPath(st.segs, st.pivot, Math.max(0.001, k))} to={sc} delay={(RINGS - 1 - i) * 0.06} still={still} w={(i === 0 ? 1.5 : 0.9) * weight} on={i === 0} />
      ))}
      <circle cx={st.pivot.x} cy={st.pivot.y} r={1.6 * weight} className={s.summit} />
    </g>
  )
}

function Ring({ d, to, delay, still, w, on }: { d: (k: number) => string; to: number; delay: number; still: boolean; w: number; on: boolean }) {
  const [k, setK] = useState(still ? to : 0)
  useEffect(() => {
    if (still) return setK(to)
    setK(0)
    const c = animate(0, to, { duration: 0.52, delay, ease: [0.2, 0.8, 0.2, 1], onUpdate: setK })
    return () => c.stop()
  }, [still, to, delay])
  return <path d={d(k)} className={on ? s.rim : s.ring} strokeWidth={w} />
}

/** The shape on the phone, its own <svg> */
export function PhoneShape({ session, size, still, className }: { session: number; size: number; still: boolean; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="The pairing shape">
      <ShapeRings session={session} box={{ x: 0, y: 0, w: size, h: size }} still={still} />
    </svg>
  )
}
