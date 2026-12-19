import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { useReducedMotion } from "motion/react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE, strengthWord } from "../../brew/data"
import type { Bag, BagId, Brew, StateId } from "../../brew/types"
import { useBrew } from "../../brew/useBrew"
import type { Direction, FrameSpec } from "../types"
import { Art, Grain, Name } from "./Art"
import { Cups, Levels, OutlinePill, Pill, RoundButton, Taste } from "./controls"
import { Machine } from "./Machine"
import { Motif } from "./Motif"
import { Phone, PosterPhone } from "./Phone"
import { MODES, NEUTRAL, sideVars, type MotifKind } from "./tokens"
import s from "./poster.module.css"
import f from "./frames.module.css"

/** Poster fields: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */

const G = BAGS.geisha
const H = BAGS.hambela
const P = BAGS.pink
const PAPER = { "--ground": NEUTRAL.paper, "--ink": NEUTRAL.ink } as CSSProperties

/** A phone frame that pins a state the still hook can't reach */
function ForcedShot({ bag, state, force }: { bag: Bag; state: StateId; force: Partial<Brew> }) {
  return (
    <div className="bd-phone">
      <PosterPhone screen="home" state={state} bag={bag} still force={force} />
    </div>
  )
}

const white = (v: CSSProperties) => String((v as Record<string, unknown>)["--ground"]).toUpperCase() === "#FFFFFF"

/** A plate: a piece of one coffee's side (front or reverse), with its caption under it */
function Plate({ bag, side = "front", w, h, spec, children, pad = 20, align = "start" }: { bag: BagId | "neutral"; side?: "front" | "reverse"; w: number; h: number; spec: ReactNode; children: ReactNode; pad?: number; align?: "start" | "center" }) {
  const vars = bag === "neutral" ? PAPER : sideVars(bag, side)
  return (
    <div className={f.plateWrap} style={{ width: w }}>
      <div className={`${s.root} ${f.plate} ${white(vars) ? f.onWhite : ""}`} style={{ ...vars, height: h, padding: pad, justifyContent: align === "center" ? "center" : "flex-start" }}>
        {children}
      </div>
      <Spec>{spec}</Spec>
    </div>
  )
}

/* --- Controls ------------------------------------------------------------------------------------------------ */

function BrewControl() {
  const ready = useBrew("ready", { still: true })
  const water = useBrew("water", { still: true })
  const brewing = useBrew("brewing", { still: true })
  return (
    <div className={f.grid2}>
      <Plate bag="geisha" w={402} h={100} spec={<><span className="bd-spec-title">Rest</span><span>h 60 · fill side/ink · label poster/button</span><span className="bd-spec-figma">Noise duo (grain/riso)</span></>}>
        <div className={s.actions}>
          <RoundButton label="Cups and taste" glyph="adjust" />
          <Pill>Brew {ready.cups} cups</Pill>
        </div>
      </Plate>
      <Plate bag="geisha" w={402} h={100} spec={<><span className="bd-spec-title">Pressed</span><span>scale 0.97</span><span className="bd-spec-figma">spring 600 / 40</span></>}>
        <div className={s.actions}>
          <RoundButton label="Cups and taste" glyph="adjust" />
          <Pill force="pressed">Brew {ready.cups} cups</Pill>
        </div>
      </Plate>
      <Plate bag="geisha" w={402} h={100} spec={<><span className="bd-spec-title">Disabled, with its reason</span><span>stroke 1.5 · screen/hatch · the reason is the label</span></>}>
        <div className={s.actions}>
          <RoundButton label="Cups and taste" glyph="adjust" />
          <Pill disabled>{water.blocked}</Pill>
        </div>
      </Plate>
      <Plate bag="geisha" w={402} h={100} spec={<><span className="bd-spec-title">Brewing</span><span>the pill gives way to the time · Stop is an outline</span></>}>
        <div className={s.actions}>
          <span className={s.timer}>
            <span className={s.figure}>{brewing.timeLeft}</span>
            <span className={s.timerWords}>
              <span className={s.lead}>{brewing.stageDetail}</span>
              <span className={s.body}>2 cups, balanced</span>
            </span>
          </span>
          <OutlinePill>Stop</OutlinePill>
        </div>
      </Plate>
    </div>
  )
}

