import { motion, useReducedMotion } from "motion/react"
import { HomeIndicator, PullUp, Sheet, StatusBar } from "../kit"
import { CUP_SIZES, GRINDS, useHome, type CupSize, type Home } from "../useHome"
import type { R2PhoneProps } from "../types"
import { CoffeeCard, CoffeeRow, Pill, PresetRow, Round, Segmented, Stepper, Taste, type CardMode } from "./parts"
import { coffeeVars, cupsWord, fmtMl } from "./theme"
import s from "./studio.module.css"

/** Studio: Home and its sheets. The coffee in the machine is the one lifted card, and it carries the state */
export function Phone({ state, bag, sheet, still, scanStep, onSheet }: R2PhoneProps) {
  const home = useHome(state, bag, { still, sheet, onSheet, scanStep })
  return <HomeView home={home} still={still} />
}

const supporting = (home: Home) => {
  const w = home.waterCups
  switch (home.phase) {
    case "ready":
      return home.schedule ? `Next brew ${home.schedule.label.toLowerCase()} at ${home.schedule.time}` : "Water and beans are in"
    case "water":
      return w > 0 ? `Enough for ${cupsWord(w)}` : "Not enough for a cup"
    case "brewing":
      return `${home.stageDetail} · Ready at ${home.readyAt}`
    case "done":
      return `${cupsWord(home.cups)} of ${home.bag.name}`
    case "offline":
      return "Can’t reach the machine in the Kitchen. Check it’s on."
  }
}

const stateLine = (home: Home) => ({ ready: "Ready", water: "Low on water", brewing: `${home.timeLeft} left`, done: "Ready to pour", offline: "Offline" })[home.phase]

/** What's on the card under the coffee's name, on Home: the roaster and one fact (the origin) */
export const homeLines = (b: Home["bag"]) => [`${b.roaster} · ${b.country}`]

/** "4 mugs", "3 large cups": cups of the size picked */
const ofSize = (n: number, size: CupSize) => (size.id === "mug" ? `${n} ${n === 1 ? "mug" : "mugs"}` : `${n} ${size.label.toLowerCase()} ${n === 1 ? "cup" : "cups"}`)

/** Home, drawn from the model: the state, the card, the cups, the one action, the settings at the foot */
export function HomeView({ home, still }: { home: Home; still?: boolean }) {
  const { phase, bag } = home
  const busy = phase === "brewing" || phase === "done"
  const off = phase === "offline"
  const cover = Math.min(1, home.waterCups / Math.max(1, home.cups))
  return (
    <div className={s.phone} style={coffeeVars(bag)} data-phase={phase}>
      <StatusBar ink="#141414" />

      <div className={s.stateBlock} aria-live="polite">
        <h1 className={s.tTitle}>{stateLine(home)}</h1>
        <p className={`${s.tBody} ${s.support}`}>{supporting(home)}</p>
      </div>

      <div className={s.cardSlot}>
        <CoffeeCard
          bag={bag}
          mode={phase as CardMode}
          fill={home.progress}
          cover={cover}
          lines={homeLines(bag)}
          live={phase === "brewing" && !still}
          disabled={phase === "brewing"}
          onPress={() => home.open("coffee")}
          label={`${bag.name}, ${bag.roaster}: change the coffee`}
        />
      </div>

      <div className={s.stepSlot}>
        <Stepper
          value={cupsWord(home.cups)}
          sub={fmtMl(home.volumeMl)}
          locked={busy || off}
          atMin={home.cups <= 1}
          atMax={home.cups >= 8}
          onMinus={() => home.setCups(home.cups - 1)}
          onPlus={() => home.setCups(home.cups + 1)}
          onValue={() => home.open("brew")}
        />
      </div>

      <div className={s.reasonSlot}>
        {phase === "water" && home.blocked && (
          <button type="button" className={`${s.tLabel} ${s.reason}`} onClick={home.refill} title="Filled it (the tank's sensor would know)">
            {home.blocked}
          </button>
        )}
      </div>

      <div className={s.actSlot}>
        {phase === "ready" && <Pill wide onClick={home.start}>Brew {cupsWord(home.cups)}</Pill>}
        {phase === "water" && <Pill wide disabled>Brew {cupsWord(home.cups)}</Pill>}
        {phase === "brewing" && <Pill kind="secondary" wide onClick={home.stop}>Stop</Pill>}
        {phase === "done" && <Pill wide onClick={home.finish}>Done</Pill>}
        {phase === "offline" && (
          <Pill wide busy={home.reconnecting} onClick={home.retry}>
            {home.reconnecting ? "Connecting…" : "Try again"}
          </Pill>
        )}
      </div>

      <div className={s.pullSlot}>
        <PullUp onOpen={() => home.open("settings")} disabled={phase === "brewing" || off} className={s.pull}>
          <span className={`${s.tCaption} ${s.preset}`}>{home.presetLine}</span>
        </PullUp>
      </div>

      {/* white over the camera; ink again once the found card covers the foot */}
      <HomeIndicator ink={home.sheet === "scan" && home.scan.step !== "found" ? "#FFFFFF" : "#141414"} />

      <Sheet open={home.sheet === "settings"} onClose={home.close} still={still} label="Settings" className={s.sheet}>
        <SettingsSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "brew"} onClose={home.close} still={still} label="Brew" className={s.sheet}>
        <BrewSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "coffee"} onClose={home.close} still={still} label="Coffee" className={s.sheet}>
        <CoffeeSheet home={home} />
      </Sheet>
      <Sheet open={home.sheet === "scan"} onClose={home.close} still={still} label="Scan a bag" full className={s.scanSheet}>
        <ScanSheet home={home} still={still} />
      </Sheet>
    </div>
  )
}

