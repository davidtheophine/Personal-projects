import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useBrew } from "../../brew/useBrew"
import type { Bag, Brew } from "../../brew/types"
import type { PhoneProps } from "../types"
import { ATTN, Disc, Glyph, recipeAt, StatusBar } from "./art"
import { BagCard, BrewButton, Cups, GlassCircle, LevelPills, RoomTile, ScheduleRow, SectionHead, SPRING, StrengthPill } from "./controls"
import { Glass, ProgressiveBlur } from "./glass"
import s from "./home.module.css"

/** Home accessory: Ondo's room page (Home), and its control sheet (Brew) over it */
export function Phone({ screen, state, bag, still, onScreen }: PhoneProps) {
  const brew = useBrew(state, { still })
  const sheet = screen === "brew"
  return (
    <div className={`${s.root} ${s.phone}`}>
      <HomePage brew={brew} bag={bag} onOpen={() => onScreen?.("brew")} dimmed={sheet} still={still} />
      <AnimatePresence initial={false}>
        {sheet && (
          <BrewSheet
            key="sheet"
            brew={brew}
            bag={bag}
            still={still}
            onClose={() => onScreen?.("home")}
            onStart={() => {
              brew.start()
              onScreen?.("home")
            }}
          />
        )}
      </AnimatePresence>
      <StatusBar />
      <span className={s.homeIndicator} />
    </div>
  )
}

/* ---------- Home: the Kitchen, with Ondo in it ---------- */
export function HomePage({ brew, bag, onOpen, dimmed, still }: { brew: Brew; bag: Bag; onOpen?: () => void; dimmed?: boolean; still?: boolean }) {
  return (
    <div className={s.home}>
      <div className={s.scroll}>
        <div className={s.page}>
          <h1 className={s.largeTitle}>Kitchen</h1>
          <LevelPills brew={brew} onRefill={brew.refill} />
          <RoomTile brew={brew} bag={bag} onOpen={onOpen} />
          <SectionHead>In the hopper</SectionHead>
          <BagCard bag={bag} />
          <SectionHead>Schedule</SectionHead>
          <ScheduleRow brew={brew} on={brew.phase === "scheduled"} />
        </div>
      </div>
      <ProgressiveBlur side="top" height={108} max={16} tint="rgba(242,242,244,.86)" />
      <div className={s.toolbar}>
        <Glass w={100} h={44} className={s.cluster}>
          <button type="button" aria-label="Add">
            <Glyph name="plus" size={21} />
          </button>
          <button type="button" aria-label="More">
            <Glyph name="more" size={21} />
          </button>
        </Glass>
      </div>
      <ProgressiveBlur side="bottom" height={112} max={12} tint="rgba(242,242,244,.6)" />
      <Dock brew={brew} bag={bag} onOpen={onOpen} />
      <AnimatePresence initial={false}>
        {dimmed && <motion.div key="scrim" className={s.scrim} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />}
      </AnimatePresence>
    </div>
  )
}

/** The floating dock: the screen's one action, in glass over the page */
/** The clock reads 9:41 on every frame; the brew ends that much later */
export const readyAt = (secondsLeft: number) => {
  const m = 41 + Math.ceil(secondsLeft / 60)
  return `${9 + Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`
}

export function Dock({ brew, bag, onOpen }: { brew: Brew; bag: Bag; onOpen?: () => void }) {
  const { phase } = brew
  if (phase === "brewing") {
    return (
      <div className={s.dock}>
        <Glass w={370} h={64} className={s.dockBrewing}>
          <Disc size={32} mode="brewing" progress={brew.progress} />
          <span className={s.dockText}>
            <b>
              Ready about <span className={s.tnum}>{readyAt(brew.secondsLeft)}</span>
            </b>
            <span>
              {bag.name.split(" ")[0]} · {brew.cups} cups · {brew.strengthWord}
            </span>
          </span>
          <button type="button" className={s.quiet} onClick={brew.stop}>
            Stop
          </button>
        </Glass>
      </div>
    )
  }
  if (phase === "done") {
    return (
      <div className={s.dock}>
        <Glass w={370} h={112} r={32} className={s.dockAsk}>
          <span className={s.askTitle}>How was it?</span>
          <span className={s.askRow}>
            {(
              [
                ["Brighter", -0.25],
                ["Just right", 0],
                ["Richer", 0.25],
              ] as const
            ).map(([w, d]) => (
              <button
                key={w}
                type="button"
                className={s.askChip}
                onClick={() => {
                  brew.setStrength(brew.strength + d)
                  brew.stop()
                }}
              >
                {w}
              </button>
            ))}
          </span>
        </Glass>
      </div>
    )
  }
  return (
    <div className={s.dock}>
      <span className={s.dockRow}>
        <GlassCircle glyph="sliders" size={56} label="Taste and cups" onClick={onOpen} />
        <BrewButton label={phase === "scheduled" ? "Brew now" : `Brew ${brew.cups} cup${brew.cups === 1 ? "" : "s"}`} disabled={!!brew.blocked} reason={brew.blocked} onClick={brew.start} w={302} />
      </span>
    </div>
  )
}

/* ---------- the Brew sheet: a light's control, for coffee ---------- */
export function BrewSheet({ brew, bag, still, onClose, onStart }: { brew: Brew; bag: Bag; still?: boolean; onClose?: () => void; onStart?: () => void }) {
  const reduce = useReducedMotion()
  const r = recipeAt(bag, brew.strength)
  const water = brew.machine.water.cups
  const fly = reduce ? { opacity: 0 } : { y: 760 }
  return (
    <motion.section
      className={s.sheet}
      initial={still ? false : fly}
      animate={{ y: 0, opacity: 1 }}
      exit={fly}
      transition={reduce ? { duration: 0.16 } : SPRING.sheet}
      aria-label="Brew"
    >
      <span className={s.grabber} />
      <header className={s.sheetHead}>
        <Disc size={40} mode={brew.phase === "brewing" ? "brewing" : brew.blocked ? "attention" : "ready"} progress={brew.progress} />
        <span className={s.sheetTitle}>
          <b>Ondo</b>
          <span>
            {brew.strengthWord} · {brew.cups} cup{brew.cups === 1 ? "" : "s"}
          </span>
        </span>
        <GlassCircle glyph="close" size={36} label="Close" onClick={onClose} />
      </header>
      <div className={s.sheetBody}>
        <span className={s.scaleWord}>Richer</span>
        <StrengthPill value={brew.strength} onChange={brew.setStrength} still={still} w={124} h={268} />
        <span className={s.scaleWord}>Brighter</span>
        <div className={s.sheetCups}>
          <Cups cups={brew.cups} onCups={brew.setCups} water={water} size={56} />
        </div>
        <p className={s.water}>
          <Glyph name="drop" size={12} color={water < 8 ? ATTN : "rgba(60,60,67,.6)"} />
          Water in the tank for {water} cup{water === 1 ? "" : "s"}
        </p>
        <p className={s.recipe}>
          <span className={s.tnum}>{r.temp} °C</span>
          <i />
          <span className={s.tnum}>{r.ratio}</span>
          <i />
          {r.grind}
        </p>
      </div>
      <footer className={s.sheetFoot}>
        <span className={s.dockRow}>
          <GlassCircle glyph="clock" size={56} label="Schedule" />
          <BrewButton label={brew.phase === "brewing" ? "Brewing" : `Start · ${brew.cups} cup${brew.cups === 1 ? "" : "s"}`} disabled={!!brew.blocked || brew.phase === "brewing"} reason={brew.blocked} onClick={onStart} w={302} />
        </span>
      </footer>
    </motion.section>
  )
}
