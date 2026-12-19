import { part as brewing } from "./brewing"
import { part as coffees } from "./coffees"
import { beforeAfter, sayIt } from "./ideas/taste"
import { display, rings } from "./ideas/brewing"
import { nearbyCard, sameShape } from "./ideas/first-run"
import { intoSentence } from "./ideas/scan"
import { sentences, week } from "./ideas/brews"
import { yourUsual } from "./ideas/home"
import { part as pairing } from "./pairing"
import { part as settings } from "./settings"
import { part as sheet } from "./sheet"
import { part as taste } from "./taste"
import type { Idea, KeyScreen, Part, View } from "./types"

/** an idea that is a look a part already has */
const fromLook = (p: Part, look: string, label?: string): Idea => {
  const l = p.looks.find((x) => x.id === look)!
  return { id: look, label: label ?? l.label, note: l.note, looks: { [p.id]: look } }
}

/**
 * The key screens (his "not every single screen needs variants, just the key screens in the flows"): the screens that
 * carry the app's ideas, each with distinct ideas, the first the pick (the app as it is). Every other screen is drawn
 * once, in its part's first look. Ids are for keeps (votes, comments, the pills)
 */
export const KEYS: KeyScreen[] = [
  {
    id: "pair",
    name: "Bring it close",
    views: ["pair-near", "pair-found"],
    flow: "first-run",
    shots: ["pair-near", "pair-found", "pair-found-living"],
    ideas: [fromLook(pairing, "machine"), { id: "nearby", ...nearbyCard }, { id: "same-shape", ...sameShape }],
  },
  {
    id: "home",
    name: "Home",
    views: ["home"],
    flow: "home",
    shots: ["home-ready", "home-water", "home-descale"],
    ideas: [fromLook(sheet, "ruler", "Brew says why"), fromLook(sheet, "machine-speaks"), { id: "usual", ...yourUsual }],
  },
  {
    id: "brewing",
    name: "Brewing",
    views: ["brewing", "done"],
    flow: "brew",
    shots: ["drip-blooming", "latte-steaming", "pink-8", "gayo-latte", "done", "done-milk"],
    ideas: [fromLook(brewing, "ruler"), { id: "rings", ...rings }, { id: "display", ...display }],
  },
  {
    id: "rated",
    name: "Recalibrated",
    views: ["rated"],
    flow: "taste",
    shots: ["rated--0.55", "rated-0", "rated-0.8", "rated-gayo"],
    ideas: [fromLook(taste, "shape", "Said on the machine"), fromLook(taste, "rows", "Settings and reasons"), { id: "before-after", ...beforeAfter }],
  },
  {
    id: "tune",
    name: "Tune the taste",
    views: ["taste"],
    flow: "coffees",
    shots: ["taste-0", "taste-1", "taste-2"],
    ideas: [fromLook(taste, "shape"), fromLook(taste, "rows", "Five rows"), { id: "say-it", ...sayIt }],
  },
  {
    id: "brews",
    name: "Your brews",
    views: ["brews"],
    flow: "schedule",
    shots: ["brews", "brews-rated"],
    ideas: [fromLook(brewing, "ruler", "A list"), { id: "sentences", ...sentences }, { id: "week", ...week }],
  },
  {
    id: "found",
    name: "Found it",
    views: ["scan-found"],
    flow: "scan",
    shots: ["scan-found"],
    ideas: [fromLook(coffees, "focus"), fromLook(coffees, "specimens"), { id: "into-sentence", ...intoSentence }],
  },
  {
    id: "settings",
    name: "Settings",
    views: ["settings"],
    flow: "settings",
    shots: ["settings"],
    ideas: [fromLook(settings, "on-sheet"), fromLook(settings, "over-app"), fromLook(settings, "on-black")],
  },
  {
    id: "fill",
    name: "Add water",
    views: ["care-water"],
    flow: "care",
    shots: ["care-water-1", "care-water-5", "care-water-8"],
    ideas: [fromLook(settings, "on-sheet"), fromLook(settings, "over-app"), fromLook(settings, "on-black")],
  },
]

/** the key screen a view belongs to, in the live app */
export const keyOf = (v: View) => KEYS.find((k) => k.views.includes(v))
/** an idea by id (the first, the pick, if it's not one of them) */
export const ideaOf = (k: KeyScreen, id?: string) => k.ideas.find((i) => i.id === id) ?? k.ideas[0]
/** a pick per key screen, by key id (the pills, the live route's ?k-<key>=<idea>) */
export type Ideas = Partial<Record<string, string>>
