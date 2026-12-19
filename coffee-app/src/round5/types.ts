import type { ComponentType, ReactNode } from "react"
import type { FrameSpec } from "../directions/types"

/**
 * Round 4: the whole app, every flow, in the looks he picked from round 3 (BRIEF-6.md). His Figma's system (David's
 * Working Space, section 2763:51761): a black phone; a pale top sheet holding the machine and its three controls; a
 * sentence you edit word by word ("Make me 2 cups of Geisha today at 6:00pm"); Brew and the alarm at the foot. The
 * coffees are drawn as Contour; the material is Smoked glass.
 *
 * The app is put together from PARTS, each its own folder (src/round5/<part>/) owning some views. Every part gets the
 * same R5Ctx: the order, the machine, the view on show, and ways to another view. The kit (src/round5/kit/) draws his
 * Figma's fixed parts: the phone, the top sheet, the machine, the bar.
 */

/**
 * What's on the phone. Ids are for keeps: the sidebar's screens, the canvas's frames and his comments are filed under
 * them. Each view belongs to one part (its `views`), which draws its bottom (or the whole phone).
 */
export type View =
  /* make: the sheet, the sentence and its editors (part: make = sheet + sentence + drink) */
  | "home" // the machine large, Brew and the alarm (his frame 2763:51762); its states come from the machine
  | "sentence" // the sheet shorter, the sentence under it (2763:51780)
  | "cups" // the cup count, on a wheel
  | "drink" // the drink, on the wheel (and the machine's own display)
  | "when" // now, or a day and a time, on two wheels
  | "level-water" // the top sheet open on a control, to set its level
  | "level-coffee"
  | "level-milk"
  /* brew: making it, ready, scheduled, the brews you keep, the lock screen (part: brewing) */
  | "brewing"
  | "done"
  | "scheduled"
  | "brews"
  | "lock-brewing"
  | "lock-ready"
  /* coffees: the carousel, one coffee, the library, a new bag (part: coffees) */
  | "coffee"
  | "coffee-info"
  | "library"
  | "scan"
  | "scan-reading"
  | "scan-found"
  /* taste: the taste check after a cup, and tuning a coffee by taste (part: taste) */
  | "rate"
  | "rated"
  | "taste"
  | "taste-guide"
  /* first run: pairing the phone with the machine, then setting it up (part: pairing) */
  | "pair-hello"
  | "pair-near"
  | "pair-found"
  | "pair-connected"
  | "setup-fill"
  | "setup-coffee"
  /* the menu: the side sheet Home's menu button opens, to every page (part: menu) */
  | "menu"
  /* settings and care (part: settings; care is the menu's page for the machine's water, beans and descaling) */
  | "care"
  | "settings"
  | "machine"
  | "notifications"
  | "care-water"
  | "care-beans"
  | "descale"
  | "descale-run"
  | "descale-done"

export type DrinkId = "espresso" | "americano" | "cappuccino" | "latte" | "drip" | "milk"
export type Drink = {
  id: DrinkId
  /** its name on the wheel */
  name: string
  /** the sentence's noun, one and many ("cup" / "cups" for drip coffee) */
  one: string
  many: string
  /** a cup's amounts, the controls' starting levels */
  water: number
  coffee: number
  milk: number
  /** no coffee in it (steamed milk): the sentence drops "of Geisha" */
  noCoffee?: boolean
}

export type ControlId = "water" | "coffee" | "milk"
export type Control = {
  id: ControlId
  /** the circle's name */
  name: string
  unit: string
  min: number
  max: number
  step: number
}

/** "now", or a day and a time (24 h) */
export type When = null | { day: "today" | "tomorrow"; h: number; m: number }

export type Order = {
  cups: number
  /** a coffee id from src/coffee/data.ts (COFFEES) */
  coffee: string
  drink: DrinkId
  when: When
  /** the coffee whose page is open (coffee-info), if not the one in the order: looking isn't picking */
  viewing?: string
  /** per cup, as the controls set them (start from the drink's) */
  levels: Record<ControlId, number>
}

/** The machine itself: what's in it and what it needs. Home's states come from this */
export type MachineState = {
  /** its name and room, as paired: "Ondo", "Kitchen" */
  name: string
  room: string
  /** cups of water left in the tank, and of beans in the hopper */
  water: number
  beans: number
  /** brews until it wants descaling (0: due now) */
  descaleIn: number
  /** paired with this phone (the first run turns it on) */
  paired: boolean
}