function TasteControl() {
  const at = [
    { v: 0.08, note: "the pin at the Brighter end" },
    { v: 0.5, note: "the bag's dialled-in balance" },
    { v: 0.74, note: "ticks lengthen toward the pin" },
  ]
  return (
    <div className={f.col}>
      {at.map((a) => (
        <Plate key={a.v} bag="hambela" side="reverse" w={402} h={170} spec={<><span className="bd-spec-title">{strengthWord(a.v)}</span><span>{a.note}</span><span>31 ticks · pin 5 × 52</span></>}>
          <Taste strength={a.v} word={strengthWord(a.v)} />
        </Plate>
      ))}
    </div>
  )
}

function CupsControl() {
  return (
    <div className={f.col}>
      {[1, 2, 8].map((n) => (
        <Plate key={n} bag="pink" side="reverse" w={402} h={196} spec={<><span className="bd-spec-title">{n} {n === 1 ? "cup" : "cups"}</span><span>printed = chosen, drawn = not · tap 44</span><span className="bd-spec-figma">numeral spring 500 / 30</span></>}>
          <Cups bag={P} cups={n} />
        </Plate>
      ))}
    </div>
  )
}

function ButtonsNav() {
  return (
    <Plate
      bag="geisha"
      w={760}
      h={220}
      spec={<><span className="bd-spec-title">Buttons</span><span>primary pill (once a screen) · outline pill, rest and pressed · chips · round 60 and 40 · text action · grabber</span><span className="bd-spec-figma">pressed outline: Halftone 14%</span></>}
    >
      <div className={f.buttons}>
        <div className={f.buttonsRow}>
          <div style={{ width: 240, display: "flex" }}>
            <Pill>Brew 2 cups</Pill>
          </div>
          <OutlinePill>Stop</OutlinePill>
          <OutlinePill force="pressed">Stop</OutlinePill>
          <RoundButton label="Cups and taste" glyph="adjust" />
          <RoundButton label="Close" glyph="close" size={40} />
        </div>
        <div className={f.buttonsRow}>
          <OutlinePill small>Brighter</OutlinePill>
          <OutlinePill small>Just right</OutlinePill>
          <OutlinePill small>Richer</OutlinePill>
          <span className={s.levelAction} style={{ fontSize: 15 }}>
            Tap when filled
          </span>
          <span className={f.grabberDemo} />
        </div>
      </div>
    </Plate>
  )
}

/* --- Status --------------------------------------------------------------------------------------------------- */

function LevelsFrame() {
  const low = { ...MACHINE.water, beans: { ...MACHINE.water.beans, now: 22, cups: 1, low: true } }
  return (
    <div className={f.col}>
      <Plate bag="hambela" w={402} h={96} spec={<><span className="bd-spec-title">Normal</span><span>in cups, not litres · tabular</span></>}>
        <Levels machine={MACHINE.ready} bag={H} />
      </Plate>
      <Plate bag="hambela" w={402} h={118} spec={<><span className="bd-spec-title">Low</span><span>a solid tag on the value · low water is a button</span></>}>
        <Levels machine={low} bag={H} />
      </Plate>
    </div>
  )
}

function BagCard({ bag, current }: { bag: Bag; current?: boolean }) {
  const m = MODES[bag.id]
  return (
    <div className={`${s.root} ${f.card}`} style={sideVars(bag.id)}>
      <div className={f.cardTop}>
        <span className={s.small}>{bag.roaster}</span>
        {current && <span className={s.tag}>In use</span>}
      </div>
      <Art bag={bag} progress={0} scale={0.5} className={f.cardArt}>
        <Name bag={bag} size={Math.round(m.nameSize * 0.46)} />
      </Art>
      <div className={f.cardFoot}>
        <span className={s.small}>
          {bag.process}, {bag.altitude}
        </span>
        <span className={f.cardRow}>
          <span className={s.lead}>{bag.leftG} g left</span>
          <span className={s.lead}>{bag.dialIn.word}</span>
        </span>
      </div>
    </div>
  )
}

function BagCards() {
  return (
    <div className={f.row}>
      {BAG_ORDER.map((id) => (
        <div key={id} className={f.plateWrap} style={{ width: 220 }}>
          <BagCard bag={BAGS[id]} current={id === "geisha"} />
          <Spec>
            <span className="bd-spec-title">{BAGS[id].name.split(" ").slice(0, 2).join(" ")}</span>
            <span>mode {id}</span>
          </Spec>
        </div>
      ))}
    </div>
  )
}

/* --- Moments -------------------------------------------------------------------------------------------------- */

