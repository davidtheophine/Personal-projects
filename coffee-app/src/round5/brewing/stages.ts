import { brewSeconds, coffeeOf, drinkOf, timeWord, whatWords } from "../data"
import type { DrinkId, Order, When } from "../types"

/**
 * After Brew's words and numbers: what the machine is doing (its stages, per drink), the time left, when it starts,
 * when it's ready.
 *
 * The prototype tells its story at one fixed time of day, so every frame reads the same on the canvas and in the live
 * phone: it's 3:40pm on Thursday, December 17 (CLOCK). This is THE APP'S CLOCK (round 5): "Today at 6:00pm" starts in
 * 2 h 20 min, a brew started now is ready at 3:43pm, the lock screen says 3:40, Your brews' last cup was made today.
 */
export const CLOCK = { h: 15, m: 40, date: "Thursday, December 17" }
const nowMin = CLOCK.h * 60 + CLOCK.m
export const clockWord = () => `${((CLOCK.h + 11) % 12) + 1}:${String(CLOCK.m).padStart(2, "0")}`

/** seconds left on this brew, at its progress (0 → 1) */
export const secondsLeft = (o: Order, progress: number) => Math.max(0, Math.ceil(brewSeconds(o) * (1 - progress)))
/** "1:15", "0:08": minutes and seconds, set in tabular figures */
export const mss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
/** the brew's time left, "1:15" */
export const leftWord = (o: Order, progress: number) => mss(secondsLeft(o, progress))

/** minutes from now until a set time (0 or less: it's already due) */
export const minutesUntil = (w: NonNullable<When>) => (w.day === "tomorrow" ? 1440 : 0) + w.h * 60 + w.m - nowMin
/** "in 2 h 20 min", "in 45 min"; "now" if it's due */
export function untilWords(w: NonNullable<When>) {
  const t = minutesUntil(w)
  if (t <= 0) return "now"
  const h = Math.floor(t / 60)
  const m = t % 60
  return `in ${[h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ")}`
}
/** "Today", "Tomorrow" */
export const dayWord = (w: NonNullable<When>) => (w.day === "today" ? "Today" : "Tomorrow")
/** the line under a scheduled order: "Today, in 2 h 20 min" */
export const startsWords = (w: NonNullable<When>) => `${dayWord(w)}, ${untilWords(w) === "now" ? "starting now" : untilWords(w)}`
/** when a brew started now will be ready: "3:43pm" (to the next minute) */
export function readyWord(o: Order) {
  const t = nowMin + Math.ceil(brewSeconds(o) / 60)
  return timeWord({ day: "today", h: Math.floor(t / 60) % 24, m: t % 60 })
}

/** what's being made, plain: "2 cups of Geisha", "1 latte with Hambela", "1 steamed milk" (data.ts's, his "of -> with":
 * one way of saying an order everywhere) */
export { whatWords }

/* ---------- what the machine is doing: its stages, each a share of the brew ---------- */

/** "500 ml", "2 l" */
const vol = (ml: number) => (ml >= 1000 ? `${Math.round(ml / 100) / 10} l` : `${ml} ml`)

export type Stage = {
  /** the stage, as the statement and the tracker name it ("Blooming") */
  name: string
  share: number
  /** what it means right now, in plain words with the order's own numbers ("30 g of Geisha, medium-fine") */
  doing: (o: Order) => string
}

const water = (o: Order) => vol(o.levels.water * o.cups)
const milk = (o: Order) => vol(o.levels.milk * o.cups)
const grams = (o: Order) => `${o.levels.coffee * o.cups} g of ${coffeeOf(o.coffee).name}`
const temp = (o: Order) => coffeeOf(o.coffee).settings.tempC

