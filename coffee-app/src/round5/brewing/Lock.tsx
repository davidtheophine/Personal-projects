import { useEffect, useState, type ReactNode } from "react"
import { coffeeOf, drinkOf, timeWord } from "../data"
import type { Order, R5Ctx } from "../types"
import { toneOf } from "./Bottoms"
import { BrewRuler } from "./Ruler"
import { DISPLAY_RINGS, ringsAt, Contour } from "./Screen"
import { CLOCK, clockWord, leftWord, readyWord, stageAt, whatWords } from "./stages"
import s from "./lock.module.css"

/**
 * The lock screen while it brews, and when it's ready. A real Live Activity is a card on the lock screen (the island
 * shows it only while you're in another app), drawn by the app's widget extension in SwiftUI: no network, no sensors,
 * no Contour drawn live. It changes by SNAPSHOTS the app (or the machine, through an ActivityKit push) sends when the
 * stage changes; between them only the system's own timer text and timer progress move (Text(timerInterval:),
 * ProgressView(timerInterval:)), so the time left and the ruler's fill run on their own and the stage, its words and
 * the rings step. Animations between snapshots are SwiftUI's, under 2 s.
 *
 * Round 5: one design, the Dynamic Island's black ticket he approved, on the island and on the lock screen alike (the
 * paper ticket and the dark stages card are gone, with Drum and Arc).
 */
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

/* ---------- the coffee's mark: its Contour, drawn ring by ring as it brews ---------- */

function Mark({ order, count, size }: { order: Order; count: number; size: number }) {
  if (drinkOf(order.drink).noCoffee) return null
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={s.mark} aria-hidden>
      <Contour order={order} count={count} outline={count === 0} still box={{ x: 0, y: 0, w: size, h: size }} />
    </svg>
  )
}

/** the order under the stage, "2 lattes with Gayo Wet-Hulled": it wraps before the coffee's name, never inside it */
function Sub({ order }: { order: Order }) {
  const d = drinkOf(order.drink)
  const what = whatWords(order)
  if (d.noCoffee) return <span className={s.diSub}>{what}</span>
  const name = coffeeOf(order.coffee).name
  return (
    <span className={s.diSub}>
      {what.slice(0, -name.length)}
      <span className={s.keep}>{name}</span>
    </span>
  )
}

/* ---------- the Live Activity: the island's black ticket, on the lock screen ---------- */

/**
 * The Live Activity on the lock screen, in the design he approved on the Dynamic Island ("Don't use the ticket and
 * use other variant I showed approval for"): black, the coffee's mark, what it's doing over the order ("Pouring / 2
 * cups of Geisha"), the time left big, then the whole brew as the ruler of ticks in the coffee's colours. The same
 * card as the island's expanded view, at the lock screen's width and corners.
 *
 * Scheduled, it says when it starts ("Starts today", 6:00pm) and keeps no ruler (his "No progress tracker when its scheduled"); ready, the
 * ruler all lit (its last state: the notification takes over).
 *
 * Figma: 370 wide, #000, corner 24, padding 18 / 20 / 20; the mark 52; the stage Inter Medium 20/24, the order 15/20
 * white 50 %; the time 34/40 tabular; 16 between the rows; the ruler 330 × 26, no names.
 */
export function LiveActivity({ order, state, p, onPress }: { order: Order; state: State; p: number; onPress?: () => void }) {
  const { now } = stageAt(order, p)
  const w = order.when
  const head = state === "scheduled" && w ? `Starts ${w.day}` : state === "ready" ? "Ready to pour" : now.name
  // a time of day: the figure big, its am/pm small, so it never crowds the words beside it
  const clock = (t: string) => (
    <>
      {t.slice(0, -2)}
      <span className={s.diUnit}>{t.slice(-2)}</span>
    </>
  )
  const big = state === "scheduled" && w ? clock(timeWord(w)) : state === "ready" ? clock(readyWord(order)) : leftWord(order, p)
  const bigWords = state === "scheduled" && w ? timeWord(w) : state === "ready" ? readyWord(order) : leftWord(order, p)
  const count = state === "brewing" ? ringsAt(p) : state === "ready" ? DISPLAY_RINGS : 0
  return (
    <button className={s.activity} onClick={onPress} aria-label={`${head}, ${whatWords(order)}, ${bigWords}`} data-part="live-activity">
      <span className={s.diTop}>
        <Mark order={order} count={count} size={52} />
        <span className={s.diText}>
          <span className={s.diHead}>{head}</span>
          <Sub order={order} />
        </span>
        <span className={s.diBig}>{big}</span>
      </span>
      {state !== "scheduled" && <BrewRuler order={order} progress={p} mode={state === "ready" ? "done" : "live"} w={330} h={26} labels={false} />}
    </button>
  )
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
function useLockProgress(ctx: R5Ctx) {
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

export function LockViews(ctx: R5Ctx) {
  const p = useLockProgress(ctx)
  if (ctx.view === "lock-ready")
    return (
      <LockScreen time={readyWord(ctx.order).replace(/[ap]m$/, "")}>
        <Notification order={ctx.order} onPress={() => ctx.go("done")} />
      </LockScreen>
    )
  return (
    <LockScreen>
      <LiveActivity order={ctx.order} state="brewing" p={p} onPress={() => ctx.go("brewing")} />
    </LockScreen>
  )
}

/* ---------- the Dynamic Island, for the frames: compact, minimal, expanded ---------- */

export function Island({ order, p, mode }: { order: Order; p: number; mode: "compact" | "minimal" | "expanded" }) {
  const { all, at } = stageAt(order, p)
  const st = all[Math.min(at, all.length - 1)]
  const milk = drinkOf(order.drink).noCoffee
  if (mode === "minimal")
    return (
      <div className={s.diMin}>
        <svg width="37" height="37" viewBox="0 0 37 37" aria-hidden>
          <circle cx="18.5" cy="18.5" r="12" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
          <circle cx="18.5" cy="18.5" r="12" fill="none" stroke={milk ? "#fff" : toneOf(order)(p)} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 12 * p} 999`} transform="rotate(-90 18.5 18.5)" />
        </svg>
      </div>
    )
  if (mode === "compact")
    return (
      <div className={s.diCompact}>
        {milk ? <span className={s.diWord}>{st.name}</span> : <Mark order={order} count={ringsAt(p)} size={24} />}
        <span className={s.diSensor} />
        <span className={s.diFig}>{leftWord(order, p)}</span>
      </div>
    )
  return (
    <div className={s.diExpanded}>
      <span className={s.diTop}>
        <Mark order={order} count={ringsAt(p)} size={52} />
        <span className={s.diText}>
          <span className={s.diHead}>{st.name}</span>
          <Sub order={order} />
        </span>
        <span className={s.diBig}>{leftWord(order, p)}</span>
      </span>
      <BrewRuler order={order} progress={p} w={322} h={26} labels={false} />
    </div>
  )
}