function PairPanel({ state }: { state: "searching" | "found" | "connected" }) {
  const words = {
    searching: { head: "Looking for your Ondo", body: "Keep your phone near the machine and switch it on." },
    found: { head: "Ondo · Kitchen", body: "Found nearby. Connect to brew from your phone." },
    connected: { head: "Connected", body: "Ondo · Kitchen is ready. Its ring lights while it works." },
  }[state]
  return (
    <div className={f.plateWrap} style={{ width: 340 }}>
      <div className={`${s.root} ${f.pair}`} style={PAPER}>
        <div className={f.pairArt}>
          <Machine state={state} size={240} />
        </div>
        <div className={f.pairWords}>
          <h2 className={s.head}>{words.head}</h2>
          <p className={s.body}>{words.body}</p>
        </div>
        <div className={f.pairFoot}>{state === "found" ? <Pill>Connect</Pill> : state === "connected" ? <Pill>Choose today’s coffee</Pill> : <span className={s.lead}>Searching</span>}</div>
      </div>
      <Spec>
        <span className="bd-spec-title">{state[0].toUpperCase() + state.slice(1)}</span>
        <span>{state === "searching" ? "the machine in screen: not found yet" : state === "found" ? "printed solid: it's there" : "the ring cut wide: lit"}</span>
      </Spec>
    </div>
  )
}

/** The motif at a small size, its screen with the printed part clipped from the bottom */
function MiniPrint({ kind, size, progress, ink }: { kind: MotifKind; size: number; progress: number; ink: string }) {
  return (
    <span style={{ position: "relative", width: size, height: size, display: "inline-block", color: ink, flex: "none" }}>
      <Motif kind={kind} size={size} look="screen" pitch={size < 40 ? 2.4 : 4} dot={size < 40 ? 0.5 : 0.7} style={{ position: "absolute", inset: 0 }} />
      <span style={{ position: "absolute", inset: 0, clipPath: `inset(${(1 - progress) * 100}% 0 0 0)` }}>
        <Motif kind={kind} size={size} />
      </span>
    </span>
  )
}

function LiveActivity() {
  const brew = useBrew("brewing", { still: true })
  const m = MODES.hambela
  return (
    <div className={f.lock}>
      <div className={f.island}>
        <Motif kind={m.motif} size={22} style={{ color: "#ffffff" }} />
        <span className={f.islandTime}>{brew.timeLeft}</span>
      </div>
      <p className={f.lockDate}>Wednesday 16 December</p>
      <p className={f.lockTime}>9:41</p>
      <div className={`${s.root} ${f.activity}`} style={sideVars("hambela")}>
        <MiniPrint kind={m.motif} size={104} progress={brew.progress} ink="var(--ink)" />
        <div className={f.activityWords}>
          <span className={s.small}>Ondo · Kitchen</span>
          <span className={f.activityName}>{H.name}</span>
          <span className={f.activityRow}>
            <span className={s.figure} style={{ fontSize: 44 }}>
              {brew.timeLeft}
            </span>
            <span className={s.body}>{brew.stageDetail}</span>
          </span>
        </div>
      </div>
      <div className={f.lockSpec}>
        <Spec>
          <span className="bd-spec-title">Lock screen · Dynamic Island compact</span>
          <span>the motif prints with the brew, as on Home</span>
          <span className="bd-spec-figma">mode hambela · radius 24</span>
        </Spec>
      </div>
    </div>
  )
}

function TasteCheck() {
  return (
    <div className={f.row}>
      <Plate bag="pink" w={402} h={300} spec={<><span className="bd-spec-title">Asking</span><span>after the cup, optional · chips are outline 48</span></>}>
        <div className={f.check}>
          <MiniPrint kind="hibiscus" size={84} progress={1} ink="var(--ink)" />
          <h2 className={s.head}>How was it?</h2>
          <p className={s.body}>Your answer tunes the next cup of this bag.</p>
          <div className={f.chips}>
            <OutlinePill small grow>Brighter</OutlinePill>
            <OutlinePill small grow>Just right</OutlinePill>
            <OutlinePill small grow>Richer</OutlinePill>
          </div>
        </div>
      </Plate>
      <Plate bag="pink" w={402} h={300} spec={<><span className="bd-spec-title">Answered</span><span>the chosen chip prints solid · one line says what changes</span></>}>
        <div className={f.check}>
          <MiniPrint kind="hibiscus" size={84} progress={1} ink="var(--ink)" />
          <h2 className={s.head}>Richer next time</h2>
          <p className={s.body}>The next cup grinds a touch finer and pours a little slower.</p>
          <div className={f.chips}>
            <OutlinePill small grow>Brighter</OutlinePill>
            <OutlinePill small grow>Just right</OutlinePill>
            <span className={f.chipOn}>
              <Grain />
              <span style={{ position: "relative" }}>Richer</span>
            </span>
          </div>
        </div>
      </Plate>
    </div>
  )
}

