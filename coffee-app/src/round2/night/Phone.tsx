import type { ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Lock, RotateCcw, X } from "lucide-react"
import { HomeIndicator, PullUp, Sheet, StatusBar } from "../kit"
import { CUP_SIZES, GRINDS, useHome, type Home } from "../useHome"
import type { R2PhoneProps } from "../types"
import { HomeRing, Ring, RingFigure, ringModel } from "./Ring"
import { CoffeeRow, CoffeeTile, Primary, Reason, Round, Secondary, Segmented, Stepper, StopMark, TasteRuler, TextButton } from "./parts"
import { MOTION, N, cupsWord } from "./tokens"
import s from "./night.module.css"

/**
 * Night: 6 a.m., lights off. OLED black, one white focus, the rest in three dimmer greys. Home is three things: what
 * the machine is doing (a few words, and the ring of cups that draws it), the coffee in it, and the one action. The
 * settings wait at the foot, pulled down to one line.
 */
export function Phone({ state, bag, sheet, still, scanStep, onSheet }: R2PhoneProps) {
  const home = useHome(state, bag, { still, sheet, onSheet, scanStep })
  const { phase } = home
  const locked = phase === "brewing" || phase === "offline"
  const title = { ready: "Ready", water: "Low on water", brewing: home.timeLeft, done: "Ready to pour", offline: "Offline" }[phase]
  const support = {
    ready: home.schedule ? `Next brew ${home.schedule.label.toLowerCase()} at ${home.schedule.time}` : null,
    water: home.waterCups > 0 ? `Enough for ${cupsWord(home.waterCups)}` : "Not enough for a cup",
    brewing: `${home.stageDetail} · Ready at ${home.readyAt}`,
    done: `${cupsWord(home.cups)} of ${home.bag.name}`,
    offline: (
      <>
        Can’t reach the machine in the Kitchen.
        <br />
        Check it’s on.
      </>
    ),
  }[phase]
  const action = {
    ready: <Primary onClick={home.start}>Brew {cupsWord(home.cups)}</Primary>,
    water: <Primary disabled>Brew {cupsWord(home.cups)}</Primary>,
    brewing: (
      <Secondary onClick={home.stop}>
        <StopMark />
        Stop
      </Secondary>
    ),
    done: <Primary onClick={home.finish}>Done</Primary>,
    offline: (
      <Primary onClick={home.retry} busy={home.reconnecting}>
        {home.reconnecting ? "Connecting…" : "Try again"}
      </Primary>
    ),
  }[phase]

  return (
    <div className={s.phone} data-phase={phase}>
      <StatusBar ink={N.ink1} style={{ zIndex: 5 }} />

      <header className={s.state}>
        <Words still={still} k={`${phase}-t`}>
          <h1 className={s.title}>{title}</h1>
        </Words>
        {support && (
          <Words still={still} k={`${phase}-s`}>
            <p className={s.support}>{support}</p>
          </Words>
        )}
      </header>

      <div className={s.ringSlot}>
        <HomeRing
          phase={phase}
          cups={home.cups}
          progress={home.progress}
          waterCups={home.waterCups}
          still={still}
          onPress={phase === "ready" || phase === "water" ? () => home.open("brew") : undefined}
        />
      </div>

      <div className={s.foot}>
        <CoffeeTile bag={home.bag} onClick={() => home.open("coffee")} dim={phase === "offline"} locked={phase === "brewing"} />
        {phase === "water" && home.blocked && <Reason onClick={home.refill}>{home.blocked}</Reason>}
        {action}
      </div>

      <PullUp className={s.pull} onOpen={() => home.open("settings")} disabled={locked} label={locked ? "Settings, locked for now" : "Settings"}>
        <span className={s.presetLine}>
          {locked && <Lock size={12} strokeWidth={2} aria-hidden />}
          {home.presetLine}
        </span>
      </PullUp>
      <HomeIndicator ink={N.ink2} />

      <Sheet open={home.sheet === "settings"} onClose={home.close} still={still} label="Settings" className={s.sheet}>
        <SettingsSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "brew"} onClose={home.close} still={still} label="Brew" className={s.sheet}>
        <BrewSheet home={home} still={still} />
      </Sheet>
      <Sheet open={home.sheet === "coffee"} onClose={home.close} still={still} label="Coffee" className={s.sheet}>
        <CoffeeSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "scan"} onClose={home.close} still={still} label="Scan a bag" full className={`${s.sheet} ${s.scanSheet}`}>
        <ScanSheet home={home} still={still} />
      </Sheet>
    </div>
  )
}

