import type { IdeaImpl } from "../../types"
import { BeforeAfter } from "./BeforeAfter"
import { SayIt } from "./SayIt"

/**
 * The taste part's key screens, an idea each (BRIEF-7.md; NOTES.md has the calls):
 * - Tune the taste · Say it: the sheet holds the coffee, the sentence under it says the taste you want, on his wheel
 * - Recalibrated · Before and after: the cup you rated as an outline, the next one filled over it, the change in words
 */
export const sayIt: IdeaImpl = {
  label: "Say it",
  note: "The sheet holds the coffee; under it, “Make it a touch brighter and more fragrant”: each phrase turns on his wheel from much more through as roasted to much less, the + adds another; the mark and the machine’s numbers follow",
  Bottom: SayIt,
  noSheet: true,
}
export const beforeAfter: IdeaImpl = {
  label: "Before and after",
  note: "The cup you rated as a dashed outline, the next one’s rings filled over it (live, they settle from one into the other), and the one change in words: “A touch less bitter next time”, “1° cooler and a coarser grind”",
  Bottom: BeforeAfter,
  noSheet: true,
}
