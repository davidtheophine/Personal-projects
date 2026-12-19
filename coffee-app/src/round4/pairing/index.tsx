import { motion } from "motion/react"
import { useEffect, type ReactNode } from "react"
import { Bar, Fit, Key, Machine, R4, Segmented, Sentence, TopSheet, Word, circlesFor, machineFor, springOr } from "../kit"
import type { BottomPart, Look, MachineState, R4Ctx, Shot, View } from "../types"
import { Display, Dots, useStep, type DisplayState } from "./Display"
import s from "./pairing.module.css"

/**
 * The first run, as Sonos and Apple Home do it: say hello, hold the phone near the machine, put it in a room, it's
 * connected, fill it (the machine reads its levels), then your first coffee. Six views, every one with one action in
 * the bar (never the alarm: his "remove the schedule button… completely") and back where it means something.
 *
 * Three looks, each putting the first run's states somewhere else:
 *   machine     Machine speaks: the pale sheet and his photo; the machine's own display answers each step (Hold your
 *               phone here, the room as you pick it, Connecting, Hello, its levels), and two circles read the water
 *               and the beans as they come up. The sentence under it only says what to do.
 *   sentence    The sentence carries it: the photo untouched (its own display), no circles; the sentence reports
 *               each state in his voice, its figures white ("Water for 8 cups, beans for 14").
 *   black       All black: no sheet, no photo. Type alone, the statement high on the phone, a hairline of the six
 *               steps over it, the fill's figures set big.
 *
 * The sheet part isn't used (its settings button and its per-cup circles don't belong before the machine is set up):
 * every view is in `noSheet`, and the machine looks draw their own pale sheet with the kit's TopSheet and Machine.
 */

type LookId = "machine" | "sentence" | "black"
const LOOKS: (Look & { id: LookId })[] = [
  {
    id: "machine",
    label: "Machine speaks",
    note: "The pale sheet and the photo; the machine's own display answers each step, two circles read the water and beans coming up; the sentence says what to do",
  },
  {
    id: "sentence",
    label: "Sentence carries it",
    note: "The photo untouched and no circles; the sentence reports each state in his voice, its figures white",
  },
  {
    id: "black",
    label: "All black",
    note: "No sheet or photo: type alone, the statement high, a hairline of the six steps over it, the fill's figures big",
  },
]
const lookOf = (id: string): LookId => (LOOKS.some((l) => l.id === id) ? (id as LookId) : "machine")

const VIEWS: View[] = ["pair-hello", "pair-near", "pair-found", "pair-connected", "setup-fill", "setup-coffee"]
const ROOMS = ["Kitchen", "Living room", "Office"]
/** a full tank and hopper, in cups */
const FULL = { water: 8, beans: 14 }
/** how long the prototype takes to find the machine, and to connect (live only) */
const FIND_MS = 2800
const CONNECT_MS = 1800

/* ---------- the live prototype: finding, connecting, filling (nothing runs when still) ---------- */

function useLive(ctx: R4Ctx) {
  const { view, still, go, setMachine, machine } = ctx
  // pair-near: the phone is held close; after a moment the machine answers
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
  // setup-fill: a new machine is empty; the water comes up, then the beans, as you'd pour them
  useEffect(() => {
    if (still || view !== "setup-fill") return
    setMachine({ water: 0, beans: 0 })
    const ts: ReturnType<typeof setTimeout>[] = []
    for (let w = 1; w <= FULL.water; w++) ts.push(setTimeout(() => setMachine({ water: w }), 500 + w * 240))
    const t0 = 500 + FULL.water * 240 + 500
    for (let b = 1; b <= FULL.beans; b++) ts.push(setTimeout(() => setMachine({ beans: b }), t0 + b * 130))
    return () => ts.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])
}

/* ---------- each step: what it says, its action, its back, and what the machine shows ---------- */

type Step = {
  /** the statement, Inter Medium 40: dim, with its white words */
  say: ReactNode
  /** a line of detail under it, 17/24 */
  detail?: ReactNode
  /** a control under them (the rooms) */
  extra?: ReactNode
  bar: { label: string; onPress?: () => void; disabled?: boolean }
  back?: () => void
  /** a key before the main action */
  side?: { label: string; onPress: () => void }
  /** the quiet way out, at the top right */
  later?: () => void
  /** the machine's own display (Machine speaks only) */
  screen?: DisplayState
  /** the water and beans, read (setup-fill) */
  levels?: boolean
  /** the machine is working on it (searching, connecting) */
  busy?: boolean
}

