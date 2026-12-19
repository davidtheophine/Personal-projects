import type { ReactNode } from "react"
import { Minus, Plus, X } from "lucide-react"
import { Spec } from "../../board/Board"
import { BAGS, BAG_ORDER } from "../../brew/data"
import type { FrameSpec } from "../../directions/types"
import { CUP_SIZES } from "../useHome"
import { HomeRing, Ring, RingFigure, ringModel } from "./Ring"
import { CoffeeRow, CoffeeTile, Primary, Reason, Round, Secondary, Segmented, StopMark, TextButton } from "./parts"
import { N } from "./tokens"
import s from "./night.module.css"

/** Night's parts and foundations: each the thing itself at 1×, its states side by side, an inspector line under each */

const Cell = ({ spec, children, w, h }: { spec: ReactNode; children: ReactNode; w?: number; h?: number }) => (
  <div className={s.cell} style={{ width: w }}>
    <div className={s.cellBody} style={{ height: h }}>{children}</div>
    <Spec>{spec}</Spec>
  </div>
)
const T = ({ children }: { children: ReactNode }) => <span className="bd-spec-title">{children}</span>
const Fig = ({ children }: { children: ReactNode }) => <span className="bd-spec-figma">{children}</span>

/* ------------------------------------------------------------------ the main element */

