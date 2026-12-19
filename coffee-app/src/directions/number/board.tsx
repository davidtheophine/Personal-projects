import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { MotionSpec, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, strengthWord } from "../../brew/data"
import type { Bag, Brew, StateId } from "../../brew/types"
import { useBrew } from "../../brew/useBrew"
import { BrewSheet, Screen } from "./Phone"
import { Circle, CloseGlyph, DropGlyph, Keypad, Label, Level, Pill, Roll, ScanGlyph, Status, TabPill, TasteScale, Word, stepLabel, strengthOf, surface } from "./parts"
import s from "./number.module.css"

/** The number's frames: each element as the thing itself, at 1×, its states side by side */

const GEISHA = BAGS.geisha
const HAMBELA = BAGS.hambela
const PINK = BAGS.pink

function Frame({ children, bag = GEISHA, className, style }: { children: ReactNode; bag?: Bag; className?: string; style?: CSSProperties }) {
  return (
    <div className={`${s.ink} ${s.frame} ${className ?? ""}`} style={{ ...surface(bag), ...style }}>
      {children}
    </div>
  )
}
function Cell({ spec, children, w, className }: { spec: ReactNode; children: ReactNode; w?: number; className?: string }) {
  return (
    <div className={`${s.cell} ${className ?? ""}`} style={w ? { width: w } : undefined}>
      <div className={s.cellStage}>{children}</div>
      <Spec>{spec}</Spec>
    </div>
  )
}

/** A frozen brew in any phase, for screens the State pill can't reach (the cup ready) */
function useFrozen(state: StateId, patch: Partial<Brew> = {}): Brew {
  const brew = useBrew(state, { still: true })
  return { ...brew, ...patch }
}

export function DoneShot({ bag }: { bag: Bag }) {
  const brew = useFrozen("ready", { phase: "done", progress: 1 })
  return (
    <div className="bd-phone">
      <Screen brew={brew} bag={bag} />
    </div>
  )
}

export function StateShot({ state, bag, sheet }: { state: StateId; bag: Bag; sheet?: boolean }) {
  const brew = useBrew(state, { still: true })
  return (
    <div className="bd-phone">
      <Screen brew={brew} bag={bag} sheet={sheet} />
    </div>
  )
}

/* ---------- Controls ---------- */

export function BrewControl() {
  return (
    <Frame className={s.grid2}>
      <Cell spec={<><span className="bd-spec-title">Rest</span><span>Pill 56 · fill ink/1 · label 17/600</span></>}>
        <div className={s.actions}>
          <Pill kind="quiet">Adjust</Pill>
          <Pill>Brew</Pill>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Pressed</span><span>scale 0.97 · spring 700/40 · within 120 ms</span></>}>
        <div className={s.actions}>
          <Pill kind="quiet">Adjust</Pill>
          <Pill pressed>Brew</Pill>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Disabled, with its reason</span><span>fill/off · the reason above, body 17/500</span></>}>
        <p className={s.reason}>Add water to brew 2 cups</p>
        <div className={s.actions}>
          <Pill kind="quiet">Adjust</Pill>
          <Pill kind="off">Brew</Pill>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Brewing</span><span>the figure carries the progress · Stop is quiet</span></>}>
        <p className={s.reason}>
          <span className={s.inlineFigure}>2:48</span> left · Pouring
        </p>
        <div className={s.actions}>
          <Pill kind="quiet">Stop</Pill>
        </div>
      </Cell>
    </Frame>
  )
}

export function TasteControl() {
  const rows: { step: number; bag: Bag }[] = [
    { step: -1, bag: GEISHA },
    { step: 0, bag: HAMBELA },
    { step: 2, bag: PINK },
  ]
  return (
    <Frame className={s.stack}>
      {rows.map(({ step }) => (
        <Cell
          key={step}
          spec={
            <>
              <span className="bd-spec-title">{stepLabel(step)}</span>
              <span>“{strengthWord(strengthOf(step))}”</span>
              <span>ring 2 ink/1 · figure/small 30</span>
            </>
          }
        >
          <p className={s.word}>{strengthWord(strengthOf(step))}</p>
          <TasteScale step={step} />
        </Cell>
      ))}
    </Frame>
  )
}

