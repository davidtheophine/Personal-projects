import type { CSSProperties } from "react"
import { COFFEES } from "../data"
import type { Coffee, FamilyId, MarkSize } from "../types"
import { GROUND, INK, TERRITORIES, cellPath, edgedOnDark, fromPx, grow, inkFor, litShare, place, placeBlock, placeInCell, pointCss, roastTone, territoryAt, territoryTint, textWidth, toPx, type Box, type Frame } from "./geo"
import s from "./map.module.css"

/**
 * The map, drawn: seven family territories (flat tints, cut apart by the ground's colour), the other coffees as faint
 * dots, this coffee as its point, and at hero size the four axis words and its notes. Everything is a vector, a flat
 * fill, the coffee's own linear gradient, a stroke or a drop shadow, so it's built the same way in Figma.
 *
 * Three looks, for the vote:
 *  - lit (the Mark): the territories its families live in lit by weight, the rest neutral; its point wears the
 *    coffee's gradient (the shared `coffeeStops`), its roast as the ring.
 *  - point: the whole reference map, faint, every family at its step; the same point.
 *  - territories: lit as the Mark, but the point is only its roast (a tone on the roast ramp) inside an ink ring.
 */
export type Look = "point" | "territories" | "lit"

/** What reads at each size */
export type Detail = { pad: [number, number]; radius: number; gap: number; cell: number; words: boolean; notes: boolean; others: number; r: number; ring: number; shadow: boolean }
export const DETAIL: Record<MarkSize, Detail> = {
  hero: { pad: [40, 28], radius: 18, gap: 3, cell: 8, words: true, notes: true, others: 2.75, r: 12, ring: 3.5, shadow: true },
  card: { pad: [18, 14], radius: 12, gap: 2, cell: 5, words: false, notes: false, others: 1.75, r: 7.5, ring: 2.25, shadow: true },
  row: { pad: [8, 8], radius: 10, gap: 1.5, cell: 3, words: false, notes: false, others: 0, r: 5.5, ring: 1.75, shadow: false },
}

export const frameOf = (w: number, h: number, pad: [number, number]): Frame => ({ w, h, l: pad[0], r: pad[0], t: pad[1], b: pad[1] })

/** How lit each territory is for this coffee: the reference step for all (point), or its own by weight, the rest neutral */
export function litBy(c: Coffee | undefined, look: Look): (f: FamilyId) => number | undefined {
  if (look === "point" || !c) return () => undefined
  const top = c.families[0]?.weight ?? 1
  return (f) => {
    const w = c.families.find((x) => x.family === f)?.weight ?? 0
    return w ? litShare(w, top) : 0
  }
}

/** The territories, cut apart by the ground's colour, in an SVG that fills the tile */
export function Territories({ frame, dark, lit, gap, cell }: { frame: Frame; dark?: boolean; lit: (f: FamilyId) => number | undefined; gap: number; cell: number }) {
  return (
    <svg className={s.svg} width={frame.w} height={frame.h} viewBox={`0 0 ${frame.w} ${frame.h}`} aria-hidden>
      {TERRITORIES.map((t) => (
        <path key={t.family} d={cellPath(frame, t.pts, gap / 2, cell)} fill={territoryTint(t.family, dark, lit(t.family))} />
      ))}
    </svg>
  )
}

/**
 * The coffee's point: its gradient (lightest at the top, each family in its share) inside a ring of its roast's tone.
 * On light it sits on a contact shadow; on black the two deepest roasts take an ink hairline instead.
 */
export function Point({ c, x, y, r, ring, dark, shadow, style }: { c: Coffee; x: number; y: number; r: number; ring: number; dark?: boolean; shadow?: boolean; style?: CSSProperties }) {
  const R = r + ring
  return (
    <span
      className={s.point}
      data-shadow={(shadow && !dark) || undefined}
      data-edge={(dark && edgedOnDark(c.roast)) || undefined}
      style={{ left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderWidth: ring, borderColor: roastTone(c, dark), backgroundImage: pointCss(c, dark), ...style }}
    />
  )
}

/** The territories look's point: the roast's tone, ringed in ink so a light roast still shows on a light map */
export function RoastDot({ c, x, y, r, dark, shadow }: { c: Coffee; x: number; y: number; r: number; dark?: boolean; shadow?: boolean }) {
  const ring = Math.max(1.25, r * 0.28)
  return <span className={s.roastDot} data-shadow={(shadow && !dark) || undefined} style={{ left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderWidth: ring, background: roastTone(c, dark), borderColor: dark ? INK.dark : INK.light }} />
}

/** The fill under a spot of the map: its territory's tint, or the ground */
export function fillUnder(frame: Frame, x: number, y: number, dark: boolean | undefined, lit: (f: FamilyId) => number | undefined) {
  const fam = territoryAt(fromPx(frame, [x, y]))
  return fam ? territoryTint(fam, dark, lit(fam)) : dark ? GROUND.dark : GROUND.light
}

