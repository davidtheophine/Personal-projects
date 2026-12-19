import type { IdeaImpl } from "../../types"
import { IntoSentence, NewCoffeeScreen, SheetBack } from "./IntoSentence"

/**
 * An idea for "Found it" (the bag was read: confirm it's right and get to brewing), beside the pick's In focus and
 * Specimens. NOTES.md has the idea, its calls and its Figma recipe.
 */
export const intoSentence: IdeaImpl = {
  label: "Straight into the sentence",
  note: "No page of its own: the top sheet comes back with the machine showing Kiambu AA and its recipe, the sentence already says “Make me 2 cups of Kiambu AA” and Brew is the one action; what it read is a line under it, Not this one goes back to the camera",
  // the scanner draws over the whole phone; this idea brings the sheet back
  noSheet: false,
  Sheet: SheetBack,
  Bottom: IntoSentence,
  MachineScreen: NewCoffeeScreen,
}
