import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react"
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { Mark } from "../../../coffee/contour/Mark"
import { coffeeOf, cupsWords, levelsOf } from "../../data"
import { Fit, springOr } from "../../kit"
import { HomeBar, HomeWarning, ROOM, TheWords, WARN_H } from "../../sentence/lib"
import { needOf } from "../../sheet"
import type { DrinkId, IdeaImpl, Order, R5Ctx } from "../../types"
import s from "./usual.module.css"

/**
 * Home's two other ideas (the pick is the sentence alone: the sheet part's Ruler look, drawn by the sentence part).
 * Both start Home on your usual for this hour, and both are round 4's "Your usual" turned sideways (his "I like this
 * idea but this should be a horizontal carousel instead of this vertical concept"):
 *
 *   usualSentences  the sentence itself pages sideways through your usuals: swipe it, the next one's first words
 *                   showing at the right edge, a line under each saying whose usual it is
 *   usualCards      a row of small cards above the sentence, one per usual, its coffee's mark and what it is; tap one
 *                   and the sentence becomes it (the card turns light: the picked one)
 *
 * Everything else is Home as the pick draws it: the app's own sheet (the menu, the state pill, the circles; closed in
 * on the machine's display while it can't brew), the warning in yellow, and Brew (or the fix) in the bar.
 */

/* ---------- your usuals: round 4's Your usual's brews, as the orders you come back to ---------- */

type Usual = { key: string; coffee: string; drink: DrinkId; cups: number; caption: string }
/**
 * Your usuals, the one for this hour first (the app's clock is 3:40pm; Your brews lists the same orders). The first is
 * 2 cups on purpose: with water for one cup Home is truthfully blocked (home-water)
 */
const USUALS: Usual[] = [
  { key: "now", coffee: "geisha", drink: "drip", cups: 2, caption: "Your usual around this time" },
  { key: "morning", coffee: "hambela", drink: "latte", cups: 1, caption: "Your usual in the morning" },
  { key: "espresso", coffee: "pink", drink: "espresso", cups: 1, caption: "Your afternoon espresso" },
  { key: "sunday", coffee: "gayo", drink: "drip", cups: 4, caption: "Your Sunday pot, for four" },
]
const same = (u: Pick<Usual, "coffee" | "drink" | "cups">, o: Pick<Order, "coffee" | "drink" | "cups">) => u.coffee === o.coffee && u.drink === o.drink && u.cups === o.cups
const orderOf = (u: Usual): Partial<Order> => ({ coffee: u.coffee, drink: u.drink, cups: u.cups, when: null, levels: levelsOf(u.drink) })
const usualAt = (o: Order) => USUALS.findIndex((u) => same(u, o))

