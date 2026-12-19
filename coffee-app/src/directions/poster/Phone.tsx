import { AnimatePresence, motion, useReducedMotion, type MotionStyle } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { Art, Name } from "./Art"
import { Cups, Levels, OutlinePill, Pill, RoundButton, StatusBar, Taste } from "./controls"
import { SPRING, sideVars } from "./tokens"
import s from "./poster.module.css"

/** Poster fields: Home is a poster for today's coffee; the Brew sheet is its reverse */
export function Phone(props: PhoneProps) {
  return <PosterPhone {...props} />
}

/** The phone, with `force` to pin a brew state the hook can't reach while still (the board's "cup ready") */
export function PosterPhone({ screen, state, bag, still, onScreen, force }: PhoneProps & { force?: Partial<Brew> }) {
  const live = useBrew(state, { still })
  const brew: Brew = { ...live, ...force }
  const reduce = useReducedMotion()
  return (
    <div className={s.root} style={sideVars(bag.id)}>
      <Home bag={bag} brew={brew} still={still} under={screen === "brew"} onAdjust={() => onScreen?.("brew")} />
      <AnimatePresence initial={false}>
        {screen === "brew" && (
          <motion.div
            key="sheet"
            className={s.sheet}
            style={sideVars(bag.id, "reverse") as MotionStyle}
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%", transition: { type: "spring", stiffness: 520, damping: 46 } }}
            transition={reduce ? { duration: 0.16 } : SPRING.sheet}
          >
            <Sheet
              bag={bag}
              brew={brew}
              onClose={() => onScreen?.("home")}
              onStart={() => {
                brew.start()
                onScreen?.("home")
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Home({ bag, brew, still, under, onAdjust }: { bag: Bag; brew: Brew; still?: boolean; under?: boolean; onAdjust: () => void }) {
  const { phase, machine } = brew
  const brewing = phase === "brewing"
  const done = phase === "done"
  const print = brewing || done ? brew.progress : 0
  return (
    <div className={`${s.home} ${under ? s.under : ""}`}>
      <StatusBar />
      <div className={s.topRow}>
        <span className={s.where}>
          <span className={s.mark}>Ondo</span>
          <span className={s.body}>{machine.room}</span>
        </span>
        <span className={s.body}>Roasted {bag.roasted}</span>
      </div>
      <Art bag={bag} progress={print} className={done && !still ? s.artDone : undefined}>
        <Name bag={bag} />
        <p className={s.notes}>{bag.notes.join(", ")}</p>
        <p className={s.credit}>
          {bag.roaster}, {bag.country}
        </p>
      </Art>
      <div className={s.base}>
        {phase === "scheduled" && (
          <div className={s.slot}>
            <span className={s.figure}>
              {machine.schedule.label} {machine.schedule.time}
            </span>
            <span className={s.lead}>
              {machine.schedule.cups} cups, {machine.schedule.inText}
            </span>
          </div>
        )}
        {done && (
          <div className={s.slot}>
            <span className={s.figure}>Ready to pour</span>
            <span className={s.lead}>How was it?</span>
          </div>
        )}
        <Levels machine={machine} bag={bag} onFill={brew.refill} />
        {brewing ? (
          <div className={s.actions}>
            <span className={s.timer}>
              <span className={s.figure}>{brew.timeLeft}</span>
              <span className={s.timerWords}>
                <span className={s.lead}>{brew.stageDetail}</span>
                <span className={s.body}>
                  {brew.cups} cups, {brew.strengthWord.toLowerCase()}
                </span>
              </span>
            </span>
            <OutlinePill onClick={brew.stop}>Stop</OutlinePill>
          </div>
        ) : done ? (
          <div className={s.actions}>
            {["Brighter", "Just right", "Richer"].map((w) => (
              <OutlinePill key={w} grow small onClick={brew.stop}>
                {w}
              </OutlinePill>
            ))}
          </div>
        ) : (
          <div className={s.actions}>
            <RoundButton label="Cups and taste" glyph="adjust" onClick={onAdjust} />
            {brew.blocked ? <Pill disabled>{brew.blocked}</Pill> : <Pill onClick={brew.start}>{phase === "scheduled" ? "Brew now" : `Brew ${brew.cups} cups`}</Pill>}
          </div>
        )}
      </div>
      <span className={s.homeBar} aria-hidden />
    </div>
  )
}

function Sheet({ bag, brew, onClose, onStart }: { bag: Bag; brew: Brew; onClose: () => void; onStart: () => void }) {
  const r = bag.recipe
  return (
    <div className={s.sheetBody}>
      <span className={s.grabber} aria-hidden />
      <div className={s.sheetHead}>
        <h2 className={s.head}>Brew</h2>
        <RoundButton label="Close" glyph="close" size={40} onClick={onClose} />
      </div>
      <p className={s.recipe}>
        {r.tempC} °C · {r.ratio} · {r.grind} · bloom {r.bloomS} s
      </p>
      <Cups bag={bag} cups={brew.cups} onCups={brew.setCups} />
      <span className={s.rule} />
      <Taste strength={brew.strength} word={brew.strengthWord} onStrength={brew.setStrength} />
      <div className={s.sheetFoot}>
        {brew.blocked ? <Pill disabled>{brew.blocked}</Pill> : <Pill onClick={onStart}>Start {brew.cups} {brew.cups === 1 ? "cup" : "cups"}</Pill>}
      </div>
      <span className={s.homeBar} aria-hidden />
    </div>
  )
}
