import type { CSSProperties } from "react"
import type { Bag, BagId } from "../../brew/types"

/**
 * Studio's colour, as Figma holds it: a "studio" collection (the UI: white, one ink in three strengths, the well,
 * the line, the one red) and a "coffee" collection with a mode per coffee (its label, the label's
 * ink, the deeper tone the brew rises in, and the ink that reads on that tone).
 */
export const UI = {
  ground: { hex: "#FFFFFF", job: "the page, sheets, raised white buttons" },
  "ink/1": { hex: "#141414", job: "titles, values, actions, the primary button" },
  "ink/2": { hex: "#6B6B6B", job: "supporting lines, row labels" },
  "ink/3": { hex: "#A3A3A3", job: "disabled and locked; the sizes not picked" },
  well: { hex: "#F1F1F1", job: "tracks, a disabled button, the card offline" },
  line: { hex: "#EBEBEB", job: "hairlines between rows" },
  red: { hex: "#E0242B", job: "low water only: the shortfall, its reason" },
} as const

/** The deeper tone of each label (the brew rising in the card) and the ink that reads on it */
export const DEEP: Record<BagId, { deep: string; ink: string }> = {
  geisha: { deep: "#E6C200", ink: "#141414" },
  hambela: { deep: "#3420B8", ink: "#FFFFFF" },
  pink: { deep: "#C80C6C", ink: "#FFFFFF" },
}

/** A coffee's mode, as CSS variables on whatever wears it */
export const coffeeVars = (bag: Bag): CSSProperties =>
  ({
    "--label": bag.label.colour,
    "--label-ink": bag.label.ink,
    "--deep": DEEP[bag.id].deep,
    "--deep-ink": DEEP[bag.id].ink,
  }) as CSSProperties

/** The text styles (six at most): name, the job, the spec as Figma's text style holds it */
export const TYPE = [
  { id: "title", name: "Title", css: "tTitle", spec: "Inter Semibold 600 · 30/36 · −2%", job: "what the machine is doing; a sheet's title" },
  { id: "name", name: "Name", css: "tName", spec: "Inter Semibold 600 · 24/28 · −1.5%", job: "the coffee on its card; the cups; the taste word" },
  { id: "label", name: "Label", css: "tLabel", spec: "Inter Semibold 600 · 17/22 · −1%", job: "buttons, values, a coffee in a list" },
  { id: "body", name: "Body", css: "tBody", spec: "Inter Regular 400 · 16/22 · 0", job: "supporting lines, roasters, row labels" },
  { id: "caption", name: "Caption", css: "tCaption", spec: "Inter Regular 400 · 13/18 · 0", job: "the preset line, the total, the slider's ends" },
] as const

export const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
export const fmtMl = (ml: number) => (ml < 1000 ? `${ml} ml` : `${(ml / 1000).toLocaleString("en", { maximumFractionDigits: 2 })} L`)
