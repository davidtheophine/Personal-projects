import { motion } from "motion/react"
import { useEffect, useRef, type CSSProperties } from "react"
import { ringPath, stackOf, type Stack } from "../../coffee/contour/stack"
import { roastOf, settingsLine } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import { SCANNED, coffeeOf } from "../data"
import { Bar, ChevronLeft, Fit, FitContext, Key, R5, Sentence, sheetFor, springOr } from "../kit"
import { part as sheet } from "../sheet"
import type { R5Ctx } from "../types"
import { CARD, Viewfinder } from "./cards"
import { Carousel, END } from "./carousel"
import s from "./coffees.module.css"
import { Library } from "./library"
import { CloseKey } from "./page"

/**
 * A new bag, on a sheet over the app (his "this should be on a sheet"): the camera (scan), reading its label
 * (scan-reading), and what it read (scan-found). iOS's page sheet: the page you opened it from is set back behind it
 * (smaller, its corners rounder, dimmed) with its top edge showing over the sheet, and the sheet comes up from the
 * foot with rounded top corners, a grabber and a close key. Its top is the camera, in the top sheet's shape; the
 * sentence and the bar sit under it on black, as on every screen.
 *
 * What's behind is the page that opened it: the library (its Scan a new bag), or the carousel under the sentence (its
 * Scan a bag card, which sets order.viewing to END.scan, so a frozen frame knows it too).
 *
 * Found it keeps In focus: the Contour builds where the bag was, the name and what it read under it. Its bar: Brew it
 * (a Key: into the sentence, "Make me 2 cups of Kiambu AA") and Add to my coffees (back to the page behind, the bag
 * among your coffees).
 *
 * No photo, no glow: the camera is a plain dark ground with a viewfinder, the bag at most a flat rounded rectangle.
 */

/** the camera's ground: a plain neutral dark, a step off the black so the feed reads as a surface */
const FEED = "#141414"
/** reading takes this long before it shows what it found (live only; frozen frames never move on) */
const READ_MS = 1800
/**
 * The sheet and what's behind it (iOS's page sheet): the page behind set back to 93 %, its top 56 down (just under
 * the status bar's words); the sheet's top 12 under that, so the page behind shows as a dimmed edge over it
 */
export const SHEET = { top: 68, radius: 40, behindTop: 56, behindScale: 0.93, dim: 0.45 }

