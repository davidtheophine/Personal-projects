import { Spec } from "../../board/Board"
import { MarkBox } from "../context/Screens"
import { COFFEES, FAMILIES, ROASTS, coffeeOf, coffeeStops, roastDepth } from "../data"
import type { Coffee, RoastId } from "../types"
import { Mark } from "./Mark"
import { DETAIL, Point, frameOf } from "./MapView"
import { LIT, TILE, gradientOrder, roastToneOf, territoryTint, toPx } from "./geo"
import s from "./spec.module.css"

/**
 * The system, as a designer's spec frame: the mark at 1× with how each part is set, the point taken apart, the roast
 * as the ring, and the nine coffees at their smallest as the proof.
 */

const WILD_STOPS: [string, number][] = [
  ["Washed", 0.15],
  ["Honey", 0.4],
  ["Wet-hulled", 0.6],
  ["Natural", 0.7],
  ["Anaerobic natural", 0.92],
]
const pct = (n: number) => `${Math.round(n * 100)} %`

/** The map at 1×, with the process stops that set how wild it sits, then the territories' key */
function TheMap() {
  const c = coffeeOf("geisha")
  const f = frameOf(354, 260, DETAIL.hero.pad)
  return (
    <figure className={`${s.fig} ${s.indent}`} style={{ width: 458 }}>
      <div className={s.mapStage}>
        <div className={s.ticks} aria-hidden>
          {WILD_STOPS.map(([name, v]) => (
            <span key={name} className={s.tick} style={{ top: toPx(f, [0, v])[1] - 8 }}>
              {name}
              <i />
            </span>
          ))}
        </div>
        <MarkBox Mark={Mark} coffee={c} size="hero" />
      </div>
      <div className={s.key}>
        {FAMILIES.map((fm) => (
          <span key={fm.id} className={s.keyItem}>
            <span className={s.swatch} style={{ background: territoryTint(fm.id, false, 1) }}>
              <i style={{ background: fm.colour }} />
            </span>
            {fm.name} <span className={s.dim}>{territoryTint(fm.id, false, 1)}</span>
          </span>
        ))}
        <span className={s.keyItem}>
          <span className={s.swatch} style={{ background: TILE.light }} />
          Not its families <span className={s.dim}>{TILE.light}</span>
        </span>
      </div>
      <Spec>
        <span className="bd-spec-title">The map</span>
        <span>354 × 260 · corner 18 · plot inset 40, 28</span>
        <span>Across: rich = 1 − bright</span>
        <span>bright = ½ + (acidity − ½ (body + bitterness)) ⁄ 2</span>
        <span>Up: wild = the process + ¼ (fruit + berry − floral − citrus)</span>
        <span>Territories: 7 vectors, corner 8, cut 3 apart</span>
        <span>its families: a tone on its own ramp, up from the pale</span>
        <span>by weight ⁄ top weight × {LIT.light}; the rest neutral</span>
        <span>Others: ellipse 5.5, ink 24 %</span>
        <span className="bd-spec-figma">Figma: frame, clip content · cells, then dots, point, words</span>
      </Spec>
    </figure>
  )
}

