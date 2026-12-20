import { motion } from "motion/react"
import { useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { BackButton, Bar, Circle, Circles, GAP, Machine, R5, TopSheet, Warning, springOr } from "../kit"
import type { R5Ctx } from "../types"
import {
  CARE_WORDS,
  CareBar,
  DescaleBar,
  DescaleScreen,
  DescaleWords,
  Detail,
  DoneBar,
  DoneWords,
  FULL,
  RunBar,
  StageLine,
  Statement,
  W,
  isDue,
  isLow,
  leftAt,
  needsOf,
  stageAt,
  useFill,
  useRun,
  type Supply,
} from "./shared"
import s from "./settings.module.css"

/**
 * Care, on the sheet (his round-4 picks: Needs care, Add beans, Descale, Descaling, Descaled). Every care view keeps
 * his frame: the pale sheet holds the machine (placed, never redrawn) and what it reads, with a back key at its top
 * left (no settings button: Settings is in the menu's foot); the words sit under it on the black. On the care page
 * the sheet's three circles are the machine's own levels (water, beans, descale), the one wanting you inverted; under
 * it, what it needs now, yellow where it stops a brew.
 */

type Hero = { node: ReactNode; h: number }

/** the machine's box between `top` and `bottom` on the sheet: its body and floor shadow fill the room, centred */
const machineIn = (top: number, bottom: number) => {
  const room = bottom - top
  const h = Math.min(470, Math.round(room / 0.78))
  const w = Math.round(h / 1.0055)
  return { w, h, x: Math.round((R5.W - w) / 2), y: Math.round(top + (room - 0.78 * h) / 2 - 0.12 * h) }
}
/** the machine's room starts under the top row (the back key, at R5.top, 40 tall) */
const ROOM_TOP = R5.top + 40 + 4

/**
 * A care page: the sheet, the words on the black, the bar. The words hang GAP above the bar and the sheet ends GAP
 * above them (so it springs as they grow and shrink), unless `sheetH` fixes the sheet, when they hang GAP under it
 */
function SheetPage({ ctx, hero, screen, back = true, block, bar, sheetH: fixed }: { ctx: R5Ctx; hero?: Hero; screen?: (w: number) => ReactNode; back?: boolean; block: ReactNode; bar: ReactNode; sheetH?: number }) {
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
  const sheetH = fixed ?? Math.max(380, Math.min(680, R5.barTop - GAP - blockH - GAP))
  const heroTop = hero ? sheetH - hero.h : sheetH - 24
  const box = machineIn(ROOM_TOP, heroTop - 6)
  return (
    <div className={s.page} data-part="settings-page" data-look="on-sheet">
      <TopSheet height={sheetH} still={ctx.still}>
        {back && <BackButton ground="sheet" onPress={ctx.back} />}
        <Machine tall={false} still={ctx.still} box={box} screen={screen?.(box.w * 0.2676)} />
        {hero && (
          <motion.div className={s.hero} initial={false} animate={{ top: heroTop }} transition={springOr(ctx.still)} style={{ height: hero.h }}>
            {hero.node}
          </motion.div>
        )}
      </TopSheet>
      <div ref={ref} className={s.block} style={fixed ? { top: fixed + GAP } : { bottom: R5.H - R5.barTop + GAP }}>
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
export function CareCircles({ ctx }: { ctx: R5Ctx }) {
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
  const cx = R5.W / 2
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
      <svg width={R5.W} height={92} viewBox={`0 0 ${R5.W} 92`} className={s.arc} aria-hidden>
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

function Care({ ctx, k }: { ctx: R5Ctx; k: Supply }) {
  const { level, isFull } = useFill(ctx, k)
  const t = CARE_WORDS[k]
  return (
    <SheetPage
      ctx={ctx}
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

function Run({ ctx }: { ctx: R5Ctx }) {
  const p = useRun(ctx)
  const { stage } = stageAt(p)
  return (
    <SheetPage
      ctx={ctx}
      back={false}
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

/* ---------- the care page: the machine and its three circles; under it, what it needs now ---------- */

/**
 * The care page says it the way the other care pages do (his "the headers need to be bigger to match the aesthetic
 * …of the rest of the pages"; "very little text… too much space"): one statement at the sentence's size, what it means
 * in a line under it, then anything else it needs, as the descale page lists what you'll need. The sheet sizes from the
 * words (SheetPage), so there's no dead black between them. What stops a brew is said in yellow over the statement,
 * as Home says it.
 */
function CareWords({ ctx }: { ctx: R5Ctx }) {
  const needs = needsOf(ctx)
  const m = ctx.machine
  const name = m.name
  if (!needs.length)
    return (
      <>
        <Statement>
          {name} has <W>all it needs</W>
        </Statement>
        <Detail className={s.gapS}>
          Water for <W>{m.water} cups</W>, beans for <W>{m.beans}</W>. The next descale is in <W>{m.descaleIn} brews</W>.
        </Detail>
      </>
    )
  const [first, ...rest] = needs
  const supplies = needs.filter((n) => n.k !== "descale")
  const both = supplies.length === 2
  const soon = !first.block && first.k !== "descale"
  const head =
    first.k === "descale" ? (
      <>
        Time to <W>descale</W>
      </>
    ) : both ? (
      <>
        {name} needs <W>water</W> and <W>beans</W>
      </>
    ) : (
      <>
        {name} needs <W>{first.k === "water" ? "water" : "beans"}</W>
        {soon ? " soon" : ""}
      </>
    )
  const others = both ? rest.filter((n) => n.k === "descale") : rest
  return (
    <>
      {first.block && <Warning className={s.careWarn}>{first.line.replace(/^Add (water|beans) to brew/, "Not enough $1 for")}</Warning>}
      <Statement>{head}</Statement>
      <Detail className={s.gapS}>{both ? `${supplies[0].detail} ${supplies[1].detail}` : first.detail}</Detail>
      {others.map((n) => (
        <Detail key={n.k} className={s.gapM}>
          <W>{n.line}</W>
          <br />
          {n.detail}
        </Detail>
      ))}
    </>
  )
}

function CarePage({ ctx }: { ctx: R5Ctx }) {
  const first = needsOf(ctx)[0]
  return (
    <SheetPage
      ctx={ctx}
      hero={{ h: 115, node: <CareCircles ctx={ctx} /> }}
      block={<CareWords ctx={ctx} />}
      bar={first ? <Bar label={first.action} alarm={false} onPress={() => ctx.go(first.fix)} /> : <Bar label="Done" alarm={false} onPress={ctx.back} />}
    />
  )
}

/** Care's views. Settings, the machine and notifications are the sheet over the app (overApp.tsx) */
export function OnSheet(ctx: R5Ctx) {
  switch (ctx.view) {
    case "care-water":
      return <Care ctx={ctx} k="water" key="water" />
    case "care-beans":
      return <Care ctx={ctx} k="beans" key="beans" />
    case "descale":
      return <SheetPage ctx={ctx} block={<DescaleWords ctx={ctx} />} bar={<DescaleBar ctx={ctx} />} />
    case "descale-run":
      return <Run ctx={ctx} />
    case "descale-done":
      return <SheetPage ctx={ctx} back={false} screen={(w) => <DescaleScreen p={1} done w={w} />} block={<DoneWords ctx={ctx} />} bar={<DoneBar ctx={ctx} />} />
    default:
      return <CarePage ctx={ctx} />
  }
}