/** once per phone, Home opens on the usual for this hour (coming back from an editor, it keeps what you set) */
const opened = new WeakMap<Element, true>()
function useStartOnUsual(ctx: R5Ctx) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const phone = ref.current?.closest("[data-r5-phone]")
    if (!phone || opened.has(phone)) return
    opened.set(phone, true)
    if (!same(USUALS[0], ctx.order) || ctx.order.when) ctx.set(orderOf(USUALS[0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return ref
}

/**
 * A sideways drag that leaves taps alone: it takes the pointer only once it has moved 8 px more sideways than up, and
 * swallows the click that ends a drag (so a white word dragged across doesn't open its editor)
 */
function useSideways({ move, end }: { move: (dx: number) => void; end: (dx: number, v: number) => void }) {
  const st = useRef<{ x: number; y: number; t: number; k: number; on: boolean } | null>(null)
  const dragged = useRef(false)
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      const el = e.currentTarget
      const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
      st.current = { x: e.clientX, y: e.clientY, t: performance.now(), k: k || 1, on: false }
      dragged.current = false
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = st.current
      if (!d) return
      const dx = (e.clientX - d.x) / d.k
      const dy = (e.clientY - d.y) / d.k
      if (!d.on) {
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return
        d.on = true
        dragged.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      move(dx)
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = st.current
      st.current = null
      if (!d?.on) return
      const dx = (e.clientX - d.x) / d.k
      end(dx, dx / Math.max(1, performance.now() - d.t))
    },
    onPointerCancel: () => {
      const d = st.current
      st.current = null
      if (d?.on) end(0, 0)
    },
    onClickCapture: (e: MouseEvent) => {
      if (!dragged.current) return
      dragged.current = false
      e.stopPropagation()
      e.preventDefault()
    },
  }
}

/* ---------- Your usuals, side by side: the sentence pages sideways ---------- */

/** a page: the sentence a touch narrower than his 370, so the next one's first words show at the right edge */
const PAGE = 352
const SLOT = PAGE + 10
/** a usual beside the one in focus is set back to this, and comes up to white as it pages in */
const BESIDE = 0.4
/** the line under each sentence (17/24) and the room over it */
const CAPTION_H = 32

/** one usual's page: its sentence, and the line under it saying whose usual it is */
function Page({ u, children }: { u: Usual | null; children?: ReactNode }) {
  return (
    <div className={s.page} style={{ width: PAGE }}>
      {children}
      <p className={s.caption}>{u ? u.caption : "As you set it"}</p>
    </div>
  )
}

/** the page in focus: white, stepping back as it's swiped away */
function Focus({ x, children }: { x: MotionValue<number>; children: ReactNode }) {
  const opacity = useTransform(x, [-SLOT, 0, SLOT], [BESIDE, 1, BESIDE])
  return <motion.div style={{ opacity }}>{children}</motion.div>
}
/** a page beside it: set back, coming up to white as it's swiped in (the same opacity on either side of a page turn) */
function Beside({ x, dir, onPress, children }: { x: MotionValue<number>; dir: -1 | 1; onPress: () => void; children: ReactNode }) {
  const opacity = useTransform(x, dir > 0 ? [-SLOT, 0] : [0, SLOT], dir > 0 ? [1, BESIDE] : [BESIDE, 1])
  return (
    <motion.div className={s.near} style={{ left: dir * SLOT, opacity }} onClick={onPress} aria-hidden inert data-part="usual-beside">
      {children}
    </motion.div>
  )
}

function SentencesHome(ctx: R5Ctx) {
  const { order, still } = ctx
  const ref = useStartOnUsual(ctx)
  const match = usualAt(order)
  const [at, setAt] = useState(match >= 0 ? match : 0)
  // follow the order to its usual (Home's start sets it; an editor may make it another of them)
  useLayoutEffect(() => {
    if (match >= 0 && match !== at) setAt(match)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match])

  const x = useMotionValue(0)
  const pending = useRef<number | null>(null)
  const page = (dir: -1 | 1) => {
    const to = at + dir
    if (to < 0 || to >= USUALS.length) return void animate(x, 0, springOr(still))
    // the track jumps a page the other way as the pages shift under it, then springs home: no frame shows a gap
    pending.current = x.get() + dir * SLOT
    setAt(to)
    ctx.set(orderOf(USUALS[to]))
  }
  useLayoutEffect(() => {
    if (pending.current == null) return
    x.set(pending.current)
    pending.current = null
    animate(x, 0, springOr(still))
  }, [at, x, still])

  const drag = useSideways({
    move: (dx) => {
      const edge = (dx > 0 && at === 0) || (dx < 0 && at === USUALS.length - 1)
      x.set(edge ? dx * 0.3 : dx)
    },
    end: (dx, v) => {
      if (dx < -SLOT * 0.22 || v < -0.45) page(1)
      else if (dx > SLOT * 0.22 || v > 0.45) page(-1)
      else animate(x, 0, springOr(still))
    },
  })
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") page(1)
    else if (e.key === "ArrowLeft") page(-1)
    else return
    e.preventDefault()
  }

  const need = needOf(order, ctx.machine)
  const room = ROOM - CAPTION_H - (need ? WARN_H : 0)
  const near = (i: number) => {
    const u = USUALS[i]
    if (!u) return null
    const dir = i < at ? -1 : 1
    return (
      <Beside key={u.key} x={x} dir={dir} onPress={() => page(dir)}>
        <Page u={u}>
          <TheWords ctx={{ ...ctx, order: { ...order, ...orderOf(u) } as Order, go: () => {} }} room={room} />
        </Page>
      </Beside>
    )
  }
  return (
    <>
      <Fit>
        <div ref={ref}>
          <HomeWarning ctx={ctx} />
          <div className={s.pager} role="group" aria-roledescription="carousel" aria-label={`Your usuals, ${at + 1} of ${USUALS.length}`} tabIndex={0} onKeyDown={onKeyDown} {...drag} data-part="usual-pager">
            <motion.div className={s.track} style={{ x }}>
              {near(at - 1)}
              <Focus x={x}>
                <Page u={match >= 0 ? USUALS[match] : null}>
                  <TheWords ctx={ctx} room={room} />
                </Page>
              </Focus>
              {near(at + 1)}
            </motion.div>
          </div>
        </div>
      </Fit>
      <HomeBar ctx={ctx} />
    </>
  )
}

