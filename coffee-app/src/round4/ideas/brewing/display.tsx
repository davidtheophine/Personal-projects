import { useId, type ReactNode } from "react"
import { leftWord, readyWord, stageAt, stageFrac, whatWords } from "../../brewing/stages"
import { toneOf } from "../../brewing/Bottoms"
import { coffeeOf, drinkOf } from "../../data"
import { Avatar, Machine, R4, TopSheet } from "../../kit"
import type { IdeaImpl, R4Ctx } from "../../types"
import { Block, ReadyBar, StopBar } from "./shared"
import b from "../../brewing/brewing.module.css"
import s from "./ideas.module.css"

/**
 * On the display (his "I like the machine detail idea"). The sheet closes in on the machine photo's own display: the
 * photo scaled about it until the display fills most of the sheet (placed, never redrawn: the hopper's lid above it,
 * the body to its right, the spout under it), so the phone becomes a window onto what the machine shows. The display
 * shows the brew big, in the machine's own way of listing things (the photo's display lists its drinks): the time
 * left huge, then the stages as its list, a rail beside them coloured in the coffee's gradient up to a white pin.
 * The black under the sheet stays nearly empty: the stage in words, then Stop. Ready: the display says so.
 */

/** the display in the photo's own units (1024 px: x 222–496, y 153–487), as fractions of a square box */
const DISP = { l: 222 / 1024, t: 153 / 1024, w: 274 / 1024, h: 334 / 1024 }
/** the display at its largest: 354 wide (16 + 8 in from the phone's sides), 432 tall */
const MAX_H = 432

/**
 * The machine's box on a sheet of this height: its display centred across the phone, its middle a touch above the
 * sheet's, as tall as leaves the hopper's lid showing above it and the spout under it
 */
export function closeIn(sheetH: number) {
  const dh = Math.min(MAX_H, sheetH - 245)
  const w = Math.round(dh / DISP.h)
  const top = Math.round(sheetH * 0.465 - dh / 2)
  return { box: { w, h: w, x: Math.round(R4.W / 2 - (DISP.l + DISP.w / 2) * w), y: Math.round(top - DISP.t * w) }, dw: DISP.w * w, dh }
}

/* ---------- the display: drawn in its own px, 330 × 402 (it scales with the box) ---------- */

const VW = 330
const VH = 402
const X = 24
const RIGHT = VW - X
const LIST_TOP = 224
const LIST_BOTTOM = VH - 20
/** the rail beside the stages: 6 wide, a segment per stage */
const RAIL = 6

function DisplayScreen(ctx: R4Ctx) {
  const { order, progress, view } = ctx
  const done = view !== "brewing"
  const p = done ? 1 : progress
  const d = drinkOf(order.drink)
  const { all, at } = stageAt(order, p)
  const tone = toneOf(order)
  const pitch = Math.min(36, (LIST_BOTTOM - LIST_TOP) / all.length)
  // "2 cups", "2 lattes"; steamed milk counts cups (its own noun is its name)
  const cups = d.noCoffee ? `${order.cups} ${order.cups === 1 ? "cup" : "cups"}` : `${order.cups} ${order.cups === 1 ? d.one : d.many}`
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  return (
    <svg className={s.screen} viewBox={`0 0 ${VW} ${VH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label={done ? `Ready, ${whatWords(order)}` : `${all[Math.min(at, all.length - 1)].name}, ${leftWord(order, p)} left`}>
      {/* the top line, as the machine heads its screens: the drink, and how many */}
      <text x={X} y={42} className={s.sLabel}>
        {d.name}
      </text>
      {!d.noCoffee && (
        <text x={RIGHT} y={42} textAnchor="end" className={`${s.sLabel} ${s.sDim}`}>
          {coffeeOf(order.coffee).name}
        </text>
      )}
      {/* the figure: the time left (ready: the word) */}
      {done ? (
        <text x={X - 3} y={150} className={s.sWord}>
          Ready
        </text>
      ) : (
        <text x={X - 5} y={154} className={s.sTime}>
          {leftWord(order, p)}
        </text>
      )}
      <text x={X} y={188} className={`${s.sLabel} ${s.sDim}`}>
        {done ? `${cups}, to pour` : `${cups}, ready at ${readyWord(order)}`}
      </text>
      {/* the stages as the machine's list, a rail beside them coloured in up to now */}
      {all.map((st, i) => {
        const y = LIST_TOP + i * pitch + 3
        const state = done || i < at ? 1 : i > at ? 0 : stageFrac(st, p)
        const on = !done && i === at
        const h = pitch - 6
        const lit = h * state
        return (
          <g key={st.name}>
            {!d.noCoffee && (
              <linearGradient id={`${id}r${i}`} gradientUnits="userSpaceOnUse" x1="0" y1={y} x2="0" y2={y + h}>
                <stop offset="0" stopColor={tone(st.a)} />
                <stop offset="1" stopColor={tone(st.b)} />
              </linearGradient>
            )}
            <rect x={X} y={y} width={RAIL} height={h} rx={RAIL / 2} fill="rgba(255,255,255,0.16)" />
            {lit > 0 && <rect x={X} y={y} width={RAIL} height={Math.max(RAIL, lit)} rx={RAIL / 2} fill={d.noCoffee ? "rgba(255,255,255,0.8)" : `url(#${id}r${i})`} />}
            {on && <rect x={X - 3} y={y + Math.max(RAIL, lit) - 1.5} width={RAIL + 6} height={3} rx={1.5} fill="#fff" />}
            <text x={X + RAIL + 16} y={y + h / 2 + 7} className={`${s.sStage} ${on ? "" : state >= 1 ? s.sDone : s.sDim}`}>
              {st.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ---------- the sheet: closed in on the display ---------- */

function DisplaySheet(ctx: R4Ctx & { machineScreen?: ReactNode }) {
  const { box } = closeIn(ctx.sheetH)
  return (
    <TopSheet height={ctx.sheetH} still={ctx.still}>
      <Avatar onPress={() => ctx.go("settings")} />
      <Machine tall={false} still={ctx.still} box={box} screen={ctx.machineScreen ?? <DisplayScreen {...ctx} />} />
    </TopSheet>
  )
}

/* ---------- under the sheet: the stage in words, then Stop; ready, what to do with it ---------- */

function DisplayBottom(ctx: R4Ctx) {
  const { order, progress } = ctx
  if (ctx.view === "brewing") {
    const now = stageAt(order, progress).now
    return (
      <>
        <Block>
          <p className={`${b.detail} ${s.caption}`}>
            <span className={b.on}>{now.name}.</span> {now.doing(order)}
          </p>
        </Block>
        <StopBar ctx={ctx} />
      </>
    )
  }
  return (
    <>
      <Block>
        <p className={`${b.detail} ${s.caption}`}>
          <span className={b.on}>{whatWords(order)}.</span> Pour it while it’s hot, then tell Ondo how it tastes.
        </p>
      </Block>
      <ReadyBar ctx={ctx} />
    </>
  )
}

export const display: IdeaImpl = {
  label: "On the display",
  note: "The sheet closes in on the machine’s own display: the time left huge, the stages as its list with a rail coloured in up to now. The black below keeps only the stage in words and Stop. Ready: the display says so",
  Sheet: DisplaySheet,
  MachineScreen: DisplayScreen,
  Bottom: DisplayBottom,
}
