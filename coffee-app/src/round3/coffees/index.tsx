import { motion } from "motion/react"
import type { CSSProperties, ReactNode } from "react"
import { COFFEES } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import type { FrameSpec } from "../../directions/types"
import { Bar, Fit, Key, springOr } from "../kit"
import type { BottomPart, R3Ctx } from "../types"
import { CARD, DrawnCard, FieldCard, SLOT } from "./cards"
import s from "./coffees.module.css"
import { useTrack } from "./track"

/**
 * The coffees: tap the coffee's word in the sentence ("Geisha") and a carousel of its cards comes up under the sheet,
 * each the coffee drawn as its Contour. Swipe it (touch, a trackpad, or a mouse drag); it settles on a card.
 *
 * The carousel sits in the kit's Fit, GAP above the bar, so the sheet ends GAP above the cards: 37 above and 37 below,
 * as his sentence frame balances (his 606 left 26 above and 22 below).
 *
 * A pick shows the established way, never a ✓ or a corner icon: his card turns light-mode, a Field tile takes a white
 * stroke, and in the focus looks the big centred card is the one you'd choose. The in-focus looks open the coffee's
 * page with Details beside Choose, or a second tap on the card in focus.
 */
const LOOKS = [
  { id: "focus", label: "In focus", note: "The card in the middle at full size and turned light-mode, the rest smaller; Choose picks it, Details opens it" },
  { id: "cover", label: "Cover flow", note: "The cards turn away into depth either side; the one in front faces you, light-mode and raised" },
  { id: "field-focus", label: "Field in focus", note: "Field's edge-to-edge Contour tiles, the centred one full size with a white stroke, the rest smaller and dimmer" },
  { id: "as-drawn", label: "As drawn", note: "His frame's row from the left edge; the picked card turns into a light-mode card; a tap picks it" },
  { id: "field", label: "Field", note: "Each card a window onto the coffee's rings, its name printed on them; the pick takes a white stroke; a tap picks it" },
] as const
type LookId = (typeof LOOKS)[number]["id"]

/** the bar's word for a coffee, short enough to sit beside Details on one line ("Pink Bourbon") */
const shortName = (c: Coffee) => (c.name.length > 18 ? c.name.split(" ").slice(0, 2).join(" ") : c.name)

const indexOf = (id: string) => Math.max(0, COFFEES.findIndex((c) => c.id === id))

function Carousel(ctx: R3Ctx) {
  const look = ctx.look as LookId
  if (look === "as-drawn" || look === "field") return <Row {...ctx} />
  return <Focus {...ctx} />
}