/** The point taken apart, at 4×: the coffee's gradient, each family at its place, inside the roast's ring */
function Anatomy() {
  const c = coffeeOf("geisha")
  const k = 4
  const r = DETAIL.hero.r * k
  const ring = DETAIL.hero.ring * k
  const R = r + ring
  const cx = 96
  const cy = 104
  const bands = gradientOrder(c).map((fm) => {
    const y = cy - r + fm.at * 2 * r
    const dx = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy)))
    return { fm, y, x: cx + dx }
  })
  const labelX = cx + R + 40
  const roast = ROASTS.find((x) => x.id === c.roast)!
  return (
    <figure className={s.fig} style={{ width: 380 }}>
      <div className={s.stage} style={{ height: 196 }}>
        <Point c={c} x={cx} y={cy} r={r} ring={ring} shadow />
        <svg className={s.leaders} width={380} height={196} aria-hidden>
          {bands.map((b) => (
            <path key={b.fm.family} d={`M${b.x + 6} ${b.y}H${labelX - 8}`} />
          ))}
          <path d={`M${cx + R * 0.71 + 3} ${cy - R * 0.71 - 3}L${cx + R + 14} ${cy - R - 8}H${labelX - 8}`} />
        </svg>
        <span className={s.label} style={{ left: labelX, top: cy - R - 16 }}>
          Ring <span className={s.dim}>· {roast.name} roast · {roast.tone}</span>
        </span>
        {bands.map((b) => (
          <span key={b.fm.family} className={s.label} style={{ left: labelX, top: b.y - 8 }}>
            {FAMILIES.find((x) => x.id === b.fm.family)!.name} <span className={s.dim}>· {pct(b.fm.weight)} · {b.fm.colour}</span>
          </span>
        ))}
      </div>
      <Spec>
        <span className="bd-spec-title">The point</span>
        <span>ellipse {2 * DETAIL.hero.r} hero · {2 * DETAIL.card.r} card · {2 * DETAIL.row.r} row</span>
        <span>Fill: the coffee's gradient, top to bottom, lightest first</span>
        <span>each family holds its share; far ones meet through white</span>
        <span>linear, {coffeeStops(c).length} stops (coffeeStops): one style per coffee</span>
        <span>Ring: stroke {DETAIL.hero.ring} outside, the roast's tone</span>
        <span>Shadows: 0 0.5 1.5 22 % · 0 3 9 9 %, on light only</span>
      </Spec>
    </figure>
  )
}

/** Roast is the ring: one coffee at each of the five roasts, on white and on black (the ring steps, the fill deepens) */
function RoastScale() {
  const c = coffeeOf("hambela")
  const row = (dark: boolean) => (
    <div className={s.roastBand} data-dark={dark || undefined}>
      {ROASTS.map((rs) => {
        const as: Coffee = { ...c, roast: rs.id as RoastId }
        return (
          <span key={rs.id} className={s.roastItem}>
            <span className={s.roastPoint}>
              <Point c={as} x={18} y={18} r={DETAIL.hero.r} ring={DETAIL.hero.ring} dark={dark} shadow={!dark} />
            </span>
            <span>{rs.name.replace("-", "‐")}</span>
            <span className={s.dim}>{roastToneOf(rs.id, dark)}</span>
          </span>
        )
      })}
    </div>
  )
  return (
    <figure className={s.fig} style={{ width: 380 }}>
      {row(false)}
      {row(true)}
      <Spec>
        <span className="bd-spec-title">Roast is the ring</span>
        <span>the roast ramp, pale slate to navy (ROASTS)</span>
        <span>and the fill deepens with it: depth {ROASTS.map((rs) => roastDepth(rs.id)).join(" · ")}</span>
        <span>on black the two deepest lift a step and take a hairline,</span>
        <span>stroke 1 outside, ink 50 %: a dark roast still shows, dim</span>
      </Spec>
    </figure>
  )
}

/** The nine at row size, on white and on black: where it sits and what it wears still tell them apart */
function TheNine() {
  const band = (dark: boolean) => (
    <div className={s.nine} data-dark={dark || undefined}>
      {COFFEES.map((c) => (
        <span key={c.id} className={s.nineItem}>
          <MarkBox Mark={Mark} coffee={c} size="row" dark={dark} />
          <span>{c.name.replace(/-/g, "\u2011")}</span>
        </span>
      ))}
    </div>
  )
  return (
    <figure className={s.fig} style={{ width: 894 }}>
      {band(false)}
      {band(true)}
      <Spec>
        <span className="bd-spec-title">The nine, at row size</span>
        <span>48 × 48 · corner 10 · cells cut 1.5 apart · no words, no other coffees</span>
        <span>where it sits, which cells it lights and the gradient it wears tell the nine apart</span>
      </Spec>
    </figure>
  )
}

export function SystemFrame() {
  return (
    <div className={s.system}>
      <div className={s.top}>
        <TheMap />
        <div className={s.col}>
          <Anatomy />
          <RoastScale />
        </div>
      </div>
      <TheNine />
    </div>
  )
}