function AppIcons() {
  return (
    <div className={f.row} style={{ gap: 24 }}>
      <div className={f.plateWrap} style={{ width: 180 }}>
        <div className={f.icon} style={{ background: NEUTRAL.ink, color: NEUTRAL.paper }}>
          <svg width="180" height="180" viewBox="0 0 180 180" aria-hidden>
            <circle cx="90" cy="90" r="34" fill="currentColor" />
            <circle cx="90" cy="90" r="45" fill="none" stroke="currentColor" strokeWidth="5" />
          </svg>
        </div>
        <Spec>
          <span className="bd-spec-title">Ondo</span>
          <span>the round control and its ring</span>
        </Spec>
      </div>
      {BAG_ORDER.map((id) => (
        <div key={id} className={f.plateWrap} style={{ width: 180 }}>
          <div className={f.icon} style={{ background: MODES[id].field, color: MODES[id].ink }}>
            <Motif kind={MODES[id].motif} size={150} style={{ position: "absolute", left: 15, top: 15 }} />
          </div>
          <Spec>
            <span className="bd-spec-title">Alternate · {id}</span>
            <span>follows the bag in use</span>
          </Spec>
        </div>
      ))}
    </div>
  )
}

/* --- Foundations ---------------------------------------------------------------------------------------------- */

function TypeFrame() {
  const styles: { name: string; spec: string; el: ReactNode }[] = [
    { name: "poster/figure", spec: "Archivo 800 · wdth 62 · 56 / 0.9 · tnum", el: <span className={s.figure}>2:48</span> },
    { name: "poster/head", spec: "Archivo 800 · wdth 62 · 40 / 0.95", el: <span className={s.head}>A touch brighter</span> },
    { name: "poster/button", spec: "Archivo 700 · wdth 88 · 19 / 24", el: <span className={s.pillLabel}>Brew 2 cups</span> },
    { name: "poster/mark", spec: "Archivo 800 · wdth 100 · 18 / 22", el: <span className={s.mark}>Ondo</span> },
    { name: "text/lead", spec: "Instrument Sans 500 · 17 / 22", el: <span className={s.lead}>Blueberry, Cacao nib, Rose</span> },
    { name: "text/body", spec: "Instrument Sans 400 · 15 / 20", el: <span className={s.body}>Northline Roasters, Ethiopia</span> },
    { name: "text/small", spec: "Instrument Sans 500 · 13 / 16 · +1%", el: <span className={s.small}>Water</span> },
  ]
  return (
    <div className={f.row}>
      <Plate bag="neutral" w={402} h={540} spec={<><span className="bd-spec-title">poster/name</span><span>Archivo 800 · wdth 62 · size per mode 156 / 120 / 112 · line 0.86 · −2% · breaks at words</span></>}>
        <div style={{ marginTop: "auto" }}>
          <Name bag={P} />
        </div>
      </Plate>
      <div className={f.col} style={{ gap: 0, width: 402 }}>
        {styles.map((t) => (
          <div key={t.name} className={f.plateWrap}>
            <div className={`${s.root} ${f.typeRow}`} style={PAPER}>
              {t.el}
            </div>
            <Spec>
              <span className="bd-spec-title">{t.name}</span>
              <span>{t.spec}</span>
            </Spec>
          </div>
        ))}
      </div>
    </div>
  )
}

