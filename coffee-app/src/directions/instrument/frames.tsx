import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { MotionSpec, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE } from "../../brew/data"
import type { Bag } from "../../brew/types"
import { BagArt, BrewKey, CupKeys, Face, Fig, Lamp, Level, Machine, SlideSwitch, SoftKey, StageRuler, TasteArc, TasteCheck, cx, shortName, waterFor, recipeFor, type KeyMode, type LampState } from "./parts"
import s from "./instrument.module.css"

/** A specimen on the face: the thing at 1×, its caption (Figma's inspector line) under it */
function Specimen({ children, spec, pad = 24, style, top }: { children: ReactNode; spec: ReactNode; pad?: number; style?: CSSProperties; top?: boolean }) {
  return (
    <div className={s.specimen} style={style}>
      <div className={s.specimenStage} style={{ padding: pad, ...(top ? { placeItems: "start center" } : {}) }}>{children}</div>
      <Spec>{spec}</Spec>
    </div>
  )
}
const T = ({ children }: { children: ReactNode }) => <span className="bd-spec-title">{children}</span>
const F = ({ children }: { children: ReactNode }) => <span className="bd-spec-figma">{children}</span>

/* ---------------- Controls ---------------- */

/** The home panel as it is on the phone: lamp and words on the left edge, the key at the right */
function Panel({ lamp, word, mode, label, children }: { lamp: LampState; word: string; mode: KeyMode; label: string; children?: ReactNode }) {
  return (
    <div style={{ position: "relative", width: 354, height: 160 }}>
      <div className={s.panelText}>
        <span className={s.panelState}>
          <Lamp state={lamp} still />
          <span className={s.label}>{word}</span>
        </span>
        {children}
      </div>
      <span className={s.panelKey}>
        <BrewKey mode={mode} label={label} still />
      </span>
    </div>
  )
}

export function BrewControlFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens} style={{ flexWrap: "wrap" }}>
        <Specimen style={{ flex: "0 0 50%", height: "50%" }} spec={<><T>Rest</T><span>cap standing, anod/raised</span><F>3D z 0</F></>}>
          <Panel lamp="on" word="ready" mode="rest" label="brew">
            <SoftKey style={{ alignSelf: "flex-start" }}>
              <Fig className={s.label}>2 cups</Fig>
              <span className={s.label} style={{ color: "var(--ink-3)" }}>·</span>
              <span className={s.label} style={{ color: "var(--ink-2)" }}>balanced</span>
            </SoftKey>
          </Panel>
        </Specimen>
        <Specimen style={{ flex: "0 0 50%", height: "50%" }} spec={<><T>Pressed</T><span>travels in 70 ms, drop shadow off</span><F>z −10 · spring 900/40</F></>}>
          <Panel lamp="on" word="ready" mode="pressed" label="brew">
            <SoftKey style={{ alignSelf: "flex-start" }}>
              <Fig className={s.label}>2 cups</Fig>
              <span className={s.label} style={{ color: "var(--ink-3)" }}>·</span>
              <span className={s.label} style={{ color: "var(--ink-2)" }}>balanced</span>
            </SoftKey>
          </Panel>
        </Specimen>
        <Specimen style={{ flex: "0 0 50%", height: "50%" }} spec={<><T>Disabled, with its reason</T><span>cap turns bare metal, flush; lamp red</span><F>alu/well only</F></>}>
          <Panel lamp="alert" word="needs water" mode="disabled" label="brew">
            <span className={cx(s.body, s.reason)}>Add water to brew 2 cups.</span>
            <span className={cx(s.print, s.dim3)}>Tap water once the tank is back.</span>
          </Panel>
        </Specimen>
        <Specimen style={{ flex: "0 0 50%", height: "50%" }} spec={<><T>Brewing</T><span>latched down; press again to stop; the lamp breathes</span><F>z −8 · lamp 2.4 s loop</F></>}>
          <Panel lamp="breathe" word="brewing" mode="latched" label="stop">
            <Fig className={s.body}>2 cups · a touch brighter</Fig>
            <span className={cx(s.print, s.dim3)}>Press the key again to stop.</span>
          </Panel>
        </Specimen>
      </div>
    </Face>
  )
}

