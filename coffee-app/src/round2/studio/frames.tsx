import { useEffect, useRef, useState, type ReactNode } from "react"
import { Spec } from "../../board/Board"
import { BAGS, BAG_ORDER } from "../../brew/data"
import type { Bag } from "../../brew/types"
import { useHome } from "../useHome"
import { HomeView, homeLines } from "./Phone"
import { CoffeeCard, CoffeeRow, Pill, Round, Segmented, Stepper, type CardMode } from "./parts"
import { DEEP, TYPE, UI } from "./theme"
import s from "./studio.module.css"
import f from "./frames.module.css"

/** Studio's frames: each element itself at 1×, its states side by side, an inspector caption under each */

const Kit = ({ children, className }: { children: ReactNode; className?: string }) => <div className={`${s.kit} ${className ?? ""}`}>{children}</div>
const Cell = ({ title, caption, children, w, className }: { title: string; caption: ReactNode; children: ReactNode; w: number; className?: string }) => (
  <div className={f.cell} style={{ width: w }}>
    <div className={`${f.stage} ${className ?? ""}`}>{children}</div>
    <Spec>
      <span className="bd-spec-title">{title}</span>
      {caption}
    </Spec>
  </div>
)

/* ---------- the main element, in every state ---------- */

const HERO: { mode: CardMode; bag: Bag; fill?: number; cover?: number; title: string; caption: string }[] = [
  { mode: "ready", bag: BAGS.geisha, title: "Ready", caption: "at rest · fill coffee/label · lift/card" },
  { mode: "water", bag: BAGS.hambela, cover: 0.5, title: "Low water", caption: "only what the tank covers (1 of 2 cups) · the shortfall dashed red" },
  { mode: "brewing", bag: BAGS.pink, fill: 0.42, title: "Brewing", caption: "coffee/deep rises with the brew · 42% · type masked to deep-ink" },
  { mode: "done", bag: BAGS.geisha, title: "Ready to pour", caption: "full of coffee/deep · picked up: lift/card-up, y −4" },
  { mode: "offline", bag: BAGS.hambela, title: "Offline", caption: "flat (no lift) · fill well · ink/2, ink/3" },
]

export function HeroFrame() {
  return (
    <Kit className={f.row}>
      {HERO.map((h) => (
        <Cell key={h.mode} w={354} title={h.title} caption={h.caption}>
          <CoffeeCard bag={h.bag} mode={h.mode} fill={h.fill} cover={h.cover} lines={homeLines(h.bag)} />
        </Cell>
      ))}
    </Kit>
  )
}

/* ---------- buttons ---------- */

const SIZES = [
  { id: "small", label: "Small", sub: "180 ml" },
  { id: "mug", label: "Mug", sub: "250 ml" },
  { id: "large", label: "Large", sub: "350 ml" },
]

export function ButtonsFrame() {
  const [size, setSize] = useState("mug")
  const [cups, setCups] = useState(2)
  return (
    <Kit className={f.grid}>
      <Cell w={300} title="Primary" caption="h 56 · r 28 · ink/1, top light · lift/ink · once a screen" className={f.tall}>
        <Pill wide>Brew 2 cups</Pill>
      </Cell>
      <Cell w={300} title="Pressed" caption="scale .97 · press/ink · spring 600/40" className={f.tall}>
        <Pill wide pressed>Brew 2 cups</Pill>
      </Cell>
      <Cell w={300} title="Disabled" caption="well · ink/3 · its reason above, in red" className={f.tall}>
        <div className={f.stack}>
          <span className={`${s.tLabel} ${f.reason}`}>Add water to brew 2 cups</span>
          <Pill wide disabled>Brew 2 cups</Pill>
        </div>
      </Cell>

      <Cell w={300} title="Secondary" caption="white, top light · lift/white · Stop, Back to the preset">
        <Pill kind="secondary" wide>Stop</Pill>
      </Cell>
      <Cell w={300} title="Pressed" caption="scale .97 · press/white">
        <Pill kind="secondary" wide pressed>Stop</Pill>
      </Cell>
      <Cell w={300} title="Disabled" caption="well · ink/3, as the primary">
        <Pill kind="secondary" wide disabled>Stop</Pill>
      </Cell>

      <Cell w={300} title="Round" caption="48 · 36 · Lucide 20/16, stroke 2 · lift/white">
        <div className={f.rounds}>
          <Round icon="minus" label="Fewer" />
          <Round icon="plus" label="More" />
          <Round icon="plus" size={36} label="More" />
        </div>
      </Cell>
      <Cell w={300} title="Pressed" caption="scale .94 · press/white">
        <div className={f.rounds}>
          <Round icon="plus" pressed label="More" />
          <Round icon="plus" size={36} pressed label="More" />
        </div>
      </Cell>
      <Cell w={300} title="Disabled" caption="flat in the well · ink/3">
        <div className={f.rounds}>
          <Round icon="minus" disabled label="Fewer" />
          <Round icon="minus" size={36} disabled label="Fewer" />
        </div>
      </Cell>

      <Cell w={300} title="Segmented" caption="well + one raised thumb · r 22/18 · spring 380 ms">
        <Segmented label="Amount" options={SIZES} value={size} onChange={setSize} />
      </Cell>
      <Cell w={300} title="Pressed" caption="the thumb presses in, then slides">
        <Segmented label="Amount" options={SIZES} value="large" pressed />
      </Cell>
      <Cell w={300} title="Disabled" caption="the thumb sinks into the well">
        <Segmented label="Amount" options={SIZES} value="mug" disabled />
      </Cell>

      <Cell w={300} title="Stepper" caption="the cups on Home · a tap on the number opens Brew">
        <Stepper value={`${cups} ${cups === 1 ? "cup" : "cups"}`} sub={`${cups * 250} ml`} atMin={cups <= 1} atMax={cups >= 8} onMinus={() => setCups(cups - 1)} onPlus={() => setCups(cups + 1)} />
      </Cell>
      <Cell w={300} title="At the end" caption="8 cups: + goes flat">
        <Stepper value="8 cups" sub="2 L" atMax pressed="minus" />
      </Cell>
      <Cell w={300} title="Locked" caption="brewing, ready to pour, offline: shown, not changeable">
        <Stepper value="2 cups" sub="500 ml" locked />
      </Cell>

      <Cell w={300} title="Busy" caption="the primary stays pressed in while it works">
        <Pill wide busy>Connecting…</Pill>
      </Cell>
      <Cell w={300} title="Quiet" caption="label · ink/1 · no fill; pressed: the well">
        <button type="button" className={`${s.tLabel} ${s.quiet} ${f.quiet}`}>
          Scan again
        </button>
      </Cell>
      <Cell w={300} title="Glass" caption="40 · white 14% · on the camera only">
        <div className={f.dark}>
          <Round icon="close" size={40} glass label="Close the camera" />
        </div>
      </Cell>
    </Kit>
  )
}

