import { motion } from "motion/react"
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import { DRINKS, coffeeWord, levelsOf } from "../data"
import { Bar, Bottom, Fit, GAP, MACHINE_SRC, Phone, R3, Sentence, displayBox, machineFor, springOr } from "../kit"
import type { BottomPart, Drink, DrinkId, Order, R3Ctx } from "../types"
import { fade, place, useDrum, type Geom, type Surface } from "./drum"
import s from "./drink.module.css"

/**
 * The drink: Espresso … Steamed milk on a drum, a real cylinder like iOS's picker. The row in the middle faces you,
 * white and full size; the ones above and below turn away round the drum, shorter, smaller and dimmer. Drag it (it
 * keeps a flick's momentum and settles on a row), turn it with a wheel, or tap a row to bring it to the middle. The
 * row in the middle is the order's drink, live: its levels go to the sheet's circles as it lands, the sentence's noun
 * follows ("2 lattes"), and Choose takes it back to the sentence.
 *
 * Looks:
 *   as-drawn    the drum under the sheet at the sentence's size, on its left edge, the middle row on his noun's line
 *   on-machine  the drum on the machine's own display; under the sheet the sentence, its noun rolling as it turns
 *   amounts     the drum with the middle drink's amounts as its second line (Regular, dim)
 *   band        Apple's picker: centred, a band across the middle, the rows white inside it and dim outside
 */

const TOP = R3.sheetShort // 580: the bottom starts under the short sheet
const H = R3.barTop - TOP // 219
/** his sentence's second line (the noun's), 665–714: its middle, from the bottom's top */
const NOUN_LINE = R3.sentenceTop + 48.4 * 1.5 - TOP // 109.6
const LEFT = 16 // the sentence's left edge

/** the drum under the sheet: radius 104, rows 48 apart (his line), a long perspective, rows smaller as from 420 away */
const DRUM: Geom = { R: 104, pitch: 48, P: 2400, near: 420 }
/** with a second line under the middle row: 28 more round the drum after it */
const DRUM_AMOUNTS: Geom = { ...DRUM, gap: 28 }
/** the noun in the sentence, a barrel one line tall: the next noun is round the back until it turns */
const ROLLER: Geom = { R: 26, pitch: 48.4, P: 2400, near: 160 }
/** the machine's display (112 × 137 on his 580 sheet; it follows the sheet): the drum at a third of the size */
const SCREEN = displayBox(R3.machineShort)
const DRUM_SCREEN: Geom = { R: 46, pitch: 18, P: 2400, near: 180 }

const at = (o: Order) => Math.max(0, DRINKS.findIndex((d) => d.id === o.drink))
const nounOf = (d: Drink, cups: number) => (cups === 1 ? d.one : d.many)
/** "40 ml water · 18 g coffee · 120 ml milk" */
export const amountsOf = (l: Order["levels"]) =>
  [l.water > 0 && `${l.water} ml water`, l.coffee > 0 && `${l.coffee} g coffee`, l.milk > 0 && `${l.milk} ml milk`].filter(Boolean).join(" · ")

/**
 * The part's drum, for a look's Bottom: the order's row, the live position, and the picking (a row landing in the
 * middle sets the order's drink and its levels)
 */
function usePicker(ctx: R3Ctx) {
  const ref = useRef<HTMLDivElement>(null)
  const index = at(ctx.order)
  const { drum, pos } = useDrum(ref, DRINKS.length, index, ctx.still)
  const { set } = ctx
  useLayoutEffect(() => {
    if (!drum) return
    drum.onPick = (i) => set({ drink: DRINKS[i].id, levels: levelsOf(DRINKS[i].id) })
  })
  useLayoutEffect(() => {
    if (drum && !drum.busy && drum.picked !== index) drum.to(index)
  }, [drum, index])
  const near = Math.max(0, Math.min(DRINKS.length - 1, Math.round(pos)))
  const bind = (surface: Surface) => (drum ? drum.bind(surface) : {})
  /** Choose: the row it names, even mid-turn, then back to the sentence */
  const choose = () => {
    const i = drum ? drum.settle() : near
    if (DRINKS[i].id !== ctx.order.drink) set({ drink: DRINKS[i].id, levels: levelsOf(DRINKS[i].id) })
    ctx.go("sentence")
  }
  return { ref, index, pos, near, bind, choose }
}
type Picker = ReturnType<typeof usePicker>

