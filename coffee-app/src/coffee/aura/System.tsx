import { useId } from "react"
import { Spec } from "../../board/Board"
import { COFFEES, FAMILIES, ROASTS, coffeeOf, coffeeTone, roastDepth, roastOf } from "../data"
import type { Coffee, FamilyId, RoastId } from "../types"
import { fieldOf } from "./field"
import { CRISP_MAX, auraGradient } from "./gradient"
import { FieldSvg, Mark, cleanId, radiusFor } from "./Mark"
import s from "./aura.module.css"

/**
 * The key, as a designer's spec sheet: how a coffee becomes its card (its one gradient rolled round a centre, each
 * family a ring of its share; its taste placing the centre and setting how the rings meet; its roast as depth),
 * drawn at 1×, then the nine as the proof.
 */

const pct = (v: number) => `${Math.round(v * 100)}%`
const nameOf = (id: FamilyId) => FAMILIES.find((f) => f.id === id)!.name

/** Geisha's card at hero size, with its construction: the centre, and the line where each ring meets the next */
function Construction({ c }: { c: Coffee }) {
  const W = 354, H = 260
  const f = fieldOf(c, W, H)
  const clip = cleanId(useId())
  return (
    <div className={s.plate} style={{ width: W, height: H }}>
      <FieldSvg f={f} rx={radiusFor(W, H)} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={s.svg} aria-hidden>
        <defs>
          <clipPath id={`c${clip}`}>
            <rect width={W} height={H} rx={radiusFor(W, H)} />
          </clipPath>
        </defs>
        <g clipPath={`url(#c${clip})`}>
          {f.zones
            .filter((z) => z.r0 > 0)
            .map((z) => (
              <circle key={z.family} cx={f.cx} cy={f.cy} r={z.r0 * f.r} className={s.guide} />
            ))}
        </g>
        <g className={s.cross}>
          <line x1={f.cx - 7} x2={f.cx + 7} y1={f.cy} y2={f.cy} />
          <line x1={f.cx} x2={f.cx} y1={f.cy - 7} y2={f.cy + 7} />
        </g>
      </svg>
    </div>
  )
}

/**
 * The card's gradient unrolled from the centre (left) to the far corner (right), by share of the card's area: a handle
 * where each family holds its colour, a tick where each ring meets the next
 */