/* ---------- a coffee ---------- */

export function CoffeeFrame() {
  return (
    <Kit className={f.coffee}>
      {BAG_ORDER.map((id) => {
        const b = BAGS[id]
        return (
          <Cell key={id} w={354} title={`On Home · ${b.name}`} caption={`label ${b.label.colour} · ink ${b.label.ink} · name, roaster · origin`}>
            <CoffeeCard bag={b} mode="ready" lines={homeLines(b)} />
          </Cell>
        )
      })}
      {BAG_ORDER.map((id, i) => {
        const b = BAGS[id]
        return (
          <Cell key={`row-${id}`} w={354} title="In the coffee sheet" caption={i === 0 ? "in the machine: a check" : "a tap puts it in, with its preset"} className={f.rowStage}>
            <CoffeeRow bag={b} current={i === 0} onPress={i ? () => {} : undefined} />
          </Cell>
        )
      })}
    </Kit>
  )
}

/* ---------- foundations ---------- */

const SAMPLE: Record<(typeof TYPE)[number]["id"], string> = {
  title: "Ready to pour",
  name: "Pink Bourbon Thermal Shock",
  label: "Brew 2 cups",
  body: "Pour 2 of 4 · Ready at 9:44",
  caption: "Balanced · 94 °C · 1:16.5",
}

export function TypeFrame() {
  return (
    <Kit className={f.type}>
      {TYPE.map((t) => (
        <div key={t.id} className={f.typeRow}>
          <span className={`${s[t.css]} ${f.typeSample}`}>{SAMPLE[t.id]}</span>
          <Spec>
            <span className="bd-spec-title">{t.name}</span>
            <span>{t.spec}</span>
            <span>tabular figures</span>
            <span>{t.job}</span>
          </Spec>
        </div>
      ))}
    </Kit>
  )
}

const Chip = ({ hex, name, job, ring }: { hex: string; name: string; job: string; ring?: boolean }) => (
  <div className={f.chip}>
    <span className={`${f.chipSwatch} ${ring ? f.chipRing : ""}`} style={{ background: hex }} />
    <Spec>
      <span className="bd-spec-title">{name}</span>
      <span>{hex}</span>
      <span className={f.chipJob}>{job}</span>
    </Spec>
  </div>
)

export function ColourFrame() {
  return (
    <Kit className={f.colour}>
      <div className={f.colGroup}>
        <span className={f.groupName}>studio</span>
        <div className={f.chips}>
          {Object.entries(UI).map(([name, c]) => (
            <Chip key={name} name={name} hex={c.hex} job={c.job} ring={c.hex === "#FFFFFF"} />
          ))}
        </div>
      </div>
      <div className={f.colGroup}>
        <span className={f.groupName}>coffee · a mode each</span>
        <div className={f.modes}>
          {BAG_ORDER.map((id) => {
            const b = BAGS[id]
            return (
              <div key={id} className={f.mode}>
                <span className={f.modeName}>{b.name}</span>
                <Chip name="coffee/label" hex={b.label.colour} job="the card at rest" />
                <Chip name="coffee/deep" hex={DEEP[id].deep} job="the brew rising in it" />
                <Chip name="coffee/label-ink" hex={b.label.ink} job="type on the label" ring={b.label.ink === "#FFFFFF"} />
                <Chip name="coffee/deep-ink" hex={DEEP[id].ink} job="type on the deep tone" ring={DEEP[id].ink === "#FFFFFF"} />
              </div>
            )
          })}
        </div>
      </div>
    </Kit>
  )
}

/** The settings sheet once something's changed: a touch brighter, a degree hotter, and the way back appears */
export function SettingsChanged({ bag }: { bag: Bag }) {
  const home = useHome("ready", bag, { still: true, sheet: "settings" })
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    home.setPreset({ taste: 0.3, tempC: home.own.tempC + 1 })
  }, [home])
  return (
    <div className={f.shot}>
      <HomeView home={home} still />
    </div>
  )
}
