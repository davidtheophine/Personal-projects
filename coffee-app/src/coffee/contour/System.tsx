import { useId, type ReactNode } from "react"
import { Spec } from "../../board/Board"
import type { FrameSpec } from "../../directions/types"
import { ATTRIBUTES, COFFEES, coffeeOf, coffeeStops, FAMILIES, familyColour, roastDepth, roastOf, ROASTS } from "../data"
import type { Coffee } from "../types"
import { PAPER, Rings } from "./Contour"
import { LABEL } from "./labels"
import { Mark, PaperMark } from "./Mark"
import { ORB_BLUR, OrbsMark } from "./Orbs"
import { centroid, FLOOR, HANDLE, LEAN, LEAN_MIN, leanOf, ringPath, RINGS, sharesOf, SPOKES, spokeAngle, stackOf, type Pt, type Stack } from "./stack"
import s from "./contour.module.css"

/**
 * The key, as a designer's spec frame: how a coffee becomes its rings (taste to shape, lean to the core's place,
 * its one gradient to the steps, roast to depth, notes to the words), each drawn at 1× with its inspector line, then
 * the nine as the proof, on white and on black.
 */

const pct = (v: number) => `${Math.round(v * 100)} %`
const PLATE = { w: 318, h: 236 }
/** The outline's radius at a measure of 1 in the construction plates, so the measure names fit beside it */
const PLATE_R = 84
const plateStack = (c: Coffee) => stackOf(c, "hero", PLATE.w, PLATE.h, false, { R: PLATE_R })

/** One construction step: a title, the drawing, its inspector line */
function Step({ title, children, spec }: { title: string; children: ReactNode; spec: ReactNode }) {
  return (
    <section className={s.step}>
      <h3 className={s.stepTitle}>{title}</h3>
      <div className={s.plate}>{children}</div>
      <div className={s.spec}>
        <Spec>{spec}</Spec>
      </div>
    </section>
  )
}

const at = (st: Stack, q: Pt): Pt => ({ x: q.x + st.dx, y: q.y + st.dy })

/** 1 · the outline from the five measures: spokes, anchors and their mirrored handles */
function ShapePlate({ c }: { c: Coffee }) {
  const { w, h } = PLATE
  const st = plateStack(c)
  const o = at(st, { x: 0, y: 0 })
  const ends = SPOKES.map((_, i) => ({ x: o.x + Math.cos(spokeAngle(i)) * st.R * st.k, y: o.y + Math.sin(spokeAngle(i)) * st.R }))
  const n = st.segs.length
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.svg}>
      {ends.map((e, i) => (
        <line key={i} x1={o.x} y1={o.y} x2={e.x} y2={e.y} className={s.hair} />
      ))}
      <path d={ringPath(st.segs, st.pivot, 1)} transform={`translate(${st.dx} ${st.dy})`} className={s.outline} />
      {st.segs.map((g, i) => {
        const p = at(st, g.p0), fwd = at(st, g.c1), back = at(st, st.segs[(i - 1 + n) % n].c2)
        return (
          <g key={i}>
            <line x1={back.x} y1={back.y} x2={fwd.x} y2={fwd.y} className={s.handle} />
            <circle cx={back.x} cy={back.y} r={2} className={s.handleEnd} />
            <circle cx={fwd.x} cy={fwd.y} r={2} className={s.handleEnd} />
            <circle cx={p.x} cy={p.y} r={3.5} className={s.anchor} />
          </g>
        )
      })}
      {SPOKES.map((id, i) => {
        const a = spokeAngle(i), e = ends[i]
        const x = e.x + Math.cos(a) * 10, y = e.y + Math.sin(a) * 10
        const anchor = Math.abs(Math.cos(a)) < 0.3 ? "middle" : Math.cos(a) > 0 ? "start" : "end"
        // above the end for the top spoke, below it for the bottom two, beside it for the sides
        const top = Math.sin(a) < -0.9 ? y - 26 : Math.sin(a) > 0.5 ? y + 2 : y - 8
        return (
          <text key={id} x={x} y={top} textAnchor={anchor} className={s.plateWord}>
            <tspan x={x} dy="0.8em">
              {ATTRIBUTES.find((t) => t.id === id)!.name}
            </tspan>
            <tspan x={x} dy="1.25em" className={s.plateValue}>
              {c.taste[id].toFixed(2)}
            </tspan>
          </text>
        )
      })}
    </svg>
  )
}