export function Scan(ctx: R5Ctx) {
  const { view, go, back, still, order, set } = ctx
  /** the page behind the sheet: the carousel if its Scan a bag card opened it, else the library */
  const over = order.viewing === END.scan ? "coffee" : "library"
  // how many of the sheet's views are on the back trail (this one included): closing pops them all
  const depth = useRef(1)
  const step = (v: "scan" | "scan-reading" | "scan-found") => {
    depth.current++
    go(v)
  }
  const pop = () => {
    depth.current = Math.max(1, depth.current - 1)
    back()
  }
  const close = () => {
    const n = depth.current
    depth.current = 1
    for (let i = 0; i < n; i++) back()
  }
  useEffect(() => {
    if (still || view !== "scan-reading") return
    const t = setTimeout(() => step("scan-found"), READ_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])

  const c = coffeeOf(SCANNED)
  /** Add to my coffees: the bag joins your coffees and the sheet closes onto the page behind (the carousel on it) */
  const add = () => {
    ctx.addCoffee(SCANNED)
    if (over === "coffee") set({ viewing: SCANNED })
    close()
  }
  /** Brew it: into the sentence with the new coffee in the order, now (a bag you've just scanned is one to taste now) */
  const brewIt = () => {
    ctx.addCoffee(SCANNED)
    set({ coffee: SCANNED, viewing: undefined, when: null })
    go("sentence")
  }
  /** back to the camera from Found it (the two steps since, or straight there if it opened on Found it) */
  const again = () => {
    if (depth.current >= 3) {
      pop()
      pop()
    } else go("scan")
  }

  const found = view === "scan-found"
  const foot =
    view === "scan" ? (
      <Bar label="Scan the label" onPress={() => step("scan-reading")} alarm={false} />
    ) : view === "scan-reading" ? (
      <div className={s.barRow}>
        <Key onPress={() => (depth.current > 1 ? pop() : go("scan"))} className={s.wide}>
          Cancel
        </Key>
      </div>
    ) : (
      <Bar label="Add to my coffees" onPress={add} alarm={false}>
        <Key onPress={brewIt} label={`Brew ${c.name} now`}>
          Brew it
        </Key>
      </Bar>
    )

  return (
    <div className={s.page} data-part="scan" data-over={over}>
      <Behind ctx={ctx} over={over} />
      {/* the edge of the page behind: tap it to close, as the settings sheet over the app does */}
      <button className={s.behindTap} style={{ height: SHEET.top }} onClick={close} aria-label="Close the camera" />
      <motion.div className={s.sheetRise} initial={still ? false : { y: R5.H - SHEET.top }} animate={{ y: 0 }} transition={springOr(still)}>
        <div className={s.camSheet} style={{ top: SHEET.top, borderRadius: `${SHEET.radius}px ${SHEET.radius}px 0 0` }} data-part="camera-sheet">
          <motion.div
            className={s.feed}
            style={{ background: FEED, borderRadius: SHEET.radius }}
            initial={false}
            animate={{ height: ctx.sheetH - SHEET.top }}
            transition={springOr(still)}
          >
            {found ? (
              <div className={s.feedArt} style={{ paddingTop: 40 }}>
                <BuildMark coffee={c} w={354} h={Math.min(300, ctx.sheetH - SHEET.top - 150)} still={still} />
              </div>
            ) : (
              <button className={s.feedArt} style={{ paddingTop: 40 }} onClick={view === "scan" ? () => step("scan-reading") : undefined} aria-label="Scan the label">
                <Frame reading={view === "scan-reading"} still={still} w={220} h={290} />
              </button>
            )}
          </motion.div>
          <span className={s.grabber} aria-hidden />
          {found ? (
            <CloseKey onPress={again} label="Back to the camera" style={{ top: 14 }}>
              <ChevronLeft />
            </CloseKey>
          ) : (
            <CloseKey onPress={close} label="Close the camera" style={{ top: 14 }} />
          )}
        </div>
        {found ? (
          <Fit>
            <Found c={c} />
          </Fit>
        ) : (
          <Sentence>
            {view === "scan" ? (
              <>
                Show me <span className={s.on}>the label</span> on your bag
              </>
            ) : (
              <>
                <span className={s.on}>Reading</span> the label…
              </>
            )}
          </Sentence>
        )}
        {foot}
      </motion.div>
    </div>
  )
}

/** reports nothing: the page drawn behind the sheet must not move the sheet's height */
const quiet = () => {}

/**
 * The page behind the sheet, set back and dimmed: the library, or the sentence's sheet with the carousel under it.
 * Drawn from the real parts, inert (it can't be pressed or focused), its Fit reporting nothing
 */
function Behind({ ctx, over }: { ctx: R5Ctx; over: "coffee" | "library" }) {
  const { still } = ctx
  const S = sheet.Sheet
  const page =
    over === "coffee" ? (
      <>
        <S {...ctx} view="coffee" sheetH={sheetFor(CARD.h)} />
        <Carousel {...ctx} view="coffee" sheetH={sheetFor(CARD.h)} />
      </>
    ) : (
      <Library {...ctx} view="library" />
    )
  const set = { scale: SHEET.behindScale, y: SHEET.behindTop, borderRadius: 30 }
  return (
    <motion.div
      className={s.behind}
      initial={still ? false : { scale: 1, y: 0, borderRadius: R5.radius }}
      animate={set}
      transition={springOr(still)}
      inert
      aria-hidden
      data-part="behind"
    >
      <FitContext.Provider value={quiet}>{page}</FitContext.Provider>
      <motion.span className={s.behindDim} initial={still ? false : { opacity: 0 }} animate={{ opacity: SHEET.dim }} transition={still ? { duration: 0 } : { duration: 0.3, ease: [0.2, 0, 0, 1] }} />
    </motion.div>
  )
}

/** what it read, in the page's type: the name at 40, where it's from, then the recipe it set and why */
function Found({ c }: { c: Coffee }) {
  return (
    <div className={s.found}>
      <h1 className={s.foundName}>{c.name}</h1>
      <p className={s.line}>
        {c.roaster} · {c.region}, {c.country}
      </p>
      <p className={s.line}>
        {c.process}, {roastOf(c.roast).name.toLowerCase()} roast
      </p>
      <p className={`${s.line} ${s.lineOn}`}>Set to {settingsLine(c)}</p>
      <p className={s.line}>{c.why}</p>
    </div>
  )
}

/**
 * The viewfinder round the bag (a flat rounded rectangle, a step lighter than the feed). Reading, its corners close in
 * on the bag's edges, on the kit's spring
 */
function Frame({ reading, still, w, h }: { reading: boolean; still: boolean; w: number; h: number }) {
  const bag = { w: w * 0.72, h: h * 0.72 }
  return (
    <span className={s.frame} style={{ width: w, height: h }}>
      <span className={s.bag} style={{ width: bag.w, height: bag.h }} />
      <motion.span className={s.corners} initial={false} animate={{ scale: reading ? 0.8 : 1 }} transition={springOr(still)}>
        <Viewfinder w={w} h={h} ink="#fff" />
      </motion.span>
    </span>
  )
}

/* ---------- the Contour, building out of its core ---------- */

/** the rings open out of the core, core first, each from nothing to its own size about the pivot (Contour's Motion) */
const APPEAR = { ring: 520, stagger: 60 }
const shifted = (st: Stack): Stack => {
  const m = (q: { x: number; y: number }) => ({ x: q.x + st.dx, y: q.y + st.dy })
  return { ...st, segs: st.segs.map((g) => ({ p0: m(g.p0), c1: m(g.c1), c2: m(g.c2), p1: m(g.p1) })), poly: st.poly.map(m), pivot: m(st.pivot), dx: 0, dy: 0 }
}

export function BuildMark({ coffee, w, h, still }: { coffee: Coffee; w: number; h: number; still: boolean }) {
  const st = shifted(stackOf(coffee, "hero", w, h, true))
  const n = st.scales.length
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={coffee.name} style={{ display: "block" }}>
      {st.scales.map((sc, i) => {
        const style: CSSProperties = { transformOrigin: `${st.pivot.x}px ${st.pivot.y}px`, animationDelay: `${120 + (n - 1 - i) * APPEAR.stagger}ms`, animationDuration: `${APPEAR.ring}ms` }
        return <path key={i} d={ringPath(st.segs, st.pivot, sc)} fill={st.steps[i].colour} className={still ? undefined : s.ringIn} style={still ? undefined : style} />
      })}
    </svg>
  )
}
