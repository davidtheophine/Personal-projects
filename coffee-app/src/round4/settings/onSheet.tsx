import { motion } from "motion/react"
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Avatar, Circle, Circles, GAP, Machine, R4, TopSheet, springOr } from "../kit"
import type { R4Ctx } from "../types"
import {
  CARE_WORDS,
  CareBar,
  CloseBar,
  DescaleBar,
  DescaleScreen,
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
  SettingsRows,
  StageLine,
  Statement,
  Switches,
  W,
  isDue,
  isLow,
  leftAt,
  stageAt,
  useFill,
  useRun,
  type Supply,
} from "./shared"
import s from "./settings.module.css"

/**
 * The machine on the sheet: every settings and care view keeps his frame. The pale sheet holds the machine (placed,
 * never redrawn) and what it reads; the words sit under it on the black, GAP above the bar, and the sheet ends GAP
 * above them, so it springs between views as the words grow and shrink. Settings' three circles turn into the
 * machine's own levels (water, beans, descale), each its value and unit, as his circles always are.
 */

type Hero = { node: ReactNode; h: number }

/** the machine's box between `top` and `bottom` on the sheet: its body and floor shadow fill the room, centred */
const machineIn = (top: number, bottom: number) => {
  const room = bottom - top
  const h = Math.min(470, Math.round(room / 0.78))
  const w = Math.round(h / 1.0055)
  return { w, h, x: Math.round((R4.W - w) / 2), y: Math.round(top + (room - 0.78 * h) / 2 - 0.12 * h) }
}

function SheetPage({ ctx, hero, screen, gear, block, bar }: { ctx: R4Ctx; hero?: Hero; screen?: (w: number) => ReactNode; gear?: boolean; block: ReactNode; bar: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [blockH, setBlockH] = useState(220)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const send = () => setBlockH(el.offsetHeight)
    send()
    const ro = new ResizeObserver(send)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const sheetH = Math.max(380, Math.min(720, R4.barTop - GAP - blockH - GAP))
  const heroTop = hero ? sheetH - hero.h : sheetH - 24
  const box = machineIn(gear ? 64 : 40, heroTop - 6)
  return (
    <div className={s.page} data-part="settings-page" data-look="on-sheet">
      <TopSheet height={sheetH} still={ctx.still}>
        {gear && <Avatar onPress={() => ctx.go("settings")} />}
        <Machine tall={false} still={ctx.still} box={box} screen={screen?.(box.w * 0.2676)} />
        {hero && (
          <motion.div className={s.hero} initial={false} animate={{ top: heroTop }} transition={springOr(ctx.still)} style={{ height: hero.h }}>
            {hero.node}
          </motion.div>
        )}
      </TopSheet>
      <div ref={ref} className={s.block} style={{ bottom: R4.H - R4.barTop + GAP }}>
        {block}
      </div>
      {bar}
    </div>
  )
}

/* ---------- settings: the machine's three levels as its circles ---------- */

function Level({ value, unit, name }: { value: string; unit?: string; name: string }) {
  return (
    <>
      <span className={s.cValue}>
        {value}
        {unit && <span className={s.cUnit}>{unit}</span>}
      </span>
      <span className={s.cName}>{name}</span>
    </>
  )
}
function CareCircles({ ctx }: { ctx: R4Ctx }) {
  const m = ctx.machine
  const w = isLow(ctx, "water")
  const b = isLow(ctx, "beans")
  const d = isDue(m)
  return (
    <Circles top={0} still={ctx.still}>
      <Circle label={`Water for ${m.water} cups${w ? ", fill it" : ""}`} className={`${s.circle} ${w ? s.open : ""}`} onPress={() => ctx.go("care-water")}>
        <Level value={String(m.water)} unit={m.water === 1 ? "cup" : "cups"} name={w ? "Fill water" : "Water"} />
      </Circle>
      <Circle label={`Beans for ${m.beans} cups${b ? ", fill it" : ""}`} className={`${s.circle} ${b ? s.open : ""}`} onPress={() => ctx.go("care-beans")}>
        <Level value={String(m.beans)} unit={m.beans === 1 ? "cup" : "cups"} name={b ? "Add beans" : "Beans"} />
      </Circle>
      <Circle label={d ? "Descale now" : `Descale in ${m.descaleIn} brews`} className={`${s.circle} ${d ? s.open : ""}`} onPress={() => ctx.go("descale")}>
        {d ? <Level value="Due" name="Descale" /> : <Level value={String(m.descaleIn)} unit="brews" name="Descale" />}
      </Circle>
    </Circles>
  )
}

/* ---------- care: the level, read on a shallow arc low on the sheet ---------- */

const R = 620
const ARC = 300
/** the level on a wide shallow arc: a line per half cup (water) or cup (beans), black and long up to the level, faint
 * and short past it; the level a still black pin that moves along; its numbers set on the arc */
export function ArcGauge({ level, full, name }: { level: number; full: number; name: string }) {
  const step = full <= 8 ? 0.5 : 1
  const every = full <= 8 ? 1 : 5
  const cx = R4.W / 2
  const cy = 52 + R
  const span = ARC / R
  const ang = (v: number) => (v / full - 0.5) * span
  const at = (v: number, r: number) => [cx + r * Math.sin(ang(v)), cy - r * Math.cos(ang(v))] as const
  const ticks: number[] = []
  for (let v = 0; v <= full + 1e-6; v += step) ticks.push(Math.round(v * 2) / 2)
  return (
    <div className={s.gauge}>
      <div className={s.readout} aria-live="polite">
        <span className={s.readName}>{name}</span>
        <span className={s.readValue}>
          {level}
          <span className={s.readUnit}>{level === 1 ? "cup" : "cups"}</span>
        </span>
      </div>
      <svg width={R4.W} height={92} viewBox={`0 0 ${R4.W} 92`} className={s.arc} aria-hidden>
        {ticks.map((v) => {
          const major = v % every === 0
          const on = v <= level
          const len = on ? (major ? 22 : 13) : major ? 11 : 7
          const [x1, y1] = at(v, R)
          const [x2, y2] = at(v, R + len)
          return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? "#000" : "rgba(0,0,0,0.2)"} strokeWidth={major ? 1.5 : 1.25} strokeLinecap="round" />
        })}
        {(() => {
          const [x1, y1] = at(level, R - 6)
          const [x2, y2] = at(level, R + 34)
          return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#000" strokeWidth={2.5} strokeLinecap="round" />
        })()}
        {ticks
          .filter((v) => v % every === 0)
          .map((v) => {
            const [x, y] = at(v, R - 20)
            return (
              <text key={v} x={x} y={y} transform={`rotate(${(ang(v) * 180) / Math.PI} ${x} ${y})`} textAnchor="middle" dominantBaseline="middle" className={s.arcNum} fill={v <= level ? "#000" : "rgba(0,0,0,0.38)"}>
                {v}
              </text>
            )
          })}
      </svg>
    </div>
  )
}