export function CupsControl() {
  return (
    <Frame className={s.row}>
      {[2, 6].map((n) => (
        <Cell key={n} w={362} spec={<><span className="bd-spec-title">{n} cups</span><span>figure/sheet 208 · keypad 4 × 2, digits only · ring on the chosen</span></>}>
          <div className={s.sheetFigureFlat}>
            <Roll value={String(n)} className={s.figureSheet} />
            <span className={s.unit}>cups</span>
          </div>
          <div className={s.keypadFlat}>
            <Keypad value={n} />
          </div>
        </Cell>
      ))}
    </Frame>
  )
}

export function ButtonsNav() {
  return (
    <Frame className={s.navBoard}>
      <Cell spec={<><span className="bd-spec-title">Pills</span><span>primary (once a screen) · quiet · off</span></>}>
        <div className={s.pillSet}>
          <Pill>Brew now</Pill>
          <Pill kind="quiet">Schedule</Pill>
          <Pill kind="off">Start</Pill>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Circles</span><span>44 · fill/quiet · 1.8 line</span></>}>
        <div className={s.circleSet}>
          <Circle label="Scan a new bag">
            <ScanGlyph />
          </Circle>
          <Circle label="Close">
            <CloseGlyph />
          </Circle>
          <button type="button" className={s.machine}>
            <span className={s.machineDot} aria-hidden />
            Kitchen
          </button>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Tab pill</span><span>270 × 62 · lift · the active slot shows the live figure</span></>}>
        <div className={s.tabSet}>
          <TabPill live="2" />
          <TabPill live="2:48" />
          <TabPill live="7:00" active="bags" />
        </div>
      </Cell>
    </Frame>
  )
}

/* ---------- Status ---------- */

export function Levels() {
  return (
    <Frame className={s.stack}>
      <Cell spec={<><span className="bd-spec-title">Normal</span><span>figure/small 40 · caption 13 · read in cups</span></>}>
        <div className={s.levels} style={{ marginBottom: 0 }}>
          <Level cups={4} what="water" low={false} />
          <Level cups={6} what="beans" low={false} />
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Low</span><span>the word “Low” on a 1.5 ink ring, beside the figure</span></>}>
        <div className={s.levels} style={{ marginBottom: 0 }}>
          <Level cups={1} what="water" low />
          <Level cups={1} what="beans" low />
        </div>
      </Cell>
    </Frame>
  )
}

export function BagCards() {
  return (
    <Frame className={s.row}>
      {BAG_ORDER.map((id) => {
        const bag = BAGS[id]
        const cups = Math.floor(bag.leftG / 15)
        return (
          <Cell key={id} w={220} spec={<><span className="bd-spec-title">{bag.name}</span><span>fill bag/label · ink bag/ink · radius 28</span></>}>
            <article className={s.bagCard} style={{ background: bag.label.colour, color: bag.label.ink }}>
              <div className={s.bagTop}>
                <span>{bag.roaster}</span>
                <span className={s.bagDial}>{bag.dialIn.word}</span>
              </div>
              <div className={s.bagFigure}>
                <Roll value={String(cups)} className={s.bagRoll} />
                <span className={s.bagUnit}>cups left</span>
              </div>
              <h3 className={s.bagName}>{bag.name}</h3>
              <p className={s.bagMeta}>
                {bag.country} · {bag.process}
              </p>
            </article>
          </Cell>
        )
      })}
    </Frame>
  )
}

/* ---------- Moments ---------- */

function MiniScreen({ figure, unit, word, quiet, action, bag = GEISHA }: { figure: string; unit?: string; word: ReactNode; quiet: string; action: ReactNode; bag?: Bag }) {
  return (
    <div className={`${s.mini} ${s.ink}`} style={surface(bag)}>
      <Status />
      <section className={s.hero}>
        <div className={s.figureButton}>
          <Roll value={figure} className={s.figureSheet} />
          {unit && <span className={s.unit}>{unit}</span>}
        </div>
        <p className={s.wordLine}>{word}</p>
        <p className={s.quiet}>{quiet}</p>
      </section>
      <div className={s.miniFoot}>{action}</div>
    </div>
  )
}

