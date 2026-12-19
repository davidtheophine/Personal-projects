import { useEffect, useRef, useState, type ReactNode } from "react"
import { cupsWords, drinkOf, whenWords } from "../data"
import { Bar, Key, Segmented, Warning, Word } from "../kit"
import type { MachineState, R5Ctx, View } from "../types"
import s from "./settings.module.css"

/**
 * What settings and care share: the words (one set, in his sentence voice), the rows, the switches (Off | On, as Your
 * brews' routines have them), the fill that rises in care, the descale's run and its stages. Settings is the sheet
 * over the app (overApp.tsx); Care and its pages keep his frame, the machine on the sheet (onSheet.tsx).
 */

/* ---------- the machine's state, in words ---------- */

/** a tank that holds 8 cups, a hopper that holds 20 */
export const FULL = { water: 8, beans: 20 } as const
export type Supply = keyof typeof FULL
/** low: it can't make the order, or it's down to its last two cups */
export const isLow = (ctx: R5Ctx, k: Supply) => ctx.machine[k] <= Math.max(2, ctx.order.cups - 1)
export const isDue = (m: MachineState) => m.descaleIn <= 0
export const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
/**
 * the rooms a machine could be put in. Kept as an export only: his round 5, "I don't want to do this step of
 * configuring location anywhere on this app", so nothing here shows a room
 */
export const ROOMS = ["Kitchen", "Office", "Studio"]
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
/**
 * What the machine needs now, most urgent first: what stops this brew (said in yellow, on black), then what's low, then
 * a descale that's due. Each with its fix (the view) and the bar's word for it
 */
export type Need = { k: Supply | "descale"; block: boolean; line: string; detail: string; fix: View; action: string }
export function needsOf(ctx: R5Ctx): Need[] {
  const { machine: m, order: o } = ctx
  const d = drinkOf(o.drink)
  const has = (k: Supply, n: number) => (k === "water" ? `There's water for ${cupsWord(n)}` : `There are beans for ${cupsWord(n)}`)
  const out: Need[] = []
  const supply = (k: Supply, uses: boolean) => {
    const block = uses && m[k] < o.cups
    if (!block && !isLow(ctx, k)) return
    const what = k === "water" ? "water" : "beans"
    out.push({
      k,
      block,
      line: block ? `Add ${what} to brew ${cupsWords(o)}` : k === "water" ? "Water is running low" : "Beans are running low",
      detail: `${has(k, m[k])}. ${k === "water" ? "Fill the tank to the line." : "Fill the hopper to the line."}`,
      fix: k === "water" ? "care-water" : "care-beans",
      action: k === "water" ? "Fill the tank" : "Add beans",
    })
  }
  supply("water", d.water > 0)
  supply("beans", !d.noCoffee)
  if (isDue(m)) out.push({ k: "descale", block: false, line: "Time to descale", detail: "About 20 minutes. It brews until you do.", fix: "descale", action: "Descale" })
  // what blocks the brew leads
  return out.sort((a, b) => Number(b.block) - Number(a.block))
}

/** "Today at 6:00pm", or nothing when no brew is waiting */
export const nextBrew = (ctx: R5Ctx) => (ctx.order.when ? cap(whenWords(ctx.order.when)) : "")

/* ---------- notifications: kept for the session, so a switch stays where you left it across views ---------- */

export type NotifId = "ready" | "low" | "descale" | "scheduled"
export const NOTIFS: { id: NotifId; line: string }[] = [
  { id: "ready", line: "It's ready to pour" },
  { id: "low", line: "Water or beans run low" },
  { id: "descale", line: "It's time to descale" },
  { id: "scheduled", line: "A scheduled brew starts" },
]
const notifStore: Record<NotifId, boolean> = { ready: true, low: true, descale: true, scheduled: false }
export function useNotifs() {
  const [n, setN] = useState(notifStore)
  return {
    n,
    set: (id: NotifId, on: boolean) => {
      notifStore[id] = on
      setN({ ...notifStore })
    },
    count: Object.values(n).filter(Boolean).length,
  }
}

