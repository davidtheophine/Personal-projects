import { motion } from "motion/react"
import { R5, springOr } from "../kit"
import type { Control } from "../types"
import { Scale } from "./scale"
import { Readout, drinkLevel, levelWord, setLevel, sliderKeys, useDrag, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./ruler.module.css"

/**
 * The sheet's look, Ruler (his pick, and his "the circles, open"): at rest each circle is its number and unit, its
 * name under it. Pressed, the three circles go and a wide shallow ruler arc rises low on the sheet, near its foot, the
 * machine kept at the sentence's size: drag it sideways and the scale slides under a still black pin; its lines
 * lengthen and darken toward the pin, the numbers set on the arc, the amount set big just above it. (Round 4's second
 * look, Machine speaks, is now Home's blocked state for every look: speaks.tsx.)
 */

/** the arc: radius 540 (wide and shallow) */
const R = 540
/** px between lines along the arc, per control (coffee's 25 lines spread wider) */
const GAP: Record<Control["id"], number> = { water: 13, coffee: 17, milk: 14 }
const EVERY: Record<Control["id"], number> = { water: 50, coffee: 3, milk: 50 }

function Rest({ c, v }: RestProps) {
  return (
    <>
      <span className={s.value}>
        {levelWord(v)}
        {v !== 0 && <span className={s.unit}>{c.unit}</span>}
      </span>
      <span className={s.name}>{c.name}</span>
    </>
  )
}

/** the ruler, its crest's foot at y `base` on the sheet (the svg box reaches 70 above it and 80 below) */
function Ruler({ base, ...ctx }: OpenProps & { base: number }) {
  const { c, v, still } = ctx
  const gap = GAP[c.id]
  const drag = useDrag(
    () => v,
    (dx, _dy, v0) => setLevel(ctx, c.id, v0 - (dx / gap) * c.step),
  )
  const angle = (x: number) => (((x - v) / c.step) * gap) / R
  const box = { top: base - 70, h: 150 }
  return (
    <motion.div
      className={s.ruler}
      style={{ top: box.top, height: box.h }}
      initial={still ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springOr(still)}
      {...drag.handlers}
      {...sliderKeys(ctx, c, v)}
      data-part="level-ruler"
    >
      <Scale
        c={c}
        v={v}
        cx={R5.W / 2}
        cy={70 + R}
        r={R}
        angle={angle}
        pin={0}
        reach={R5.W / 2 + 8}
        falloff={150}
        every={EVERY[c.id]}
        len={[9, 30]}
        labels="in"
        usual={drinkLevel(ctx.order, c.id)}
        engaged={drag.engaged}
        w={R5.W}
        h={box.h}
      />
    </motion.div>
  )
}

/* ---------- Ruler: the amount just above the ruler ---------- */

/** the ruler's crest at 700 (its pin's head at 650), the amount's figure ending 30 above that */
const BASE = 700
function OpenRuler(ctx: OpenProps) {
  return (
    <>
      <motion.div className={s.amount} initial={ctx.still ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={springOr(ctx.still)}>
        <Readout c={ctx.c} v={ctx.v} top={BASE - 50 - 30 - 88} size={64} />
      </motion.div>
      <Ruler {...ctx} base={BASE} />
    </>
  )
}

export const ruler: SheetLook = {
  id: "ruler",
  label: "Ruler",
  note: "Home is the machine, its circles and the sentence; when it can't brew, the sheet closes in on the machine's display and it says what it needs. Open, the circles go: the amount set big just above a ruler low on the sheet",
  Rest,
  circleClass: s.circle,
  Open: OpenRuler,
}
