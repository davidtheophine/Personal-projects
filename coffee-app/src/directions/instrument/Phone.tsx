import { useContext, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { BagArt, BrewKey, CupKeys, Fig, ForceDone, Lamp, Level, SHEET, SlideSwitch, SoftKey, StageRuler, StatusBar, TasteArc, TasteCheck, cupsWord, waterFor, cx, recipeFor, tasteWord, type KeyMode, type LampState } from "./parts"
import s from "./instrument.module.css"

/** Instrument: the phone, Home and the Brew sheet */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  const forceDone = useContext(ForceDone)
  const phase = forceDone ? "done" : brew.phase
  const [later, setLater] = useState(false)
  const [answer, setAnswer] = useState<number | null>(null)
  const open = screen === "brew"

  return (
    <div className={cx(s.tokens, s.face, s.root)}>
      <StatusBar />
      <Home bag={bag} brew={brew} phase={phase} still={still} hideKey={open} answer={answer} onAnswer={setAnswer} onSettings={() => onScreen?.("brew")} />
      <AnimatePresence>{open && <Sheet key="sheet" bag={bag} brew={brew} still={still} later={later} setLater={setLater} onClose={() => onScreen?.("home")} />}</AnimatePresence>
      {open && (
        <div className={s.panel} style={{ zIndex: 10, pointerEvents: "none" }}>
          <span className={s.panelKey} style={{ pointerEvents: "auto" }}>
            <BrewKey
              mode={brew.blocked ? "disabled" : "rest"}
              label={later ? "set" : "start"}
              still={still}
              onPress={() => {
                if (!later) brew.start()
                onScreen?.("home")
              }}
            />
          </span>
        </div>
      )}
      <div className={s.homeBar} />
    </div>
  )
}

type Phase = Brew["phase"]

function Home({ bag, brew, phase, still, hideKey, answer, onAnswer, onSettings }: { bag: Bag; brew: Brew; phase: Phase; still?: boolean; hideKey: boolean; answer: number | null; onAnswer: (a: number) => void; onSettings: () => void }) {
  const m = brew.machine
  const lamp: LampState = phase === "water" || brew.blocked ? "alert" : phase === "brewing" ? "breathe" : phase === "scheduled" ? "off" : "on"
  const stateWord = phase === "brewing" ? "brewing" : phase === "done" ? "done" : phase === "scheduled" ? "scheduled" : brew.blocked ? "needs water" : "ready"
  const keyMode: KeyMode = brew.blocked && phase !== "brewing" ? "disabled" : phase === "brewing" ? "latched" : "rest"
  const keyLabel = phase === "brewing" ? "stop" : phase === "scheduled" ? "brew now" : "brew"
  const press = () => (phase === "brewing" ? brew.stop() : brew.start())
  const settings = `${cupsWord(brew.cups)} · ${tasteWord(brew.strength)}`

  return (
    <div className={s.screen}>
      <header className={s.header}>
        <span className={s.headerName}>
          <span className={s.label}>{m.name}</span>
          <span className={cx(s.label, s.dim3)}>{m.room}</span>
        </span>
        <SoftKey style={{ minHeight: 36, padding: "6px 12px" }}>
          <span className={s.print} style={{ color: "var(--ink-1)", fontWeight: 600 }}>scan a bag</span>
        </SoftKey>
      </header>

      <div className={s.zoneB}>
        {phase === "brewing" ? (
          <Brewing bag={bag} brew={brew} />
        ) : phase === "scheduled" ? (
          <Scheduled bag={bag} brew={brew} />
        ) : phase === "done" ? (
          <Done bag={bag} brew={brew} still={still} answer={answer} onAnswer={onAnswer} />
        ) : (
          <BagBlock bag={bag} />
        )}
      </div>

      <div className={s.levels}>
        <RecipeCells bag={bag} strength={brew.strength} />
        <Level name="water" level={m.water} onPress={m.water.low ? brew.refill : undefined} />
        <Level name="beans" level={m.beans} />
        <div className={s.level} style={{ alignItems: "baseline" }}>
          <span className={s.print}>descale</span>
          <Fig className={s.label} style={{ gridColumn: "2 / 4", fontWeight: 500 }}>{`in ${m.descaleInDays} days`}</Fig>
        </div>
      </div>

      <div className={s.panel}>
        <div className={s.panelText}>
          <span className={s.panelState}>
            <Lamp state={lamp} still={still} />
            <span className={s.label}>{stateWord}</span>
          </span>
          {brew.blocked && phase !== "brewing" ? (
            <>
              <span className={cx(s.body, s.reason)}>{brew.blocked}.</span>
              <span className={cx(s.print, s.dim3)}>Tap water once the tank is back.</span>
            </>
          ) : phase === "brewing" ? (
            <>
              <Fig className={s.body}>{settings}</Fig>
              <span className={cx(s.print, s.dim3)}>Press the key again to stop.</span>
            </>
          ) : (
            <>
              {phase === "scheduled" && <Fig className={s.body}>{`${m.schedule.label} ${m.schedule.time}, ${cupsWord(m.schedule.cups)}`}</Fig>}
              <SoftKey onPress={onSettings} style={{ alignSelf: "flex-start" }} label="cups and taste">
                <Fig className={s.label}>{cupsWord(brew.cups)}</Fig>
                <span className={s.label} style={{ color: "var(--ink-3)" }}>·</span>
                <span className={s.label} style={{ color: "var(--ink-2)" }}>{tasteWord(brew.strength)}</span>
              </SoftKey>
            </>
          )}
        </div>
        {!hideKey && (
          <span className={s.panelKey}>
            <BrewKey mode={keyMode} label={keyLabel} still={still} onPress={press} />
          </span>
        )}
      </div>
    </div>
  )
}

