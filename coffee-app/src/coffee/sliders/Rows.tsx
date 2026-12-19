import { Fragment } from "react"
import type { MarkProps, MarkSize } from "../types"
import { bandsOf, runs, SCALES } from "./model"
import { Cap, endInk, inks, Notes, rodWidths } from "./parts"
import s from "./sliders.module.css"

/**
 * Rows: the five measures as horizontal scales, a cupping card's. Two ways to draw a scale:
 * - Scales: the coffee's families as rods side by side (stacked, each as thick as its share), from the low end to
 *   the cap at its value.
 * - Ticks: the scale is a tasting card's tick marks, one every 0.05; each tick up to its value is the same short
 *   stick of its families (stacked, each as long as its share), and the cap sits at the exact value.
 * Colour as on the faders: the families lightest first, each from the coffee's gradient at its place; the cap's tone is
 * the roast.
 */

type Kind = "rods" | "ticks"
type Geo = { words: boolean; total: number; gap: number; capW: number; capH: number; ring: number; disc: number; tickW: number; tickH: number; minor: number }
const GEO: Record<MarkSize, Geo> = {
  hero: { words: true, total: 14, gap: 2, capW: 16, capH: 30, ring: 1.5, disc: 18, tickW: 3, tickH: 16, minor: 6 },
  card: { words: false, total: 8, gap: 1.25, capW: 10, capH: 18, ring: 1.25, disc: 11, tickW: 2, tickH: 10, minor: 4 },
  row: { words: false, total: 5, gap: 0, capW: 0, capH: 0, ring: 0, disc: 0, tickW: 0, tickH: 0, minor: 0 },
}
/** Ticks every 0.05, as the data is */
const TICKS = 21

/** A position along a track: the cap's centre travels between its own half-widths, so it never passes the ends */
const along = (v: number, capW: number) => `calc(${capW / 2}px + ${v} * (100% - ${capW}px))`

export function Rows({ coffee, size, w, h, dark, kind }: MarkProps & { kind: Kind }) {
  const g = GEO[size]
  const k = inks(dark)
  const bands = bandsOf(coffee, dark)
  const hero = size === "hero"
  if (size === "row") return <RowBars coffee={coffee} w={w} h={h} dark={dark} />
  const rods = rodWidths(bands, g.total, g.gap)
  const trackH = Math.max(g.capH, g.total) + 2 * g.ring
  // the track's width, near enough (the word columns are about 124 px at hero), for leaving out the ticks under the cap
  const travel = (hero ? w - 124 : w) - g.disc
  return (
    <div className={s.mark} style={{ width: w, height: h }} data-size={size}>
      <div className={s.rows} data-hero={hero || undefined} style={{ padding: hero ? 0 : "6px 0" }}>
        {hero && <Notes coffee={coffee} dark={dark} align="left" style={{ gridColumn: "1 / -1", marginBottom: 6 }} />}
        {SCALES.map((a) => {
          const v = coffee.taste[a.id]
          const at = along(v, g.capW)
          return (
            <Fragment key={a.id}>
              {hero && (
                <span className={s.end} data-end="low" style={{ color: endInk(v, "low", dark) }}>
                  {a.low}
                </span>
              )}
              <div className={s.track} style={{ height: trackH }}>
                <i className={s.rail} style={{ left: 0, right: 0, top: "50%", height: 1, marginTop: -0.5, background: kind === "ticks" ? "transparent" : k.line }} />
                {kind === "rods" &&
                  rods.map((r) => (
                    <i key={r.band.family} className={s.rod} style={{ left: 0, width: at, top: "50%", marginTop: r.off, height: r.w, borderRadius: r.w / 2, background: r.band.colour }} />
                  ))}
                {kind === "ticks" &&
                  Array.from({ length: TICKS }, (_, i) => {
                    const p = i / (TICKS - 1)
                    // the cap covers the ticks nearest it: leave them out rather than show a bitten one
                    if (Math.abs(p - v) * travel < g.disc / 2 + g.tickW + 1) return null
                    const lit = p <= v
                    const tw = lit ? g.tickW : 1
                    const th = lit ? g.tickH : g.minor
                    return (
                      <i
                        key={i}
                        className={s.tick}
                        style={{ left: along(p, g.disc), top: "50%", width: tw, height: th, marginLeft: -tw / 2, marginTop: -th / 2, borderRadius: tw / 2, background: lit ? runs(bands, "to bottom") : k.tick }}
                      />
                    )
                  })}
                {kind === "ticks" ? (
                  <Cap roast={coffee.roast} dark={dark} x={along(v, g.disc)} y="50%" w={g.disc} h={g.disc} ring={g.ring} />
                ) : (
                  <Cap roast={coffee.roast} dark={dark} x={at} y="50%" w={g.capW} h={g.capH} ring={g.ring} />
                )}
              </div>
              {hero && (
                <span className={s.end} data-end="high" style={{ color: endInk(v, "high", dark) }}>
                  {a.high}
                </span>
              )}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

/** Row size: five tiny bars, one per measure, each the families as flat stripes, in a faint well */
function RowBars({ coffee, w, h, dark }: { coffee: MarkProps["coffee"]; w: number; h: number; dark?: boolean }) {
  const bands = bandsOf(coffee, dark)
  const k = inks(dark)
  const pad = 4
  const t = 5
  const pitch = (h - 2 * pad - t) / (SCALES.length - 1)
  const len = w - 2 * pad
  return (
    <div className={s.mark} style={{ width: w, height: h }} data-size="row">
      {SCALES.map((a, i) => {
        const v = coffee.taste[a.id]
        const y = pad + i * pitch
        return (
          <Fragment key={a.id}>
            <i className={s.well} style={{ left: pad, top: y, width: len, height: t, borderRadius: t / 2, background: k.well }} />
            <i className={s.rod} style={{ left: pad, top: y, width: t + v * (len - t), height: t, borderRadius: t / 2, background: runs(bands, "to bottom") }} />
          </Fragment>
        )
      })}
    </div>
  )
}

export const Scales = (p: MarkProps) => <Rows {...p} kind="rods" />
export const Ticks = (p: MarkProps) => <Rows {...p} kind="ticks" />
