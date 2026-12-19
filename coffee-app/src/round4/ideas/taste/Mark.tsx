import { motion } from "motion/react"
import { useEffect, useMemo, useState } from "react"
import { ringPath, spokeAngle, SPOKES, stackOf } from "../../../coffee/contour/stack"
import { ATTRIBUTES } from "../../../coffee/data"
import type { AttributeId, Coffee } from "../../../coffee/types"
import { SPRING } from "../../kit"
import s from "./ideas.module.css"

/**
 * The coffee's Contour, as both ideas need it: the rings of one shape (`shape`), drawn about a fixed origin so a
 * measure that changes moves only its own side (the stack would recentre its box, and the whole mark would slide), the
 * rings springing from shape to shape (one path per ring, the same commands, so they morph). Optionally an outline of
 * another shape over it (`outline`: as roasted, or the cup you got), dashed, and one axis named (`axis`: the measure
 * being said, or the one a rating is about), a hairline out to a measure of 1 and its name past the end.
 *
 * `from` starts the rings in another shape and springs them to `shape` once (rated: the cup you got becoming the next
 * one). Frozen (`still`), it's `shape`, nothing moves.
 */
export function Mark({ c, shape, outline, from, dark, w, h, R, axis, still, delay = 0, fit = false, centreOn }: {
  /** the coffee as roasted (its colours) */
  c: Coffee
  /** the filled shape: the coffee as tuned, or next time's */
  shape: Coffee
  outline?: Coffee
  from?: Coffee
  dark: boolean
  w: number
  h: number
  R: number
  axis?: AttributeId | null
  still: boolean
  delay?: number
  /** as tall as what it draws (every shape it shows, the axis and its name), not `h`: for a mark that doesn't
   * change while it's on show, so what's under it sits close */
  fit?: boolean
  /** put the origin where this shape's box is centred in the mark's (the coffee as roasted: fixed while it's tuned) */
  centreOn?: Coffee
}) {
  const st = useMemo(() => stackOf(shape, "hero", w, h, dark, { R }), [shape, w, h, dark, R])
  const so = useMemo(() => (outline ? stackOf(outline, "hero", w, h, dark, { R }) : null), [outline, w, h, dark, R])
  const sf = useMemo(() => (from ? stackOf(from, "hero", w, h, dark, { R }) : null), [from, w, h, dark, R])
  const base = useMemo(() => stackOf(c, "hero", w, h, dark, { R }), [c, w, h, dark, R])
  const steps = base.steps
  const sc = useMemo(() => (centreOn ? (centreOn === c ? base : stackOf(centreOn, "hero", w, h, dark, { R })) : null), [centreOn, c, base, w, h, dark, R])
  const ink = dark ? "#fff" : "#000"
  // a spring with a delay on a path's d draws NaN until it starts (motion 11), so the delay is ours: the rings sit in
  // `from` until then, and spring to `shape` from there
  const transition = still ? { duration: 0 } : SPRING
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (!from || still) return
    const id = setTimeout(() => setStarted(true), delay * 1000)
    return () => clearTimeout(id)
  }, [from, still, delay])
  // the axis, about the origin
  const i = axis ? SPOKES.indexOf(axis) : -1
  const a = i >= 0 ? spokeAngle(i) : 0
  const cos = Math.cos(a), sin = Math.sin(a)
  const endR = { x: cos * st.R * st.k, y: sin * st.R }
  const name = axis ? ATTRIBUTES.find((x) => x.id === axis)!.name : ""
  // the name past the axis's end; where that would run off the box (a side spoke), above the end instead, kept in
  const tw = name.length * 7.1
  let labR = { x: cos * (st.R + 12) * st.k, y: sin * (st.R + 12) }
  let anchor: "start" | "middle" | "end" = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"
  let dy = sin < -0.6 ? -6 : sin > 0.6 ? 14 : 5
  const half = w / 2
  // the axes' origin, fixed while it's on show (as the taste part's TuneMark has it): a touch below the middle (the
  // outline is taller over the top, acidity, than under), or where `centreOn`'s box sits centred, or, fitted, wherever
  // leaves what it draws a few px from the top
  let H = h
  let oy = h / 2 + 0.06 * st.R
  let shiftX = 0
  if (sc) {
    const ys = sc.poly.map((q) => q.y)
    const xs = sc.poly.map((q) => q.x)
    oy = h / 2 - (Math.min(...ys) + Math.max(...ys)) / 2
    shiftX = -(Math.min(...xs) + Math.max(...xs)) / 2
  }
  if (fit && !sc) {
    // fitted, it's on show still: centre what it draws (every shape, and the axis's name) across the box; where the
    // name beside the end makes it wider than the box, the name goes above the end
    const shapes = [st, so, sf].flatMap((x) => (x ? x.poly.map((q) => q.x) : []))
    const span = (xs: number[]) => [Math.min(...xs), Math.max(...xs)]
    let [x0, x1] = span(shapes)
    if (axis) {
      const l = anchor === "end" ? labR.x - tw : anchor === "start" ? labR.x : labR.x - tw / 2
      const [a0, a1] = span([...shapes, endR.x, l, l + tw])
      if (a1 - a0 <= w - 32) [x0, x1] = [a0, a1]
      else {
        labR = { x: endR.x, y: endR.y }
        anchor = "middle"
        dy = -12
        ;[x0, x1] = span([...shapes, endR.x - tw / 2, endR.x + tw / 2])
      }
    }
    shiftX = -(x0 + x1) / 2
  }
  const ox = half + shiftX
  const runs = anchor === "end" ? ox + labR.x - tw < 4 : anchor === "start" ? ox + labR.x + tw > w - 4 : false
  if (runs) {
    // room beside the end: move the mark away from its name's side, if every shape keeps 16 from the box's sides (and
    // it isn't centred on a shape already); else the name goes above the end
    const xs = [st, so, sf].flatMap((x) => (x ? x.poly.map((q) => q.x) : []))
    const sx = anchor === "end" ? 4 + tw - (ox + labR.x) : w - 4 - (ox + labR.x + tw)
    if (!sc && xs.every((x) => ox + sx + x >= 16 && ox + sx + x <= w - 16)) shiftX += sx
    else {
      labR = { x: Math.max(4 + tw / 2 - ox, Math.min(w - 4 - tw / 2 - ox, endR.x)), y: endR.y }
      anchor = "middle"
      dy = -12
    }
  }
  if (fit) {
    const ys = [st, so, sf].flatMap((x) => (x ? x.poly.map((q) => q.y) : []))
    if (axis) ys.push(endR.y - 4, endR.y + 4, labR.y + dy - 12, labR.y + dy + 4)
    const y0 = Math.min(...ys), y1 = Math.max(...ys)
    H = Math.ceil(y1 - y0 + 8)
    oy = 4 - y0
  }
  const O = { x: half + shiftX, y: oy }
  const end = { x: O.x + endR.x, y: O.y + endR.y }
  const lab = { x: O.x + labR.x, y: O.y + labR.y }
  const from0 = sf && !still ? sf : null
  return (
    <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} className={s.mark} aria-hidden>
      {axis && (
        <g stroke={ink} strokeOpacity={dark ? 0.4 : 0.32} strokeWidth={1}>
          <line x1={O.x} y1={O.y} x2={end.x} y2={end.y} />
          <line x1={end.x - sin * 4} y1={end.y + cos * 4} x2={end.x + sin * 4} y2={end.y - cos * 4} />
        </g>
      )}
      <g transform={`translate(${O.x} ${O.y})`}>
        {st.scales.map((k, n) => {
          const d = ringPath(st.segs, st.pivot, k)
          const at = from0 && !started ? ringPath(from0.segs, from0.pivot, k) : d
          return <motion.path key={n} fill={steps[n].colour} initial={false} animate={{ d: at }} transition={transition} />
        })}
        {so && <path d={ringPath(so.segs, so.pivot, 1)} fill="none" stroke={ink} strokeOpacity={dark ? 0.85 : 0.6} strokeWidth={1.5} strokeDasharray="4 4" strokeLinecap="round" />}
      </g>
      {axis && (
        <text x={lab.x} y={lab.y + dy} textAnchor={anchor} className={s.axisName} fill={ink} fillOpacity={dark ? 0.7 : 0.6}>
          {name}
        </text>
      )}
    </svg>
  )
}
