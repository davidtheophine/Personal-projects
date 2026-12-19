import { direction as studio } from "./studio"
import { direction as night } from "./night"
import { direction as lens } from "./lens"
import { direction as instrument } from "./instrument"
import type { R2Direction } from "./types"

/** Round 2's directions, in the canvas's order (top to bottom). Ids are for keeps: votes and comments are filed under them */
export const R2_DIRECTIONS: R2Direction[] = [studio, night, lens, instrument]
export const r2Of = (id: string) => R2_DIRECTIONS.find((d) => d.id === id) ?? R2_DIRECTIONS[0]
