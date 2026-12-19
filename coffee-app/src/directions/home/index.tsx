import type { Direction } from "../types"
import { frames } from "./frames"
import { Phone } from "./Phone"

/** Home accessory: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */
export const direction: Direction = { id: "home", name: "Home accessory", idea: "It's part of your house, like your lights", Phone, frames }
