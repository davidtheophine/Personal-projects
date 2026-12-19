import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER } from "../../brew/data"
import type { FrameSpec, Direction } from "../types"
import { Phone } from "./Phone"
import { INK, clockIn, penCircle, penCross, penTick } from "./ink"
import { BagBlock, BrewPanel, Chip, CupsRow, FieldRow, LevelRow, MachineDrawing, Masthead, Pen, Reason, Strip, TasteCheck, TasteScale, Ticket, TickBox, type TicketData } from "./parts"
import s from "./print.module.css"

/** Roaster's print: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */

const WHITE = "#FFFFFF"
const ml = (c: number) => (c * 250 >= 1000 ? `${(c * 0.25).toString()} L` : `${c * 250} ml`)
const TABLE = INK.i6

function Sheet({ children, pad = 32, style }: { children: ReactNode; pad?: number; style?: CSSProperties }) {
  return (
    <div className={`${s.scope} ${s.frame}`} style={{ padding: pad, ...style }}>
      {children}
    </div>
  )
}
function Paper({ children, pad = 32, style }: { children: ReactNode; pad?: number; style?: CSSProperties }) {
  return (
    <div className={`${s.scope} ${s.frame} ${s.paper}`} style={{ padding: pad, ...style }}>
      {children}
    </div>
  )
}
function State({ caption, children, w }: { caption: ReactNode; children: ReactNode; w?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: w, flex: "none", alignSelf: "stretch" }}>
      <div style={{ flex: 1, display: "flex", alignItems: "stretch", flexDirection: "column" }}>{children}</div>
      <div style={{ marginTop: 14, marginLeft: -12, marginRight: -12 }}>
        <Spec>{caption}</Spec>
      </div>
    </div>
  )
}

const T = (kind: TicketData["kind"], over: Partial<TicketData> = {}): TicketData => ({
  kind,
  bag: BAGS.geisha,
  cups: 2,
  strength: 0.32,
  strengthWord: "A touch brighter",
  progress: 0.42,
  stageDetail: "Pour 2 of 4",
  stageLabel: "Pouring",
  timeLeft: "2:48",
  secondsLeft: 168,
  schedule: { label: "Tomorrow", time: "7:00", inText: "in 9 h 12 min" },
  ...over,
})

/* ---------- Controls ---------- */

