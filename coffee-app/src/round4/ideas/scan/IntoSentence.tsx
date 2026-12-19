import { motion } from "motion/react"
import { useLayoutEffect, useRef, type ReactNode } from "react"
import { roastOf } from "../../../coffee/data"
import { BuildMark } from "../../coffees/scan"
import { SCANNED, blockOf, coffeeOf } from "../../data"
import { Bar, Fit, Key } from "../../kit"
import { part as sheet } from "../../sheet"
import { TheWords } from "../../sentence/lib"
import type { Order, R4Ctx } from "../../types"
import d from "../../brewing/brewing.module.css"
import s from "./scan.module.css"

/**
 * Straight into the sentence: what the scanner found has no page of its own. The camera gives way to the top sheet
 * (the machine, its display showing the new coffee's Contour and the recipe it set, the circles at its amounts), and
 * the sentence already says "Make me 2 cups of Kiambu AA". Brew is the one action; what it read is a line under the
 * sentence; Not this one goes back to the camera. The coffee joins your coffees and goes into the order as the screen
 * shows, so the sentence's words work at once (the coffee opens the carousel, the clock key schedules it).
 *
 * A bag you've just scanned is one you want to taste now: the order loses any time it had (Brew, not Schedule). Not
 * this one puts the coffee and the time back.
 */

/** the order as this screen shows it: the scanned coffee, now */
const withScanned = (o: Order): Order => ({ ...o, coffee: SCANNED, when: null, viewing: undefined })

export function IntoSentence(ctx: R4Ctx) {
  // what the order was before the bag (for Not this one)
  const was = useRef<{ coffee: string; when: Order["when"] } | null>(null)
  useLayoutEffect(() => {
    if (!was.current) was.current = { coffee: ctx.order.coffee === SCANNED ? "geisha" : ctx.order.coffee, when: ctx.order.when }
    ctx.addCoffee(SCANNED)
    if (ctx.order.coffee !== SCANNED || ctx.order.when || ctx.order.viewing) ctx.set({ coffee: SCANNED, when: null, viewing: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const order = withScanned(ctx.order)
  const c = coffeeOf(SCANNED)
  const block = blockOf(order, ctx.machine)
  const notThis = () => {
    if (was.current) ctx.set({ coffee: was.current.coffee, when: was.current.when })
    ctx.go("scan")
  }
  return (
    <>
      <Fit>
        <TheWords ctx={{ ...ctx, order }} />
        <p className={s.read}>
          Read off the bag: {c.process.toLowerCase()}, {roastOf(c.roast).name.toLowerCase()} roast
          <br />
          <span className={s.set}>
            Set to {c.settings.tempC}° · {c.settings.bloomS} s · {c.settings.grind}
          </span>
        </p>
      </Fit>
      <Bar label={block ? block.reason : "Brew"} disabled={!!block} onPress={ctx.brew} alarm={false}>
        <Key onPress={notThis}>Not this one</Key>
      </Bar>
    </>
  )
}

/* ---------- the top sheet, coming back from the camera ---------- */

/** the camera's ground (the scanner's FEED): live, the sheet arrives under it as it fades */
const FEED = "#141414"

/** The app's own top sheet; live, the camera's dark gives way to it (frozen frames show the sheet as it lands) */
export function SheetBack(props: R4Ctx & { machineScreen?: ReactNode }) {
  const S = sheet.Sheet
  return (
    <>
      <S {...props} />
      {!props.still && (
        <motion.div
          className={s.feed}
          style={{ background: FEED, height: props.sheetH }}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0, transitionEnd: { display: "none" } }}
          transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
          aria-hidden
        />
      )}
    </>
  )
}

/* ---------- the machine's display: the new coffee ---------- */

/** the display's units (brewing/Screen.tsx): 112 × 137, a 12 inset, labels Inter Medium 7 */
const DW = 112
const DH = 137
const X = 12

/**
 * What the machine's display shows: the new coffee's name and roaster at the top, its Contour building ring by ring
 * out of the core (frozen: whole), and the recipe the bag set at the foot
 */
export function NewCoffeeScreen(ctx: R4Ctx) {
  const c = coffeeOf(SCANNED)
  return (
    <svg className={d.display} viewBox={`0 0 ${DW} ${DH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`The machine: ${c.name}, set to its recipe`}>
      <text x={X} y={20} className={d.dLabel}>
        {c.name}
      </text>
      <text x={X} y={29} className={`${d.dLabel} ${d.dDim}`}>
        {c.roaster}
      </text>
      <g transform="translate(10 35)">
        <BuildMark coffee={c} w={DW - 20} h={68} still={ctx.still} />
      </g>
      <text x={X} y={DH - 21} className={d.dLabel}>
        {c.settings.tempC}° · {c.settings.bloomS} s
      </text>
      {/* no tabular figures on a line of words: they widen the hyphen */}
      <text x={X} y={DH - 12} className={`${d.dLabel} ${d.dDim}`} style={{ fontVariantNumeric: "normal" }}>
        {c.settings.grind}
      </text>
    </svg>
  )
}
