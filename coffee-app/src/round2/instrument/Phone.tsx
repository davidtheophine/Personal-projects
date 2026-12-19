import { useEffect, useRef, useState } from "react"
import { Minus, Plus, X } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import type { BagId } from "../../brew/types"
import { HomeIndicator, PullUp, Sheet, StatusBar } from "../kit"
import { CUP_SIZES, GRINDS, useHome, type Home, type Preset } from "../useHome"
import type { R2PhoneProps } from "../types"
import { CoffeeCard, CoffeeList, Gauges, Key, Light, Segmented, StepRow, TasteSlider, toneOf } from "./parts"
import s from "./instrument.module.css"

/** Instrument: Home and its sheets. The machine's face in aluminium; its water, beans and carafe as three gauges */

export const INK = "#141518"
const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
const cupsWord = (n: number) => (n === 1 ? "cup" : "cups")
const PM = { down: Minus, up: Plus }
/** "Pink Bourbon Thermal Shock" → "Pink Bourbon", where a sentence needs it short */
const shortName = (name: string) => name.split(" ").slice(0, 2).join(" ")

export function Phone(props: R2PhoneProps) {
  return <InstrumentPhone {...props} />
}

/** `nudge` starts the preset changed (the canvas's frame of the settings sheet once he's moved something) */
export function InstrumentPhone({ state, bag, sheet, still, scanStep, onSheet, nudge }: R2PhoneProps & { nudge?: Partial<Preset> }) {
  const home = useHome(state, bag, { still, sheet, onSheet, scanStep })
  const nudged = useRef(false)
  useEffect(() => {
    if (nudge && !nudged.current) {
      nudged.current = true
      home.setPreset(nudge)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const locked = home.phase === "brewing" || home.phase === "offline"
  const darkFoot = home.sheet === "scan" && home.scan.step !== "found"
  return (
    <div className={cx(s.tokens, s.face, s.phone)}>
      <StatusBar ink={INK} />
      <main className={s.home}>
        <StateLine home={home} still={still} />
        <Gauges home={home} onCups={() => home.open("brew")} />
        <CoffeeCard bag={home.bag} onOpen={() => home.open("coffee")} />
        <Action home={home} />
      </main>
      <PullUp onOpen={() => home.open("settings")} disabled={locked} className={s.pull}>
        <span className={s.tBody}>{home.presetLine}</span>
      </PullUp>
      <HomeIndicator ink={darkFoot ? "#fff" : INK} />

      <Sheet open={home.sheet === "settings"} onClose={home.close} still={still} label="Settings" className={s.sheet}>
        <SettingsSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "brew"} onClose={home.close} still={still} label="Brew" className={s.sheet}>
        <BrewSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "coffee"} onClose={home.close} still={still} label="Your coffees" className={s.sheet}>
        <CoffeeSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "scan"} onClose={home.close} still={still} label="Scan a bag" full className={cx(s.sheet, s.scanSheet)}>
        <ScanView home={home} still={still} />
      </Sheet>
    </div>
  )
}

/* ---------- Home ---------- */

/** What the machine is doing: the light, a few words, one line */
function StateLine({ home, still }: { home: Home; still?: boolean }) {
  const { phase } = home
  const words = { ready: "Ready", water: "Low on water", brewing: home.timeLeft, done: "Ready to pour", offline: "Offline" }[phase]
  const support = {
    ready: home.schedule ? `Next brew ${home.schedule.label.toLowerCase()} at ${home.schedule.time}` : "Nothing scheduled",
    water: home.waterCups === 0 ? "Not enough for a cup" : `Enough for ${home.waterCups} ${cupsWord(home.waterCups)}`,
    brewing: `${home.stageDetail} · Ready at ${home.readyAt}`,
    done: `${home.cups} ${cupsWord(home.cups)} of ${home.bag.name}`,
    offline: (
      <>
        Can't reach the machine in the Kitchen.
        <br />
        Check it's on.
      </>
    ),
  }[phase]
  return (
    <header className={s.state}>
      <div className={s.stateRow}>
        <Light tone={toneOf(phase)} breathe={phase === "brewing" && !still} />
        <h1 className={phase === "brewing" ? s.tFigL : s.tTitle} aria-live="polite">
          {words}
        </h1>
      </div>
      <p className={cx(s.tBody, s.support)}>{support}</p>
    </header>
  )
}

