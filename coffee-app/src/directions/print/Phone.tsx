import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Brew, Bag } from "../../brew/types"
import type { PhoneProps } from "../types"
import { BagBlock, BrewPanel, CupsRow, Levels, Masthead, Reason, RecipeTable, StatusBar, TasteCheck, TasteScale, Ticket, TickBox, type TicketData } from "./parts"
import { recipeFor } from "./ink"
import s from "./print.module.css"

const FEED = { type: "spring" as const, stiffness: 170, damping: 26, mass: 1 }
const SHEET = { type: "spring" as const, stiffness: 420, damping: 40 }
const fmtLen = (secs: number) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`
const TOTAL = 290

export function ticketOf(brew: Brew, bag: Bag, kind: TicketData["kind"]): TicketData {
  return {
    kind,
    bag,
    cups: brew.cups,
    strength: brew.strength,
    strengthWord: brew.strengthWord,
    progress: brew.progress,
    stageDetail: brew.stageDetail,
    stageLabel: brew.stage.label,
    timeLeft: brew.timeLeft,
    secondsLeft: brew.secondsLeft,
    schedule: brew.machine.schedule,
  }
}

/** Roaster's print: the phone. Home is the card in the box; the Brew sheet is the order slip laid over it */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  const reduce = useReducedMotion()
  const live = !still
  const motionOn = live && !reduce
  const [later, setLater] = useState(false) // scheduled from the sheet
  const [when, setWhen] = useState<"now" | "later">("now")
  const [mark, setMark] = useState<number | null>(null)
  const phase = later && brew.phase === "ready" ? "scheduled" : brew.phase
  const lowWord = brew.strengthWord.toLowerCase()

  const start = () => {
    setLater(false)
    setMark(null)
    brew.start()
  }
  const clear = () => {
    setLater(false)
    brew.stop()
  }
  const ticketKind = phase === "brewing" || phase === "done" || phase === "scheduled" ? phase : null

  return (
    <div className={`${s.scope} ${s.root} ${s.paper}`}>
      <div className={s.home}>
        <StatusBar />
        <div className={s.page}>
          <Masthead />
          <BagBlock bag={bag} compact={!!ticketKind} />
          <div style={{ height: ticketKind ? 20 : 22, flex: "none" }} />
          {/* the slot: the ticket feeds out from under this line */}
          <div className={s.slotClip} style={{ flex: "none" }}>
            <AnimatePresence initial={false} mode="popLayout">
              {ticketKind ? (
                <motion.div
                  key={`t-${ticketKind}`}
                  initial={motionOn ? { y: "-104%" } : reduce && live ? { opacity: 0 } : false}
                  animate={{ y: 0, opacity: 1 }}
                  exit={motionOn ? { opacity: 0, transition: { duration: 0.14 } } : { opacity: 0, transition: { duration: 0 } }}
                  transition={reduce ? { duration: 0.16 } : FEED}
                >
                  <Ticket t={ticketOf(brew, bag, ticketKind)} animate={motionOn} showName={false} onCancel={live ? clear : undefined} />
                </motion.div>
              ) : (
                <motion.div key="table" initial={live ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                  <RecipeTable bag={bag} strength={brew.strength} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {phase === "done" ? (
            <TasteCheck mark={mark} onMark={live ? setMark : undefined} draw={motionOn} />
          ) : (
            <Levels machine={brew.machine} bag={ticketKind ? undefined : bag} onRefill={live ? brew.refill : undefined} />
          )}
          <div style={{ flex: 1, minHeight: 24 }} />
        </div>
        <div className={s.foot}>
          {phase === "ready" && !brew.blocked && (
            <button type="button" className={s.order} onClick={() => onScreen?.("brew")}>
              <span className={s.orderText}>
                For <b>{brew.cups}</b> {brew.cups === 1 ? "cup" : "cups"}, {lowWord}
              </span>
              <span className={s.link}>Change</span>
            </button>
          )}
          {brew.blocked && (phase === "ready" || phase === "water") && (
            <Reason text={brew.blocked} action={brew.machine.water.low ? "Filled it" : "Change"} onAction={live ? (brew.machine.water.low ? brew.refill : () => onScreen?.("brew")) : undefined} />
          )}
          {(phase === "ready" || phase === "water") && <BrewPanel mode={brew.blocked ? "off" : "rest"} label={`Brew ${brew.cups} ${brew.cups === 1 ? "cup" : "cups"}`} len={fmtLen(TOTAL)} onClick={start} />}
          {phase === "scheduled" && <BrewPanel mode="rest" label="Brew now" len={fmtLen(TOTAL)} onClick={start} />}
          {phase === "brewing" && <BrewPanel mode="run" label="Stop brewing" progress={brew.progress} onClick={clear} />}
          {phase === "done" && <BrewPanel mode="run" label="Done" len={mark === null ? "Clear the ticket" : "Saved"} progress={0} onClick={clear} />}
        </div>
        <div className={s.footGap} />
        <div className={s.homeBar} />
        <div style={{ height: 8, flex: "none" }} />
      </div>

      <AnimatePresence initial={false}>
        {screen === "brew" && (
          <Sheet
            key="sheet"
            bag={bag}
            brew={brew}
            when={when}
            setWhen={setWhen}
            live={live}
            motionOn={motionOn}
            reduce={!!reduce}
            onClose={() => onScreen?.("home")}
            onStart={() => {
              if (when === "later") setLater(true)
              else start()
              onScreen?.("home")
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function Sheet({ bag, brew, when, setWhen, live, motionOn, reduce, onClose, onStart }: { bag: Bag; brew: Brew; when: "now" | "later"; setWhen: (w: "now" | "later") => void; live: boolean; motionOn: boolean; reduce: boolean; onClose: () => void; onStart: () => void }) {
  const r = recipeFor(bag, brew.strength)
  return (
    <>
      <motion.div className={s.scrim} onClick={onClose} initial={live ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.2 }} />
      <motion.div
        className={`${s.sheet} ${s.paper}`}
        initial={motionOn ? { y: "100%" } : reduce && live ? { opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        exit={motionOn ? { y: "100%", transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } } : { opacity: 0, transition: { duration: 0.16 } }}
        transition={reduce ? { duration: 0.16 } : SHEET}
        role="dialog"
        aria-label="Brew"
      >
        <div className={s.grab} />
        <div className={s.sheetHead}>
          <div>
            <div className={s.sheetKicker}>{`Order slip · ${bag.roaster}`}</div>
            <h2 className={s.nameL}>{bag.name}</h2>
          </div>
          <button type="button" className={s.link} onClick={onClose} style={{ marginTop: 14 }}>
            Close
          </button>
        </div>

        <section className={`${s.sec} ${s.secFirst}`}>
          <div className={s.secLabel}>
            <span className={s.secNum}>1</span>
            <span className={s.secName}>Cups</span>
          </div>
          <div>
            <CupsRow value={brew.cups} onChange={live ? brew.setCups : undefined} live={live} />
            <div className={s.readout}>{`${brew.cups * 250 >= 1000 ? `${brew.cups * 0.25} L` : `${brew.cups * 250} ml`} water · ${brew.cups * 15} g beans`}</div>
          </div>
        </section>

        <section className={s.sec}>
          <div className={s.secLabel}>
            <span className={s.secNum}>2</span>
            <span className={s.secName}>Taste</span>
          </div>
          <div>
            <div className={s.tasteWord} style={{ marginBottom: 2 }}>
              {brew.strengthWord}
            </div>
            <TasteScale value={brew.strength} live={live} onChange={brew.setStrength} />
            <div className={s.readout}>{`${r.temp} °C · ${r.ratio} · ${r.grind} · bloom ${r.bloom} s`}</div>
          </div>
        </section>

        <section className={s.sec}>
          <div className={s.secLabel}>
            <span className={s.secNum}>3</span>
            <span className={s.secName}>When</span>
          </div>
          <div className={s.whenRow}>
            <TickBox on={when === "now"} label="Now" onClick={live ? () => setWhen("now") : undefined} draw={motionOn} seed={4} />
            <TickBox
              on={when === "later"}
              label={
                <span>
                  Tomorrow <span style={{ fontFamily: "var(--mono)" }}>7:00</span>
                </span>
              }
              onClick={live ? () => setWhen("later") : undefined}
              draw={motionOn}
              seed={8}
            />
          </div>
        </section>

        <div className={s.foot} style={{ paddingTop: 8 }}>
          {brew.blocked && <Reason text={brew.blocked} />}
          <BrewPanel
            mode={brew.blocked ? "off" : "rest"}
            label={when === "later" ? "Set for 7:00" : "Start"}
            len={`${brew.cups} ${brew.cups === 1 ? "cup" : "cups"} · ${fmtLen(TOTAL)}`}
            onClick={onStart}
          />
        </div>
        <div className={s.footGap} />
        <div className={s.homeBar} />
        <div style={{ height: 8 }} />
      </motion.div>
    </>
  )
}
