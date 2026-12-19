import type { CSSProperties } from "react"
import type { MarkProps, MarkSize } from "../types"
import { bandsOf, runs, SCALES } from "./model"
import { Cap, endInk, inks, Notes, rodWidths, Word } from "./parts"
import s from "./sliders.module.css"

/**
 * Faders: the five measures as a bank of vertical faders, like a mixing desk's EQ. Each fader's rods are the coffee's
 * families side by side, lightest first as its gradient runs, each as wide as its share and coloured from the
 * coffee's gradient at its place; they rise to the cap at its value. The roast is how deep: the cap's tone, and how
 * deep the coffee's colours sit. The caps trace the coffee's profile. At row size it's five tiny bars, the families as
 * flat stripes in each.
 */

type Geo = { words: boolean; notes: boolean; total: number; gap: number; capW: number; capH: number; ring: number; well: boolean }
export const FADER_GEO: Record<MarkSize, Geo> = {
  hero: { words: true, notes: true, total: 20, gap: 2, capW: 38, capH: 16, ring: 1.5, well: false },
  card: { words: false, notes: false, total: 12, gap: 1.5, capW: 24, capH: 9, ring: 1.25, well: false },
  row: { words: false, notes: false, total: 7, gap: 0, capW: 0, capH: 0, ring: 0, well: true },
}

/** A row-size bar: a dot at 0, the whole well at 1 */
export const barH = (v: number, well: number, thick: number) => thick + v * (well - thick)

export function fadersLayout(size: MarkSize, w: number, h: number, opts: { notes?: boolean } = {}) {
  const g = FADER_GEO[size]
  const notes = opts.notes ?? g.notes
  const wordH = g.words ? 16 : 0
  const wordGap = g.words ? 9 : 0
  const notesH = notes ? 16 : 0
  const notesGap = notes ? 22 : 0
  const pad = size === "row" ? 4 : size === "card" ? 6 : 0
  const top = pad + notesH + notesGap + wordH + wordGap
  const base = h - pad - wordH - wordGap
  const pitch = w / SCALES.length
  const xs = SCALES.map((_, i) => pitch * (i + 0.5))
  /** the cap's centre at value v: it travels between its own half-heights, so it never passes the track's ends */
  const y = (v: number) => base - g.capH / 2 - v * (base - top - g.capH)
  return { g, notes, wordH, wordGap, notesH, notesGap, top, base, pitch, xs, y, pad }
}

/** Three rod slots, so a fader can glide from one coffee to the next (a missing family is a rod of width 0) */
function rodSlots(bands: ReturnType<typeof bandsOf>, total: number, gap: number) {
  const rods = rodWidths(bands, total, gap)
  return [0, 1, 2].map((j) => rods[j] ?? { band: rods[rods.length - 1].band, off: total / 2, w: 0 })
}

export function Faders({ coffee, size, w, h, dark, notes: showNotes, live }: MarkProps & { notes?: boolean; live?: boolean }) {
  const L = fadersLayout(size, w, h, { notes: showNotes })
  const { g } = L
  const k = inks(dark)
  const bands = bandsOf(coffee, dark)
  const rods = rodSlots(bands, g.total, g.gap)
  // live (the motion frame): every part glides to the next coffee, the faders one after another
  const glide = (i: number): CSSProperties | undefined => (live ? { transitionDelay: `${i * 55}ms` } : undefined)
  return (
    <div className={s.mark} style={{ width: w, height: h }} data-size={size} data-live={live || undefined} aria-label={`${coffee.name}: ${SCALES.map((a) => `${a.name.toLowerCase()} ${Math.round(coffee.taste[a.id] * 10)} of 10`).join(", ")}`}>
      {L.notes && <Notes key={live ? coffee.id : undefined} coffee={coffee} dark={dark} style={{ position: "absolute", left: 0, right: 0, top: 0, height: L.notesH }} />}
      {SCALES.map((a, i) => {
        const v = coffee.taste[a.id]
        const x = L.xs[i]
        const yv = L.y(v)
        return (
          <div key={a.id}>
            {g.well ? (
              <i className={s.well} style={{ left: x - g.total / 2, top: L.top, width: g.total, height: L.base - L.top, borderRadius: g.total / 2, background: k.well }} />
            ) : (
              <i className={s.rail} style={{ left: x - 0.5, top: L.top, width: 1, height: L.base - L.top, background: k.line }} />
            )}
            {g.well ? (
              // at row size a fader is one bar: the families as flat stripes side by side, rounded ends
              <i className={s.rod} style={{ left: x - g.total / 2, top: L.base - barH(v, L.base - L.top, g.total), width: g.total, height: barH(v, L.base - L.top, g.total), borderRadius: g.total / 2, background: runs(bands, "to right"), ...glide(i) }} />
            ) : (
              rods.map((r, j) => <i key={j} className={s.rod} style={{ left: x + r.off, top: yv, width: r.w, height: L.base - yv, borderRadius: r.w / 2, background: r.band.colour, ...glide(i) }} />)
            )}
            {!g.well && <Cap roast={coffee.roast} dark={dark} x={x} y={yv} w={g.capW} h={g.capH} ring={g.ring} style={glide(i)} />}
            {g.words && (
              <>
                <Word x={x} y={L.notesH + L.notesGap} w={L.pitch} color={endInk(v, "high", dark)} style={glide(i)}>
                  {a.high}
                </Word>
                <Word x={x} y={h - L.wordH} w={L.pitch} color={endInk(v, "low", dark)} style={glide(i)}>
                  {a.low}
                </Word>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
