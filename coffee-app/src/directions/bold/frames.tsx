import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE, strengthWord } from "../../brew/data"
import type { Level } from "../../brew/types"
import { useBrew } from "../../brew/useBrew"
import type { FrameSpec } from "../types"
import { BagArt, Cup, Descaler, DialMark, GREEN, HopperGlyph, Icon, INK, Jug, MIST, Machine, PAPER, PhoneArt, Svg, TankGlyph, Waves } from "./draw"
import { Phone, PhoneBody } from "./Phone"
import { BagCard, BrewControl, CupsControl, LevelItem, SquareButton, TasteControl, cx } from "./ui"
import s from "./bold.module.css"

/* ---------- frame parts ---------- */

function Frame({ children, style, dark }: { children: ReactNode; style?: CSSProperties; dark?: boolean }) {
  return (
    <div className={cx(s.vars, s.frame)} style={{ padding: 40, background: dark ? INK : PAPER, ...style }}>
      {children}
    </div>
  )
}
/** one state of an element, with its caption under it */
function State({ caption, w, children, gap = 20 }: { caption: ReactNode; w: number; children: ReactNode; gap?: number }) {
  return (
    <div style={{ width: w, display: "flex", flexDirection: "column", gap }}>
      <div style={{ minHeight: 0 }}>{children}</div>
      <div style={{ margin: "0 -12px" }}>
        <Spec>{caption}</Spec>
      </div>
    </div>
  )
}
const Row = ({ children, gap = 48, style }: { children: ReactNode; gap?: number; style?: CSSProperties }) => <div style={{ display: "flex", gap, alignItems: "flex-start", ...style }}>{children}</div>

const fakeBrew = (o: Partial<{ phase: "ready" | "brewing" | "scheduled"; progress: number; cups: number; blocked: string | null }> = {}) => ({
  phase: "ready" as const,
  progress: 0.42,
  stageDetail: "Pour 2 of 4",
  timeLeft: "2:48",
  cups: 2,
  blocked: null as string | null,
  ...o,
})

/* ---------- screens ---------- */

function DoneShot() {
  const b = useBrew("ready", { still: true })
  return (
    <div className="bd-phone">
      <PhoneBody brew={{ ...b, phase: "done", progress: 1 }} bag={BAGS.pink} still sheet={false} />
    </div>
  )
}

/* ---------- controls ---------- */

function BrewControlFrame() {
  const side = <SquareButton icon="sliders" label="Cups and taste" />
  return (
    <Frame>
      <Row gap={40}>
        <State w={320} caption={<><span className="bd-spec-title">Rest</span><span>fill green · stroke 2 ink · radius 16</span><span className="bd-spec-figma">Drop shadow −4 4 0 ink</span></>}>
          <div style={{ paddingTop: 28 }}>
            <BrewControl brew={fakeBrew()} side={side} />
          </div>
        </State>
        <State w={320} caption={<><span className="bd-spec-title">Pressed</span><span>x −4 y 4 · 70 ms</span><span className="bd-spec-figma">shadow 0 0 · release spring 700/30</span></>}>
          <div style={{ paddingTop: 28 }}>
            <BrewControl brew={fakeBrew()} pressed side={side} />
          </div>
        </State>
        <State w={320} gap={16} caption={<><span className="bd-spec-title">Disabled, with its reason</span><span>stroke 2 dashed 6 5 · sunk · label ink/4</span></>}>
          <BrewControl brew={fakeBrew({ blocked: "Add water to brew 2 cups" })} side={side} />
        </State>
        <State w={320} caption={<><span className="bd-spec-title">Brewing</span><span>sunk track · green fill = progress</span><span>Stop: secondary</span></>}>
          <div style={{ paddingTop: 28 }}>
            <BrewControl brew={fakeBrew({ phase: "brewing" })} side={<SquareButton icon="stop" label="Stop" />} />
          </div>
        </State>
      </Row>
    </Frame>
  )
}

