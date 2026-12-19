import { motion } from "motion/react"
import { useEffect, type CSSProperties, type ReactNode } from "react"
import { ringPath, stackOf, type Stack } from "../../coffee/contour/stack"
import { roastOf, settingsLine } from "../../coffee/data"
import type { Coffee } from "../../coffee/types"
import { SCANNED, coffeeOf } from "../data"
import { Bar, Fit, Key, Sentence, springOr } from "../kit"
import type { R4Ctx } from "../types"
import { Viewfinder } from "./cards"
import s from "./coffees.module.css"
import { PageTop } from "./page"

/**
 * A new bag: the camera (scan), reading its label (scan-reading), and what it read (scan-found): the coffee, where
 * it's from, and the recipe the machine set itself, its Contour building ring by ring out of the core. "Use this
 * coffee" adds it to your coffees and puts it in the order; "Scan again" goes back to the camera.
 *
 * No photo, no glow: the camera is a plain dark ground with a viewfinder, the bag at most a flat rounded rectangle.
 *
 * Two looks:
 * - `sheet` (In focus, Rows) the camera takes the top sheet's place, its shape and height, and the sentence and the
 *   bar sit under it as on every screen; what it found builds where the bag was
 * - `full`  (Specimens) the camera fills the phone; what it found builds inside the viewfinder, and its facts are a
 *   specimen label under it, ruled in hairlines
 */
export const scanLookOf = (look: string) => (look === "specimens" ? "full" : "sheet")

/** the camera's ground: a plain neutral dark, a step off the black so the feed reads as a surface */
const FEED = "#141414"
/** reading takes this long before it shows what it found (live only; frozen frames never move on) */
const READ_MS = 1800

export function Scan(ctx: R4Ctx) {
  const full = scanLookOf(ctx.look) === "full"
  const { view, go, back, still } = ctx
  useEffect(() => {
    if (still || view !== "scan-reading") return
    const t = setTimeout(() => go("scan-found"), READ_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])
  const c = coffeeOf(SCANNED)
  const use = () => {
    ctx.addCoffee(SCANNED)
    ctx.set({ coffee: SCANNED, viewing: undefined })
    go("sentence")
  }
  const top = <PageTop onBack={view === "scan-found" ? () => go("scan") : back} close={view !== "scan-found"} label={view === "scan-found" ? "Back to the camera" : "Close the camera"} />
  const foot =
    view === "scan" ? (
      <Bar label="Scan the label" onPress={() => go("scan-reading")} alarm={false} />
    ) : view === "scan-reading" ? (
      <div className={s.barRow}>
        <Key onPress={() => go("scan")} className={s.wide}>
          Cancel
        </Key>
      </div>
    ) : (
      <Bar label="Use this coffee" onPress={use} alarm={false}>
        <Key onPress={() => go("scan")}>Scan again</Key>
      </Bar>
    )
  return full ? <Full ctx={ctx} c={c} top={top} foot={foot} /> : <InSheet ctx={ctx} c={c} top={top} foot={foot} />
}

type LookProps = { ctx: R4Ctx; c: Coffee; top: ReactNode; foot: ReactNode }

/* ---------- the camera in the sheet's place ---------- */

function InSheet({ ctx, c, top, foot }: LookProps) {
  const { view, go, still, sheetH } = ctx
  return (
    <div className={s.page} data-part="scan" data-look="sheet">
      <motion.div className={s.feed} style={{ background: FEED }} initial={false} animate={{ height: sheetH }} transition={springOr(still)}>
        {view === "scan-found" ? (
          <div className={s.feedArt} style={{ paddingTop: 24 }}>
            <BuildMark coffee={c} w={354} h={Math.min(300, sheetH - 120)} still={still} />
          </div>
        ) : (
          <button className={s.feedArt} onClick={view === "scan" ? () => go("scan-reading") : undefined} aria-label="Scan the label">
            <Frame reading={view === "scan-reading"} still={still} w={220} h={290} />
          </button>
        )}
      </motion.div>
      {top}
      {view === "scan-found" ? (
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
    </div>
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

/* ---------- the camera over the whole phone ---------- */

function Full({ ctx, c, top, foot }: LookProps) {
  const { view, go, still } = ctx
  const found = view === "scan-found"
  return (
    <div className={s.page} style={{ background: FEED }} data-part="scan" data-look="full">
      {top}
      {found ? (
        <>
          <div className={s.fullFrame} style={{ top: 110 }}>
            <Viewfinder w={354} h={272} ink="rgba(255,255,255,0.56)" stroke={1.5} />
            <div className={s.fullArt}>
              <BuildMark coffee={c} w={322} h={240} still={still} />
            </div>
          </div>
          <div className={s.label}>
            <h1 className={s.foundName}>{c.name}</h1>
            <dl className={s.ruled}>
              <Row k="Roaster" v={c.roaster} />
              <Row k="From" v={`${c.region}, ${c.country}`} />
              <Row k="Process" v={`${c.process}, ${roastOf(c.roast).name.toLowerCase()} roast`} />
              <Row k="Recipe" v={settingsLine(c)} on />
            </dl>
            <p className={s.why}>{c.why}, set from its label</p>
          </div>
        </>
      ) : (
        <>
          <button className={s.fullFrame} style={{ top: 150 }} onClick={view === "scan" ? () => go("scan-reading") : undefined} aria-label="Scan the label">
            <Frame reading={view === "scan-reading"} still={still} w={312} h={412} />
          </button>
          <p className={s.hint}>{view === "scan" ? "Hold the label inside the frame" : "Reading the label…"}</p>
        </>
      )}
      {foot}
    </div>
  )
}

const Row = ({ k, v, on }: { k: string; v: string; on?: boolean }) => (
  <div className={s.ruledRow}>
    <dt>{k}</dt>
    <dd data-on={on || undefined}>{v}</dd>
  </div>
)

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