export function TasteFrame() {
  const [v, setV] = useState(0.3)
  return (
    <Face className={s.frame}>
      <div className={s.stack} style={{ flex: 1 }}>
        <Specimen pad={0} spec={<><T>At rest · drag it</T><span>41 ticks, 11 detents, Gaussian σ .07</span><F>text on path · detent spring 700/26</F></>}>
          <div style={{ paddingTop: 16 }}>
            <TasteArc value={v} onChange={setV} />
            <Fig className={cx(s.print, s.dim3)} style={{ display: "block", textAlign: "center" }}>{(() => { const r = recipeFor(BAGS.geisha, v); return `${r.temp} · ${r.ratio} · ${r.grind}` })()}</Fig>
          </div>
        </Specimen>
        <Specimen pad={0} spec={<><T>Engaged</T><span>under the finger the ruler zooms: σ .1, ticks to 38</span></>}>
          <div style={{ paddingTop: 16 }}>
            <TasteArc value={0.7} engaged still />
            <Fig className={cx(s.print, s.dim3)} style={{ display: "block", textAlign: "center" }}>{(() => { const r = recipeFor(BAGS.geisha, 0.7); return `${r.temp} · ${r.ratio} · ${r.grind}` })()}</Fig>
          </div>
        </Specimen>
      </div>
    </Face>
  )
}

export function CupsFrame() {
  const [n, setN] = useState(2)
  const Row = ({ v, on }: { v: number; on?: (x: number) => void }) => (
    <div style={{ width: 354 }}>
      <div className={s.blockHead}>
        <span className={s.print}>cups</span>
        <Fig className={cx(s.print, s.dim3)}>{`${waterFor(v)} water · ${v * 15} g beans`}</Fig>
      </div>
      <CupKeys value={v} onChange={on} />
    </div>
  )
  return (
    <Face className={s.frame}>
      <div className={s.stack} style={{ flex: 1 }}>
        <Specimen spec={<><T>Two cups · press one</T><span>the chosen key latches down</span><F>z −3 · spring 600/30</F></>}>
          <Row v={n} on={setN} />
        </Specimen>
        <Specimen spec={<><T>The full carafe</T><span>8 cups, 2 L of water, 120 g of beans</span></>}>
          <Row v={8} />
        </Specimen>
      </div>
    </Face>
  )
}

export function ButtonsFrame() {
  const [later, setLater] = useState(false)
  return (
    <Face className={s.frame}>
      <div className={s.specimens} style={{ flexWrap: "wrap" }}>
        <Specimen style={{ flex: "0 0 33.33%" }} spec={<><T>Soft key</T><span>raised, then pressed</span><F>key/raised → key/pressed</F></>}>
          <div style={{ display: "flex", gap: 12 }}>
            <SoftKey>
              <span className={s.label}>scan a bag</span>
            </SoftKey>
            <SoftKey pressed>
              <span className={s.label}>scan a bag</span>
            </SoftKey>
          </div>
        </Specimen>
        <Specimen style={{ flex: "0 0 33.33%" }} spec={<><T>Slide switch · try it</T><span>now or the schedule</span><F>thumb spring 600/30</F></>}>
          <SlideSwitch on={later} onChange={setLater} left="now" right="tomorrow 7:00" />
        </Specimen>
        <Specimen style={{ flex: "0 0 33.33%" }} spec={<><T>Close and the sheet's grip</T><span>a round soft key; a milled slot</span></>}>
          <div style={{ display: "flex", gap: 28, alignItems: "center" }}>
            <SoftKey className={s.softRound} label="close">
              <svg width="12" height="12" viewBox="0 0 12 12" stroke="var(--ink-1)" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
                <path d="M1.5 1.5 10.5 10.5M10.5 1.5 1.5 10.5" />
              </svg>
            </SoftKey>
            <span style={{ position: "relative", width: 40, height: 5 }}>
              <span className={s.grabber} style={{ top: 0 }} />
            </span>
          </div>
        </Specimen>
      </div>
    </Face>
  )
}

/* ---------------- Status ---------------- */

export function LevelsFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.stack} style={{ flex: 1 }}>
        <Specimen spec={<><T>Normal</T><span>a tick per cup: water 6, beans 20</span><F>slot alu/well · fill ink/1</F></>}>
          <div style={{ width: 354 }}>
            <Level name="water" level={MACHINE.ready.water} />
            <Level name="beans" level={MACHINE.ready.beans} />
          </div>
        </Specimen>
        <Specimen spec={<><T>Low · tap to refill</T><span>the word "low", and the lamp turns red</span></>}>
          <div style={{ width: 354 }}>
            <Level name="water" level={MACHINE.water.water} onPress={() => {}} />
            <Level name="beans" level={{ ...MACHINE.ready.beans, now: 24, cups: 1, low: true }} />
          </div>
        </Specimen>
      </div>
    </Face>
  )
}