/** The one action, and the room kept above it for the reason it can't run */
function Action({ home }: { home: Home }) {
  const brew = `Brew ${home.cups} ${cupsWord(home.cups)}`
  const reason =
    home.phase === "water" && home.blocked ? (
      <button type="button" className={cx(s.tBody, s.reason)} onClick={home.refill}>
        {home.blocked}
      </button>
    ) : (
      <div className={s.reason} aria-hidden />
    )
  const key = {
    ready: <Key onPress={home.start}>{brew}</Key>,
    water: (
      <Key onPress={home.start} disabled>
        {brew}
      </Key>
    ),
    brewing: (
      <Key tone="secondary" onPress={home.stop}>
        Stop
      </Key>
    ),
    done: <Key onPress={home.finish}>Done</Key>,
    offline: (
      <Key onPress={home.retry} disabled={home.reconnecting}>
        {home.reconnecting ? "Connecting…" : "Try again"}
      </Key>
    ),
  }[home.phase]
  return (
    <>
      {reason}
      {key}
    </>
  )
}

/* ---------- the sheets ---------- */

function SettingsSheet({ home }: { home: Home }) {
  const p = home.preset
  const g = GRINDS.indexOf(p.grind)
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  return (
    <div className={s.sheetBody}>
      <h2 className={cx(s.tTitle, s.balance)}>{home.bag.name}</h2>
      <p className={cx(s.tBody, s.sheetSub)}>Set from the bag. Changes stay with this coffee.</p>
      <div className={s.block}>
        <div className={s.blockHead}>
          <span className={s.tBody}>Taste</span>
          <span className={s.tLabel}>{home.tasteWord}</span>
        </div>
        <div>
          <TasteSlider value={p.taste} onChange={(taste) => home.setPreset({ taste })} />
          <div className={cx(s.tCaption, s.ends)}>
            <span>Brighter</span>
            <span>Richer</span>
          </div>
        </div>
      </div>
      <div className={s.rows}>
        <StepRow label="Temperature" value={`${p.tempC} °C`} mono icons={PM} atMin={p.tempC <= 86} atMax={p.tempC >= 98} onDown={() => home.setPreset({ tempC: clamp(p.tempC - 1, 86, 98) })} onUp={() => home.setPreset({ tempC: clamp(p.tempC + 1, 86, 98) })} />
        <StepRow label="Ratio" value={`1:${p.ratio}`} mono icons={PM} atMin={p.ratio <= 14} atMax={p.ratio >= 18} onDown={() => home.setPreset({ ratio: clamp(p.ratio - 0.5, 14, 18) })} onUp={() => home.setPreset({ ratio: clamp(p.ratio + 0.5, 14, 18) })} />
        <StepRow label="Grind" value={p.grind} icons={PM} atMin={g <= 0} atMax={g >= GRINDS.length - 1} onDown={() => home.setPreset({ grind: GRINDS[clamp(g - 1, 0, GRINDS.length - 1)] })} onUp={() => home.setPreset({ grind: GRINDS[clamp(g + 1, 0, GRINDS.length - 1)] })} />
        <StepRow label="Bloom" value={`${p.bloomS} s`} mono icons={PM} atMin={p.bloomS <= 20} atMax={p.bloomS >= 60} onDown={() => home.setPreset({ bloomS: clamp(p.bloomS - 5, 20, 60) })} onUp={() => home.setPreset({ bloomS: clamp(p.bloomS + 5, 20, 60) })} />
      </div>
      <div className={s.resetSlot}>
        {home.changed && (
          <Key tone="secondary" onPress={home.resetPreset}>
            Back to {shortName(home.bag.name)}'s preset
          </Key>
        )}
      </div>
    </div>
  )
}