/** 2 · its lean: from the outline's centre of mass toward its taste, where the rings will bunch */
function LeanPlate({ c }: { c: Coffee }) {
  const { w, h } = PLATE
  const st = plateStack(c)
  const m = at(st, centroid(st.poly)), p = at(st, st.pivot)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.svg}>
      <line x1={m.x} y1={8} x2={m.x} y2={h - 8} className={s.hair} />
      <line x1={8} y1={m.y} x2={w - 8} y2={m.y} className={s.hair} />
      <path d={ringPath(st.segs, st.pivot, 1)} transform={`translate(${st.dx} ${st.dy})`} className={s.outlineFaint} />
      <line x1={m.x} y1={m.y} x2={p.x} y2={p.y} className={s.arrow} />
      <path d={`M${m.x - 4} ${m.y}h8M${m.x} ${m.y - 4}v8`} className={s.arrow} />
      <circle cx={p.x} cy={p.y} r={4} className={s.anchor} />
      <text x={m.x + 6} y={14} className={s.plateWord}>Bright</text>
      <text x={m.x + 6} y={h - 10} className={s.plateWord}>Rich</text>
      <text x={12} y={m.y - 8} className={s.plateWord}>Clean</text>
      <text x={w - 12} y={m.y - 8} textAnchor="end" className={s.plateWord}>Wild</text>
    </svg>
  )
}

/** 3 · the rings: the one outline, duplicated and scaled about the pivot */
function RingsPlate({ c }: { c: Coffee }) {
  const { w, h } = PLATE
  const st = plateStack(c)
  const p = at(st, st.pivot)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={s.svg}>
      <g transform={`translate(${st.dx} ${st.dy})`}>
        {st.scales.map((k, i) => (
          <path key={i} d={ringPath(st.segs, st.pivot, k)} className={i === 0 ? s.outline : s.outlineThin} />
        ))}
      </g>
      <circle cx={p.x} cy={p.y} r={3} className={s.anchor} />
    </svg>
  )
}

/** 4 · its one gradient, read in even steps: each ring a flat colour from it, the rim its lightest, the core its deepest */
function StepsPlate({ c }: { c: Coffee }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const { w } = PLATE
  const stops = coffeeStops(c)
  const st = stackOf(c, "hero", w, 176)
  const sh = sharesOf(c)
  const bar = { x: 8, y: 6, w: w - 16, h: 14 }
  return (
    <svg width={w} height={PLATE.h} viewBox={`0 0 ${w} ${PLATE.h}`} className={s.svg}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
          {stops.map((q, i) => (
            <stop key={i} offset={q.at} stopColor={q.colour} />
          ))}
        </linearGradient>
      </defs>
      <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={3} fill={`url(#${id}g)`} />
      {st.steps.map((q, i) => (
        <rect key={i} x={bar.x + q.x * bar.w - 5} y={bar.y + bar.h + 6} width={10} height={10} rx={2} fill={q.colour} className={s.chip} />
      ))}
      {sh.map((f) => (
        <text key={f.family} x={bar.x + ((f.x0 + f.x1) / 2) * bar.w} y={bar.y + bar.h + 32} textAnchor="middle" className={s.plateWord}>
          {FAMILIES.find((x) => x.id === f.family)!.name} {pct(f.weight)}
        </text>
      ))}
      <g transform={`translate(0 ${PLATE.h - 176})`}>
        <Rings st={st} />
      </g>
    </svg>
  )
}

/** The roast alone moves: one coffee at the five depths, its shape unchanged */
function Depths({ c, dark }: { c: Coffee; dark?: boolean }) {
  return (
    <div className={s.depthRow} data-dark={dark || undefined}>
      {ROASTS.map((r) => (
        <div key={r.id} className={s.depthCell}>
          <Mark coffee={{ ...c, roast: r.id }} size="card" w={112} h={84} dark={dark} still />
          <span className={s.cap}>{r.name}</span>
        </div>
      ))}
    </div>
  )
}

function Nine({ dark }: { dark?: boolean }) {
  return (
    <div className={s.band} data-dark={dark || undefined}>
      <div className={s.families}>
        {FAMILIES.map((f) => (
          <span key={f.id} className={s.keyItem}>
            <i style={{ background: familyColour(f.id, dark) }} />
            {f.name}
          </span>
        ))}
      </div>
      <div className={s.nine}>
        {COFFEES.map((c) => (
          <div key={c.id} className={s.nineCell}>
            <Mark coffee={c} size="card" w={136} h={102} dark={dark} still />
            <span className={s.nineName}>{c.name}</span>
            <span className={s.cap}>{roastOf(c.roast).name}</span>
          </div>
        ))}
      </div>
      <div className={s.nineRow}>
        {COFFEES.map((c) => (
          <Mark key={c.id} coffee={c} size="row" w={48} h={48} dark={dark} still />
        ))}
      </div>
    </div>
  )
}

