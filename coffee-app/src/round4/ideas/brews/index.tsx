import type { IdeaImpl } from "../../types"
import { Sentences } from "./Sentences"
import { Week } from "./Week"

/**
 * Two ideas for "Your brews" (see what brews itself and change it; make a past brew again), beside the pick's list.
 * NOTES.md has each one's idea, its calls and its Figma recipe.
 */
export const sentences: IdeaImpl = {
  label: "Said as sentences",
  note: "Each routine is his sentence, “Weekdays at 7:00am, make me 2 cups of Geisha”, its white words opening the wheel, Off | On under it; what it made lately is quieter sentences, each ending in a key that makes it again",
  noSheet: true,
  Bottom: Sentences,
}
export const week: IdeaImpl = {
  label: "The week",
  note: "Monday to Sunday on one clock, printed on the top sheet like a timetable: each brew a bar at its time in its coffee’s colour; his sentence under it speaks for the one you tap, what’s next until you do",
  noSheet: true,
  Bottom: Week,
}