/** Words that change in place fade, rather than jump (and don't move at all when still or reduced) */
function Words({ k, still, children }: { k: string; still?: boolean; children: ReactNode }) {
  const reduce = useReducedMotion()
  if (still || reduce) return <>{children}</>
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={MOTION.fade}>
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

/* ------------------------------------------------------------------ settings */

function SettingsSheet({ home }: { home: Home }) {
  const p = home.preset
  const g = GRINDS.indexOf(p.grind)
  const tenth = (v: number) => Math.round(v * 10) / 10
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={s.title}>{home.bag.name}</h2>
        <p className={s.support}>Set from the bag. Changes stay with this coffee.</p>
      </div>

      <section className={s.taste}>
        <div className={s.tasteHead}>
          <span className={s.body}>Taste</span>
          <span className={s.label}>{home.tasteWord}</span>
        </div>
        <TasteRuler value={p.taste} onValue={(v) => home.setPreset({ taste: v })} />
        <div className={s.tasteEnds}>
          <span className={s.caption}>Brighter</span>
          <span className={s.caption}>Richer</span>
        </div>
      </section>

      <div className={s.rows}>
        <Stepper label="Temperature" value={`${p.tempC} °C`} onDown={() => home.setPreset({ tempC: p.tempC - 1 })} onUp={() => home.setPreset({ tempC: p.tempC + 1 })} canDown={p.tempC > 85} canUp={p.tempC < 99} />
        <Stepper label="Ratio" value={`1:${p.ratio}`} onDown={() => home.setPreset({ ratio: tenth(p.ratio - 0.5) })} onUp={() => home.setPreset({ ratio: tenth(p.ratio + 0.5) })} canDown={p.ratio > 13} canUp={p.ratio < 19} />
        <Stepper label="Grind" value={p.grind} onDown={() => home.setPreset({ grind: GRINDS[g - 1] })} onUp={() => home.setPreset({ grind: GRINDS[g + 1] })} canDown={g > 0} canUp={g < GRINDS.length - 1} />
        <Stepper label="Bloom" value={`${p.bloomS} s`} onDown={() => home.setPreset({ bloomS: p.bloomS - 5 })} onUp={() => home.setPreset({ bloomS: p.bloomS + 5 })} canDown={p.bloomS > 0} canUp={p.bloomS < 90} />
      </div>

      {/* kept room, so nothing moves when it appears */}
      <div className={s.resetSlot}>
        {home.changed && (
          <TextButton onClick={home.resetPreset}>
            <RotateCcw size={16} strokeWidth={2} aria-hidden />
            Back to {home.bag.name}’s preset
          </TextButton>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ brew */

function BrewSheet({ home, still }: { home: Home; still?: boolean }) {
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={s.title}>Cups</h2>
      </div>
      <div className={s.pickRing}>
        <Ring
          model={ringModel("pick", home.cups, 0, home.waterCups)}
          size={292}
          ro={114}
          ri={89}
          numerals
          count={home.cups}
          centre={<RingFigure phase="pick" cups={home.cups} />}
          onPick={home.setCups}
          still={still}
        />
      </div>

      <section className={s.amount}>
        <span className={s.body}>Amount</span>
        <Segmented options={CUP_SIZES.map((z) => ({ id: z.id, label: z.label, sub: `${z.ml} ml` }))} value={home.size.id} onChange={home.setSize} />
        <div className={s.total}>
          <span className={s.body}>Total</span>
          <span className={s.strong}>{home.volumeMl.toLocaleString("en-US")} ml</span>
        </div>
      </section>

      {/* the line above Brew says whether the water covers it: the levels, or the reason it can't */}
      <div className={s.above}>
        {home.blocked ? (
          <Reason onClick={home.refill}>{home.blocked}</Reason>
        ) : (
          <p className={s.levels}>
            <span className={s.waterMark} aria-hidden />
            Water for {cupsWord(home.waterCups)} · beans for {home.beans.cups}
          </p>
        )}
      </div>
      <Primary onClick={home.start} disabled={!!home.blocked}>
        Brew {cupsWord(home.cups)}
      </Primary>
    </div>
  )
}

/* ------------------------------------------------------------------ coffee */

function CoffeeSheet({ home }: { home: Home }) {
  const others = home.coffees.filter((b) => b.id !== home.bag.id)
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={s.title}>Coffee</h2>
      </div>
      <div className={s.group}>
        <p className={s.groupName}>In the machine</p>
        <CoffeeRow bag={home.bag} current />
      </div>
      <div className={s.group}>
        <p className={s.groupName}>On the shelf</p>
        {others.map((b) => (
          <CoffeeRow key={b.id} bag={b} onClick={() => home.setBag(b.id)} />
        ))}
      </div>
      <Primary className={s.sheetAction} onClick={() => home.open("scan")}>
        Scan a bag
      </Primary>
    </div>
  )
}

/* ------------------------------------------------------------------ scan */

function ScanSheet({ home, still }: { home: Home; still?: boolean }) {
  const reduce = useReducedMotion()
  const { step, found } = home.scan
  const r = found.recipe
  return (
    <div className={s.scan} data-step={step}>
      <StatusBar ink={N.ink1} />
      <Round label="Close" size={44} className={s.scanClose} onClick={home.close}>
        <X size={20} strokeWidth={2} />
      </Round>

      {/* the camera: a plain dark ground, the bag a flat shape in its label's colour */}
      <div className={s.viewfinder}>
        <span className={s.bag} style={{ background: found.label.colour }} role="img" aria-label={`A bag of ${found.name}`} />
        <span className={s.corners} aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
      </div>
      <p className={s.hint} aria-live="polite">
        {step === "aim" ? "Hold the bag’s front in the frame" : step === "reading" ? "Reading the label…" : ""}
      </p>

      {step !== "found" && (
        <motion.button
          type="button"
          className={s.shutter}
          aria-label="Take the picture"
          disabled={step === "reading"}
          onClick={home.capture}
          whileTap={reduce ? undefined : { scale: 0.94 }}
          transition={MOTION.press}
        >
          <span />
        </motion.button>
      )}

      <AnimatePresence initial={false}>
        {step === "found" && (
          <motion.div
            key="found"
            className={s.found}
            initial={still || reduce ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={still || reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 40 }}
          >
            <div className={s.foundHead}>
              <h2 className={s.title}>{found.name}</h2>
              <p className={s.support}>
                {found.roaster}
                <br />
                {found.country} · {found.process}
              </p>
            </div>
            <p className={s.foundDoes}>
              Brews at {r.tempC} °C, {r.ratio}, {r.grind.toLowerCase()}
            </p>
            <Primary onClick={home.useFound}>Use this coffee</Primary>
            <TextButton className={s.again} onClick={() => home.open("scan")}>
              Scan again
            </TextButton>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
