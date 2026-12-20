import type { CanvasDirection } from "../canvas/rounds"
import type { FrameGroup, FrameSpec } from "../directions/types"
import { coffeeStops, coffeeTone } from "../coffee/data"
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { motion } from "motion/react"
import { MENU_W, part as menu } from "./menu"
import k from "./kit/kit.module.css"
import { part as brewing } from "./brewing"
import { part as coffees } from "./coffees"
import { coffeeOf } from "./data"
import { part as drink } from "./drink"
import { FitContext, Phone, R5, sheetFor, springOr } from "./kit"
import { part as pairing } from "./pairing"
import { part as sentence } from "./sentence"
import { part as settings } from "./settings"
import { part as sheet } from "./sheet"
import { SKINS, skinOf } from "./skins"
import { part as taste } from "./taste"
import { useOrder } from "./useOrder"
import { part as words } from "./words"
import { KEYS, ideaOf, keyOf, type Ideas } from "./keys"
import { FLOWS, type BottomPart, type FlowId, type Idea, type KeyScreen, type MachineState, type Order, type Part, type PartId, type R5Ctx, type Shot, type Tune, type View } from "./types"
export { KEYS, keyOf, ideaOf, type Ideas }

/**
 * Round 4: the whole app in the looks he picked from round 3, every flow (BRIEF-6.md). Each part owns some views and
 * draws their bottom (or the whole phone); the top sheet is always there unless the owner's `noSheet` says not.
 */
export const PARTS: Part[] = [sheet, sentence, drink, coffees, words, brewing, taste, pairing, settings, menu]
const BOTTOMS: BottomPart[] = [sentence, drink, coffees, words, brewing, taste, pairing, settings, menu]

/** The part that draws a view's bottom (the sheet owns the level-* views) */
export const ownerOf = (v: View): Part => (sheet.views.includes(v) ? sheet : BOTTOMS.find((p) => p.views.includes(v)) ?? sentence)

/** a look per part, by part id (the pills, the canvas, the live route's ?<part>=<look>) */
export type Looks = Partial<Record<PartId, string>>
export const lookOf = (p: Part, looks?: Looks) => (p.looks.some((l) => l.id === looks?.[p.id]) ? looks![p.id]! : p.looks[0].id)

export type AppStart = {
  view: View
  /** the look each part is drawn in (its first, if left out) */
  looks?: Looks
  /** the idea each key screen is drawn in (its first, the pick, if left out) */
  ideas?: Ideas
  order?: Partial<Order>
  machine?: Partial<MachineState>
  progress?: number
  rating?: number | null
  tune?: Record<string, Tune>
  library?: string[]
  from?: View
}

/**
 * The app: the top sheet (unless the view's owner draws the whole phone), then the bottom of the part that owns the
 * view. The menu view (Home's menu button) is drawn over Home: Home pushed right and dimmed, the side sheet at the
 * left (MenuStage), as Wealthsimple's is; tapping what shows of Home closes it
 */
export function R5App({ skin: skinId, still = false, onView, looks: partLooks, ideas, ...start }: AppStart & {
  /** the material (src/round5/skins/): Smoked glass if left out */
  skin?: string
  still?: boolean
  onView?: (v: View) => void
}) {
  const st = useOrder({ ...start, still, onView })
  const skin = skinOf(skinId).id
  const [fitH, setFitH] = useState<number | null>(null)
  const report = useCallback((h: number | null) => setFitH(h), [])
  const sheetH = fitH == null ? R5.sheetShort : sheetFor(fitH)
  const menuOpen = st.view === "menu"
  // under the menu, the view it was opened over (Home, or a brew going on)
  const appView: View = menuOpen ? st.under : st.view
  const base = (view: View): Omit<R5Ctx, "look"> => ({
    skin,
    sheetH,
    view,
    order: st.order,
    set: st.set,
    go: st.go,
    back: st.back,
    brew: st.brew,
    stop: st.stop,
    progress: st.progress,
    machine: st.machine,
    setMachine: st.setMachine,
    rating: st.rating,
    rate: st.rate,
    tune: st.tune,
    setTune: st.setTune,
    library: st.library,
    addCoffee: st.addCoffee,
    still,
  })
  const app = drawView(appView, base(appView), partLooks, ideas)
  const side = menuOpen ? drawView("menu", base("menu"), partLooks, ideas) : null
  const status = menuOpen ? "light" : app.paleTop ? "dark" : "light"
  return (
    <Phone skin={skin} style={coffeeVars(st.order.coffee)} status={status}>
      <FitContext.Provider value={report}>
        <MenuStage open={menuOpen} still={still} onClose={() => st.go(st.under)} side={side?.bottom}>
          {app.sheet}
          {app.bottom}
        </MenuStage>
      </FitContext.Provider>
    </Phone>
  )
}

