import { COFFEES, coffeeOf as coffeeOfAll } from "../coffee/data"
import type { Coffee } from "../coffee/types"
import type { Control, ControlId, Drink, DrinkId, MachineState, Order, View, When } from "./types"

/**
 * The coffees, as round 4 names them: his "for the sake of the prototype pick a shorter name", so Pink Bourbon
 * Thermal Shock is Pink Bourbon everywhere (one line on any card). Always take a coffee from here, never from
 * src/coffee/data.ts directly (its Contour and colours are the same)
 */
const SHORT: Record<string, string> = { pink: "Pink Bourbon" }
const renamed = (c: Coffee): Coffee => (SHORT[c.id] ? { ...c, name: SHORT[c.id] } : c)
export const coffeeOf = (id: string): Coffee => renamed(coffeeOfAll(id))
export const ALL_COFFEES: Coffee[] = COFFEES.map(renamed)
/** the coffees you have to begin with (the carousel, the library); a scanned bag joins them */
export const START_LIBRARY = ["geisha", "hambela", "pink"]
/** the bag the scanner finds in the prototype: one you don't have yet */
export const SCANNED = "kiambu"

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

/**
 * The machine as it starts: paired, with water for 6 cups and beans for 14. No rooms in round 5 (his "let's not do
 * this whole thing of connecting it in different rooms… it just adds complexity"): `room` stays in the type for the
 * old frames, and nothing shows it
 */
export const START_MACHINE: MachineState = { name: "Ondo", room: "", water: 6, beans: 14, descaleIn: 12, paired: true }

/** Home's states, as the canvas and the pills set them (a patch to the machine) */
export const MACHINE_STATES: { id: string; label: string; machine: Partial<MachineState> }[] = [
  { id: "ready", label: "Ready", machine: {} },
  { id: "water", label: "Needs water", machine: { water: 1 } },
  { id: "beans", label: "Low on beans", machine: { beans: 1 } },
  { id: "descale", label: "Descale due", machine: { descaleIn: 0 } },
]

/**
 * Why Brew can't run this order now, in words ("Add water for 2 cups"), or null. Never just a greyed button: the
 * reason is said where Brew is
 */
export function blockOf(o: Order, m: MachineState): { reason: string; fix: View } | null {
  const d = drinkOf(o.drink)
  if (d.water > 0 && m.water < o.cups) return { reason: `Add water for ${o.cups} ${o.cups === 1 ? "cup" : "cups"}`, fix: "care-water" }
  if (!d.noCoffee && m.beans < o.cups) return { reason: `Add beans for ${o.cups} ${o.cups === 1 ? "cup" : "cups"}`, fix: "care-beans" }
  return null
}
/** what the machine wants soon but that doesn't stop a brew (descaling): a word for Home's pill, or null */
export const careOf = (m: MachineState): { word: string; fix: View } | null => (m.descaleIn <= 0 ? { word: "Descale", fix: "descale" } : null)

/** His sentence: "Make me 2 cups of Geisha today at 6:00pm" */
export const START_ORDER: Order = { cups: 2, coffee: "geisha", drink: "drip", when: { day: "today", h: 18, m: 0 }, levels: levelsOf("drip") }

/* ---------- words ---------- */

/** "2 cups", "1 latte", "3 steamed milks" */
export const cupsWords = (o: Pick<Order, "cups" | "drink">) => `${o.cups} ${o.cups === 1 ? drinkOf(o.drink).one : drinkOf(o.drink).many}`
/** the noun alone: "cups", "latte" */
export const drinkNoun = (o: Order) => (o.cups === 1 ? drinkOf(o.drink).one : drinkOf(o.drink).many)
/** the coffee's short name in the sentence ("Geisha", "Hambela") */
export const coffeeWord = (o: Order) => coffeeOf(o.coffee).name
/** "6:00pm", "7:30am" */
export const timeWord = (w: NonNullable<When>) => `${((w.h + 11) % 12) + 1}:${String(w.m).padStart(2, "0")}${w.h < 12 ? "am" : "pm"}`
/** "today at 6:00pm", "tomorrow at 7:00am", "now" */
export const whenWords = (w: When) => (w ? `${w.day} at ${timeWord(w)}` : "now")
/**
 * The word between the drink and the coffee (his round-5 "of -> with", on "1 latte of Geisha"): a drink made from
 * the coffee and something else takes "with" (1 latte with Geisha, 2 americanos with Hambela); cups and espressos are
 * the coffee itself, so they keep "of" (2 cups of Geisha, 1 espresso of Pink Bourbon)
 */
export const ofWord = (d: DrinkId) => (d === "latte" || d === "cappuccino" || d === "americano" ? "with" : "of")
/** "2 cups of Geisha", "1 latte with Geisha", "1 steamed milk" */
export const whatWords = (o: Pick<Order, "cups" | "drink" | "coffee">) =>
  drinkOf(o.drink).noCoffee ? cupsWords(o) : `${cupsWords(o)} ${ofWord(o.drink)} ${coffeeOf(o.coffee).name}`
/** the whole sentence, plain: for a label, an aria-label, a notification */
export const sentenceOf = (o: Order) => `Make me ${whatWords(o)} ${whenWords(o.when)}`

/** how long a brew of this order takes, in seconds (the brewing view's countdown) */
export const brewSeconds = (o: Order) => Math.round(40 + o.cups * (drinkOf(o.drink).id === "drip" ? 45 : 30))