function BrewControl() {
  return (
    <Paper style={{ display: "grid", gridTemplateColumns: "354px 354px", gap: "36px 40px", alignContent: "start" }}>
      <State caption={<><span className="bd-spec-title">Rest</span><span>fill ink/100 · radius 2 · 56</span></>}>
        <BrewPanel mode="rest" label="Brew 2 cups" len="4:50" />
      </State>
      <State caption={<><span className="bd-spec-title">Pressed</span><span>scale .985 · inner shadow 0 1 2 · 80 ms</span></>}>
        <BrewPanel mode="pressed" label="Brew 2 cups" len="4:50" />
      </State>
      <State caption={<><span className="bd-spec-title">Can't brew, with its reason</span><span>stroke ink/24 · hatch 45° 1/6</span></>}>
        <div style={{ width: "100%" }}>
          <Reason text="Add water to brew 2 cups" action="Filled it" />
          <BrewPanel mode="off" label="Brew 2 cups" len="4:50" />
        </div>
      </State>
      <State caption={<><span className="bd-spec-title">Brewing</span><span>stroke ink/100 · fill ink/12 to progress · tap stops</span></>}>
        <BrewPanel mode="run" label="Stop brewing" len="2:48" progress={0.42} />
      </State>
    </Paper>
  )
}

function TasteControl() {
  const [v, setV] = useState(0.5)
  const rows = [
    { v: 0.12, w: "Brighter" },
    { v: 0.32, w: "A touch brighter" },
    { v: 0.72, w: "A touch richer" },
  ]
  return (
    <Paper style={{ display: "flex", gap: 40 }}>
      {rows.map((r) => (
        <State key={r.v} w={290} caption={<><span className="bd-spec-title">{r.w}</span><span>{r.v.toFixed(2)}</span></>}>
          <div>
            <div className={s.tasteWord} style={{ marginBottom: 2 }}>
              {r.w}
            </div>
            <TasteScale value={r.v} live={false} />
          </div>
        </State>
      ))}
      <State w={290} caption={<><span className="bd-spec-title">Live: drag or tap</span><span>pen 220 ms on release</span></>}>
        <div>
          <div className={s.tasteWord} style={{ marginBottom: 2 }}>
            {v < 0.2 ? "Brighter" : v < 0.4 ? "A touch brighter" : v <= 0.6 ? "Balanced" : v <= 0.8 ? "A touch richer" : "Richer"}
          </div>
          <TasteScale value={v} onChange={setV} />
        </div>
      </State>
    </Paper>
  )
}

function CupsControl() {
  const [n, setN] = useState(3)
  return (
    <Paper style={{ display: "flex", gap: 40 }}>
      {[1, 2, 8].map((c) => (
        <State key={c} w={290} caption={<><span className="bd-spec-title">{c === 2 ? "2 cups (the default)" : `${c} ${c === 1 ? "cup" : "cups"}`}</span><span>{ml(c)}</span></>}>
          <div style={{ width: 290 }}>
            <CupsRow value={c} live={false} />
            <div className={s.readout}>{`${ml(c)} water · ${c * 15} g beans`}</div>
          </div>
        </State>
      ))}
      <State w={290} caption={<><span className="bd-spec-title">Live: tap a number</span><span>circle drawn on touch</span></>}>
        <div style={{ width: 290 }}>
          <CupsRow value={n} onChange={setN} />
          <div className={s.readout}>{`${ml(n)} water · ${n * 15} g beans`}</div>
        </div>
      </State>
    </Paper>
  )
}

function ButtonsNav() {
  return (
    <Paper style={{ display: "grid", gridTemplateColumns: "354px 354px", gap: "32px 40px", alignContent: "start" }}>
      <State caption={<><span className="bd-spec-title">Primary, once a screen</span><span>the Brew panel</span></>}>
        <BrewPanel mode="rest" label="Start" len="2 cups · 4:50" />
      </State>
      <State caption={<><span className="bd-spec-title">Quiet</span><span>outline 1 ink · Stop, Done</span></>}>
        <BrewPanel mode="run" label="Done" len="Clear the ticket" progress={0} />
      </State>
      <State caption={<><span className="bd-spec-title">Links</span><span>Instrument Sans 500 15 · underline 1, offset 4</span></>}>
        <div style={{ display: "flex", gap: 28, alignItems: "center" }}>
          <span className={s.link}>Change</span>
          <span className={s.link}>Filled it</span>
          <span className={s.link}>Close</span>
          <span className={s.link}>Cancel</span>
        </div>
      </State>
      <State caption={<><span className="bd-spec-title">A row that opens the sheet</span><span>the whole line is the target</span></>}>
        <div style={{ width: "100%", borderTop: `0.5px solid ${INK.i24}`, paddingTop: 14 }}>
          <div className={s.order} style={{ padding: 0 }}>
            <span className={s.orderText}>
              For <b>2</b> cups, a touch brighter
            </span>
            <span className={s.link}>Change</span>
          </div>
        </div>
      </State>
      <State caption={<><span className="bd-spec-title">Masthead</span><span>whose machine, which room; square = connected</span></>}>
        <div style={{ width: "100%" }}>
          <Masthead />
        </div>
      </State>
      <State caption={<><span className="bd-spec-title">Sheet head</span><span>grabber 36 × 4 ink/24 · Close</span></>}>
        <div style={{ width: "100%", borderRadius: "14px 14px 0 0", boxShadow: "0 -1px 0 rgb(22 33 63 / .1), 0 -12px 32px rgb(22 33 63 / .1)", background: WHITE }}>
          <div className={s.grab} />
          <div className={s.sheetHead} style={{ paddingLeft: 18, paddingRight: 18, paddingBottom: 12 }}>
            <div>
              <div className={s.sheetKicker}>Order slip · Northline Roasters</div>
              <div className={s.nameL} style={{ fontSize: 28, lineHeight: "30px" }}>
                Hambela Natural
              </div>
            </div>
            <span className={s.link} style={{ marginTop: 14 }}>
              Close
            </span>
          </div>
        </div>
      </State>
    </Paper>
  )
}

/* ---------- Status ---------- */

function LevelsFrame() {
  const cols: { title: string; water: [number, boolean]; beans: [number, boolean]; note: string }[] = [
    { title: "Normal", water: [4, false], beans: [6, false], note: "1.1 L · 96 g" },
    { title: "Water low", water: [0, true], beans: [6, false], note: "0.2 L: tap Water once it's filled" },
    { title: "Beans low", water: [4, false], beans: [1, true], note: "18 g: about a cup" },
  ]
  return (
    <Paper style={{ display: "flex", gap: 40 }}>
      {cols.map((c) => (
        <State key={c.title} w={300} caption={<><span className="bd-spec-title">{c.title}</span><span>{c.note}</span></>}>
          <div className={s.levels} style={{ width: 300 }}>
            <LevelRow label="Water" cups={c.water[0]} capacity={6} low={c.water[1]} />
            <LevelRow label="Beans" cups={c.beans[0]} capacity={20} low={c.beans[1]} />
          </div>
        </State>
      ))}
    </Paper>
  )
}

function BagCard({ id }: { id: (typeof BAG_ORDER)[number] }) {
  const bag = BAGS[id]
  return (
    <div className={s.ticketWrap} style={{ width: 344, flex: 1, display: "flex" }}>
      <div className={s.paper} style={{ borderRadius: 6, padding: "4px 20px 20px", flex: 1 }}>
        <BagBlock bag={bag} size="l" chipW={84} />
        <div style={{ marginTop: 16 }}>
          <FieldRow n="06" label="Farm" labelW={80}>
            <span className={s.valueSans} style={{ fontSize: 14 }}>
              {bag.farm}
            </span>
          </FieldRow>
          <FieldRow n="07" label="Variety" labelW={80}>
            <span className={s.valueSans} style={{ fontSize: 14 }}>
              {bag.variety}
            </span>
          </FieldRow>
          <FieldRow n="08" label="In the bag" last labelW={80}>
            <span className={s.value} style={{ fontSize: 14 }}>
              {`${bag.leftG} of ${bag.weightG} g`}
            </span>
          </FieldRow>
        </div>
        <div className={s.tRecipe} style={{ marginTop: 14, paddingTop: 10, borderTop: `0.5px solid ${INK.ink}`, color: INK.ink }}>
          {`${bag.recipe.tempC} °C · ${bag.recipe.ratio} · ${bag.recipe.grind} · ${bag.recipe.bloomS} s`}
        </div>
      </div>
    </div>
  )
}

function BagCards() {
  return (
    <Sheet style={{ background: TABLE, display: "flex", gap: 28 }}>
      {BAG_ORDER.map((id) => (
        <State key={id} w={344} caption={<><span className="bd-spec-title">{BAGS[id].dialIn.word}</span><span>{`spot ${BAGS[id].label.colour} · ${BAGS[id].label.ink === "#FFFFFF" ? "knockout" : "overprint"}`}</span></>}>
          <BagCard id={id} />
        </State>
      ))}
    </Sheet>
  )
}

/* ---------- Moments ---------- */

function BrewTicket() {
  const doneStub = (
    <>
      <span className={s.stubLabel}>Poured at</span>
      <span className={s.stubBig}>9:46</span>
    </>
  )
  return (
    <Sheet style={{ background: TABLE, display: "flex", gap: 32 }}>
      <State w={354} caption={<><span className="bd-spec-title">Brewing</span><span>feeds from the slot · spring 170/26 · lines 45 ms</span></>}>
        <div style={{ width: 354 }}>
          <Ticket t={T("brewing")} />
        </div>
      </State>
      <State w={354} caption={<><span className="bd-spec-title">Ready to pour</span><span>every box inked</span></>}>
        <div style={{ width: 354 }}>
          <Ticket t={T("done", { bag: BAGS.hambela, cups: 4, strength: 0.72, strengthWord: "A touch richer", progress: 1 })} stub={doneStub} />
        </div>
      </State>
      <State w={354} caption={<><span className="bd-spec-title">Reserved</span><span>a schedule is a ticket bought ahead</span></>}>
        <div style={{ width: 354 }}>
          <Ticket t={T("scheduled", { bag: BAGS.pink, strength: 0.5, strengthWord: "Balanced" })} />
        </div>
      </State>
    </Sheet>
  )
}

function PairPanel({ children }: { children: ReactNode }) {
  return (
    <div className={s.paper} style={{ width: "100%", boxSizing: "border-box", flex: 1, minHeight: 488, borderRadius: 10, padding: "24px 24px 24px", display: "flex", flexDirection: "column", boxShadow: "0 0 0 0.5px rgb(22 33 63 / .3), 0 1px 1px rgb(22 33 63 / .1), 0 10px 24px rgb(22 33 63 / .07)" }}>
      {children}
    </div>
  )
}

function Pairing() {
  const step = (n: string, label: string, on: boolean, note?: string) => (
    <div style={{ display: "grid", gridTemplateColumns: "26px 1fr auto", alignItems: "center", padding: "8px 0", borderTop: `0.5px solid ${INK.i24}` }}>
      <span className={s.num}>{n}</span>
      <TickBox on={on} label={label} seed={Number(n) * 5} />
      {note && <span className={s.tSerial}>{note}</span>}
    </div>
  )
  return (
    <Sheet style={{ background: TABLE, display: "flex", gap: 28 }}>
      <State w={330} caption={<><span className="bd-spec-title">Searching</span><span>the machine in hidden line until it answers</span></>}>
        <PairPanel>
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
            <MachineDrawing w={92} ghost />
          </div>
          <div style={{ marginTop: 20 }} className={s.nameL}>
            Looking for your Ondo
          </div>
          <div style={{ marginTop: 16 }}>
            {step("01", "Plugged in, close by", true)}
            {step("02", "Bluetooth on", true)}
            {step("03", "Found it", false, "0:04")}
          </div>
          <div style={{ flex: 1 }} />
          <span className={s.link} style={{ alignSelf: "flex-start" }}>
            It isn't showing up
          </span>
        </PairPanel>
      </State>
      <State w={330} caption={<><span className="bd-spec-title">Found</span><span>the ring is the one thing lit: press it</span></>}>
        <PairPanel>
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
            <MachineDrawing w={92} ring />
          </div>
          <div className={s.sheetKicker} style={{ marginTop: 20 }}>
            Found nearby · 0.4 m
          </div>
          <div className={s.nameL}>Ondo · Kitchen</div>
          <div className={s.valueSans} style={{ color: INK.i72, marginTop: 10 }}>
            Press the round control on its front, or pair from here.
          </div>
          <div style={{ flex: 1 }} />
          <BrewPanel mode="rest" label="Pair" />
        </PairPanel>
      </State>
      <State w={330} caption={<><span className="bd-spec-title">Connected</span><span>a certificate, filled in</span></>}>
        <PairPanel>
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 4 }}>
            <MachineDrawing w={92} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 20 }}>
            <span className={s.nameL}>Connected</span>
            <svg width="22" height="22" viewBox="-2 -2 22 22" style={{ overflow: "visible" }}>
              <Pen d={penTick(18)} width={1.8} />
            </svg>
          </div>
          <div style={{ marginTop: 16, borderTop: `1px solid ${INK.ink}` }}>
            <FieldRow n="01" label="Machine">
              <span className={s.valueSans} style={{ fontSize: 14 }}>
                Ondo Brewer
              </span>
            </FieldRow>
            <FieldRow n="02" label="Room">
              <span className={s.valueSans} style={{ fontSize: 14 }}>
                Kitchen
              </span>
            </FieldRow>
            <FieldRow n="03" label="Paired" last>
              <span className={s.value} style={{ fontSize: 14 }}>
                Dec 16, 9:41
              </span>
            </FieldRow>
          </div>
          <div style={{ flex: 1 }} />
          <BrewPanel mode="rest" label="Continue" />
        </PairPanel>
      </State>
    </Sheet>
  )
}

