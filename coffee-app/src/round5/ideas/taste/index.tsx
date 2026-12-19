import type { IdeaImpl } from "../../types"
import { BeforeAfter } from "./BeforeAfter"
import { CirclesSheet, InSentence, OnCircles, SentenceSheet } from "./Recalibrated"

/**
 * Recalibrated (key screen "rated", keys.tsx): the screen after you rate a cup, saying what Ondo changes for next
 * time. Three ideas, the first the pick (NOTES.md has the calls). Say it (Tune the taste) is gone: he voted Tune's
 * Pull the shape, which is now the taste part's only look.
 */
export const beforeAfter: IdeaImpl = {
  label: "Before and after",
  note: "The cup you rated as a dashed outline, the next one's rings filled over it (live, they settle from one into the other), and the change in words: “A touch less sour next time”, “1° hotter and a finer grind”",
  Bottom: BeforeAfter,
  noSheet: true,
}

/** Recalibrated, said as the next sentence: the change woven into what you'll brew next */
export const inSentence: IdeaImpl = {
  label: "In the next sentence",
  note: "Back on the machine, the change said as your next brew in his sentence, only the changed words white: “Next time, 2 cups of Geisha a touch finer and 1° hotter”",
  Sheet: SentenceSheet,
  Bottom: InSentence,
}

/** Recalibrated on the machine's own circles: the controls themselves move to the new settings */
export const onCircles: IdeaImpl = {
  label: "On the circles",
  note: "The sheet's circles become the brew's own settings, Temperature, Grind and Bloom, and turn to the next cup's; the ones that changed are inverted, and one line says why",
  Sheet: CirclesSheet,
  Bottom: OnCircles,
}
