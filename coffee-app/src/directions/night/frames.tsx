import { useEffect, useState, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Check, Clock, Droplet, SlidersHorizontal, X } from "lucide-react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE } from "../../brew/data"
import type { Bag, Level } from "../../brew/types"
import type { FrameSpec } from "../types"
import { DonePhone, Phone } from "./Phone"
import { ControlMark, CupsRing, DarkPill, Edge, INK, Pill, PlanView, Round, Segmented, StageBar, TasteEnds, TasteRuler } from "./parts"
import s from "./night.module.css"

/** Night console's board: each element as the thing itself, at 1×, its states side by side */

const F = ({ children }: { children: ReactNode }) => <div className={s.frame}>{children}</div>
const St = ({ spec, children, w }: { spec: ReactNode; children: ReactNode; w?: number }) => (
  <div className={s.state} style={{ width: w }}>
    <div className={s.stateBody}>{children}</div>
    <Spec>{spec}</Spec>
  </div>
)
const water = (now: number): Level => ({ now, capacity: 1.5, unit: "L", cups: Math.floor(now / 0.25), low: now < 0.5 })
const beans = (now: number): Level => ({ now, capacity: 300, unit: "g", cups: Math.floor(now / 15), low: now < 30 })
const M = MACHINE.ready

/* ---------------------------------------------------------------- controls */

function Bar({ children }: { children: ReactNode }) {
  return <div className={s.bar}>{children}</div>
}
const Sides = ({ children }: { children: ReactNode }) => (
  <Bar>
    <Round label="Schedule"><Clock size={22} strokeWidth={1.75} /></Round>
    {children}
    <Round label="Cups and taste"><SlidersHorizontal size={22} strokeWidth={1.75} /></Round>
  </Bar>
)

