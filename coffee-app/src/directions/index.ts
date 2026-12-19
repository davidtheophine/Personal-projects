import { direction as objects } from "./objects"
import { direction as home } from "./home"
import { direction as instrument } from "./instrument"
import { direction as number } from "./number"
import { direction as poster } from "./poster"
import { direction as night } from "./night"
import { direction as print } from "./print"
import { direction as player } from "./player"
import { direction as liquid } from "./liquid"
import { direction as bold } from "./bold"
import type { Direction } from "./types"

/** Every direction, in the canvas's order (top to bottom). Ids are for keeps: the votes and comments are filed under them */
export const DIRECTIONS: Direction[] = [objects, home, instrument, number, poster, night, print, player, liquid, bold]
export const directionOf = (id: string) => DIRECTIONS.find((d) => d.id === id) ?? DIRECTIONS[0]
