import { motion } from "motion/react"
import type { PointerEvent } from "react"
import { CONTROLS } from "../data"
import { R3, springOr } from "../kit"
import { Scale } from "./scale"
import { drinkLevel, levelWord, machineAt, setLevel, sliderKeys, useDrag, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./dial.module.css"

/**
 * Dial: each circle is a gauge, a thin arc round it filled to its level against its most (three-quarters of a turn,
 * its name in the gap at the foot). Pressed, the circle grows in place into the dial: turn it round (drag round its
 * centre) and the black pin moves over a still scale; the lines lengthen and darken toward the pin.
 */

const SWEEP = (270 * Math.PI) / 180
const START = -SWEEP / 2
/** the open dial: its centre on the sheet and the radius of its lines' foot */
const D = { cx: R3.W / 2, cy: 494, r: 112, box: 340 }
const MARK_EVERY = { water: 100, coffee: 6, milk: 100 } as const

/** a level's angle on a gauge: from 7:30 round the top to 4:30 */
const angleOf = (min: number, max: number, x: number) => START + SWEEP * ((x - min) / (max - min))
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const p = (a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`
  return `M${p(a0)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)}`
}

function Rest({ c, v, open }: RestProps) {
  const a = angleOf(c.min, c.max, v)
  return (
    <>
      <svg className={s.gauge} width={80} height={80} viewBox="0 0 80 80" aria-hidden>
        <path d={arc(40, 40, 35, START, START + SWEEP)} fill="none" stroke={open ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.1)"} strokeWidth={2} strokeLinecap="round" />
        {v > c.min && <path d={arc(40, 40, 35, START, a)} fill="none" stroke={open ? "#fff" : "#000"} strokeWidth={2} strokeLinecap="round" />}
      </svg>
      <span className={s.value}>
        {levelWord(v)}
        {v !== 0 && <span className={s.unit}>{c.unit}</span>}
      </span>
      <span className={s.name}>{c.name}</span>
    </>
  )
}

/** the open circle's centre in the row, so the dial grows out of it */
const circleX = (id: string) => R3.W / 2 + (CONTROLS.findIndex((k) => k.id === id) - 1) * 112

function Open(ctx: OpenProps) {
  const { c, v, still } = ctx
  const range = c.max - c.min
  const half = D.box / 2
  const drag = useDrag(
    (e: PointerEvent<HTMLElement>) => {
      const b = e.currentTarget.getBoundingClientRect()
      const k = b.width / D.box || 1
      const x = (e.clientX - b.left) / k - half
      const y = (e.clientY - b.top) / k - half
      return { x, y, a: Math.atan2(x, -y), turned: 0, v0: v }
    },
    (dx, dy, st) => {
      const a = Math.atan2(st.x + dx, -(st.y + dy))
      let d = a - st.a
      if (d > Math.PI) d -= 2 * Math.PI
      if (d < -Math.PI) d += 2 * Math.PI
      st.a = a
      st.turned += d
      setLevel(ctx, c.id, st.v0 + (st.turned / SWEEP) * range)
    },
  )
  return (
    <motion.div
      className={s.dial}
      style={{ left: D.cx - half, top: D.cy - half, width: D.box, height: D.box }}
      initial={still ? false : { x: circleX(c.id) - D.cx, y: R3.circlesTall + 40 - D.cy, scale: 80 / D.box, opacity: 0 }}
      animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
      transition={springOr(still)}
      {...drag.handlers}
      {...sliderKeys(ctx, c, v)}
      data-part="level-dial"
    >
      <Scale
        c={c}
        v={v}
        cx={half}
        cy={half}
        r={D.r}
        angle={(x) => angleOf(c.min, c.max, x)}
        pin={angleOf(c.min, c.max, v)}
        reach={SWEEP * D.r}
        falloff={92}
        every={MARK_EVERY[c.id]}
        len={[8, 26]}
        labels="in"
        usual={drinkLevel(ctx.order, c.id)}
        engaged={drag.engaged}
        w={D.box}
        h={D.box}
      />
      <div className={s.read} aria-live="polite">
        <span className={s.readName}>{c.name} per cup</span>
        <span className={s.readValue}>
          {levelWord(v)}
          {v !== 0 && <span className={s.readUnit}>{c.unit}</span>}
        </span>
      </div>
    </motion.div>
  )
}

export const dial: SheetLook = {
  id: "dial",
  label: "Dial",
  note: "Each circle a gauge, a thin arc filled to its level; pressed, it grows in place into a dial you turn, its pin moving over a still scale",
  Rest,
  circleClass: s.circle,
  openClass: s.open,
  machineOpen: machineAt(280, R3.W / 2, 88),
  Open,
}
