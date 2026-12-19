import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import { Fit, GAP } from "../kit"
import { fade, place, useDrum, type Geom, type Surface } from "./drum"
import s from "./wheel.module.css"

/**
 * The app's one wheel. Every editor of the sentence is this drum (drum.ts): the cups (1–8, the noun beside the middle
 * row), the drink (and the same drum on the machine's display), and the time (two wheels, the day and the hour). It
 * turns under the sheet at the sentence's size, in a block his three lines tall (145), so the sheet stays at 580 and
 * the machine at its size whichever word you open; the middle row sits on his second line (the noun's).
 *
 *   <Stage>       the block, and the black it turns in: from the sheet's edge to the bar, edge to edge
 *   useWheel()    one named drum in this phone: the row in the middle, live, and the handlers a surface spreads
 *   <Rows>        the rows on the drum at a position, aligned left, centre or right in their column
 */

/** the block: his three-line sentence (3 × 48.4), so the sheet over it is his 580 */
export const BLOCK = 145
/** the stage reaches GAP past the block both ways: from the sheet's edge (580) to the bar (799) */
export const STAGE_H = BLOCK + 2 * GAP
/** the middle row's line in the stage: his noun's line (665–714), 109.5 below the sheet's edge */
export const CY = GAP + BLOCK / 2
/** the drum under the sheet: radius 104, rows 48 apart (his line), a long perspective, rows smaller as from 420 away */
export const WHEEL: Geom = { R: 104, pitch: 48, P: 2400, near: 420 }

export type Align = "left" | "center" | "right"

/** The block above the bar and the stage the drum turns in (a kit Fit, so the sheet ends GAP above it) */
export function Stage({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <Fit>
      <div className={s.block} style={{ height: BLOCK }}>
        <div className={`${s.stage} ${className ?? ""}`} style={{ top: -GAP, height: STAGE_H, ...style }}>
          {children}
        </div>
      </div>
    </Fit>
  )
}

/**
 * One named drum in this phone. `index` is the row the order says; a row landing in the middle calls `onPick` (live,
 * as it turns). `list` names the list under it: when it changes (the day under the time wheel), the drum sits on
 * `index` in the new list without turning. Frozen (`still`), it's just `index`
 */
export function useWheel({ name, count, index, onPick, still, list = "" }: { name: string; count: number; index: number; onPick?: (i: number) => void; still: boolean; list?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { drum, pos } = useDrum(ref, count, index, still, name)
  const listAt = useRef(list)
  useLayoutEffect(() => {
    if (!drum) return
    if (listAt.current !== list || drum.count !== count) {
      listAt.current = list
      drum.resize(count, index)
    }
  }, [drum, list, count, index])
  useLayoutEffect(() => {
    if (drum) drum.onPick = onPick
  })
  useLayoutEffect(() => {
    if (drum && !drum.busy && drum.picked !== index) drum.to(index)
  }, [drum, index])
  const near = Math.max(0, Math.min(count - 1, Math.round(pos)))
  return {
    ref,
    pos,
    near,
    /** the handlers a surface spreads (a drag, a flick, a tap on a row, a wheel, the arrow keys) */
    bind: (surface: Partial<Surface> = {}) => (drum ? drum.bind({ geom: WHEEL, cy: CY, taps: true, ...surface }) : {}),
    /** stop where it is, on the nearest row (Done while it's still turning takes the row it names) */
    settle: () => (drum ? drum.settle() : near),
  }
}
export type WheelState = ReturnType<typeof useWheel>

/**
 * The rows on the drum at a position (fractional mid-turn), in a column that is the drum's perspective. A row is
 * white in the middle, then his dim (38 %), then 16 %, then gone, blended between. `row` draws row i's words
 */
export function Rows({ pos, count, row, align = "center", cy = CY, geom = WHEEL, id }: {
  pos: number
  count: number
  row: (i: number) => ReactNode
  align?: Align
  cy?: number
  geom?: Geom
  /** an id prefix, so a listbox can name its middle row */
  id?: string
}) {
  const near = Math.round(pos)
  const lo = Math.max(0, Math.floor(pos) - 4)
  const hi = Math.min(count - 1, Math.ceil(pos) + 4)
  const out: ReactNode[] = []
  for (let i = lo; i <= hi; i++) {
    const o = i - pos
    const pl = place(o, geom)
    if (!pl.front) continue
    out.push(
      <div key={i} id={id ? `${id}-${i}` : undefined} role="option" aria-selected={i === near} className={s.row} data-align={align} style={{ top: cy - 24, transform: pl.transform, opacity: fade(o) }}>
        {row(i)}
      </div>,
    )
  }
  return <>{out}</>
}

/** a column's perspective, from its focus line, on the side its rows hold to */
export const origin = (align: Align, cy = CY) => `${align === "left" ? "0" : align === "right" ? "100%" : "50%"} ${cy}px`