export function Pairing() {
  return (
    <Frame className={s.row}>
      <Cell w={402} className={s.flush} spec={<><span className="bd-spec-title">Searching</span><span>the count of machines found, 0</span></>}>
        <MiniScreen figure="0" unit="found" word="Looking for Ondo" quiet="Keep your phone near the machine." action={<Pill kind="quiet">Cancel</Pill>} />
      </Cell>
      <Cell w={402} className={s.flush} spec={<><span className="bd-spec-title">Found</span><span>0 rolls to 1 · roll spring 420/34</span></>}>
        <MiniScreen
          figure="1"
          unit="found"
          word="Ondo · Kitchen"
          quiet="Press the round control on its front to pair."
          action={<Pill>Pair</Pill>}
        />
      </Cell>
      <Cell w={402} className={s.flush} spec={<><span className="bd-spec-title">Connected</span><span>first thing it says: what it can brew now</span></>}>
        <MiniScreen
          figure="4"
          unit="cups"
          word="Kitchen · Connected"
          quiet="Water and beans for four. Scan a bag to start."
          action={<Pill>Scan a bag</Pill>}
        />
      </Cell>
    </Frame>
  )
}

export function LiveActivity() {
  return (
    <div className={`${s.ink} ${s.lock}`} style={{ ["--ink-rgb" as string]: "255 255 255" }}>
      <div className={s.island}>
        <span className={s.islandLead}>
          <DropGlyph />
        </span>
        <span className={s.islandTrail}>2:48</span>
      </div>
      <div className={s.lockDate}>Tuesday 16 December</div>
      <div className={s.lockTime}>7:01</div>
      <div className={s.activity}>
        <div className={s.activityMain}>
          <Roll value="2:48" className={s.activityFigure} />
          <div className={s.activityWords}>
            <span className={s.activityWord}>Pouring</span>
            <span className={s.activityQuiet}>Pour 2 of 4</span>
          </div>
        </div>
        <div className={s.activityFoot}>
          <Label bag={HAMBELA} className={s.activityLabel} />
          <span className={s.activityQuiet}>2 cups · Kitchen</span>
        </div>
      </div>
      <div className={s.lockSpec}>
        <Spec>
          <span className="bd-spec-title">Lock screen and Dynamic Island</span>
          <span>the figure and the stage word; the bag label the only hue</span>
        </Spec>
      </div>
    </div>
  )
}

export function TasteCheck() {
  return (
    <Frame className={s.row}>
      {[
        { step: 0, bag: GEISHA, next: "Next cup the same." },
        { step: -1, bag: PINK, next: "Next cup a touch richer: 94 °C, 1:15.5." },
      ].map(({ step, bag, next }) => (
        <Cell key={step} w={402} className={s.flush} spec={<><span className="bd-spec-title">{step === 0 ? "Just right" : "A touch too bright"}</span><span>the figure you set, by a row of figures</span></>}>
          <div className={`${s.checkSheet} ${s.ink}`} style={surface(bag)}>
            <div className={s.grabber} aria-hidden />
            <p className={s.checkAsk}>
              <Label bag={bag} className={s.hang} />
              <span className={s.checkQ}>How was it?</span>
            </p>
            <div className={s.sheetFigureFlat}>
              <Roll value={stepLabel(step)} className={s.figureSheet} />
            </div>
            <p className={s.word}>{step === 0 ? "Just right" : "A touch too bright"}</p>
            <TasteScale step={step} left="Too bright" right="Too rich" />
            <p className={s.checkNext}>{next}</p>
            <div className={s.actions}>
              <Pill>Save</Pill>
            </div>
          </div>
        </Cell>
      ))}
    </Frame>
  )
}