/** a view's drawing: its top sheet (unless its owner draws the whole phone) and its bottom, in its key screen's idea */
function drawView(view: View, base: Omit<R5Ctx, "look">, partLooks: Looks | undefined, ideas: Ideas | undefined) {
  const key = keyOf(view)
  const idea: Idea | undefined = key ? ideaOf(key, ideas?.[key.id]) : undefined
  const looks: Looks = { ...partLooks, ...idea?.looks }
  const ctx = (p: Part): R5Ctx => ({ ...base, look: lookOf(p, looks) })
  const owner = ownerOf(view)
  const bare = idea?.noSheet ?? (owner.id !== "sheet" && owner.noSheet?.includes(view))
  const Screen = idea?.MachineScreen ?? (owner.id !== "sheet" ? owner.MachineScreen : undefined)
  const S = idea?.Sheet ?? (owner.id !== "sheet" ? owner.Sheet : undefined) ?? sheet.Sheet
  const B = idea?.Bottom ?? owner.Bottom
  const paleTop = !bare || !!(idea?.paleTop ?? (owner.id !== "sheet" && owner.paleTop?.includes(view)))
  return {
    sheet: !bare ? <S {...ctx(sheet)} machineScreen={Screen ? <Screen {...ctx(owner)} /> : undefined} /> : null,
    bottom: <B {...ctx(owner)} />,
    paleTop,
  }
}

/**
 * The menu's stage, Wealthsimple's push: open, the app slides right by the sheet's width (MENU_W), dimmed, and the side
 * sheet comes in with it from the left; a tap on the app closes it. Closed, the app is as it is and nothing is drawn
 * over it. One spring (the kit's) for both, so they move as one piece
 */
/**
 * Home while the menu is open stays whole (his "the corner rounding at the bottom makes that page look shorter and
 * imbalanced": set back as a smaller card, its black foot vanished into the black). The separation is colour (his
 * "maybe we show that through colour"): the menu sits on a lifted dark grey (--menu-ground on the side sheet), Home
 * keeps its black, dimmed, with a hairline on its edge
 */
