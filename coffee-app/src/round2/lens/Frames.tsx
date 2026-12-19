import type { ReactNode } from "react"
import { BAGS, BAG_ORDER } from "../../brew/data"
import type { Bag } from "../../brew/types"
import { Spec } from "../../board/Board"
import type { HomeState } from "../types"
import { CoffeeMark, Lens } from "./Lens"
import { CoffeeCard, CoffeeRow, Primary, Round, Secondary, Segmented } from "./parts"
import { NOTES } from "./tokens"
import s from "./lens.module.css"
import f from "./frames.module.css"

/** Lens's frames for the canvas: the parts and the foundations, each at 1×, states side by side, captioned */

function Cell({ children, title, spec, figma, width }: { children: ReactNode; title: string; spec?: string; figma?: string; width?: number }) {
  return (
    <div className={f.cell} style={{ width }}>
      <div className={f.thing}>{children}</div>
      <Spec>
        <span className="bd-spec-title">{title}</span>
        {spec && <span>{spec}</span>}
        {figma && <span className="bd-spec-figma">{figma}</span>}
      </Spec>
    </div>
  )
}

/** The main element alone, in every state */
export function HeroFrame() {
  const bag = BAGS.hambela
  const states: { phase: HomeState; title: string; spec: string; figma: string; waterCups?: number; progress?: number }[] = [
    { phase: "ready", title: "Ready", spec: "the colour all round, frosted · the cups on the glass", figma: "frost: Background blur 12" },
    { phase: "water", title: "Low on water", spec: "colour as far as the water goes · the rest grey, edged red", figma: "colour: pie mask, start −90°, sweep 50%", waterCups: 1 },
    { phase: "brewing", title: "Brewing · 42%", spec: "the brewed part clears, sweeping from 12", figma: "frost: arc start 61°, sweep 58%", progress: 0.42 },
    { phase: "done", title: "Ready to pour", spec: "all clear: the coffee in focus", figma: "frost hidden" },
    { phase: "offline", title: "Offline", spec: "grey glass, nothing behind it", figma: "colour group hidden" },
  ]
  return (
    <div className={`${s.vars} ${f.frame} ${f.row}`}>
      {states.map((x) => (
        <Cell key={x.phase} title={x.title} spec={x.spec} figma={x.figma} width={312}>
          <Lens bag={bag} phase={x.phase} cups={2} waterCups={x.waterCups ?? 4} progress={x.progress ?? (x.phase === "done" ? 1 : 0)} still />
        </Cell>
      ))}
    </div>
  )
}

/** Primary, secondary, round and the segmented control: rest, pressed, disabled */
export function ButtonsFrame() {
  const sizes = [
    { id: "small", label: "Small", sub: "180 ml" },
    { id: "mug", label: "Mug", sub: "250 ml" },
    { id: "large", label: "Large", sub: "350 ml" },
  ]
  return (
    <div className={`${s.vars} ${f.frame} ${f.grid}`}>
      <Cell title="Primary · rest" spec="once a screen · h 56 · radius 28" figma="raise/ink">
        <div className={f.btnWrap}>
          <span className={f.reasonGap} />
          <Primary>Brew 2 cups</Primary>
        </div>
      </Cell>
      <Cell title="Primary · pressed" spec="scale .97 · sinks in" figma="press/ink · spring 600/40">
        <div className={f.btnWrap}>
          <span className={f.reasonGap} />
          <Primary pressed>Brew 2 cups</Primary>
        </div>
      </Cell>
      <Cell title="Primary · disabled" spec="a well · its reason above it, in red" figma="press/well">
        <div className={f.btnWrap}>
          <span className={`${s.body} ${f.reason}`}>Add water to brew 2 cups</span>
          <Primary disabled>Brew 2 cups</Primary>
        </div>
      </Cell>

      <Cell title="Secondary · rest" spec="Stop while it brews · Use (h 36)" figma="raise/white">
        <div className={f.inline}>
          <Secondary>Stop</Secondary>
          <Secondary small>Use</Secondary>
        </div>
      </Cell>
      <Cell title="Secondary · pressed" spec="scale .97" figma="press/white">
        <div className={f.inline}>
          <Secondary pressed>Stop</Secondary>
          <Secondary small pressed>Use</Secondary>
        </div>
      </Cell>
      <Cell title="Secondary · disabled" spec="no lift" figma="press/well">
        <div className={f.inline}>
          <Secondary disabled>Stop</Secondary>
          <Secondary small disabled>Use</Secondary>
        </div>
      </Cell>

      <Cell title="Round · rest" spec="52 stepper · 36 close · 32 rows · stroke 1.75" figma="raise/white">
        <div className={f.inline}>
          <Round icon="minus" size={52} label="Fewer" />
          <Round icon="plus" size={52} label="More" />
          <Round icon="close" size={36} label="Close" />
          <Round icon="plus" size={32} label="More" />
        </div>
      </Cell>
      <Cell title="Round · pressed" spec="scale .94" figma="press/white">
        <div className={f.inline}>
          <Round icon="minus" size={52} label="Fewer" pressed />
          <Round icon="plus" size={52} label="More" pressed />
          <Round icon="close" size={36} label="Close" pressed />
          <Round icon="plus" size={32} label="More" pressed />
        </div>
      </Cell>
      <Cell title="Round · disabled" spec="at the end of its range" figma="tray, no lift">
        <div className={f.inline}>
          <Round icon="minus" size={52} label="Fewer" disabled />
          <Round icon="plus" size={52} label="More" disabled />
          <Round icon="close" size={36} label="Close" disabled />
          <Round icon="plus" size={32} label="More" disabled />
        </div>
      </Cell>

      <Cell title="Segmented · rest" spec="one pick: a well, one raised thumb" figma="press/well + raise/white">
        <Segmented label="Amount" options={sizes} value="mug" />
      </Cell>
      <Cell title="Segmented · pressed" spec="Large under the finger · thumb springs 520/40" figma="press/segment">
        <Segmented label="Amount" options={sizes} value="mug" pressed="large" />
      </Cell>
      <Cell title="Segmented · disabled" spec="while it brews" figma="thumb flat">
        <Segmented label="Amount" options={sizes} value="mug" disabled />
      </Cell>
    </div>
  )
}

