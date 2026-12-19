import { brewSeconds, coffeeWord, cupsWords, drinkOf, timeWord } from "../data"
import type { DrinkId, Order, When } from "../types"

/**
 * After Brew's words and numbers: the time left, when it starts, when it's ready, and what the machine is doing.
 *
 * The prototype tells its story at one fixed time of day, so every frame reads the same on the canvas and in the
 * live phone: it's 3:40pm today (CLOCK). "Today at 6:00pm" starts in 2 h 20 min; "tomorrow at 7:00am" in 15 h 20 min.
 */
export const CLOCK = { h: 15, m: 40 }
const nowMin = CLOCK.h * 60 + CLOCK.m

/** seconds left on this brew, at its progress (0 → 1) */
export const secondsLeft = (o: Order, progress: number) => Math.max(0, Math.ceil(brewSeconds(o) * (1 - progress)))
/** "1:15", "0:08": minutes and seconds, set in tabular figures */
export const mss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
/** the brew's time left, "1:15" */
export const leftWord = (o: Order, progress: number) => mss(secondsLeft(o, progress))

/** minutes from now until a set time (0 or less: it's already due) */
export const minutesUntil = (w: NonNullable<When>) => (w.day === "tomorrow" ? 1440 : 0) + w.h * 60 + w.m - nowMin
/** "in 2 h 20 min", "in 45 min", "in 15 h"; "now" if it's due */
export function untilWords(w: NonNullable<When>) {
  const t = minutesUntil(w)
  if (t <= 0) return "now"
  const h = Math.floor(t / 60)
  const m = t % 60
  return `in ${[h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ")}`
}
/** "Today", "Tomorrow" */
export const dayWord = (w: NonNullable<When>) => (w.day === "today" ? "Today" : "Tomorrow")
/** the line under a scheduled order: "Today, in 2 h 20 min", "Tomorrow, in 15 h 20 min" */
export const startsWords = (w: NonNullable<When>) => `${dayWord(w)}, ${untilWords(w) === "now" ? "starting now" : untilWords(w)}`
/** when a brew started now will be ready: "3:43pm" (to the next minute) */
export function readyWord(o: Order) {
  const t = nowMin + Math.ceil(brewSeconds(o) / 60)
  return timeWord({ day: "today", h: Math.floor(t / 60) % 24, m: t % 60 })
}

/** what's being made, plain: "2 cups of Geisha", "1 steamed milk" */
export const whatWords = (o: Order) => `${cupsWords(o)}${drinkOf(o.drink).noCoffee ? "" : ` of ${coffeeWord(o)}`}`

/* ---------- what the machine is doing: its stages, each a share of the brew ---------- */

export type Stage = { name: string; verb: string; share: number }

/** Each drink's stages, in order, as the machine runs them (shares of the whole brew add up to 1) */
const STAGES: Record<DrinkId, Stage[]> = {
  espresso: [
    { name: "Grinding", verb: "Grinding", share: 0.2 },
    { name: "Tamping", verb: "Tamping", share: 0.1 },
    { name: "Extracting", verb: "Pulling", share: 0.7 },
  ],
  americano: [
    { name: "Grinding", verb: "Grinding", share: 0.15 },
    { name: "Extracting", verb: "Pulling", share: 0.45 },
    { name: "Adding water", verb: "Topping up", share: 0.4 },
  ],
  cappuccino: [
    { name: "Grinding", verb: "Grinding", share: 0.15 },
    { name: "Extracting", verb: "Pulling", share: 0.35 },
    { name: "Steaming milk", verb: "Steaming", share: 0.35 },
    { name: "Pouring milk", verb: "Pouring", share: 0.15 },
  ],
  latte: [
    { name: "Grinding", verb: "Grinding", share: 0.15 },
    { name: "Extracting", verb: "Pulling", share: 0.35 },
    { name: "Steaming milk", verb: "Steaming", share: 0.35 },
    { name: "Pouring milk", verb: "Pouring", share: 0.15 },
  ],
  drip: [
    { name: "Grinding", verb: "Grinding", share: 0.1 },
    { name: "Blooming", verb: "Blooming", share: 0.2 },
    { name: "Pouring", verb: "Pouring", share: 0.7 },
  ],
  milk: [
    { name: "Heating", verb: "Heating", share: 0.5 },
    { name: "Frothing", verb: "Frothing", share: 0.35 },
    { name: "Pouring", verb: "Pouring", share: 0.15 },
  ],
}
export const stagesOf = (o: Order) => STAGES[o.drink]

/** where the brew is: the stage on now, and each stage's start and end (0–1 of the brew) */
export function stageAt(o: Order, progress: number) {
  let x = 0
  const all = stagesOf(o).map((st) => {
    const a = x
    x += st.share
    return { ...st, a, b: x }
  })
  const at = Math.max(0, all.findIndex((st) => progress < st.b - 1e-9))
  return { all, at: progress >= 1 ? all.length : at }
}
/** seconds left in one stage */
export const stageLeft = (o: Order, st: { a: number; b: number }, progress: number) =>
  Math.max(0, Math.ceil(brewSeconds(o) * (st.b - Math.max(st.a, progress))))