/** a taste you've asked of a coffee, per measure: −1 (less) … 0 (as roasted) … 1 (more) */
export type Tune = Partial<Record<"acidity" | "sweetness" | "body" | "bitterness" | "aroma", number>>

/** What every part gets */
export type R5Ctx = {
  view: View
  order: Order
  set: (patch: Partial<Order>) => void
  /** to another view (the sidebar follows) */
  go: (v: View) => void
  /** back to the view before this one (a page's back key); to Home if there's none */
  back: () => void
  /** the machine, and a change to it (refilled, descaled, paired) */
  machine: MachineState
  setMachine: (patch: Partial<MachineState>) => void
  /** the last taste check: −1 sour … 0 just right … 1 bitter (null: not rated) */
  rating: number | null
  rate: (x: number | null) => void
  /** the tastes you've asked of each coffee, by coffee id */
  tune: Record<string, Tune>
  setTune: (coffee: string, t: Tune) => void
  /** the coffees you have (the carousel, the library); a scanned bag joins them */
  library: string[]
  addCoffee: (id: string) => void
  /** start it: brewing now, or scheduled if the order has a time */
  brew: () => void
  stop: () => void
  /** 0 → 1 while brewing (frozen frames: as the frame sets it) */
  progress: number
  /** this part's look (its pill), by id */
  look: string
  /**
   * the sheet's height under the sentence right now: it follows the block above the bar (kit Fit: GAP above the bar
   * and GAP below the sheet), his 580 when nothing reports. Place circles with kit circlesFor, the machine machineFor
   */
  sheetH: number
  /** the material over the whole app (the Material pill: src/round3/skins/), by id; "flat" is his Figma */
  skin: string
  /** frozen where it starts (the canvas's frames, screenshots): no timers, no autoplay, no entrance motion */
  still: boolean
}

export type Look = { id: string; label: string; note: string }

/**
 * The canvas's rows: the app's flows, in the order you meet them. Each row's sections are its steps (a shot's
 * `group`), each votable. Ids are for keeps
 */
export type FlowId = "first-run" | "home" | "menu" | "make" | "brew" | "taste" | "schedule" | "coffees" | "scan" | "settings" | "care" | "lock" | "system"
export const FLOWS: { id: FlowId; name: string }[] = [
  { id: "first-run", name: "First run" },
  { id: "home", name: "Home and the machine" },
  { id: "menu", name: "The menu" },
  { id: "make", name: "Make me…" },
  { id: "brew", name: "Brewing" },
  { id: "taste", name: "Taste check" },
  { id: "schedule", name: "Schedule" },
  { id: "coffees", name: "Coffees" },
  { id: "scan", name: "A new bag" },
  { id: "settings", name: "Settings" },
  { id: "care", name: "Care" },
  { id: "lock", name: "Lock screen" },
  { id: "system", name: "Design system" },
]

/**
 * A phone on the round-4 canvas: a view, with the state it starts from. `flow` is its row and `group` its section
 * there (a step of the flow: "Pair", "The sentence"); shots in a group sit in the order the parts list them
 */
export type Shot = {
  view: View
  name: string
  flow: FlowId
  group: string
  id?: string
  order?: Partial<Order>
  machine?: Partial<MachineState>
  progress?: number
  rating?: number | null
  tune?: Record<string, Tune>
  library?: string[]
  /** the view the back key returns to (a page opened from somewhere), if not Home */
  from?: View
  /** the part's looks this shot is taken in (all of them, if left out): a shot that only one variant has */
  looks?: string[]
}

/** A frame of a part's own on the canvas (a component close up, the lock screen): its flow is its row */
export type FlowFrame = FrameSpec & {
  flow: FlowId
  /** the part's look it shows, if it shows one: only the first look's frames are on the canvas */
  look?: string
}

export type PartId = "sheet" | "sentence" | "coffees" | "drink" | "brewing" | "words" | "taste" | "pairing" | "settings" | "menu"

