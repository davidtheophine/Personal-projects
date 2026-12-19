import { motion, useReducedMotion } from "motion/react"
import { Lock, RotateCcw } from "lucide-react"
import { HomeIndicator, PullUp, Sheet, StatusBar } from "../kit"
import { CUP_SIZES, GRINDS, useHome, type Home } from "../useHome"
import type { R2PhoneProps } from "../types"
import { CoffeeMark, Lens } from "./Lens"
import { CoffeeCard, CoffeeRow, Primary, Round, Secondary, Segmented, TasteTrack } from "./parts"
import { N } from "./tokens"
import s from "./lens.module.css"

const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`

/** Lens: Home and its four sheets. The glass disc is the machine; the coffee is one quiet row under it */
export function Phone({ state, bag, sheet, still, scanStep, onSheet }: R2PhoneProps) {
  const home = useHome(state, bag, { still, sheet, onSheet, scanStep })
  const p = home.phase
  const locked = p === "brewing" || p === "offline"
  const title = { ready: "Ready", water: "Low on water", brewing: home.timeLeft, done: "Ready to pour", offline: "Offline" }[p]
  const support = {
    ready: home.schedule ? `Next brew ${home.schedule.label.toLowerCase()} at ${home.schedule.time}` : "Nothing scheduled",
    water: home.waterCups === 0 ? "Not enough for a cup" : `Enough for ${cupsWord(home.waterCups)}`,
    brewing: `${home.stageDetail} · Ready at ${home.readyAt}`,
    done: `${cupsWord(home.cups)} of ${home.bag.name}`,
    offline: "Can't reach the machine in the Kitchen. Check it's on.",
  }[p]
  // two sentences (Offline) break between them, so "it's on." never sits alone on a line
  const sentences = support.split(/(?<=\.) /)
  const canChange = p === "ready" || p === "water"

  return (
    <div className={`${s.vars} ${s.phone}`} data-phase={p}>
      <StatusBar ink={N.ink1} />
      <div className={s.home}>
        <header className={s.state}>
          <h1 className={s.display}>{title}</h1>
          <p className={`${s.body} ${s.ink2}`}>
            {sentences.map((x, i) => (
              <span key={i}>
                {i > 0 && <br />}
                {i < sentences.length - 1 ? `${x} ` : x}
              </span>
            ))}
          </p>
        </header>
        <div className={s.stage}>
          <Lens bag={home.bag} phase={p} cups={home.cups} waterCups={home.waterCups} progress={home.progress} still={still} onTap={canChange ? () => home.open("brew") : undefined} />
        </div>
        <CoffeeRow bag={home.bag} onOpen={() => home.open("coffee")} locked={locked} />
        <div className={s.action}>
          <div className={s.reasonSlot}>
            {p === "water" && home.blocked && (
              <button type="button" className={`${s.reason} ${s.body}`} onClick={home.refill}>
                {home.blocked}
              </button>
            )}
          </div>
          {p === "ready" && <Primary onClick={home.start}>Brew {cupsWord(home.cups)}</Primary>}
          {p === "water" && <Primary disabled>Brew {cupsWord(home.cups)}</Primary>}
          {p === "brewing" && <Secondary onClick={home.stop}>Stop</Secondary>}
          {p === "done" && <Primary onClick={home.finish}>Done</Primary>}
          {p === "offline" && (
            <Primary onClick={home.reconnecting ? undefined : home.retry} className={home.reconnecting ? s.busy : undefined}>
              {home.reconnecting ? "Connecting…" : "Try again"}
            </Primary>
          )}
        </div>
      </div>
      <PullUp onOpen={() => home.open("settings")} disabled={locked} className={s.pull}>
        <span className={`${s.caption} ${s.pullLine}`}>
          {locked && <Lock size={12} strokeWidth={1.75} absoluteStrokeWidth aria-hidden />}
          {home.presetLine}
        </span>
      </PullUp>
      <HomeIndicator ink={home.sheet === "scan" && home.scan.step !== "found" ? "#fff" : N.ink1} />

      <Sheet open={home.sheet === "settings"} onClose={home.close} still={still} label="Settings" className={s.sheet}>
        <Settings home={home} />
      </Sheet>
      <Sheet open={home.sheet === "brew"} onClose={home.close} still={still} label="Brew" className={s.sheet}>
        <Brew home={home} />
      </Sheet>
      <Sheet open={home.sheet === "coffee"} onClose={home.close} still={still} label="Coffee" className={s.sheet}>
        <Coffees home={home} />
      </Sheet>
      <Sheet open={home.sheet === "scan"} onClose={home.close} still={still} label="Scan a bag" full className={s.scanSheet}>
        <Scan home={home} still={still} />
      </Sheet>
    </div>
  )
}

function Head({ title, line, onClose }: { title: string; line?: string; onClose: () => void }) {
  return (
    <div className={s.head}>
      <div className={s.headTitle}>
        <h2 className={s.title}>{title}</h2>
        <Round icon="close" size={36} label="Close" onClick={onClose} />
      </div>
      {line && <p className={`${s.body} ${s.ink2}`}>{line}</p>}
    </div>
  )
}

/** Settings: the coffee's preset. Taste leads; the numbers sit under it as quiet rows */
function Settings({ home }: { home: Home }) {
  const { preset, setPreset } = home
  const g = GRINDS.indexOf(preset.grind)
  const rows: { name: string; value: string; dec: () => void; inc: () => void; min: boolean; max: boolean }[] = [
    { name: "Temperature", value: `${preset.tempC} °C`, dec: () => setPreset({ tempC: preset.tempC - 1 }), inc: () => setPreset({ tempC: preset.tempC + 1 }), min: preset.tempC <= 86, max: preset.tempC >= 99 },
    { name: "Ratio", value: `1:${preset.ratio}`, dec: () => setPreset({ ratio: preset.ratio - 0.5 }), inc: () => setPreset({ ratio: preset.ratio + 0.5 }), min: preset.ratio <= 14, max: preset.ratio >= 18 },
    { name: "Grind", value: preset.grind, dec: () => setPreset({ grind: GRINDS[g - 1] }), inc: () => setPreset({ grind: GRINDS[g + 1] }), min: g <= 0, max: g >= GRINDS.length - 1 },
    { name: "Bloom", value: `${preset.bloomS} s`, dec: () => setPreset({ bloomS: preset.bloomS - 5 }), inc: () => setPreset({ bloomS: preset.bloomS + 5 }), min: preset.bloomS <= 20, max: preset.bloomS >= 90 },
  ]
  return (
    <div className={s.sheetBody}>
      <Head title={home.bag.name} line="Set from the bag. Changes stay with this coffee." onClose={home.close} />
      <section className={s.tasteBlock} aria-label="Taste">
        <div className={s.tasteHead}>
          <span className={`${s.body} ${s.ink2}`}>Taste</span>
          <span className={s.title}>{home.tasteWord}</span>
        </div>
        <TasteTrack value={preset.taste} onChange={(v) => setPreset({ taste: v })} />
        <div className={s.tasteEnds}>
          <span className={`${s.caption} ${s.ink2}`}>Brighter</span>
          <span className={`${s.caption} ${s.ink2}`}>Richer</span>
        </div>
      </section>
      <div className={s.rows}>
        {rows.map((r) => (
          <div key={r.name} className={s.row}>
            <span className={s.body}>{r.name}</span>
            <span className={`${s.label} ${s.rowValue}`}>{r.value}</span>
            <Round icon="minus" size={32} label={`Less ${r.name.toLowerCase()}`} onClick={r.dec} disabled={r.min} />
            <Round icon="plus" size={32} label={`More ${r.name.toLowerCase()}`} onClick={r.inc} disabled={r.max} />
          </div>
        ))}
      </div>
      <div className={s.resetSlot}>
        {home.changed && (
          <button type="button" className={`${s.textBtn} ${s.label}`} onClick={home.resetPreset}>
            <RotateCcw size={16} strokeWidth={1.75} absoluteStrokeWidth aria-hidden />
            Back to {home.bag.name}'s preset
          </button>
        )}
      </div>
    </div>
  )
}

/** Brew: how many cups, how much each, the total, and Brew (with its reason when the water won't cover it) */
function Brew({ home }: { home: Home }) {
  const live = home.phase === "ready" || home.phase === "water"
  const blocked = live ? home.blocked : null
  return (
    <div className={s.sheetBody}>
      <Head title="Brew" line={`${home.bag.name} · ${home.tasteWord}`} onClose={home.close} />
      <div className={s.cups}>
        <Round icon="minus" size={52} label="One cup fewer" onClick={() => home.setCups(home.cups - 1)} disabled={home.cups <= 1} />
        <div className={s.cupsFigure}>
          <span className={s.figure}>{home.cups}</span>
          <span className={`${s.body} ${s.ink2}`}>{home.cups === 1 ? "cup" : "cups"}</span>
        </div>
        <Round icon="plus" size={52} label="One cup more" onClick={() => home.setCups(home.cups + 1)} disabled={home.cups >= 8} />
      </div>
      <Segmented label="Amount per cup" options={CUP_SIZES.map((c) => ({ id: c.id, label: c.label, sub: `${c.ml} ml` }))} value={home.size.id} onChange={home.setSize} />
      <p className={`${s.body} ${s.ink2} ${s.total}`}>{home.volumeMl.toLocaleString("en-US")} ml in all</p>
      <div className={s.reasonSlot}>
        {blocked && (
          <button type="button" className={`${s.reason} ${s.body}`} onClick={home.refill}>
            {blocked}
          </button>
        )}
      </div>
      <Primary onClick={home.start} disabled={!live || !!blocked}>
        Brew {cupsWord(home.cups)}
      </Primary>
    </div>
  )
}

/** Coffee: the one in the machine, then the others (a tap puts one in, with its preset), then Scan a bag */
function Coffees({ home }: { home: Home }) {
  const others = home.coffees.filter((c) => c.id !== home.bag.id)
  const busy = home.phase === "brewing" || home.phase === "offline"
  return (
    <div className={s.sheetBody}>
      <Head title="Coffee" onClose={home.close} />
      <p className={`${s.body} ${s.ink2} ${s.machineHead}`}>In the machine</p>
      <CoffeeCard bag={home.bag} />
      <p className={`${s.body} ${s.ink2} ${s.othersHead}`}>Your other coffees</p>
      <div className={s.others}>
        {others.map((c) => (
          <div key={c.id} className={s.other}>
            <CoffeeMark bag={c} size={44} />
            <span className={s.coffeeText}>
              <span className={s.label}>{c.name}</span>
              <span className={`${s.body} ${s.ink2}`}>
                {c.roaster} · {c.dialIn.word}
              </span>
            </span>
            <Secondary small onClick={() => home.setBag(c.id)} disabled={busy} label={`Put ${c.name} in the machine`}>
              Use
            </Secondary>
          </div>
        ))}
      </div>
      <Primary onClick={() => home.open("scan")}>Scan a bag</Primary>
    </div>
  )
}

/** Scan a bag: a dark camera, the frame, the bag (a flat shape in its label colour), the shutter; then what it read */
function Scan({ home, still }: { home: Home; still?: boolean }) {
  const reduce = useReducedMotion()
  const { step, found } = home.scan
  return (
    <div className={s.scan}>
      <StatusBar ink="#fff" />
      <Round icon="close" size={36} dark label="Close the camera" onClick={home.close} className={s.scanClose} />
      <div className={s.finder} data-step={step}>
        <span className={s.bag} style={{ background: found.label.colour }} />
        <svg className={s.corners} viewBox="0 0 264 336" aria-hidden>
          <path d="M2 44V26a24 24 0 0 1 24-24h18M220 2h18a24 24 0 0 1 24 24v18M262 292v18a24 24 0 0 1-24 24h-18M44 334H26a24 24 0 0 1-24-24v-18" />
        </svg>
      </div>
      {step !== "found" && <p className={`${s.body} ${s.hint}`}>{step === "aim" ? "Hold the bag's front in the frame" : "Reading the label…"}</p>}
      <button type="button" className={s.shutter} onClick={home.capture} disabled={step !== "aim"} aria-label="Take the picture">
        <span />
      </button>
      {step === "found" && (
        <motion.div className={s.found} initial={still || reduce ? false : { y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
          <div className={s.foundCoffee}>
            <CoffeeMark bag={found} size={56} />
            <div className={s.coffeeCardText}>
              <span className={s.title}>{found.name}</span>
              <span className={`${s.body} ${s.ink2}`}>{found.roaster}</span>
              <span className={`${s.body} ${s.ink2}`}>
                {found.country} · {found.process}
              </span>
            </div>
          </div>
          <p className={`${s.body} ${s.foundRecipe}`}>
            Brews at {found.recipe.tempC} °C, {found.recipe.ratio}, {found.recipe.grind.toLowerCase()}
          </p>
          <Primary onClick={home.useFound}>Use this coffee</Primary>
          <button type="button" className={`${s.textBtn} ${s.label} ${s.again}`} onClick={() => home.open("scan")}>
            Scan again
          </button>
        </motion.div>
      )}
    </div>
  )
}