function Hero() {
  const ring = { cups: 2, progress: 0.42, still: true }
  return (
    <div className={s.frame}>
      <div className={s.cells}>
        <div className={s.cellRow} style={{ gap: 36 }}>
          <Cell w={300} spec={<><T>Ready</T><span>2 cups to brew: outline ink/1, 2 px</span><span>open cups: surface/2 · a tap opens Cups</span></>}>
            <HomeRing phase="ready" waterCups={4} changeable {...ring} />
          </Cell>
          <Cell w={300} spec={<><T>Low water</T><span>the water’s reach: water, 2 px</span><span>the cup it can’t cover: short, dashed</span></>}>
            <HomeRing phase="water" waterCups={1} changeable {...ring} />
          </Cell>
          <Cell w={300} spec={<><T>Brewing</T><span>this brew fills in order: ink/1</span><span>the time left is the state line</span></>}>
            <HomeRing phase="brewing" waterCups={2} {...ring} />
          </Cell>
          <Cell w={300} spec={<><T>Ready to pour</T><span>this brew full: ink/1</span></>}>
            <HomeRing phase="done" waterCups={2} {...ring} />
          </Cell>
          <Cell w={300} spec={<><T>Offline</T><span>nothing live: line, 1 px</span><span>no figure</span></>}>
            <HomeRing phase="offline" waterCups={4} {...ring} />
          </Cell>
          <Cell w={300} spec={<><T>As the control</T><span>the Cups sheet: numerals on the arc</span><span>past the water: dashed ink/4</span></>}>
            <Ring model={ringModel("pick", 3, 0, 4)} size={300} ro={114} ri={89} numerals count={3} centre={<RingFigure phase="pick" cups={3} />} still />
          </Cell>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ buttons */

function Buttons() {
  const sizes = CUP_SIZES.map((z) => ({ id: z.id, label: z.label, sub: `${z.ml} ml` }))
  const W = 354
  const rounds = (p: { pressed?: boolean; disabled?: boolean }) => (
    <div style={{ display: "flex", gap: 16, alignItems: "center", height: 56 }}>
      <Round label="Less" {...p}><Minus size={16} strokeWidth={2} /></Round>
      <Round label="More" {...p}><Plus size={16} strokeWidth={2} /></Round>
      <Round label="Close" size={44} {...p}><X size={20} strokeWidth={2} /></Round>
    </div>
  )
  const col = (children: ReactNode) => <div style={{ display: "flex", flexDirection: "column", width: W }}>{children}</div>
  return (
    <div className={s.frame}>
      <div className={s.grid} style={{ gridTemplateColumns: `repeat(4, ${W}px)`, alignItems: "start" }}>
        <Cell w={W} h={96} spec={<><T>Primary</T><span>h 56 · r 28 · fill ink/1 · top light</span></>}>
          {col(<Primary>Brew 2 cups</Primary>)}
        </Cell>
        <Cell w={W} h={96} spec={<><T>Pressed</T><span>fill #E0E0E0 · pressed in</span><Fig>scale .97 · spring 600 / 40</Fig></>}>
          {col(<Primary pressed>Brew 2 cups</Primary>)}
        </Cell>
        <Cell w={W} h={96} spec={<><T>Disabled</T><span>surface/2 · ink/4 · its reason above</span></>}>
          {col(<><Reason>Add water to brew 2 cups</Reason><Primary disabled>Brew 2 cups</Primary></>)}
        </Cell>
        <Cell w={W} h={96} spec={<><T>Working</T><span>surface/3 · ink/2 · locked</span></>}>
          {col(<Primary busy>Connecting…</Primary>)}
        </Cell>

        <Cell w={W} h={56} spec={<><T>Secondary</T><span>fill surface/3 · lip · Stop, while it brews</span></>}>
          {col(<Secondary><StopMark />Stop</Secondary>)}
        </Cell>
        <Cell w={W} h={56} spec={<><T>Pressed</T><span>fill #1B1B1B · pressed in</span><Fig>scale .97</Fig></>}>
          {col(<Secondary pressed><StopMark />Stop</Secondary>)}
        </Cell>
        <Cell w={W} h={56} spec={<><T>Disabled</T><span>fill surface/2 · label ink/4</span></>}>
          {col(<Secondary disabled><StopMark />Stop</Secondary>)}
        </Cell>
        <Cell w={W} h={56} spec={<><T>Words that act</T><span>Body strong · ink/2 · pressed ink/1</span></>}>
          <div style={{ display: "flex", gap: 28, height: 56, alignItems: "center" }}>
            <TextButton>Scan again</TextButton>
            <TextButton pressed>Scan again</TextButton>
            <TextButton disabled>Scan again</TextButton>
          </div>
        </Cell>

        <Cell w={W} h={56} spec={<><T>Round</T><span>36 · 44 · fill surface/3 · lip · glyph ink/2</span></>}>{rounds({})}</Cell>
        <Cell w={W} h={56} spec={<><T>Pressed</T><span>pressed in</span><Fig>scale .92</Fig></>}>{rounds({ pressed: true })}</Cell>
        <Cell w={W} h={56} spec={<><T>Disabled</T><span>fill surface/2 · glyph ink/4</span></>}>{rounds({ disabled: true })}</Cell>
        <div />

        <Cell w={W} h={64} spec={<><T>Segmented</T><span>track surface/2, pressed in · thumb surface/3</span></>}>
          {col(<Segmented options={sizes} value="mug" />)}
        </Cell>
        <Cell w={W} h={64} spec={<><T>Pressed</T><span>the option under the finger, pressed in</span></>}>
          {col(<Segmented options={sizes} value="mug" pressed="large" />)}
        </Cell>
        <Cell w={W} h={64} spec={<><T>Disabled</T><span>labels ink/4 · thumb flat</span></>}>
          {col(<Segmented options={sizes} value="mug" disabled />)}
        </Cell>
        <Cell w={W} h={64} spec={<><T>Thumb</T><Fig>slides 260 ms · cubic .2 0 0 1</Fig></>}>
          {col(<Segmented options={sizes} value="large" />)}
        </Cell>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ a coffee */

function Coffee() {
  const W = 354
  const home = ["tile surface/1 · r 20 · pad 14 18", "name Label ink/1 · line Body ink/3", "the long name holds one line"]
  const sheet = ["in the machine: a check", "on the shelf: Put in", "a tap puts it in, with its preset"]
  return (
    <div className={s.frame}>
      <div className={s.grid} style={{ gridTemplateColumns: `repeat(3, ${W}px)` }}>
        {BAG_ORDER.map((id, i) => (
          <Cell key={id} w={W} spec={<><T>On Home</T><span>{home[i]}</span></>}>
            <div style={{ width: W }}><CoffeeTile bag={BAGS[id]} /></div>
          </Cell>
        ))}
        {BAG_ORDER.map((id, i) => (
          <Cell key={id} w={W} spec={<><T>In the coffee sheet</T><span>{sheet[i]}</span></>}>
            <div className={s.surface} style={{ width: W }}><CoffeeRow bag={BAGS[id]} current={i === 0} /></div>
          </Cell>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ type */

const STYLES: { name: string; cls: string; spec: string; job: string; sample: string }[] = [
  { name: "Figure", cls: s.figure, spec: "Geist Regular 400 · 48 / 48 · −3% · tabular", job: "the cups, in the ring’s centre", sample: "2" },
  { name: "Title", cls: s.title, spec: "Geist Medium 500 · 28 / 34 · −2%", job: "the state (the time left, while it brews), a sheet’s title", sample: "Ready to pour" },
  { name: "Label", cls: s.label, spec: "Geist Medium 500 · 17 / 22 · −1%", job: "buttons, the coffee’s name", sample: "Brew 2 cups" },
  { name: "Body", cls: s.body, spec: "Geist Regular 400 · 15 / 20 · 0", job: "the supporting line, the roaster, a row’s name", sample: "Next brew tomorrow at 7:00" },
  { name: "Body strong", cls: s.strong, spec: "Geist Medium 500 · 15 / 20 · 0", job: "values, choices, words that act", sample: "Medium-fine" },
  { name: "Caption", cls: s.caption, spec: "Geist Regular 400 · 13 / 16 · 0", job: "units, numerals on the arc, the preset line", sample: "Balanced · 94 °C · 1:16.5" },
]

function Type() {
  return (
    <div className={s.frame}>
      <div style={{ position: "absolute", inset: 0, padding: "40px 56px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {STYLES.map((t) => (
          <div key={t.name} className={s.specimen}>
            <span className={t.cls} style={{ color: t.name === "Body" ? N.ink2 : t.name === "Caption" ? N.ink3 : N.ink1 }}>{t.sample}</span>
            <span className={s.specMeta}>
              <b>{t.name}</b>
              <span>{t.spec}</span>
              <span>{t.job}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ colour */

const COLOURS: { name: string; hex: string; job: string }[] = [
  { name: "ground", hex: N.ground, job: "the screen, OLED off" },
  { name: "surface/1", hex: N.s1, job: "a sheet, the pull-up, the coffee’s tile" },
  { name: "surface/2", hex: N.s2, job: "an open cup, a track, disabled" },
  { name: "surface/3", hex: N.s3, job: "a dark button, the thumb" },
  { name: "line", hex: N.line, job: "hairlines: the ring with nothing live" },
  { name: "on-focus", hex: N.onFocus, job: "words on the primary" },
  { name: "ink/1", hex: N.ink1, job: "the one focus: titles, the figure, this brew, the primary" },
  { name: "ink/2", hex: N.ink2, job: "body" },
  { name: "ink/3", hex: N.ink3, job: "meta, units" },
  { name: "ink/4", hex: N.ink4, job: "disabled, past the water" },
  { name: "water", hex: N.water, job: "water, and only water" },
  { name: "short", hex: N.short, job: "the low-water shortfall, only that" },
]

function Colour() {
  return (
    <div className={s.frame}>
      <div className={s.grid} style={{ gridTemplateColumns: "repeat(6, 150px)", gap: "32px 28px" }}>
        {COLOURS.map((c) => (
          <div key={c.name} className={s.swatch}>
            <span className={s.chip} style={{ background: c.hex }} />
            <span className={s.specMeta}>
              <b>{c.name}</b>
              <span>{c.hex.toUpperCase()}</span>
              <span>{c.job}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export const PARTS: FrameSpec[] = [
  { id: "hero", name: "The main element", group: "Parts", w: 2080, h: 480, fill: N.ground, render: () => <Hero /> },
  { id: "buttons", name: "Buttons", group: "Parts", w: 1660, h: 660, fill: N.ground, render: () => <Buttons /> },
  { id: "coffee", name: "A coffee", group: "Parts", w: 1250, h: 400, fill: N.ground, render: () => <Coffee /> },
  { id: "type", name: "Type", group: "Foundations", w: 900, h: 600, fill: N.ground, render: () => <Type /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 1160, h: 470, fill: N.ground, render: () => <Colour /> },
]
