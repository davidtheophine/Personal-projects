import { R5 } from "../kit"
import s from "./pairing.module.css"

/**
 * The level as the machine reads it, low on the sheet: the layout he approved for Add beans (round 4's care-beans, the
 * settings part's ArcGauge): the supply's name small, the figure big ("12 cups"), a wide shallow arc under them. A line
 * per half cup (water) or cup (beans), black and long up to the level, faint and short past it; the level a still black
 * pin; its numbers set on the arc, glyphs turned to it.
 *
 * A copy, not an import: the settings part is being reworked in parallel, and the first run must not move under it.
 * Keep the two in step by hand (same radius, span, ticks and type).
 */
const R = 620
const ARC = 300
export const GAUGE_H = 200

export function Gauge({ level, full, name }: { level: number; full: number; name: string }) {
  const step = full <= 8 ? 0.5 : 1
  const every = full <= 8 ? 1 : 5
  const cx = R5.W / 2
  const cy = 52 + R
  const span = ARC / R
  const ang = (v: number) => (v / full - 0.5) * span
  const at = (v: number, r: number) => [cx + r * Math.sin(ang(v)), cy - r * Math.cos(ang(v))] as const
  const ticks: number[] = []
  for (let v = 0; v <= full + 1e-6; v += step) ticks.push(Math.round(v * 2) / 2)
  const [p1x, p1y] = at(level, R - 6)
  const [p2x, p2y] = at(level, R + 34)
  return (
    <div className={s.gauge} style={{ height: GAUGE_H }}>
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
        <line x1={p1x} y1={p1y} x2={p2x} y2={p2y} stroke="#000" strokeWidth={2.5} strokeLinecap="round" />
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
