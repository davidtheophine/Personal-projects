import { coffeeOf, cupsWords, drinkOf, levelsOf, timeWord } from "../../data"
import { CLOCK } from "../../brewing/stages"
import type { DrinkId, Order, R4Ctx } from "../../types"

/**
 * What both ideas for "Your brews" show: the routines the machine keeps (the pick's two, so the ideas compare on the
 * same content) and the brews it made this week (the pick's recent ones, plus the routine's earlier mornings).
 *
 * The prototype's clock is the brewing part's: 3:40pm on Thursday, December 17 (brewing/stages.ts CLOCK). The week is
 * Monday to Sunday, so today sits in its middle: three days made, three to come.
 */

/** minutes since midnight, now */
export const NOW = CLOCK.h * 60 + CLOCK.m
/** the week, Monday first; today is Thursday */
export const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
export const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
export const TODAY = 3
/** the dates of this week (Thursday is the 17th) */
export const DATES = WEEK.map((_, i) => 17 - TODAY + i)

/** which days a routine runs on: a word for the sentence and the wheel, and its days of the week */
export type DaysId = "every" | "weekdays" | "weekends" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"
export const DAYS: { id: DaysId; word: string; on: number[] }[] = [
  { id: "every", word: "Every day", on: [0, 1, 2, 3, 4, 5, 6] },
  { id: "weekdays", word: "Weekdays", on: [0, 1, 2, 3, 4] },
  { id: "weekends", word: "Weekends", on: [5, 6] },
  { id: "mon", word: "Mondays", on: [0] },
  { id: "tue", word: "Tuesdays", on: [1] },
  { id: "wed", word: "Wednesdays", on: [2] },
  { id: "thu", word: "Thursdays", on: [3] },
  { id: "fri", word: "Fridays", on: [4] },
  { id: "sat", word: "Saturdays", on: [5] },
  { id: "sun", word: "Sundays", on: [6] },
]
export const daysOf = (id: DaysId) => DAYS.find((d) => d.id === id) ?? DAYS[0]

/** the times a routine can run at: every half hour from 6:00am to 9:00pm (the week's clock) */
export const DAY_START = 6 * 60
export const DAY_END = 21 * 60
export const TIMES: number[] = Array.from({ length: (DAY_END - DAY_START) / 30 + 1 }, (_, i) => DAY_START + i * 30)
export const clock = (t: number) => timeWord({ day: "today", h: Math.floor(t / 60) % 24, m: t % 60 })

export type Routine = { id: string; days: DaysId; t: number; coffee: string; drink: DrinkId; cups: number; on: boolean }
export const ROUTINES: Routine[] = [
  { id: "weekdays", days: "weekdays", t: 7 * 60, coffee: "geisha", drink: "drip", cups: 2, on: true },
  { id: "saturdays", days: "sat", t: 9 * 60 + 30, coffee: "hambela", drink: "latte", cups: 1, on: false },
]
/** a new routine: every day at 8:00am, the order you have now */
export const newRoutine = (o: Order, n: number): Routine => ({ id: `new-${n}`, days: "every", t: 8 * 60, coffee: o.coffee, drink: o.drink, cups: o.cups, on: true })

/** a brew it made: the day (0 Monday … 6 Sunday; −1 is last Sunday) and the time */
export type Made = { day: number; t: number; coffee: string; drink: DrinkId; cups: number; rating: number | null; routine?: string }
const PAST: Made[] = [
  { day: TODAY, t: 7 * 60, coffee: "geisha", drink: "drip", cups: 2, rating: 0, routine: "weekdays" },
  { day: TODAY - 1, t: 14 * 60 + 15, coffee: "pink", drink: "espresso", cups: 1, rating: -0.6 },
  { day: TODAY - 1, t: 7 * 60, coffee: "hambela", drink: "latte", cups: 1, rating: 0.3 },
  { day: TODAY - 2, t: 7 * 60, coffee: "geisha", drink: "drip", cups: 2, rating: null, routine: "weekdays" },
  { day: TODAY - 3, t: 7 * 60, coffee: "geisha", drink: "drip", cups: 2, rating: 0, routine: "weekdays" },
  { day: -1, t: 10 * 60 + 30, coffee: "gayo", drink: "drip", cups: 4, rating: null },
]
/** everything it made, newest first; after a taste check the cup you rated tops it (made an hour ago, 2:40pm) */
export function madeOf(ctx: R4Ctx): Made[] {
  if (ctx.rating == null) return PAST
  const o = ctx.order
  return [{ day: TODAY, t: NOW - 60, coffee: o.coffee, drink: o.drink, cups: o.cups, rating: ctx.rating }, ...PAST]
}

/** how you rated it, in words: −1 sour … 0 just right … 1 bitter */
export const ratingWord = (r: number | null) =>
  r == null ? "not rated" : Math.abs(r) < 0.2 ? "just right" : r < -0.5 ? "sour" : r < 0 ? "a touch sour" : r > 0.5 ? "bitter" : "a touch bitter"

/** "today", "yesterday", "on Sunday" */
export const dayWord = (day: number, on = true) => {
  const d = day - TODAY
  if (d === 0) return "today"
  if (d === -1) return "yesterday"
  if (d === 1) return "tomorrow"
  const name = WEEK[(day + 7) % 7]
  return on ? `on ${name}` : name
}

/** the order a brew or routine makes (now), for the sentence */
export const orderOf = (b: { coffee: string; drink: DrinkId; cups: number }): Order => ({ cups: b.cups, coffee: b.coffee, drink: b.drink, when: null, levels: levelsOf(b.drink) })
/** "2 cups of Geisha", "3 steamed milks" */
export const whatOf = (b: { coffee: string; drink: DrinkId; cups: number }) =>
  drinkOf(b.drink).noCoffee ? cupsWords(orderOf(b)) : `${cupsWords(orderOf(b))} of ${coffeeOf(b.coffee).name}`
export const nounOf = (b: { drink: DrinkId; cups: number }) => (b.cups === 1 ? drinkOf(b.drink).one : drinkOf(b.drink).many)

/** the routine's next run from now, within a week: the day (0 Monday … 13) and its time; null if it's off */
export function nextOf(r: Routine): { day: number; t: number } | null {
  if (!r.on) return null
  const on = daysOf(r.days).on
  for (let d = 0; d <= 7; d++) {
    const day = TODAY + d
    if (on.includes(day % 7) && (d > 0 || r.t > NOW)) return { day, t: r.t }
  }
  return null
}
/** "tomorrow at 7:00am", "Saturday at 9:30am", "today at 6:00pm" */
export const nextWords = (n: { day: number; t: number }) => `${dayWord(n.day, false)} at ${clock(n.t)}`
/** the routine that brews next */
export function soonest(rs: Routine[]) {
  let best: { r: Routine; n: { day: number; t: number } } | null = null
  for (const r of rs) {
    const n = nextOf(r)
    if (n && (!best || n.day * 1440 + n.t < best.n.day * 1440 + best.n.t)) best = { r, n }
  }
  return best
}
/** the days of this week a routine will still brew on (after now) */
export const comingDays = (r: Routine) => daysOf(r.days).on.filter((d) => d > TODAY || (d === TODAY && r.t > NOW))

/** the words a routine's sentence can change: each opens the wheel */
export type Field = "days" | "time" | "cups" | "drink" | "coffee"
