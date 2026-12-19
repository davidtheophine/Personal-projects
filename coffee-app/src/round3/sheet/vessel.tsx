import { useId } from "react"
import { R3 } from "../kit"
import type { Control } from "../types"
import { Readout, levelWord, machineLeft, setLevel, sliderKeys, snap, useDrag, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./vessel.module.css"

/**
 * Vessel: each circle is a glass, filled to its level against the most it takes (white rising in the grey well).
 * Pressed, it opens into a tall measuring jug beside the machine: you drag the fill up or down anywhere on it, as
 * Apple Home's brightness, and its graduations read through the fill (black on the well, white on the fill).
 */

/** the jug's place on the open sheet, right of the machine, down to 32 above the circles */
const JUG = { x: 234, w: 152, top: 88, bottom: R3.circlesTall - 32 }
const JUG_H = JUG.bottom - JUG.top
/** graduations: a long mark and a number every `major`, a short one every `minor` */
const MARKS: Record<Control["id"], { major: number; minor: number }> = {
  water: { major: 100, minor: 50 },
  coffee: { major: 6, minor: 2 },
  milk: { major: 100, minor: 50 },
}

function Rest({ c, v }: RestProps) {
  const f = (v - c.min) / (c.max - c.min)
  return (
    <>
      <span className={s.fill} style={{ height: `${f * 100}%` }} />
      <span className={s.value}>
        {levelWord(v)}
        {v !== 0 && <span className={s.unit}>{c.unit}</span>}
      </span>
      <span className={s.name}>{c.name}</span>
    </>
  )
}

function Jug(ctx: OpenProps) {
  const { c, v } = ctx
  const id = useId().replace(/:/g, "")
  const drag = useDrag(
    () => v,
    (_dx, dy, v0) => setLevel(ctx, c.id, v0 - (dy / JUG_H) * (c.max - c.min)),
  )
  const y = (x: number) => JUG_H - ((x - c.min) / (c.max - c.min)) * JUG_H
  const top = y(v)
  const m = MARKS[c.id]
  const marks: { at: number; major: boolean }[] = []
  for (let x = c.min + m.minor; x < c.max; x += m.minor) marks.push({ at: x, major: x % m.major === 0 })
  const graduations = (ink: string, numInk: string) => (
    <g>
      {marks.map((k) => (
        <g key={k.at}>
          <line x1={20} x2={k.major ? 44 : 32} y1={y(k.at)} y2={y(k.at)} stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
          {k.major && (
            <text x={54} y={y(k.at) + 4.5} fill={numInk} className={s.markNum}>
              {snap(c, k.at)}
            </text>
          )}
        </g>
      ))}
    </g>
  )
  return (
    <div
      className={s.jug}
      style={{ left: JUG.x, top: JUG.top, width: JUG.w, height: JUG_H }}
      data-engaged={drag.engaged || undefined}
      {...drag.handlers}
      {...sliderKeys(ctx, c, v)}
      data-part="level-jug"
    >
      <svg width={JUG.w} height={JUG_H} viewBox={`0 0 ${JUG.w} ${JUG_H}`} aria-hidden>
        <defs>
          <clipPath id={`${id}-shape`}>
            <rect width={JUG.w} height={JUG_H} rx={JUG.w / 2} />
          </clipPath>
          <clipPath id={`${id}-empty`}>
            <rect width={JUG.w} height={Math.max(0, top)} />
          </clipPath>
          <clipPath id={`${id}-full`}>
            <rect y={top} width={JUG.w} height={JUG_H - top} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-shape)`}>
          <rect width={JUG.w} height={JUG_H} fill="#dfdfdf" />
          <rect y={top} width={JUG.w} height={JUG_H - top} fill="#000" />
          <g clipPath={`url(#${id}-empty)`}>{graduations("rgba(0,0,0,0.28)", "rgba(0,0,0,0.5)")}</g>
          <g clipPath={`url(#${id}-full)`}>{graduations("rgba(255,255,255,0.4)", "rgba(255,255,255,0.7)")}</g>
        </g>
      </svg>
    </div>
  )
}

function Open(ctx: OpenProps) {
  return (
    <>
      <Readout c={ctx.c} v={ctx.v} top={JUG.bottom - 88} left={16} align="left" size={64} />
      <Jug {...ctx} />
    </>
  )
}

export const vessel: SheetLook = {
  id: "vessel",
  label: "Vessel",
  note: "Each circle a glass filled to its level; pressed, a tall measuring jug beside the machine that you drag up or down, as Apple Home's brightness",
  Rest,
  circleClass: s.circle,
  openClass: s.open,
  machineOpen: machineLeft(336, 16, JUG.top + 8),
  Open,
}
