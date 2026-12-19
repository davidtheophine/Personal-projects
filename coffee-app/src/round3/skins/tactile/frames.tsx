import type { CSSProperties, ReactNode } from "react"
import { COFFEES, coffeeOf, coffeeStops, coffeeTone } from "../../../coffee/data"
import type { FrameSpec } from "../../../directions/types"
import { FieldCard } from "../../coffees/cards"
import { CLOCK_SRC } from "../../kit"
import k from "../../kit/kit.module.css"
import ad from "../../sheet/asDrawn.module.css"
import pr from "../../sheet/presets.module.css"
import sh from "../../sheet/sheet.module.css"
import { DEPTH, RECIPES } from "./recipes"
import f from "./frames.module.css"

/**
 * The tactile materials' frames for the canvas: a component sheet (every element in every state, on black and on the
 * sheet, its recipe beside it), the depth levels, and the material with three coffees. They draw the kit's own parts
 * (its classes and data-parts) under the material's data-skin; a press held still is data-press, an open circle
 * data-open, a locked one data-locked.
 */

/** the coffee as the phone carries it (the same as round3's coffeeVars; kept here so this folder imports no cycle) */
const vars = (id: string): CSSProperties => {
  const c = coffeeOf(id)
  const stops = coffeeStops(c, true)
  return {
    "--coffee-pale": coffeeTone(c, 0, true),
    "--coffee-mid": coffeeTone(c, 0.5, true),
    "--coffee-deep": coffeeTone(c, 1, true),
    "--coffee-pale-light": coffeeTone(c, 0),
    "--coffee-deep-light": coffeeTone(c, 1),
    "--coffee-gradient": `linear-gradient(90deg, ${stops.map((x) => `${x.colour} ${(x.at * 100).toFixed(1)}%`).join(", ")})`,
  } as CSSProperties
}
const on = (b?: boolean) => (b ? "" : undefined)

type St = { press?: boolean; disabled?: boolean; lit?: boolean }

function Brew({ press, disabled, w = 160, label = "Brew" }: St & { w?: number; label?: string }) {
  return (
    <button className={k.primary} data-part="primary" data-press={on(press)} disabled={disabled} style={{ flex: "none", width: w }}>
      <span>{label}</span>
    </button>
  )
}
function Alarm({ press, lit }: St) {
  return (
    <button className={k.alarm} data-part="alarm" data-press={on(press)} data-on={on(lit)} aria-label="Schedule">
      <img src={CLOCK_SRC} alt="" draggable={false} />
    </button>
  )
}
function Key({ children, press, disabled, lit, sheet, glyph = true }: St & { children: ReactNode; sheet?: boolean; glyph?: boolean }) {
  return (
    <button className={`${k.key} ${glyph ? f.keyGlyph : ""}`} data-part="key" data-ground={sheet ? "sheet" : "black"} data-press={on(press)} data-on={on(lit)} disabled={disabled}>
      {children}
    </button>
  )
}
function Pair(p: St & { sheet?: boolean }) {
  return (
    <span className={f.pair}>
      <Key {...p} disabled={p.disabled}>−</Key>
      <Key {...p} disabled={false} press={false}>+</Key>
    </span>
  )
}
function SegBlack({ pick = 0, press }: { pick?: number; press?: number }) {
  const opts = ["Now", "Today", "Tomorrow"]
  return (
    <div className={`${k.segmented} ${f.segOnBlack}`} data-part="segmented" data-ground="black" role="radiogroup">
      {opts.map((o, i) => (
        <button key={o} className={k.segment} data-part="segment" data-on={on(i === pick)} data-press={on(i === press)} role="radio" aria-checked={i === pick}>
          {o}
        </button>
      ))}
    </div>
  )
}
const STOPS = [
  { name: "Short", at: "190 ml" },
  { name: "Regular", at: "250 ml" },
  { name: "Long", at: "330 ml" },
]
function SegSheet({ pick = 1, press }: { pick?: number; press?: number }) {
  return (
    <div className={`${pr.segments} ${f.segments}`} data-part="segmented" data-ground="sheet" role="radiogroup">
      {STOPS.map((x, i) => (
        <button key={x.name} className={pr.segment} data-part="segment" data-on={on(i === pick)} data-press={on(i === press)} role="radio" aria-checked={i === pick}>
          <span className={pr.segName}>{x.name}</span>
          <span className={pr.segNum}>{x.at}</span>
        </button>
      ))}
    </div>
  )
}
function Circle({ v, unit, press, open, locked }: { v: string; unit: string; press?: boolean; open?: boolean; locked?: boolean }) {
  return (
    <button className={`${k.circle} ${sh.circle}`} data-part="circle" data-press={on(press)} data-open={on(open)} data-locked={on(locked)}>
      <span className={ad.value}>{v}</span>
      <span className={ad.unit}>{unit}</span>
    </button>
  )
}
function Card({ id, picked, press }: { id: string; picked?: boolean; press?: boolean }) {
  const c = COFFEES.find((x) => x.id === id) ?? COFFEES[0]
  return (
    <span data-press={on(press)} style={{ display: "block", borderRadius: 16 }}>
      <FieldCard coffee={c} picked={!!picked} ring={!!picked} />
    </span>
  )
}