/**
 * The wheel's block above the bar: as tall as his three-line sentence (145), so the sheet stays at his 580 and the
 * machine at its size, the focus row on his noun's line. The drum turns in a stage that reaches GAP past the block,
 * up to the sheet's edge and down to the bar, so its far rows have room and the surface you drag is the whole black.
 */
const BLOCK = 145
function Block({ children }: { children: ReactNode }) {
  return (
    <Fit>
      <div className={s.block} style={{ height: BLOCK }}>
        <div className={s.stage} style={{ top: -GAP, height: BLOCK + 2 * GAP }}>
          {children}
        </div>
      </div>
    </Fit>
  )
}

/** Choose: what it does, in words ("Choose latte"), back to the sentence */
function ChooseBar({ p }: { p: Picker }) {
  return <Bar label={`Choose ${DRINKS[p.near].name.toLowerCase()}`} onPress={p.choose} alarm={false} />
}

/** A wheel under the sheet: the surface you turn, a listbox for the keys */
function Wheel({ p, surface, origin, children, className, style }: { p: Picker; surface: Surface; origin: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      ref={p.ref}
      className={`${s.wheel} ${className ?? ""}`}
      style={{ perspective: surface.geom.P, perspectiveOrigin: origin, ...style }}
      role="listbox"
      aria-label="Drink"
      aria-activedescendant={`drink-${DRINKS[p.near].id}`}
      tabIndex={0}
      data-part="drink-wheel"
      {...p.bind(surface)}
    >
      {children}
    </div>
  )
}

/* ---------- As drawn: the drum at his sentence's size, on its left edge ---------- */

/** the six on the drum at a position (rows, fractional mid-turn) */
function AsDrawnRows({ pos }: { pos: number }) {
  const near = Math.round(pos)
  return (
    <>
      {DRINKS.map((d, i) => {
        const o = i - pos
        const pl = place(o, DRUM)
        if (!pl.front) return null
        return (
          <div key={d.id} id={`drink-${d.id}`} role="option" aria-selected={i === near} className={s.row} style={{ top: NOUN_LINE - 24, left: LEFT, transform: pl.transform, opacity: fade(o) }}>
            {d.name}
          </div>
        )
      })}
    </>
  )
}

function AsDrawn(ctx: R3Ctx) {
  const p = usePicker(ctx)
  const surface: Surface = { geom: DRUM, cy: NOUN_LINE, taps: true }
  return (
    <>
      <Block>
        <Wheel p={p} surface={surface} origin={`${LEFT}px ${NOUN_LINE}px`}>
          <AsDrawnRows pos={p.pos} />
        </Wheel>
      </Block>
      <ChooseBar p={p} />
    </>
  )
}

/* ---------- With amounts: the middle drink's amounts as its second line ---------- */

const AMOUNTS_LINE = NOUN_LINE - 12 // the name and its amounts, together, sit where the noun's line does

function Amounts(ctx: R3Ctx) {
  const p = usePicker(ctx)
  const surface: Surface = { geom: DRUM_AMOUNTS, cy: AMOUNTS_LINE, taps: true }
  return (
    <>
      <Block>
        <Wheel p={p} surface={surface} origin={`${LEFT}px ${AMOUNTS_LINE}px`}>
          {DRINKS.map((d, i) => {
            const o = i - p.pos
            const pl = place(o, DRUM_AMOUNTS)
            if (!pl.front) return null
            // the order's own levels for its drink (the circles may have changed them), the drink's for the rest
            const l = i === p.index ? ctx.order.levels : levelsOf(d.id)
            return (
              <div key={d.id} id={`drink-${d.id}`} role="option" aria-selected={i === p.near} className={s.row} style={{ top: AMOUNTS_LINE - 24, left: LEFT, transform: pl.transform, opacity: fade(o) }}>
                {d.name}
                <span className={s.amounts} style={{ opacity: Math.max(0, 1 - 2 * Math.abs(o)) }}>
                  {amountsOf(l)}
                </span>
              </div>
            )
          })}
        </Wheel>
      </Block>
      <ChooseBar p={p} />
    </>
  )
}

