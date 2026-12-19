import { motion } from "motion/react"
import { R4, displayBox, springOr } from "../kit"
import type { Control } from "../types"
import { Scale } from "./scale"
import { OPEN_MACHINE, Readout, drinkLevel, levelWord, setLevel, sliderKeys, useDrag, type MachineSays, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./ruler.module.css"

/**
 * The sheet's looks, both Ruler (his pick): at rest each circle is its number and unit, its name under it. Pressed, the
 * three circles go and a wide shallow ruler arc rises low on the sheet, near its foot, the machine kept at the
 * sentence's size: drag it sideways and the scale slides under a still black pin; its lines lengthen and darken toward
 * the pin, the numbers set on the arc. The two differ in where the amount is said, and in how Home says it can't brew.
 *
 *   ruler           the amount set big just above the ruler. Home, blocked: Brew disabled, the reason as its word
 *   machine-speaks  the amount on the machine's own display, the ruler alone at the sheet's foot. Home, blocked: the
 *                   display says what it needs, and Brew becomes the fix ("Add water for 2 cups" opens Add water)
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
        cx={R4.W / 2}
        cy={70 + R}
        r={R}
        angle={angle}
        pin={0}
        reach={R4.W / 2 + 8}
        falloff={150}
        every={EVERY[c.id]}
        len={[9, 30]}
        labels="in"
        usual={drinkLevel(ctx.order, c.id)}
        engaged={drag.engaged}
        w={R4.W}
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
  note: "Open, the circles go: the amount set big just above a ruler low on the sheet. Home, when it can't brew: Brew disabled, saying why as its word",
  Rest,
  circleClass: s.circle,
  Open: OpenRuler,
  blocked: "disabled",
}

/* ---------- Machine speaks: the amount on the machine's display ---------- */

const BASE_LOW = 712
function OpenAlone(ctx: OpenProps) {
  return <Ruler {...ctx} base={BASE_LOW} />
}

/** the amount on the machine's own display: its name small, the figure big, the unit after it */
function AmountScreen({ c, v }: OpenProps) {
  const d = displayBox(OPEN_MACHINE)
  return (
    <div className={s.screen} style={{ width: d.w, height: d.h }} aria-live="polite">
      <span className={s.screenName}>{c.name} per cup</span>
      <span className={s.screenValue}>
        {levelWord(v)}
        {v !== 0 && <span className={s.screenUnit}>{c.unit}</span>}
      </span>
    </div>
  )
}

/** Home's display while the machine needs something: what, then for how much */
function NeedScreen({ says }: { says: MachineSays }) {
  const d = displayBox(R4.machineTall)
  const lines = says.block ? [says.word, says.block.reason] : [says.word, "Brews still run"]
  return (
    <div className={s.screen} style={{ width: d.w, height: d.h }}>
      <span className={s.needWord}>{lines[0]}</span>
      <span className={s.needReason}>{lines[1]}</span>
    </div>
  )
}

export const machineSpeaks: SheetLook = {
  id: "machine-speaks",
  label: "Machine speaks",
  note: "Open, the circles go: the amount shows on the machine's own display, the ruler alone at the sheet's foot. Home, when it can't brew: the display says what it needs, and Brew becomes the fix",
  Rest,
  circleClass: s.circle,
  Open: OpenAlone,
  // the circles' room is the machine's now: the same size, set down into the middle of the sheet above the ruler
  machineOpen: { ...OPEN_MACHINE, y: OPEN_MACHINE.y + 96 },
  Screen: AmountScreen,
  HomeScreen: NeedScreen,
  blocked: "fix",
}