function BagCard({ bag }: { bag: Bag }) {
  const r = bag.recipe
  return (
    <div className={s.bagCard}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <span className={s.print} style={{ color: "var(--ink-1)", fontWeight: 600, fontSize: 15 }}>{bag.dialIn.word.toLowerCase()}</span>
        <BagArt bag={bag} w={88} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: "auto" }}>
        <h3 className={s.heading} style={{ textWrap: "balance" }}>{bag.name}</h3>
        <span className={s.body} style={{ color: "var(--ink-1)" }}>{bag.roaster}</span>
        <span className={s.body}>{bag.notes.join(", ").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</span>
        <Fig className={cx(s.print, s.dim3)}>{`${bag.country} · ${bag.process.toLowerCase()} · ${bag.altitude}`}</Fig>
      </div>
      <div className={s.cells} style={{ marginTop: 8, gap: 20, marginBottom: 0, justifyContent: "flex-start" }}>
        <span className={s.cell}><Fig className={s.cellValue} style={{ fontSize: 18 }}>{`${r.tempC} °C`}</Fig><span className={cx(s.print, s.dim3)}>temperature</span></span>
        <span className={s.cell}><Fig className={s.cellValue} style={{ fontSize: 18 }}>{r.ratio}</Fig><span className={cx(s.print, s.dim3)}>ratio</span></span>
        <span className={s.cell}><Fig className={s.cellValue} style={{ fontSize: 18 }}>{`${bag.leftG} g`}</Fig><span className={cx(s.print, s.dim3)}>left</span></span>
      </div>
    </div>
  )
}

export function BagCardsFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        {BAG_ORDER.map((id) => (
          <Specimen key={id} pad={20} spec={<><T>{shortName(BAGS[id])}</T><span>{BAGS[id].dialIn.word}</span><F>{`label ${BAGS[id].label.colour}`}</F></>}>
            <BagCard bag={BAGS[id]} />
          </Specimen>
        ))}
      </div>
    </Face>
  )
}

/* ---------------- Moments ---------------- */

function PairStep({ ring, children, ringOpacity }: { ring: "off" | "on"; ringOpacity?: number; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 24, width: 264 }}>
      <div style={{ alignSelf: "center" }}>
        <Machine w={132} ring={ring} ringOpacity={ringOpacity} />
      </div>
      {children}
    </div>
  )
}

export function PairingFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        <Specimen top pad={32} spec={<><T>Searching</T><span>its ring blinks while it listens</span></>}>
          <PairStep ring="on" ringOpacity={0.4}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span className={s.panelState}>
                <Lamp state="off" still />
                <span className={s.label}>looking for your Ondo</span>
              </span>
              <span className={s.body}>Hold the key on its front until the ring blinks.</span>
            </div>
            <div style={{ height: 112 }} />
          </PairStep>
        </Specimen>
        <Specimen top pad={32} spec={<><T>Found</T><span>one press pairs it; the primary key, once</span></>}>
          <PairStep ring="on" ringOpacity={0.4}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span className={s.heading}>Ondo · Kitchen</span>
              <span className={s.body}>Found nearby, on the kitchen counter.</span>
            </div>
            <div style={{ alignSelf: "flex-end" }}>
              <BrewKey mode="rest" label="pair" size={112} still />
            </div>
          </PairStep>
        </Specimen>
        <Specimen top pad={32} spec={<><T>Connected</T><span>the ring stays lit; the lamp says so here</span></>}>
          <PairStep ring="on">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span className={s.panelState}>
                <Lamp state="on" still />
                <span className={s.label}>connected</span>
              </span>
              <span className={s.body}>In the Kitchen, with 4 cups of water and 6 of beans in it.</span>
            </div>
            <div style={{ height: 112, display: "flex", alignItems: "flex-end" }}>
              <SoftKey>
                <span className={s.label}>add your first bag</span>
              </SoftKey>
            </div>
          </PairStep>
        </Specimen>
      </div>
    </Face>
  )
}

