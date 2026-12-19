import { useEffect, useRef, useState } from "react"
import { AnimatePresence, MotionConfig, motion } from "motion/react"
import { ChevronRight, X } from "lucide-react"
import { useBrew } from "../../brew/useBrew"
import { strengthWord } from "../../brew/data"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { BloomRings, Cup, levelAt, rimOf, ringsAt, stillOf, type CupHandle } from "./Cup"
import { BrewButton, CupsRow, InCup, LevelLine, NotesArc, PRESS, StatusBar, TasteCup, coffeeInk, shortName } from "./Parts"
import s from "./liquid.module.css"

/** The home cup's canvas (its rim is a third of it) and where its centre sits on the screen */
const HOME_CUP = 396
const HOME_CY = 416

/** A moment the board can hold still that a state can't start in: the cup ready, and the taste check after it */
export type Moment = "done" | "check"

/** Taste you can see: Home and the Brew sheet */
export function Phone(props: PhoneProps) {
  return <LiquidPhone {...props} />
}

export function LiquidPhone({ screen, state, bag, still, onScreen, moment, strength: startStrength }: PhoneProps & { moment?: Moment; strength?: number }) {
  const brew = useBrew(state, { still })
  const [checking, setChecking] = useState(moment === "check")
  const [forced, setForced] = useState(moment)
  useEffect(() => {
    if (startStrength !== undefined) brew.setStrength(startStrength)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const phase = forced ? "done" : brew.phase
  const sheet = screen === "brew"
  return (
    <MotionConfig reducedMotion="user">
    <div className={s.root} style={{ ["--coffee" as string]: coffeeInk(bag.id, brew.strength) }}>
      <Home
        bag={bag}
        brew={brew}
        phase={phase}
        live={!still && !sheet}
        checking={checking}
        setChecking={setChecking}
        finish={() => (setChecking(false), setForced(undefined), brew.stop())}
        open={() => onScreen?.("brew")}
      />
      <AnimatePresence initial={false}>
        {sheet && <motion.div key="scrim" className={s.scrim} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={() => onScreen?.("home")} />}
        {sheet && (
          <motion.div key="sheet" className={s.sheet} initial={{ y: 700 }} animate={{ y: 0 }} exit={{ y: 700, transition: { type: "spring", stiffness: 520, damping: 46 } }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
            <BrewSheet bag={bag} brew={brew} live={!still} close={() => onScreen?.("home")} start={() => (brew.start(), onScreen?.("home"))} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  )
}

function Home({ bag, brew, phase, live, open, checking, setChecking, finish }: { bag: Bag; brew: Brew; phase: string; live: boolean; open: () => void; checking: boolean; setChecking: (v: boolean) => void; finish: () => void }) {
  const cup = useRef<CupHandle>(null)
  const rim = rimOf(HOME_CUP)
  const brewing = phase === "brewing"
  const scheduled = phase === "scheduled"
  const done = phase === "done"
  const settable = phase === "ready" || phase === "water"
  const level = scheduled ? 0 : brewing ? levelAt(brew.progress) : 1
  const rings = brewing ? ringsAt(brew.progress) : []

  // each new stage of the brew sends a ring across the coffee from where the water lands
  const stageKey = brewing ? brew.stageDetail : ""
  const wet = level > 0
  useEffect(() => {
    if (live && brewing && wet) cup.current?.ripple(0, 0, 0.00045)
  }, [stageKey, live, brewing, wet])
  useEffect(() => {
    if (live && done) cup.current?.ripple(0.04, 0.02, 0.0004)
  }, [live, done])

  const m = brew.machine
  const taste = strengthWord(brew.strength)
  const cupsWord = `${brew.cups} ${brew.cups === 1 ? "cup" : "cups"}`
  const short = shortName(bag)
  const tapCup = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - box.left - HOME_CUP / 2) / rim
    const y = -(e.clientY - box.top - HOME_CUP / 2) / rim
    if (Math.hypot(x, y) > 1) return
    cup.current?.ripple(x, y, 0.0005)
    if (settable) setTimeout(open, live ? 200 : 0)
  }

  return (
    <div className={s.home}>
      <StatusBar />
      <div className={s.where}>
        <span className={s.brand}>Ondo</span>
        <span className={s.whereRoom}>Kitchen</span>
      </div>
      <header className={s.title}>
        <h1 className={s.name}>{bag.name}</h1>
        <p className={s.byline}>
          {bag.roaster} · {bag.country}, {bag.process.toLowerCase()}
        </p>
      </header>

      <div className={s.homeCup} style={{ top: HOME_CY - HOME_CUP / 2, width: HOME_CUP, height: HOME_CUP }} onPointerDown={tapCup} role={settable ? "button" : undefined} aria-label={settable ? "Cups and taste" : undefined}>
        <Cup size={HOME_CUP} bag={bag.id} strength={brew.strength} level={level} live={live} handle={cup} />
        {rings.length > 0 && <BloomRings size={HOME_CUP} rim={rim} rings={rings} className={s.overlay} />}
        {settable && <NotesArc bag={bag} size={HOME_CUP} rim={rim} />}
        {brewing && (
          <InCup>
            <span className={s.inCupFigure}>{brew.timeLeft}</span>
          </InCup>
        )}
        {scheduled && (
          <InCup dark>
            <span className={s.inCupWord}>{m.schedule.label}</span>
            <span className={s.inCupFigure}>{m.schedule.time}</span>
          </InCup>
        )}
      </div>

      <div className={s.under} style={{ top: HOME_CY + rim + 62 }}>
        {brewing && (
          <>
            <p className={s.stage}>{brew.stage.id === "pour" ? brew.stageDetail : brew.stage.label}</p>
            <p className={s.underNote}>
              {cupsWord} · {taste.toLowerCase()}
            </p>
          </>
        )}
        {done && !checking && (
          <>
            <p className={s.moment}>Ready to pour</p>
            <p className={s.underNote}>
              {cupsWord} of {short} · {taste.toLowerCase()}
            </p>
          </>
        )}
        {scheduled && (
          <>
            <p className={s.stage}>Ready {m.schedule.inText}</p>
            <p className={s.underNote}>
              {m.schedule.cups} cups · {taste.toLowerCase()}
            </p>
          </>
        )}
        {settable && (
          <button type="button" className={s.settings} onClick={open}>
            {cupsWord} · {taste}
            <ChevronRight size={16} strokeWidth={1.75} />
          </button>
        )}
      </div>

      {done && checking ? (
        <div className={s.checkWrap}>
          <TasteCheck bag={bag} strength={brew.strength} pick={(v) => (brew.setStrength(v), setTimeout(finish, 450))} />
        </div>
      ) : (
        <div className={s.levels}>
          <LevelLine name="Water" level={m.water} onTap={m.water.low ? brew.refill : undefined} />
          <LevelLine name="Beans" level={m.beans} />
        </div>
      )}

      <div className={s.action}>
        {brewing && <BrewButton look="brewing" label="Stop" ink="" onPress={brew.stop} />}
        {done && !checking && <BrewButton look="brewing" label="How was it?" ink="" onPress={() => setChecking(true)} icon={false} />}
        {settable && <BrewButton look={brew.blocked ? "disabled" : "rest"} label={`Brew ${cupsWord}`} reason={brew.blocked} ink="var(--coffee)" onPress={brew.start} />}
        {scheduled && <BrewButton look="rest" label="Brew now" ink="var(--coffee)" onPress={brew.start} />}
      </div>
    </div>
  )
}

/** After the cup: how was it? Tap the cup you'd rather have had; the next one is brewed toward it */
export function TasteCheck({ bag, strength, pick, picked: start = null }: { bag: Bag; strength: number; pick?: (v: number) => void; picked?: number | null }) {
  const [picked, setPicked] = useState<number | null>(start)
  const options = [
    { id: "brighter", label: "Brighter", v: Math.max(0, strength - 0.25) },
    { id: "same", label: "Just right", v: strength },
    { id: "richer", label: "Richer", v: Math.min(1, strength + 0.25) },
  ]
  return (
    <div className={s.check}>
      <p className={s.checkAsk}>How was the {shortName(bag)}?</p>
      <div className={s.checkRow} role="radiogroup" aria-label="Next time">
        {options.map((o, i) => (
          <motion.button
            key={o.id}
            type="button"
            role="radio"
            className={s.checkCup}
            aria-checked={picked === i}
            whileTap={{ scale: 0.96 }}
            transition={PRESS}
            onClick={() => {
              setPicked(i)
              pick?.(o.v)
            }}
          >
            <img src={stillOf({ bag: bag.id, strength: o.v })} width={102} height={102} alt="" draggable={false} />
            <span>{o.label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}

export function BrewSheet({ bag, brew, live, close, start }: { bag: Bag; brew: Brew; live: boolean; close: () => void; start: () => void }) {
  const cup = useRef<CupHandle>(null)
  const [when, setWhen] = useState<"now" | "later">("now")
  const cupsWord = `${brew.cups} ${brew.cups === 1 ? "cup" : "cups"}`
  const r = bag.recipe
  const ratio = Number((parseFloat(r.ratio.split(":")[1]) - (brew.strength - 0.5) * 2).toFixed(1))
  return (
    <div className={s.sheetBody}>
      <span className={s.grabber} aria-hidden />
      <header className={s.sheetHead}>
        <div>
          <h2 className={s.sheetName}>{bag.name}</h2>
          <p className={s.byline}>{bag.roaster}</p>
        </div>
        <motion.button type="button" className={s.close} aria-label="Close" onClick={close} whileTap={{ scale: 0.92 }} transition={PRESS}>
          <X size={18} strokeWidth={1.75} />
        </motion.button>
      </header>
      <div className={s.sheetCup}>
        <TasteCup bag={bag} strength={brew.strength} size={300} width={354} live={live} onChange={brew.setStrength} cupRef={cup} />
      </div>
      <div className={s.sheetTaste}>
        <p className={s.tasteWord}>{brew.strengthWord}</p>
        <p className={s.recipe}>
          {r.tempC + Math.round((brew.strength - 0.5) * 4)} °C · 1:{ratio} · {r.grind.toLowerCase()}
        </p>
      </div>
      <div className={s.sheetCups}>
        <div className={s.cupsHead}>
          <span className={s.cupsCount}>{cupsWord}</span>
          <span className={s.cupsMl}>{brew.cups * 250} ml</span>
        </div>
        <CupsRow bag={bag.id} cups={brew.cups} onChange={brew.setCups} />
      </div>
      <div className={s.when} role="radiogroup" aria-label="When">
        {(
          [
            ["now", "Now"],
            ["later", "Tomorrow, 7:00"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={when === id} className={s.whenOption} onClick={() => setWhen(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className={s.sheetAction}>
        <BrewButton look={brew.blocked && when === "now" ? "disabled" : "rest"} reason={brew.blocked} label={when === "now" ? `Brew ${cupsWord}` : `Schedule ${cupsWord}`} ink="var(--coffee)" onPress={when === "now" ? start : close} />
      </div>
    </div>
  )
}