/** The four axis words, at the map's edges (hero only), each in the ink that reads on the cell under it */
export const WORD = { size: 12, line: 16, inset: 11 }
export function axisWords(frame: Frame) {
  const [cx, cy] = toPx(frame, [0.5, 0.5])
  const box = (t: string, x: number, y: number, align: "left" | "right" | "center") => {
    const w = textWidth(t, WORD.size) + 2
    const left = align === "left" ? x : align === "right" ? x - w : x - w / 2
    return { t, box: { x: left, y, w, h: WORD.line } as Box }
  }
  return [
    box("Wild", cx, WORD.inset - 4, "center"),
    box("Clean", cx, frame.h - WORD.inset + 4 - WORD.line, "center"),
    box("Bright", WORD.inset, cy - WORD.line / 2, "left"),
    box("Rich", frame.w - WORD.inset, cy - WORD.line / 2, "right"),
  ]
}
export function AxisWords({ frame, dark, lit }: { frame: Frame; dark?: boolean; lit: (f: FamilyId) => number | undefined }) {
  return (
    <>
      {axisWords(frame).map(({ t, box }) => (
        <span key={t} className={s.word} data-ink={inkFor(fillUnder(frame, box.x + box.w / 2, box.y + box.h / 2, dark, lit))} style={{ left: box.x, top: box.y, width: box.w }}>
          {t}
        </span>
      ))}
    </>
  )
}

/** The notes as words beside the point, strongest first (the first in Semibold) */
export const NOTE = { size: 12, line: 15, gap: 7, margin: 4, far: 18, clear: 5 }
export function notesBlock(c: Coffee) {
  const lines = c.notes.map((n) => n.word)
  const w = Math.ceil(Math.max(...lines.map((l, i) => textWidth(l, NOTE.size, i === 0 ? 600 : 400)))) + 2
  return { lines, w, h: lines.length * NOTE.line }
}

export type MapViewProps = { coffee: Coffee; w: number; h: number; size: MarkSize; dark?: boolean; look: Look; detail?: Partial<Detail> }

/** One coffee on the map, among the other eight */
export function MapView({ coffee, w, h, size, dark, look, detail }: MapViewProps) {
  const d = { ...DETAIL[size], ...detail }
  const frame = frameOf(w, h, d.pad)
  const [x, y] = toPx(frame, place(coffee))
  const others = COFFEES.filter((c) => c.id !== coffee.id).map((c) => toPx(frame, place(c)))
  const words = d.words ? axisWords(frame) : []
  const R = look === "territories" ? d.r * 0.62 + 1 : d.r + d.ring
  // the notes stay inside one cell beside the point; where no cell has room, the cells are cut back around them, so
  // they sit on the ground (a clearing with the cells' own corner)
  const lit = litBy(coffee, look)
  let notes: { box: Box; side: string; lines: string[]; ink: "ink" | "white"; clearing?: Box } | null = null
  if (d.notes) {
    const nb = notesBlock(coffee)
    const avoid: Box[] = [...words.map((wd) => grow(wd.box, 2)), ...others.map(([ox, oy]) => ({ x: ox - d.others - 3, y: oy - d.others - 3, w: 2 * d.others + 6, h: 2 * d.others + 6 }))]
    const prefer = place(coffee)[0] > 0.6 ? "left" : "right"
    const inCell = placeInCell(frame, { radius: d.radius, gap: d.gap }, { x, y, r: R }, nb.w, nb.h, avoid, { gap: NOTE.gap, margin: NOTE.margin, prefer, far: NOTE.far })
    if (inCell) notes = { ...inCell, lines: nb.lines, ink: inkFor(territoryTint(inCell.family, dark, lit(inCell.family))) }
    else {
      const k = NOTE.clear
      const placed = placeBlock({ x, y, r: R }, nb.w, nb.h, { x: 6 + k, y: 6 + k, w: w - 12 - 2 * k, h: h - 12 - 2 * k }, avoid.map((b) => grow(b, k)), prefer, NOTE.gap + k)
      notes = { ...placed, lines: nb.lines, ink: dark ? "white" : "ink", clearing: grow(placed.box, k) }
    }
  }
  return (
    <div className={s.tile} data-dark={dark || undefined} style={{ width: w, height: h, borderRadius: d.radius, background: dark ? GROUND.dark : GROUND.light }}>
      <Territories frame={frame} dark={dark} lit={lit} gap={d.gap} cell={d.cell} />
      {notes?.clearing && (
        <svg className={s.svg} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
          <rect x={notes.clearing.x} y={notes.clearing.y} width={notes.clearing.w} height={notes.clearing.h} rx={d.cell} fill={dark ? GROUND.dark : GROUND.light} />
        </svg>
      )}
      {d.others > 0 && (
        <svg className={s.svg} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
          {others.map(([ox, oy], i) => (
            <circle key={i} cx={ox} cy={oy} r={d.others} className={s.other} />
          ))}
        </svg>
      )}
      {d.words && <AxisWords frame={frame} dark={dark} lit={lit} />}
      {look === "territories" ? (
        <RoastDot c={coffee} x={x} y={y} r={R} dark={dark} shadow={d.shadow} />
      ) : (
        <Point c={coffee} x={x} y={y} r={d.r} ring={d.ring} dark={dark} shadow={d.shadow} />
      )}
      {notes && (
        <span className={s.notes} data-side={notes.side} data-ink={notes.ink} style={{ left: notes.box.x, top: notes.box.y, width: notes.box.w }}>
          {notes.lines.map((l, i) => (i === 0 ? <b key={l}>{l}</b> : <span key={l}>{l}</span>))}
        </span>
      )}
    </div>
  )
}