function Care({ ctx, k }: { ctx: R4Ctx; k: Supply }) {
  const { level, isFull } = useFill(ctx, k)
  const t = CARE_WORDS[k]
  return (
    <SheetPage
      ctx={ctx}
      gear
      hero={{ h: 210, node: <ArcGauge level={level} full={FULL[k]} name={t.name} /> }}
      block={
        <>
          <Statement>{isFull ? t.done : t.todo}</Statement>
          <Detail className={s.gapS}>{t.how}</Detail>
        </>
      }
      bar={<CareBar ctx={ctx} k={k} />}
    />
  )
}

function Run({ ctx }: { ctx: R4Ctx }) {
  const p = useRun(ctx)
  const { stage } = stageAt(p)
  return (
    <SheetPage
      ctx={ctx}
      gear
      screen={(w) => <DescaleScreen p={p} w={w} />}
      block={
        <>
          <Statement>
            <W>{stage.verb}</W>
            <br />
            <span className={`${s.on} ${s.num}`}>{leftAt(p)}</span> left
          </Statement>
          <StageLine p={p} />
        </>
      }
      bar={<RunBar ctx={ctx} />}
    />
  )
}

export function OnSheet(ctx: R4Ctx) {
  switch (ctx.view) {
    case "machine":
      return (
        <SheetPage
          ctx={ctx}
          block={
            <>
              <NameSentence ctx={ctx} />
              <RoomPicker ctx={ctx} />
              <MachineFacts />
              <Forget ctx={ctx} />
            </>
          }
          bar={<CloseBar ctx={ctx} />}
        />
      )
    case "notifications":
      return (
        <SheetPage
          ctx={ctx}
          block={
            <>
              <Statement>
                <W>Tell me when</W>
              </Statement>
              <Switches />
            </>
          }
          bar={<CloseBar ctx={ctx} />}
        />
      )
    case "care-water":
      return <Care ctx={ctx} k="water" key="water" />
    case "care-beans":
      return <Care ctx={ctx} k="beans" key="beans" />
    case "descale":
      return <SheetPage ctx={ctx} gear block={<DescaleWords ctx={ctx} />} bar={<DescaleBar ctx={ctx} />} />
    case "descale-run":
      return <Run ctx={ctx} />
    case "descale-done":
      return <SheetPage ctx={ctx} gear screen={(w) => <DescaleScreen p={1} done w={w} />} block={<DoneWords ctx={ctx} />} bar={<DoneBar ctx={ctx} />} />
    default:
      return <SheetPage ctx={ctx} hero={{ h: 115, node: <CareCircles ctx={ctx} /> }} block={<SettingsRows ctx={ctx} />} bar={<CloseBar ctx={ctx} />} />
  }
}