export function AppIcon() {
  return (
    <Frame className={s.iconBoard}>
      {[180, 120, 60].map((n) => (
        <Cell key={n} spec={<><span className="bd-spec-title">{n}</span><span>{n === 180 ? "1024 master · the 0 that is the O" : n === 120 ? "Home @2x" : "@3x"}</span></>}>
          <div className={s.iconTile} style={{ width: n, height: n, borderRadius: n * 0.225 }}>
            <span style={{ fontSize: n * 1.02 }}>0</span>
          </div>
        </Cell>
      ))}
    </Frame>
  )
}

/* ---------- Foundations ---------- */

export function Type() {
  return (
    <Frame className={s.typeBoard}>
      <div className={s.typeMain}>
        <Cell spec={<><span className="bd-spec-title">figure/display</span><span>Archivo 276 / 0.8 · wght 520 · wdth 62 · −4% · tnum</span></>}>
          <Roll value="3:12" className={s.figure} />
        </Cell>
        <Cell spec={<><span className="bd-spec-title">figure/sheet</span><span>Archivo 208 · the unit in word, ink/2, on the baseline</span></>}>
          <div className={s.sheetFigureFlat}>
            <Roll value="8" className={s.figureSheet} />
            <span className={s.unit}>cups</span>
          </div>
        </Cell>
      </div>
      <div className={s.typeSide}>
        <Cell spec={<><span className="bd-spec-title">figure/small</span><span>Archivo 40 · wght 520 · wdth 62</span></>}>
          <span className={s.levelFigure}>
            <Roll value="12345678" />
          </span>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">word</span><span>Archivo 28 / 34 · wght 540 · wdth 100 · −2%</span></>}>
          <p className={s.word}>A touch brighter</p>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">body</span><span>Archivo 17 / 22 · wght 420 · −0.5%</span></>}>
          <p className={s.quiet} style={{ marginTop: 0 }}>
            2 cups, in 9 h 12 min
          </p>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">label</span><span>Archivo 17 / 22 · wght 600</span></>}>
          <p className={s.typeLabel}>Brew now</p>
        </Cell>
        <Cell spec={<><span className="bd-spec-title">caption</span><span>Archivo 13 / 16 · wght 450 · ink/2</span></>}>
          <p className={s.levelWord} style={{ marginTop: 0 }}>
            cups of beans
          </p>
        </Cell>
      </div>
    </Frame>
  )
}

export function Colour() {
  const inks = [
    { name: "ground", v: "#FFFFFF", bg: "#ffffff", fg: "#0a0a0a", ring: true },
    { name: "ink/1", v: "#0A0A0A", bg: "#0a0a0a", fg: "#ffffff" },
    { name: "ink/2", v: "ink/1 · 56%", bg: "rgb(10 10 10 / .56)", fg: "#ffffff" },
    { name: "ink/3", v: "ink/1 · 34%", bg: "rgb(10 10 10 / .34)", fg: "#ffffff" },
    { name: "fill/quiet", v: "ink/1 · 6%", bg: "rgb(10 10 10 / .06)", fg: "#0a0a0a" },
    { name: "fill/off", v: "#BDBDBD", bg: "#bdbdbd", fg: "#ffffff" },
  ]
  return (
    <Frame className={s.colourBoard}>
      <Cell spec={<><span className="bd-spec-title">number · Paper</span><span>one ink in four strengths; no state colour</span></>}>
        <div className={s.swatches}>
          {inks.map((c) => (
            <div key={c.name} className={s.swatch} style={{ background: c.bg, color: c.fg, boxShadow: c.ring ? "inset 0 0 0 1px rgb(10 10 10 / .1)" : undefined }}>
              <span className={s.swatchName}>{c.name}</span>
              <span className={s.swatchValue}>{c.v}</span>
            </div>
          ))}
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">bag · a mode per coffee</span><span>bag/label + bag/ink · once a screen, or the ground on the cup ready</span></>}>
        <div className={s.bagSwatches}>
          {BAG_ORDER.map((id) => {
            const b = BAGS[id]
            return (
              <div key={id} className={s.bagSwatch} style={{ background: b.label.colour, color: b.label.ink }}>
                <span className={s.bagSwatchFigure}>{b.label.colour.slice(1)}</span>
                <span className={s.swatchName}>{b.name}</span>
              </div>
            )
          })}
        </div>
      </Cell>
    </Frame>
  )
}