export function LiveActivityFrame() {
  const bag = BAGS.hambela
  return (
    <div className={cx(s.tokens, s.lock)}>
      <div className={s.island} style={{ top: 11, left: 201 - 63, width: 126, height: 37, padding: "0 14px", justifyContent: "space-between" }}>
        <Lamp state="on" still />
        <Fig className={s.label} style={{ color: "#f2f3f5", fontWeight: 500 }}>2:48</Fig>
      </div>
      <div className={s.lockDate} style={{ top: 66 }}>Wednesday, December 16</div>
      <div className={s.lockClock} style={{ top: 92 }}>9:41</div>
      <div className={cx(s.face, s.activity)} style={{ top: 222, color: "var(--ink-1)", boxShadow: "inset 0 1px 0 rgb(255 255 255 / 80%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className={s.panelState}>
            <Lamp state="breathe" still />
            <span className={s.label}>brewing</span>
          </span>
          <span className={cx(s.print, s.dim3)}>Ondo · Kitchen</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 10 }}>
          <span className={s.display} style={{ fontSize: 56, lineHeight: "56px", marginLeft: -3 }}>2:48</span>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, paddingBottom: 4 }}>
            <Fig className={s.label}>pour 2 of 4</Fig>
            <Fig className={cx(s.print, s.dim3)}>{`${bag.name}, 2 cups`}</Fig>
          </span>
        </div>
        <div style={{ marginTop: 14 }}>
          <StageRuler progress={0.42} width={342} current="pour" />
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <Spec>
          <T>Lock screen and the Island</T>
          <span>aluminium plate · Island: lamp and time</span>
        </Spec>
      </div>
    </div>
  )
}

export function TasteCheckFrame() {
  const [a, setA] = useState<number | null>(null)
  return (
    <Face className={s.frame}>
      <div className={s.stack} style={{ flex: 1 }}>
        <Specimen spec={<><T>Asked once the cup is ready · answer it</T><span>optional; nothing waits on it</span></>}>
          <div style={{ width: 354 }}>
            <TasteCheck bag={BAGS.hambela} answer={a} onAnswer={setA} />
          </div>
        </Specimen>
        <Specimen spec={<><T>Answered</T><span>the next cup moves a detent along the arc</span></>}>
          <div style={{ width: 354 }}>
            <TasteCheck bag={BAGS.pink} answer={0} />
          </div>
        </Specimen>
      </div>
    </Face>
  )
}

function Icon({ size }: { size: number }) {
  const k = size / 180
  return (
    <div className={cx(s.tokens, s.face, s.icon)} style={{ width: size, height: size, borderRadius: size * 0.2237 }}>
      <div style={{ position: "absolute", left: "50%", top: "50%", width: 180, height: 180, marginLeft: -90, marginTop: -90, transform: `scale(${k})`, display: "grid", placeItems: "center" }}>
        <BrewKey mode="rest" label="" size={96} still />
        <span style={{ position: "absolute", left: 132, top: 30 }}>
          <Lamp state="on" still />
        </span>
      </div>
    </div>
  )
}

export function AppIconFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        <Specimen spec={<><T>180</T><span>the one key and its lamp</span></>}>
          <Icon size={180} />
        </Specimen>
        <Specimen spec={<><T>60</T><span>on the home screen</span></>}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <Icon size={60} />
            <span style={{ font: "500 12px/14px -apple-system, system-ui", color: "var(--ink-1)" }}>Ondo</span>
          </div>
        </Specimen>
      </div>
    </Face>
  )
}

/* ---------------- Foundations ---------------- */