/* ---------- settings' switches (his round 5: "have some toggle controls on this sheet"), kept for the session ---------- */

export type ToggleId = "ready" | "care" | "warm" | "sounds"
export const TOGGLES: { id: ToggleId; line: string; sub: string }[] = [
  { id: "ready", line: "Tell me when it's ready", sub: "As your brew finishes" },
  { id: "care", line: "Tell me when it needs care", sub: "Water, beans or a descale" },
  { id: "warm", line: "Keep it warm", sub: "So a brew starts in seconds" },
  { id: "sounds", line: "Sounds", sub: "A chime as it starts and finishes" },
]
const toggleStore: Record<ToggleId, boolean> = { ready: true, care: true, warm: false, sounds: true }
export function useToggles() {
  const [t, setT] = useState(toggleStore)
  return {
    t,
    set: (id: ToggleId, on: boolean) => {
      toggleStore[id] = on
      // the old notifications page's switches follow the two that are notifications
      if (id === "ready") notifStore.ready = on
      if (id === "care") notifStore.low = notifStore.descale = on
      setT({ ...toggleStore })
    },
  }
}

/** Off | On, the kit's Segmented, compact (112 × 40), as Your brews' routines have it */
export const OffOn = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <Segmented
    label={label}
    options={[
      { id: "off", label: "Off" },
      { id: "on", label: "On" },
    ]}
    value={on ? "on" : "off"}
    onChange={(v) => onChange(v === "on")}
    className={s.switch}
  />
)

/** the switches, as rows: what it does (17), a line on it (15, dim), Off | On at the end; a hairline between rows */
export function Toggles() {
  const { t, set } = useToggles()
  return (
    <>
      {TOGGLES.map((x) => (
        <div key={x.id} className={s.toggle} data-part="settings-toggle">
          <span className={s.tText}>
            <span className={s.tMain}>{x.line}</span>
            <span className={s.tSub}>{x.sub}</span>
          </span>
          <OffOn label={x.line} on={t[x.id]} onChange={(on) => set(x.id, on)} />
        </div>
      ))}
    </>
  )
}

