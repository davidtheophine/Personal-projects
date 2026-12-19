import { motion } from "motion/react"
import type { ReactNode } from "react"
import { springOr } from "../kit"
import s from "./brewing.module.css"

/**
 * The stages on the wheel, the same drum his editors use: the one the machine is on faces you at 40, white, with its
 * own time; the stages done have rolled up over it, smaller and dimmer; the next ones wait under it. When a stage
 * ends the drum turns one row (the kit's spring; at once when still). Under the focus row, a line fills with the
 * coffee's colour as that stage runs. It isn't a control: nothing in it can be turned by hand.
 *
 * Figma: a vertical auto-layout of the rows; the focus row Inter Medium 40/48; the others the same text at 50 %
 * scale, white 38 % (next to the focus) and 16 % (further); Smart animate between stage frames, Spring 400/40.
 */
export type DrumRow = { key: string; left: ReactNode; right?: ReactNode }

/** px from the focus row's top, by rows from it: above it the rows are half size */
const yOf = (o: number, line: boolean) => (o === 0 ? 0 : o < 0 ? -34 + (o + 1) * 26 : 48 + (line ? 22 : 10) + (o - 1) * 28)
const fade = (o: number) => [1, 0.38, 0.16, 0][Math.min(3, Math.abs(o))]

export function StageDrum({ rows, focus, still, fill, above = 1, below = 2 }: {
  rows: DrumRow[]
  focus: number
  still: boolean
  /** the line under the focus row: its fill (0–1) and colours, or none */
  fill?: { f: number; from: string; to: string }
  above?: number
  below?: number
}) {
  const top = above * 34
  const h = top + 48 + (fill ? 22 : 10) + below * 28
  return (
    <div className={s.drum} style={{ height: h }}>
      {rows.map((r, i) => {
        const o = i - focus
        const shown = o >= -above && o <= below
        return (
          <motion.div
            key={r.key}
            className={s.drumRow}
            initial={false}
            animate={{ y: top + yOf(Math.max(-above - 1, Math.min(below + 1, o)), !!fill), scale: o === 0 ? 1 : 0.5, opacity: shown ? fade(o) : 0 }}
            transition={springOr(still)}
            aria-hidden={o !== 0}
          >
            <span className={s.drumLeft}>{r.left}</span>
            {o === 0 && r.right && <span className={s.drumRight}>{r.right}</span>}
          </motion.div>
        )
      })}
      {fill && (
        <div className={s.drumLine} style={{ top: top + 56 }}>
          <i style={{ width: `${fill.f * 100}%`, background: `linear-gradient(90deg, ${fill.from}, ${fill.to})` }} />
        </div>
      )}
    </div>
  )
}
