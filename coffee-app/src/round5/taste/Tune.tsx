import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { Rings } from "../../coffee/contour/Contour"
import { anchors, FLOOR, ringPath, spokeAngle, SPOKES, stackOf } from "../../coffee/contour/stack"
import { ATTRIBUTES } from "../../coffee/data"
import type { AttributeId, Coffee } from "../../coffee/types"
import { BackButton, Bar, Key, PageTitle } from "../kit"
import { coffeeOf } from "../data"
import type { R5Ctx, Tune } from "../types"
import { clampTune, isRoasted, nudgesOf, nudgeWord, settingsOf, SPAN, tunedCoffee } from "./model"
import { SettingsLine } from "./Rate"
import s from "./taste.module.css"

/**
 * Tune the taste (Pull the shape, his pick): a coffee's five measures nudged toward either end by pulling its
 * outline's points out (more) or in (less) along hairline axes named like a technical drawing, the as-roasted outline
 * kept as a dashed line while it's changed, the machine's settings line following quietly. The mark is big and sits
 * in the middle of the screen (his round-4 "make this bigger and lower to the center of the screen so that its
 * interactive and easy to use"), and a press anywhere near a point takes it. Save keeps it (ctx.setTune) and goes
 * back; Reset returns it to as roasted; the key at the top right opens what it means.
 */

const nameOf = (id: AttributeId) => ATTRIBUTES.find((a) => a.id === id)!.name

/** a page's back key: the kit's, at the top row (kept for anything that imports it) */
export const Back = ({ onPress, label = "Back" }: { onPress: () => void; label?: string }) => <BackButton onPress={onPress} label={label} />

/** "Geisha, a touch brighter and sweeter": the name white, the nudges white, the words between dim */
const COUNT = ["", "one", "two", "three", "four", "five"]
function Statement({ c, t }: { c: Coffee; t: Tune }) {
  // three lines at most, so the words never reach the mark: past three nudges, the first two and how many more
  const all = nudgesOf(t)
  const ws = all.length > 3 ? [...all.slice(0, 2), `${COUNT[all.length - 2]} more`] : all
  return (
    <h1 aria-live="polite">
      <span className={s.on}>{c.name}</span>
      {ws.length === 0 ? (
        ", as\u00a0roasted"
      ) : (
        <>
          {", "}
          {ws.map((w, i) => (
            <span key={w}>
              {i === 0 ? "" : i === ws.length - 1 ? " and " : ", "}
              <span className={s.on}>{w}</span>
            </span>
          ))}
        </>
      )}
    </h1>
  )
}

/* ---------- the mark, with its axes, and its points to pull ---------- */

/** how near a press must be to a point to take it, in the mark's px */
const GRAB = 36
/** the page's margin, for the side axes' names */
const MARGIN = 16