function ColourFrame() {
  const cols: { id: BagId; name: string; ratio: string; hue: string }[] = [
    { id: "geisha", name: "Geisha", ratio: "12.7 : 1", hue: "50°" },
    { id: "hambela", name: "Hambela", ratio: "7.0 : 1", hue: "245°" },
    { id: "pink", name: "Pink Bourbon", ratio: "5.2 : 1", hue: "335°" },
  ]
  return (
    <div className={f.row}>
      {cols.map((c) => (
        <div key={c.id} className={f.plateWrap} style={{ width: 240 }}>
          <div className={`${s.root} ${f.swatch}`} style={sideVars(c.id)}>
            <MiniPrint kind={MODES[c.id].motif} size={150} progress={0.5} ink="var(--ink)" />
            <span className={f.swatchAa}>Aa</span>
            <span className={f.swatchRows}>
              <span className={s.small}>field {MODES[c.id].field}</span>
              <span className={s.small}>ink {MODES[c.id].ink}</span>
            </span>
          </div>
          <div className={`${s.root} ${f.swatchReverse} ${white(sideVars(c.id, "reverse")) ? f.onWhite : ""}`} style={sideVars(c.id, "reverse")}>
            <span className={s.small}>Reverse: the sheet</span>
          </div>
          <Spec>
            <span className="bd-spec-title">Coffee / {c.name}</span>
            <span>{c.ratio} · hue {c.hue}</span>
          </Spec>
        </div>
      ))}
      <div className={f.plateWrap} style={{ width: 240 }}>
        <div className={`${s.root} ${f.swatch}`} style={PAPER}>
          <Machine state="found" size={150} />
          <span className={f.swatchAa}>Aa</span>
          <span className={f.swatchRows}>
            <span className={s.small}>paper {NEUTRAL.paper}</span>
            <span className={s.small}>ink {NEUTRAL.ink}</span>
          </span>
        </div>
        <div className={`${s.root} ${f.swatchReverse}`} style={{ "--ground": NEUTRAL.ink, "--ink": NEUTRAL.paper } as CSSProperties}>
          <span className={s.small}>Reverse: lock screen, island</span>
        </div>
        <Spec>
          <span className="bd-spec-title">Neutral</span>
          <span>pairing and anything without a coffee</span>
        </Spec>
      </div>
    </div>
  )
}

function Materials() {
  const tiles: { name: string; figma: string; el: ReactNode }[] = [
    { name: "Screen 14%", figma: "Halftone shader · dot 1.8 · 45°", el: <Motif kind="hibiscus" size={150} look="screen" style={{ color: "var(--ink)" }} /> },
    { name: "Solid ink, Riso grain", figma: "Noise duo · side/ground 30%", el: <span className={f.solid}><Grain /></span> },
    { name: "Knockout", figma: "mask: motif × rising rect", el: null },
    { name: "Hatch (disabled)", figma: "pattern fill 1.25 / 7 · 135°", el: <span className={f.hatchTile}><span className={s.hatch} /></span> },
    { name: "Line 1.5", figma: "stroke inside · side/ink", el: <Motif kind="hibiscus" size={150} look="line" style={{ color: "var(--ink)" }} /> },
    { name: "Lift (the sheet only)", figma: "drop 0 −1 0 8% + 0 −6 18 8%", el: <span className={f.liftDemo} /> },
  ]
  return (
    <div className={f.grid3}>
      {tiles.map((t) => (
        <Plate key={t.name} bag="pink" w={210} h={190} pad={0} align="center" spec={<><span className="bd-spec-title">{t.name}</span><span className="bd-spec-figma">{t.figma}</span></>}>
          {t.el ? (
            <div className={f.tileCentre}>{t.el}</div>
          ) : (
            <Art bag={P} progress={0.62} scale={0.4}>
              <span className={s.name} style={{ fontSize: 72 }} data-name>
                Shock
              </span>
            </Art>
          )}
        </Plate>
      ))}
    </div>
  )
}

/* --- Motion specimens ----------------------------------------------------------------------------------------- */

function usePrintLoop(ms = 4200, hold = 900) {
  const reduce = useReducedMotion()
  const [p, setP] = useState(0.6)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = (now - t0) % (ms + hold)
      setP(Math.min(1, t / ms))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ms, hold, reduce])
  return p
}

function PrintSpecimen() {
  const p = usePrintLoop()
  return (
    <div className={`${s.root} ${f.mini}`} style={sideVars("geisha")}>
      <Art bag={G} progress={p} scale={0.62}>
        <Name bag={G} size={96} />
      </Art>
    </div>
  )
}

function StaggerSpecimen() {
  const reduce = useReducedMotion()
  const [i, setI] = useState(2)
  useEffect(() => {
    if (reduce) return
    const t = setInterval(() => setI((n) => (n + 1) % 3), 2200)
    return () => clearInterval(t)
  }, [reduce])
  const bag = BAGS[BAG_ORDER[i]]
  return (
    <div className={`${s.root} ${f.mini}`} style={sideVars(bag.id)}>
      <div className={f.miniWords}>
        <Name bag={bag} size={Math.round(MODES[bag.id].nameSize * 0.62)} />
      </div>
    </div>
  )
}

