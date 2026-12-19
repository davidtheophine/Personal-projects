import { motion } from "motion/react"
import type { ReactNode } from "react"
import { springOr } from "../kit"
import type { R5Ctx } from "../types"
import { CloseBar, Forget, NameRow, Toggles } from "./shared"
import s from "./settings.module.css"

/**
 * Settings: a sheet over the app (his round-4 pick), with switches on it (his round 5: "have some toggle controls on
 * this sheet"). One dark sheet rises over whatever you were on, under the status bar, a flat scrim over the app (tap
 * it to close), a grabber at its head. On it: the machine's name, the switches (the old notifications page folded in),
 * and Forget this machine. No room, anywhere.
 */

export function Over({ ctx, children, bar }: { ctx: R5Ctx; children: ReactNode; bar: ReactNode }) {
  return (
    <div className={s.over} data-part="settings-page" data-look="over-app">
      <button className={s.scrim} aria-label="Close" onClick={ctx.back} />
      <motion.div className={s.overSheet} initial={ctx.still ? false : { y: 160, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={springOr(ctx.still)} data-part="over-sheet">
        <span className={s.grabber} aria-hidden />
        <div className={s.overBody}>{children}</div>
      </motion.div>
      {bar}
    </div>
  )
}

/* ---------- care: a water line rising up a tall scale ---------- */

const SCALE = { top: 0, h: 360 }
export function RisingLine({ level, full }: { level: number; full: number }) {
  const step = full <= 8 ? 0.5 : 1
  const every = full <= 8 ? 1 : 5
  const y = (v: number) => SCALE.h - (v / full) * SCALE.h
  const ticks: number[] = []
  for (let v = 0; v <= full + 1e-6; v += step) ticks.push(Math.round(v * 2) / 2)
  return (
    <div className={s.rising} style={{ height: SCALE.h + 12 }}>
      {ticks.map((v) => {
        const major = v % every === 0
        const on = v <= level
        return (
          <span key={v} className={s.rTick} data-on={on || undefined} data-major={major || undefined} style={{ top: y(v) }}>
            {major && <i>{v}</i>}
          </span>
        )
      })}
      <motion.div className={s.rLine} initial={false} animate={{ top: y(level) }} transition={{ type: "spring", stiffness: 260, damping: 32 }}>
        <span className={s.rFigure}>
          <span className={s.num}>{level}</span>
          <span className={s.rUnit}>{level === 1 ? "cup" : "cups"}</span>
        </span>
      </motion.div>
    </div>
  )
}

/** settings, the machine and notifications are all this one sheet now */
export function OverApp(ctx: R5Ctx) {
  return (
    <Over ctx={ctx} bar={<CloseBar ctx={ctx} />}>
      <h1 className={s.overTitle}>Settings</h1>
      <div className={s.group}>
        <NameRow ctx={ctx} />
        <Toggles />
      </div>
      <div className={s.group}>
        <Forget ctx={ctx} className={s.forgetRow} />
      </div>
    </Over>
  )
}