/* ---------- Band: Apple's picker, centred, a band across the middle ---------- */

const BAND = 56

const BAND_TOP = NOUN_LINE - BAND / 2

/** the six, twice: dim outside the band, white inside it (clipped to it), so a row crossing its edge is cut there */
function BandRows({ pos, bright }: { pos: number; bright: boolean }) {
  const near = Math.round(pos)
  return (
    <>
      {DRINKS.map((d, i) => {
        const o = i - pos
        const pl = place(o, DRUM)
        if (!pl.front) return null
        return (
          <div
            key={d.id}
            id={bright ? `drink-${d.id}` : undefined}
            role={bright ? "option" : undefined}
            aria-selected={bright ? i === near : undefined}
            aria-hidden={bright ? undefined : true}
            className={`${s.row} ${s.centred}`}
            style={{ top: NOUN_LINE - 24, transform: pl.transform, opacity: bright ? 1 : fade(o, [0.38, 0.38, 0.16, 0]) }}
          >
            {d.name}
          </div>
        )
      })}
    </>
  )
}

const bandVars = { ["--band-top" as string]: `${BAND_TOP}px`, ["--band-bottom" as string]: `${BAND_TOP + BAND}px` } as CSSProperties
const insideStyle: CSSProperties = { perspective: DRUM.P, perspectiveOrigin: `50% ${NOUN_LINE}px`, clipPath: `inset(${BAND_TOP}px 16px ${H - BAND_TOP - BAND}px 16px round ${BAND / 2}px)` }

function Band(ctx: R3Ctx) {
  const p = usePicker(ctx)
  const surface: Surface = { geom: DRUM, cy: NOUN_LINE, taps: true }
  return (
    <>
      <Block>
        <div className={s.band} style={{ top: BAND_TOP, height: BAND }} aria-hidden />
        <Wheel p={p} surface={surface} origin={`50% ${NOUN_LINE}px`} className={s.outside} style={bandVars}>
          <BandRows pos={p.pos} bright={false} />
        </Wheel>
        <div className={s.inside} style={insideStyle}>
          <BandRows pos={p.pos} bright />
        </div>
      </Block>
      <ChooseBar p={p} />
    </>
  )
}

/* ---------- On the machine: the drum on its own display, the sentence under the sheet ---------- */

/** the noun in the sentence: a one-line window on a barrel, so the next noun rolls up into it */
function Roller({ pos, cups }: { pos: number; cups: number }) {
  return (
    <span className={s.roller} style={{ perspective: ROLLER.P }}>
      {DRINKS.map((d, i) => {
        const o = i - pos
        const pl = place(o, ROLLER)
        if (!pl.front) return null
        return (
          <span key={d.id} className={s.rolled} style={{ transform: pl.transform, opacity: fade(o, [1, 0, 0]) }}>
            {nounOf(d, cups)}
          </span>
        )
      })}
    </span>
  )
}

/** the sentence the drum is choosing for: "Make me / 2 [lattes] / of Geisha", the noun rolling in its line */
function RollingSentence({ pos, order, still }: { pos: number; order: Order; still: boolean }) {
  const d = DRINKS[Math.max(0, Math.min(DRINKS.length - 1, Math.round(pos)))]
  return (
    <Sentence>
      <span className={s.line}>Make me</span>
      <span className={`${s.line} ${s.nounLine}`}>
        <span>{order.cups}&nbsp;</span>
        <Roller pos={pos} cups={order.cups} />
      </span>
      {/* steamed milk has no coffee: the line goes, and the sheet grows into the room it leaves */}
      {!d.noCoffee && (
        <motion.span className={s.line} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={springOr(still)}>
          of {coffeeWord(order)}
        </motion.span>
      )}
    </Sentence>
  )
}