function LiveTaste({ start, held }: { start: number; held?: boolean }) {
  const [v, setV] = useState(start)
  return <TasteControl strength={v} word={strengthWord(v)} onStrength={setV} held={held} />
}
function TasteFrame() {
  return (
    <Frame>
      <Row gap={48}>
        <State w={320} caption={<><span className="bd-spec-title">Balanced</span><span>the bag's dialled-in point, centre detent</span></>}>
          <LiveTaste start={0.5} />
        </State>
        <State w={320} caption={<><span className="bd-spec-title">Held, a touch brighter</span><span>thumb sinks into its shadow</span><span className="bd-spec-figma">span Balanced → thumb fill ink</span></>}>
          <LiveTaste start={0.25} held />
        </State>
        <State w={320} caption={<><span className="bd-spec-title">Richer</span><span>end detent · 5 stops, snap spring 700/30</span></>}>
          <LiveTaste start={1} />
        </State>
      </Row>
    </Frame>
  )
}

function LiveCups({ start, water }: { start: number; water: number }) {
  const [n, setN] = useState(start)
  return <CupsControl cups={n} water={water} onCups={setN} />
}
function CupsFrame() {
  return (
    <Frame>
      <Row gap={48}>
        <State w={340} caption={<><span className="bd-spec-title">2 cups</span><span>full cups = the count · 1.1 L in the tank</span></>}>
          <LiveCups start={2} water={4} />
        </State>
        <State w={340} caption={<><span className="bd-spec-title">Past the water</span><span>dashed = missing · caption turns ink</span><span>Brew disables with its reason</span></>}>
          <LiveCups start={6} water={4} />
        </State>
        <State w={340} caption={<><span className="bd-spec-title">8 cups, a full tank</span><span>the carafe holds 8, a 1.5 L tank brews 6</span></>}>
          <LiveCups start={8} water={6} />
        </State>
      </Row>
    </Frame>
  )
}

function ButtonsFrame() {
  return (
    <Frame>
      <Row gap={40}>
        <State w={240} caption={<><span className="bd-spec-title">Primary</span><span>once per screen</span></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <button type="button" className={cx(s.btn, s.primary)} style={{ flex: "none" }}>
              Pair
            </button>
            <button type="button" className={cx(s.btn, s.primary)} data-pressed style={{ flex: "none" }}>
              Pair
            </button>
          </div>
        </State>
        <State w={240} caption={<><span className="bd-spec-title">Secondary</span><span>paper · same press</span></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <button type="button" className={s.btn}>
              Next
            </button>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <SquareButton icon="sliders" label="Cups and taste" />
              <SquareButton icon="stop" label="Stop" />
              <button type="button" className={cx(s.btn, s.round)} aria-label="Close">
                <Icon name="close" w={20} />
              </button>
            </div>
          </div>
        </State>
        <State w={320} caption={<><span className="bd-spec-title">Choice chips</span><span>rest · chosen (ink, sunk)</span></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className={s.row}>
              <button type="button" className={cx(s.btn, s.chip)}>Brighter</button>
              <button type="button" className={cx(s.btn, s.chip)}>Just right</button>
              <button type="button" className={cx(s.btn, s.chip)}>Richer</button>
            </div>
            <div className={s.row}>
              <button type="button" className={cx(s.btn, s.chip)}>Brighter</button>
              <button type="button" className={cx(s.btn, s.chip, s.chipOn)}>Just right</button>
              <button type="button" className={cx(s.btn, s.chip)}>Richer</button>
            </div>
          </div>
        </State>
        <State w={250} caption={<><span className="bd-spec-title">The place bar</span><span>ring lit: the machine's ring is on · dashed: it needs you</span></>}>
          <div style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 8 }}>
            <div className={s.top} style={{ margin: 0 }}>
              <span className={s.ringMark} />
              <span className={s.place}>Kitchen</span>
              <span className={s.placeSub}>Ondo</span>
            </div>
            <div className={s.top} style={{ margin: 0 }}>
              <span className={cx(s.ringMark, s.ringMarkOff)} />
              <span className={s.place}>Kitchen</span>
              <span className={s.placeSub}>Ondo</span>
            </div>
          </div>
        </State>
      </Row>
    </Frame>
  )
}

/* ---------- status ---------- */

const beansLow: Level = { now: 24, capacity: 300, unit: "g", cups: 1, low: true }
function LevelsFrame() {
  return (
    <Frame>
      <Row gap={48}>
        <State w={160} caption={<><span className="bd-spec-title">Water</span><span>1.1 L</span></>}>
          <LevelItem kind="water" level={MACHINE.ready.water} />
        </State>
        <State w={160} caption={<><span className="bd-spec-title">Water, low</span><span>0.2 L · tap to fix</span></>}>
          <LevelItem kind="water" level={MACHINE.water.water} onFix={() => {}} />
        </State>
        <State w={160} caption={<><span className="bd-spec-title">Beans</span><span>96 g</span></>}>
          <LevelItem kind="beans" level={MACHINE.ready.beans} />
        </State>
        <State w={160} caption={<><span className="bd-spec-title">Beans, low</span><span>24 g</span></>}>
          <LevelItem kind="beans" level={beansLow} onFix={() => {}} />
        </State>
      </Row>
    </Frame>
  )
}

function BagCardsFrame() {
  return (
    <Frame>
      <Row gap={40} style={{ alignItems: "stretch" }}>
        {BAG_ORDER.map((id) => (
          <BagCard key={id} bag={BAGS[id]} w={360} />
        ))}
      </Row>
    </Frame>
  )
}

function CareCard({ art, head, body, action }: { art: ReactNode; head: string; body: string; action: string }) {
  return (
    <div style={{ width: 320, display: "flex", flexDirection: "column", gap: 0 }}>
      <div style={{ height: 160, display: "flex", alignItems: "flex-end", paddingLeft: 8 }}>{art}</div>
      <h3 className={s.headM} style={{ marginTop: 24 }}>
        {head}
      </h3>
      <p className={s.body} style={{ marginTop: 8 }}>
        {body}
      </p>
      <div style={{ marginTop: "auto", paddingTop: 20, paddingLeft: 4 }}>
        <button type="button" className={s.btn}>
          {action}
        </button>
      </div>
    </div>
  )
}
function CareFrame() {
  return (
    <Frame>
      <Row gap={56} style={{ alignItems: "stretch", height: "100%" }}>
        <CareCard art={<Jug w={108} water={0.78} />} head="Needs water." body="The tank's down to a splash. Fill it to the line and it's good for 6 cups." action="It's full" />
        <CareCard art={<BagArt bag={BAGS.hambela} w={104} />} head="Beans for one more cup." body={"Top up with Hambela Natural: there's 204\u00a0g left in the bag."} action="Topped up" />
        <CareCard art={<Descaler w={86} />} head="Descale in 12 days." body="Hard water leaves scale in the heater. It takes 20 minutes and one bottle; it'll walk you through it." action="Remind me that day" />
      </Row>
    </Frame>
  )
}

/* ---------- moments ---------- */

function Check() {
  return (
    <Svg w={44} vb={[44, 44]} shadow={4} line={2}>
      <circle cx="22" cy="22" r="19" fill={GREEN} />
      <path d="M13 22.5 L19.5 29 L31 16" strokeWidth={3} />
    </Svg>
  )
}
function PairStep({ art, head, body, action }: { art: ReactNode; head: string; body: string; action?: ReactNode }) {
  return (
    <div style={{ width: 300, display: "flex", flexDirection: "column" }}>
      <div style={{ height: 200, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 18 }}>{art}</div>
      <h3 className={s.headM} style={{ marginTop: 28, minHeight: 60 }}>
        {head}
      </h3>
      <p className={s.body} style={{ marginTop: 8, minHeight: 72 }}>
        {body}
      </p>
      <div style={{ marginTop: 16, paddingLeft: 4, display: "flex", height: 64 }}>{action}</div>
    </div>
  )
}
function PairingFrame() {
  return (
    <Frame>
      <Row gap={56}>
        <State w={300} caption={<><span className="bd-spec-title">Searching</span><span>waves 3 · opacity loop 1.6 s, stagger .25 (still here)</span></>}>
          <PairStep art={<><PhoneArt w={72} /><Waves w={64} n={3} /></>} head="Looking for your Ondo." body="Plug it in and keep your phone close. Hold the round control until its ring blinks." />
        </State>
        <State w={300} caption={<><span className="bd-spec-title">Found</span><span>the ring dashed: listening</span></>}>
          <PairStep
            art={<Machine w={124} ring="dashed" water={0.73} beans={0.32} />}
            head="Ondo · Kitchen"
            body="Found one nearby. Pair it and it learns your bags."
            action={<button type="button" className={cx(s.btn, s.primary)}>Pair</button>}
          />
        </State>
        <State w={300} caption={<><span className="bd-spec-title">Connected</span><span>the ring lit · check: green disc, −4 4</span></>}>
          <PairStep
            art={
              <div style={{ position: "relative" }}>
                <Machine w={124} ring="lit" water={0.73} beans={0.32} />
                <div style={{ position: "absolute", right: -26, top: 58 }}>
                  <Check />
                </div>
              </div>
            }
            head="Paired. It's in the Kitchen."
            body="Next, tell it what's in the hopper: scan the bag, front and back."
            action={<button type="button" className={s.btn}>Next</button>}
          />
        </State>
      </Row>
    </Frame>
  )
}

function LiveActivityFrame() {
  const p = 0.42
  return (
    <Frame dark style={{ padding: 0 }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", gap: 56, padding: "28px 40px" }}>
        <div style={{ width: 370, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <span style={{ font: "600 19px/24px var(--ui)", color: PAPER, marginTop: 8 }}>Tuesday 16 December</span>
          <span style={{ font: "800 92px/92px var(--head)", fontStretch: "92%", letterSpacing: "-0.03em", color: PAPER, marginTop: 2 }}>9:41</span>
          <div style={{ marginTop: 34, width: 370, background: PAPER, borderRadius: 24, padding: "18px 18px 18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <Machine w={46} ring={p} coffee={p * 0.86} drip shadow="none" />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                <span className={s.small}>Geisha · 2 cups</span>
                <span className={s.meta}>Pour 2 of 4</span>
              </div>
              <span className={s.headL} style={{ fontVariantNumeric: "tabular-nums" }}>2:48</span>
            </div>
            <div style={{ position: "relative", height: 14, border: `2px solid ${INK}`, borderRadius: 7, overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0 auto 0 0", width: `${p * 100}%`, background: GREEN, borderRight: `2px solid ${INK}` }} />
            </div>
          </div>
          <span className={s.meta} style={{ color: "#a3a3a3", marginTop: 14, alignSelf: "flex-start" }}>Lock screen: a paper card, r24. On dark, nothing casts a shadow</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 40, paddingTop: 22 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ width: 236, height: 37, borderRadius: 19, background: "#000", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px 0 10px" }}>
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
                <circle cx="10" cy="10" r="7" fill="none" stroke="#3a3a3a" strokeWidth="3" />
                <circle cx="10" cy="10" r="7" fill="none" stroke={GREEN} strokeWidth="3" pathLength={1} strokeDasharray={`${p} 1`} transform="rotate(-90 10 10)" />
              </svg>
              <span style={{ font: "650 15px/20px var(--ui)", color: PAPER, fontVariantNumeric: "tabular-nums" }}>2:48</span>
            </div>
            <span className={s.meta} style={{ color: "#a3a3a3" }}>Dynamic Island, compact: the ring, the time</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ width: 300, borderRadius: 40, background: "#000", padding: "20px 24px", display: "flex", alignItems: "center", gap: 16 }}>
              <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden>
                <circle cx="22" cy="22" r="17" fill="none" stroke="#3a3a3a" strokeWidth="5" />
                <circle cx="22" cy="22" r="17" fill="none" stroke={GREEN} strokeWidth="5" pathLength={1} strokeDasharray={`${p} 1`} transform="rotate(-90 22 22)" />
              </svg>
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <span style={{ font: "600 15px/20px var(--ui)", color: PAPER }}>Pour 2 of 4</span>
                <span style={{ font: "500 13px/16px var(--ui)", color: "#a3a3a3" }}>Geisha · 2 cups</span>
              </div>
              <span style={{ font: "800 30px/30px var(--head)", color: PAPER, fontVariantNumeric: "tabular-nums" }}>2:48</span>
            </div>
            <span className={s.meta} style={{ color: "#a3a3a3" }}>Expanded: the ring is the machine's own</span>
          </div>
        </div>
      </div>
    </Frame>
  )
}

function TasteCheckFrame() {
  const chips = (on?: number) => (
    <div className={s.row}>
      {["Brighter", "Just right", "Richer"].map((t, i) => (
        <button key={t} type="button" className={cx(s.btn, s.chip, on === i && s.chipOn)}>
          {t}
        </button>
      ))}
    </div>
  )
  return (
    <Frame>
      <Row gap={48}>
        <State w={330} caption={<><span className="bd-spec-title">Asked</span><span>after the cup · optional</span></>}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ height: 140, display: "flex", alignItems: "flex-end", paddingLeft: 8 }}>
              <Cup w={120} steam />
            </div>
            <h3 className={s.headM} style={{ marginTop: 22 }}>How was it?</h3>
            <p className={s.body} style={{ marginTop: 6, marginBottom: 20 }}>Hambela Natural, 2 cups.</p>
            <div style={{ paddingLeft: 4 }}>{chips()}</div>
          </div>
        </State>
        <State w={330} caption={<><span className="bd-spec-title">Answered</span><span>chosen chip sinks, inks</span></>}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ height: 140, display: "flex", alignItems: "flex-end", paddingLeft: 8 }}>
              <Cup w={120} />
            </div>
            <h3 className={s.headM} style={{ marginTop: 22 }}>How was it?</h3>
            <p className={s.body} style={{ marginTop: 6, marginBottom: 20 }}>Hambela Natural, 2 cups.</p>
            <div style={{ paddingLeft: 4 }}>{chips(2)}</div>
          </div>
        </State>
        <State w={330} caption={<><span className="bd-spec-title">Learned</span><span>the dial-in mark fills: Learning → half</span></>}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ height: 140, display: "flex", alignItems: "flex-end", paddingLeft: 8 }}>
              <BagArt bag={BAGS.hambela} w={92} />
            </div>
            <h3 className={s.headM} style={{ marginTop: 22 }}>A touch richer next time.</h3>
            <p className={s.body} style={{ marginTop: 6 }}>Two tastings in. Hambela's nearly dialed in.</p>
            <span className={s.small} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
              <DialMark word="Learning" />
              Learning · 2 tastings
            </span>
          </div>
        </State>
      </Row>
    </Frame>
  )
}

function AppIconArt({ w }: { w: number }) {
  // the machine's one control, lit: an ink tile, the paper disc, the green ring, the cap
  const r = w * 0.225
  const line = w >= 100 ? 3 : w >= 60 ? 2 : 1.5
  return (
    <div style={{ width: w, height: w, borderRadius: r, background: INK, display: "grid", placeItems: "center" }}>
      <Svg w={w * 0.66} vb={[80, 80]} shadow="none" line={line}>
        <circle cx="40" cy="40" r="36" fill={PAPER} stroke="none" />
        <circle cx="40" cy="40" r="25" stroke={GREEN} strokeWidth={11} />
        <circle cx="40" cy="40" r="15" fill={PAPER} />
      </Svg>
    </div>
  )
}
function AppIconFrame() {
  return (
    <Frame>
      <Row gap={48} style={{ alignItems: "flex-end" }}>
        <State w={120} caption={<><span className="bd-spec-title">120</span><span>the control, lit</span></>}>
          <AppIconArt w={120} />
        </State>
        <State w={90} caption={<span className="bd-spec-title">60 pt</span>}>
          <AppIconArt w={60} />
        </State>
        <State w={90} caption={<span className="bd-spec-title">40 pt</span>}>
          <AppIconArt w={40} />
        </State>
      </Row>
    </Frame>
  )
}

/* ---------- foundations ---------- */

function RuleTile({ title, rule, children }: { title: string; rule: string; children: ReactNode }) {
  return (
    <div style={{ width: 150, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ height: 96, display: "flex", alignItems: "center", paddingLeft: 10 }}>{children}</div>
      <span className={s.small}>{title}</span>
      <span className={s.meta} style={{ marginTop: -8 }}>
        {rule}
      </span>
    </div>
  )
}
function SystemFrame() {
  const stage = (n: string, el: ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 150 }}>
      <div style={{ height: 130, display: "flex", alignItems: "flex-end", paddingLeft: 8 }}>{el}</div>
      <span className={s.small}>{n}</span>
    </div>
  )
  return (
    <Frame>
      <div style={{ display: "flex", gap: 56, height: "100%" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <Row gap={28} style={{ alignItems: "flex-end" }}>
            {stage(
              "1 · Line",
              <Svg w={120} vb={[140, 140]} shadow="none">
                <CupLine />
              </Svg>,
            )}
            {stage("2 · Flat fill", <Cup w={120} shadow="none" />)}
            {stage("3 · Hard shadow", <Cup w={120} />)}
            {stage("4 · Its state", <Cup w={120} steam />)}
          </Row>
          <Row gap={22} style={{ alignItems: "flex-end" }}>
            <Machine w={150} ring="lit" water={0.73} beans={0.32} />
            {BAG_ORDER.map((id) => (
              <BagArt key={id} bag={BAGS[id]} w={84} />
            ))}
            <Jug w={82} water={0.78} />
            <Descaler w={60} />
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
              <PhoneArt w={52} />
              <Waves w={44} n={3} />
            </div>
          </Row>
        </div>
        <div style={{ width: 2, background: MIST }} />
        <div style={{ display: "grid", gridTemplateColumns: "150px 150px 150px", columnGap: 28, rowGap: 36, alignContent: "start" }}>
          <RuleTile title="Line" rule="3 px at 64 and up, 2 below. Round caps, round joins">
            <svg width="120" height="40" aria-hidden>
              <path d="M4 12 H116" stroke={INK} strokeWidth="3" strokeLinecap="round" />
              <path d="M4 30 H116" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            </svg>
          </RuleTile>
          <RuleTile title="Shadow" rule="The silhouette at −6, 6, no blur. −4, 4 under 64 px">
            <Svg w={64} vb={[64, 64]} shadow={6}>
              <rect x="6" y="6" width="52" height="52" rx="6" fill={PAPER} />
            </Svg>
          </RuleTile>
          <RuleTile title="Corners" rule="6 on boxes, twice the line. Round things are true circles">
            <Svg w={110} vb={[110, 64]} shadow="none">
              <rect x="4" y="8" width="48" height="48" rx="6" fill={PAPER} />
              <circle cx="84" cy="32" r="24" fill={PAPER} />
            </Svg>
          </RuleTile>
          <RuleTile title="Fills" rule="Paper, mist, green, ink. A bag's colour stays on the bag">
            <div style={{ display: "flex", gap: 8 }}>
              {[PAPER, MIST, GREEN, INK].map((c) => (
                <span key={c} style={{ width: 26, height: 26, borderRadius: "50%", background: c, border: `2px solid ${INK}` }} />
              ))}
            </div>
          </RuleTile>
          <RuleTile title="Missing" rule="Dashed: the dry tank, cups past it, a Brew that can't">
            <TankGlyph level={0.1} w={44} />
          </RuleTile>
          <RuleTile title="No faces" rule="Character is in the drawing and in the line of copy">
            <Machine w={52} ring="off" water={0.1} dryTank shadow="auto" />
          </RuleTile>
        </div>
      </div>
    </Frame>
  )
}
function CupLine() {
  return (
    <>
      <ellipse cx="66" cy="120" rx="54" ry="11" />
      <path d="M106 74 H114 Q124 74 124 84 V88 Q124 98 114 98 H104" />
      <path d="M26 64 H106 V96 Q106 116 86 116 H46 Q26 116 26 96 Z" />
      <ellipse cx="66" cy="64" rx="40" ry="9" />
      <ellipse cx="66" cy="65" rx="32" ry="5.5" />
    </>
  )
}

const TYPE: { cls: string; sample: string; spec: string; style?: CSSProperties }[] = [
  { cls: s.headXL, sample: "2:48", spec: "head/xl · Bricolage Grotesque 800 · width 92 · 64/60 · −3% · tabular" },
  { cls: s.headL, sample: "Ready when you are.", spec: "head/l · Bricolage Grotesque 800 · width 92 · 44/44 · −2.5%" },
  { cls: s.headM, sample: "Pink Bourbon Thermal Shock", spec: "head/m · Bricolage Grotesque 800 · 28/30 · −1.5%" },
  { cls: s.headS, sample: "A touch brighter · 4 cups", spec: "head/s · Bricolage Grotesque 700 · 22/26 · −1% · tabular" },
  { cls: s.body, sample: "Geisha from Kite Hill Coffee, dialed in at 94° and 1:16.5.", spec: "ui/body · Figtree 450 · 17/24 · ink/2" },
  { cls: s.label, sample: "Brew 2 cups", spec: "ui/label · Figtree 650 · 17/20" },
  { cls: s.small, sample: "Kitchen · Add water to brew 2 cups", spec: "ui/small · Figtree 600 · 15/20" },
  { cls: s.meta, sample: "94° · 1:16.5 · Medium-fine · bloom 45 s", spec: "ui/meta · Figtree 500 · 13/16 · ink/3 · tabular" },
]
function TypeFrame() {
  return (
    <Frame>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {TYPE.map((t) => (
          <div key={t.spec} style={{ display: "flex", alignItems: "baseline", gap: 32 }}>
            <span className={t.cls} style={{ width: 460, flex: "none", ...t.style }}>
              {t.sample}
            </span>
            <span className={s.meta}>{t.spec}</span>
          </div>
        ))}
      </div>
    </Frame>
  )
}

function Swatch({ c, name, hex, role, ring }: { c: string; name: string; hex: string; role: string; ring?: boolean }) {
  return (
    <div style={{ width: 150, display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ width: 120, height: 120, borderRadius: 20, background: c, border: `2px solid ${INK}`, boxShadow: "var(--shadow-ui)", marginBottom: 14, marginLeft: 4, display: "grid", placeItems: "center" }}>
        {ring && <span style={{ width: 44, height: 44, borderRadius: "50%", border: `7px solid ${PAPER}` }} />}
      </div>
      <span className={s.small}>{name}</span>
      <span className={s.meta}>{hex}</span>
      <span className={s.meta} style={{ color: "var(--ink-2)" }}>
        {role}
      </span>
    </div>
  )
}
function ColourFrame() {
  return (
    <Frame>
      <Row gap={28}>
        <Swatch c={GREEN} name="Ring green" hex="#1ED46A" role="The machine's ring light, so the one action and the brew's progress" ring />
        <Swatch c={INK} name="Ink" hex="#0E0E0E" role="Type, every line, every shadow, coffee" />
        <Swatch c={PAPER} name="Paper" hex="#FFFFFF" role="The ground and the drawings' bodies" />
        <Swatch c={MIST} name="Mist" hex="#E6E6E6" role="Glass, water, the bay, the off ring" />
        <div style={{ width: 2, alignSelf: "stretch", background: MIST, margin: "0 8px" }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 24, alignItems: "flex-end", height: 134 }}>
            {BAG_ORDER.map((id) => (
              <div key={id} style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
                <BagArt bag={BAGS[id]} w={72} />
              </div>
            ))}
          </div>
          <span className={s.small}>The roasters' colours</span>
          <span className={s.meta} style={{ marginTop: -10 }}>
            #F2D649 · #4B3FD9 · #F0468C
          </span>
          <span className={s.meta} style={{ color: "var(--ink-2)", width: 260, marginTop: -10 }}>
            Inside the bag drawing only, never on the UI around it
          </span>
        </div>
      </Row>
    </Frame>
  )
}

function MaterialTile({ name, figma, children }: { name: string; figma: string; children: ReactNode }) {
  return (
    <div style={{ width: 176, display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ height: 120, display: "flex", alignItems: "center", justifyContent: "flex-start", paddingLeft: 10, marginBottom: 8 }}>{children}</div>
      <span className={s.small}>{name}</span>
      <span className={s.meta} style={{ color: "#0d99ff" }}>
        {figma}
      </span>
    </div>
  )
}
function MaterialsFrame() {
  return (
    <Frame>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 176px)", columnGap: 40, rowGap: 36 }}>
        <MaterialTile name="Ink line" figma="Stroke 3 center · ink/1 · round cap and join">
          <Svg w={110} vb={[140, 140]} shadow="none">
            <CupLine />
          </Svg>
        </MaterialTile>
        <MaterialTile name="Hard shadow" figma="Drop shadow −6 6 · blur 0 · spread 0 · ink/1 100%">
          <BagArt bag={BAGS.pink} w={74} />
        </MaterialTile>
        <MaterialTile name="Pressed" figma="x −4 y 4 · Drop shadow → 0 0 · 70 ms">
          <button type="button" className={cx(s.btn, s.primary)} data-pressed style={{ flex: "none", width: 150 }}>
            Brew 2 cups
          </button>
        </MaterialTile>
        <MaterialTile name="Missing" figma="Stroke 2 dashed 6 5 · no shadow">
          <button type="button" className={cx(s.btn, s.disabled)} style={{ flex: "none", width: 150 }}>
            Brew 2 cups
          </button>
        </MaterialTile>
        <MaterialTile name="Clear glass" figma="Fill paper · two glint strokes · no Glass effect">
          <Jug w={84} water={0} />
        </MaterialTile>
        <MaterialTile name="Water" figma="Fill mist under a wave vector · paper glints">
          <Jug w={84} water={0.78} />
        </MaterialTile>
        <MaterialTile name="Smoked glass, beans" figma="Fill ink/1 · beans as paper vectors, 2 px seams">
          <HopperGlyph level={0.9} w={64} />
        </MaterialTile>
        <MaterialTile name="Scrim" figma="Rectangle fill ink/1 40% · no background blur">
          <div style={{ width: 150, height: 96, borderRadius: 16, background: `linear-gradient(${GREEN}, ${GREEN})`, position: "relative", overflow: "hidden", border: `2px solid ${INK}` }}>
            <div style={{ position: "absolute", inset: 0, background: "rgb(14 14 14 / 0.4)" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 44, background: PAPER, borderTop: `2px solid ${INK}`, borderRadius: "16px 16px 0 0" }} />
          </div>
        </MaterialTile>
      </div>
    </Frame>
  )
}