function MenuStage({ open, still, onClose, side, children }: { open: boolean; still: boolean; onClose: () => void; side?: ReactNode; children: ReactNode }) {
  // the sheet's content stays while it slides away (its last drawing), then goes
  const last = useRef<ReactNode>(null)
  const [gone, setGone] = useState(!open)
  if (open) {
    last.current = side
    if (gone) setGone(false)
  }
  const t = springOr(still)
  return (
    <>
      <motion.div
        className={k.app}
        initial={false}
        animate={{ x: open ? MENU_W : 0 }}
        transition={t}
        data-part="app"
        data-open={open || undefined}
        aria-hidden={open || undefined}
      >
        {children}
        <motion.button
          className={k.scrim}
          initial={false}
          animate={{ opacity: open ? 1 : 0 }}
          transition={still ? { duration: 0 } : { duration: 0.24, ease: [0.2, 0, 0, 1] }}
          style={{ pointerEvents: open ? "auto" : "none" }}
          onClick={onClose}
          aria-label="Close the menu"
          tabIndex={open ? 0 : -1}
        />
      </motion.div>
      <motion.div
        className={k.side}
        initial={false}
        animate={{ x: open ? 0 : -MENU_W }}
        transition={t}
        onAnimationComplete={() => {
          if (!open) setGone(true)
        }}
        style={{ width: MENU_W }}
        data-part="side-sheet"
      >
        {open ? side : gone ? null : last.current}
      </motion.div>
    </>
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

/* ---------- the sidebar: every view, by flow (ids are for keeps) ---------- */

export const VIEW_LABEL: Record<View, string> = {
  home: "Home",
  sentence: "The sentence",
  cups: "Cups",
  drink: "Drink",
  when: "When",
  "level-water": "Water",
  "level-coffee": "Coffee amount",
  "level-milk": "Milk",
  brewing: "Brewing",
  done: "Ready to pour",
  scheduled: "Scheduled",
  brews: "Your brews",
  "lock-brewing": "Lock screen, brewing",
  "lock-ready": "Lock screen, ready",
  coffee: "Coffees",
  "coffee-info": "A coffee",
  library: "Library",
  scan: "Scan a bag",
  "scan-reading": "Reading the bag",
  "scan-found": "Found it",
  rate: "How was it?",
  rated: "Recalibrated",
  taste: "Tune the taste",
  "taste-guide": "What the taste means",
  "pair-hello": "Hello",
  "pair-near": "Bring it close",
  "pair-found": "Found it",
  "pair-connected": "Connected",
  "setup-fill": "Fill it",
  "setup-coffee": "Your first coffee",
  menu: "The menu",
  care: "Care",
  settings: "Settings",
  machine: "The machine",
  notifications: "Notifications",
  "care-water": "Add water",
  "care-beans": "Add beans",
  descale: "Descale",
  "descale-run": "Descaling",
  "descale-done": "Descaled",
}
export const SIDEBAR: { title: string; views: View[] }[] = [
  { title: "First run", views: ["pair-hello", "pair-near", "pair-found", "pair-connected", "setup-fill", "setup-coffee"] },
  { title: "Make me…", views: ["home", "sentence", "cups", "drink", "when", "coffee"] },
  { title: "The menu", views: ["menu", "library", "brews", "care", "settings"] },
  { title: "The machine", views: ["level-water", "level-coffee", "level-milk"] },
  { title: "Brewing", views: ["brewing", "done", "rate", "rated", "scheduled"] },
  { title: "Coffees", views: ["coffee-info", "taste", "taste-guide", "scan", "scan-reading", "scan-found"] },
  { title: "Care", views: ["care-water", "care-beans", "descale", "descale-run", "descale-done"] },
  { title: "Lock screen", views: ["lock-brewing", "lock-ready"] },
]
export const ALL_VIEWS: View[] = SIDEBAR.flatMap((g) => g.views)

/** where a view's back key returns to when the app starts on it (the sidebar, the live route): a menu page, Home */
export const START_FROM: Partial<Record<View, View>> = {
  "care-water": "care",
  "care-beans": "care",
  descale: "care",
  "taste-guide": "home",
  notifications: "settings",
}

/* ---------- the round-4 canvas: a row per flow, a section per step, its phones in order ---------- */

const shotId = (s: Shot) => s.id ?? s.view
const shotFrame = (id: string, name: string, group: string, render: () => ReactNode): FrameSpec => ({ id, name, group: group as FrameGroup, w: R5.W, h: R5.H, radius: R5.radius, fill: "#000", render })
const start = (sh: Shot) => ({ view: sh.view, order: sh.order, machine: sh.machine, progress: sh.progress, rating: sh.rating, tune: sh.tune, library: sh.library, from: sh.from })

/** a screen that isn't key: once, in its part's first look */
const phoneFrame = (p: Part, sh: Shot): FrameSpec =>
  shotFrame(`${p.id}--${shotId(sh)}`, sh.name, sh.group, () => <R5App still {...start(sh)} />)

/** a key screen's shots in one idea: a section of their own, "<step> · <idea>", so the ideas sit side by side */
const ideaFrames = (k: KeyScreen, idea: Idea, shots: Shot[]): FrameSpec[] =>
  shots.map((sh) => ({
    ...shotFrame(`k-${k.id}-${idea.id}--${shotId(sh)}`, sh.name, `${k.name} · ${idea.label}`, () => <R5App still ideas={{ [k.id]: idea.id }} {...start(sh)} />),
    // the first idea is the app's own (the main flow); the others are variants, tagged so on the canvas (his "I need
    // some sort of indication to show that something is a variant rather than part of the main flow")
    variant: idea.id !== k.ideas[0].id,
  }))

const ALL_SHOTS = (): Shot[] => PARTS.flatMap((p) => p.shots)
/** the key screen a shot on the canvas belongs to: its view, in the key's row */
const keyOfShot = (s: Shot) => KEYS.find((k) => k.flow === s.flow && k.views.includes(s.view))

/**
 * A part's phones in a flow, step by step (in the order its shots first name them). A key screen's step becomes a
 * section per idea, its chosen shots in each; a key screen's other shots are left out (the pick shows them in the app)
 */
const flowPhones = (p: Part, f: FlowId, done: Set<string>): FrameSpec[] => {
  const first = p.looks[0].id
  const shots = p.shots.filter((s) => s.flow === f && (!s.looks || s.looks.includes(first)))
  const steps = [...new Set(shots.map((s) => s.group))]
  return steps.flatMap((g) =>
    shots
      .filter((s) => s.group === g)
      .flatMap((s) => {
        const k = keyOfShot(s)
        if (!k) return [phoneFrame(p, s)]
        if (done.has(k.id)) return []
        done.add(k.id)
        const mine = k.shots.map((id) => ALL_SHOTS().find((x) => x.flow === k.flow && shotId(x) === id)).filter((x): x is Shot => !!x)
        return k.ideas.flatMap((idea) => ideaFrames(k, idea, mine))
      }),
  )
}

/** a part's own frames: those of its first look, or of no look */
const firstLookFrames = (p: Part, f: FlowId) => (p.frames ?? []).filter((x) => x.flow === f && (!x.look || x.look === p.looks[0].id))

const systemFrames: FrameSpec[] = SKINS.flatMap((k) => k.frames ?? [])

export const R5_DIRECTIONS: CanvasDirection[] = FLOWS.map((f) => ({
  id: `r5-${f.id}`,
  name: f.name,
  frames: [
    ...(() => {
      const done = new Set<string>()
      return PARTS.flatMap((p) => flowPhones(p, f.id, done))
    })(),
    ...PARTS.flatMap((p) => firstLookFrames(p, f.id)),
    ...(f.id === "system" ? systemFrames : []),
  ],
})).filter((d) => d.frames.length)

/** every step's name, in order, as the canvas's sections (a row shows only its own) */
export const R5_GROUPS: FrameGroup[] = [...new Set(R5_DIRECTIONS.flatMap((d) => d.frames.map((f) => f.group)))]

export const flowOf = (id: FlowId) => FLOWS.find((f) => f.id === id)!