function SystemFrame() {
  const geisha = coffeeOf("geisha")
  const pink = coffeeOf("pink")
  const L = leanOf(geisha)
  const leanWords = [L.y < -0.3 ? "up" : L.y > 0.3 ? "down" : "", L.x < -0.3 ? "to the left" : L.x > 0.3 ? "to the right" : ""].filter(Boolean).join(" and ")
  return (
    <div className={s.system}>
      <div className={s.steps}>
        <Step
          title="Its shape is its taste"
          spec={
            <>
              <span className="bd-spec-title">Vector · 5 points</span>
              <span>one per measure, clockwise from acidity</span>
              <span>radius {pct(FLOOR)} + {pct(1 - FLOOR)} × the measure</span>
              <span className="bd-spec-figma">handles mirrored, {HANDLE} × the chord between its neighbours</span>
            </>
          }
        >
          <ShapePlate c={geisha} />
        </Step>
        <Step
          title="It leans the way it tastes"
          spec={
            <>
              <span className="bd-spec-title">Pivot</span>
              <span>up for bright, down for rich, right for wild</span>
              <span>
                from the centre, {pct(LEAN_MIN)} to {pct(LEAN)} of the way to the edge
              </span>
              <span className="bd-spec-figma">
                Geisha, bright and clean: {leanWords}, {pct(L.m * LEAN)} of the way
              </span>
            </>
          }
        >
          <LeanPlate c={geisha} />
        </Step>
        <Step
          title="The rings are one path"
          spec={
            <>
              <span className="bd-spec-title">Duplicate and scale</span>
              <span>
                {RINGS.hero.n} copies, {pct(1)} to {pct(RINGS.hero.core)}
              </span>
              <span>
                card {RINGS.card.n}, row {RINGS.row.n}
              </span>
              <span className="bd-spec-figma">scale about the pivot, even steps</span>
            </>
          }
        >
          <RingsPlate c={geisha} />
        </Step>
        <Step
          title="Each ring is a step of its gradient"
          spec={
            <>
              <span className="bd-spec-title">Solid fill per ring</span>
              <span>coffeeTone at even steps, rim 0 to core 1</span>
              <span>far-apart families meet in a white ring</span>
              <span className="bd-spec-figma">variables coffee/geisha/01–12, light and dark modes</span>
            </>
          }
        >
          <StepsPlate c={geisha} />
        </Step>
      </div>
      <div className={s.steps2}>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its roast is how deep it goes</h3>
          <div className={s.depths}>
            <Depths c={pink} />
            <Depths c={pink} dark />
          </div>
          <div className={s.spec}>
            <Spec>
              <span className="bd-spec-title">roastDepth</span>
              <span>{ROASTS.map((r) => `${r.name} ${Math.round(roastDepth(r.id) * 100)}`).join(" · ")}</span>
              <span>the whole gradient sits deeper, its shape unchanged</span>
              <span className="bd-spec-figma">one variable set per coffee and roast</span>
            </Spec>
          </div>
        </section>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its notes run along their rings</h3>
          <div className={s.hero}>
            <Mark coffee={geisha} size="hero" w={354} h={260} still />
          </div>
          <div className={s.spec}>
            <Spec>
              <span className="bd-spec-title">Inter 400 · {LABEL.size}</span>
              <span>each family's first note, along the middle of its band, on one line out from the pivot</span>
              <span>the core's flat across the summit; hero only</span>
              <span>ink #111113, or white where the rings under it are deep</span>
              <span className="bd-spec-figma">a text layer per glyph, turned to the ring</span>
            </Spec>
          </div>
        </section>
        <section className={s.step}>
          <h3 className={s.stepTitle}>The variants keep the rings</h3>
          <div className={s.variant}>
            <PaperMark coffee={geisha} size="card" w={150} h={112} still />
            <div className={s.spec}>
              <Spec>
                <span className="bd-spec-title">Cut paper</span>
                <span>
                  each ring two drop shadows, 0 {PAPER.near.y} {PAPER.near.blur} at {pct(PAPER.near.alpha)} and 0 {PAPER.far.y} {PAPER.far.blur} at {pct(PAPER.far.alpha)}
                </span>
                <span className="bd-spec-figma">
                  on black {pct(PAPER.near.darkAlpha)} and {pct(PAPER.far.darkAlpha)}
                </span>
              </Spec>
            </div>
          </div>
          <div className={s.variant}>
            <OrbsMark coffee={geisha} size="card" w={150} h={112} still />
            <div className={s.spec}>
              <Spec>
                <span className="bd-spec-title">Orbs</span>
                <span>an ellipse per family, its area its weight, the strongest at the back</span>
                <span>a radial fill from its own stretch of the gradient</span>
                <span className="bd-spec-figma">
                  layer blur {pct(ORB_BLUR.base * 2)} of its radius at the back, {pct(ORB_BLUR.top * 2)} on top
                </span>
              </Spec>
            </div>
          </div>
        </section>
      </div>
      <Nine />
      <Nine dark />
    </div>
  )
}

export const systemFrame: FrameSpec = { id: "system", name: "The system", group: "System", w: 1440, h: 1490, fill: "#fff", render: () => <SystemFrame /> }