const GRIND_DRIP: Stage = { name: "Grinding", share: 0.1, doing: (o) => `${grams(o)}, ${coffeeOf(o.coffee).settings.grind.toLowerCase()}` }
const GRIND_SHOT: Stage = { name: "Grinding", share: 0.12, doing: (o) => `${grams(o)}, fine for espresso` }
const PRE: Stage = { name: "Pre-infusing", share: 0.08, doing: () => "Wetting the coffee at low pressure" }
const EXTRACT = (share: number): Stage => ({ name: "Extracting", share, doing: (o) => `${o.cups} ${o.cups === 1 ? "shot" : "shots"} at 9 bar, ${temp(o)}°` })
const STEAM = (share: number): Stage => ({ name: "Steaming", share, doing: (o) => `${milk(o)} of milk to 65°` })

/** Each drink's stages, in order, as the machine runs them (shares of the whole brew add up to 1) */
const STAGES: Record<DrinkId, Stage[]> = {
  drip: [
    { name: "Heating", share: 0.12, doing: (o) => `${water(o)} of water to ${temp(o)}°` },
    GRIND_DRIP,
    { name: "Blooming", share: 0.18, doing: () => "A little water first, so the grounds open up" },
    { name: "Pouring", share: 0.4, doing: (o) => `${water(o)} over the grounds, in slow circles` },
    { name: "Drawdown", share: 0.2, doing: () => "The last of it dripping through" },
  ],
  espresso: [{ ...GRIND_SHOT, share: 0.2 }, { ...PRE, share: 0.15 }, EXTRACT(0.65)],
  americano: [GRIND_SHOT, PRE, EXTRACT(0.45), { name: "Topping up", share: 0.35, doing: (o) => `${water(o)} of hot water over the shots` }],
  cappuccino: [GRIND_SHOT, PRE, EXTRACT(0.35), STEAM(0.45)],
  latte: [{ ...GRIND_SHOT, share: 0.1 }, PRE, EXTRACT(0.32), STEAM(0.5)],
  milk: [
    { name: "Heating", share: 0.55, doing: (o) => `${milk(o)} of milk to 65°` },
    { name: "Steaming", share: 0.45, doing: () => "Frothing it to a fine foam" },
  ],
}
export type Placed = Stage & { a: number; b: number }
export const stagesOf = (o: Order): Placed[] => {
  let x = 0
  return STAGES[o.drink].map((st) => {
    const a = x
    x += st.share
    return { ...st, a, b: x }
  })
}

/** where the brew is: every stage placed (start and end, 0–1 of the brew), and the index of the one on now (the
 * length once it's done) */
export function stageAt(o: Order, progress: number) {
  const all = stagesOf(o)
  const at = Math.max(0, all.findIndex((st) => progress < st.b - 1e-9))
  return { all, at: progress >= 1 ? all.length : at, now: all[Math.min(progress >= 1 ? all.length - 1 : at, all.length - 1)] }
}
/** seconds left in one stage */
export const stageLeft = (o: Order, st: { a: number; b: number }, progress: number) =>
  Math.max(0, Math.ceil(brewSeconds(o) * (st.b - Math.max(st.a, progress))))
/** how far through its own stage it is (0–1) */
export const stageFrac = (st: { a: number; b: number }, progress: number) => Math.max(0, Math.min(1, (progress - st.a) / (st.b - st.a)))
/** a progress in the middle of a stage, by name (for shots: "Blooming" half done) */
export const midOf = (o: Order, name: string, f = 0.5) => {
  const st = stagesOf(o).find((s) => s.name === name) ?? stagesOf(o)[0]
  return Math.round((st.a + (st.b - st.a) * f) * 1000) / 1000
}

/** the settings a finished brew was made at, for Done's line ("Made at 94°, medium-fine") */
export const madeWords = (o: Order) =>
  drinkOf(o.drink).noCoffee ? "Steamed to 65°" : `Made at ${temp(o)}°, ${o.drink === "drip" ? coffeeOf(o.coffee).settings.grind.toLowerCase() : "ground fine"}`

/** Inter Medium's rough advance, for laying out names before paint (capitals 0.68 em, lower case 0.55, space 0.28) */
export const advance = (text: string, size: number) =>
  [...text].reduce((a, ch) => a + (ch === " " ? 0.28 : ch === "-" ? 0.38 : /[A-Z]/.test(ch) ? 0.68 : 0.55), 0) * size
