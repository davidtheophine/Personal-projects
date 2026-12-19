import { useEffect, useState } from "react"
import { useReducedMotion } from "motion/react"
import { MotionSpec } from "../../board/Board"
import { THREE } from "../data"
import { fieldOf } from "./field"
import { FieldSvg, Notes, radiusFor } from "./Mark"
import s from "./aura.module.css"

/**
 * Found: the scan finds the coffee and its aura blooms out of its centre. Only the gradient's stops move (each one's
 * position runs from a twelfth of its place out to its place), so the rings spread from the core and the outermost
 * family is the card's fill the whole time; the notes fade in as it settles. It holds, then fades for the next. In
 * Figma: two variants of the card, the stops' positions × 0.08 and × 1, Smart Animate between them.
 */
const IN = 1100, HOLD = 1900, OUT = 260, NOTES_IN = 280
/** the first coffee holds longer, so the loop starts settled */
const LEAD = 2200
/** ease-out quart, cubic-bezier(0.25, 1, 0.5, 1); ease-in cubic, cubic-bezier(0.32, 0, 0.67, 0) */
const easeOut = (t: number) => 1 - (1 - t) ** 4
const easeIn = (t: number) => t * t * t
const START = 0.08

/** Which coffee and where in its in · hold · out, at t ms from the start */
function at(t: number) {
  const first = IN + HOLD + LEAD + OUT
  if (t < first) return { i: 0, ph: IN + Math.max(0, t - IN - LEAD), hold: HOLD, settled: t < IN + LEAD }
  const period = IN + HOLD + OUT
  const tt = t - first
  return { i: (1 + Math.floor(tt / period)) % THREE.length, ph: tt % period, hold: HOLD, settled: false }
}

function Found() {
  const reduce = useReducedMotion()
  const [t, setT] = useState(0)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      setT(now - t0)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])
  const W = 354, H = 260
  const { i, ph, hold, settled } = reduce ? { i: 0, ph: IN, hold: HOLD, settled: true } : at(t)
  const c = THREE[i]
  const f = fieldOf(c, W, H)
  const p = settled ? 1 : ph < IN ? easeOut(ph / IN) : 1
  const gone = ph < IN + hold ? 0 : easeIn(Math.min(1, (ph - IN - hold) / OUT))
  const words = settled ? 1 : Math.min(1, Math.max(0, (ph - (IN - NOTES_IN)) / NOTES_IN))
  return (
    <div className={s.found} style={{ opacity: 1 - gone }}>
      <div className={s.mark} style={{ width: W, height: H }}>
        <FieldSvg f={f} rx={radiusFor(W, H)} scale={START + (1 - START) * p} />
        <Notes c={c} f={f} opacity={words} />
      </div>
    </div>
  )
}

export const motionFrame = {
  id: "motion",
  name: "Motion",
  group: "System" as const,
  w: 520,
  h: 440,
  fill: "#fff",
  render: () => (
    <MotionSpec
      title="Found: its aura blooms out of its centre"
      timing={`in ${IN} ms · hold ${HOLD / 1000} s · out ${OUT} ms`}
      easing="in: ease-out (0.25, 1, 0.5, 1) · out: ease-in (0.32, 0, 0.67, 0)"
      figma="Smart Animate: the gradient's stop positions from × 0.08 to × 1, the notes' opacity 0 to 1"
    >
      <Found />
    </MotionSpec>
  ),
}