/** the track's entrance: up and in, on the kit's spring (none when still) */
function Rise({ still, children }: { still: boolean; children: ReactNode }) {
  return (
    <motion.div initial={still ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={springOr(still)}>
      {children}
    </motion.div>
  )
}

/** the carousel's block above the bar: the phone's full width (the track scrolls edge to edge), the cards' height */
function Block({ children }: { children: ReactNode }) {
  return (
    <Fit style={{ left: 0, right: 0 }} className={s.block}>
      {children}
    </Fit>
  )
}

/* ---------- a row from his left edge: As drawn, Field ---------- */

function Row({ order, set, go, brew, still, look }: R3Ctx) {
  const t = useTrack({ count: COFFEES.length, index: indexOf(order.coffee), slot: SLOT, still })
  const pick = (c: Coffee) => {
    set({ coffee: c.id })
    go("sentence")
  }
  return (
    <>
      <Block>
        <Rise still={still}>
          <div ref={t.ref} className={s.track} data-part="carousel" data-look={look} {...t.handlers}>
            {COFFEES.map((c) => {
              const on = c.id === order.coffee
              return look === "field" ? (
                <FieldCard key={c.id} coffee={c} picked={on} ring={on} onPress={() => pick(c)} />
              ) : (
                <DrawnCard key={c.id} coffee={c} picked={on} light={on} onPress={() => pick(c)} />
              )
            })}
          </div>
        </Rise>
      </Block>
      <Bar label="Brew" onPress={brew} onAlarm={() => go("when")} alarmOn={!!order.when} />
    </>
  )
}

/* ---------- the focus looks: centred, the one in the middle is the one you'd choose ---------- */

/**
 * Where each card sits for its distance p from the middle (in cards): its scale, how far it's drawn in toward the
 * middle (so the gaps stay even, or the cards tuck behind), its turn, and how far it steps back into the black
 */
type Pose = { k: number; shift: number; turn: number; dim: number; words?: number }
const along = (p: number, near: number, far: number) => {
  const a = Math.abs(p)
  return -Math.sign(p) * (a <= 1 ? near * a : near + far * (a - 1))
}
const POSES: Record<"focus" | "cover" | "field-focus", (p: number) => Pose> = {
  // flat: neighbours at 84 %, the gaps kept at 16
  focus: (p) => {
    const a = Math.min(1, Math.abs(p))
    const inset = (CARD.w * 0.16) / 2
    return { k: 1 - 0.16 * a, shift: along(p, inset, 2 * inset), turn: 0, dim: 0 }
  },
  // cover flow: neighbours at 86 %, turned 40° away, tucked 44 in, each further one 96 apart (176 − 80)
  cover: (p) => {
    const a = Math.min(1, Math.abs(p))
    // past the first neighbour the cards are edges in the stack: their words fade so they never run into its name
    return { k: 1 - 0.14 * a, shift: along(p, 44, 80), turn: -Math.sign(p) * 40 * a, dim: 0.25 * Math.min(2, Math.abs(p)), words: 1 - Math.max(0, Math.min(1, Math.abs(p) - 1)) }
  },
  // field tiles: neighbours at 80 %, a little dimmer the further they are
  "field-focus": (p) => {
    const a = Math.min(1, Math.abs(p))
    const inset = (CARD.w * 0.2) / 2
    return { k: 1 - 0.2 * a, shift: along(p, inset, 2 * inset), turn: 0, dim: 0.18 * Math.min(2, Math.abs(p)) }
  },
}

function Focus({ order, set, go, still, look }: R3Ctx) {
  const t = useTrack({ count: COFFEES.length, index: indexOf(order.viewing ?? order.coffee), slot: SLOT, still })
  const on = COFFEES[t.focus]
  const pose = POSES[look as keyof typeof POSES] ?? POSES.focus
  const open = (c: Coffee) => {
    set({ viewing: c.id })
    go("coffee-info")
  }
  return (
    <>
      <Block>
        <Rise still={still}>
          <div ref={t.ref} className={`${s.track} ${s.centred}`} data-part="carousel" data-look={look} {...t.handlers}>
            {COFFEES.map((c, i) => {
              const p = i - t.pos
              const q = pose(p)
              const focused = i === t.focus
              const style: CSSProperties = {
                transform: `translateX(${q.shift}px) rotateY(${q.turn}deg) scale(${q.k})`,
                opacity: 1 - q.dim,
                zIndex: 20 - Math.round(Math.abs(p) * 2),
                ["--words" as string]: q.words ?? 1,
              }
              // a tap on a neighbour brings it to the middle; a second tap, on the one in the middle, opens its page
              const press = () => (focused ? open(c) : t.to(i))
              return look === "field-focus" ? (
                <FieldCard key={c.id} coffee={c} picked={focused} ring={focused} style={style} onPress={press} />
              ) : (
                <DrawnCard key={c.id} coffee={c} picked={focused} light={Math.abs(p) < 0.5} raised={focused} style={style} onPress={press} />
              )
            })}
          </div>
        </Rise>
      </Block>
      <Bar
        label={`Choose ${shortName(on)}`}
        onPress={() => {
          set({ coffee: on.id })
          go("sentence")
        }}
        alarm={false}
      >
        <Key onPress={() => open(on)} label={`About ${on.name}`}>
          Details
        </Key>
      </Bar>
    </>
  )
}

/* ---------- the nine, side by side on black: every card of a look, the first picked, for the canvas ---------- */

function Nine({ look }: { look: "as-drawn" | "field" }) {
  return (
    <div className={s.nine}>
      {COFFEES.map((c, i) =>
        look === "field" ? <FieldCard key={c.id} coffee={c} picked={i === 0} ring={i === 0} /> : <DrawnCard key={c.id} coffee={c} picked={i === 0} light={i === 0} />,
      )}
    </div>
  )
}

const NINE_W = 3 * CARD.w + 2 * CARD.gap + 2 * 24
const NINE_H = 3 * CARD.h + 2 * CARD.gap + 2 * 24
const frames: FrameSpec[] = (["as-drawn", "field"] as const).map((id) => ({
  id: `nine-${id}`,
  name: "The nine, on black",
  group: LOOKS.find((l) => l.id === id)!.label,
  w: NINE_W,
  h: NINE_H,
  fill: "#000",
  render: () => <Nine look={id} />,
}))

export const part: BottomPart = {
  id: "coffees",
  name: "Coffees",
  looks: LOOKS.map((l) => ({ ...l })),
  views: ["coffee"],
  shots: [
    { view: "coffee", name: "Geisha" },
    { view: "coffee", name: "Pink Bourbon picked", id: "coffee-pink", order: { coffee: "pink" } },
    { view: "coffee", name: "Gayo picked, the end", id: "coffee-gayo", order: { coffee: "gayo" } },
  ],
  frames,
  Bottom: Carousel,
}