function OnMachine(ctx: R3Ctx) {
  const p = usePicker(ctx)
  return (
    <>
      <Fit>
        <div className={s.block}>
          <div
            ref={p.ref}
            className={`${s.stage} ${s.surface}`}
            style={{ top: -GAP, bottom: -GAP }}
            role="slider"
            aria-label="Drink"
            aria-valuemin={0}
            aria-valuemax={DRINKS.length - 1}
            aria-valuenow={p.near}
            aria-valuetext={DRINKS[p.near].name}
            tabIndex={0}
            data-part="drink-wheel"
            {...p.bind({ geom: ROLLER, cy: NOUN_LINE })}
          />
          <RollingSentence pos={p.pos} order={ctx.order} still={ctx.still} />
        </div>
      </Fit>
      <ChooseBar p={p} />
    </>
  )
}

/** On the machine's display: the drum itself, small, turned from the phone or by the display itself */
function MachineDrum(ctx: R3Ctx) {
  const ref = useRef<HTMLDivElement>(null)
  const { drum, pos } = useDrum(ref, DRINKS.length, at(ctx.order), ctx.still)
  const box = displayBox(machineFor(ctx.sheetH))
  const cy = box.h / 2
  const surface: Surface = { geom: DRUM_SCREEN, cy, taps: true }
  return (
    <div ref={ref} className={s.screen} style={{ perspective: DRUM_SCREEN.P, perspectiveOrigin: `12px ${cy}px` }} data-part="drink-screen" {...(drum ? drum.bind(surface) : {})}>
      <ScreenRows pos={pos} h={box.h} />
    </div>
  )
}
function ScreenRows({ pos, h }: { pos: number; h: number }) {
  const cy = h / 2
  return (
    <>
      {DRINKS.map((d, i) => {
        const o = i - pos
        const pl = place(o, DRUM_SCREEN)
        if (!pl.front) return null
        return (
          <span key={d.id} className={s.screenRow} style={{ top: cy - 9, transform: pl.transform, opacity: fade(o) }}>
            {d.name}
          </span>
        )
      })}
    </>
  )
}

/** The machine's display as the photo has it (its own list), for the looks that leave it alone */
function PhotoDisplay() {
  return (
    <span className={s.photo}>
      <img className={s.photoDisplay} src={MACHINE_SRC} alt="" draggable={false} />
    </span>
  )
}

/* ---------- the part ---------- */

const BOTTOMS: Record<string, (ctx: R3Ctx) => ReactNode> = { "as-drawn": AsDrawn, "on-machine": OnMachine, amounts: Amounts, band: Band }

function DrinkBottom(ctx: R3Ctx) {
  const B = BOTTOMS[ctx.look] ?? AsDrawn
  return <B {...ctx} />
}

function DrinkScreen(ctx: R3Ctx) {
  return ctx.look === "on-machine" ? <MachineDrum {...ctx} /> : <PhotoDisplay />
}

/* ---------- frames: the drum close up, and mid-turn (the phones only ever show it at rest) ---------- */

/** the drum seen from the side, turned 60° round, so you can see it's a cylinder */
function SideDrum({ pos }: { pos: number }) {
  return (
    <Phone>
      <div className={s.side} style={{ perspective: 1400 }}>
        <div className={s.sideStage} style={{ transform: `rotateY(-58deg)` }}>
          {DRINKS.map((d, i) => {
            const o = i - pos
            const pl = place(o, DRUM)
            return (
              <div key={d.id} className={s.row} style={{ top: 150 - 24, left: LEFT + 40, transform: pl.transform, opacity: pl.front ? Math.max(0.16, fade(o)) : 0.08 }}>
                {d.name}
              </div>
            )
          })}
        </div>
      </div>
    </Phone>
  )
}

/** a stretch of the phone, the bottom only, drawn by the same pieces the phone uses */
function BottomOnly({ children }: { children: ReactNode }) {
  return (
    <Phone>
      <div style={{ position: "absolute", left: 0, top: -TOP, width: R3.W, height: R3.H }}>{children}</div>
    </Phone>
  )
}