function PressLoop() {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={cx(s.btn, s.primary)}
      style={{ flex: "none", width: 200, transition: "none" }}
      animate={reduce ? undefined : { x: [0, -4, -4, 0], y: [0, 4, 4, 0], boxShadow: ["-4px 4px 0 0 #0e0e0e", "0px 0px 0 0 #0e0e0e", "0px 0px 0 0 #0e0e0e", "-4px 4px 0 0 #0e0e0e"] }}
      transition={{ duration: 1.1, times: [0, 0.07, 0.45, 0.7], repeat: Infinity, repeatDelay: 0.9, ease: ["linear", "linear", [0.3, 1.6, 0.5, 1]] }}
    >
      Brew 2 cups
    </motion.div>
  )
}
function FillLoop() {
  const reduce = useReducedMotion()
  const [p, setP] = useState(0.42)
  useEffect(() => {
    if (reduce) return
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = ((now - t0) / 1000) % 5
      setP(Math.min(1, t / 4))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])
  return <Machine w={130} ring={p} coffee={p * 0.86} drip={p < 1} water={0.73 - p * 0.3} beans={0.32} />
}
function MotionFrame() {
  return (
    <div className={cx(s.vars, s.frame)} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
      <div style={{ borderRight: `1px solid #e6e6e6` }}>
        <MotionSpec title="Press into the shadow" timing="press 70 ms · release 220 ms" easing="linear, then spring 700 / 30" figma="Motion: x/y −4, 4 + drop shadow → 0 0">
          <PressLoop />
        </MotionSpec>
      </div>
      <div style={{ borderRight: `1px solid #e6e6e6` }}>
        <MotionSpec title="Steam, when it's ready" timing="2.4 s loop · stagger 0.4 s" easing="ease-in-out 0.45 0 0.55 1" figma="Motion: y +4 → −8, opacity 0 → 1 → 0, loop">
          <Cup w={130} steam live />
        </MotionSpec>
      </div>
      <MotionSpec title="Brewing: the carafe fills, the ring closes" timing="the brew's own time (4 s here)" easing="linear, bound to progress" figma="Motion: keyframes on coffee height + ring trim end">
        <FillLoop />
      </MotionSpec>
    </div>
  )
}

