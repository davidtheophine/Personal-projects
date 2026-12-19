import { useEffect, useId, useState } from "react"
import { useReducedMotion } from "motion/react"
import { MotionSpec, Spec } from "../../board/Board"
import type { FrameSpec } from "../../directions/types"
import { COFFEES, FAMILIES, ROASTS, THREE, coffeeOf, familyColour, roastDepth, roastOf } from "../data"
import type { Coffee } from "../types"
import { BlobSVG, Lobes, SLIDE, radiusFor, slidesFor, specOf } from "./Blob"
import { RIM, bandsOf } from "./colour"
import { FLOOR, HANDLE, SPOKES, boundsOf, outlineOf, pathOf, samples, spokeAngle, unitRadii } from "./geometry"
import { INK } from "./type"
import s from "./blob.module.css"

const ATTR: Record<string, string> = { acidity: "Acidity", sweetness: "Sweetness", body: "Body", bitterness: "Bitterness", aroma: "Aroma" }
const pct = (v: number) => `${Math.round(v * 100)}%`

/* ---------- the system: how a coffee becomes its mark ---------- */

/** Step 1: the outline's construction, as Figma's vector edit shows it */
function Construction({ c }: { c: Coffee }) {
  const W = 392, H = 300, R = 100
  const cx = W / 2, cy = 150
  const o = outlineOf(unitRadii(c.taste).map((r) => r * R))
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={s.plateSvg} aria-hidden>
      <g transform={`translate(${cx} ${cy})`}>
        {SPOKES.map((_, i) => {
          const a = spokeAngle(i)
          return <line key={i} x1={0} y1={0} x2={Math.cos(a) * R} y2={Math.sin(a) * R} className={s.hair} />
        })}
        <circle r={R} className={s.hair} fill="none" />
        <circle r={R * FLOOR} className={s.hair} fill="none" strokeDasharray="2 3" />
        <path d={pathOf(o)} fill="none" stroke={INK.light} strokeWidth={1.25} />
        {o.p.map((p, i) => (
          <g key={i}>
            <line x1={o.hin[i].x} y1={o.hin[i].y} x2={o.hout[i].x} y2={o.hout[i].y} className={s.handle} />
            <circle cx={o.hin[i].x} cy={o.hin[i].y} r={2} fill={INK.light} />
            <circle cx={o.hout[i].x} cy={o.hout[i].y} r={2} fill={INK.light} />
            <circle cx={p.x} cy={p.y} r={3.5} fill="#fff" stroke={INK.light} strokeWidth={1.25} />
          </g>
        ))}
        {SPOKES.map((id, i) => {
          const a = spokeAngle(i)
          const r = R + 14
          const x = Math.cos(a) * r, y = Math.sin(a) * r
          const anchor = Math.abs(Math.cos(a)) < 0.2 ? "middle" : Math.cos(a) > 0 ? "start" : "end"
          return (
            <text key={id} x={x} y={y + (Math.sin(a) > 0.5 ? 10 : Math.sin(a) < -0.5 ? -2 : 4)} textAnchor={anchor} className={s.spokeLabel}>
              {ATTR[id]} <tspan className={s.num}>{c.taste[id].toFixed(2)}</tspan>
            </text>
          )
        })}
      </g>
    </svg>
  )
}

/** Step 2: the lobes, each the outline again; the copies' own outlines shown dashed where the mask hides them */
function LobeBuild({ c }: { c: Coffee }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const W = 392, H = 300, R = 100
  const o = outlineOf(unitRadii(c.taste).map((r) => r * R))
  const poly = samples(o, 32)
  const bb = boundsOf(poly)
  const bands = bandsOf(c)
  const slides = slidesFor(poly, bands)
  const dx = W / 2 - (bb.x0 + bb.x1) / 2 - 30, dy = 150 - (bb.y0 + bb.y1) / 2
  const d = pathOf(o)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={s.plateSvg} aria-hidden>
      <g transform={`translate(${dx} ${dy})`}>
        <Lobes id={id} o={o} poly={poly} bands={bands} slides={slides} />
        {slides.slice(1).map((sl, k) => (
          <path key={k} d={d} fill="none" className={s.ghost} transform={`translate(${SLIDE.x * sl} ${SLIDE.y * sl})`} />
        ))}
      </g>
    </svg>
  )
}