export function TypeFrame() {
  const rows: [ReactNode, ReactNode][] = [
    [<h3 className={s.title} style={{ maxWidth: 300 }}>Pink Bourbon Thermal Shock</h3>, <><T>word/title</T><span>Instrument Sans 600 · wdth 80 · 40/40 · −1.5%</span></>],
    [<span className={s.heading}>ready to pour</span>, <><T>word/heading</T><span>Instrument Sans 600 · wdth 80 · 28/32</span></>],
    [<span className={s.label}>needs water</span>, <><T>word/label</T><span>Instrument Sans 600 · wdth 85 · 17/22</span></>],
    [<span className={s.body}>Add water to brew 2 cups.</span>, <><T>word/body</T><span>Instrument Sans 500 · wdth 88 · 15/20 · ink/2</span></>],
    [<span className={s.print}>water · beans · brighter · richer</span>, <><T>word/print</T><span>13/16 · lowercase, as printed on the face</span></>],
  ]
  const figs: [ReactNode, ReactNode][] = [
    [<span className={s.display}>2:48</span>, <><T>fig/display</T><span>IBM Plex Mono 300 · 92/92 · −6%</span></>],
    [<span style={{ display: "flex", gap: 28 }}><Fig className={s.cellValue}>93 °C</Fig><Fig className={s.cellValue}>1:16.5</Fig><Fig className={s.cellValue}>45 s</Fig></span>, <><T>fig/cell</T><span>Plex Mono 400 · 22/26, the unit in the grotesk</span></>],
    [<Fig className={s.label}>500 ml water · 30 g beans</Fig>, <><T>fig/inline</T><span>figures in the mono at .93 em, words in the grotesk</span></>],
    [<span style={{ display: "flex", gap: 6 }}>{[1, 2, 3, 4].map((n) => <SoftKey key={n} className={s.cupKey} pressed={n === 2} style={{ width: 38 }}>{n}</SoftKey>)}</span>, <><T>fig/key</T><span>Plex Mono 500 · 16 · tabular</span></>],
  ]
  const col = (list: [ReactNode, ReactNode][]) => (
    <div className={s.stack} style={{ flex: 1 }}>
      {list.map(([a, b], i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ padding: "20px 24px 14px" }}>{a}</div>
          <Spec>{b}</Spec>
        </div>
      ))}
    </div>
  )
  return (
    <Face className={s.frame}>
      <div style={{ display: "flex", flex: 1 }}>
        {col(rows)}
        <div style={{ width: 1, background: "rgb(0 0 0 / 6%)" }} />
        {col(figs)}
      </div>
    </Face>
  )
}

export function ColourFrame() {
  const metals: [string, string, string][] = [
    ["alu/face", "#DEDFE1", "linear-gradient(135deg, var(--alu-face-light), var(--alu-face) 45%, var(--alu-face-dark))"],
    ["alu/sheet", "#E7E8EA", "var(--alu-sheet)"],
    ["alu/cap", "#EDEEF0", "var(--alu-cap)"],
    ["alu/well", "#CDCED1", "var(--alu-well)"],
    ["anod/black", "#18191B", "linear-gradient(180deg, #2c2d30, var(--anod-black))"],
  ]
  const inks: [string, string][] = [
    ["ink/1", "#131416"],
    ["ink/2", "#45474B"],
    ["ink/3", "#75787D"],
    ["ink/4", "#A4A7AB"],
  ]
  const lamps: [LampState, string, string][] = [
    ["on", "lamp/on", "#1FCB64"],
    ["alert", "lamp/alert", "#E3263A"],
    ["off", "lamp/off", "#B8BABD"],
  ]
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        {metals.map(([n, h, bg]) => (
          <Specimen key={n} pad={20} spec={<><T>{n}</T><span>{h}</span></>}>
            <div className={s.grain} style={{ position: "relative", width: 104, height: 104, borderRadius: 14, background: bg, boxShadow: n === "alu/well" ? "var(--well)" : n === "anod/black" ? "var(--anod-raised)" : "var(--raised)" }} />
          </Specimen>
        ))}
      </div>
      <div className={s.specimens} style={{ boxShadow: "0 -1px 0 rgb(0 0 0 / 6%)" }}>
        {inks.map(([n, h]) => (
          <Specimen key={n} pad={20} spec={<><T>{n}</T><span>{h}</span></>}>
            <span className={s.title} style={{ color: h }}>Aa 12</span>
          </Specimen>
        ))}
        {lamps.map(([st, n, h]) => (
          <Specimen key={n} pad={20} spec={<><T>{n}</T><span>{h}</span></>}>
            <span style={{ transform: "scale(3)", display: "inline-flex" }}>
              <Lamp state={st} still />
            </span>
          </Specimen>
        ))}
      </div>
    </Face>
  )
}