function PressSpecimen() {
  return (
    <div className={`${s.root} ${f.mini}`} style={{ ...sideVars("hambela"), display: "grid", placeItems: "center", padding: 20, boxSizing: "border-box" }}>
      <div style={{ width: 210, display: "flex" }}>
        <Pill>Brew 2 cups</Pill>
      </div>
    </div>
  )
}

function MotionFrame() {
  return (
    <div className={f.motionRow}>
      <MotionSpec title="Print (brew progress)" timing="tied to progress, 0 → 1" easing="linear: it is data" figma="mask + clip rect top keyframed · Riso grain">
        <PrintSpecimen />
      </MotionSpec>
      <MotionSpec title="Name, on a bag change" timing="320 ms · 45 ms per word" easing="cubic(0.2, 0.8, 0.2, 1) · y 18 → 0" figma="variable mode switch + text stagger by word">
        <StaggerSpecimen />
      </MotionSpec>
      <MotionSpec title="Press (try it)" timing="starts on touch" easing="spring 600 / 40 · scale 0.97" figma="While pressing → Smart animate, spring">
        <PressSpecimen />
      </MotionSpec>
    </div>
  )
}

/* --- The row -------------------------------------------------------------------------------------------------- */

const phone = (id: string, name: string, render: () => ReactNode): FrameSpec => ({ id, name, group: "Screens", w: 402, h: 874, render })
const padded = (el: ReactNode) => <div className={f.pad}>{el}</div>

const frames: FrameSpec[] = [
  phone("home-ready", "Home · Ready", () => <PhoneShot Phone={Phone} state="ready" bag={G} />),
  phone("home-brewing", "Home · Brewing", () => <PhoneShot Phone={Phone} state="brewing" bag={H} />),
  phone("brew-sheet", "Brew sheet", () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={P} />),
  phone("home-water", "Home · Needs water", () => <PhoneShot Phone={Phone} state="water" bag={G} />),
  phone("home-ready-pink", "Home · Ready · Pink Bourbon", () => <PhoneShot Phone={Phone} state="ready" bag={P} />),
  phone("home-ready-hambela", "Home · Ready · Hambela", () => <PhoneShot Phone={Phone} state="ready" bag={H} />),
  phone("home-scheduled", "Home · Scheduled", () => <PhoneShot Phone={Phone} state="scheduled" bag={P} />),
  phone("home-done", "Home · Ready to pour", () => <ForcedShot bag={G} state="brewing" force={{ phase: "done", progress: 1 }} />),

  { id: "brew-control", name: "Brew control", group: "Controls", w: 852, h: 336, fill: "#ffffff", render: () => padded(<BrewControl />) },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 442, h: 690, fill: "#ffffff", render: () => padded(<TasteControl />) },
  { id: "cups-control", name: "Cups", group: "Controls", w: 442, h: 768, fill: "#ffffff", render: () => padded(<CupsControl />) },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 800, h: 300, fill: "#ffffff", render: () => padded(<ButtonsNav />) },

  { id: "levels", name: "Levels", group: "Status", w: 442, h: 330, fill: "#ffffff", render: () => padded(<LevelsFrame />) },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 740, h: 440, fill: "#ffffff", render: () => padded(<BagCards />) },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1100, h: 700, fill: "#ffffff", render: () => padded(<div className={f.row}><PairPanel state="searching" /><PairPanel state="found" /><PairPanel state="connected" /></div>) },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 560, fill: NEUTRAL.ink, render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 852, h: 380, fill: "#ffffff", render: () => padded(<TasteCheck />) },
  { id: "app-icon", name: "App icon", group: "Moments", w: 832, h: 270, fill: "#ffffff", render: () => padded(<AppIcons />) },

  { id: "type", name: "Type", group: "Foundations", w: 852, h: 790, fill: "#ffffff", render: () => padded(<TypeFrame />) },
  { id: "colour", name: "Colour", group: "Foundations", w: 1060, h: 470, fill: "#ffffff", render: () => padded(<ColourFrame />) },
  { id: "materials", name: "Materials", group: "Foundations", w: 710, h: 560, fill: "#ffffff", render: () => padded(<Materials />) },
  { id: "motion", name: "Motion", group: "Foundations", w: 960, h: 440, fill: "#ffffff", render: () => <MotionFrame /> },
]

export const direction: Direction = { id: "poster", name: "Poster fields", idea: "Every bag has a voice", Phone, frames }
