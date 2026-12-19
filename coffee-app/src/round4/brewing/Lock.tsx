import { useEffect, useState, type ReactNode } from "react"
import { coffeeTone } from "../../coffee/data"
import { coffeeOf, drinkOf, timeWord } from "../data"
import type { Order, R4Ctx } from "../types"
import { BrewRuler } from "./Ruler"
import { DISPLAY_RINGS, ringsAt, Contour } from "./Screen"
import { CLOCK, clockWord, leftWord, mss, readyWord, stageAt, stageFrac, stageLeft, untilWords, whatWords } from "./stages"
import s from "./lock.module.css"

/**
 * The lock screen while it brews, and when it's ready. A real Live Activity is a card on the lock screen (the island
 * shows it only while you're in another app), drawn by the app's widget extension in SwiftUI: no network, no sensors,
 * no Contour drawn live. It changes by SNAPSHOTS the app (or the machine, through an ActivityKit push) sends when the
 * stage changes; between them only the system's own timer text and timer progress move (Text(timerInterval:),
 * ProgressView(timerInterval:)), so the time left and the ruler's fill run on their own and the stage, its words and
 * the rings step. Animations between snapshots are SwiftUI's, under 2 s.
 *
 * Two ways to show it, by look:
 *   ticket  his round-1 favourite, the ticket: the pale sheet's paper with a perforated stub, the ruler in the
 *           coffee's colours on white (Ruler and Arc)
 *   stages  a dark card that reads like the drum: the stage now and its time, what comes next, a line filling
 *           (Drum)
 */
export type LockKind = "ticket" | "stages"
export const lockKindOf = (look: string): LockKind => (look === "drum" ? "stages" : "ticket")

/** where the lock screen's brew is when it's frozen (canvas, shots): pouring, a little over a third through */
export const LOCK_P = 0.46
type State = "scheduled" | "brewing" | "ready"

/* ---------- the iPhone's lock screen: a plain dark wallpaper, the date and time, the two keys at the foot ---------- */

export function LockScreen({ children, time = clockWord() }: { children: ReactNode; time?: string }) {
  return (
    <div className={s.lock} data-part="lock-screen">
      <div className={s.island} />
      <p className={s.date}>{CLOCK.date}</p>
      <p className={s.time}>{time}</p>
      <div className={s.stack}>{children}</div>
      <span className={s.corner} style={{ left: 46 }} aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z" />
          <path d="M6 6h12" />
          <path d="M12 12v0" />
        </svg>
      </span>
      <span className={s.corner} style={{ right: 46 }} aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
          <circle cx="12" cy="13" r="3" />
        </svg>
      </span>
      <span className={s.home} />
    </div>
  )
}

/* ---------- the Live Activity: a ticket ---------- */

function Mark({ order, count, size, dark }: { order: Order; count: number; size: number; dark: boolean }) {
  if (drinkOf(order.drink).noCoffee) return null
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={`${s.mark} ${dark ? "" : s.markLight}`} aria-hidden>
      <Contour order={order} count={count} outline={count === 0} still box={{ x: 0, y: 0, w: size, h: size }} dark={dark} />
    </svg>
  )
}

export function Ticket({ order, state, p, onPress }: { order: Order; state: State; p: number; onPress?: () => void }) {
  const { now } = stageAt(order, p)
  const w = order.when
  const head = state === "scheduled" && w ? `Starts at ${timeWord(w)}` : state === "ready" ? "Ready to pour" : now.name
  const count = state === "brewing" ? ringsAt(p) : state === "ready" ? DISPLAY_RINGS : 0
  return (
    <button className={s.ticket} onClick={onPress} aria-label={`${head}, ${whatWords(order)}`} data-part="live-activity">
      <span className={s.tMain}>
        <span className={s.tTop}>
          <Mark order={order} count={count} size={44} dark={false} />
          <span className={s.tText}>
            <span className={s.tHead}>{head}</span>
            <span className={s.tSub}>{whatWords(order)}</span>
          </span>
          {state === "brewing" && <span className={s.tFig}>{leftWord(order, p)}</span>}
        </span>
        <BrewRuler order={order} progress={p} mode={state === "brewing" ? "live" : state === "ready" ? "done" : "empty"} w={330} h={22} dark={false} labels={false} />
      </span>
      <span className={s.perf} />
      <span className={s.stub}>
        <span>Ondo, Kitchen</span>
        <span className={s.stubOn}>{state === "scheduled" && w ? `Today, ${untilWords(w)}` : state === "ready" ? `Made at ${readyWord(order)}` : `Ready at ${readyWord(order)}`}</span>
      </span>
    </button>
  )
}

/* ---------- the Live Activity: a dark card, the stages ---------- */

const toneAt = (o: Order) => (x: number) => (drinkOf(o.drink).noCoffee ? "rgba(255,255,255,0.78)" : coffeeTone(coffeeOf(o.coffee), x, true))

