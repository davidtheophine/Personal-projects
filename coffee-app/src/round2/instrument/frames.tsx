import type { ReactNode } from "react"
import { Plus } from "lucide-react"
import { BAGS } from "../../brew/data"
import type { Bag } from "../../brew/types"
import { Spec } from "../../board/Board"
import type { HomeState } from "../types"
import { useHome } from "../useHome"
import { CoffeeCard, CoffeeList, Gauges, Key, RoundKey, Segmented } from "./parts"
import s from "./instrument.module.css"

/** Instrument's part and foundation frames: the thing itself at 1×, states side by side, an inspector line under each */

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
const Face = ({ children, col }: { children: ReactNode; col?: boolean }) => <div className={cx(s.tokens, s.face, s.frame)} style={col ? { flexDirection: "column" } : undefined}>{children}</div>
const Title = ({ children }: { children: ReactNode }) => <span className="bd-spec-title">{children}</span>
const Figma = ({ children }: { children: ReactNode }) => <span className="bd-spec-figma">{children}</span>

/* ---------- the main element, in every state ---------- */

const HERO: { state: HomeState; bag: Bag; name: string; says: string; figma: string }[] = [
  { state: "ready", bag: BAGS.geisha, name: "Ready", says: "water and beans enough; the carafe empty, a cell a cup", figma: "well 36 × 280 r 18 · fx/well · cell white 34% · fill ink/1" },
  { state: "water", bag: BAGS.hambela, name: "Low on water", says: "the line this brew needs, above the level: the shortfall", figma: "need line 2 px red, ±14 · shortfall red 16%" },
  { state: "brewing", bag: BAGS.pink, name: "Brewing", says: "the tank drops as the carafe fills", figma: "fill h = progress × cups, no easing" },
  { state: "done", bag: BAGS.geisha, name: "Ready to pour", says: "the carafe full", figma: "every cell ink/1" },
  { state: "offline", bag: BAGS.hambela, name: "Offline", says: "at rest, dimmed, the figures dashes", figma: "wells and figures 45% · –.– L" },
]

function HeroPanel({ state, bag, name, says, figma }: (typeof HERO)[number]) {
  const home = useHome(state, bag, { still: true })
  return (
    <div className={s.frameCol}>
      <div className={s.heroStage}>
        <Gauges home={home} onCups={() => {}} />
      </div>
      <Spec>
        <Title>{name}</Title>
        <span>{says}</span>
        <Figma>{figma}</Figma>
      </Spec>
    </div>
  )
}

export function HeroFrame() {
  return (
    <Face>
      {HERO.map((h) => (
        <HeroPanel key={h.state} {...h} />
      ))}
    </Face>
  )
}

/* ---------- buttons ---------- */

const SIZES = [
  { id: "small", label: "Small", sub: "180 ml" },
  { id: "mug", label: "Mug", sub: "250 ml" },
  { id: "large", label: "Large", sub: "350 ml" },
]

