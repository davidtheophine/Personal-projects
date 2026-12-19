import { motion } from "motion/react"
import { R3, springOr } from "../kit"
import type { Control } from "../types"
import { Scale } from "./scale"
import { Readout, drinkLevel, levelWord, machineAt, setLevel, sliderKeys, useDrag, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./ruler.module.css"

/**
 * Ruler: at rest each circle is its number and unit, set big, its name under it. Pressed, a wide shallow ruler arc
 * opens low on the sheet, under the machine (smaller, centred): drag it sideways and the scale slides under a still
 * black pin; its lines lengthen and darken toward the pin, the numbers set on the arc.
 */

/** the arc: radius 540 (wide and shallow), its crest's foot at y BASE on the sheet */
const R = 540
const BASE = 560
/** px between lines along the arc, per control (coffee's 25 lines spread wider) */
const GAP: Record<Control["id"], number> = { water: 13, coffee: 17, milk: 14 }
const EVERY: Record<Control["id"], number> = { water: 50, coffee: 3, milk: 50 }
/** the svg's box on the sheet */
const BOX = { top: BASE - 70, h: 150 }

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

function Open(ctx: OpenProps) {
  const { c, v, still } = ctx
  const gap = GAP[c.id]
  const drag = useDrag(
    () => v,
    (dx, _dy, v0) => setLevel(ctx, c.id, v0 - (dx / gap) * c.step),
  )
  const angle = (x: number) => (((x - v) / c.step) * gap) / R
  return (
    <>
      <Readout c={c} v={v} top={BOX.top - 104} size={64} />
      <motion.div
        className={s.ruler}
        style={{ top: BOX.top, height: BOX.h }}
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
          cx={R3.W / 2}
          cy={70 + R}
          r={R}
          angle={angle}
          pin={0}
          reach={R3.W / 2 + 8}
          falloff={150}
          every={EVERY[c.id]}
          len={[9, 30]}
          labels="in"
          usual={drinkLevel(ctx.order, c.id)}
          engaged={drag.engaged}
          w={R3.W}
          h={BOX.h}
        />
      </motion.div>
    </>
  )
}

export const ruler: SheetLook = {
  id: "ruler",
  label: "Ruler",
  note: "Each circle its number and unit set big; pressed, a wide shallow ruler arc low on the sheet that you slide under a still black pin",
  Rest,
  circleClass: s.circle,
  openClass: s.open,
  machineOpen: machineAt(340, R3.W / 2, 84),
  Open,
}