/* ---------- Your usuals as cards: a row above the sentence; tap one and the sentence becomes it ---------- */

/** a card: its coffee's mark, the coffee and what it is; 64 tall, so the row costs the sheet little */
const CARD_H = 64
const MARK = 40
/** the row and the room under it */
const ROW_H = CARD_H + 16

function UsualCard({ u, picked, onPress }: { u: Usual; picked: boolean; onPress: () => void }) {
  const c = coffeeOf(u.coffee)
  return (
    <button className={s.card} style={{ height: CARD_H }} data-part="card" data-on={picked || undefined} data-light={picked || undefined} aria-pressed={picked} aria-label={`${cupsWords(u)}, ${c.name}`} onClick={onPress}>
      <span className={s.mark}>
        <Mark coffee={c} size="row" w={MARK} h={MARK} dark={!picked} />
      </span>
      <span className={s.cardWords}>
        <span className={s.name}>{c.name}</span>
        <span className={s.roaster}>{cupsWords(u)}</span>
      </span>
    </button>
  )
}

function CardsHome(ctx: R5Ctx) {
  const { order } = ctx
  const ref = useStartOnUsual(ctx)
  const row = useRef<HTMLDivElement>(null)
  const from = useRef(0)
  // the row scrolls with a wheel or a trackpad, and with a drag too (a mouse can't swipe it)
  const drag = useSideways({
    move: (dx) => {
      if (row.current) row.current.scrollLeft = from.current - dx
    },
    end: () => {},
  })
  const down = (e: PointerEvent<HTMLElement>) => {
    from.current = row.current?.scrollLeft ?? 0
    drag.onPointerDown(e)
  }
  const match = usualAt(order)
  const need = needOf(order, ctx.machine)
  return (
    <>
      <Fit>
        <div ref={ref}>
          <div ref={row} className={s.cards} style={{ height: CARD_H, marginBottom: ROW_H - CARD_H }} role="group" aria-label="Your usuals" data-part="usual-cards" {...drag} onPointerDown={down}>
            {USUALS.map((u, i) => (
              <UsualCard key={u.key} u={u} picked={i === match} onPress={() => ctx.set(orderOf(u))} />
            ))}
          </div>
          <HomeWarning ctx={ctx} />
          <TheWords ctx={ctx} room={ROOM - ROW_H - (need ? WARN_H : 0)} />
        </div>
      </Fit>
      <HomeBar ctx={ctx} />
    </>
  )
}

/* ---------- the ideas ---------- */

/** Your usuals, one sentence each, side by side: swipe the sentence itself to the next usual (his "horizontal carousel") */
export const usualSentences: IdeaImpl = {
  label: "Your usuals, side by side",
  note: "Home starts on your usual for this hour; swipe the sentence sideways for your other usuals, each a whole sentence, the next one's first words showing at the edge",
  Bottom: SentencesHome,
}

/** Your usuals as cards above the sentence: tap one and the sentence becomes it */
export const usualCards: IdeaImpl = {
  label: "Your usuals as cards",
  note: "A row of small cards above the sentence, one per usual, each with its coffee's mark; tap one and the sentence becomes it",
  Bottom: CardsHome,
}
