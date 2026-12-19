import type { BagId } from "../../brew/types"

/**
 * Now brewing: its variables. The phone is white and true greys; colour belongs to the coffee. Each cover is a Figma
 * variable mode ("cover/geisha", "cover/hambela", "cover/pink"): the player and the bar take a flat tint sampled from
 * its sleeve, never a gradient.
 */
export type Mode = {
  /** the label's own colour, as the roaster prints it */
  label: string
  /** the player's ground: a flat tint sampled from the sleeve, a step deeper so the sleeve's edge reads on it */
  ground: string
  /** the same, as the bar's glass fill (over a background blur) */
  glass: string
  ink: string
  ink2: string
  ink3: string
  track: string
  /** the primary button: the ink as a solid, its glyph in the ground */
  onInk: string
}

export const MODES: Record<BagId, Mode> = {
  geisha: { label: "#F2D649", ground: "#E5C536", glass: "rgb(229 197 54 / 0.84)", ink: "#141414", ink2: "rgb(20 20 20 / 0.66)", ink3: "rgb(20 20 20 / 0.42)", track: "rgb(20 20 20 / 0.14)", onInk: "#E5C536" },
  hambela: { label: "#4B3FD9", ground: "#2F27A6", glass: "rgb(47 39 166 / 0.84)", ink: "#FFFFFF", ink2: "rgb(255 255 255 / 0.72)", ink3: "rgb(255 255 255 / 0.46)", track: "rgb(255 255 255 / 0.2)", onInk: "#2F27A6" },
  pink: { label: "#F0468C", ground: "#DC3A7D", glass: "rgb(220 58 125 / 0.84)", ink: "#141414", ink2: "rgb(20 20 20 / 0.68)", ink3: "rgb(20 20 20 / 0.44)", track: "rgb(20 20 20 / 0.16)", onInk: "#DC3A7D" },
}

/** The neutrals: the speaker itself is black and white */
export const N = {
  ground: "#FFFFFF",
  fill: "#F2F2F2",
  line: "#E6E6E6",
  ink: "#0B0B0C",
  ink2: "#5E5E5E",
  ink3: "#9B9B9B",
  /** the one state hue: something needs you (water, beans) */
  needs: "#D91E3A",
}

/** Where the bar and the player sit, in the phone's points: the morph is one value between the two */
export const G = {
  W: 402,
  H: 874,
  bar: { x: 10, y: 772, w: 382, h: 66, r: 22 },
  thumb: { dx: 11, dy: 11, s: 44, r: 7 },
  bbtn: { s: 48, dr: 9 },
  sheetY: 58,
  cover: { y: 122, s: 264, r: 10 },
  play: { cy: 650, s: 76 },
}

export const SPRING = {
  open: { type: "spring" as const, stiffness: 300, damping: 32, mass: 1 },
  close: { type: "spring" as const, stiffness: 420, damping: 42, mass: 1 },
  press: { type: "spring" as const, stiffness: 600, damping: 35 },
  value: { type: "spring" as const, stiffness: 500, damping: 38 },
  lift: { type: "spring" as const, stiffness: 260, damping: 30 },
}
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)"

/** The queue after a bag: the next two, in order */
export const queueAfter = (id: BagId): BagId[] => (id === "geisha" ? ["hambela", "pink"] : id === "hambela" ? ["pink", "geisha"] : ["geisha", "hambela"])
