import { motion } from "motion/react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { BackButton, Bar, Fit, Key, LeadPill, Machine, R5, Sentence, TopSheet, Warning, springOr } from "../kit"
import type { BottomPart, R5Ctx, Shot, View } from "../types"
import { Gauge, GAUGE_H } from "./Gauge"
import s from "./pairing.module.css"

/**
 * The first run: say hello, bring the phone close, a card rises with the machine on it, Connect, it's connected, fill
 * it (the water, then the beans, each read on the machine's own gauge), then the first coffee. Six views, one design:
 * his round-4 votes picked "Bring it close · A card rises" and turned down the rest, so the card is this part's own,
 * and Machine speaks, Sentence carries it, All black and Same shape on both are gone.
 *
 * No room anywhere: his "I don't want to do this step of configuring location anywhere on this app". Found → Connect →
 * connected.
 *
 * Every view draws the whole phone (noSheet) and its own pale sheet with the kit's TopSheet and Machine, so the sheet
 * stays one piece from view to view and springs to the words under it (kit Fit). The views whose top is that pale
 * sheet are in `paleTop`, so the status bar goes dark over them; pair-found's top is the sheet under the card's scrim,
 * dark enough for the light status bar.
 */

const VIEWS: View[] = ["pair-hello", "pair-near", "pair-found", "pair-connected", "setup-fill", "setup-coffee"]
/** a full tank and hopper, in cups (as settings' care has them) */
const FULL = { water: 8, beans: 20 } as const
type Supply = keyof typeof FULL
/** live only: how long the phone takes to notice the machine, and to connect */
const FIND_MS = 2800
const CONNECT_MS = 1800
/** live only: the level comes up as you'd pour, a cup at a time (after a breath) */
const POUR_MS: Record<Supply, number> = { water: 450, beans: 200 }
const POUR_WAIT = 900

const On = ({ children }: { children: ReactNode }) => <span className={s.on}>{children}</span>

/* ---------- the live prototype: finding, connecting, pouring (nothing runs when still) ---------- */

