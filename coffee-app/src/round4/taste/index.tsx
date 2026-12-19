import type { ReactNode } from "react"
import type { AttributeId } from "../../coffee/types"
import { Phone, R4 } from "../kit"
import { stillCtx } from "../still"
import type { BottomPart, FlowFrame, Look, R4Ctx, Shot, Tune } from "../types"
import { Guide } from "./Guide"
import { Rate, Rated, RatedScreen } from "./Rate"
import { TuneView } from "./Tune"

/**
 * Taste: the taste check after a cup (rate → rated) and tuning a coffee by taste (taste, taste-guide). His vertical
 * arc is the rating in every look; the looks differ in how it sits, how the change is explained and how you tune.
 * NOTES.md has each look's idea, tokens and Figma recipe.
 */
export const LOOKS: Look[] = [
  {
    id: "shape",
    label: "Pull the shape",
    note: "The arc on the thumb's edge under the question; rated back on the machine as his sentence; tune by pulling the outline's five points",
  },
  {
    id: "rows",
    label: "Rows and reasons",
    note: "The arc on the left with the answer leading beside the pin; rated as the three settings with why; tune with five rows under the mark",
  },
]

function Bottom(ctx: R4Ctx) {
  if (ctx.view === "rate") return <Rate {...ctx} />
  if (ctx.view === "rated") return <Rated {...ctx} />
  if (ctx.view === "taste") return <TuneView {...ctx} />
  return <Guide {...ctx} />
}

const RATINGS = [
  { name: "A touch sour", r: -0.55 },
  { name: "Perfect", r: 0 },
  { name: "Bitter", r: 0.8 },
]
const TUNES: { name: string; coffee: string; tune: Tune }[] = [
  { name: "Geisha, as roasted", coffee: "geisha", tune: {} },
  { name: "Geisha, a touch brighter and more fragrant", coffee: "geisha", tune: { acidity: 0.4, aroma: 0.6 } },
  { name: "Gayo, softer and fuller (dark, on black)", coffee: "gayo", tune: { acidity: -0.6, body: 0.5, bitterness: -0.3 } },
  { name: "Pink Bourbon, every measure nudged", coffee: "pink", tune: { acidity: 0.5, sweetness: 1, body: -0.4, bitterness: -0.8, aroma: 0.3 } },
]

const shots: Shot[] = [
  { view: "rate", name: "At rest", flow: "taste", group: "How was it?", order: { when: null } },
  { view: "rate", id: "rate-pink", name: "8 cups of Pink Bourbon", flow: "taste", group: "How was it?", order: { when: null, coffee: "pink", cups: 8 } },
  ...RATINGS.map((x): Shot => ({ view: "rated", id: `rated-${x.r}`, name: x.name, flow: "taste", group: "Recalibrated", rating: x.r, order: { when: null } })),
  { view: "rated", id: "rated-gayo", name: "Gayo, bitter", flow: "taste", group: "Recalibrated", rating: 0.8, order: { when: null, coffee: "gayo" } },
  ...TUNES.map((x, i): Shot => ({ view: "taste", id: `taste-${i}`, name: x.name, flow: "coffees", group: "Tune the taste", order: { coffee: x.coffee }, tune: { [x.coffee]: x.tune }, from: "coffee-info" })),
  { view: "taste-guide", name: "Geisha", flow: "coffees", group: "What it means", from: "taste" },
  { view: "taste-guide", id: "guide-gayo", name: "Gayo, a dark roast", flow: "coffees", group: "What it means", order: { coffee: "gayo" }, from: "taste" },
]

/* ---------- frames: the held states, which a phone at rest can't show ---------- */

const phone = (node: ReactNode) => <Phone skin="smoked-glass">{node}</Phone>
const HELD = [
  { name: "Held near sour", v: -0.8 },
  { name: "Held near perfect", v: 0.05 },
  { name: "Held near bitter", v: 0.85 },
]
const frames: FlowFrame[] = LOOKS.flatMap((l): FlowFrame[] => [
  ...HELD.map(
    (h): FlowFrame => ({
      id: `taste-${l.id}-held-${h.v}`,
      look: l.id,
      name: h.name,
      group: `How was it? · ${l.label}`,
      flow: "taste",
      w: R4.W,
      h: R4.H,
      radius: R4.radius,
      fill: "#000",
      render: () => phone(<Rate {...stillCtx({ view: "rate", look: l.id, order: { when: null } })} force={{ value: h.v, held: true }} />),
    }),
  ),
  ...(l.id === "shape"
    ? [
        {
          id: `taste-${l.id}-pulling`,
          look: l.id,
          name: "Pulling acidity out",
          group: `Tune the taste · ${l.label}`,
          flow: "coffees" as const,
          w: R4.W,
          h: R4.H,
          radius: R4.radius,
          fill: "#000",
          render: () => phone(<TuneView {...stillCtx({ view: "taste", look: l.id, tune: { geisha: { acidity: 0.7 } } })} held={"acidity" as AttributeId} />),
        },
      ]
    : []),
])

export const part: BottomPart = {
  id: "taste",
  name: "Taste",
  looks: LOOKS,
  views: ["rate", "rated", "taste", "taste-guide"],
  noSheet: ["rate", "taste", "taste-guide"],
  shots,
  frames,
  Bottom,
  MachineScreen: RatedScreen,
  screenLooks: ["shape"],
}
