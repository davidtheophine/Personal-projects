import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { Rings } from "../../coffee/contour/Contour"
import { anchors, FLOOR, ringPath, spokeAngle, SPOKES, stackOf } from "../../coffee/contour/stack"
import { ATTRIBUTES } from "../../coffee/data"
import type { AttributeId, Coffee } from "../../coffee/types"
import { Bar, Key } from "../kit"
import { coffeeOf } from "../data"
import type { R4Ctx, Tune } from "../types"
import { clampTune, endsOf, isRoasted, nudgesOf, nudgeWord, settingsOf, SPAN, tunedCoffee } from "./model"
import { SettingsLine } from "./Rate"
import s from "./taste.module.css"

/**
 * Tune the taste: a coffee's five measures nudged toward either end, its Contour following, the machine's settings
 * line following quietly. Save keeps it (ctx.setTune) and goes back; Reset returns it to as roasted; the key at the
 * top right opens what it means. Two looks:
 * - `shape`: pull the outline's five points out (more) or in (less), along hairline axes named like a technical
 *   drawing; the as-roasted outline stays as a dashed line while it's changed
 * - `rows`: the mark above, five rows under it (his coffee page's rows, centred on as roasted), drag a thumb
 */

const nameOf = (id: AttributeId) => ATTRIBUTES.find((a) => a.id === id)!.name

export const Back = ({ onPress, label = "Back" }: { onPress: () => void; label?: string }) => (
  <div className={s.backAt}>
    <Key onPress={onPress} label={label} className={s.back}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
        <path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Key>
  </div>
)

/** "Geisha, a touch brighter and sweeter": the name white, the nudges white, the words between dim */
function Statement({ c, t }: { c: Coffee; t: Tune }) {
  const ws = nudgesOf(t)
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

  const down = (m: AttributeId, i: number) => (e: PointerEvent<SVGGElement>) => {
    if (!onTune || e.button !== 0) return
    const svg = ref.current!
    svg.setPointerCapture(e.pointerId)
    const rc = svg.getBoundingClientRect()
    const sc = Math.min(rc.width / w, rc.height / h) || 1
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
    <svg ref={ref} width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} style={{ touchAction: "none" }} role="group" aria-label={`${c.name}'s taste`}>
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
          const p = at(i, st.R + 10)
          const cos = Math.cos(a), sin = Math.sin(a)
          const anchor = cos > 0.3 ? "start" : cos < -0.3 ? "end" : "middle"
          const dy = sin < -0.6 ? -18 : sin > 0.6 ? 6 : -6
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
              onPointerDown={down(m, i)}
              onKeyDown={keys(m)}
            >
              {active === m && <line x1={lo.x} y1={lo.y} x2={hi.x} y2={hi.y} stroke="#fff" strokeWidth={2} strokeLinecap="round" />}
              <circle cx={pts[i].x} cy={pts[i].y} r={22} fill="transparent" />
              <circle className={s.ring} cx={pts[i].x} cy={pts[i].y} r={active === m ? 8 : 6.5} fill="#fff" stroke="#000" strokeOpacity={0.85} strokeWidth={2} />
            </g>
          )
        })}
    </svg>
  )
}

/* ---------- a row: as roasted in the middle, a nudge either way ---------- */

function Row({ m, v, onTune }: { m: AttributeId; v: number; onTune: (m: AttributeId, x: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const on = useRef(false)
  const set = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current!
    const r = el.getBoundingClientRect()
    const sc = r.width / el.offsetWidth || 1
    const x = (e.clientX - r.left) / sc
    onTune(m, clampTune(((x - 14) / (el.offsetWidth - 28)) * 2 - 1))
  }
  const word = nudgeWord(m, v)
  const pos = (x: number) => `calc(14px + (100% - 28px) * ${(x + 1) / 2})`
  const ends = endsOf(m)
  return (
    <div
      className={s.measure}
      role="slider"
      tabIndex={0}
      aria-label={nameOf(m)}
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={v}
      aria-valuetext={word ?? "as roasted"}
      onKeyDown={(e) => {
        const by = { ArrowUp: 0.25, ArrowRight: 0.25, ArrowDown: -0.25, ArrowLeft: -0.25 }[e.key]
        if (!by) return
        e.preventDefault()
        onTune(m, clampTune(v + by))
      }}
    >
      <span className={s.mName}>{nameOf(m)}</span>
      <span className={s.mWord} data-on={word ? true : undefined}>
        {word ? word[0].toUpperCase() + word.slice(1) : `As roasted · ${ends.less} or ${ends.more}`}
      </span>
      <div
        ref={ref}
        className={s.track}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          on.current = true
          set(e)
        }}
        onPointerMove={(e) => on.current && set(e)}
        onPointerUp={() => (on.current = false)}
        onPointerCancel={() => (on.current = false)}
      >
        <i className={s.mid} />
        <i className={s.fill} style={{ left: v < 0 ? pos(v) : "50%", right: v > 0 ? `calc(100% - ${pos(v)})` : "50%" }} />
        <i className={s.thumb} style={{ left: pos(v) }} />
      </div>
    </div>
  )
}

/* ---------- the view ---------- */

export function TuneView(ctx: R4Ctx & { held?: AttributeId }) {
  const c = coffeeOf(ctx.order.viewing ?? ctx.order.coffee)
  const [t, setT] = useState<Tune>(ctx.tune[c.id] ?? {})
  const nudge = (m: AttributeId, x: number) => setT((o) => ({ ...o, [m]: x }))
  const before = settingsOf(c, {}, null)
  const after = settingsOf(c, t, null)
  const shape = ctx.look !== "rows"
  const roasted = isRoasted(t)
  return (
    <div className={s.page} data-part="tune" data-look={ctx.look}>
      <Back onPress={ctx.back} label={`Back to ${c.name}`} />
      <div className={s.topAt}>
        <Key onPress={() => ctx.go("taste-guide")} className={s.topKey}>
          What it means
        </Key>
      </div>
      {shape ? (
        <div className={s.column} data-look="shape">
          <div className={s.grow}>
            <TuneMark c={c} t={t} onTune={nudge} held={ctx.held} w={370} h={360} R={114} />
          </div>
          <div className={s.tuneText}>
            <Statement c={c} t={t} />
            <div>
              {roasted && <p className={s.detail}>Pull a point out for more of it, in for less</p>}
              <SettingsLine before={before} after={after} lead="Brews at " />
            </div>
          </div>
        </div>
      ) : (
        <div className={s.column} data-look="rows">
          <div className={s.grow}>
            <TuneMark c={c} t={t} w={370} h={170} R={80} labels={false} />
          </div>
          <div className={s.tuneText}>
            <h1>
              <span className={s.on}>{c.name}</span>
            </h1>
          </div>
          <div className={s.measures}>
            {ATTRIBUTES.map((a) => (
              <Row key={a.id} m={a.id} v={t[a.id] ?? 0} onTune={nudge} />
            ))}
          </div>
          <SettingsLine before={before} after={after} lead="Brews at " />
        </div>
      )}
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