/** A coffee: on Home (one quiet row) and in the coffee sheet, all three */
export function CoffeeFrame() {
  return (
    <div className={`${s.vars} ${f.frame} ${f.coffee}`}>
      <div className={f.row}>
        {BAG_ORDER.map((id) => (
          <Cell key={id} title={`On Home · ${BAGS[id].name}`} spec="mark 44 · name · roaster · dial-in word" figma="a swappable slot" width={354}>
            <div className={f.rowWrap}>
              <CoffeeRow bag={BAGS[id]} onOpen={() => {}} />
            </div>
          </Cell>
        ))}
      </div>
      <div className={`${f.row} ${f.cards}`}>
        {BAG_ORDER.map((id) => (
          <Cell key={id} title="In the coffee sheet" spec="mark 72 · where it's from · notes · dial-in" width={354}>
            <CoffeeCard bag={BAGS[id]} />
          </Cell>
        ))}
      </div>
    </div>
  )
}

/** The six text styles, in real copy */
export function TypeFrame() {
  const rows: { name: string; spec: string; sample: ReactNode }[] = [
    { name: "display", spec: "Instrument Sans 500 · 32/38 · −2% · tabular", sample: <span className={s.display}>Low on water</span> },
    { name: "figure", spec: "Instrument Sans 500 · 44/48 · −3% · tabular", sample: <span className={s.figure}>2</span> },
    { name: "title", spec: "Instrument Sans 500 · 22/28 · −1.2%", sample: <span className={s.title}>Pink Bourbon Thermal Shock</span> },
    { name: "label", spec: "Instrument Sans 500 · 17/22 · −0.6%", sample: <span className={s.label}>Brew 2 cups</span> },
    { name: "body", spec: "Instrument Sans 400 · 16/22 · 0 · ink/1 or ink/2", sample: <span className={`${s.body} ${s.ink2}`}>Can't reach the machine in the Kitchen. Check it's on.</span> },
    { name: "caption", spec: "Instrument Sans 400 · 13/18 · 0", sample: <span className={`${s.caption} ${s.ink2}`}>Balanced · 94 °C · 1:16.5</span> },
  ]
  return (
    <div className={`${s.vars} ${f.frame} ${f.type}`}>
      {rows.map((r) => (
        <div key={r.name} className={f.typeRow}>
          <div className={f.typeSample}>{r.sample}</div>
          <Spec>
            <span className="bd-spec-title">{r.name}</span>
            <span>{r.spec}</span>
          </Spec>
        </div>
      ))}
    </div>
  )
}

const NEUTRALS: [string, string, string][] = [
  ["ground", "#FFFFFF", "every screen and sheet"],
  ["glass", "#EDEEF1", "the lens, empty"],
  ["glass/ghost", "#DCDDE2", "what the water can't make"],
  ["tray", "#F2F2F4", "wells: tracks, disabled"],
  ["line", "#E6E7EA", "rows in the sheets"],
  ["ink/1", "#141518", "titles, values, the primary"],
  ["ink/2", "#62646A", "body, supporting lines"],
  ["ink/3", "#9FA1A7", "chevrons, disabled, empty dots"],
  ["alert", "#E0252D", "low water, only"],
  ["camera", "#0E0F11", "the scanner's ground"],
]

/** Every colour variable: its name, hex and job. The coffee is a collection with a mode per coffee */
export function ColourFrame() {
  return (
    <div className={`${s.vars} ${f.frame} ${f.colour}`}>
      <div className={f.swatches}>
        {NEUTRALS.map(([name, hex, job]) => (
          <div key={name} className={f.swatch}>
            <span className={f.chip} style={{ background: hex }} />
            <span className={f.swName}>{name}</span>
            <span className={f.swHex}>{hex}</span>
            <span className={f.swJob}>{job}</span>
          </div>
        ))}
      </div>
      <div className={f.modes}>
        {BAG_ORDER.map((id) => (
          <Mode key={id} bag={BAGS[id]} />
        ))}
      </div>
      <Spec>
        <span className="bd-spec-title">coffee · a mode per coffee</span>
        <span>its tasting notes as flat circles, only behind the glass and in its mark · brown notes have none · peach goes pink</span>
        <span className="bd-spec-figma">note/1, note/2 · ellipses in the lens's clipped frame</span>
      </Spec>
    </div>
  )
}

function Mode({ bag }: { bag: Bag }) {
  return (
    <div className={f.mode}>
      <Lens bag={bag} phase="ready" cups={2} waterCups={4} progress={0} size={148} still bare />
      <div className={f.modeText}>
        <span className={f.swName}>{bag.name}</span>
        {NOTES[bag.id].map((n, i) => (
          <div key={n.note} className={f.modeNote}>
            <span className={f.dot} style={{ background: n.colour }} />
            <span className={f.swHex}>
              note/{i + 1} · {n.colour} · {n.note.toLowerCase()}
            </span>
          </div>
        ))}
        <div className={f.modeNote}>
          <CoffeeMark bag={bag} size={28} />
          <span className={f.swHex}>its mark, sharp</span>
        </div>
      </div>
    </div>
  )
}