/* ---------- the row ---------- */

export const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.hambela} /> },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.pink} /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="water" /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.hambela} /> },
  { id: "home-done", name: "Home · Ready to pour", group: "Screens", w: 402, h: 874, render: () => <DoneShot /> },
  { id: "brew-control", name: "Brew control", group: "Controls", w: 1560, h: 250, fill: PAPER, render: () => <BrewControlFrame /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 1140, h: 250, fill: PAPER, render: () => <TasteFrame /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 1196, h: 230, fill: PAPER, render: () => <CupsFrame /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 1250, h: 290, fill: PAPER, render: () => <ButtonsFrame /> },
  { id: "levels", name: "Levels", group: "Status", w: 864, h: 200, fill: PAPER, render: () => <LevelsFrame /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 1240, h: 300, fill: PAPER, render: () => <BagCardsFrame /> },
  { id: "care", name: "Care: water, beans, descale", group: "Status", w: 1152, h: 430, fill: PAPER, render: () => <CareFrame /> },
  { id: "pairing", name: "Pairing", group: "Moments", w: 1092, h: 590, fill: PAPER, render: () => <PairingFrame /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 860, h: 370, fill: INK, render: () => <LiveActivityFrame /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 1166, h: 340, fill: PAPER, render: () => <TasteCheckFrame /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 470, h: 270, fill: PAPER, render: () => <AppIconFrame /> },
  { id: "drawing-rules", name: "The drawing rules", group: "Foundations", w: 1500, h: 540, fill: PAPER, render: () => <SystemFrame /> },
  { id: "type", name: "Type", group: "Foundations", w: 980, h: 480, fill: PAPER, render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 1120, h: 330, fill: PAPER, render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 904, h: 520, fill: PAPER, render: () => <MaterialsFrame /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1020, h: 360, fill: PAPER, render: () => <MotionFrame /> },
]