type Cell = { state: string; el: ReactNode; figma: string }
const BUTTON_ROWS: { name: string; cells: Cell[] }[] = [
  {
    name: "Primary key",
    cells: [
      { state: "rest", el: <Key>Brew 2 cups</Key>, figma: "h 56 r 28 · ink/1 + linear white 7→0% · fx/ink-key" },
      { state: "pressed", el: <Key pressed>Brew 2 cups</Key>, figma: "scale .98 · fx/ink-pressed · 100 ms" },
      { state: "disabled", el: <Key disabled>Brew 2 cups</Key>, figma: "ink/1 6% · no shadow · label ink/3" },
    ],
  },
  {
    name: "Secondary key",
    cells: [
      { state: "rest", el: <Key tone="secondary">Stop</Key>, figma: "h 56 r 28 · alu/plate · fx/raised" },
      { state: "pressed", el: <Key tone="secondary" pressed>Stop</Key>, figma: "alu/face · fx/pressed · scale .98" },
      { state: "disabled", el: <Key tone="secondary" disabled>Stop</Key>, figma: "ink/1 6% · label ink/3" },
    ],
  },
  {
    name: "Quiet key",
    cells: [
      { state: "rest", el: <Key tone="quiet">Scan again</Key>, figma: "h 44 · no fill · label ink/1" },
      { state: "pressed", el: <Key tone="quiet" pressed>Scan again</Key>, figma: "ink/1 6% · r 22" },
      { state: "disabled", el: <Key tone="quiet" disabled>Scan again</Key>, figma: "label ink/3" },
    ],
  },
  {
    name: "Round key",
    cells: [
      { state: "rest", el: <RoundKey icon={Plus} label="Raise" />, figma: "36 × 36 · alu/plate · fx/raised · icon 16 / 2.25" },
      { state: "pressed", el: <RoundKey icon={Plus} label="Raise" pressed />, figma: "scale .94 · fx/pressed" },
      { state: "disabled", el: <RoundKey icon={Plus} label="Raise" disabled />, figma: "at the end of its range · ink/3" },
    ],
  },
  {
    name: "Segmented control",
    cells: [
      { state: "rest", el: <Segmented label="Amount" options={SIZES} value="mug" />, figma: "track alu/well fx/well, pad 4 · thumb r 20 fx/raised" },
      { state: "pressed", el: <Segmented label="Amount" options={SIZES} value="mug" pressedThumb />, figma: "thumb fx/pressed · slides 280 ms (.2,.8,.2,1)" },
      { state: "disabled", el: <Segmented label="Amount" options={SIZES} value="mug" disabled />, figma: "layer 50% · thumb flat" },
    ],
  },
]

export function ButtonsFrame() {
  return (
    <Face col>
      {BUTTON_ROWS.map((r) => (
        <div key={r.name} className={s.cellRow}>
          {r.cells.map((c) => (
            <div key={c.state} className={s.cellBox}>
              <div className={s.cellStage}>{c.el}</div>
              <Spec>
                <Title>{r.name}</Title>
                <span>{c.state}</span>
                <Figma>{c.figma}</Figma>
              </Spec>
            </div>
          ))}
        </div>
      ))}
    </Face>
  )
}

/* ---------- a coffee, on Home and in the coffee sheet ---------- */

const ORDER = [BAGS.geisha, BAGS.hambela, BAGS.pink]
const shelf = (b: Bag) => [b, ...ORDER.filter((x) => x.id !== b.id)]

export function CoffeeFrame() {
  return (
    <Face col>
      <div className={s.cellRow}>
        {ORDER.map((b) => (
          <div key={b.id} className={s.cellBox}>
            <div className={s.cellStage}>
              <CoffeeCard bag={b} />
            </div>
            <Spec>
              <Title>On Home</Title>
              <span>name, roaster, how dialled in</span>
              <Figma>r 20 · alu/plate · fx/lift</Figma>
            </Spec>
          </div>
        ))}
      </div>
      <div className={s.cellRow}>
        {ORDER.map((b) => (
          <div key={b.id} className={s.cellBox}>
            <div className={s.cellStage}>
              <div style={{ width: "100%" }}>
                <CoffeeList coffees={shelf(b)} current={b.id} />
              </div>
            </div>
            <Spec>
              <Title>In the coffee sheet</Title>
              <span>the one in the machine is raised, with a check</span>
              <Figma>track alu/well r 24 · row r 20 fx/raised</Figma>
            </Spec>
          </div>
        ))}
      </div>
    </Face>
  )
}

/* ---------- type ---------- */

const TYPE: { name: string; spec: string; job: string; cls: string; tone?: string; sample: string[] }[] = [
  { name: "Words/Title", spec: "Archivo Semibold 600 · 28/32 · −1.2%", job: "the state; a sheet's title", cls: s.tTitle, sample: ["Ready to pour"] },
  { name: "Words/Label", spec: "Archivo Semibold 600 · 17/22 · −0.3%", job: "keys, the coffee's name, the taste word", cls: s.tLabel, sample: ["Pink Bourbon Thermal Shock"] },
  { name: "Words/Body", spec: "Archivo Regular 400 · 15/20 · 0", job: "the line under the state, the roaster, a reason", cls: s.tBody, tone: s.ink2, sample: ["Can't reach the machine in the Kitchen. Check it's on."] },
  { name: "Words/Caption", spec: "Archivo Regular 400 · 13/16 · +0.4%", job: "a gauge's name, a scale's ends", cls: s.tCaption, tone: s.ink2, sample: ["Water", "Beans", "Carafe", "Brighter", "Richer"] },
  { name: "Figures/Large", spec: "IBM Plex Mono Regular 400 · 28/32 · −2%", job: "the time left: the state while it brews", cls: s.tFigL, sample: ["2:48"] },
  { name: "Figures/Reading", spec: "IBM Plex Mono Regular 400 · 15/20 · −1%", job: "a reading: a gauge, a setting, a total", cls: s.tFig, sample: ["1.1 L", "96 g", "0 of 2 cups", "94 °C", "1:16.5"] },
]

