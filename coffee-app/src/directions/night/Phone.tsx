import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Clock, Droplet, SlidersHorizontal, X } from "lucide-react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps, PhoneScreen } from "../types"
import { CupsRing, DarkPill, Edge, HomeIndicator, Pill, PlanView, Round, Segmented, StatusBar, T, TasteEnds, TasteRuler, type Zone } from "./parts"
import s from "./night.module.css"

/** Night console: the phone, Home and the Brew sheet */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  return <NightPhone brew={brew} screen={screen} scheduled={state === "scheduled"} bag={bag} still={still} onScreen={onScreen} />
}

/** The cup ready: the board's frame of the moment the brew finishes (useBrew starts there only by running) */
export function DonePhone({ bag }: { bag: Bag }) {
  const brew = useBrew("ready", { still: true })
  return <NightPhone brew={{ ...brew, phase: "done", progress: 1, secondsLeft: 0, timeLeft: "0:00" }} screen="home" bag={bag} still />
}

const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`
const lower = (xs: string[]) => xs.map((x, i) => (i ? x.toLowerCase() : x)).join(", ")

/** The numbers one step down: the bag's recipe moved by the taste */
export function recipeFor(bag: Bag, cups: number, strength: number) {
  const ratio = parseFloat(bag.recipe.ratio.split(":")[1]) - (strength - 0.5) * 2
  const ml = cups * 250
  return { ml, grams: Math.round(ml / ratio), tempC: bag.recipe.tempC + Math.round((strength - 0.5) * 4), ratio: `1:${ratio.toFixed(1).replace(/\.0$/, "")}`, grind: bag.recipe.grind }
}

type View = "ready" | "brewing" | "done" | "scheduled" | "water"

export function NightPhone({ brew, screen, scheduled: firstScheduled = false, bag, still, onScreen }: { brew: Brew; screen: PhoneScreen; scheduled?: boolean; bag: Bag; still?: boolean; onScreen?: (s: PhoneScreen) => void }) {
  const reduce = useReducedMotion()
  const [scheduled, setScheduled] = useState(firstScheduled)
  const [mode, setMode] = useState(firstScheduled ? 1 : 0)
  const [picked, setPicked] = useState<Zone>(brew.machine.water.low ? "tank" : "hopper")
  const { machine, cups } = brew
  const view: View = brew.phase === "brewing" ? "brewing" : brew.phase === "done" ? "done" : scheduled ? "scheduled" : brew.blocked ? "water" : "ready"
  const open = screen === "brew"
  const go = (sc: PhoneScreen) => onScreen?.(sc)
  const r = recipeFor(bag, cups, brew.strength)

  const onZone = (z: Zone) => {
    setPicked(z)
    if (z === "tank" && (machine.water.low || brew.blocked)) brew.refill()
    if (z === "carafe" && view !== "brewing" && view !== "done") {
      setMode(scheduled ? 1 : 0)
      go("brew")
    }
  }
  const openSheet = (m: number) => {
    setMode(m)
    go("brew")
  }

  /* -------------------------------------------------- the readout: what the screen is about, by state */
  const readout = (() => {
    switch (view) {
      case "brewing":
        return (
          <>
            <p className={s.label}>{bag.name} · {cupsWord(cups)}</p>
            <div className={s.figureXl}>{brew.timeLeft}<small>left</small></div>
            <p className={s.body}>{brew.stage.id === "pour" ? brew.stageDetail : brew.stage.label}</p>
          </>
        )
      case "scheduled":
        return (
          <>
            <p className={s.label}>{machine.schedule.label}, ready at</p>
            <div className={s.figureXl}>{machine.schedule.time}</div>
            <p className={s.body}>{cupsWord(machine.schedule.cups)} of {bag.name} · {machine.schedule.inText}</p>
          </>
        )
      case "done":
        return (
          <>
            <p className={s.label}>{bag.name} · {cupsWord(cups)}</p>
            <h1 className={s.title}>Ready to pour</h1>
            <p className={s.body}>Brewed at {r.tempC} °C, {r.ratio}</p>
          </>
        )
      default:
        return (
          <>
            <div className={s.readoutTop}>
              <span className={s.conn} />
              <p className={s.label}>{machine.room} · {view === "water" ? "Needs water" : "Ready"}</p>
            </div>
            <h1 className={s.title}>{bag.name}</h1>
            <p className={s.body}>{bag.roaster} · {bag.dialIn.word}</p>
          </>
        )
    }
  })()

  /* -------------------------------------------------- the foot: the one action */
  const foot = (() => {
    if (view === "brewing")
      return (
        <div className={s.barCentre}>
          <DarkPill onClick={brew.stop}>
            <span className={s.stopMark} />
            Stop
          </DarkPill>
        </div>
      )
    if (view === "done")
      return (
        <div className={s.check}>
          <div>
            <p className={s.heading}>How was it?</p>
            <p className={s.label} style={{ marginTop: 4 }}>Your answer tunes the next cup</p>
          </div>
          <div className={s.checkRow}>
            {["Brighter", "Just right", "Richer"].map((w, i) => (
              <DarkPill
                key={w}
                onClick={() => {
                  brew.setStrength(brew.strength + (i - 1) * 0.15)
                  brew.stop()
                }}
              >
                {w}
              </DarkPill>
            ))}
          </div>
        </div>
      )
    return (
      <>
        {view === "water" && (
          <p className={s.reason}>
            <Droplet size={16} strokeWidth={2} />
            {brew.blocked}
          </p>
        )}
        <div className={s.bar}>
          <Round label={scheduled ? "Schedule: tomorrow 7:00" : "Schedule"} active={view === "scheduled"} onClick={() => openSheet(1)}>
            <Clock size={22} strokeWidth={1.75} />
          </Round>
          {view === "scheduled" ? (
            <Pill
              onClick={() => {
                setScheduled(false)
                brew.start()
              }}
            >
              Brew now
            </Pill>
          ) : (
            <Pill disabled={view === "water"} onClick={brew.start}>
              {view === "water" ? "Brew" : `Brew ${cupsWord(cups)}`}
            </Pill>
          )}
          <Round label="Cups and taste" onClick={() => openSheet(scheduled ? 1 : 0)}>
            <SlidersHorizontal size={22} strokeWidth={1.75} />
          </Round>
        </div>
      </>
    )
  })()

  const carafe = view === "brewing" ? (brew.progress * cups) / 8 : view === "done" ? cups / 8 : 0

  return (
    <div className={s.root}>
      <motion.div className={s.home} initial={false} animate={open ? { scale: reduce ? 1 : 0.97, opacity: 0.45 } : { scale: 1, opacity: 1 }} transition={still ? { duration: 0 } : T.sheet}>
        <div className={s.scroll}>
          <div className={s.readout}>{readout}</div>
          <div className={s.diagram}>
            <PlanView
              water={machine.water}
              beans={machine.beans}
              carafe={carafe}
              carafeCups={view === "done" ? cups : 0}
              target={view === "brewing" ? cups / 8 : 0}
              carafeWord={view === "brewing" ? "Filling" : undefined}
              ring={view === "brewing" ? brew.progress : view === "done" ? 1 : 0}
              picked={view === "brewing" || view === "done" ? null : picked}
              onZone={onZone}
              still={still}
            />
          </div>
          {view !== "done" && <Details bag={bag} brew={brew} zone={picked === "tank" ? "tank" : "hopper"} />}
        </div>
        <Edge side="top" height={58} />
        <Edge side="bottom" height={view === "done" ? 300 : view === "water" ? 230 : 176} />
        <div className={s.foot}>{foot}</div>
      </motion.div>

      <AnimatePresence>
        {open && <motion.div key="scrim" className={s.scrim} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={T.fade} onClick={() => go("home")} />}
        {open && (
          <motion.div
            key="sheet"
            className={s.sheet}
            role="dialog"
            aria-label="Brew"
            initial={still ? false : reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%", transition: { type: "spring", stiffness: 500, damping: 46 } }}
            transition={T.sheet}
          >
            <Sheet brew={brew} bag={bag} mode={mode} setMode={setMode} still={still} onClose={() => go("home")} onStart={() => {
              if (mode === 1) {
                setScheduled(true)
              } else {
                setScheduled(false)
                brew.start()
              }
              go("home")
            }} />
          </motion.div>
        )}
      </AnimatePresence>

      <StatusBar />
      <HomeIndicator />
    </div>
  )
}

/* -------------------------------------------------- what's under the diagram: the zone you picked */
function Details({ bag, brew, zone }: { bag: Bag; brew: Brew; zone: "tank" | "hopper" }) {
  const { machine } = brew
  if (zone === "tank")
    return (
      <div className={s.details}>
        <div className={s.detailsHead}>
          <p className={s.heading} style={{ color: "var(--i2)" }}>Water</p>
          <p className={s.reading}>{machine.water.now.toFixed(1)} of {machine.water.capacity.toFixed(1)} L</p>
        </div>
        <div className={s.row}><span>In the tank</span><span>{cupsWord(machine.water.cups)}</span></div>
        <div className={s.row}><span>Descale</span><span>In {machine.descaleInDays} days</span></div>
      </div>
    )
  const brews = Math.floor(bag.leftG / 15 / 2)
  return (
    <div className={s.details}>
      <div className={s.detailsHead}>
        <p className={s.heading} style={{ color: "var(--i2)" }}>In the hopper</p>
        <p className={s.reading}>{bag.leftG} g left · {brews} brews</p>
      </div>
      <div className={s.row}><span>Notes</span><span>{lower(bag.notes)}</span></div>
      <div className={s.row}><span>Origin</span><span>{bag.farm}, {bag.country} · {bag.altitude}</span></div>
      <div className={s.cells}>
        <div className={s.cell}><span className={s.cellValue}>{bag.recipe.tempC}°</span><span className={s.label}>Water</span></div>
        <div className={s.cell}><span className={s.cellValue}>{bag.recipe.ratio}</span><span className={s.label}>Ratio</span></div>
        <div className={s.cell}><span className={s.cellValue}>{bag.recipe.bloomS} s</span><span className={s.label}>Bloom</span></div>
        <div className={s.cell}><span className={s.cellValue}>{bag.recipe.pulses}</span><span className={s.label}>Pours</span></div>
      </div>
    </div>
  )
}

/* -------------------------------------------------- the Brew sheet */
export function Sheet({ brew, bag, mode, setMode, still, onClose, onStart }: { brew: Brew; bag: Bag; mode: number; setMode: (m: number) => void; still?: boolean; onClose?: () => void; onStart?: () => void }) {
  const r = recipeFor(bag, brew.cups, brew.strength)
  const running = brew.phase === "brewing"
  return (
    <>
      <div className={s.grabber} />
      <div className={s.sheetHead}>
        <div>
          <p className={s.heading}>{bag.name}</p>
          <p className={s.label}>{bag.roaster}</p>
        </div>
        <Round label="Close" size={44} onClick={onClose}>
          <X size={20} strokeWidth={1.75} />
        </Round>
      </div>
      <Segmented options={["Now", `${brew.machine.schedule.label} ${brew.machine.schedule.time}`]} value={mode} onChange={setMode} still={still} />
      <div className={s.sheetRing}>
        <CupsRing cups={brew.cups} onCups={brew.setCups} waterCups={brew.machine.water.cups} still={still} />
      </div>
      <div className={s.taste}>
        <div className={s.tasteHead}>
          <p className={s.heading}>{brew.strengthWord}</p>
          <p className={s.label}>{bag.dialIn.word}</p>
        </div>
        <TasteRuler value={brew.strength} onValue={brew.setStrength} />
        <TasteEnds />
      </div>
      <p className={`${s.reading} ${s.sheetReading}`}>
        {r.ml} ml · {r.grams} g · {r.tempC} °C · {r.ratio} · {r.grind}
      </p>
      <div className={s.sheetFoot}>
        {mode === 0 && brew.blocked && (
          <p className={s.reason}>
            <Droplet size={16} strokeWidth={2} />
            {brew.blocked}
          </p>
        )}
        <div className={s.bar}>
          {mode === 1 ? (
            <Pill onClick={onStart}>Set for {brew.machine.schedule.time}</Pill>
          ) : (
            <Pill disabled={!!brew.blocked || running} onClick={onStart}>
              {running ? "Brewing" : "Start"}
            </Pill>
          )}
        </div>
      </div>
    </>
  )
}