export function StagesCard({ order, state, p, onPress }: { order: Order; state: State; p: number; onPress?: () => void }) {
  const { all, at } = stageAt(order, p)
  const st = all[Math.min(at, all.length - 1)]
  const w = order.when
  const tone = toneAt(order)
  const next = state === "scheduled" ? all : all.slice(at + 1)
  const head = state === "scheduled" && w ? `At ${timeWord(w)}` : state === "ready" ? "Ready to pour" : st.name
  const fig = state === "brewing" ? mss(stageLeft(order, st, p)) : state === "scheduled" && w ? untilWords(w).replace("in ", "") : ""
  return (
    <button className={s.card} onClick={onPress} aria-label={`${head}, ${whatWords(order)}`} data-part="live-activity">
      <span className={s.cTop}>
        <span className={s.cHead}>{head}</span>
        {fig && <span className={s.cFig}>{fig}</span>}
      </span>
      <span className={s.cLine}>
        <i style={{ width: `${(state === "ready" ? 1 : state === "brewing" ? stageFrac(st, p) : 0) * 100}%`, background: state === "ready" ? `linear-gradient(90deg, ${tone(0)}, ${tone(1)})` : `linear-gradient(90deg, ${tone(st.a)}, ${tone(st.b)})` }} />
      </span>
      <span className={s.cNext}>{state === "ready" ? `${whatWords(order)}, made at ${readyWord(order)}` : next.length ? `then ${next.map((x) => x.name.toLowerCase()).join(", ")}` : "then ready to pour"}</span>
      <span className={s.cFoot}>
        <span>{whatWords(order)}</span>
        <span className={s.cFootOn}>{state === "brewing" ? `${leftWord(order, p)} left` : "Ondo, Kitchen"}</span>
      </span>
    </button>
  )
}

export function LiveActivity({ kind, ...props }: { kind: LockKind; order: Order; state: State; p: number; onPress?: () => void }) {
  return kind === "stages" ? <StagesCard {...props} /> : <Ticket {...props} />
}

/* ---------- the notification when it's ready ---------- */

/** Ondo's icon: the app's own composition, the pale sheet over black */
export const AppIcon = ({ size = 38 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 38 38" aria-hidden className={s.icon}>
    <rect width="38" height="38" rx="9" fill="#000" />
    <path d="M0 9a9 9 0 0 1 9-9h20a9 9 0 0 1 9 9v12a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8z" fill="#f2f2f2" />
    <rect x="6" y="32" width="26" height="3" rx="1.5" fill="#f1f1f1" />
  </svg>
)

export function Notification({ order, onPress }: { order: Order; onPress?: () => void }) {
  return (
    <button className={s.note} onClick={onPress} data-part="notification">
      <AppIcon />
      <span className={s.nText}>
        <span className={s.nHead}>
          <span>{whatWords(order)} ready to pour</span>
          <span className={s.nTime}>now</span>
        </span>
        <span className={s.nBody}>Pour it while it’s hot, then tell Ondo how it tastes.</span>
      </span>
    </button>
  )
}

/* ---------- the two lock-screen views ---------- */

/** the brew on the lock screen: frozen, at LOCK_P; live, it runs on (as the system's timer would) to Ready */
function useLockProgress(ctx: R4Ctx) {
  const [p, setP] = useState(ctx.progress > 0 ? ctx.progress : LOCK_P)
  useEffect(() => {
    if (ctx.still || ctx.view !== "lock-brewing") return
    const t0 = performance.now() - p * 12000
    let raf = 0
    const tick = (t: number) => {
      const x = Math.min(1, (t - t0) / 12000)
      setP(x)
      if (x >= 1) ctx.go("lock-ready")
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.still, ctx.view])
  return p
}

export function LockViews(ctx: R4Ctx) {
  const p = useLockProgress(ctx)
  const kind = lockKindOf(ctx.look)
  if (ctx.view === "lock-ready")
    return (
      <LockScreen time={readyWord(ctx.order).replace(/[ap]m$/, "")}>
        <Notification order={ctx.order} onPress={() => ctx.go("done")} />
      </LockScreen>
    )
  return (
    <LockScreen>
      <LiveActivity kind={kind} order={ctx.order} state="brewing" p={p} onPress={() => ctx.go("brewing")} />
    </LockScreen>
  )
}

/* ---------- the Dynamic Island, for the frames: compact, minimal, expanded ---------- */

export function Island({ order, p, mode, kind }: { order: Order; p: number; mode: "compact" | "minimal" | "expanded"; kind: LockKind }) {
  const { all, at } = stageAt(order, p)
  const st = all[Math.min(at, all.length - 1)]
  const tone = toneAt(order)
  const milk = drinkOf(order.drink).noCoffee
  if (mode === "minimal")
    return (
      <div className={s.diMin}>
        <svg width="37" height="37" viewBox="0 0 37 37" aria-hidden>
          <circle cx="18.5" cy="18.5" r="12" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
          <circle cx="18.5" cy="18.5" r="12" fill="none" stroke={milk ? "#fff" : tone(p)} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 12 * p} 999`} transform="rotate(-90 18.5 18.5)" />
        </svg>
      </div>
    )
  if (mode === "compact")
    return (
      <div className={s.diCompact}>
        {milk ? <span className={s.diWord}>{st.name}</span> : <Mark order={order} count={ringsAt(p)} size={24} dark />}
        <span className={s.diSensor} />
        <span className={s.diFig}>{leftWord(order, p)}</span>
      </div>
    )
  return (
    <div className={s.diExpanded}>
      <span className={s.diTop}>
        <Mark order={order} count={ringsAt(p)} size={52} dark />
        <span className={s.diText}>
          <span className={s.diHead}>{st.name}</span>
          <span className={s.diSub}>{whatWords(order)}</span>
        </span>
        <span className={s.diBig}>{kind === "stages" ? mss(stageLeft(order, st, p)) : leftWord(order, p)}</span>
      </span>
      {kind === "stages" ? (
        <span className={s.diStages}>
          <span className={s.cLine}>
            <i style={{ width: `${stageFrac(st, p) * 100}%`, background: `linear-gradient(90deg, ${tone(st.a)}, ${tone(st.b)})` }} />
          </span>
          <span className={s.cNext}>{all.slice(at + 1).length ? `then ${all.slice(at + 1).map((x) => x.name.toLowerCase()).join(", ")}` : "then ready to pour"}</span>
        </span>
      ) : (
        <BrewRuler order={order} progress={p} w={322} h={26} labels={false} />
      )}
    </div>
  )
}