function Unrolled({ c, w = 354 }: { c: Coffee; w?: number }) {
  const id = cleanId(useId())
  const g = auraGradient(c)
  const rings = [...g.spans].reverse()
  return (
    <div className={s.unrolled} style={{ width: w }}>
      <svg width={w} height={46} viewBox={`0 0 ${w} 46`} aria-hidden className={s.unrolledSvg}>
        <defs>
          <linearGradient id={`u${id}`} x1={0} x2={1} y1={0} y2={0}>
            {g.stops.map((st, i) => (
              <stop key={i} offset={st.o} stopColor={st.c} />
            ))}
          </linearGradient>
        </defs>
        {rings.map((sp) => (
          <rect key={sp.family} x={(1 - sp.mid) * w - 4.5} y={1} width={9} height={9} rx={2} fill={coffeeTone(c, sp.mid)} className={s.handle} />
        ))}
        <rect x={0} y={16} width={w} height={22} rx={4} fill={`url(#u${id})`} />
        {rings.slice(1).map((sp) => (
          <line key={sp.family} x1={(1 - sp.to) * w} x2={(1 - sp.to) * w} y1={38} y2={45} className={s.tick} />
        ))}
      </svg>
      <div className={s.spans}>
        {rings.map((sp) => (
          <span key={sp.family} style={{ width: `${sp.weight * 100}%` }}>
            {nameOf(sp.family)} <span className={s.num}>{pct(sp.weight)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** A small card for the key, its centre marked */
function Mini({ c, w = 132, h = 96, dark, cross }: { c: Coffee; w?: number; h?: number; dark?: boolean; cross?: boolean }) {
  const f = fieldOf(c, w, h, dark)
  return (
    <div className={s.plate} style={{ width: w, height: h }}>
      <FieldSvg f={f} rx={radiusFor(w, h)} />
      {cross && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.svg} aria-hidden>
          <g className={s.crossSmall}>
            <line x1={f.cx - 5} x2={f.cx + 5} y1={f.cy} y2={f.cy} />
            <line x1={f.cx} x2={f.cx} y1={f.cy - 5} y2={f.cy + 5} />
          </g>
        </svg>
      )}
    </div>
  )
}

/** How a coffee's rings meet, unrolled by area from the centre (left) to the far corner, a tick at each line */
function MeetBar({ c, w = 424 }: { c: Coffee; w?: number }) {
  const id = cleanId(useId())
  const g = auraGradient(c)
  return (
    <svg width={w} height={28} viewBox={`0 0 ${w} 28`} aria-hidden className={s.unrolledSvg}>
      <defs>
        <linearGradient id={`m${id}`} x1={0} x2={1} y1={0} y2={0}>
          {g.stops.map((st, i) => (
            <stop key={i} offset={st.o} stopColor={st.c} />
          ))}
        </linearGradient>
      </defs>
      <rect width={w} height={22} rx={4} fill={`url(#m${id})`} />
      {g.spans.slice(1).map((sp) => (
        <line key={sp.family} x1={(1 - sp.from) * w} x2={(1 - sp.from) * w} y1={22} y2={28} className={s.tick} />
      ))}
    </svg>
  )
}

const withBright = (c: Coffee, bright: number): Coffee => ({ ...c, axes: { ...c.axes, bright } })
/** the same coffee with its body and acidity set so it's as soft as `soft` (0 crisp, 1 soft) */
const withSoft = (c: Coffee, soft: number): Coffee => ({ ...c, taste: { ...c.taste, body: soft, acidity: 1 - soft } })
const withRoast = (c: Coffee, roast: RoastId): Coffee => ({ ...c, roast })

function Nine({ dark }: { dark?: boolean }) {
  return (
    <div className={s.nineBand} data-dark={dark || undefined}>
      {COFFEES.map((c) => (
        <div key={c.id} className={s.nineCell}>
          <div className={s.nineCard}>
            <Mark coffee={c} size="card" w={171} h={128} dark={dark} />
          </div>
          <b>{c.name}</b>
          <span className={s.dim}>{roastOf(c.roast).name}</span>
        </div>
      ))}
    </div>
  )
}

export function SystemFrame() {
  const geisha = coffeeOf("geisha")
  const hambela = coffeeOf("hambela")
  const kiambu = coffeeOf("kiambu")
  const pink = coffeeOf("pink")
  const g = fieldOf(geisha, 354, 260)
  return (
    <div className={s.system}>
      <div className={s.steps}>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its gradient rolled round a centre, each family a ring of its share</h3>
          <Construction c={geisha} />
          <Unrolled c={geisha} />
          <Spec>
            <span className="bd-spec-title">Radial gradient · {g.stops.length} stops</span>
            <span>centre 50%, {pct(g.cy / g.h)} · radius to the far corner</span>
            <span>coffeeStops, deepest at the centre, lightest at the far corner</span>
            <span>neighbours on the wheel blend straight across, far ones meet through white</span>
            <span className="bd-spec-figma">each line between two rings sits where a family&apos;s share of the card&apos;s area ends</span>
          </Spec>
        </section>

        <section className={s.step}>
          <h3 className={s.stepTitle}>Its taste places the centre and sets how the rings meet</h3>
          <div className={s.miniRow}>
            {[0.1, 0.5, 0.9].map((b) => (
              <figure key={b} className={s.miniFig}>
                <Mini c={withBright(hambela, b)} cross />
                <figcaption>
                  {b === 0.1 ? "Rich" : b === 0.9 ? "Bright" : "Between"} <span className={s.num}>{b.toFixed(1)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className={s.meetBars}>
            {[0, 1].map((v) => (
              <figure key={v} className={s.miniFig}>
                <MeetBar c={withSoft(kiambu, v)} />
                <figcaption>{v === 0 ? "Crisp: a bright acidity" : "Soft: a full body"} · {kiambu.name}, centre to corner</figcaption>
              </figure>
            ))}
          </div>
          <Spec>
            <span className="bd-spec-title">Centre</span>
            <span>
              y = 94% − 88% × bright <span className={s.plain}>(rich 0, bright 1)</span>
            </span>
            <span className="bd-spec-title">Meetings</span>
            <span>straight across: up to {CRISP_MAX}× quicker than the gradient&apos;s own blend</span>
            <span>through white: never narrower than the gradient&apos;s, wider for a full body</span>
          </Spec>
        </section>

        <section className={s.step}>
          <h3 className={s.stepTitle}>Its roast is how deep it goes</h3>
          {[false, true].map((dark) => (
            <div key={String(dark)} className={s.roastRow} data-dark={dark || undefined}>
              {ROASTS.map((r) => (
                <figure key={r.id} className={s.miniFig}>
                  <Mini c={withRoast(pink, r.id)} w={84} h={62} dark={dark} />
                  <figcaption>{r.name}</figcaption>
                </figure>
              ))}
            </div>
          ))}
          <Spec>
            <span className="bd-spec-title">Depth</span>
            <span>
              the whole gradient sits at roastDepth on every ramp, <span className={s.num}>{roastDepth("light").toFixed(2)}</span> light to{" "}
              <span className={s.num}>{roastDepth("dark").toFixed(2)}</span> dark
            </span>
            <span>on black, coffeeStops(coffee, dark): each family&apos;s own dark step</span>
            <span className="bd-spec-figma">a colour variable per stop, with a light and a dark mode</span>
          </Spec>
        </section>
      </div>

      <Nine />
      <Nine dark />
    </div>
  )
}

/** The frame's size: three steps, then the nine on white and on black */
export const SYSTEM_W = 1800
export const SYSTEM_H = 1116
