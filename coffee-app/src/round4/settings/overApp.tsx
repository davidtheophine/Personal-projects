import { motion } from "motion/react"
import type { ReactNode } from "react"
import { Word } from "../kit"
import { springOr } from "../kit"
import type { R4Ctx } from "../types"
import {
  CARE_WORDS,
  CareBar,
  CloseBar,
  DescaleBar,
  DescaleWords,
  Detail,
  DoneBar,
  DoneWords,
  Forget,
  FULL,
  MachineFacts,
  NameSentence,
  RoomPicker,
  RunBar,
  STAGES,
  SettingsRows,
  Statement,
  Switches,
  W,
  leftAt,
  stageAt,
  useFill,
  useRun,
  type Supply,
} from "./shared"
import s from "./settings.module.css"

/**
 * A sheet over the app: settings and care rise as one dark sheet over whatever you were on, its top 52 px still
 * showing behind a flat scrim (tap it to close), with a grabber at its head. Everything is listed down the sheet in
 * words, care included; the level rises as a water line up a tall scale, and the descale's stages are a list.
 */

function Over({ ctx, children, bar }: { ctx: R4Ctx; children: ReactNode; bar: ReactNode }) {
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

function Care({ ctx, k }: { ctx: R4Ctx; k: Supply }) {
  const { level, isFull } = useFill(ctx, k)
  const t = CARE_WORDS[k]
  return (
    <Over ctx={ctx} bar={<CareBar ctx={ctx} k={k} />}>
      <Statement>{isFull ? t.done : t.todo}</Statement>
      <Detail className={s.gapS}>{t.how}</Detail>
      <RisingLine level={level} full={FULL[k]} />
    </Over>
  )
}

/* ---------- descaling: the stages as a list, the one on now white with its own time ---------- */

function Run({ ctx }: { ctx: R4Ctx }) {
  const p = useRun(ctx)
  const { i, within } = stageAt(p)
  return (
    <Over ctx={ctx} bar={<RunBar ctx={ctx} />}>
      <Statement>
        <W>{STAGES[i].verb}</W>
      </Statement>
      <Detail className={s.gapS}>
        <span className={`${s.on} ${s.num}`}>{leftAt(p)}</span> left of about 20 minutes
      </Detail>
      <div className={s.stageList}>
        {STAGES.map((st, k) => {
          const left = Math.round((1 - within) * st.min * 60)
          return (
            <div key={st.id} className={s.stageRow} data-now={k === i || undefined} data-done={k < i || undefined}>
              <span>{st.name}</span>
              <span className={s.num}>{k < i ? "Done" : k === i ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `${st.min} min`}</span>
              {k === i && (
                <span className={s.stageFill}>
                  <i style={{ width: `${Math.round(within * 1000) / 10}%` }} />
                </span>
              )}
            </div>
          )
        })}
      </div>
    </Over>
  )
}

export function OverApp(ctx: R4Ctx) {
  const m = ctx.machine
  switch (ctx.view) {
    case "machine":
      return (
        <Over ctx={ctx} bar={<CloseBar ctx={ctx} />}>
          <NameSentence ctx={ctx} />
          <RoomPicker ctx={ctx} />
          <MachineFacts />
          <Forget ctx={ctx} />
        </Over>
      )
    case "notifications":
      return (
        <Over ctx={ctx} bar={<CloseBar ctx={ctx} />}>
          <Statement>
                <W>Tell me when</W>
              </Statement>
          <Switches />
        </Over>
      )
    case "care-water":
      return <Care ctx={ctx} k="water" key="water" />
    case "care-beans":
      return <Care ctx={ctx} k="beans" key="beans" />
    case "descale":
      return (
        <Over ctx={ctx} bar={<DescaleBar ctx={ctx} />}>
          <DescaleWords ctx={ctx} />
        </Over>
      )
    case "descale-run":
      return <Run ctx={ctx} />
    case "descale-done":
      return (
        <Over ctx={ctx} bar={<DoneBar ctx={ctx} />}>
          <DoneWords ctx={ctx} />
        </Over>
      )
    default:
      return (
        <Over ctx={ctx} bar={<CloseBar ctx={ctx} />}>
          <Statement>
            <Word onPress={() => ctx.go("machine")}>{m.name}</Word> in the <Word onPress={() => ctx.go("machine")}>{m.room}</Word>
          </Statement>
          <SettingsRows ctx={ctx} machine={false} care />
        </Over>
      )
  }
}