const On = ({ children }: { children: ReactNode }) => <span className={s.on}>{children}</span>
const Num = ({ children }: { children: ReactNode }) => <span className={`${s.on} ${s.num}`}>{children}</span>
const cups = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
const enoughOf = (m: MachineState) => Math.min(m.water, m.beans)

function stepOf(ctx: R4Ctx, look: LookId): Step {
  const { view, machine: m, go, setMachine } = ctx
  const room = m.room
  const name = m.name
  const rooms = (
    <Segmented
      label="Room"
      options={ROOMS.map((r) => ({ id: r, label: r }))}
      value={ROOMS.includes(room) ? room : ROOMS[0]}
      onChange={(r) => setMachine({ room: r })}
    />
  )
  switch (view) {
    case "pair-hello":
      return {
        say: (
          <>
            Let's set up your <On>{name}</On>
          </>
        ),
        detail: "Plug it in and keep your phone close by.",
        bar: { label: "Start", onPress: () => go("pair-near") },
      }
    case "pair-near":
      return {
        say:
          look === "sentence" ? (
            <>
              Looking for <On>{name}</On>
              <Ellipsis still={ctx.still} />
            </>
          ) : (
            <>
              Hold your phone near <On>{name}</On>
            </>
          ),
        detail: look === "sentence" ? "Hold your phone near its display." : "Close to its display, until it answers.",
        bar: { label: `Looking for ${name}`, disabled: true },
        back: ctx.back,
        screen: { kind: "near" },
        busy: true,
      }
    case "pair-found":
      return {
        say: (
          <>
            <span className={s.line}>
              Found <On>{name}</On>.
            </span>
            <span className={s.line}>Put it in the</span>
            {look === "sentence" ? (
              <Word onPress={() => setMachine({ room: ROOMS[(ROOMS.indexOf(room) + 1) % ROOMS.length] })} label={`Room: ${room}. Change it`}>
                {room}
              </Word>
            ) : (
              <On>{room}</On>
            )}
          </>
        ),
        detail: look === "sentence" ? "Tap the room to change it." : undefined,
        extra: look === "sentence" ? undefined : rooms,
        bar: {
          label: "Connect",
          onPress: () => {
            setMachine({ paired: false })
            go("pair-connected")
          },
        },
        // the search was a moment, not a place: back goes to the start
        back: () => go("pair-hello"),
        screen: { kind: "found", room },
      }
    case "pair-connected":
      return m.paired
        ? {
            say: (
              <>
                <On>{name}</On> is in your <On>{room}</On>
              </>
            ),
            detail: look === "sentence" ? "Paired with this iPhone." : "Next, fill it with water and beans.",
            bar: { label: "Next", onPress: () => go("setup-fill") },
            screen: { kind: "connected", room },
          }
        : {
            say: (
              <>
                <span className={s.line}>Connecting to</span>
                <On>{name}</On>
                {look === "sentence" && <Ellipsis still={ctx.still} />}
              </>
            ),
            detail: `In your ${room}. It takes a few seconds.`,
            bar: { label: "Connecting", disabled: true },
            screen: { kind: "connecting", room },
            busy: true,
          }
    case "setup-fill": {
      const need = ctx.order.cups
      const enough = enoughOf(m) >= need
      const full = m.water >= FULL.water && m.beans >= FULL.beans
      const needs = m.water < need && m.beans < need ? "Add water and beans" : m.water < need ? "Add water" : "Add beans"
      const bar = enough ? { label: "Next", onPress: () => go("setup-coffee") } : { label: needs, disabled: true }
      const screen: DisplayState = { kind: "fill", room, water: m.water, beans: m.beans, full: FULL }
      if (look === "sentence")
        return {
          say:
            m.water === 0 && m.beans === 0 ? (
              <>
                <span className={s.line}>Fill it with</span>
                <On>water</On> and <On>beans</On>
              </>
            ) : (
              <>
                <span className={s.line}>{m.water ? <>Water for <Num>{cups(m.water)}</Num>,</> : <>No water yet,</>}</span>
                {m.beans ? <>beans for <Num>{m.beans}</Num></> : <>no beans yet</>}
              </>
            ),
          detail: full ? `Enough for ${cups(enoughOf(m))}.` : `Fill the tank and the hopper. ${name} reads them as you pour.`,
          bar,
          screen,
        }
      return {
        say: full ? (
          <>
            {name} has enough for <Num>{cups(enoughOf(m))}</Num>
          </>
        ) : (
          <>
            <span className={s.line}>Fill it with</span>
            <On>water</On> and <On>beans</On>
          </>
        ),
        detail: full ? "The tank and the hopper are full." : `${name} reads the levels as you pour.`,
        bar,
        screen,
        levels: true,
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

/** "…", its dots lighting in turn while it works (frozen: two lit) */
function Ellipsis({ still }: { still: boolean }) {
  const i = useStep(still, 3)
  return (
    <span aria-hidden>
      {[0, 1, 2].map((k) => (
        <span key={k} className={k <= i ? s.on : undefined}>
          .
        </span>
      ))}
    </span>
  )
}

/* ---------- the parts every look shares ---------- */

const Chevron = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
    <path d="M15 6 9 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function TheBar({ st }: { st: Step }) {
  return (
    <Bar label={st.bar.label} onPress={st.bar.onPress} disabled={st.bar.disabled} alarm={false}>
      {st.back && (
        <Key onPress={st.back} label="Back" className={s.back}>
          <Chevron />
        </Key>
      )}
      {st.side && <Key onPress={st.side.onPress}>{st.side.label}</Key>}
    </Bar>
  )
}

/** the statement, its detail and its control, as one block; it fades up as a step arrives (frozen: just there) */
function Said({ ctx, st, pinned }: { ctx: R4Ctx; st: Step; pinned?: boolean }) {
  const inner = (
    <motion.div key={ctx.view} initial={ctx.still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={springOr(ctx.still)}>
      {pinned ? (
        <p className={s.say} data-part="sentence">
          {st.say}
        </p>
      ) : (
        <Sentence>{st.say}</Sentence>
      )}
      {st.detail && <p className={s.detail}>{st.detail}</p>}
      {st.extra && !pinned && <div className={s.extra}>{st.extra}</div>}
      {pinned && st.busy && (
        <svg className={s.busy} width="40" height="10" viewBox="0 0 40 10" aria-hidden>
          <Dots x={5} y={5} still={ctx.still} gap={15} r={3} />
        </svg>
      )}
    </motion.div>
  )
  return pinned ? <div className={s.high}>{inner}</div> : <Fit>{inner}</Fit>
}

/** the machine large on a sheet with no circles: as tall as the sheet takes, its body centred, a touch above middle */
const heroBox = (sheetH: number) => {
  const h = Math.round(Math.max(380, Math.min(520, sheetH - 60)))
  const w = Math.round(h / 1.0055)
  return { w, h, x: Math.round(R4.W / 2 - 0.485 * w), y: Math.round((sheetH - h) / 2 - 4) }
}

function PaleSheet({ ctx, st, look }: { ctx: R4Ctx; st: Step; look: LookId }) {
  const h = ctx.sheetH
  const levels = look === "machine" && st.levels
  const box = levels ? machineFor(h) : heroBox(h)
  const screen = look === "machine" && st.screen ? <Display state={st.screen} still={ctx.still} /> : undefined
  return (
    <TopSheet height={h} still={ctx.still}>
      {st.later && (
        <button className={s.later} onClick={st.later} data-part="lead">
          Later
        </button>
      )}
      <Machine tall={false} still={ctx.still} box={box} screen={screen} />
      {levels && (
        <div className={s.circles} style={{ top: circlesFor(h) }}>
          <Reading name="Water" v={ctx.machine.water} />
          <Reading name="Beans" v={ctx.machine.beans} />
        </div>
      )}
    </TopSheet>
  )
}

/** a level the machine reads: its cups and the word under (a circle you can't press: a reading, not a control) */
function Reading({ name, v }: { name: string; v: number }) {
  return (
    <div className={s.circle} data-part="circle" data-locked={v === 0 || undefined} role="img" aria-label={`${name}, ${v ? cups(v) : "empty"}`}>
      <span className={s.value}>
        {v === 0 ? (
          "Empty"
        ) : (
          <>
            <span className={s.num}>{v}</span>
            <span className={s.unit}>{v === 1 ? "cup" : "cups"}</span>
          </>
        )}
      </span>
      <span className={s.name}>{name}</span>
    </div>
  )
}

/* ---------- the looks ---------- */

function OnTheSheet({ ctx, st, look }: { ctx: R4Ctx; st: Step; look: LookId }) {
  return (
    <>
      <PaleSheet ctx={ctx} st={st} look={look} />
      <Said ctx={ctx} st={st} />
      <TheBar st={st} />
    </>
  )
}

function AllBlack({ ctx, st }: { ctx: R4Ctx; st: Step }) {
  const at = VIEWS.indexOf(ctx.view)
  const m = ctx.machine
  return (
    <>
      <div className={s.track} aria-label={`Step ${at + 1} of ${VIEWS.length}`} role="img">
        {VIEWS.map((v, i) => (
          <span key={v} data-on={i <= at || undefined} />
        ))}
      </div>
      {st.later && (
        <div className={s.laterBlack}>
          <Key onPress={st.later} className={s.laterKey}>
            Later
          </Key>
        </div>
      )}
      <Said ctx={ctx} st={st} pinned />
      {st.levels && (
        <div className={s.figures}>
          <Figure name="Water" v={m.water} />
          <Figure name="Beans" v={m.beans} />
        </div>
      )}
      {st.extra && <div className={s.extraLow}>{st.extra}</div>}
      <TheBar st={st} />
    </>
  )
}
function Figure({ name, v }: { name: string; v: number }) {
  return (
    <div className={s.figure} data-empty={v === 0 || undefined}>
      <span className={s.figNum}>{v === 0 ? "Empty" : v}</span>
      <span className={s.figName}>{v === 0 ? name : `${v === 1 ? "cup" : "cups"} of ${name.toLowerCase()}`}</span>
    </div>
  )
}

function Page(ctx: R4Ctx) {
  useLive(ctx)
  const look = lookOf(ctx.look)
  const st = stepOf(ctx, look)
  return look === "black" ? <AllBlack ctx={ctx} st={st} /> : <OnTheSheet ctx={ctx} st={st} look={look} />
}

/* ---------- the canvas: a section per step, each in every look ---------- */

const SHOTS: Shot[] = [
  { view: "pair-hello", name: "Let's set up your Ondo", flow: "first-run", group: "Hello", machine: { paired: false } },
  { view: "pair-near", name: "Hold your phone near, searching", flow: "first-run", group: "Bring it close", machine: { paired: false } },
  { view: "pair-found", name: "Found, in the Kitchen", flow: "first-run", group: "Put it in a room", machine: { paired: false } },
  { view: "pair-found", id: "pair-found-living", name: "Found, in the Living room (longest room)", flow: "first-run", group: "Put it in a room", machine: { paired: false, room: "Living room" } },
  { view: "pair-connected", id: "pair-connecting", name: "Connecting", flow: "first-run", group: "Connected", machine: { paired: false } },
  { view: "pair-connected", name: "Ondo is in your Kitchen", flow: "first-run", group: "Connected" },
  { view: "setup-fill", id: "setup-fill-empty", name: "Empty: Next waits for water and beans", flow: "first-run", group: "Fill it", machine: { water: 0, beans: 0 } },
  { view: "setup-fill", id: "setup-fill-water", name: "Water coming up, no beans yet", flow: "first-run", group: "Fill it", machine: { water: 5, beans: 0 } },
  { view: "setup-fill", name: "Full: enough for 8 cups", flow: "first-run", group: "Fill it", machine: { water: 8, beans: 14 } },
  { view: "setup-coffee", name: "Your first coffee: scan, pick or later", flow: "first-run", group: "First coffee", machine: { water: 8, beans: 14 } },
]

export const part: BottomPart = {
  id: "pairing",
  name: "First run",
  looks: LOOKS.map(({ id, label, note }) => ({ id, label, note })),
  views: VIEWS,
  noSheet: VIEWS,
  shots: SHOTS,
  Bottom: Page,
}