function State({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className={f.state}>
      {children}
      <span className={f.stateName}>{name}</span>
    </div>
  )
}
function Row({ name, recipe, children }: { name: string; recipe: string; children: ReactNode }) {
  return (
    <div className={f.row}>
      <div className={f.head}>
        <span className={f.name}>{name}</span>
        <span className={f.recipe}>{recipe}</span>
      </div>
      <div className={f.states}>{children}</div>
    </div>
  )
}

/* ---------- the component sheet ---------- */

function System({ id, label, note }: { id: string; label: string; note: string }) {
  const r = RECIPES[id]
  return (
    <div className={f.board} data-skin={id} style={vars("geisha")}>
      <div className={f.black}>
        <div>
          <h2 className={f.title}>{label}</h2>
          <p className={f.note}>{note}</p>
        </div>
        <Row name="Brew, the main action (once a screen)" recipe={r.primary}>
          <State name="Rest"><Brew /></State>
          <State name="Pressed"><Brew press /></State>
          <State name="Disabled"><Brew disabled /></State>
        </Row>
        <Row name="The alarm" recipe={r.alarm}>
          <State name="Off"><Alarm /></State>
          <State name="Pressed"><Alarm press /></State>
          <State name="Lit (a time set)"><Alarm lit /></State>
        </Row>
        <Row name="Keys on black: − and +, Now" recipe={r.keyBlack}>
          <State name="Rest"><Pair /></State>
          <State name="− pressed"><Pair press /></State>
          <State name="− disabled (1 cup)"><Pair disabled /></State>
          <State name="On"><Key lit glyph={false}>Now</Key></State>
        </Row>
        <Row name="Segmented, on black" recipe={r.segBlack}>
          <State name="Now picked"><SegBlack pick={0} /></State>
          <State name="Today pressed"><SegBlack pick={0} press={1} /></State>
        </Row>
        <Row name="Coffee cards" recipe={r.card}>
          <State name="Rest"><Card id="hambela" /></State>
          <State name="Picked"><Card id="geisha" picked /></State>
          <State name="Pressed"><Card id="gayo" press /></State>
        </Row>
      </div>
      <div className={`${k.sheet} ${f.sheet}`} data-part="top-sheet">
        <Row name="The avatar and Home's pill" recipe={r.small}>
          <State name="Rest">
            <span className={f.pair}>
              <button className={`${k.lead} ${f.relative}`} data-part="lead"><span className={sh.leadWord}>Ready</span></button>
              <button className={`${k.avatar} ${f.relative}`} data-part="avatar" aria-label="Account" />
            </span>
          </State>
          <State name="Pressed">
            <span className={f.pair}>
              <button className={`${k.lead} ${f.relative}`} data-part="lead" data-press=""><span className={sh.leadWord}>Ready</span></button>
              <button className={`${k.avatar} ${f.relative}`} data-part="avatar" data-press="" aria-label="Account" />
            </span>
          </State>
        </Row>
        <Row name="The circles: Water, Coffee, Milk" recipe={r.circle}>
          <State name="Rest"><Circle v="250" unit="ml" /></State>
          <State name="Pressed"><Circle v="250" unit="ml" press /></State>
          <State name="Open"><Circle v="250" unit="ml" open /></State>
          <State name="Locked, brewing"><Circle v="250" unit="ml" locked /></State>
        </Row>
        <Row name="Keys on the sheet" recipe={r.keySheet}>
          <State name="Rest"><Pair sheet /></State>
          <State name="− pressed"><Pair sheet press /></State>
          <State name="− disabled"><Pair sheet disabled /></State>
          <State name="On"><Key sheet lit glyph={false}>Now</Key></State>
        </Row>
        <Row name="Segmented, on the sheet (Named levels)" recipe={r.segSheet}>
          <div className={f.stack}>
            <State name="Regular picked"><SegSheet pick={1} /></State>
            <State name="Long pressed"><SegSheet pick={1} press={2} /></State>
          </div>
        </Row>
        <div className={`${f.row} ${f.elev}`}>
          <div className={f.head}>
            <span className={f.name}>The sheet over the black</span>
            <span className={f.recipe}>{r.sheet}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- depth: the levels ---------- */

function Depth({ id, label }: { id: string; label: string }) {
  const black = [
    { name: "Flush", sub: "disabled: no edge, nothing to press", el: <button className={`${k.key} ${f.tile}`} data-part="key" disabled>Flush</button> },
    { name: "Resting", sub: "a key raised: light on its top edge", el: <button className={`${k.key} ${f.tile}`} data-part="key">Resting</button> },
    { name: "Pressed", sub: "the edge reversed, shade inside", el: <button className={`${k.key} ${f.tile}`} data-part="key" data-press="">Pressed</button> },
    { name: "On", sub: "switched on: latched, in the coffee where it lights", el: <button className={`${k.key} ${f.tile}`} data-part="key" data-on="">On</button> },
    { name: "Main action", sub: "the one raised highest, once a screen", el: <button className={`${k.primary} ${f.tile}`} data-part="primary" style={{ flex: "none" }}><span>Brew</span></button> },
  ]
  const sheet = [
    { name: "Well", sub: "a circle at rest", el: <button className={`${k.circle} ${sh.circle} ${f.disc}`} data-part="circle"><span className={ad.value}>15</span><span className={ad.unit}>g</span></button> },
    { name: "Flush", sub: "locked while brewing", el: <button className={`${k.circle} ${sh.circle} ${f.disc}`} data-part="circle" data-locked=""><span className={ad.value}>15</span><span className={ad.unit}>g</span></button> },
    { name: "Resting", sub: "a key on the sheet", el: <button className={`${k.key} ${f.tile}`} data-part="key" data-ground="sheet">Resting</button> },
    { name: "Pressed", sub: "a key on the sheet, held", el: <button className={`${k.key} ${f.tile}`} data-part="key" data-ground="sheet" data-press="">Pressed</button> },
    { name: "Open", sub: "the circle you're setting", el: <button className={`${k.circle} ${sh.circle} ${f.disc}`} data-part="circle" data-open=""><span className={ad.value}>15</span><span className={ad.unit}>g</span></button> },
  ]
  return (
    <div className={f.board} data-skin={id} style={vars("hambela")}>
      <div className={f.black} style={{ width: 1100 }}>
        <div>
          <h2 className={f.title}>{label}: depth</h2>
          <p className={f.note}>Light from above. Up: a highlight on the top edge and a contact shadow under. Down: the edge reversed and shade inside. Never a glow.</p>
        </div>
      </div>
      <div className={f.depthRow} style={{ top: 150 }}>
        {black.map((x, i) => (
          <div key={x.name} className={`${f.state} ${f.depthCap}`}>
            {x.el}
            <span className={f.name}>{x.name}</span>
            <span className={f.stateName}>{x.sub}</span>
            <span className={f.recipe}>{DEPTH[id].black[i]}</span>
          </div>
        ))}
      </div>
      <div className={`${k.sheet} ${f.depthSheet}`} data-part="top-sheet" style={{ top: 410 }}>
        <div className={`${f.depthRow} ${f.onSheet}`} style={{ top: 40, left: 16, right: 16 }}>
          {sheet.map((x, i) => (
            <div key={x.name} className={`${f.state} ${f.depthCap}`}>
              <div style={{ height: 96, display: "flex", alignItems: "center" }}>{x.el}</div>
              <span className={f.name}>{x.name}</span>
              <span className={f.stateName}>{x.sub}</span>
              <span className={f.recipe}>{DEPTH[id].sheet[i]}</span>
            </div>
          ))}
        </div>
        <span className={`${f.recipe}`} style={{ position: "absolute", left: 32, bottom: 28, color: "rgba(0,0,0,0.5)" }}>
          The sheet itself: {RECIPES[id].sheet}
        </span>
      </div>
    </div>
  )
}

/* ---------- colour: the material with three coffees ---------- */

const THREE_FOR_COLOUR = ["geisha", "pink", "gayo"]
function Colour({ id, label }: { id: string; label: string }) {
  return (
    <div className={f.board} data-skin={id}>
      <div className={f.black} style={{ width: 1100 }}>
        <div>
          <h2 className={f.title}>{label}: colour</h2>
          <p className={f.note}>
            {id === "soft" && "White and rubber; the coffee's palest tone on what's switched on (the alarm lit, Now). The ink on it is black or white by the coffee."}
            {id === "machined" && "Aluminium and graphite; what's open on the sheet is anodised in the coffee's deep tone. Brew stays metal."}
            {id === "moulded" && "Brew moulded in the coffee's whole gradient; what's on or open moulded in its tones. The rest are white and dark caps."}
          </p>
        </div>
      </div>
      <div className={f.cols}>
        {THREE_FOR_COLOUR.map((c) => (
          <div key={c} className={f.col} style={vars(c)}>
            <span className={f.colName}>{coffeeOf(c).name}</span>
            <div className={f.colBar}>
              <Brew w={269} />
              <Alarm lit />
            </div>
            <div className={f.colBar}>
              <Key glyph>−</Key>
              <Key glyph>+</Key>
              <Key lit glyph={false}>Now</Key>
            </div>
            <div className={`${k.sheet} ${f.colSheet}`} data-part="top-sheet">
              <div className={f.circleRow}>
                <Circle v="250" unit="ml" open />
                <Circle v="15" unit="g" />
                <Circle v="Off" unit="Milk" />
              </div>
              <SegSheet pick={1} />
            </div>
            <div className={f.cards}>
              <Card id={c} picked />
              <Card id={c === "gayo" ? "mogiana" : "gayo"} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export const framesFor = (s: { id: string; label: string; note: string }): FrameSpec[] => [
  { id: `${s.id}--system`, name: "The system", group: s.label, w: 1200, h: 1080, fill: "#000", render: () => <System {...s} /> },
  { id: `${s.id}--depth`, name: "Depth", group: s.label, w: 1200, h: 740, fill: "#000", render: () => <Depth {...s} /> },
  { id: `${s.id}--colour`, name: "Colour, three coffees", group: s.label, w: 1200, h: 760, fill: "#000", render: () => <Colour {...s} /> },
]
