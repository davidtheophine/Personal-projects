import type { Direction } from "../types"
import { frames } from "./frames"
import { Phone } from "./Phone"

/** Night console: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: Direction = { id: "night", name: "Night console", idea: "6 a.m., lights off", Phone, frames }
