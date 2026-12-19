import { useId } from "react"
import { Spec } from "../../board/Board"
import { COFFEES, FAMILIES, ROASTS, coffeeOf, familyOf, meets, roastDepth, roastOf } from "../data"
import type { Coffee, FamilyId } from "../types"
import { Mark, nest } from "./Mark"
import { colourAt, gradientOf, pairBar, partsOf, rampStops, rim, row, separation, type Stop } from "./palette"
import s from "./colour.module.css"

/**
 * The system frame, Colour's key: the seven family ramps and the five roast depths on them (on white and on black,
 * every hex), how one coffee becomes its mark, one coffee at every roast, how any two families meet, and the nine as
 * the proof. Every colour comes from the shared helpers, so a new palette drops straight in.
 */

const T = ({ children }: { children: string }) => <span className="bd-spec-title">{children}</span>
const F = ({ children }: { children: string }) => <span className="bd-spec-figma">{children}</span>
const pct = (n: number) => `${Math.round(n * 100)}%`
/** a depth along a ramp, ".64" */
const dp = (n: number) => n.toFixed(2).replace(/^0/, "")
const name = (id: FamilyId) => familyOf(id).name
const short = (c: Coffee) => (c.id === "pink" ? "Pink Bourbon" : c.name.split(" ")[0])

/** The validator's worst pair over every roast's row of seven, with where it falls */
function worst(dark: boolean) {
  const rows = ROASTS.map((r, k) => ({ roast: r.name.toLowerCase(), ...separation(row(k, dark)) }))
  const c = rows.reduce((a, b) => (b.cvd < a.cvd ? b : a))
  const n = rows.reduce((a, b) => (b.normal < a.normal ? b : a))
  const pair = ([i, j]: [number, number]) => `${name(FAMILIES[i].id)} ↔ ${name(FAMILIES[j].id)}`
  return {
    cvd: `CVD ≥ ${c.cvd.toFixed(1)} (${pair(c.cvdPair)}, ${c.roast})`,
    normal: `normal ≥ ${n.normal.toFixed(1)} (${pair(n.normalPair)}, ${n.roast})`,
    all: rows.every((r) => r.pass),
  }
}

/** A bar filled with stops (already sampled in OKLab), with ticks under it where they help */
function Bar({ stops, w, h, dark, ticks }: { stops: Stop[]; w: number; h: number; dark?: boolean; ticks?: number[] }) {
  const id = useId()
  const r = Math.min(6, h / 3)
  return (
    <svg width={w} height={h + (ticks ? 9 : 0)} className={s.bar} aria-hidden>
      <defs>
        <linearGradient id={id}>
          {stops.map((st, i) => (
            <stop key={i} offset={st.at} stopColor={st.colour} />
          ))}
        </linearGradient>
      </defs>
      <rect width={w} height={h} rx={r} fill={`url(#${id})`} />
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={r - 0.5} fill="none" stroke={rim(dark)} />
      {ticks?.map((t) => <line key={t} className={s.tick} x1={t * w} x2={t * w} y1={h + 3} y2={h + 9} />)}
    </svg>
  )
}

const DEPTHS = ROASTS.map((r) => roastDepth(r.id))