export function TuneMark({ c, t, onTune, w, h, R, held: forceHeld, labels = true }: {
  c: Coffee
  t: Tune
  onTune?: (m: AttributeId, x: number) => void
  w: number
  h: number
  R: number
  /** draw this measure held (a frozen frame) */
  held?: AttributeId
  labels?: boolean
}) {
  const tuned = useMemo(() => tunedCoffee(c, t), [c, t])
  const st = useMemo(() => stackOf(tuned, "hero", w, h, true, { R }), [tuned, w, h, R])
  const so = useMemo(() => stackOf(c, "hero", w, h, true, { R }), [c, w, h, R])
  // one fixed origin for the axes (the stack would recentre its box as it changes, and the points would slide)
  const O = { x: w / 2, y: h / 2 + 0.09 * st.R }
  const k = st.k
  const pts = anchors(tuned, st.R).map((q) => ({ x: O.x + q.x * k, y: O.y + q.y }))
  const ref = useRef<SVGSVGElement>(null)
  const drag = useRef<{ m: AttributeId; i: number; x: number; y: number; t0: number; sc: number } | null>(null)
  const [held, setHeld] = useState<AttributeId | null>(null)
  const active = forceHeld ?? held
  const dir = (i: number) => ({ x: Math.cos(spokeAngle(i)) * k, y: Math.sin(spokeAngle(i)) })
  const unit = (1 - FLOOR) * st.R * SPAN // px along a spoke for a nudge of 1

  /** a press takes the nearest point within GRAB (in the mark's px): the points are easy to catch, not 13 px targets */
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!onTune || e.button !== 0) return
    const svg = ref.current!
    const rc = svg.getBoundingClientRect()
    const sc = Math.min(rc.width / w, rc.height / h) || 1
    // the viewBox is centred in the box (meet): the press in the mark's own px
    const x = (e.clientX - rc.left - (rc.width - w * sc) / 2) / sc
    const y = (e.clientY - rc.top - (rc.height - h * sc) / 2) / sc
    let i = -1, best = GRAB
    pts.forEach((q, n) => {
      const d = Math.hypot(q.x - x, q.y - y)
      if (d < best) (best = d), (i = n)
    })
    if (i < 0) return
    svg.setPointerCapture(e.pointerId)
    const m = SPOKES[i]
    drag.current = { m, i, x: e.clientX, y: e.clientY, t0: t[m] ?? 0, sc }
    setHeld(m)
  }
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d || !onTune) return
    const u = dir(d.i)
    const dx = (e.clientX - d.x) / d.sc
    const dy = (e.clientY - d.y) / d.sc
    const along = (dx * u.x + dy * u.y) / Math.hypot(u.x, u.y) ** 2
    onTune(d.m, clampTune(d.t0 + along / unit))
  }
  const up = () => {
    drag.current = null
    setHeld(null)
  }
  const keys = (m: AttributeId) => (e: KeyboardEvent<SVGGElement>) => {
    if (!onTune) return
    const by = { ArrowUp: 0.25, ArrowRight: 0.25, ArrowDown: -0.25, ArrowLeft: -0.25 }[e.key]
    if (by) onTune(m, clampTune((t[m] ?? 0) + by))
    else if (e.key === "Home") onTune(m, 0)
    else return
    e.preventDefault()
  }
  const changed = !isRoasted(t)
  const at = (i: number, r: number) => ({ x: O.x + dir(i).x * r, y: O.y + dir(i).y * r })

  return (
    <div className={s.markBox}>
    <svg ref={ref} width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} style={{ touchAction: "none" }} role="group" aria-label={`${c.name}'s taste`}>
      {/* the axes: hairlines out to a measure of 1, under the rings, so they read from the outline outward */}
      {labels && SPOKES.map((m, i) => {
        const e = at(i, st.R)
        const a = spokeAngle(i)
        const n = { x: -Math.sin(a) * 4, y: Math.cos(a) * 4 }
        return (
          <g key={m} stroke="#fff" strokeOpacity={active === m ? 0.7 : 0.28} strokeWidth={1}>
            <line x1={O.x} y1={O.y} x2={e.x} y2={e.y} />
            <line x1={e.x - n.x} y1={e.y - n.y} x2={e.x + n.x} y2={e.y + n.y} />
          </g>
        )
      })}
      <Rings st={{ ...st, dx: O.x, dy: O.y }} dark />
      {changed && <path d={ringPath(so.segs, so.pivot, 1)} transform={`translate(${O.x} ${O.y})`} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1} strokeDasharray="3 3" />}
      {/* the axes' names, like a technical drawing; the one held says its nudge */}
      {labels &&
        SPOKES.map((m, i) => {
          const a = spokeAngle(i)
          const cos = Math.cos(a), sin = Math.sin(a)
          // the side axes' names sit over their ends, set to the page's margins (beside the ends they'd run off a mark
          // this big; over them they'd sit on the outline); the others just past their ends
          const side = Math.abs(sin) < 0.5
          const e = at(i, st.R)
          const p = side ? { x: cos < 0 ? MARGIN : w - MARGIN, y: e.y } : at(i, st.R + 10)
          const anchor = side ? (cos < 0 ? "start" : "end") : cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"
          const dy = side ? -28 : sin < -0.6 ? -24 : 8
          const word = nudgeWord(m, t[m])
          const lit = active === m || !!word
          const say = active === m ? (word ?? "as roasted") : null
          return (
            <text key={m} x={p.x} y={p.y + dy} textAnchor={anchor} dominantBaseline="hanging">
              <tspan className={s.axisName} fill="#fff" fillOpacity={lit ? 1 : 0.56}>
                {nameOf(m)}
              </tspan>
              {say && (
                <tspan className={s.axisWord} fill="#fff">
                  {` · ${say}`}
                </tspan>
              )}
            </text>
          )
        })}
      {/* the points to pull: the travel shows along the axis while one is held */}
      {onTune &&
        SPOKES.map((m, i) => {
          const base = c.taste[m]
          const r = (x: number) => st.R * (FLOOR + (1 - FLOOR) * Math.max(0.02, Math.min(1, x)))
          const lo = at(i, r(base - SPAN)), hi = at(i, r(base + SPAN))
          const v = t[m] ?? 0
          return (
            <g
              key={m}
              className={s.handle}
              role="slider"
              tabIndex={0}
              aria-label={nameOf(m)}
              aria-valuemin={-1}
              aria-valuemax={1}
              aria-valuenow={v}
              aria-valuetext={nudgeWord(m, v) ?? "as roasted"}
              onKeyDown={keys(m)}
            >
              {active === m && <line x1={lo.x} y1={lo.y} x2={hi.x} y2={hi.y} stroke="#fff" strokeWidth={2} strokeLinecap="round" />}
              <circle cx={pts[i].x} cy={pts[i].y} r={GRAB} fill="transparent" />
              {/* the focus ring only: the point itself is a glass knob over the drawing (below) */}
              <circle className={s.ring} cx={pts[i].x} cy={pts[i].y} r={16} fill="none" stroke="none" />
            </g>
          )
        })}
    </svg>
      {/* the points as glass knobs, the kit's Lit glass (his "make the hit target handles have the glass effects"),
          drawn in HTML so the skin's layers are the same as every key's; they don't take the press (the drawing does) */}
      {onTune &&
        SPOKES.map((m, i) => (
          <span key={m} className={s.knob} data-part="handle" data-on={active === m ? "" : undefined} style={{ left: `${(pts[i].x / w) * 100}%`, top: `${(pts[i].y / h) * 100}%` }} aria-hidden />
        ))}
    </div>
  )
}