function LiveActivity() {
  return (
    <div className={s.scope} style={{ position: "absolute", inset: 0, background: "#1B1C20", color: WHITE }}>
      {/* the Dynamic Island, compact: a stub glyph and the time left */}
      <div style={{ position: "absolute", left: "50%", top: 11, translate: "-50% 0", width: 196, height: 37, borderRadius: 19, background: "#000", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px 0 12px" }}>
        <svg width="20" height="14" viewBox="0 0 20 14">
          <rect x="0" y="0" width="20" height="14" rx="2.5" fill={WHITE} />
          <path d="M14 1.5 V12.5" stroke="#000" strokeWidth="1" strokeDasharray="1.5 1.5" />
        </svg>
        <span style={{ font: "500 15px/18px var(--mono)", color: WHITE, letterSpacing: "-0.02em" }}>2:48</span>
      </div>
      <div style={{ textAlign: "center", paddingTop: 84 }}>
        <div style={{ font: "500 17px/20px var(--sans)", color: "rgb(255 255 255 / .8)" }}>Wednesday, December 16</div>
        <div style={{ font: "600 92px/96px var(--sans)", letterSpacing: "-0.03em", marginTop: 2 }}>9:41</div>
      </div>
      <div style={{ position: "absolute", left: 16, right: 16, bottom: 40, filter: "drop-shadow(0 1px 1px rgb(0 0 0 / .3)) drop-shadow(0 10px 20px rgb(0 0 0 / .25))" }}>
        <div className={`${s.ticket} ${s.paper}`} style={{ borderRadius: 18, color: INK.ink, "--perf": "calc(100% - 44px)" } as CSSProperties}>
          <div style={{ padding: "14px 18px 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div className={s.nameL} style={{ fontSize: 24, lineHeight: "26px" }}>
                  Geisha
                </div>
                <div className={s.tSub} style={{ marginTop: 2 }}>
                  2 cups · Pour 2 of 4
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className={s.big} style={{ fontSize: 40, lineHeight: "40px" }}>
                  2:48
                </div>
              </div>
            </div>
            <Strip progress={0.42} height={8} labels={false} />
          </div>
          <div className={s.perfLine} />
          <div style={{ height: 44, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 18px" }}>
            <span className={s.stubLabel}>Ondo, Kitchen</span>
            <span className={s.stubBig} style={{ fontSize: 14 }}>
              Ready at {clockIn(168)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function TasteCheckFrame() {
  const [m, setM] = useState<number | null>(null)
  return (
    <Paper style={{ display: "flex", gap: 40 }}>
      <State w={330} caption={<><span className="bd-spec-title">After the cup</span><span>optional; nothing crossed</span></>}>
        <TasteCheck mark={null} width={330} />
      </State>
      <State w={330} caption={<><span className="bd-spec-title">Crossed: bright</span><span>the next cup's change prints under it</span></>}>
        <TasteCheck mark={1} width={330} />
      </State>
      <State w={330} caption={<><span className="bd-spec-title">Live: cross one</span><span>pen 220 ms</span></>}>
        <TasteCheck mark={m} onMark={setM} draw width={330} />
      </State>
    </Paper>
  )
}

function AppIcon() {
  const icon = (size: number) => {
    const r = size * 0.225
    return (
      <div style={{ width: size, height: size, borderRadius: r, overflow: "hidden", position: "relative", boxShadow: "0 0 0 0.5px rgb(22 33 63 / .25), 0 1px 1px rgb(22 33 63 / .1), 0 8px 18px rgb(22 33 63 / .08)" }} className={s.paper}>
        <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute", inset: 0 }}>
          <circle cx="50" cy="36" r="15" fill="none" stroke={INK.ink} strokeWidth="2.2" />
          <circle cx="50" cy="36" r="21" fill="none" stroke={INK.ink} strokeWidth="0.9" />
          <rect x="0" y="68" width="100" height="32" fill={INK.ink} />
          <path d="M6 68 H94" stroke={WHITE} strokeWidth="1.4" strokeDasharray="2.4 2.6" />
        </svg>
      </div>
    )
  }
  return (
    <Paper style={{ display: "flex", gap: 36 }}>
      <State w={240} caption={<><span className="bd-spec-title">At 180</span><span>from 1024</span></>}>{icon(180)}</State>
      <State w={130} caption={<><span className="bd-spec-title">Home screen</span><span>60</span></>}>{icon(60)}</State>
      <State w={110} caption={<><span className="bd-spec-title">Spotlight</span><span>40</span></>}>{icon(40)}</State>
    </Paper>
  )
}

/* ---------- Foundations ---------- */

function TypeFrame() {
  const row = (role: string, spec: string, el: ReactNode) => (
    <div style={{ display: "grid", gridTemplateColumns: "200px 1fr", gap: 24, alignItems: "baseline", padding: "14px 0", borderTop: `0.5px solid ${INK.i24}` }}>
      <div>
        <div className={s.label}>{role}</div>
        <div className={s.tSerial} style={{ marginTop: 6, whiteSpace: "normal" }}>
          {spec}
        </div>
      </div>
      <div style={{ minWidth: 0 }}>{el}</div>
    </div>
  )
  return (
    <Paper>
      {row("The coffee's name", "Newsreader 400 · 56/52 · −2.5%", <div className={s.name} style={{ margin: 0 }}>Pink Bourbon Thermal Shock</div>)}
      {row("Roaster, notes, the taste word", "Newsreader Italic 400 · 18/24, 26/28", <div style={{ display: "flex", gap: 24, alignItems: "baseline" }}><span className={s.tasteWord}>A touch brighter</span><span className={s.roaster}>Low Tide Coffee</span></div>)}
      {row("Figures and recipes", "IBM Plex Mono 400 · 60/50, 15/20, 11.5/14 · tabular", <div style={{ display: "flex", gap: 24, alignItems: "baseline" }}><span className={s.big}>3:12</span><span className={s.tRecipe} style={{ color: INK.ink }}>93 °C · 1:16 · Medium-fine · bloom 50 s</span></div>)}
      {row("Fields and UI", "Instrument Sans 500 12, 400 15, 600 17 · underline 0.5", <div style={{ display: "flex", gap: 24, alignItems: "baseline" }}><span className={s.label}><span className={s.num}>03</span>Altitude</span><span className={s.valueSans}>Add water to brew 2 cups</span><span style={{ font: "600 17px/20px var(--sans)" }}>Brew 2 cups</span></div>)}
    </Paper>
  )
}

function ColourFrame() {
  const sw = (hex: string, name: string, job: string, border = false) => (
    <div style={{ width: 112 }}>
      <div style={{ height: 72, background: hex, borderRadius: 2, boxShadow: border ? `inset 0 0 0 0.5px ${INK.i24}` : undefined }} />
      <div className={s.label} style={{ marginTop: 10 }}>
        {name}
      </div>
      <div className={s.tSerial} style={{ marginTop: 4 }}>
        {hex.toUpperCase()}
      </div>
      <div className={s.stubLabel} style={{ marginTop: 6, fontSize: 12, lineHeight: "15px" }}>
        {job}
      </div>
    </div>
  )
  return (
    <Paper style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div style={{ display: "flex", gap: 16 }}>
        {sw(INK.paper, "paper", "the stock, with its texture", true)}
        {sw(INK.ink, "ink/100", "blue-black: print and pen")}
        {sw(INK.i72, "ink/72", "body, values")}
        {sw(INK.i48, "ink/48", "numbers, captions")}
        {sw(INK.i24, "ink/24", "rules, hatch")}
        {sw(INK.i12, "ink/12", "progress, smoked glass")}
      </div>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", borderTop: `0.5px solid ${INK.i24}`, paddingTop: 20 }}>
        <div style={{ width: 240 }}>
          <div className={s.label}>Spot, one per bag (a mode)</div>
          <div className={s.valueSans} style={{ color: INK.i72, fontSize: 13, lineHeight: "18px", marginTop: 8 }}>
            The roaster's colour, on its own label chip and nowhere else. The ink overprints it, or knocks out to paper.
          </div>
        </div>
        {BAG_ORDER.map((id) => (
          <div key={id} style={{ width: 112 }}>
            <Chip bag={BAGS[id]} w={112} h={72} />
            <div className={s.label} style={{ marginTop: 10 }}>
              {`spot/${id}`}
            </div>
            <div className={s.tSerial} style={{ marginTop: 4 }}>
              {BAGS[id].label.colour}
            </div>
          </div>
        ))}
      </div>
    </Paper>
  )
}

function MaterialsFrame() {
  const tile = (name: string, figma: string, el: ReactNode) => (
    <div style={{ width: 196, flex: "none", display: "flex", flexDirection: "column" }}>
      <div style={{ height: 168, position: "relative", display: "grid", placeItems: "center", background: TABLE, borderRadius: 2, overflow: "hidden" }}>{el}</div>
      <div style={{ marginLeft: -12, marginRight: -12, marginTop: 10 }}>
        <Spec>
          <span className="bd-spec-title">{name}</span>
          <span className="bd-spec-figma">{figma}</span>
        </Spec>
      </div>
    </div>
  )
  return (
    <Paper style={{ display: "flex", gap: 20 }}>
      {tile("Stock, grain shown 3×", "Texture 1 / r .4 + Noise mono 5%", <div className={s.paperZoom} style={{ position: "absolute", inset: 0 }} />)}
      {tile("Spot + halftone", "Halftone shader 45°, cell 4", <Chip bag={BAGS.pink} w={196} h={168} style={{ borderRadius: 0 }} />)}
      {tile(
        "Die-cut + perforation",
        "Boolean subtract r 7 · dash 2/3",
        <div style={{ width: 150, filter: "var(--lift)" }}>
          <div className={`${s.ticket} ${s.paper}`} style={{ height: 110, "--perf": "70px" } as CSSProperties}>
            <div style={{ height: 70 }} />
            <div className={s.perfLine} />
          </div>
        </div>,
      )}
      {tile(
        "Lift",
        "Drop .5 35% · 1/1 12% · 10/18 8%",
        <div style={{ width: 120, height: 80, borderRadius: 6, background: WHITE, filter: "var(--lift)" }} />,
      )}
      {tile(
        "Pen",
        "Vector 1.6 round · Motion trim path",
        <svg width="150" height="80" viewBox="0 0 150 80" style={{ overflow: "visible" }}>
          <text x="40" y="47" textAnchor="middle" style={{ font: "400 22px var(--mono)" }} fill={INK.ink}>
            2
          </text>
          <Pen d={penCircle(40, 40, 18, 15, 7)} width={1.6} />
          <rect x="94.5" y="28.5" width="22" height="22" rx="2" fill="none" stroke={INK.ink} />
          <g transform="translate(96 30)">
            <Pen d={penCross(20, 4)} width={1.6} />
          </g>
        </svg>,
      )}
    </Paper>
  )
}

/** Motion specimens loop on their own clock (the only frames allowed to run one) */
function useLoop(ms: number) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN((x) => x + 1), ms)
    return () => clearInterval(id)
  }, [ms])
  return { n, reduce }
}

function FeedSpecimen() {
  const { n, reduce } = useLoop(2600)
  return (
    <div style={{ width: 340, height: 372, overflow: "hidden", position: "relative", borderTop: `1px solid ${INK.ink}` }}>
      <div style={{ padding: "0 12px 30px" }}>
        <motion.div key={n} initial={reduce ? { opacity: 0 } : { y: "-104%" }} animate={{ y: 0, opacity: 1 }} transition={reduce ? { duration: 0.16 } : { type: "spring", stiffness: 170, damping: 26 }}>
          <Ticket t={T("brewing", { bag: BAGS.hambela, progress: 0.06, stageDetail: "Heating", stageLabel: "Heating", timeLeft: "4:33", secondsLeft: 273, strength: 0.5, strengthWord: "Balanced" })} animate={!reduce} showName={false} />
        </motion.div>
      </div>
    </div>
  )
}

function PressSpecimen() {
  const [down, setDown] = useState(false)
  return (
    <div style={{ width: 300 }} onPointerDown={() => setDown(true)} onPointerUp={() => setDown(false)} onPointerLeave={() => setDown(false)}>
      <BrewPanel mode={down ? "pressed" : "rest"} label="Brew 2 cups" len="4:50" />
      <div className={s.cap} style={{ textAlign: "center" }}>
        Press and hold
      </div>
    </div>
  )
}

function MotionFrame() {
  return (
    <div className={`${s.scope} ${s.frame} ${s.paper}`} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr" }}>
      <MotionSpec title="The ticket feeds out" timing="≈ 620 ms, lines 45 ms apart" easing="spring 170 / 26 / 1" figma="Motion: y −104% → 0 under a clip; text stagger by line, y 6 → 0">
        <FeedSpecimen />
      </MotionSpec>
      <MotionSpec title="Circle one" timing="220 ms on touch" easing="cubic .4, 0, .2, 1" figma="Motion: trim path end 0 → 100% on the pen vector">
        <PenLoop />
      </MotionSpec>
      <MotionSpec title="Press" timing="80 ms in, 120 ms out" easing="cubic .3, 0, .2, 1" figma="Interactive component: scale .985 + inner shadow 0 1 2">
        <PressSpecimen />
      </MotionSpec>
    </div>
  )
}

function PenLoop() {
  const { n, reduce } = useLoop(1100)
  const v = [2, 5, 3, 7, 1, 4][n % 6]
  return (
    <div style={{ width: 290 }}>
      <div className={s.cups}>
        {Array.from({ length: 8 }, (_, k) => (
          <span key={k} className={s.cup} style={{ display: "grid", placeItems: "center" }}>
            {k + 1}
            {k + 1 === v && (
              <svg width="40" height="40" viewBox="-20 -20 40 40" style={{ position: "absolute", left: "50%", top: "50%", translate: "-50% -50%", overflow: "visible" }}>
                <Pen key={n} d={penCircle(0, 0.5, 14, 12.5, v * 3 + 1)} draw={!reduce} width={1.5} />
              </svg>
            )}
          </span>
        ))}
      </div>
      <div className={s.readout}>{`${ml(v)} water · ${v * 15} g beans`}</div>
    </div>
  )
}

const phone = (state: "ready" | "brewing" | "scheduled" | "water", bag = BAGS.geisha, screen: "home" | "brew" = "home") => () => <PhoneShot Phone={Phone} state={state} bag={bag} screen={screen} />

const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: phone("ready") },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: phone("brewing", BAGS.hambela) },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: phone("ready", BAGS.pink, "brew") },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: phone("water", BAGS.pink) },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: phone("scheduled", BAGS.hambela) },
  { id: "brew-control", name: "Brew control", group: "Controls", w: 812, h: 330, fill: WHITE, render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 1344, h: 210, fill: WHITE, render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 1344, h: 180, fill: WHITE, render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 812, h: 470, fill: WHITE, render: () => <ButtonsNav /> },
  { id: "levels", name: "Levels", group: "Status", w: 1084, h: 200, fill: WHITE, render: () => <LevelsFrame /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 1152, h: 640, fill: TABLE, render: () => <BagCards /> },
  { id: "brew-ticket", name: "Brew ticket", group: "Moments", w: 1190, h: 540, fill: TABLE, render: () => <BrewTicket /> },
  { id: "pairing", name: "Pairing", group: "Moments", w: 1110, h: 640, fill: TABLE, render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 560, fill: "#1B1C20", render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 1134, h: 220, fill: WHITE, render: () => <TasteCheckFrame /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 620, h: 310, fill: WHITE, render: () => <AppIcon /> },
  { id: "type", name: "Type", group: "Foundations", w: 940, h: 470, fill: WHITE, render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 816, h: 380, fill: WHITE, render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1144, h: 270, fill: WHITE, render: () => <MaterialsFrame /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1260, h: 520, fill: WHITE, render: () => <MotionFrame /> },
]

export const direction: Direction = { id: "print", name: "Roaster's print", idea: "The card in the box", Phone, frames }