function useLive(ctx: R5Ctx, stage: Supply, setStage: (s: Supply) => void) {
  const { view, still, go, setMachine, machine } = ctx
  const m = useRef(machine)
  m.current = machine
  // pair-near: the phone is held close; after a moment it notices the machine and the card rises
  useEffect(() => {
    if (still || view !== "pair-near") return
    const t = setTimeout(() => go("pair-found"), FIND_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])
  // pair-connected: connecting until paired
  useEffect(() => {
    if (still || view !== "pair-connected" || machine.paired) return
    const t = setTimeout(() => setMachine({ paired: true }), CONNECT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still, machine.paired])
  // setup-fill: a new machine is empty; it starts on the water
  useEffect(() => {
    if (still || view !== "setup-fill") return
    setMachine({ water: 0, beans: 0 })
    setStage("water")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])
  // and the step's supply comes up as you pour it, to full
  useEffect(() => {
    if (still || view !== "setup-fill") return
    let t = 0
    const tick = () => {
      const v = m.current[stage]
      if (v >= FULL[stage]) return
      setMachine({ [stage]: v + 1 })
      t = window.setTimeout(tick, POUR_MS[stage])
    }
    t = window.setTimeout(tick, POUR_WAIT)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still, stage])
}

/* ---------- each step: what it says, its actions, and what's on the sheet ---------- */

type Step = {
  /** the statement, Inter Medium 40: dim, with its white words */
  say: ReactNode
  /** a line of detail under it, 17/24 */
  detail?: ReactNode
  /** what's still needed, in yellow (kit Warning) */
  warn?: string
  bar: { label: string; onPress?: () => void; disabled?: boolean }
  /** a key before the main action */
  side?: { label: string; onPress: () => void }
  /** the page's back key, at the top left of the sheet */
  back?: () => void
  /** the quiet way out, at the top right (the kit's pill) */
  later?: () => void
  /** a supply read on the sheet's gauge (setup-fill) */
  gauge?: Supply
}

const FILL: Record<Supply, { name: string; todo: ReactNode; done: ReactNode; how: string; next: string }> = {
  water: {
    name: "Water in the tank",
    todo: (
      <>
        <span className={s.line}>Fill the tank</span>
        <On>with water</On>
      </>
    ),
    done: (
      <>
        The tank is <On>full</On>
      </>
    ),
    how: "Up to the line is about 8 cups. Ondo reads the level as you pour.",
    next: "Next, beans in the hopper.",
  },
  beans: {
    name: "Beans in the hopper",
    todo: (
      <>
        <span className={s.line}>Fill the hopper</span>
        <On>with beans</On>
      </>
    ),
    done: (
      <>
        The hopper is <On>full</On>
      </>
    ),
    how: "Up to the line is about 20 cups. Ondo weighs them as you pour.",
    next: "Ondo is ready for its first coffee.",
  },
}

function stepOf(ctx: R5Ctx, stage: Supply, setStage: (s: Supply) => void): Step {
  const { machine: m, go, setMachine } = ctx
  const name = m.name
  // pair-found: the sheet behind the card still says what it asked a moment ago
  const view = ctx.view === "pair-found" ? "pair-near" : ctx.view
  switch (view) {
    case "pair-hello":
      return {
        say: (
          <>
            <span className={s.line}>Let's set up</span>
            your <On>{name}</On>
          </>
        ),
        detail: "Plug it in and keep your phone close by.",
        bar: { label: "Start", onPress: () => go("pair-near") },
      }
    case "pair-near":
      return {
        say: (
          <>
            Hold your phone near <On>{name}</On>
          </>
        ),
        detail: "Keep it close until it appears.",
        bar: { label: `Looking for ${name}`, disabled: true },
        back: ctx.back,
      }
    case "pair-connected":
      return m.paired
        ? {
            say: (
              <>
                <On>{name}</On> is connected
              </>
            ),
            detail: "Next, fill it with water and beans.",
            bar: { label: "Next", onPress: () => go("setup-fill") },
          }
        : {
            say: (
              <>
                Connecting to <On>{name}</On>
              </>
            ),
            detail: "It takes a few seconds.",
            bar: { label: "Connecting", disabled: true },
          }
    case "setup-fill": {
      const need = ctx.order.cups
      const level = m[stage]
      const full = level >= FULL[stage]
      const t = FILL[stage]
      return {
        say: full ? t.done : t.todo,
        detail: full ? t.next : t.how,
        // no warning in the first run (his "we don't need this warning in these initial screens"): Done waits for
        // the level, and the statement already says what to pour
        gauge: stage,
        bar: {
          label: "Done",
          disabled: level < need,
          onPress:
            stage === "water"
              ? () => setStage("beans")
              : () => {
                  setMachine({ beans: level })
                  go("setup-coffee")
                },
        },
        side: { label: "Later", onPress: () => go("setup-coffee") },
        back: stage === "beans" ? () => setStage("water") : undefined,
      }
    }
    case "setup-coffee":
    default:
      return {
        say: (
          <>
            <span className={s.line}>Now add your</span>
            <On>first coffee</On>
          </>
        ),
        detail: `Scan its bag and ${name} sets the recipe itself.`,
        bar: { label: "Scan your bag", onPress: () => go("scan") },
        side: { label: "Pick one", onPress: () => go("coffee") },
        later: () => go("home"),
      }
  }
}

/* ---------- the sheet: the machine, placed in the room it has (and the gauge at its foot while filling) ---------- */

/** the top of the machine's room on the sheet: clear of the status bar and the top row (62 + 40), with air */
const ROOM_TOP = 84
/** the machine's box between `top` and `bottom` on the sheet: its body and floor shadow fill the room, centred */
const machineIn = (top: number, bottom: number) => {
  const room = bottom - top
  const h = Math.min(470, Math.round(room / 0.78))
  const w = Math.round(h / 1.0055)
  return { w, h, x: Math.round((R5.W - w) / 2), y: Math.round(top + (room - 0.78 * h) / 2 - 0.12 * h) }
}

function Sheet({ ctx, st }: { ctx: R5Ctx; st: Step }) {
  const h = ctx.sheetH
  const gaugeTop = h - GAUGE_H - 8
  const box = machineIn(ROOM_TOP, st.gauge ? gaugeTop - 4 : h - 28)
  const m = ctx.machine
  return (
    <TopSheet height={h} still={ctx.still}>
      {st.back && <BackButton ground="sheet" onPress={st.back} />}
      {st.later && <LeadPill onPress={st.later}>Later</LeadPill>}
      <Machine tall={false} still={ctx.still} box={box} />
      {st.gauge && (
        <motion.div className={s.hero} initial={false} animate={{ top: gaugeTop }} transition={springOr(ctx.still)}>
          <Gauge key={st.gauge} level={m[st.gauge]} full={FULL[st.gauge]} name={FILL[st.gauge].name} />
        </motion.div>
      )}
    </TopSheet>
  )
}

/** the statement, its detail and what's still needed, as one block over the bar; it fades up as a step arrives */
function Said({ ctx, st, id }: { ctx: R5Ctx; st: Step; id: string }) {
  return (
    <Fit>
      <motion.div key={id} initial={ctx.still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={springOr(ctx.still)}>
        <Sentence>{st.say}</Sentence>
        {st.detail && <p className={s.detail}>{st.detail}</p>}
        {st.warn && <Warning className={s.warn}>{st.warn}</Warning>}
      </motion.div>
    </Fit>
  )
}

function TheBar({ st }: { st: Step }) {
  return (
    <Bar label={st.bar.label} onPress={st.bar.onPress} disabled={st.bar.disabled} alarm={false}>
      {st.side && <Key onPress={st.side.onPress}>{st.side.label}</Key>}
    </Bar>
  )
}

/* ---------- A card rises: the phone notices the machine (pair-found) ---------- */

/** the card: 8 in from the phone's sides and foot; its bottom corners concentric with the phone's 24, its top 40 */
const CARD = { inset: 8, top: 414 }
const CARD_H = R5.H - CARD.inset - CARD.top
const CARD_W = R5.W - 2 * CARD.inset
/** the photo on the card, its body centred, its lid 30 down (the photo's body: lid at 12.6 %, centre at 48.5 %) */
const PHOTO = (() => {
  const w = 296
  const h = Math.round(w * 1.0055)
  return { w, h, x: Math.round(CARD_W / 2 - 0.485 * w), y: Math.round(30 - 0.126 * h) }
})()
/** the words under the photo, in card units */
const WORDS_TOP = 280

function Card({ ctx }: { ctx: R5Ctx }) {
  const { view, still, machine, go, setMachine } = ctx
  const up = view === "pair-found"
  const spring = springOr(still)
  const notNow = () => go("pair-hello")
  // on show while it's up and while it goes down; hidden once it has gone
  const [shown, setShown] = useState(up)
  return (
    <>
      <motion.button
        className={s.scrim}
        aria-label="Not now"
        tabIndex={up ? 0 : -1}
        onClick={notNow}
        initial={false}
        animate={{ opacity: up ? 1 : 0 }}
        transition={still ? { duration: 0 } : { duration: 0.24, ease: "easeOut" }}
        style={{ pointerEvents: up ? "auto" : "none" }}
      />
      {/* the card and its bar rise together from the foot */}
      {/* down, it's hidden once it has gone, so nothing in it can be focused or clicked (or scroll the phone to it) */}
      <motion.div
        className={s.lift}
        initial={false}
        animate={{ y: up ? 0 : CARD_H + 40 }}
        transition={spring}
        onAnimationComplete={() => setShown(up)}
        style={{ visibility: up || shown ? "visible" : "hidden" }}
        aria-hidden={!up || undefined}
      >
        <div className={s.card} style={{ top: CARD.top, height: CARD_H }} data-part="pair-card" role="dialog" aria-label={`${machine.name}, nearby`}>
          <Machine tall={false} still={still} box={PHOTO} />
          <div className={s.cardWords} style={{ top: WORDS_TOP }}>
            <p className={s.cardTitle}>{machine.name}</p>
            <p className={s.cardDetail}>Next to this iPhone, and not set up yet.</p>
          </div>
        </div>
        {/* the bar at his 799, inside the card: 16 in from the card's sides, as from the phone's elsewhere */}
        <div className={s.cardBar}>
          <Bar
            label="Connect"
            ground="sheet"
            alarm={false}
            onPress={() => {
              setMachine({ paired: false })
              go("pair-connected")
            }}
          >
            <Key ground="sheet" onPress={notNow}>
              Not now
            </Key>
          </Bar>
        </div>
      </motion.div>
    </>
  )
}

/* ---------- the page ---------- */

function Page(ctx: R5Ctx) {
  // setup-fill's step: the water, then the beans (frozen: as the shot's machine has them)
  const [stage, setStage] = useState<Supply>(() => (ctx.machine.water < FULL.water ? "water" : "beans"))
  useLive(ctx, stage, setStage)
  const st = stepOf(ctx, stage, setStage)
  const id = ctx.view === "pair-found" ? "pair-near" : ctx.view === "setup-fill" ? `fill-${stage}` : ctx.view
  return (
    <>
      <Sheet ctx={ctx} st={st} />
      <Said ctx={ctx} st={st} id={id} />
      <TheBar st={st} />
      <Card ctx={ctx} />
    </>
  )
}

/* ---------- the canvas: a section per step ---------- */

const SHOTS: Shot[] = [
  { view: "pair-hello", name: "Let's set up your Ondo", flow: "first-run", group: "Hello", machine: { paired: false } },
  { view: "pair-near", name: "Hold your phone near, searching", flow: "first-run", group: "Bring it close", machine: { paired: false } },
  { view: "pair-found", name: "A card rises: Ondo, Connect", flow: "first-run", group: "Bring it close", machine: { paired: false } },
  { view: "pair-connected", id: "pair-connecting", name: "Connecting", flow: "first-run", group: "Connected", machine: { paired: false } },
  { view: "pair-connected", name: "Ondo is connected", flow: "first-run", group: "Connected" },
  { view: "setup-fill", id: "setup-fill-empty", name: "Water: empty, add water and beans", flow: "first-run", group: "Fill it", machine: { water: 0, beans: 0 } },
  { view: "setup-fill", id: "setup-fill-water", name: "Water coming up: 5 cups", flow: "first-run", group: "Fill it", machine: { water: 5, beans: 0 } },
  { view: "setup-fill", id: "setup-fill-beans", name: "Beans coming up: 12 cups", flow: "first-run", group: "Fill it", machine: { water: 8, beans: 12 } },
  { view: "setup-fill", name: "Full: ready for its first coffee", flow: "first-run", group: "Fill it", machine: { water: 8, beans: 20 } },
  { view: "setup-coffee", name: "Your first coffee: scan, pick or later", flow: "first-run", group: "First coffee", machine: { water: 8, beans: 20 } },
]

export const part: BottomPart = {
  id: "pairing",
  name: "First run",
  looks: [
    {
      id: "card",
      label: "A card rises",
      note: "The phone notices the machine and a pale card rises with it: Ondo, Connect. Then fill it, water then beans, read on the machine's gauge",
    },
  ],
  views: VIEWS,
  noSheet: VIEWS,
  paleTop: ["pair-hello", "pair-near", "pair-connected", "setup-fill", "setup-coffee"],
  shots: SHOTS,
  Bottom: Page,
}