export function TypeFrame() {
  return (
    <Face col>
      {TYPE.map((t) => (
        <div key={t.name} className={s.typeRow}>
          <div className={s.typeSpecimen}>
            {t.sample.map((x) => (
              <span key={x} className={cx(t.cls, t.tone)}>
                {x}
              </span>
            ))}
          </div>
          <Spec>
            <Title>{t.name}</Title>
            <span>{t.spec}</span>
            <span>{t.job}</span>
            <Figma>tabular figures</Figma>
          </Spec>
        </div>
      ))}
      <div className={s.typeRule}>
        <Spec>
          <Title>Two faces, one rule</Title>
          <span>Plex Mono only for a reading that stands alone; a number inside words stays in Archivo</span>
        </Spec>
      </div>
    </Face>
  )
}

/* ---------- colour ---------- */

type Swatch = { name: string; hex: string; job: string; kind?: "dot" | "chip" | "labels"; fill?: string }
const COLOUR: Swatch[] = [
  { name: "alu/face", hex: "#E4E5E7", job: "the face, bead-blasted (Noise mono 8%)" },
  { name: "alu/plate", hex: "#F0F1F3", job: "what's raised: the card, keys, thumbs", fill: "linear-gradient(180deg, #f4f5f6, #edeef0)" },
  { name: "alu/sheet", hex: "#EDEEF0", job: "sheets, and the pull-up" },
  { name: "alu/well", hex: "#D3D5D8", job: "what's milled in: gauges, tracks" },
  { name: "ink/1", hex: "#141518", job: "words, figures, the fills, the primary key" },
  { name: "ink/2", hex: "#53575E", job: "the line under, the roaster, names" },
  { name: "ink/3", hex: "#80848B", job: "disabled, a chevron" },
  { name: "white", hex: "#FFFFFF", job: "on ink: the key's label, the camera" },
  { name: "light/ready", hex: "#17A35A", job: "Ready, to brew or to pour", kind: "dot" },
  { name: "light/brewing", hex: "#2C6AE8", job: "working: hands off the carafe", kind: "dot" },
  { name: "red", hex: "#C8212B", job: "it needs you: light, shortfall, reason", kind: "dot" },
  { name: "light/off", hex: "#B9BCC0", job: "unlit: the machine can't be seen", kind: "dot" },
  { name: "scrim", hex: "#141518 · 28%", job: "Home behind a sheet", fill: "rgb(20 21 24 / 28%)" },
  { name: "bag label", hex: "from the bag", job: "the bag in the camera, nowhere else", kind: "labels" },
]

function SwatchView({ c }: { c: Swatch }) {
  const tone = { "light/ready": "ready", "light/brewing": "brewing", red: "alert", "light/off": "off" }[c.name]
  return (
    <div className={s.swatch}>
      <div className={s.swatchStage}>
        {c.kind === "dot" ? (
          <span className={cx(s.light, s.dot)} data-tone={tone} />
        ) : c.kind === "labels" ? (
          <span style={{ display: "flex", gap: 8 }}>
            {ORDER.map((b) => (
              <span key={b.id} style={{ width: 34, height: 44, borderRadius: 6, background: b.label.colour }} />
            ))}
          </span>
        ) : (
          <span className={s.chip} style={{ background: c.fill ?? c.hex }} />
        )}
      </div>
      <Spec>
        <Title>{c.name}</Title>
        <span>{c.hex}</span>
        <span className={s.specLine}>{c.job}</span>
      </Spec>
    </div>
  )
}

export function ColourFrame() {
  return (
    <Face col>
      <div className={s.swatches}>
        {COLOUR.map((c) => (
          <SwatchView key={c.name} c={c} />
        ))}
      </div>
    </Face>
  )
}