function BrewSheet({ home }: { home: Home }) {
  const cups = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, label: String(i + 1) }))
  const sizes = CUP_SIZES.map((c) => ({ id: c.id, label: c.label, sub: `${c.ml} ml` }))
  return (
    <div className={s.sheetBody}>
      <h2 className={s.tTitle}>Brew</h2>
      <div className={s.block}>
        <div className={s.blockHead}>
          <span className={s.tBody}>Cups</span>
        </div>
        <Segmented label="Cups" options={cups} value={home.cups} onChange={home.setCups} mono />
      </div>
      <div className={s.block}>
        <div className={s.blockHead}>
          <span className={s.tBody}>Amount, each cup</span>
        </div>
        <Segmented label="Amount, each cup" options={sizes} value={home.size.id} onChange={home.setSize} />
      </div>
      <div className={s.total}>
        <span className={s.tBody}>Total</span>
        <span className={s.tFig}>{home.volumeMl.toLocaleString("en-US")} ml</span>
      </div>
      <div className={cx(s.tBody, s.reason, s.red)} aria-live="polite">
        {home.blocked && home.phase !== "brewing" ? home.blocked : null}
      </div>
      <Key onPress={home.start} disabled={!!home.blocked || home.phase === "brewing"}>
        Brew {home.cups} {cupsWord(home.cups)}
      </Key>
    </div>
  )
}

function CoffeeSheet({ home }: { home: Home }) {
  // the coffee in the machine first, then the others; the order holds while the sheet is open
  const [order] = useState<BagId[]>(() => [home.bag.id, ...home.coffees.filter((b) => b.id !== home.bag.id).map((b) => b.id)])
  const coffees = order.map((id) => home.coffees.find((b) => b.id === id)!)
  return (
    <div className={s.sheetBody}>
      <h2 className={s.tTitle}>Coffee</h2>
      <p className={cx(s.tBody, s.sheetSub)}>Tap one to put it in the machine.</p>
      <CoffeeList
        coffees={coffees}
        current={home.bag.id}
        onPick={(id) => {
          if (id !== home.bag.id) home.setBag(id)
          home.close()
        }}
      />
      <div className={s.reason} aria-hidden />
      <Key onPress={() => home.open("scan")}>Scan a bag</Key>
    </div>
  )
}

/** Scan a bag: a plain dark camera, a viewfinder, the bag a flat shape in its label colour */
function ScanView({ home, still }: { home: Home; still?: boolean }) {
  const reduce = useReducedMotion()
  const { step, found } = home.scan
  return (
    <div className={s.scan}>
      <StatusBar ink="#fff" />
      <button type="button" className={s.scanClose} onClick={home.close} aria-label="Close the camera">
        <X size={18} strokeWidth={2.25} aria-hidden />
      </button>
      <div className={s.finder} aria-hidden>
        <span className={s.bag} style={{ background: found.label.colour }} />
        {["tl", "tr", "bl", "br"].map((c) => (
          <span key={c} className={s.corner} data-c={c} />
        ))}
      </div>
      {step !== "found" && (
        <>
          <p className={cx(s.tBody, s.hint)} aria-live="polite">
            {step === "reading" ? "Reading the label…" : "Hold the bag's front in the frame"}
          </p>
          <button type="button" className={s.shutter} onClick={home.capture} disabled={step !== "aim"} aria-label="Read the bag" />
        </>
      )}
      {step === "found" && (
        <motion.div className={s.found} initial={still || reduce ? false : { y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
          <h2 className={cx(s.tTitle, s.balance)}>{found.name}</h2>
          <p className={cx(s.tBody, s.foundFacts)}>
            {found.roaster}
            <br />
            {found.country} · {found.process}
          </p>
          <p className={cx(s.tBody, s.foundRecipe)}>
            Brews at {found.recipe.tempC} °C, {found.recipe.ratio}, {found.recipe.grind.toLowerCase()}
          </p>
          <div className={s.foundActions}>
            <Key onPress={home.useFound}>Use this coffee</Key>
            <Key tone="quiet" onPress={() => home.open("scan")}>
              Scan again
            </Key>
          </div>
        </motion.div>
      )}
    </div>
  )
}
