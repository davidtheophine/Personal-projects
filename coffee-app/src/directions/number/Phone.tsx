import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { Circle, CloseGlyph, Keypad, Label, Level, Pill, Roll, ScanGlyph, Status, TabPill, TasteScale, Word, recipeLine, stepOf, strengthOf, surface } from "./parts"
import s from "./number.module.css"

/** The number: the phone. Home says one figure and one word; the Brew sheet rises over it */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  return <Screen brew={brew} bag={bag} sheet={screen === "brew"} onScreen={onScreen} />
}

const cupsWord = (n: number) => (n === 1 ? "cup" : "cups")

/** What Home says in each phase: the figure, its unit, the word, the quiet line, and the tab's live figure */
export function sayOf(brew: Brew) {
  const { phase, machine } = brew
  if (phase === "brewing")
    return { figure: brew.timeLeft, unit: "", word: brew.stage.label, quiet: brew.stage.id === "pour" ? `${brew.stageDetail} · ${brew.cups} ${cupsWord(brew.cups)}` : `${brew.cups} ${cupsWord(brew.cups)} · ${brew.strengthWord}`, live: brew.timeLeft }
  if (phase === "scheduled") return { figure: machine.schedule.time, unit: "", word: machine.schedule.label, quiet: `${machine.schedule.cups} cups, ${machine.schedule.inText}`, live: machine.schedule.time }
  if (phase === "water" || brew.blocked) return { figure: String(machine.water.cups), unit: "cups of water", word: "Needs water", quiet: "Fill the tank; Ondo sees it go in.", live: String(machine.water.cups) }
  if (phase === "done") return { figure: String(brew.cups), unit: cupsWord(brew.cups), word: "ready to pour", quiet: "Best in the next half hour.", live: String(brew.cups) }
  return { figure: String(brew.cups), unit: cupsWord(brew.cups), word: "Ready", quiet: brew.strengthWord, live: String(brew.cups) }
}

/** The whole phone, drawn from a brew: Phone runs it live; the board passes frozen ones (the cup ready) */
export function Screen({ brew, bag, sheet, onScreen }: { brew: Brew; bag: Bag; sheet?: boolean; onScreen?: PhoneProps["onScreen"] }) {
  const reduce = useReducedMotion()
  const done = brew.phase === "done"
  const say = sayOf(brew)
  const water = brew.phase === "water" || (!!brew.blocked && brew.phase === "ready")
  return (
    <motion.div
      className={s.root}
      style={surface(bag, done)}
      animate={{ backgroundColor: done ? bag.label.colour : "#ffffff" }}
      initial={false}
      transition={{ duration: 0.48, ease: [0.4, 0, 0.2, 1] }}
    >
      <Status />
      <header className={s.top}>
        <button type="button" className={s.machine}>
          <span className={s.machineDot} aria-hidden />
          Kitchen
        </button>
        <Circle label="Scan a new bag">
          <ScanGlyph />
        </Circle>
      </header>

      <section className={s.hero}>
        <button type="button" className={s.figureButton} onClick={water ? brew.refill : () => onScreen?.("brew")} aria-label={water ? "The tank is full again" : "Change cups and taste"}>
          <Roll value={say.figure} className={s.figure} />
          {say.unit && <span className={s.unit}>{say.unit}</span>}
        </button>
        <p className={s.wordLine}>
          {done ? (
            <span className={s.bagPlain}>{bag.name},&nbsp;</span>
          ) : (
            <>
              <Label bag={bag} />
              <span className={s.dot} aria-hidden>
                ·
              </span>
            </>
          )}
          <Word text={say.word} />
        </p>
        <p className={s.quiet}>{say.quiet}</p>
      </section>

      <section className={s.foot}>
        <div className={s.levels}>
          {!water && <Level cups={brew.machine.water.cups} what="water" low={brew.machine.water.low} onClick={brew.refill} />}
          <Level cups={brew.machine.beans.cups} what="beans" low={brew.machine.beans.low} />
        </div>
        {water && <p className={s.reason}>{brew.blocked ?? `Add water to brew ${brew.cups} cups`}</p>}
        <div className={s.actions}>
          {brew.phase === "brewing" ? (
            <Pill kind="quiet" onClick={brew.stop}>
              Stop
            </Pill>
          ) : done ? (
            <Pill onClick={brew.stop}>How was it?</Pill>
          ) : brew.phase === "scheduled" ? (
            <>
              <Pill kind="quiet" onClick={() => onScreen?.("brew")}>
                Change
              </Pill>
              <Pill onClick={brew.start}>Brew now</Pill>
            </>
          ) : (
            <>
              <Pill kind="quiet" onClick={() => onScreen?.("brew")}>
                Adjust
              </Pill>
              <Pill kind={water ? "off" : "primary"} onClick={brew.start}>
                Brew
              </Pill>
            </>
          )}
        </div>
        <TabPill live={say.live} />
      </section>
      <div className={s.homeBar} aria-hidden />

      <AnimatePresence initial={false}>
        {sheet && (
          <motion.div key="scrim" className={s.scrim} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onClick={() => onScreen?.("home")} />
        )}
        {sheet && (
          <motion.div
            key="sheet"
            className={s.sheet}
            style={surface(bag)}
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 380, damping: 40 }}
          >
            <BrewSheet brew={brew} bag={bag} onClose={() => onScreen?.("home")} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/** The Brew sheet: cups as one figure you key in, taste as a word over a number scale, and Start */
export function BrewSheet({ brew, bag, onClose }: { brew: Brew; bag: Bag; onClose?: () => void }) {
  const step = stepOf(brew.strength)
  return (
    <div className={s.sheetBody}>
      <div className={s.grabber} aria-hidden />
      <header className={s.sheetTop}>
        <div className={s.sheetBag}>
          <Label bag={bag} />
          <span className={s.sheetRoaster}>{bag.roaster}</span>
        </div>
        <Circle label="Close" onClick={onClose}>
          <CloseGlyph />
        </Circle>
      </header>

      <div className={s.sheetFigure}>
        <Roll value={String(brew.cups)} className={s.figureSheet} />
        <span className={s.unit}>{cupsWord(brew.cups)}</span>
      </div>
      <Keypad value={brew.cups} onPick={brew.setCups} />

      <div className={s.sheetTaste}>
        <p className={s.word}>
          <Word text={brew.strengthWord} />
        </p>
        <TasteScale step={step} onPick={(n) => brew.setStrength(strengthOf(n))} />
      </div>

      <div className={s.sheetFoot}>
        {brew.blocked ? <p className={s.reason}>{brew.blocked}</p> : <p className={s.recipe}>{recipeLine(bag, step)}</p>}
        <div className={s.actions}>
          <Pill kind="quiet" onClick={onClose}>
            Schedule
          </Pill>
          <Pill
            kind={brew.blocked ? "off" : "primary"}
            onClick={() => {
              brew.start()
              onClose?.()
            }}
          >
            Start
          </Pill>
        </div>
      </div>
    </div>
  )
}