function BrewControl() {
  const cell = (spec: ReactNode, body: ReactNode) => (
    <St spec={spec} w={362}>
      <div className={s.barDemo} style={{ minHeight: 100, justifyContent: "flex-end" }}>{body}</div>
    </St>
  )
  return (
    <F>
      <div className={s.grid2}>
        {cell(<><span className="bd-spec-title">Rest</span><span>fill ink/1 · h 60 · r 30</span><span>Geist 600 17</span></>, <Sides><Pill>Brew 2 cups</Pill></Sides>)}
        {cell(<><span className="bd-spec-title">Pressed</span><span>scale .97 · fill #D4D4D4</span><span className="bd-spec-figma">spring 700 / 40</span></>, <Sides><Pill pressed>Brew 2 cups</Pill></Sides>)}
        {cell(
          <><span className="bd-spec-title">Disabled, with its reason</span><span>fill surface/3 · label ink/4</span><span>reason ink/1 + water mark</span></>,
          <>
            <p className={s.reason}><Droplet size={16} strokeWidth={2} />Add water to brew 2 cups</p>
            <Sides><Pill disabled>Brew</Pill></Sides>
          </>,
        )}
        {cell(
          <><span className="bd-spec-title">Brewing</span><span>button/dark · Stop</span><span>the time leads above it</span></>,
          <div className={s.barCentre}><DarkPill><span className={s.stopMark} />Stop</DarkPill></div>,
        )}
      </div>
    </F>
  )
}

function TasteBlock({ v, word, note }: { v: number; word: string; note: string }) {
  return (
    <div className={s.taste} style={{ width: 338 }}>
      <div className={s.tasteHead}>
        <p className={s.heading}>{word}</p>
        <p className={s.label}>{note}</p>
      </div>
      <TasteRuler value={v} />
      <TasteEnds />
    </div>
  )
}

/* ---------------------------------------------------------------- status */

function BagCard({ bag }: { bag: Bag }) {
  const t = bag.dialIn.tastings
  return (
    <div className={s.bag}>
      <div className={s.bagTop}>
        <p className={s.heading} style={{ fontSize: 24, lineHeight: "28px", letterSpacing: "-0.025em", fontWeight: 400 }}>{bag.name}</p>
        <span className={s.swatch} style={{ background: bag.label.colour }} aria-label="the roaster's label" />
      </div>
      <p className={s.body}>{bag.roaster}</p>
      <p className={s.body} style={{ color: INK.i3 }}>{bag.notes.join(", ")}</p>
      <p className={s.reading} style={{ marginTop: 10 }}>{bag.process} · {bag.altitude}</p>
      <div className={s.bagFoot}>
        <span className={s.dial}>
          <span className={s.dots}>{[0, 1, 2].map((i) => <i key={i} data-on={i < t || undefined} />)}</span>
          {bag.dialIn.word}
        </span>
        <span className={s.reading}>{bag.leftG} of {bag.weightG} g · {bag.roasted}</span>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- moments */

function Pairing() {
  return (
    <F>
      <div className={s.states} style={{ gap: 32 }}>
        <St spec={<><span className="bd-spec-title">Searching</span><span>outline dashed 3 4 · line/2</span><span>ring: a quarter, turning</span></>}>
          <div className={s.panel}>
            <PlanView water={M.water} beans={M.beans} outline ring={0.25} width={170} still />
            <p className={s.heading} style={{ marginTop: 18 }}>Looking for Ondo</p>
            <p className={s.body}>Plug it in and keep it close.</p>
          </div>
        </St>
        <St spec={<><span className="bd-spec-title">Found</span><span>the one action: Connect</span></>}>
          <div className={s.panel}>
            <PlanView water={M.water} beans={M.beans} width={170} still />
            <p className={s.heading} style={{ marginTop: 18 }}>Ondo · Kitchen</p>
            <p className={s.body}>Found nearby, 2 m away</p>
            <div className={s.panelFoot}><Pill>Connect</Pill></div>
          </div>
        </St>
        <St spec={<><span className="bd-spec-title">Connected</span><span>ring lit full · ink/1</span><span>levels read in</span></>}>
          <div className={s.panel}>
            <PlanView water={M.water} beans={M.beans} ring={1} width={170} still />
            <p className={s.heading} style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 6 }}><Check size={20} strokeWidth={2} />Connected</p>
            <p className={s.body}>4 cups of water, 6 cups of beans</p>
            <div className={s.panelFoot}><DarkPill>Put it in a room</DarkPill></div>
          </div>
        </St>
      </div>
    </F>
  )
}

function LiveActivity() {
  const p = 0.42
  return (
    <F>
      <div className={s.states} style={{ gap: 40, alignItems: "center" }}>
        <St spec={<><span className="bd-spec-title">Lock Screen</span><span>fill #1C1C1C 72% · background blur 30</span></>}>
          <div className={s.lock}>
            <span className={s.lockDate}>Wednesday 17 December</span>
            <span className={s.lockTime}>6:04</span>
            <div className={s.la}>
              <div className={s.laTop}>
                <ControlMark progress={p} />
                <div className={s.laText}>
                  <span className={s.label}>Geisha · Pour 2 of 4</span>
                  <span className={s.laFigure}>2:48</span>
                </div>
                <span className={s.reading} style={{ alignSelf: "flex-end", paddingBottom: 4 }}>2 cups</span>
              </div>
              <StageBar progress={p} />
            </div>
          </div>
        </St>
        <div style={{ display: "flex", flexDirection: "column", gap: 36, alignItems: "center" }}>
          <St spec={<><span className="bd-spec-title">Dynamic Island, compact</span><span>ring = progress</span></>}>
            <div className={s.island} style={{ width: 236 }}>
              <ControlMark progress={p} size={24} />
              <span style={{ width: 120 }} />
              <span className={s.reading} style={{ color: INK.i1, fontSize: 14 }}>2:48</span>
            </div>
          </St>
          <St spec={<><span className="bd-spec-title">Dynamic Island, expanded</span><span>stages: heat · bloom · pour · drawdown</span></>}>
            <div className={s.islandBig}>
              <div className={s.laTop}>
                <ControlMark progress={p} />
                <div className={s.laText}>
                  <span className={s.label}>Pour 2 of 4</span>
                  <span className={s.laFigure}>2:48</span>
                </div>
                <Round label="Stop" size={44}><span className={s.stopMark} /></Round>
              </div>
              <StageBar progress={p} />
            </div>
          </St>
        </div>
      </div>
    </F>
  )
}

function TasteCheck() {
  const block = (picked: number | null, after?: boolean) => (
    <div className={s.check} style={{ width: 362 }}>
      <div>
        <p className={s.heading}>{after ? "Noted" : "How was it?"}</p>
        <p className={s.label} style={{ marginTop: 4 }}>{after ? "The next Hambela Natural pours a touch richer" : "The next Hambela Natural moves the way you say"}</p>
      </div>
      <div className={s.checkRow}>
        {["Brighter", "Just right", "Richer"].map((w, i) => (
          <DarkPill key={w} picked={picked === i} pressed={picked === i && !after}>
            {picked === i && after && <Check size={16} strokeWidth={2} />}
            {w}
          </DarkPill>
        ))}
      </div>
    </div>
  )
  return (
    <F>
      <div className={s.states}>
        <St spec={<><span className="bd-spec-title">Asked</span><span>optional: Home's foot after the cup</span></>}>{block(null)}</St>
        <St spec={<><span className="bd-spec-title">Pressed</span><span>button/dark-pressed</span></>}>{block(2)}</St>
        <St spec={<><span className="bd-spec-title">Answered</span><span>surface/4 · ink/1 · a check</span></>}>{block(2, true)}</St>
      </div>
    </F>
  )
}

function IconArt({ size }: { size: number }) {
  return (
    <div className={s.icon} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden>
        <defs>
          <clipPath id={`ic${size}`}><circle cx="512" cy="420" r="250" /></clipPath>
          <pattern id={`icb${size}`} width="40" height="40" patternUnits="userSpaceOnUse">
            <ellipse cx="11" cy="12" rx="8.5" ry="6.5" fill="#4A4A4A" />
            <ellipse cx="31" cy="32" rx="8.5" ry="6.5" fill="#3E3E3E" />
          </pattern>
        </defs>
        <circle cx="512" cy="420" r="250" fill="#121212" />
        <rect x="262" y="520" width="500" height="160" fill={`url(#icb${size})`} clipPath={`url(#ic${size})`} />
        <line x1="262" x2="762" y1="520" y2="520" stroke="#6B6B6B" strokeWidth="10" clipPath={`url(#ic${size})`} />
        <circle cx="512" cy="420" r="246" fill="none" stroke="#333" strokeWidth="8" />
        <circle cx="512" cy="812" r="56" fill="#1A1A1A" />
        <circle cx="512" cy="812" r="84" fill="none" stroke="#F2F2F2" strokeWidth="12" />
      </svg>
    </div>
  )
}

/* ---------------------------------------------------------------- foundations */

function TypeFrame() {
  const row = (name: string, spec: string, el: ReactNode) => (
    <div className={s.typeRow}>
      <div className={s.spec}>
        <span className={s.body} style={{ color: INK.i2 }}>{name}</span>
        <span className={s.reading}>{spec}</span>
      </div>
      <div>{el}</div>
    </div>
  )
  return (
    <F>
      <div style={{ padding: "24px 40px" }}>
        {row("figure/xl", "Geist 200 · 104/96 · −4.5%", <div className={s.figureXl}>2:48<small>left</small></div>)}
        {row("title", "Geist 400 · 36/40 · −3%", <p className={s.title} style={{ maxWidth: 420 }}>Pink Bourbon Thermal Shock</p>)}
        {row("heading", "Geist 500 · 20/24 · −1.5%", <p className={s.heading}>A touch brighter</p>)}
        {row("body", "Geist 400 · 15/20 · ink/2", <p className={s.body}>Northline Roasters · Learning</p>)}
        {row("label", "Geist 500 · 13/16 · ink/3", <p className={s.label}>Kitchen · Ready</p>)}
        {row("reading", "Geist Mono 400 · 12/16 · ink/3", <p className={s.reading}>500 ml · 32 g · 92 °C · 1:15.5 · Medium</p>)}
      </div>
    </F>
  )
}

function ColourFrame() {
  const greys: [string, string, string][] = [
    ["ground/0", "#000000", INK.i3], ["surface/1", "#0B0B0B", INK.i3], ["surface/2", "#121212", INK.i3], ["surface/3", "#1A1A1A", INK.i3], ["surface/4", "#242424", INK.i2],
    ["line/2", "#333333", INK.i2], ["ink/4", "#3F3F3F", INK.i2], ["ink/3", "#6B6B6B", "#000"], ["ink/2", "#A3A3A3", "#000"], ["ink/1", "#F2F2F2", "#000"],
  ]
  return (
    <F>
      <div style={{ position: "absolute", inset: 0, padding: "40px 40px", display: "flex", flexDirection: "column", gap: 36 }}>
        <div className={s.swatches}>
          {greys.map(([n, hex, ink]) => (
            <div key={n} className={s.sw} style={{ background: hex, boxShadow: hex === "#000000" ? `inset 0 0 0 1px ${INK.l1}` : undefined, flex: 1 }}>
              <span className={s.label} style={{ color: ink }}>{n}</span>
              <span className={s.reading} style={{ color: ink, opacity: 0.8 }}>{hex}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 56, alignItems: "flex-end" }}>
          <div className={s.spec}>
            <PlanView water={water(0.9)} beans={M.beans} crop="tank" width={232} still />
            <span className={s.label} style={{ color: INK.i2 }}>water/line #4C9BFF · water/body #0D2240</span>
            <span className={s.reading}>the water, only ever the water</span>
          </div>
          <div className={s.spec}>
            <PlanView water={water(0.2)} beans={M.beans} crop="tank" width={232} still />
            <span className={s.label} style={{ color: INK.i2 }}>Low is a word and hatch/low</span>
            <span className={s.reading}>no warning colour</span>
          </div>
          <div className={s.spec} style={{ paddingBottom: 4 }}>
            <p className={s.reason} style={{ justifyContent: "flex-start", color: INK.i1, height: 56 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><circle cx="8" cy="8" r="7" fill="none" stroke={INK.fault} strokeWidth="1.5" /><rect x="7.25" y="4" width="1.5" height="5" rx=".75" fill={INK.fault} /><circle cx="8" cy="11.5" r=".9" fill={INK.fault} /></svg>
              Carafe not seated
            </p>
            <span className={s.label} style={{ color: INK.i2 }}>fault #F0524A</span>
            <span className={s.reading}>a real fault, on its mark</span>
          </div>
        </div>
      </div>
    </F>
  )
}

function Materials() {
  const tile = (spec: ReactNode, body: ReactNode) => (
    <St spec={spec} w={200}>
      <div className={s.matTile}>{body}</div>
    </St>
  )
  return (
    <F>
      <div className={s.states} style={{ gap: 28, alignItems: "flex-start", paddingTop: 40 }}>
        {tile(<><span className="bd-spec-title">button/dark</span><span>inner shadow 0 1 0 #FFF 9%</span><span>inner 0 −1 0 #000 60%</span></>, <Round label="Schedule"><Clock size={22} strokeWidth={1.75} /></Round>)}
        {tile(<><span className="bd-spec-title">button/dark-pressed</span><span>inner shadow 0 2 6 #000 80%</span></>, <Round label="Schedule" pressed><Clock size={22} strokeWidth={1.75} /></Round>)}
        {tile(
          <><span className="bd-spec-title">edge/bottom</span><span className="bd-spec-figma">background blur, progressive 0 → 12</span><span>+ linear ground/0 0 → 94%</span></>,
          <>
            <div className={s.matList}>{Array.from({ length: 14 }, (_, i) => <span key={i} />)}</div>
            <Edge side="bottom" height={130} />
          </>,
        )}
        {tile(<><span className="bd-spec-title">glass/smoked + beans</span><span className="bd-spec-figma">Noise mono 5% · pattern fill</span></>, <PlanView water={M.water} beans={M.beans} crop="hopper" width={152} still />)}
        {tile(
          <><span className="bd-spec-title">sheet</span><span>fill surface/1 · r 36</span><span>inner shadow 0 1 0 #FFF 6%</span></>,
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 70, background: INK.s1, borderRadius: "36px 36px 0 0", boxShadow: "inset 0 1px 0 rgba(255,255,255,.06)" }}>
            <div className={s.grabber} />
          </div>,
        )}
      </div>
    </F>
  )
}

function useCycle<T>(values: T[], ms: number) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % values.length), ms)
    return () => clearInterval(id)
  }, [values.length, ms])
  return values[i]
}

function CupsLoop() {
  const n = useCycle([2, 6, 1, 8, 3], 1400)
  return <CupsRing cups={n} size={200} />
}
function PressLoop() {
  const reduce = useReducedMotion()
  return (
    <motion.div style={{ width: 226, display: "flex" }} animate={reduce ? { opacity: [1, 0.7, 1] } : { scale: [1, 0.97, 1] }} transition={{ duration: 0.4, times: [0, 0.22, 1], repeat: Infinity, repeatDelay: 1.1, ease: "easeOut" }}>
      <Pill>Brew 2 cups</Pill>
    </motion.div>
  )
}
function LevelLoop() {
  const now = useCycle([0.2, 1.4, 0.6, 1.1], 1800)
  return <PlanView water={water(now)} beans={M.beans} crop="tank" width={232} />
}

function MotionFrame() {
  return (
    <F>
      <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
        <MotionSpec title="Cups light in turn" timing="180 ms each, 22 ms stagger" easing="cubic-bezier(.2, 0, 0, 1)" figma="Motion: fill keyframes, stagger by segment">
          <CupsLoop />
        </MotionSpec>
        <MotionSpec title="Press" timing="≈ 90 ms in" easing="spring 700 / 40" figma="Motion: scale .97, spring">
          <PressLoop />
        </MotionSpec>
        <MotionSpec title="A level finds its height" timing="≈ 700 ms" easing="spring 110 / 22, mass 1.4" figma="Motion: y + height, spring">
          <LevelLoop />
        </MotionSpec>
      </div>
    </F>
  )
}

/* ---------------------------------------------------------------- the board */

const phone = (Comp: () => ReactNode) => () => <div className="bd-phone">{Comp()}</div>
const BLACK = "#000000"

export const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" bag={BAGS.geisha} /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.geisha} /> },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.hambela} /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="water" bag={BAGS.pink} /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.hambela} /> },
  { id: "home-done", name: "Home · Ready to pour", group: "Screens", w: 402, h: 874, render: phone(() => <DonePhone bag={BAGS.pink} />) },

  { id: "brew-control", name: "Brew control", group: "Controls", w: 880, h: 400, fill: BLACK, render: () => <BrewControl /> },
  {
    id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 1180, h: 250, fill: BLACK,
    render: () => (
      <F>
        <div className={s.states}>
          <St spec={<><span className="bd-spec-title">Rest, at the bag's balance</span><span>pin 2 × 44 ink/1</span></>}><TasteBlock v={0.5} word="Balanced" note="Dialed in" /></St>
          <St spec={<><span className="bd-spec-title">Dragging</span><span>ticks 8 → 28 · ink/4 → ink/2 over 7</span></>}><TasteBlock v={0.3} word="A touch brighter" note="Learning" /></St>
          <St spec={<><span className="bd-spec-title">At the end</span><span>the notch keeps the balance</span></>}><TasteBlock v={0.925} word="Richer" note="New bag" /></St>
        </div>
      </F>
    ),
  },
  {
    id: "cups-control", name: "Cups", group: "Controls", w: 1000, h: 400, fill: BLACK,
    render: () => (
      <F>
        <div className={s.states}>
          <St spec={<><span className="bd-spec-title">1 cup</span><span>lit ink/1 · unlit surface/3</span></>}><CupsRing cups={1} waterCups={8} still /></St>
          <St spec={<><span className="bd-spec-title">2 cups, 4 in the tank</span><span>past the water: dashed line/2</span></>}><CupsRing cups={2} waterCups={4} still /></St>
          <St spec={<><span className="bd-spec-title">8 cups</span><span>numerals on the arc · text path r 122</span></>}><CupsRing cups={8} waterCups={8} still /></St>
        </div>
      </F>
    ),
  },
  {
    id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 940, h: 300, fill: BLACK,
    render: () => (
      <F>
        <div className={s.states} style={{ gap: 40 }}>
          <St spec={<><span className="bd-spec-title">Round</span><span>56 · button/dark</span></>}><Round label="Cups and taste"><SlidersHorizontal size={22} strokeWidth={1.75} /></Round></St>
          <St spec={<><span className="bd-spec-title">Pressed</span><span>scale .94</span></>}><Round label="Cups and taste" pressed><SlidersHorizontal size={22} strokeWidth={1.75} /></Round></St>
          <St spec={<><span className="bd-spec-title">On</span><span>a schedule is set</span></>}><Round label="Schedule" active><Clock size={22} strokeWidth={1.75} /></Round></St>
          <St spec={<><span className="bd-spec-title">Close</span><span>44</span></>}><Round label="Close" size={44}><X size={20} strokeWidth={1.75} /></Round></St>
          <St spec={<><span className="bd-spec-title">Segmented</span><span>track surface/2 · picked surface/4</span></>} w={300}><div style={{ width: 300 }}><Segmented options={["Now", "Tomorrow 7:00"]} value={0} still /></div></St>
        </div>
      </F>
    ),
  },

  {
    id: "levels", name: "Levels", group: "Status", w: 760, h: 520, fill: BLACK,
    render: () => (
      <F>
        <div className={s.grid2}>
          <St spec={<><span className="bd-spec-title">Water</span><span>4 cups · surface water/line 1.5</span></>}><PlanView water={M.water} beans={M.beans} crop="tank" width={232} still /></St>
          <St spec={<><span className="bd-spec-title">Water, low</span><span>"Low" + hatch/low over the empty part</span></>}><PlanView water={water(0.2)} beans={M.beans} crop="tank" width={232} still /></St>
          <St spec={<><span className="bd-spec-title">Beans</span><span>6 cups · beans pattern under a chord</span></>}><PlanView water={M.water} beans={M.beans} crop="hopper" width={152} still /></St>
          <St spec={<><span className="bd-spec-title">Beans, low</span><span>under 30 g</span></>}><PlanView water={M.water} beans={beans(22)} crop="hopper" width={152} still /></St>
        </div>
      </F>
    ),
  },
  {
    id: "bag-cards", name: "Bag cards", group: "Status", w: 1060, h: 320, fill: BLACK,
    render: () => (
      <F>
        <div className={s.states} style={{ gap: 28, alignItems: "flex-start", paddingTop: 48 }}>
          {BAG_ORDER.map((id) => (
            <St key={id} w={300} spec={<><span className="bd-spec-title">{BAGS[id].dialIn.word}</span><span>{BAGS[id].dialIn.tastings} {BAGS[id].dialIn.tastings === 1 ? "tasting" : "tastings"}</span></>}>
              <BagCard bag={BAGS[id]} />
            </St>
          ))}
        </div>
      </F>
    ),
  },

  { id: "pairing", name: "Pairing", group: "Moments", w: 1040, h: 520, fill: BLACK, render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 940, h: 520, fill: BLACK, render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 1240, h: 260, fill: BLACK, render: () => <TasteCheck /> },
  {
    id: "app-icon", name: "App icon", group: "Moments", w: 560, h: 300, fill: BLACK,
    render: () => (
      <F>
        <div className={s.states} style={{ alignItems: "flex-end", paddingBottom: 56 }}>
          <St spec="180"><IconArt size={180} /></St>
          <St spec="120"><IconArt size={120} /></St>
          <St spec="60"><IconArt size={60} /></St>
        </div>
      </F>
    ),
  },

  { id: "type", name: "Type", group: "Foundations", w: 820, h: 640, fill: BLACK, render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 960, h: 400, fill: BLACK, render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1200, h: 360, fill: BLACK, render: () => <Materials /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1080, h: 380, fill: BLACK, render: () => <MotionFrame /> },
]
