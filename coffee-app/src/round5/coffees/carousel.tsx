import { motion } from "motion/react"
import type { CSSProperties, ReactNode } from "react"
import type { Coffee } from "../../coffee/types"
import { coffeeOf } from "../data"
import { Bar, Fit, Key, springOr } from "../kit"
import type { R5Ctx } from "../types"
import { CARD, DrawnCard, LibraryCard, ScanCard, SLOT } from "./cards"
import s from "./coffees.module.css"
import { useTrack } from "./track"

/**
 * In focus, his pick: tap the coffee's word in the sentence ("Geisha") and the coffees you have come up under the
 * sheet as a carousel. The card in the middle is full size and light-mode; its neighbours are smaller, solid and
 * faded toward the black (his "They need to be opaque and faded out"). It ends with two cards of its own: Scan a bag,
 * and All coffees (the library). The bar acts on the card in focus: Details and Choose for a coffee, Scan a bag or See
 * all coffees at the end. Tap a neighbour and it springs to the middle; tap the one in the middle and it does what the
 * bar says (a coffee's page opens, as Details does).
 */

/** the carousel's own cards after the coffees; a shot opens on one with order.viewing set to its id */
export const END = { scan: "~scan", library: "~library" } as const
type Slot = { kind: "coffee"; coffee: Coffee } | { kind: "scan" } | { kind: "library" }

/** the bar's word for a coffee, short enough to sit beside Details on one line */
const shortName = (c: Coffee) => (c.name.length > 18 ? c.name.split(" ").slice(0, 2).join(" ") : c.name)

/**
 * Where each card sits for its distance p from the middle (in cards): its scale (84 % beside the focus, the gaps kept
 * at 16) and how far it's faded toward the black (45 % at a neighbour, 70 % at the next)
 */
const poseOf = (p: number) => {
  const a = Math.abs(p)
  const inset = (CARD.w * 0.16) / 2
  const shift = -Math.sign(p) * (a <= 1 ? inset * a : inset + 2 * inset * (a - 1))
  const shade = a <= 1 ? 0.45 * a : Math.min(0.7, 0.45 + 0.25 * (a - 1))
  return { k: 1 - 0.16 * Math.min(1, a), shift, shade }
}

export function Carousel(ctx: R5Ctx) {
  const { order, set, go, still, library } = ctx
  const slots: Slot[] = [...library.map((id) => ({ kind: "coffee" as const, coffee: coffeeOf(id) })), { kind: "scan" }, { kind: "library" }]
  const at = order.viewing ?? order.coffee
  const start = at === END.scan ? slots.length - 2 : at === END.library ? slots.length - 1 : Math.max(0, library.indexOf(at))
  const t = useTrack({ count: slots.length, index: start, slot: SLOT, still })
  const on = slots[t.focus]
  const choose = (c: Coffee) => {
    set({ coffee: c.id, viewing: undefined })
    go("sentence")
  }
  const details = (c: Coffee) => {
    set({ viewing: c.id })
    go("coffee-info")
  }
  // the camera opens as a sheet over this view: viewing on the Scan a bag card says so (it draws this view behind
  // the sheet), and closing the sheet comes back to that card
  const scan = () => {
    set({ viewing: END.scan })
    go("scan")
  }
  const act = (x: Slot) => (x.kind === "coffee" ? details(x.coffee) : x.kind === "scan" ? scan() : go("library"))
  return (
    <>
      <Fit style={{ left: 0, right: 0 }} className={s.block}>
        <Rise still={still}>
          <div ref={t.ref} className={`${s.track} ${s.centred}`} data-part="carousel" data-look="focus" {...t.handlers}>
            {slots.map((x, i) => {
              const p = i - t.pos
              const q = poseOf(p)
              const focused = i === t.focus
              const style: CSSProperties = { transform: `translateX(${q.shift}px) scale(${q.k})`, zIndex: 20 - Math.round(Math.abs(p) * 2) }
              const props = { picked: focused, light: Math.abs(p) < 0.5, raised: focused, shade: q.shade, style, onPress: () => (focused ? act(x) : t.to(i)) }
              return x.kind === "coffee" ? <DrawnCard key={x.coffee.id} coffee={x.coffee} {...props} /> : x.kind === "scan" ? <ScanCard key="scan" {...props} /> : <LibraryCard key="library" {...props} />
            })}
          </div>
        </Rise>
      </Fit>
      {on.kind === "coffee" ? (
        <Bar label={`Choose ${shortName(on.coffee)}`} onPress={() => choose(on.coffee)} alarm={false}>
          <Key onPress={() => details(on.coffee)} label={`About ${on.coffee.name}`}>
            Details
          </Key>
        </Bar>
      ) : on.kind === "scan" ? (
        <Bar label="Scan a bag" onPress={scan} alarm={false} />
      ) : (
        <Bar label="See all coffees" onPress={() => go("library")} alarm={false} />
      )}
    </>
  )
}

/** the track's entrance: up and in, on the kit's spring (none when still) */
function Rise({ still, children }: { still: boolean; children: ReactNode }) {
  return (
    <motion.div initial={still ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={springOr(still)}>
      {children}
    </motion.div>
  )
}
