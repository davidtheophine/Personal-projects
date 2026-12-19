/** The coffee, the machine and the brew: shared by every direction, so the comparison is about the look */

export type BagId = "geisha" | "hambela" | "pink"
export type StateId = "ready" | "brewing" | "scheduled" | "water"
/** What the machine is doing now (a state the pill sets, or one the brew ran into) */
export type Phase = "ready" | "brewing" | "done" | "scheduled" | "water"

export type Bag = {
  id: BagId
  /** the coffee's name as the roaster prints it */
  name: string
  roaster: string
  farm: string
  region: string
  country: string
  process: string
  roast: "Light" | "Light-medium" | "Medium"
  variety: string
  altitude: string
  /** tasting notes, the roaster's words */
  notes: string[]
  weightG: number
  /** grams left in the bag */
  leftG: number
  roasted: string
  /** the label's own colour and ink (Poster fields wears it; anyone drawing the bag uses it) */
  label: { colour: string; ink: string; motif: string }
  /** how far the taste calibration has got with this bag */
  dialIn: { word: string; tastings: number }
  /** what the scan set, which the user never has to see */
  recipe: { tempC: number; ratio: string; grind: string; bloomS: number; pulses: number }
}

export type Level = { now: number; capacity: number; unit: "L" | "g"; cups: number; low: boolean }

export type Machine = {
  name: string
  room: string
  water: Level
  beans: Level
  descaleInDays: number
  schedule: { label: string; time: string; cups: number; inText: string }
}

export type Stage = { id: "heat" | "bloom" | "pour" | "drawdown"; label: string; seconds: number }

/** A brew in the prototype: the state it started in, and what it's doing now */
export type Brew = {
  phase: Phase
  /** 0–1 while brewing; 1 when done */
  progress: number
  stage: Stage
  /** "Pour 2 of 4", for a stage with steps */
  stageDetail: string
  secondsLeft: number
  /** "3:41" */
  timeLeft: string
  cups: number
  /** 0 (brighter) – 1 (richer); 0.5 is the bag's dialled-in balance */
  strength: number
  strengthWord: string
  setCups: (n: number) => void
  setStrength: (v: number) => void
  start: () => void
  stop: () => void
  /** the tank is back (a tap on the water level does it in the prototype; the machine's sensor would) */
  refill: () => void
  /** why Brew can't run, or null */
  blocked: string | null
  /** the machine now: the pill's state, with the water the prototype has refilled */
  machine: Machine
}
