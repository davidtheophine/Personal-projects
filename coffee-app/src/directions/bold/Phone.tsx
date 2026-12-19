import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { BagArt, Cup, Icon, Jug, Machine, type Ring } from "./draw"
import { BrewControl, CupsControl, LevelItem, SquareButton, StatusBar, TasteControl, cx, plural } from "./ui"
import s from "./bold.module.css"

/** Bold illustration: the phone, Home and the Brew sheet */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  return (
    <PhoneBody
      brew={brew}
      bag={bag}
      still={still}
      sheet={screen === "brew"}
      onOpen={() => onScreen?.("brew")}
      onClose={() => onScreen?.("home")}
    />
  )
}

/** The phone for a brew it's given (the board draws "Ready to pour" this way) */
export function PhoneBody({ brew, bag, still, sheet, onOpen, onClose }: { brew: Brew; bag: Bag; still?: boolean; sheet: boolean; onOpen?: () => void; onClose?: () => void }) {
  return (
    <div className={cx(s.vars, s.root)}>
      <StatusBar />
      <Home brew={brew} bag={bag} still={still} onOpen={onOpen} />
      <AnimatePresence initial={false}>
        {sheet && (
          <Sheet
            key="sheet"
            brew={brew}
            bag={bag}
            onClose={onClose}
            onStart={() => {
              brew.start()
              onClose?.()
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

const STAGE_LINE = {
  heat: (t: number) => `Heating the water to ${t}°.`,
  bloom: () => "Blooming: the grounds let go of their gas.",
  pour: () => "Pouring slowly, in four pulses.",
  drawdown: () => "Drawing down. Nearly there.",
}

/** What the screen says, by state: the friendly expert's line */
function words(brew: Brew, bag: Bag) {
  const r = bag.recipe
  const { machine } = brew
  switch (brew.phase) {
    case "brewing":
      return { head: `${brew.timeLeft} to go`, body: `${STAGE_LINE[brew.stage.id](r.tempC)} ${bag.name}, ${plural(brew.cups, "cup")}.` }
    case "done":
      return { head: "Ready to pour.", body: `${plural(brew.cups, "cup")} of ${bag.name}. How was it? Your answer tunes the next one.` }
    case "scheduled":
      return { head: `${machine.schedule.label}, ${machine.schedule.time}.`, body: `${plural(machine.schedule.cups, "cup")} of ${bag.name}, ${machine.schedule.inText}. Leave the carafe on the base.` }
    case "water":
      return { head: "Needs water.", body: `The tank's down to a splash. Fill it to the line and it's good for ${Math.floor(machine.water.capacity / 0.25)} cups.` }
    default: {
      const n = bag.dialIn.tastings
      const tail =
        bag.dialIn.word === "Dialed in"
          ? `dialed in at ${r.tempC}° and ${r.ratio}.`
          : bag.dialIn.word === "Learning"
            ? `still learning it: ${n === 1 ? "one tasting" : `${n} tastings`} so far.`
            : `a new bag. Your first cup sets where it starts.`
      return { head: "Ready when you are.", body: `${bag.name} from ${bag.roaster}, ${tail}` }
    }
  }
}

function Home({ brew, bag, still, onOpen }: { brew: Brew; bag: Bag; still?: boolean; onOpen?: () => void }) {
  const { machine, phase } = brew
  const w = words(brew, bag)
  const ring: Ring = phase === "brewing" ? brew.progress : phase === "scheduled" ? "dashed" : phase === "water" ? "off" : "lit"
  const waterFrac = machine.water.now / machine.water.capacity
  const beansFrac = machine.beans.now / machine.beans.capacity
  const coffee = phase === "brewing" ? brew.progress * 0.86 : phase === "done" ? 0.86 : 0
  const live = phase === "ready" || phase === "brewing" || phase === "done"

  const companion =
    phase === "done" ? <Cup w={130} steam live={!still} /> : phase === "water" ? <Jug w={108} water={0.78} /> : <BagArt bag={bag} w={116} />

  const nudge = (dir: -1 | 0 | 1) => {
    brew.setStrength(Math.max(0, Math.min(1, brew.strength + dir * 0.25)))
    brew.stop()
  }

  return (
    <div className={s.home}>
      <div className={s.top}>
        <span className={cx(s.ringMark, !live && phase !== "scheduled" && s.ringMarkOff)} />
        <span className={s.place}>Kitchen</span>
        <span className={s.placeSub}>Ondo</span>
      </div>
      <div className={s.hero}>
        <Machine w={214} ring={ring} coffee={coffee} water={waterFrac} beans={beansFrac} drip={phase === "brewing"} dryTank={phase === "water"} />
        <div style={{ marginBottom: phase === "done" ? -6 : 0 }}>{companion}</div>
      </div>
      <div className={s.words}>
        <h1 className={s.headL}>{w.head}</h1>
        <p className={s.body}>{w.body}</p>
      </div>
      <div className={s.levels}>
        <LevelItem kind="water" level={machine.water} onFix={brew.refill} />
        <LevelItem kind="beans" level={machine.beans} />
      </div>
      <div className={s.actions}>
        {phase === "done" ? (
          <div className={s.row}>
            <button type="button" className={cx(s.btn, s.chip)} onClick={() => nudge(-1)}>
              Brighter
            </button>
            <button type="button" className={cx(s.btn, s.chip)} onClick={() => nudge(0)}>
              Just right
            </button>
            <button type="button" className={cx(s.btn, s.chip)} onClick={() => nudge(1)}>
              Richer
            </button>
          </div>
        ) : (
          <BrewControl
            brew={brew}
            onStart={brew.start}
            side={phase === "brewing" ? <SquareButton icon="stop" label="Stop" onClick={brew.stop} /> : <SquareButton icon="sliders" label="Cups and taste" onClick={onOpen} />}
          />
        )}
      </div>
    </div>
  )
}

function Sheet({ brew, bag, onClose, onStart }: { brew: Brew; bag: Bag; onClose?: () => void; onStart: () => void }) {
  const reduce = useReducedMotion()
  const r = bag.recipe
  const sheetBrew = { ...brew, phase: brew.phase === "brewing" ? ("brewing" as const) : ("ready" as const) }
  return (
    <>
      <motion.div className={s.scrim} onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} />
      <motion.div
        className={s.sheet}
        role="dialog"
        aria-label="Brew"
        initial={reduce ? { opacity: 0 } : { y: "100%" }}
        animate={reduce ? { opacity: 1 } : { y: 0 }}
        exit={reduce ? { opacity: 0 } : { y: "100%", transition: { type: "spring", stiffness: 520, damping: 46 } }}
        transition={{ type: "spring", stiffness: 420, damping: 38 }}
      >
        <span className={s.grabber} />
        <div className={s.sheetHead}>
          <BagArt bag={bag} w={52} />
          <div className={s.sheetTitle}>
            <h2 className={s.headM}>{bag.name}</h2>
            <span className={s.recipe}>
              {r.tempC}° · {r.ratio} · {r.grind} · bloom {r.bloomS} s
            </span>
          </div>
          <button type="button" className={cx(s.btn, s.round)} aria-label="Close" onClick={onClose}>
            <Icon name="close" w={20} />
          </button>
        </div>
        <div className={s.section} style={{ marginTop: 30 }}>
          <CupsControl cups={brew.cups} water={brew.machine.water.cups} onCups={brew.setCups} />
        </div>
        <div className={s.section} style={{ marginTop: 30 }}>
          <TasteControl strength={brew.strength} word={brew.strengthWord} onStrength={brew.setStrength} />
        </div>
        <div className={s.section} style={{ marginTop: 34, paddingLeft: 4 }}>
          <BrewControl brew={sheetBrew} onStart={onStart} />
        </div>
      </motion.div>
    </>
  )
}
