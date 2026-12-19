import type { ComponentType, ReactNode } from "react"
import type { FrameSpec } from "../directions/types"

/**
 * Round 3: the app in David's own direction (his Figma, "David's Working Space", section 2763:51761). A black phone; a
 * pale top sheet holding the machine and its three controls; below it a sentence you edit word by word ("Make me 2
 * cups of Geisha today at 6:00pm"); Brew and the alarm at the foot. The coffees are drawn as Contour.
 *
 * The app is put together from PARTS, each its own folder and its own looks (src/round3/<part>/). Every part gets the
 * same R3Ctx: the order, the view on show, and a way to another view. The kit (src/round3/kit/) draws his Figma's
 * fixed parts: the phone, the top sheet, the machine, the bar.
 */

/** What's on the phone. Ids are for keeps: the sidebar's screens and the canvas's frames are filed under them */
export type View =
  | "home" // the machine large, Brew and the alarm (his frame 2763:51762)
  | "sentence" // the sheet shorter, the sentence under it (2763:51780)
  | "cups" // the cup count: − and +, then Next
  | "drink" // the drink: the wheel picker (espresso … steamed milk)
  | "coffee" // the coffees: a carousel of Contour cards (2763:51798)
  | "when" // the time: now, or a day and an hour
  | "level-water" // the top sheet open on a control, to set its level
  | "level-coffee"
  | "level-milk"
  | "brewing" // making it
  | "scheduled" // set for later
  | "done" // ready to pour
  | "coffee-info" // one coffee seen big: its Contour with its notes on it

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

/** What every part gets */
export type R3Ctx = {
  view: View
  order: Order
  set: (patch: Partial<Order>) => void
  /** to another view (the sidebar follows) */
  go: (v: View) => void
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

/** A frame of this part on the round-3 canvas: a view, with the order (and progress) it starts from */
export type Shot = { view: View; name: string; order?: Partial<Order>; progress?: number; id?: string }

export type PartId = "sheet" | "sentence" | "coffees" | "drink" | "brewing" | "words"

type PartBase = {
  id: PartId
  /** the pill's label and the canvas row's name */
  name: string
  /** its looks, in order; the first is the default. Ids are for keeps (votes, comments, the pill) */
  looks: Look[]
  /** the views it shoots on the canvas, once per look */
  shots: Shot[]
  /** frames of its own beyond the phones (a component close up, its states side by side): group = a look's label */
  frames?: FrameSpec[]
}

/**
 * The top sheet: always on show, so it draws every view's top (taller on Home, open on a level-* view). It owns the
 * level-* views' bottoms too (`views`, `Bottom`), so a control open in the sheet can use the whole screen
 */
export type SheetPart = PartBase & {
  id: "sheet"
  Sheet: ComponentType<R3Ctx & { machineScreen?: ReactNode }>
  views: View[]
  Bottom: ComponentType<R3Ctx>
}

/** A part that owns the bottom of some views (the words under the sheet, and the bar) */
export type BottomPart = PartBase & {
  id: Exclude<PartId, "sheet">
  /** the views whose bottom it draws */
  views: View[]
  Bottom: ComponentType<R3Ctx>
  /** something to show on the machine's own display while one of its views is on (kit Machine's `screen`) */
  MachineScreen?: ComponentType<R3Ctx>
  /** the looks that draw on the display (all, if left out); in the others the photo's own display shows */
  screenLooks?: string[]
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
  shots?: (Shot & { looks?: Partial<Record<PartId, string>> })[]
}
