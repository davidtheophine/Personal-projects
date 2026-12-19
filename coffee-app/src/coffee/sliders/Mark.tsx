import type { MarkProps } from "../types"
import { Faders } from "./Faders"

/** Sliders: the coffee's mark, the bank of faders (the strongest of the three forms; Scales and Beads are on the board) */
export function Mark(p: MarkProps) {
  return <Faders {...p} />
}