type PartBase = {
  id: PartId
  /** the pill's label and the canvas row's name */
  name: string
  /**
   * its looks: the distinct variants he compares and comments on, in order, the first your recommendation (the
   * default). Each look works in every view the part owns (it reads ctx.look). Ids are for keeps (votes, comments,
   * the pill). One look: no pill, no variant sections
   */
  looks: Look[]
  /** its phones on the canvas, each in a flow's row */
  shots: Shot[]
  /** frames of its own beyond the phones (a component close up, its states side by side, the lock screen) */
  frames?: FlowFrame[]
}

/**
 * The top sheet: always on show, so it draws every view's top (taller on Home, open on a level-* view). It owns the
 * level-* views' bottoms too (`views`, `Bottom`), so a control open in the sheet can use the whole screen
 */
export type SheetPart = PartBase & {
  id: "sheet"
  Sheet: ComponentType<R5Ctx & { machineScreen?: ReactNode }>
  views: View[]
  Bottom: ComponentType<R5Ctx>
}

/** A part that owns the bottom of some views (the words under the sheet, and the bar) */
export type BottomPart = PartBase & {
  id: Exclude<PartId, "sheet">
  /** the views whose bottom it draws */
  views: View[]
  Bottom: ComponentType<R5Ctx>
  /** something to show on the machine's own display while one of its views is on (kit Machine's `screen`) */
  MachineScreen?: ComponentType<R5Ctx>
  /** the looks that draw on the display (all, if left out); in the others the photo's own display shows */
  screenLooks?: string[]
  /** views drawn over the whole phone, with no top sheet under them (a camera, the lock screen) */
  noSheet?: View[]
  /**
   * its own top sheet in its views, instead of the sheet part's (round 5: brewing draws the machine closer, without
   * the circles). Leave it out and the sheet part draws the top
   */
  Sheet?: ComponentType<R5Ctx & { machineScreen?: ReactNode }>
  /** views with no top sheet whose top is pale all the same (a card of the part's own): the status bar goes dark */
  paleTop?: View[]
}

export type Part = SheetPart | BottomPart

/**
 * A material: one design system's surfaces over the whole app. Its CSS restyles the kit's parts by data-part under
 * `[data-skin="<id>"]`; `frames` are its own close-ups for the canvas (the buttons, the keys, a segmented control,
 * elevation), and `shots` the phones it's shown in (the default set if left out)
 */
export type Skin = {
  id: string
  label: string
  note: string
  frames?: FrameSpec[]
}

/* ---------- key screens: the few screens that carry the app's ideas, each with distinct ideas for it ---------- */

/**
 * How one idea draws a key screen. Leave a field out and the app's own is used: no Bottom draws the owner part's
 * bottom (in `looks`, if given), no Sheet the top sheet, no MachineScreen the owner's
 */
export type IdeaImpl = {
  /** the pill's word and the canvas section's name: what it shows, never "Option A" */
  label: string
  /** a line on the idea behind it */
  note: string
  /** draw it with parts' existing looks (by part id): an idea that is a look we already have */
  looks?: Partial<Record<PartId, string>>
  /** its own drawing of the key screen's views, under the sheet (or over the whole phone, with `noSheet`) */
  Bottom?: ComponentType<R5Ctx>
  /** its own top sheet in these views */
  Sheet?: ComponentType<R5Ctx & { machineScreen?: ReactNode }>
  /** what the machine photo's display shows in these views */
  MachineScreen?: ComponentType<R5Ctx>
  /** draw over the whole phone: no top sheet under it */
  noSheet?: boolean
  /** with noSheet, its top is pale all the same: the status bar goes dark */
  paleTop?: boolean
}
export type Idea = IdeaImpl & { id: string }

/**
 * A key screen: on the canvas it gets a section per idea ("Brewing · Rings forming"), each with its ✓ and ✗, its
 * shots in every idea; in the Round 4 tab a pill on its views. Every other screen is drawn once, in its part's first
 * look. The first idea is the pick (the app as it is). Ids are for keeps
 */
export type KeyScreen = {
  id: string
  /** the step's name: the canvas section is "<name> · <idea>" */
  name: string
  /** the views it covers (an idea draws all of them) */
  views: View[]
  /** its row on the canvas */
  flow: FlowId
  /** the shots every idea is shown in, by shot id (a shot's id, or its view when it has none), from the parts' shots */
  shots: string[]
  ideas: Idea[]
}