export function MaterialsFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        <Specimen spec={<><T>Bead-blasted face</T><F>linear 135° + Noise mono 0.6 · 9% soft light</F></>}>
          <div className={s.face} style={{ width: 150, height: 150, borderRadius: 18, overflow: "hidden", boxShadow: "0 0 0 0.5px rgb(0 0 0 / 10%)" }}>
            <div style={{ position: "absolute", inset: 0, transform: "scale(3)", transformOrigin: "0 0", backgroundImage: "var(--noise)", backgroundSize: "200px", opacity: 0.16, mixBlendMode: "soft-light" }} />
          </div>
        </Specimen>
        <Specimen spec={<><T>Milled well</T><F>inner 0 1 2 · 22% + inner 0 −1 0 #FFF 70%</F></>}>
          <span style={{ display: "block", width: 120, height: 120, borderRadius: "50%", background: "var(--alu-well)", boxShadow: "var(--well)" }} />
        </Specimen>
        <Specimen spec={<><T>Aluminium cap</T><F>drop 0 1 1 · 26% + 0 6 14 · 9% · inner chamfer</F></>}>
          <SoftKey style={{ width: 120, height: 72, justifyContent: "center" }}>
            <span className={s.label}>cap</span>
          </SoftKey>
        </Specimen>
        <Specimen spec={<><T>Black anodised key</T><F>dished face · drop 0 1 1 · 40% + 0 8 18 · 16% · Noise</F></>}>
          <BrewKey mode="rest" label="brew" size={104} still />
        </Specimen>
        <Specimen spec={<><T>Lamp lens, ×4</T><F>inner 0 −1 1 · 30% · 3 px specular · no glow</F></>}>
          <span style={{ transform: "scale(4)", display: "inline-flex" }}>
            <Lamp state="on" still />
          </span>
        </Specimen>
      </div>
    </Face>
  )
}

function LoopKey() {
  const reduce = useReducedMotion()
  const [down, setDown] = useState(false)
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setDown((d) => !d), 900)
    return () => clearInterval(id)
  }, [reduce])
  return <BrewKey mode={down ? "pressed" : "rest"} label="brew" size={104} />
}

function LoopDetent() {
  const reduce = useReducedMotion()
  const seq = [0.5, 0.6, 0.7, 0.6, 0.5, 0.4, 0.3, 0.4]
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduce) return
    const id = setInterval(() => setI((x) => (x + 1) % seq.length), 650)
    return () => clearInterval(id)
  }, [reduce, seq.length])
  return <TasteArc value={seq[i]} width={340} />
}

export function MotionFrame() {
  return (
    <Face className={s.frame}>
      <div className={s.specimens}>
        <div className={s.specimen}>
          <MotionSpec title="Key travel" timing="≈70 ms down, 70 ms up" easing="spring 900 / 40, mass 1" figma="3D translateZ 0 → −10 · perspective 600">
            <LoopKey />
          </MotionSpec>
        </div>
        <div className={s.specimen} style={{ flex: 1.4 }}>
          <MotionSpec title="Detent" timing="one stop per 0.1" easing="spring 700 / 26 (one small overshoot)" figma="pin rotation + tick heights, keyframed">
            <LoopDetent />
          </MotionSpec>
        </div>
        <div className={s.specimen}>
          <MotionSpec title="Lamp, brewing" timing="2.4 s loop" easing="ease-in-out" figma="opacity 1 → .55 → 1 · the only loop">
            <motion.span style={{ transform: "scale(3)", display: "inline-flex" }}>
              <Lamp state="breathe" />
            </motion.span>
          </MotionSpec>
        </div>
      </div>
    </Face>
  )
}