const LATTE_ORDER: Order = { cups: 2, coffee: "geisha", drink: "latte", when: { day: "today", h: 18, m: 0 }, levels: levelsOf("latte") }

const FRAMES: BottomPart["frames"] = [
  {
    id: "drum-side",
    name: "The drum, turned to show it's a cylinder",
    group: "As drawn",
    w: 402,
    h: 300,
    fill: "#000",
    render: () => <SideDrum pos={3} />,
  },
  {
    id: "drum-turning",
    name: "Mid-turn, latte to drip coffee",
    group: "As drawn",
    w: 402,
    h: H,
    fill: "#000",
    render: () => (
      <BottomOnly>
        <Bottom top={TOP}>
          <div className={s.wheel} style={{ perspective: DRUM.P, perspectiveOrigin: `${LEFT}px ${NOUN_LINE}px` }}>
            <AsDrawnRows pos={3.45} />
          </div>
        </Bottom>
      </BottomOnly>
    ),
  },
  {
    id: "band-turning",
    name: "Mid-turn, the band cutting latte and drip coffee",
    group: "Band",
    w: 402,
    h: H,
    fill: "#000",
    render: () => (
      <BottomOnly>
        <Bottom top={TOP}>
          <div className={s.band} style={{ top: BAND_TOP, height: BAND }} />
          <div className={`${s.wheel} ${s.outside}`} style={{ perspective: DRUM.P, perspectiveOrigin: `50% ${NOUN_LINE}px`, ...bandVars }}>
            <BandRows pos={3.4} bright={false} />
          </div>
          <div className={s.inside} style={insideStyle}>
            <BandRows pos={3.4} bright />
          </div>
        </Bottom>
      </BottomOnly>
    ),
  },
  {
    id: "roller-turning",
    name: "Mid-turn, the noun rolling from lattes to cups",
    group: "On the machine",
    w: 402,
    h: H,
    fill: "#000",
    render: () => (
      <BottomOnly>
        <RollingSentence pos={3.45} order={LATTE_ORDER} still />
      </BottomOnly>
    ),
  },
  {
    id: "screen-close",
    name: "The machine's display, at 2×",
    group: "On the machine",
    w: Math.round(SCREEN.w * 2),
    h: Math.round(SCREEN.h * 2),
    fill: "#000",
    render: () => (
      <Phone>
        <div className={s.screen} style={{ width: SCREEN.w, height: SCREEN.h, transform: "scale(2)", transformOrigin: "0 0", perspective: DRUM_SCREEN.P, perspectiveOrigin: `12px ${SCREEN.h / 2}px` }}>
          <ScreenRows pos={3} h={SCREEN.h} />
        </div>
      </Phone>
    ),
  },
]

const shot = (drink: DrinkId, name: string, id: string, more?: Partial<Order>) => ({ view: "drink" as const, name, id, order: { drink, levels: levelsOf(drink), ...more } })

export const part: BottomPart = {
  id: "drink",
  name: "Drink",
  looks: [
    { id: "as-drawn", label: "As drawn", note: "The drum under the sheet at the sentence's size, on its left edge; the middle row sits on his noun's line" },
    { id: "on-machine", label: "On the machine", note: "The drum on the machine's own display; under the sheet the sentence, its noun rolling as it turns" },
    { id: "amounts", label: "With amounts", note: "The drum, with the middle drink's water, coffee and milk as its second line" },
    { id: "band", label: "Band", note: "Apple's picker: centred, a band across the middle, the rows white inside it and dim outside" },
  ],
  views: ["drink"],
  shots: [
    { view: "drink", name: "Drip coffee" },
    shot("latte", "Latte", "drink-latte"),
    shot("espresso", "Espresso, the top end", "drink-espresso"),
    shot("milk", "Steamed milk, the bottom end", "drink-milk"),
    shot("cappuccino", "8 cappuccinos of Pink Bourbon", "drink-pink", { cups: 8, coffee: "pink" }),
  ],
  frames: FRAMES,
  Bottom: DrinkBottom,
  MachineScreen: DrinkScreen,
  screenLooks: ["on-machine"],
}