/* ---------- the sheets ---------- */

const nudge = (x: number, by: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, x + by)) * 10) / 10

export function SettingsSheet({ home }: { home: Home }) {
  const p = home.preset
  const g = GRINDS.indexOf(p.grind)
  const back = home.bag.name.length > 18 ? "Back to the bag’s preset" : `Back to ${home.bag.name}’s preset`
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={`${s.tTitle} ${s.sheetTitle}`}>{home.bag.name}</h2>
        <p className={`${s.tBody} ${s.support}`}>Set from the bag. Changes stay with this coffee.</p>
      </div>
      <div className={s.tasteBlock}>
        <span className={`${s.tBody} ${s.fieldLabel}`}>Taste</span>
        <span className={s.tName}>{home.tasteWord}</span>
        <Taste value={p.taste} onChange={(v) => home.setPreset({ taste: v })} />
        <span className={`${s.tCaption} ${s.tasteEnds}`}>
          <span>Brighter</span>
          <span>Richer</span>
        </span>
      </div>
      <div className={s.rows}>
        <PresetRow label="Temperature" value={`${p.tempC} °C`} atMin={p.tempC <= 85} atMax={p.tempC >= 99} minus="Cooler" plus="Hotter" onMinus={() => home.setPreset({ tempC: p.tempC - 1 })} onPlus={() => home.setPreset({ tempC: p.tempC + 1 })} />
        <PresetRow label="Ratio" value={`1:${p.ratio}`} atMin={p.ratio <= 14} atMax={p.ratio >= 18} minus="Stronger" plus="Lighter" onMinus={() => home.setPreset({ ratio: nudge(p.ratio, -0.5, 14, 18) })} onPlus={() => home.setPreset({ ratio: nudge(p.ratio, 0.5, 14, 18) })} />
        <PresetRow label="Grind" value={p.grind} atMin={g <= 0} atMax={g >= GRINDS.length - 1} minus="Finer" plus="Coarser" onMinus={() => home.setPreset({ grind: GRINDS[Math.max(0, g - 1)] })} onPlus={() => home.setPreset({ grind: GRINDS[Math.min(GRINDS.length - 1, g + 1)] })} />
        <PresetRow label="Bloom" value={`${p.bloomS} s`} atMin={p.bloomS <= 0} atMax={p.bloomS >= 90} minus="Shorter" plus="Longer" onMinus={() => home.setPreset({ bloomS: Math.max(0, p.bloomS - 5) })} onPlus={() => home.setPreset({ bloomS: Math.min(90, p.bloomS + 5) })} />
      </div>
      {home.changed && (
        <div className={s.sheetAct}>
          <Pill kind="secondary" wide onClick={home.resetPreset}>
            {back}
          </Pill>
        </div>
      )}
    </div>
  )
}

