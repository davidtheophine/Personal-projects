import { coffeeOf } from "../coffee/data"
import type { Control, ControlId, Drink, DrinkId, Order, View, When } from "./types"

/** The machine's six drinks, in its own display's order (the photo's screen lists them so) */
export const DRINKS: Drink[] = [
  { id: "espresso", name: "Espresso", one: "espresso", many: "espressos", water: 40, coffee: 18, milk: 0 },
  { id: "americano", name: "Americano", one: "americano", many: "americanos", water: 200, coffee: 18, milk: 0 },
  { id: "cappuccino", name: "Cappuccino", one: "cappuccino", many: "cappuccinos", water: 40, coffee: 18, milk: 120 },
  { id: "latte", name: "Latte", one: "latte", many: "lattes", water: 40, coffee: 18, milk: 200 },
  { id: "drip", name: "Drip coffee", one: "cup", many: "cups", water: 250, coffee: 15, milk: 0 },
  { id: "milk", name: "Steamed milk", one: "steamed milk", many: "steamed milks", water: 0, coffee: 0, milk: 200, noCoffee: true },
]
export const drinkOf = (id: DrinkId) => DRINKS.find((d) => d.id === id) ?? DRINKS[4]

/** The three circles, left to right */
export const CONTROLS: Control[] = [
  { id: "water", name: "Water", unit: "ml", min: 0, max: 400, step: 10 },
  { id: "coffee", name: "Coffee", unit: "g", min: 0, max: 24, step: 1 },
  { id: "milk", name: "Milk", unit: "ml", min: 0, max: 300, step: 10 },
]
export const controlOf = (id: ControlId) => CONTROLS.find((c) => c.id === id)!
export const levelView = (id: ControlId): View => `level-${id}` as View
export const controlOfView = (v: View): ControlId | null => (v.startsWith("level-") ? (v.slice(6) as ControlId) : null)

export const MAX_CUPS = 8

export const levelsOf = (d: DrinkId): Order["levels"] => {
  const x = drinkOf(d)
  return { water: x.water, coffee: x.coffee, milk: x.milk }
}

/** His sentence: "Make me 2 cups of Geisha today at 6:00pm" */
export const START_ORDER: Order = { cups: 2, coffee: "geisha", drink: "drip", when: { day: "today", h: 18, m: 0 }, levels: levelsOf("drip") }

/* ---------- words ---------- */

/** "2 cups", "1 latte", "3 steamed milks" */
export const cupsWords = (o: Order) => `${o.cups} ${o.cups === 1 ? drinkOf(o.drink).one : drinkOf(o.drink).many}`
/** the noun alone: "cups", "latte" */
export const drinkNoun = (o: Order) => (o.cups === 1 ? drinkOf(o.drink).one : drinkOf(o.drink).many)
/** the coffee's short name in the sentence ("Geisha", "Hambela") */
export const coffeeWord = (o: Order) => coffeeOf(o.coffee).name
/** "6:00pm", "7:30am" */
export const timeWord = (w: NonNullable<When>) => `${((w.h + 11) % 12) + 1}:${String(w.m).padStart(2, "0")}${w.h < 12 ? "am" : "pm"}`
/** "today at 6:00pm", "tomorrow at 7:00am", "now" */
export const whenWords = (w: When) => (w ? `${w.day} at ${timeWord(w)}` : "now")
/** the whole sentence, plain: for a label, an aria-label, a notification */
export const sentenceOf = (o: Order) => {
  const d = drinkOf(o.drink)
  return `Make me ${cupsWords(o)}${d.noCoffee ? "" : ` of ${coffeeWord(o)}`} ${whenWords(o.when)}`
}

/** how long a brew of this order takes, in seconds (the brewing view's countdown) */
export const brewSeconds = (o: Order) => Math.round(40 + o.cups * (drinkOf(o.drink).id === "drip" ? 45 : 30))
