import { beforeAfter, inSentence, onCircles } from "./ideas/taste"
import { part as menu } from "./menu"
import { part as sheet } from "./sheet"
import type { Idea, KeyScreen, Part, View } from "./types"

/** an idea that is a look a part already has */
const fromLook = (p: Part, look: string, label?: string): Idea => {
  const l = p.looks.find((x) => x.id === look)!
  return { id: look, label: label ?? l.label, note: l.note, looks: { [p.id]: look } }
}

/**
 * Round 5's key screens: the few still open after his round-4 votes, and the new menu. Everything he voted for is
 * now the app's one design (pairing's card, brewing's ruler, the list of brews, settings over the app…), drawn once.
 * Each key screen's first idea is the pick. Ids are for keeps (votes, comments, the pills)
 */
export const KEYS: KeyScreen[] = [
  {
    id: "menu",
    name: "The menu",
    views: ["menu"],
    flow: "menu",
    shots: ["menu", "menu-water"],
    // just the pages: his "Just drop the other variances out… Let's use just the pages" (Pages that say how it is and
    // The machine at the head are gone)
    ideas: [fromLook(menu, "pages")],
  },
  {
    id: "home",
    name: "Home",
    views: ["home", "sentence"],
    flow: "home",
    shots: ["home-ready", "home-water", "home-descale"],
    // the sentence only: his usuals ideas (side by side, cards above) are gone ("I don't want to pursue that anymore")
    ideas: [fromLook(sheet, "ruler", "The sentence")],
  },
  {
    id: "rated",
    name: "Recalibrated",
    views: ["rated"],
    flow: "taste",
    shots: ["rated--0.55", "rated-0", "rated-0.8", "rated-gayo"],
    ideas: [{ id: "before-after", ...beforeAfter }, { id: "in-sentence", ...inSentence }, { id: "on-circles", ...onCircles }],
  },
]

/** the key screen a view belongs to, in the live app */
export const keyOf = (v: View) => KEYS.find((k) => k.views.includes(v))
/** an idea by id (the first, the pick, if it's not one of them) */
export const ideaOf = (k: KeyScreen, id?: string) => k.ideas.find((i) => i.id === id) ?? k.ideas[0]
/** a pick per key screen, by key id (the pills, the live route's ?k-<key>=<idea>) */
export type Ideas = Partial<Record<string, string>>