export function BrewSheet({ home }: { home: Home }) {
  const w = home.waterCups
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={`${s.tTitle} ${s.sheetTitle}`}>Brew</h2>
        <p className={`${s.tBody} ${s.support}`}>{w > 0 ? `Enough water for ${ofSize(w, home.size)}` : "The tank needs water"}</p>
      </div>
      <div className={s.field}>
        <span className={`${s.tBody} ${s.fieldLabel}`}>Cups</span>
        <Stepper value={cupsWord(home.cups)} atMin={home.cups <= 1} atMax={home.cups >= 8} onMinus={() => home.setCups(home.cups - 1)} onPlus={() => home.setCups(home.cups + 1)} />
      </div>
      <div className={s.field}>
        <span className={`${s.tBody} ${s.fieldLabel}`}>Amount</span>
        <Segmented label="Amount per cup" options={CUP_SIZES.map((c) => ({ id: c.id, label: c.label, sub: `${c.ml} ml` }))} value={home.size.id} onChange={(id) => home.setSize(id as CupSize["id"])} />
        <span className={`${s.tCaption} ${s.total}`}>Makes {fmtMl(home.volumeMl)}</span>
      </div>
      <div className={s.sheetAct}>
        <div className={s.reasonSlot}>
          {home.blocked && (
            <button type="button" className={`${s.tLabel} ${s.reason}`} onClick={home.refill}>
              {home.blocked}
            </button>
          )}
        </div>
        <Pill wide disabled={!!home.blocked} onClick={home.start}>
          Brew {cupsWord(home.cups)}
        </Pill>
      </div>
    </div>
  )
}

export function CoffeeSheet({ home }: { home: Home }) {
  const others = home.coffees.filter((b) => b.id !== home.bag.id)
  return (
    <div className={s.sheetBody}>
      <div className={s.sheetHead}>
        <h2 className={`${s.tTitle} ${s.sheetTitle}`}>Coffee</h2>
      </div>
      <div className={s.list}>
        <CoffeeRow bag={home.bag} current />
        {others.map((b) => (
          <CoffeeRow
            key={b.id}
            bag={b}
            onPress={() => {
              home.setBag(b.id)
              home.close()
            }}
          />
        ))}
      </div>
      <div className={s.sheetAct}>
        <Pill wide onClick={() => home.open("scan")}>Scan a bag</Pill>
      </div>
    </div>
  )
}

export function ScanSheet({ home, still }: { home: Home; still?: boolean }) {
  const reduce = useReducedMotion()
  const { step, found } = home.scan
  return (
    <div className={s.scan} data-step={step} style={coffeeVars(found)}>
      <StatusBar ink="#FFFFFF" />
      <Round icon="close" size={40} glass label="Close the camera" className={s.scanClose} onClick={home.close} />
      <div className={s.finder} aria-hidden>
        <span className={s.bag} />
        <svg className={s.corners} width="292" height="372" viewBox="0 0 292 372">
          <path d="M2 50V26C2 12.7 12.7 2 26 2h24M242 2h24c13.3 0 24 10.7 24 24v24M290 322v24c0 13.3-10.7 24-24 24h-24M50 370H26c-13.3 0-24-10.7-24-24v-24" />
        </svg>
      </div>
      <p className={`${s.tBody} ${s.hint}`}>{step === "reading" ? "Reading the label…" : "Hold the bag’s front in the frame"}</p>
      <button type="button" className={s.shutter} aria-label="Take the picture" disabled={step !== "aim"} onClick={home.capture}>
        <span />
      </button>
      {step === "found" && (
        <motion.div className={s.found} initial={still || reduce ? false : { y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 38 }}>
          <CoffeeCard bag={found} mode="ready" h={208} lines={[found.roaster, `${found.country} · ${found.process}`]} label={`${found.name}, ${found.roaster}`} />
          <p className={`${s.tBody} ${s.support} ${s.brews}`}>
            Brews at {found.recipe.tempC} °C, {found.recipe.ratio}, {found.recipe.grind.toLowerCase()}
          </p>
          <Pill wide onClick={home.useFound}>Use this coffee</Pill>
          <button type="button" className={`${s.tLabel} ${s.quiet}`} onClick={() => home.open("scan")}>
            Scan again
          </button>
        </motion.div>
      )}
    </div>
  )
}