/* ---------- the view ---------- */

/** the mark's box: full width, from under the title to over the words, its axes' origin a touch under its middle */
export const TUNE_MARK = { top: 160, w: 402, h: 400, R: 154 }

export function TuneView(ctx: R5Ctx & { held?: AttributeId }) {
  const c = coffeeOf(ctx.order.viewing ?? ctx.order.coffee)
  const [t, setT] = useState<Tune>(ctx.tune[c.id] ?? {})
  const nudge = (m: AttributeId, x: number) => setT((o) => ({ ...o, [m]: x }))
  const before = settingsOf(c, {}, null)
  const after = settingsOf(c, t, null)
  const roasted = isRoasted(t)
  const M = TUNE_MARK
  return (
    <div className={s.page} data-part="tune" data-look={ctx.look}>
      <Back onPress={ctx.back} label={`Back to ${c.name}`} />
      <div className={s.topAt}>
        <Key onPress={() => ctx.go("taste-guide")} className={s.topKey}>
          What it means
        </Key>
      </div>
      <PageTitle>Tune the taste</PageTitle>
      <div className={s.markAt} style={{ top: M.top, width: M.w, height: M.h }}>
        <TuneMark c={c} t={t} onTune={nudge} held={ctx.held} w={M.w} h={M.h} R={M.R} />
      </div>
      <div className={s.tuneText}>
        <Statement c={c} t={t} />
        <div>
          {roasted && <p className={s.detail}>Pull a point out for more of it, in for less</p>}
          <SettingsLine before={before} after={after} lead="Brews at " />
        </div>
      </div>
      <Bar
        label="Save"
        alarm={false}
        onPress={() => {
          ctx.setTune(c.id, { acidity: 0, sweetness: 0, body: 0, bitterness: 0, aroma: 0, ...t })
          ctx.back()
        }}
      >
        <Key onPress={() => setT({})} disabled={roasted}>
          Reset
        </Key>
      </Bar>
    </div>
  )
}