function BagBlock({ bag }: { bag: Bag }) {
  return (
    <div className={s.bagRow}>
      <div className={s.bagText}>
        <h1 className={s.title}>{bag.name}</h1>
        <span className={s.body} style={{ color: "var(--ink-1)" }}>{bag.roaster}</span>
        <span className={s.body}>{bag.notes.join(", ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
        <Fig className={cx(s.print, s.dim3)}>{`${bag.country} · ${bag.process.toLowerCase()} · ${bag.altitude}`}</Fig>
        <span className={s.print} style={{ color: "var(--ink-1)", fontWeight: 600, marginTop: 8 }}>
          {bag.dialIn.word.toLowerCase()}
          <Fig className={s.dim3} style={{ fontWeight: 500 }}>{bag.dialIn.tastings === 0 ? " · no tastings yet" : ` · ${bag.dialIn.tastings} ${bag.dialIn.tastings === 1 ? "tasting" : "tastings"}`}</Fig>
        </span>
      </div>
      <BagArt bag={bag} w={84} />
    </div>
  )
}

/** What the machine will do with this bag at this taste: the numbers, one step down, with the levels */
function RecipeCells({ bag, strength }: { bag: Bag; strength: number }) {
  const r = recipeFor(bag, strength)
  const cells: [string, string][] = [
    [r.temp, "temperature"],
    [r.ratio, "ratio"],
    [`${bag.recipe.bloomS} s`, "bloom"],
    [r.grind, "grind"],
  ]
  return (
    <div className={s.cells}>
      {cells.map(([v, k], i) => (
        <span key={k} className={s.cell} style={i === cells.length - 1 ? { alignItems: "flex-end" } : undefined}>
          <Fig className={s.cellValue} style={i === cells.length - 1 ? { fontSize: 17 } : undefined}>{v}</Fig>
          <span className={cx(s.print, s.dim3)}>{k}</span>
        </span>
      ))}
    </div>
  )
}

function BagLine({ bag }: { bag: Bag }) {
  return (
    <span className={s.body}>
      <span style={{ color: "var(--ink-1)" }}>{bag.name}</span> · {bag.roaster}
    </span>
  )
}

function Brewing({ bag, brew }: { bag: Bag; brew: Brew }) {
  return (
    <div>
      <BagLine bag={bag} />
      <div className={s.display} style={{ marginTop: 28 }}>{brew.timeLeft}</div>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", marginTop: 8 }}>
        <span className={s.label}>{brew.stageDetail.toLowerCase()}</span>
        <span className={cx(s.print, s.dim3)}>left to go</span>
      </div>
      <div style={{ marginTop: 40 }}>
        <StageRuler progress={brew.progress} current={brew.stage.id} />
      </div>
    </div>
  )
}

function Scheduled({ bag, brew }: { bag: Bag; brew: Brew }) {
  const sc = brew.machine.schedule
  return (
    <div>
      <BagLine bag={bag} />
      <div className={s.display} style={{ marginTop: 28 }}>{sc.time}</div>
      <div style={{ display: "flex", gap: 8, alignItems: "baseline", marginTop: 8 }}>
        <span className={s.label}>ready {sc.label.toLowerCase()}</span>
        <Fig className={cx(s.print, s.dim3)}>{sc.inText}</Fig>
      </div>
    </div>
  )
}

function Done({ bag, brew, still, answer, onAnswer }: { bag: Bag; brew: Brew; still?: boolean; answer: number | null; onAnswer: (a: number) => void }) {
  const reduce = useReducedMotion()
  return (
    <div>
      <motion.div initial={still || reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}>
        <h1 className={s.title} style={{ fontSize: 60, lineHeight: "56px" }}>Ready to pour.</h1>
        <Fig className={s.body} style={{ display: "block", marginTop: 12 }}>{`${cupsWord(brew.cups)} of ${bag.name}, ${tasteWord(brew.strength)}`}</Fig>
        <Fig className={cx(s.print, s.dim3)} style={{ display: "block", marginTop: 4 }}>brewed in 4:50</Fig>
      </motion.div>
      <div style={{ marginTop: 48 }}>
        <TasteCheck bag={bag} answer={answer} onAnswer={onAnswer} />
      </div>
    </div>
  )
}

function Sheet({ bag, brew, still, later, setLater, onClose }: { bag: Bag; brew: Brew; still?: boolean; later: boolean; setLater: (v: boolean) => void; onClose: () => void }) {
  const reduce = useReducedMotion()
  const rec = recipeFor(bag, brew.strength)
  const sc = brew.machine.schedule
  const instant = still || reduce
  return (
    <>
      <motion.div className={s.scrim} onClick={onClose} initial={instant ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.section
        className={cx(s.sheet, s.grain)}
        aria-label="brew"
        initial={instant ? false : { y: 702 }}
        animate={{ y: 0 }}
        exit={{ y: 702, transition: { duration: 0.22, ease: [0.4, 0, 0.6, 1] } }}
        transition={SHEET}
      >
        <span className={s.grabber} />
        <div className={s.sheetHead}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <h2 className={s.heading}>Brew</h2>
            <span className={s.body}>
              <span style={{ color: "var(--ink-1)" }}>{bag.name}</span> · {bag.roaster}
            </span>
          </div>
          <SoftKey className={s.softRound} onPress={onClose} label="close">
            <svg width="12" height="12" viewBox="0 0 12 12" stroke="var(--ink-1)" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              <path d="M1.5 1.5 10.5 10.5M10.5 1.5 1.5 10.5" />
            </svg>
          </SoftKey>
        </div>

        <div className={s.sheetBlock} style={{ top: 112 }}>
          <SlideSwitch on={later} onChange={setLater} left="now" right={`${sc.label.toLowerCase()} ${sc.time}`} still={still} />
        </div>

        <div className={s.sheetBlock} style={{ top: 176 }}>
          <div className={s.blockHead}>
            <span className={s.print}>cups</span>
            <Fig className={cx(s.print, s.dim3)}>{`${waterFor(brew.cups)} water · ${brew.cups * 15} g beans`}</Fig>
          </div>
          <CupKeys value={brew.cups} onChange={brew.setCups} />
        </div>

        <div className={s.arcBlock} style={{ top: 292 }}>
          <TasteArc value={brew.strength} onChange={brew.setStrength} still={still} />
          <Fig className={cx(s.print, s.dim3)} style={{ display: "block", textAlign: "center", marginTop: 2 }}>{`${rec.temp} · ${rec.ratio} · ${rec.grind}`}</Fig>
        </div>

        <div className={s.panelText} style={{ position: "absolute", left: 24, top: 480, right: 192 }}>
          {brew.blocked ? (
            <>
              <span className={s.panelState}>
                <Lamp state="alert" still={still} />
                <span className={s.label}>needs water</span>
              </span>
              <span className={cx(s.body, s.reason)}>{brew.blocked}.</span>
            </>
          ) : (
            <>
              <Fig className={s.label}>{`${cupsWord(brew.cups)}, ${tasteWord(brew.strength)}`}</Fig>
              <Fig className={cx(s.print, s.dim3)}>{later ? `ready ${sc.label.toLowerCase()} at ${sc.time}` : "ready in 4:50"}</Fig>
            </>
          )}
        </div>
      </motion.section>
    </>
  )
}
