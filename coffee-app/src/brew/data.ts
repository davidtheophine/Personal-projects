import type { Bag, BagId, Machine, Stage, StateId } from "./types"

/** The working name. One line to change it everywhere */
export const BRAND = { name: "Ondo", machine: "Ondo Brewer", app: "Ondo" }

/**
 * The machine (every direction draws this same product): a grind-and-brew filter machine, upright and symmetric,
 * function-first. A smoked-glass bean hopper (300 g) on top, a clear 1.5 L water tank behind with its level visible
 * from the side, one round front control (press to brew, turn to adjust) with a thin ring lit only for state, the
 * brew basket and a glass carafe (up to 8 cups, 1.2 L) on a flat base. No wordmark, ticks, grilles or screws.
 */
export const MACHINE_FORM = "grind-and-brew, upright column, smoked-glass hopper on top, clear tank behind, one round front control with a state ring, glass carafe on a flat base"

export const BAGS: Record<BagId, Bag> = {
  geisha: {
    id: "geisha",
    name: "Geisha",
    roaster: "Kite Hill Coffee",
    farm: "Finca Las Nubes",
    region: "Boquete",
    country: "Panama",
    process: "Washed",
    roast: "Light",
    variety: "Geisha",
    altitude: "1,750 m",
    notes: ["Jasmine", "Bergamot", "White peach"],
    weightG: 200,
    leftG: 118,
    roasted: "Dec 4",
    label: { colour: "#F2D649", ink: "#141414", motif: "a jasmine flower: five round petals" },
    dialIn: { word: "Dialed in", tastings: 3 },
    recipe: { tempC: 94, ratio: "1:16.5", grind: "Medium-fine", bloomS: 45, pulses: 4 },
  },
  hambela: {
    id: "hambela",
    name: "Hambela Natural",
    roaster: "Northline Roasters",
    farm: "Hambela Wamena",
    region: "Guji",
    country: "Ethiopia",
    process: "Natural",
    roast: "Light-medium",
    variety: "Heirloom",
    altitude: "2,100 m",
    notes: ["Blueberry", "Cacao nib", "Rose"],
    weightG: 250,
    leftG: 204,
    roasted: "Dec 9",
    label: { colour: "#4B3FD9", ink: "#FFFFFF", motif: "a cluster of berries: overlapping circles" },
    dialIn: { word: "Learning", tastings: 1 },
    recipe: { tempC: 92, ratio: "1:15.5", grind: "Medium", bloomS: 40, pulses: 3 },
  },
  pink: {
    id: "pink",
    name: "Pink Bourbon Thermal Shock",
    roaster: "Low Tide Coffee",
    farm: "El Paraíso",
    region: "Huila",
    country: "Colombia",
    process: "Anaerobic natural",
    roast: "Light",
    variety: "Pink Bourbon",
    altitude: "1,800 m",
    notes: ["Strawberry", "Hibiscus", "Cane sugar"],
    weightG: 150,
    leftG: 150,
    roasted: "Dec 11",
    label: { colour: "#F0468C", ink: "#141414", motif: "a hibiscus: a wide five-petal star" },
    dialIn: { word: "New bag", tastings: 0 },
    recipe: { tempC: 93, ratio: "1:16", grind: "Medium-fine", bloomS: 50, pulses: 4 },
  },
}
export const BAG_ORDER: BagId[] = ["geisha", "hambela", "pink"]

const water = (now: number) => ({ now, capacity: 1.5, unit: "L" as const, cups: Math.floor(now / 0.25), low: now < 0.5 })
const beans = (now: number) => ({ now, capacity: 300, unit: "g" as const, cups: Math.floor(now / 15), low: now < 30 })

const BASE: Machine = {
  name: "Ondo",
  room: "Kitchen",
  water: water(1.1),
  beans: beans(96),
  descaleInDays: 12,
  schedule: { label: "Tomorrow", time: "7:00", cups: 2, inText: "in 9 h 12 min" },
}

/** The machine in each state the State pill sets */
export const MACHINE: Record<StateId, Machine> = {
  ready: BASE,
  brewing: { ...BASE, water: water(0.6) },
  scheduled: BASE,
  water: { ...BASE, water: water(0.2) },
}

export const STATES: { id: StateId; label: string }[] = [
  { id: "ready", label: "Ready" },
  { id: "brewing", label: "Brewing" },
  { id: "scheduled", label: "Scheduled" },
  { id: "water", label: "Needs water" },
]

/** A brew's stages, in real seconds (the prototype runs them faster: SPEED) */
export const STAGES: Stage[] = [
  { id: "heat", label: "Heating", seconds: 25 },
  { id: "bloom", label: "Blooming", seconds: 45 },
  { id: "pour", label: "Pouring", seconds: 180 },
  { id: "drawdown", label: "Drawing down", seconds: 40 },
]
/** How much faster than life the prototype brews */
export const SPEED = 12
/** Where the Brewing state starts: part-way into the pours, so a still shows a brew in progress */
export const BREWING_STARTS_AT = 0.42

/** The taste words along Brighter ↔ Richer */
export const strengthWord = (v: number) => (v < 0.2 ? "Brighter" : v < 0.4 ? "A touch brighter" : v <= 0.6 ? "Balanced" : v <= 0.8 ? "A touch richer" : "Richer")
