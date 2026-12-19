import type { CanvasDirection } from "../canvas/rounds"
import type { FrameGroup, FrameSpec } from "../directions/types"
import { part as brewing } from "./brewing"
import { part as coffees } from "./coffees"
import { part as drink } from "./drink"
import { FitContext, Phone, R3, sheetFor } from "./kit"
import { part as sentence } from "./sentence"
import { part as sheet } from "./sheet"
import { useOrder } from "./useOrder"
import { part as words } from "./words"
import { SKINS, skinOf } from "./skins"
import { coffeeOf, coffeeStops, coffeeTone } from "../coffee/data"
import { useCallback, useState, type CSSProperties } from "react"
import type { BottomPart, Order, Part, PartId, R3Ctx, Shot, View } from "./types"

/** Round 3's parts, in the canvas's order (top to bottom) and the pills' order. Ids are for keeps */
export const PARTS: Part[] = [sheet, sentence, drink, coffees, brewing, words]
const BOTTOMS: BottomPart[] = [sentence, drink, coffees, brewing, words]

/** The part that draws a view's bottom (the sheet owns the level-* views) */
export const ownerOf = (v: View): Part => (sheet.views.includes(v) ? sheet : BOTTOMS.find((p) => p.views.includes(v)) ?? sentence)

export type Looks = Partial<Record<PartId, string>>
export const lookOf = (p: Part, looks: Looks) => (p.looks.some((l) => l.id === looks[p.id]) ? looks[p.id]! : p.looks[0].id)

/**
 * The app: the top sheet (always), then the bottom of the part that owns the view. Each part is drawn in its own look.
 */
export function R3App({ view: startView, looks, skin: skinId, order, progress, still = false, onView }: {
  view: View
  looks: Looks
  /** the material (src/round3/skins/); "flat" if left out */
  skin?: string
  order?: Partial<Order>
  progress?: number
  still?: boolean
  onView?: (v: View) => void
}) {
  const st = useOrder({ view: startView, order, progress, still, onView })
  const skin = skinOf(skinId).id
  const [fitH, setFitH] = useState<number | null>(null)
  const report = useCallback((h: number | null) => setFitH(h), [])
  const sheetH = fitH == null ? R3.sheetShort : sheetFor(fitH)
  const base = { skin, sheetH, view: st.view, order: st.order, set: st.set, go: st.go, brew: st.brew, stop: st.stop, progress: st.progress, still }
  const ctx = (p: Part): R3Ctx => ({ ...base, look: lookOf(p, looks) })
  const owner = ownerOf(st.view)
  const Screen = owner.id !== "sheet" && (!owner.screenLooks || owner.screenLooks.includes(lookOf(owner, looks))) ? owner.MachineScreen : undefined
  const S = sheet.Sheet
  const B = owner.Bottom
  return (
    <Phone skin={skin} style={coffeeVars(st.order.coffee)}>
      <FitContext.Provider value={report}>
        <S {...ctx(sheet)} machineScreen={Screen ? <Screen {...ctx(owner)} /> : undefined} />
        <B {...ctx(owner)} />
      </FitContext.Provider>
    </Phone>
  )
}

/**
 * The coffee in the order, as CSS variables on the phone, for a material that takes its colour from the coffee:
 * --coffee-pale / --coffee-mid / --coffee-deep (on black), --coffee-pale-light / --coffee-deep-light (on white), and
 * --coffee-gradient (its whole gradient, lightest to deepest, on black)
 */
export function coffeeVars(id: string): CSSProperties {
  const c = coffeeOf(id)
  const stops = coffeeStops(c, true)
  return {
    "--coffee-pale": coffeeTone(c, 0, true),
    "--coffee-mid": coffeeTone(c, 0.5, true),
    "--coffee-deep": coffeeTone(c, 1, true),
    "--coffee-pale-light": coffeeTone(c, 0),
    "--coffee-deep-light": coffeeTone(c, 1),
    "--coffee-gradient": `linear-gradient(90deg, ${stops.map((x) => `${x.colour} ${(x.at * 100).toFixed(1)}%`).join(", ")})`,
  } as CSSProperties
}

/* ---------- the round-3 canvas: a row per part, a section per look, a phone per shot ---------- */

const phoneFrame = (p: Part, lookId: string, group: string, shot: Part["shots"][number]): FrameSpec => ({
  id: `${lookId}--${shot.id ?? shot.view}`,
  name: shot.name,
  group: group as FrameGroup,
  w: 402,
  h: 874,
  fill: "#000",
  render: () => <R3App still view={shot.view} order={shot.order} progress={shot.progress} looks={{ [p.id]: lookId }} />,
})

export const R3_DIRECTIONS: CanvasDirection[] = PARTS.map((p) => ({
  id: `r3-${p.id}`,
  name: p.name,
  frames: [...p.looks.flatMap((l) => p.shots.map((s) => phoneFrame(p, l.id, l.label, s))), ...(p.frames ?? [])],
}))

/** every look's label, in order, as the canvas's sections (a row shows only its own) */
export const R3_GROUPS: FrameGroup[] = [...new Set(PARTS.flatMap((p) => [...p.looks.map((l) => l.label), ...(p.frames ?? []).map((f) => f.group)]))] as FrameGroup[]

/* ---------- the materials' row: each material over the same few screens, then its own close-ups ---------- */

const SKIN_SHOTS: (Shot & { looks?: Looks })[] = [
  { view: "home", name: "Home" },
  { view: "sentence", name: "The sentence" },
  { view: "cups", name: "Cups" },
  { view: "level-water", name: "Water, as stops", id: "level-named", looks: { sheet: "named" } },
  { view: "coffee", name: "Coffees", looks: { coffees: "field" } },
  { view: "brewing", name: "Brewing", progress: 0.42 },
]
R3_DIRECTIONS.push({
  id: "r3-skin",
  name: "Material",
  frames: SKINS.flatMap((k) => [
    ...(k.shots ?? SKIN_SHOTS).map((sh): FrameSpec => ({
      id: `${k.id}--${sh.id ?? sh.view}`,
      name: sh.name,
      group: k.label as FrameGroup,
      w: 402,
      h: 874,
      fill: "#000",
      render: () => <R3App still view={sh.view} order={sh.order} progress={sh.progress} looks={sh.looks ?? {}} skin={k.id} />,
    })),
    ...(k.frames ?? []),
  ]),
})
R3_GROUPS.push(...SKINS.map((k) => k.label as FrameGroup).filter((g) => !R3_GROUPS.includes(g)))