/** the machine's name, a plain row: tap it to rename it in place */
export function NameRow({ ctx }: { ctx: R5Ctx }) {
  const { machine: m, setMachine } = ctx
  const [editing, setEditing] = useState(false)
  return (
    <div className={s.toggle} data-part="settings-row">
      <span className={s.tText}>
        <span className={s.tMain}>Name</span>
      </span>
      {editing ? (
        <input
          className={s.nameField}
          defaultValue={m.name}
          autoFocus
          maxLength={14}
          aria-label="Name"
          onBlur={(e) => {
            setMachine({ name: e.currentTarget.value.trim() || m.name })
            setEditing(false)
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      ) : (
        <button className={s.nameValue} onClick={() => setEditing(true)} aria-label={`Name: ${m.name}. Rename it`}>
          {m.name}
          <Chevron />
        </button>
      )}
    </div>
  )
}

/* ---------- type ---------- */

/** a white word inside dim words: the facts, as his sentence has them */
export const W = ({ children }: { children: ReactNode }) => <span className={s.on}>{children}</span>
/** the statement, Inter Medium 40: dim, its facts white */
export const Statement = ({ children, className }: { children: ReactNode; className?: string }) => <p className={`${s.statement} ${className ?? ""}`}>{children}</p>
/** a line of detail, 17/24 Regular, white at 56 % */
export const Detail = ({ children, className }: { children: ReactNode; className?: string }) => <p className={`${s.detail} ${className ?? ""}`}>{children}</p>

export const Chevron = () => (
  <svg className={s.chev} width="16" height="16" viewBox="0 0 16 16" aria-hidden>
    <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* ---------- rows ---------- */

/**
 * A row that opens a page: its name white (Medium 17/24), what's true of it dim at the right (white when it wants
 * you), a chevron. 44 tall
 */
export function Row({ label, value, onPress, urgent }: { label: string; value?: ReactNode; onPress: () => void; urgent?: boolean }) {
  return (
    <button className={s.row} onClick={onPress} data-part="settings-row">
      <span className={s.rowLabel}>{label}</span>
      <span className={s.rowValue} data-urgent={urgent || undefined}>
        {value}
      </span>
      <Chevron />
    </button>
  )
}
/** a fact you can't change here: the name dim, the fact white, no chevron */
export const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className={s.fact}>
    <span>{label}</span>
    <span className={s.on}>{value}</span>
  </div>
)

/** The settings list: the pages under settings, each with what's true of it */
export function SettingsRows({ ctx, machine = true, care = false }: { ctx: R5Ctx; machine?: boolean; care?: boolean }) {
  const { go, library, machine: m } = ctx
  const { count } = useNotifs()
  return (
    <div className={s.rows}>
      {machine && <Row label={m.name} value={m.room} onPress={() => go("machine")} />}
      <Row label="Coffees" value={String(library.length)} onPress={() => go("library")} />
      <Row label="Your brews" value={nextBrew(ctx)} onPress={() => go("brews")} />
      {care && (
        <>
          <Row label="Water" value={isLow(ctx, "water") ? `For ${cupsWord(m.water)}, fill it` : `For ${cupsWord(m.water)}`} urgent={isLow(ctx, "water")} onPress={() => go("care-water")} />
          <Row label="Beans" value={isLow(ctx, "beans") ? `For ${cupsWord(m.beans)}, fill it` : `For ${cupsWord(m.beans)}`} urgent={isLow(ctx, "beans")} onPress={() => go("care-beans")} />
          <Row label="Descale" value={isDue(m) ? "Due now" : `In ${m.descaleIn} brews`} urgent={isDue(m)} onPress={() => go("descale")} />
        </>
      )}
      <Row label="Notifications" value={count ? `${count} on` : "Off"} onPress={() => go("notifications")} />
      <Row label="What the taste means" onPress={() => go("taste-guide")} />
    </div>
  )
}

/* ---------- the machine: its name ---------- */

/** "Ondo": the name a word you rename in place (no room: his "I don't want to do this step of configuring location") */
export function NameSentence({ ctx, className }: { ctx: R5Ctx; className?: string }) {
  const { machine: m, setMachine } = ctx
  const [editing, setEditing] = useState(false)
  return (
    <Statement className={className}>
      {editing ? (
        <input
          className={s.nameInput}
          defaultValue={m.name}
          autoFocus
          maxLength={14}
          size={Math.max(2, m.name.length)}
          aria-label="Name"
          onBlur={(e) => {
            setMachine({ name: e.currentTarget.value.trim() || m.name })
            setEditing(false)
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      ) : (
        <Word onPress={() => setEditing(true)} label="Rename">
          {m.name}
        </Word>
      )}
    </Statement>
  )
}
/** kept as an export only: nothing shows a room any more */
export const RoomPicker = ({ ctx }: { ctx: R5Ctx }) => (
  <Segmented label="Room" options={ROOMS.map((r) => ({ id: r, label: r }))} value={ctx.machine.room} onChange={(room) => ctx.setMachine({ room })} className={s.rooms} />
)
/** a quiet way to forget it: the first tap asks, the second forgets it and starts the first run again */
export function Forget({ ctx, className }: { ctx: R5Ctx; className?: string }) {
  const [armed, setArmed] = useState(false)
  return (
    <button
      className={`${s.forget} ${className ?? ""}`}
      data-armed={armed || undefined}
      onClick={() => {
        if (!armed) return setArmed(true)
        ctx.setMachine({ paired: false })
        ctx.go("pair-hello")
      }}
    >
      {armed ? `Tap again to forget ${ctx.machine.name}` : "Forget this machine"}
    </button>
  )
}
export const MachineFacts = () => (
  <div className={s.rows}>
    <Fact label="Wi-Fi" value="Home" />
    <Fact label="Firmware" value="Up to date" />
  </div>
)

/* ---------- notifications ---------- */

export function Switches() {
  const { n, set } = useNotifs()
  return (
    <div className={s.rows}>
      {NOTIFS.map((x) => (
        <div key={x.id} className={s.switchRow}>
          <span>{x.line}</span>
          <Segmented
            label={x.line}
            options={[
              { id: "off", label: "Off" },
              { id: "on", label: "On" },
            ]}
            value={n[x.id] ? "on" : "off"}
            onChange={(v) => set(x.id, v === "on")}
            className={s.switch}
          />
        </div>
      ))}
    </div>
  )
}

/* ---------- care: the fill ---------- */

/**
 * The level as the machine reads it while you pour: live, it rises from where it was to full, a cup at a time (the
 * water every 0.45 s, the beans every 0.2 s), after a breath; frozen, it stays where the shot set it
 */
export function useFill(ctx: R5Ctx, k: Supply) {
  const start = Math.min(FULL[k], ctx.machine[k])
  const [level, setLevel] = useState(start)
  useEffect(() => {
    if (ctx.still) return
    let t = 0
    const tick = () => {
      setLevel((l) => {
        if (l >= FULL[k]) return l
        t = window.setTimeout(tick, k === "water" ? 450 : 200)
        return l + 1
      })
    }
    t = window.setTimeout(tick, 900)
    return () => window.clearTimeout(t)
  }, [ctx.still, k])
  return { level, full: FULL[k], isFull: level >= FULL[k] }
}

export const CARE_WORDS: Record<Supply, { todo: ReactNode; done: ReactNode; how: string; name: string }> = {
  water: { todo: <>Fill the tank <W>with water</W></>, done: <>The tank is <W>full</W></>, how: "Up to the line is about 8 cups. Ondo reads the level as you pour.", name: "Water in the tank" },
  beans: { todo: <>Fill the hopper <W>with beans</W></>, done: <>The hopper is <W>full</W></>, how: "Up to the line is about 20 cups. Ondo weighs them as you pour.", name: "Beans in the hopper" },
}
/** Done: it's full (the machine says so), then back to where you came from */
export const CareBar = ({ ctx, k }: { ctx: R5Ctx; k: Supply }) => (
  <Bar
    label="Done"
    alarm={false}
    onPress={() => {
      ctx.setMachine({ [k]: FULL[k] })
      ctx.back()
    }}
  >
    <Key onPress={ctx.back}>Later</Key>
  </Bar>
)

/* ---------- descaling ---------- */

/** about 20 minutes: rinse 4, descale 12, rinse again 4 */
export const DESCALE_MIN = 20
export const STAGES = [
  { id: "rinse", name: "Rinse", verb: "Rinsing", min: 4 },
  { id: "descale", name: "Descale", verb: "Descaling", min: 12 },
  { id: "again", name: "Rinse again", verb: "Rinsing again", min: 4 },
] as const
export const stageAt = (p: number) => {
  let t = p * DESCALE_MIN
  for (let i = 0; i < STAGES.length; i++) {
    if (t < STAGES[i].min || i === STAGES.length - 1) return { i, stage: STAGES[i], within: Math.min(1, t / STAGES[i].min) }
    t -= STAGES[i].min
  }
  return { i: 2, stage: STAGES[2], within: 1 }
}
/** "14:32" left of the 20 minutes */
export const leftAt = (p: number) => {
  const sec = Math.max(0, Math.round((1 - p) * DESCALE_MIN * 60))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`
}
/** after a run the next one is due in 60 brews */
export const DESCALE_EVERY = 60

/**
 * The run's progress: live, 0 → 1 in a quickened 15 s, then the machine is descaled and it moves on to descale-done;
 * frozen, as the shot or frame sets it (ctx.progress)
 */
export function useRun(ctx: R5Ctx) {
  const [p, setP] = useState(ctx.still ? ctx.progress : 0)
  const done = useRef(false)
  useEffect(() => {
    if (ctx.still) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const x = Math.min(1, (t - t0) / 15000)
      setP(x)
      if (x >= 1 && !done.current) {
        done.current = true
        ctx.setMachine({ descaleIn: DESCALE_EVERY })
        ctx.go("descale-done")
      } else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.still])
  return ctx.still ? ctx.progress : p
}

/** three segments, as long as their stages; the one on now fills; each stage's name under it */
export function StageLine({ p, names = true }: { p: number; names?: boolean }) {
  const { i, within } = stageAt(p)
  return (
    <div className={s.stageLine} aria-label={`${STAGES[i].name}, ${Math.round(p * 100)} %`}>
      {STAGES.map((st, k) => (
        <div key={st.id} className={s.stageCol} style={{ flexGrow: st.min }}>
          <span className={s.stageTrack}>
            <i style={{ width: `${k < i ? 100 : k === i ? Math.round(within * 1000) / 10 : 0}%` }} />
          </span>
          {names && (
            <span className={s.stageName} data-on={k === i || undefined}>
              {st.name}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

/** Later (a key: back without starting), Start; while the tank is low, filling it comes first */
export const DescaleBar = ({ ctx }: { ctx: R5Ctx }) => {
  const low = isLow(ctx, "water")
  return (
    <Bar label={low ? "Fill the tank" : "Start"} alarm={false} onPress={() => ctx.go(low ? "care-water" : "descale-run")}>
      <Key onPress={ctx.back}>Later</Key>
    </Bar>
  )
}
/** Stop goes back to the descale page; the machine rinses itself clean */
export const RunBar = ({ ctx }: { ctx: R5Ctx }) => <Bar label="Stop" alarm={false} onPress={ctx.back} />
/** Done: back past the run to where descaling was opened from */
export const DoneBar = ({ ctx }: { ctx: R5Ctx }) => (
  <Bar
    label="Done"
    alarm={false}
    onPress={() => {
      ctx.back()
      ctx.back()
      ctx.back()
    }}
  />
)
/** settings, machine and notifications close with Done */
export const CloseBar = ({ ctx }: { ctx: R5Ctx }) => <Bar label="Done" alarm={false} onPress={ctx.back} />

/** the descale page's words: why, how long, what you need */
export function DescaleWords({ ctx }: { ctx: R5Ctx }) {
  const due = isDue(ctx.machine)
  const low = isLow(ctx, "water")
  return (
    <>
      <Statement>{due ? <>Time to <W>descale</W></> : <>Descale <W>{ctx.machine.name}</W></>}</Statement>
      <Detail className={s.gapS}>
        Scale from the water dulls the taste{due ? "" : `; it's due in ${ctx.machine.descaleIn} brews`}. It takes <W>about 20 minutes</W>, and {ctx.machine.name} does the rest.
      </Detail>
      <Detail className={s.gapM}>
        You'll need
        <br />
        <W>a bottle of descaler</W>
        <br />
        <W>the tank filled to the line</W>
        <br />
        <W>a 1 litre jug under the spout</W>
      </Detail>
      {low && <Warning className={s.gapM}>Fill the tank first: there's water for {cupsWord(ctx.machine.water)}.</Warning>}
    </>
  )
}
export const DoneWords = ({ ctx }: { ctx: R5Ctx }) => (
  <>
    <Statement>
      <W>Descaled</W> and <W>rinsed</W>
    </Statement>
    <Detail className={s.gapS}>
      Empty the jug and fill the tank. The next one is in <W>{ctx.machine.descaleIn} brews</W>.
    </Detail>
  </>
)

/** what the machine's own display says while it descales, and once it's done (its type sized to the display) */
export function DescaleScreen({ p, done, w }: { p: number; done?: boolean; w: number }) {
  const k = w / 91
  return (
    <div className={s.display} style={{ fontSize: 9 * k }}>
      <span>{done ? "Descaled" : stageAt(p).stage.verb}</span>
      <b style={{ fontSize: 20 * k }}>{done ? "Ready" : leftAt(p)}</b>
    </div>
  )
}