/** Step 3: one coffee's shape and families at each roast, on white and on black */
function Depths({ c }: { c: Coffee }) {
  const W = 72, H = 76
  return (
    <div className={s.depths}>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={s.depthRow} data-dark={dark || undefined}>
          {ROASTS.map((r) => (
            <div key={r.id} className={s.depthCell}>
              <BlobSVG spec={specOf({ ...c, roast: r.id }, dark)} w={W} h={H} R={radiusFor("card", W, H, false)} dark={dark} />
              <span className={s.cap}>{r.name}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function SystemFrame() {
  const geisha = coffeeOf("geisha")
  const pink = coffeeOf("pink")
  const gBands = bandsOf(geisha)
  return (
    <div className={s.system}>
      <div className={s.steps}>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its shape is its taste</h3>
          <Construction c={geisha} />
          <Spec>
            <span className="bd-spec-title">Vector · 5 points</span>
            <span>one per measure, clockwise, body down</span>
            <span>radius {pct(FLOOR)} + {pct(1 - FLOOR)} × measure</span>
            <span className="bd-spec-figma">mirrored handles along the circle, {HANDLE.toFixed(3)} × radius</span>
          </Spec>
        </section>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its families are lobes of that shape</h3>
          <LobeBuild c={geisha} />
          <div className={s.key}>
            {gBands.map((b) => (
              <span key={b.family} className={s.keyItem}>
                <i style={{ background: b.colour }} />
                {FAMILIES.find((f) => f.id === b.family)!.name} <span className={s.num}>{pct(b.weight)}</span>
              </span>
            ))}
          </div>
          <Spec>
            <span className="bd-spec-title">A copy per family, masked</span>
            <span>slid 11° above right until its share of the area is its weight</span>
            <span>deepest first, as its gradient runs</span>
            <span className="bd-spec-figma">flat fills · mask = the outline</span>
          </Spec>
        </section>
        <section className={s.step}>
          <h3 className={s.stepTitle}>Its roast is how deep the colours go</h3>
          <div className={s.plate}>
            <Depths c={pink} />
          </div>
          <Spec>
            <span className="bd-spec-title">Down each family's ramp</span>
            <span>pale 0 → colour 50 → deep 100</span>
            <span className={s.num}>{ROASTS.map((r) => `${r.name} ${Math.round(roastDepth(r.id) * 100)}`).join(" · ")}</span>
            <span>on black, no lobe at {RIM.contrast}:1: a {RIM.width} px rim, a lighter step at {RIM.contrast}:1</span>
            <span className="bd-spec-figma">a colour variable per family × roast</span>
          </Spec>
        </section>
      </div>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={s.band} data-dark={dark || undefined}>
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
                <BlobSVG spec={specOf(c, dark)} w={116} h={100} R={radiusFor("card", 116, 100, false)} dark={dark} />
                <span className={s.nineName}>{c.name}</span>
                <span className={s.cap}>{roastOf(c.roast).name}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export const systemFrame: FrameSpec = { id: "system", name: "The system", group: "System", w: 1320, h: 1000, fill: "#fff", render: () => <SystemFrame /> }

/* ---------- motion: the scan finds it ---------- */

/**
 * Found: every family slides into the shape from off to the right, the mask hiding each until it arrives, so its
 * colours are true from the first frame; it holds, then fades for the next. Only positions move, so it is one Smart
 * Animate in Figma: the further a lobe travels, the faster it goes, which fans them out by itself. (The outline
 * never morphs: Figma can't tween a path's points.)
 */
const IN = 700, HOLD = 1600, OUT = 240
/** The first coffee holds longer, so the loop starts settled */
const LEAD = 2400
/** ease-out quart, cubic-bezier(0.25, 1, 0.5, 1); ease-in cubic, cubic-bezier(0.32, 0, 0.67, 0) */
const easeOut = (t: number) => 1 - (1 - t) ** 4
const easeIn = (t: number) => t * t * t

function foundOf(c: Coffee, R: number) {
  const spec = specOf(c)
  const o = outlineOf(spec.unit.map((r) => r * R))
  const poly = samples(o, 32)
  const bb = boundsOf(poly)
  // off: slid a whole width to the right, so the mask hides it until it arrives
  return { c, spec, o, poly, bb, slides: slidesFor(poly, spec.bands, 40), off: ((bb.x1 - bb.x0) * 1.05) / SLIDE.x }
}

/** Which coffee and where in its in · hold · out, at t ms from the start */
function at(t: number) {
  const first = IN + HOLD + LEAD + OUT
  if (t < first) return { i: 0, ph: t, hold: HOLD + LEAD }
  const period = IN + HOLD + OUT
  const tt = t - first
  return { i: (1 + Math.floor(tt / period)) % THREE.length, ph: tt % period, hold: HOLD }
}

function Found() {
  const reduce = useReducedMotion()
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [t, setT] = useState(reduce ? IN : 0)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      setT(Math.max(0, now - t0))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])
  const W = 354, H = 260
  const R = radiusFor("hero", W, H, false)
  const list = THREE.map((c) => foundOf(c, R))
  const { i, ph, hold } = at(reduce ? IN : t)
  const f = list[i]
  const p = ph < IN ? easeOut(ph / IN) : 1
  const gone = ph < IN + hold ? 0 : easeIn(Math.min(1, (ph - IN - hold) / OUT))
  const slides = f.slides.map((v) => f.off + (v - f.off) * p)
  return (
    <div className={s.morph} style={{ opacity: 1 - gone }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <g transform={`translate(${W / 2 - (f.bb.x0 + f.bb.x1) / 2} ${H / 2 - (f.bb.y0 + f.bb.y1) / 2})`}>
          <Lobes id={id} o={f.o} poly={f.poly} bands={f.spec.bands} slides={slides} />
        </g>
      </svg>
      <span className={s.morphName} style={{ opacity: p }}>
        {f.c.name}
      </span>
    </div>
  )
}

export const motionFrame: FrameSpec = {
  id: "motion",
  name: "Motion",
  group: "System",
  w: 520,
  h: 440,
  fill: "#fff",
  render: () => (
    <MotionSpec
      title="Found: its families slide into its shape"
      timing={`in ${IN} ms · hold ${HOLD / 1000} s · out ${OUT} ms`}
      easing="in: ease-out (0.25, 1, 0.5, 1) · out: ease-in (0.32, 0, 0.67, 0)"
      figma="Smart Animate from a variant with every lobe's mask slid off to the right"
    >
      <Found />
    </MotionSpec>
  ),
}
