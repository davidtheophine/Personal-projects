import { useEffect, useState, type CSSProperties } from "react"
import { MotionSpec, Spec } from "../../board/Board"
import type { FrameSpec } from "../../directions/types"
import { THREE } from "../data"
import type { Coffee } from "../types"
import { ringPath, stackOf, type Stack } from "./stack"
import s from "./contour.module.css"

/**
 * How it appears when the scan finds the coffee: the rings open out of the core, core first, each from its own
 * pivot-centred scale of 0 to its place, as a contour map draws itself from the summit down. Then it holds, fades,
 * and the next coffee opens. Only size, position (scaling about the pivot moves a ring) and opacity move.
 */

export const APPEAR = { ring: 520, stagger: 60, hold: 1900, leave: 320, ease: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
const W = 354, H = 260

/** The stack with its offset baked into the paths, so each ring can scale about the pivot in the svg's own space */
function shifted(st: Stack): Stack {
  const m = (q: { x: number; y: number }) => ({ x: q.x + st.dx, y: q.y + st.dy })
  return { ...st, segs: st.segs.map((g) => ({ p0: m(g.p0), c1: m(g.c1), c2: m(g.c2), p1: m(g.p1) })), poly: st.poly.map(m), pivot: m(st.pivot), dx: 0, dy: 0 }
}
const delayOf = (st: Stack, i: number) => (st.scales.length - 1 - i) * APPEAR.stagger
const total = (st: Stack) => delayOf(st, 0) + APPEAR.ring

/** The live loop: the three coffees, each opening out of its core */
function Live({ still }: { still?: boolean }) {
  const [k, setK] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const c = THREE[k % THREE.length]
  const st = shifted(stackOf(c, "hero", W, H))
  useEffect(() => {
    if (still) return
    const show = total(st) + APPEAR.hold
    const a = setTimeout(() => setLeaving(true), show)
    const b = setTimeout(() => {
      setLeaving(false)
      setK((v) => v + 1)
    }, show + APPEAR.leave)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [k, still])
  return (
    <div className={s.live}>
      <svg key={k} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className={leaving ? s.leave : undefined} role="img" aria-label={c.name}>
        {st.scales.map((sc, i) => {
          const style: CSSProperties = { transformOrigin: `${st.pivot.x}px ${st.pivot.y}px`, animationDelay: `${delayOf(st, i)}ms`, animationDuration: `${APPEAR.ring}ms`, animationTimingFunction: APPEAR.ease }
          return <path key={i} d={ringPath(st.segs, st.pivot, sc)} fill={st.steps[i].colour} className={still ? undefined : s.ringIn} style={still ? undefined : style} />
        })}
      </svg>
      <span className={s.liveName}>{c.name}</span>
    </div>
  )
}

/** ease-out, near enough to the cubic-bezier above, for the stills */
const easeOut = (t: number) => 1 - (1 - t) ** 3

/** The appear as stills, at the times under each */
function Stills({ c }: { c: Coffee }) {
  const w = 150, h = 110
  const st = shifted(stackOf(c, "card", w, h))
  const T = total(st)
  const times = [60, 180, 300, 420, 600, T]
  return (
    <div className={s.stills}>
      {times.map((t) => (
        <div key={t} className={s.still}>
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            {st.scales.map((sc, i) => {
              const u = Math.max(0, Math.min(1, (t - delayOf(st, i)) / APPEAR.ring))
              if (u <= 0) return null
              const g = easeOut(u)
              const { x, y } = st.pivot
              return <path key={i} d={ringPath(st.segs, st.pivot, sc)} fill={st.steps[i].colour} opacity={Math.min(1, u / 0.3)} transform={`translate(${x} ${y}) scale(${g}) translate(${-x} ${-y})`} />
            })}
          </svg>
          <span className={s.cap}>{Math.round(t)} ms</span>
        </div>
      ))}
    </div>
  )
}

function MotionFrame() {
  const card = stackOf(THREE[0], "card", 150, 110)
  return (
    <div className={s.motion}>
      <div className={s.motionLive}>
        <MotionSpec
          title="Appears when the scan finds it"
          timing={`each ring ${APPEAR.ring} ms, ${APPEAR.stagger} ms apart, core first · hold ${APPEAR.hold} ms · fade ${APPEAR.leave} ms`}
          easing="ease out, cubic 0.2 0.8 0.2 1"
          figma="Motion: per ring, size 0 → 100 % about the pivot (with its position), opacity 0 → 1 over the first 30 %"
        >
          <Live />
        </MotionSpec>
      </div>
      <div className={s.motionStills}>
        <Stills c={THREE[0]} />
        <div className={s.spec}>
          <Spec>
            <span className="bd-spec-title">Keyframes</span>
            <span>
              {card.scales.length} rings at card size, the last one out at {total(card)} ms
            </span>
            <span>reduced motion: the rings fade in together</span>
          </Spec>
        </div>
      </div>
    </div>
  )
}

export const motionFrame: FrameSpec = { id: "motion", name: "Motion", group: "System", w: 1000, h: 640, fill: "#fff", render: () => <MotionFrame /> }