export function Materials() {
  return (
    <Frame className={s.materialsBoard}>
      <Cell spec={<><span className="bd-spec-title">Ground</span><span>Fill ground #FFF · no effect: the paper is flat</span></>}>
        <div className={s.matGround}>
          <span className={s.levelFigure}>
            <Roll value="2" />
          </span>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Label block</span><span>Fill bag/label · radius 6 · no shadow (it is print)</span></>}>
        <p className={s.word}>
          <Label bag={PINK} />
        </p>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Digit window, mid-roll</span><span>Progressive layer blur 0 → 10, top and bottom 12% (mask in code)</span></>}>
        <div className={s.midRoll}>
          <span className={`${s.slot} ${s.midSlot}`}>
            <span className={s.sizer}>3</span>
            <span className={s.glyph} style={{ transform: "translateY(50%)", opacity: 0.3 }}>
              2
            </span>
            <span className={s.glyph} style={{ transform: "translateY(-16%)", opacity: 0.95 }}>
              1
            </span>
          </span>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Lift</span><span>Drop shadow 0 1 2 #000 8% + 0 12 32 #000 8% · tab pill, sheet</span></>}>
        <div className={s.matLift}>
          <TabPill live="2" />
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Sheet</span><span>Fill #FFF · radius 40 top · lift · over scrim #000 24%</span></>}>
        <div className={s.matSheet}>
          <div className={s.matSheetBody}>
            <div className={s.grabber} aria-hidden />
          </div>
        </div>
      </Cell>
      <Cell spec={<><span className="bd-spec-title">Ink pill</span><span>Fill ink/1 · no shadow, no glass: flat print</span></>}>
        <div className={s.actions} style={{ width: 200 }}>
          <Pill>Brew</Pill>
        </div>
      </Cell>
    </Frame>
  )
}

/* ---------- Motion ---------- */

function useTick(ms: number) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setN((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
  return n
}
function CountdownSpecimen() {
  const n = useTick(1000)
  const left = 192 - (n % 30)
  return <Roll value={`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`} className={s.figureSpec} />
}
function CupsSpecimen() {
  const n = useTick(1300)
  const seq = [2, 3, 6, 1, 8, 4]
  const v = seq[n % seq.length]
  return (
    <div className={s.cupsSpec}>
      <Roll value={String(v)} className={s.figureSpec} />
      <div className={s.cupsSpecKeys}>
        <Keypad value={v} />
      </div>
    </div>
  )
}
function WordSpecimen() {
  const n = useTick(1600)
  const words = ["Balanced", "A touch brighter", "Brighter", "A touch richer"]
  return (
    <p className={s.word}>
      <Word text={words[n % words.length]} />
    </p>
  )
}

export function MotionBoard() {
  return (
    <Frame className={s.motionBoard}>
      <MotionSpec title="Digit roll" timing="per digit · stagger 40 ms" easing="spring 420 / 34 / 1" figma="Motion · text stagger per letter · spring">
        <CountdownSpecimen />
      </MotionSpec>
      <MotionSpec title="Cups, keyed in" timing="ring 220 ms · figure rolls up or down" easing="cubic (0.2, 0.8, 0.2, 1) · spring 420 / 34" figma="Variable cups → figure · smart animate">
        <CupsSpecimen />
      </MotionSpec>
      <MotionSpec title="The word" timing="260 ms · 14 ms per letter · exit 120 ms" easing="cubic (0.2, 0.8, 0.2, 1)" figma="Motion · text stagger per letter · y 0.45 em">
        <WordSpecimen />
      </MotionSpec>
    </Frame>
  )
}

export { BrewSheet }