function Ramps({ dark }: { dark?: boolean }) {
  return (
    <div className={s.grid} data-dark={dark || undefined}>
      <span />
      <span className={s.roastHead}>Pale, colour, deep</span>
      {ROASTS.map((r) => (
        <span key={r.id} className={s.roastHead}>
          {r.name}
        </span>
      ))}
      {FAMILIES.map((f) => (
        <div key={f.id} className={s.gridRow}>
          <span className={s.family}>
            <b>{f.name}</b>
            <span>{f.examples.slice(0, 3).join(", ")}</span>
          </span>
          <span className={s.rampCell}>
            <Bar stops={rampStops(f.id, dark)} w={236} h={36} dark={dark} ticks={DEPTHS} />
          </span>
          {ROASTS.map((r) => {
            const hex = colourAt(f.id, r.id, dark)
            return (
              <span key={r.id} className={s.cell}>
                <i style={{ background: hex }} />
                <span>{hex}</span>
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function Built() {
  const c = coffeeOf("hambela")
  const parts = partsOf(c)
  const depth = roastDepth(c.roast)
  const boxes = nest(parts, 171, 128)
  return (
    <div className={s.built}>
      <div className={s.fig}>
        {parts.map((p) => (
          <div key={p.family} className={s.noteRow}>
            <i style={{ background: p.colour }} />
            <b>{p.words.join(", ")}</b>
            <span>
              {name(p.family)} · {pct(p.weight)}
            </span>
          </div>
        ))}
      </div>
      <div className={s.fig}>
        {parts.map((p) => (
          <Bar key={p.family} stops={rampStops(p.family)} w={142} h={14} ticks={[depth]} />
        ))}
        <span className={s.miniCaption}>
          {roastOf(c.roast).name}: {dp(depth)} down each ramp
        </span>
        <Bar stops={gradientOf(c)} w={142} h={22} ticks={parts.map((p) => p.place)} />
        <span className={s.miniCaption}>its gradient, lightest to deepest</span>
      </div>
      <div className={s.fig}>
        <svg width={171} height={128} viewBox="0 0 171 128" className={s.wire}>
          {boxes.map((b, i) => (
            <g key={b.part.family}>
              <rect x={b.x + 0.5} y={b.y + 0.5} width={b.w - 1} height={b.h - 1} rx={i === 0 ? 13.5 : 0} fill={i === 0 ? "none" : "#fff"} stroke="#111113" strokeOpacity={0.5} />
              <text x={b.x + 8} y={b.y + 15}>
                {pct(b.part.weight)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className={s.fig}>
        <Mark coffee={c} size="hero" w={354} h={260} />
      </div>
      <div className={s.specCell}>
        <Spec>
          <T>1 · What it tastes of</T>
          <span>each note's family, weighted 45 · 33 · 22 by its place in the notes</span>
        </Spec>
      </div>
      <div className={s.specCell}>
        <Spec>
          <T>2 · How deep, as one gradient</T>
          <span>the roast sets how deep every ramp sits; each square is the coffee's gradient at its family's place</span>
        </Spec>
      </div>
      <div className={s.specCell}>
        <Spec>
          <T>3 · Its share is its area</T>
          <span>each square √ of its share and those inside it: √.55 = .74, √.22 = .47 of the box</span>
          <span>centred across, ¾ of the spare height above (Albers)</span>
        </Spec>
      </div>
      <div className={s.specCell}>
        <Spec>
          <T>4 · Hambela Natural, hero 354 × 260</T>
          <span>the notes on their own colour, in the ink that reads there</span>
          <F>rectangles, solid fills · field radius 20 · inner stroke 1 ink 7%</F>
        </Spec>
      </div>
    </div>
  )
}

/** One coffee at every roast: the same squares, deeper */
function Depths() {
  const c = coffeeOf("hambela")
  return (
    <div className={s.depths}>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={s.depthRow} data-dark={dark || undefined}>
          {ROASTS.map((r) => (
            <div key={r.id} className={s.depthCell}>
              <Mark coffee={{ ...c, roast: r.id }} size="card" w={96} h={72} dark={dark} />
              <span>{r.name}</span>
            </div>
          ))}
        </div>
      ))}
      <Spec>
        <T>Hambela at every roast</T>
        <span>light keeps each colour, dark takes it most of the way to its deep</span>
      </Spec>
    </div>
  )
}

const PAIRS = FAMILIES.flatMap((a, i) => FAMILIES.slice(i + 1).map((b) => [a.id, b.id] as [FamilyId, FamilyId]))

function Pairs({ dark }: { dark?: boolean }) {
  return (
    <div className={s.pairs} data-dark={dark || undefined}>
      {PAIRS.map(([a, b]) => {
        const users = COFFEES.filter((c) => c.families.some((f) => f.family === a) && c.families.some((f) => f.family === b))
        return (
          <div key={`${a}${b}`} className={s.pairCell}>
            <Bar stops={pairBar(a, b, dark)} w={232} h={18} dark={dark} />
            <b>
              {name(a)} · {name(b)}
            </b>
            <span>
              {meets(a, b) === "direct" ? "straight across" : "through white"}
              {users.length > 0 && ` · ${users.map(short).join(", ")}`}
            </span>
          </div>
        )
      })}
    </div>
  )
}

const NINE_W = 156
const NINE_H = Math.round((156 * 128) / 171)

function Nine({ dark }: { dark?: boolean }) {
  return (
    <div className={s.nine} data-dark={dark || undefined}>
      <div className={s.nineCards}>
        {COFFEES.map((c) => (
          <div key={c.id} className={s.nineCell}>
            <Mark coffee={c} size="card" w={NINE_W} h={NINE_H} dark={dark} />
            <b>{c.name}</b>
            <span>
              {roastOf(c.roast).name} · {c.process}
            </span>
          </div>
        ))}
      </div>
      <div className={s.nineRows}>
        {COFFEES.map((c) => (
          <Mark key={c.id} coffee={c} size="row" w={48} h={48} dark={dark} />
        ))}
        <span>Row, 48 × 48</span>
      </div>
    </div>
  )
}

export function SystemFrame() {
  const light = worst(false)
  const dark = worst(true)
  return (
    <div className={s.system}>
      <section className={s.pair}>
        <div className={s.half}>
          <Ramps />
          <Spec>
            <T>A family's colour is what it tastes of; the roast is how deep</T>
            <span>each family has its own ramp, pale → colour → deep · a roast takes every colour down it, light {dp(DEPTHS[0])} to dark {dp(DEPTHS[4])}</span>
            <span>
              validator, all pairs, at every roast: {light.cvd} · {light.normal}
            </span>
            <F>variables coffee/&lt;family&gt;/1…5, modes Light and Dark</F>
          </Spec>
        </div>
        <div className={s.half} data-dark>
          <Ramps dark />
          <Spec>
            <T>On black, each family's ramp for black</T>
            <span>the same depths on the dark ramps, so a dark roast reads dark here too</span>
            <span>
              validator on #000, all pairs, at every roast: {dark.cvd} · {dark.normal}
            </span>
            <F>Dark mode of the same variables</F>
          </Spec>
        </div>
      </section>
      <section className={s.pair}>
        <div className={s.builtHalf}>
          <Built />
        </div>
        <Depths />
      </section>
      <section className={s.pair}>
        <div className={s.half}>
          <Pairs />
          <Spec>
            <T>How two families meet</T>
            <span>neighbours on the wheel blend straight across; far-apart ones meet through their pales and white</span>
            <span>a coffee's one gradient runs its families lightest to deepest and meets them this way (the chip, the disc)</span>
            <F>dense stops along the OKLCH path, so Figma's sRGB blending between them stays true</F>
          </Spec>
        </div>
        <div className={s.half} data-dark>
          <Pairs dark />
          <Spec>
            <T>On black</T>
            <span>the same meetings on the ramps for black; a white seam stays white</span>
            <F>Dark mode of the same variables</F>
          </Spec>
        </div>
      </section>
      <section className={s.sec}>
        <Nine />
        <Nine dark />
      </section>
    </div>
  )
}
