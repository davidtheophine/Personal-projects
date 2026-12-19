import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew, Phase } from "../../brew/types"
import type { PhoneProps } from "../types"
import { BagRow, Cups, img, LevelWords, Machine, Pill, Round, Segmented, SPRING, StatusBar, Taste } from "./parts"
import s from "./objects.module.css"

const HERO_W = 352

/** Studio objects: Home (the machine on the white, its levels read off it) and the Brew sheet over it */
export function Phone({ screen, state, bag, still, onScreen, force }: PhoneProps & { force?: "done" }) {
  const raw = useBrew(state, { still })
  const [sched, setSched] = useState<boolean | null>(null)
  const phase: Phase = force ?? (sched === false && raw.phase === "scheduled" ? "ready" : sched && raw.phase === "ready" ? "scheduled" : raw.phase)
  const brew: Brew = { ...raw, phase, progress: phase === "done" ? 1 : raw.progress }
  return (
    <div className={s.root}>
      <Home brew={brew} bag={bag} still={still} onOpen={() => onScreen?.("brew")} onBrewNow={() => { setSched(false); raw.start() }} />
      <AnimatePresence>
        {screen === "brew" && (
          <Sheet
            key="sheet"
            brew={brew}
            bag={bag}
            still={still}
            onClose={() => onScreen?.("home")}
            onStart={(later) => {
              if (later) setSched(true)
              else {
                setSched(false)
                raw.start()
              }
              onScreen?.("home")
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function Home({ brew, bag, still, onOpen, onBrewNow }: { brew: Brew; bag: Bag; still?: boolean; onOpen: () => void; onBrewNow: () => void }) {
  const m = brew.machine
  const { phase } = brew
  const water = { cups: m.water.cups, low: !!brew.blocked }
  return (
    <div className={s.home}>
      <StatusBar />
      <div className={s.where}>Ondo · {m.room}</div>
      <Title brew={brew} bag={bag} />
      <div className={s.heroSlot}>
        <Machine brew={brew} still={still} width={HERO_W} words={phase !== "done" && <LevelWords water={water} beans={m.beans} width={HERO_W} onFilled={brew.blocked ? brew.refill : undefined} />} />
      </div>
      {phase === "done" ? (
        <TasteCheck still={still} />
      ) : (
        <>
          <div className={s.bagSlot}>
            <BagRow bag={bag} />
          </div>
          <div className={s.foot}>
            <FootLine brew={brew} bag={bag} />
            <div className={s.footRow}>
              {phase === "brewing" ? (
                <Pill kind="white" wide onClick={brew.stop}>Stop</Pill>
              ) : (
                <>
                  <Round icon="tune" size={60} label="Cups and taste" onClick={onOpen} />
                  {phase === "scheduled" ? (
                    <Pill wide onClick={onBrewNow}>Brew now</Pill>
                  ) : (
                    <Pill wide disabled={!!brew.blocked} onClick={brew.start}>Brew {brew.cups} cups</Pill>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function Title({ brew, bag }: { brew: Brew; bag: Bag }) {
  const { phase } = brew
  const m = brew.machine
  if (phase === "brewing")
    return (
      <div className={s.titleBlock}>
        <div className={s.figure}>
          {brew.timeLeft}
          <span className={s.figureUnit}>left</span>
        </div>
        <div className={s.sub}>
          {brew.stageDetail} · {brew.cups} cups
        </div>
      </div>
    )
  const [t, sub] =
    phase === "done"
      ? ["Ready to pour", `${brew.cups} cups of ${bag.name}`]
      : phase === "scheduled"
        ? [`${m.schedule.label}, ${m.schedule.time}`, `${m.schedule.cups} cups · ${m.schedule.inText}`]
        : brew.blocked
          ? ["Needs water", "The tank is nearly empty"]
          : ["Ready", brew.strengthWord]
  return (
    <div className={s.titleBlock}>
      <div className={s.title}>{t}</div>
      <div className={s.sub}>{sub}</div>
    </div>
  )
}

function FootLine({ brew, bag }: { brew: Brew; bag: Bag }) {
  const r = bag.recipe
  if (brew.blocked) return <div className={`${s.footLine} ${s.footReason}`}>{brew.blocked}</div>
  if (brew.phase === "brewing") return <div className={s.footLine}>{brew.strengthWord} · {r.tempC} °C · {r.ratio}</div>
  if (brew.phase === "scheduled") return <div className={s.footLine}>{brew.strengthWord} · {r.tempC} °C · {r.ratio}</div>
  return <div className={s.footLine}>{r.tempC} °C · {r.ratio} · {r.grind}</div>
}

/** after the cup: the cup lands, and one question */
export function TasteCheck({ still, picked = null }: { still?: boolean; picked?: number | null }) {
  const reduce = useReducedMotion()
  const [pick, setPick] = useState<number | null>(picked)
  const opts = ["Too bright", "Just right", "Too rich"]
  const next = pick === 0 ? "a touch richer" : pick === 2 ? "a touch brighter" : "the same again"
  return (
    <div className={s.check}>
      <motion.img
        src={img("cup")}
        alt=""
        className={s.checkCup}
        initial={still ? false : reduce ? { opacity: 0 } : { y: -28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={reduce ? { duration: 0.2 } : SPRING.arrive}
      />
      <div className={s.checkQ}>{pick === null ? "How was it?" : `Next cup: ${next}`}</div>
      <div className={s.checkOpts}>
        {opts.map((o, i) => (
          <Pill key={o} kind="white" pressed={pick === i} onClick={() => setPick(i)}>
            {o}
          </Pill>
        ))}
      </div>
    </div>
  )
}

function Sheet({ brew, bag, still, onClose, onStart }: { brew: Brew; bag: Bag; still?: boolean; onClose: () => void; onStart: (later: boolean) => void }) {
  const reduce = useReducedMotion()
  const [when, setWhen] = useState(brew.phase === "scheduled" ? 1 : 0)
  const m = brew.machine
  const from = still ? false : reduce ? { opacity: 0 } : { y: "100%" }
  return (
    <>
      <motion.div className={s.scrim} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className={s.sheet} role="dialog" aria-label="Brew" initial={from} animate={{ y: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { y: "100%" }} transition={SPRING.sheet}>
        <div className={s.grabber} />
        <div className={s.sheetHead}>
          <div>
            <div className={s.title}>Brew</div>
            <div className={s.sub}>{bag.name}</div>
          </div>
          <Round icon="close" label="Close" onClick={onClose} />
        </div>
        <Cups cups={brew.cups} onChange={brew.setCups} still={still} />
        <Taste value={brew.strength} word={brew.strengthWord} onChange={brew.setStrength} />
        <Segmented options={["Now", `${m.schedule.label}, ${m.schedule.time}`]} value={when} onChange={setWhen} />
        <div className={s.sheetFoot}>
          <Pill wide disabled={!!brew.blocked && when === 0} onClick={() => onStart(when === 1)}>
            {when === 1 ? `Brew ${brew.cups} cups at ${m.schedule.time}` : `Brew ${brew.cups} cups`}
          </Pill>
          {brew.blocked && when === 0 && <div className={`${s.footLine} ${s.footReason}`}>{brew.blocked}</div>}
        </div>
      </motion.div>
    </>
  )
}
