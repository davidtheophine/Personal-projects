import type { CSSProperties, ReactNode } from "react"
import { coffeeStops, coffeeTone } from "../../../coffee/data"
import { Mark } from "../../../coffee/contour/Mark"
import type { Coffee } from "../../../coffee/types"
import { coffeeOf } from "../../data"
import type { FrameSpec } from "../../../directions/types"
import { CLOCK_SRC, Phone, Segmented, SettingsIcon } from "../../kit"
import k from "../../kit/kit.module.css"
import cd from "./card.module.css"
import f from "./frames.module.css"

/**
 * The glass materials' frames, drawn from the kit's own parts (its classes and data-parts) inside a Phone carrying
 * the material, so the frames show exactly what the app shows. A press is frozen with data-gx-press (skin.css reads it
 * beside :active).
 */

export type GlassId = "lit-glass" | "coffee-glass" | "smoked-glass"

/** the coffee's colours as the phone carries them (src/round3/index.tsx coffeeVars, copied: no import cycle) */
export function coffeeVars(id: string): CSSProperties {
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

/* ---------- the parts, as raw kit buttons (so a state can be frozen) ---------- */

const press = (p?: boolean) => (p ? { "data-gx-press": "" } : {})

function Brew({ w = 172, pressed, disabled, label = "Brew", tall }: { w?: number; pressed?: boolean; disabled?: boolean; label?: string; tall?: boolean }) {
  return (
    <div className={f.fixed} style={{ width: w }}>
      <button className={k.primary} data-part="primary" data-tall={tall || undefined} disabled={disabled} {...press(pressed)}>
        <span>{label}</span>
      </button>
    </div>
  )
}
function Alarm({ on, pressed }: { on?: boolean; pressed?: boolean }) {
  return (
    <button className={k.alarm} data-part="alarm" data-on={on || undefined} aria-label="Schedule" {...press(pressed)}>
      <img src={CLOCK_SRC} alt="" />
    </button>
  )
}
function KeyX({ children, ground = "black", on, pressed, disabled, w }: { children: ReactNode; ground?: "black" | "sheet"; on?: boolean; pressed?: boolean; disabled?: boolean; w?: number }) {
  return (
    <button className={k.key} data-part="key" data-ground={ground} data-on={on || undefined} disabled={disabled} style={w ? { width: w, padding: 0 } : undefined} {...press(pressed)}>
      {children}
    </button>
  )
}
/** a circle as the ruler sheet draws it: its value and unit, its name under (his "the controls show the value") */
function CircleX({ state, v = "250", u = "ml", name = "Water" }: { state?: "pressed" | "open" | "locked"; v?: string; u?: string; name?: string }) {
  const cls = [k.circle, cd.circle, state === "open" && cd.open, state === "locked" && cd.locked].filter(Boolean).join(" ")
  return (
    <button className={cls} data-part="circle" data-open={state === "open" || undefined} data-locked={state === "locked" || undefined} aria-label={name} {...press(state === "pressed")}>
      <span className={cd.value}>
        {v}
        {u && <span className={cd.unit}>{u}</span>}
      </span>
      <span className={cd.cname}>{name}</span>
    </button>
  )
}
/** the carousel's card (In focus): the Contour, the name on one line, the roaster; `light` is the pick on black */
function DrawnCard({ coffee: c, picked, light }: { coffee: Coffee; picked: boolean; light?: boolean }) {
  return (
    <button data-part="card" className={cd.card} data-on={picked || undefined} data-light={light || undefined} aria-pressed={picked} aria-label={c.name}>
      <span className={cd.mark}>
        <Mark coffee={c} size="card" w={136} h={96} dark={!light} />
      </span>
      <span className={cd.name}>{c.name}</span>
      <span className={cd.roaster}>{c.roaster}</span>
    </button>
  )
}
/** the settings button (it was the avatar: his "make these a setting icon button everywhere") */
function SettingsX({ pressed }: { pressed?: boolean }) {
  return (
    <button className={k.avatar} data-part="avatar" aria-label="Settings" style={{ position: "relative", top: 0, right: 0 }} {...press(pressed)}>
      <SettingsIcon />
    </button>
  )
}
const TWO = [
  { id: "short", label: <span className={f.seg2}>Short<span className={f.segNum}>190 ml</span></span> },
  { id: "regular", label: <span className={f.seg2}>Regular<span className={f.segNum}>250 ml</span></span> },
  { id: "long", label: <span className={f.seg2}>Long<span className={f.segNum}>330 ml</span></span> },
]
const DAYS = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
]
function SegX({ ground, w = 360, two }: { ground: "black" | "sheet"; w?: number; two?: boolean }) {
  return <Segmented options={two ? TWO : DAYS} value={two ? "regular" : "today"} onChange={() => {}} ground={ground} label="Example" style={{ width: w, ...(two ? { height: 64 } : {}) }} />
}

function State({ cap, children }: { cap: string; children: ReactNode }) {
  return (
    <div className={f.state}>
      {children}
      <span className={f.cap}>{cap}</span>
    </div>
  )
}
function El({ name, recipe, children }: { name: string; recipe: string; children: ReactNode }) {
  return (
    <div className={f.el}>
      <div className={f.head}>
        <span className={f.name}>{name}</span>
        <span className={f.recipe}>{recipe}</span>
      </div>
      <div className={f.row}>{children}</div>
    </div>
  )
}

/* ---------- the recipes, a line each (NOTES.md has them in full) ---------- */

type Recipes = Record<"brew" | "alarm" | "keysBlack" | "segBlack" | "cards" | "avatar" | "circles" | "keysSheet" | "segSheet", string>
const RECIPES: Record<GlassId, Recipes> = {
  "lit-glass": {
    brew: "Light glass: a 14-stop grey body (#fdfdfd → #f2f2f2 → #fefefe), inner rim #fff 2 top, 1.66 bottom; side hairlines #a0a0a0; outline 0.5 #d7d7d7. Press: black 7 % wash, 97 %",
    alarm: "Dark glass: body #2d2d2d → #202020 → #2b2b2b; inner rims #5c5c5c 0.34 + #464646 1 top and bottom. Lit: the light glass, the clock black",
    keysBlack: "Dark glass as the alarm. Press: black 32 % wash. Picked: inverts to the light glass. Disabled: flat white 5 %, ink 25 %",
    segBlack: "Track a well: #161616, inner shadow black 70 % (0, 1, 1.5) top, white 10 % 0.5 bottom. Thumb: the light glass",
    cards: "Dark glass card. Picked turns light-mode: the light glass, its words black. The name stays on one line",
    avatar: "Raised glass: #ffffff → #f7f7f7 → #ffffff, rims as Brew's, outline 0.5 #d2d2d2; drops 0 1 1.5 black 7 % + 0 6 14 −2 black 6 %. The gear: Lucide settings, 20 on a 1.75 stroke, #111",
    circles: "Raised glass at rest. Pressed: the wash and a flatter drop. Open: dark glass. Locked: a well (#ededed, dark line top, white line bottom)",
    keysSheet: "Raised glass. Picked inverts to dark glass. Disabled: flat black 3.5 %, ink 22 %",
    segSheet: "Track a well: #e7e7e7, inner shadow black 9 % (0, 1, 1.5) top, #fff 1 bottom. Thumb: the raised glass",
    },
  "coffee-glass": {
    brew: "The coffee's gradient (90°, its stops), a white sheen 42 % → 0 at 50 %, inner rim white 75 % 1.5 top, 40 % 1 bottom. Ink black or white by the coffee (a variable per mode)",
    alarm: "Dark glass. Lit: rimmed 1.5 inside in the coffee's gradient; the clock stays white (no tint: a warm hue dimmed on black turns brown)",
    keysBlack: "Dark glass; picked as the lit alarm: the coffee's 1.5 rim. Disabled flat white 5 %",
    segBlack: "Track a well. Thumb: dark glass, the coffee's gradient as a 1.5 inside stroke, white words",
    cards: "Dark glass card; picked: its own gradient as a 2 stroke inside. Field: rim only; picked a 2 white stroke",
    avatar: "Raised glass, as Lit glass",
    circles: "Raised glass. Open: dark glass, rimmed 2 in the coffee's gradient. Locked: a well",
    keysSheet: "Raised glass; picked: a 1.5 stroke of the coffee's deepest light step over a 9 % tint of it",
    segSheet: "Track a well; thumb the raised glass, its 1.5 stroke the coffee's deepest light step",
    },
  "smoked-glass": {
    brew: "The one clear pane: white 100 → 94 → 88 % (135°), inner 1 1.5 #fff, inner −1 −1 black 10 %; its edge a 2 stroke in the coffee's gradient (Figma dispersion)",
    alarm: "Smoke: white 16 → 5 → 8.5 % (135°), background blur 14; a 1 inside stroke along the light (135°): white 72 → 10 → 2 → 30 %. Lit: the clear pane",
    keysBlack: "Smoke, as the alarm. Press: white 3.5 %. Picked: the clear pane, black words. Disabled: no fill, a white 8 % stroke",
    segBlack: "Track white 4 %, inner 1 1 black 60 % and −0.5 −0.5 white 12 % (lit from the top left). Thumb: the clear pane",
    cards: "Smoke card, the angled stroke; picked: the clear pane, light-mode. The name stays on one line",
    avatar: "Clear glass: white 92 → 42 → 62 % (135°), background blur 14, inner 1 1 #fff, −0.5 −0.5 black 12 %. The gear: Lucide settings, 20 on a 1.75 stroke, #111",
    circles: "Clear glass, a stroke along the light (#fff → black 20 %); its shadow falls bottom right: 1 1.5 2 black 9 % + 5 8 16 −4 black 9 %. Open: smoked black. Locked: a well",
    keysSheet: "Clear glass. Picked: smoked black (#2c2c2c → #0a0a0a, 93 %), white words. Disabled: no fill, a black 7 % stroke",
    segSheet: "Track black 4.5 %, inner 1 1 1 black 8 % and −1 −1 #fff. Thumb: smoked black, white words",
  },
}

/* ---------- the component sheet ---------- */

function ComponentSheet({ id }: { id: GlassId }) {
  const r = RECIPES[id]
  const geisha = coffeeOf("geisha")
  const pink = coffeeOf("pink")
  return (
    <Phone skin={id} style={coffeeVars("geisha")}>
      <div className={f.stage}>
        <div className={f.black}>
          <El name="Brew, the main action" recipe={r.brew}>
            <State cap="Rest"><Brew /></State>
            <State cap="Pressed"><Brew pressed /></State>
            <State cap="Disabled"><Brew disabled /></State>
          </El>
          <El name="The alarm" recipe={r.alarm}>
            <State cap="Off"><Alarm /></State>
            <State cap="Pressed"><Alarm pressed /></State>
            <State cap="Lit, a time set"><Alarm on /></State>
          </El>
          <El name="Keys on black" recipe={r.keysBlack}>
            <State cap="Rest"><KeyX w={52}><span className={f.minus}>−</span></KeyX></State>
            <State cap="Pressed"><KeyX w={52} pressed><span className={f.minus}>+</span></KeyX></State>
            <State cap="Disabled"><KeyX w={52} disabled><span className={f.minus}>−</span></KeyX></State>
            <State cap="Rest"><KeyX>Now</KeyX></State>
            <State cap="Picked"><KeyX on>Now</KeyX></State>
            <State cap="Bar step"><KeyX w={80}><span className={f.minus}>+</span></KeyX></State>
          </El>
          <El name="Segmented, on black" recipe={r.segBlack}>
            <State cap="Today picked"><SegX ground="black" w={300} /></State>
          </El>
          <El name="Coffee cards" recipe={r.cards}>
            <State cap="Rest"><DrawnCard coffee={pink} picked={false} /></State>
            <State cap="Picked"><DrawnCard coffee={geisha} picked light /></State>
          </El>
        </div>
        <div className={f.sheet} data-part="top-sheet">
          <El name="Settings and Home's pill" recipe={r.avatar}>
            <State cap="Pill"><button className={k.lead} data-part="lead" style={{ position: "relative", top: 0, left: 0 }}><span style={{ padding: "0 16px", fontSize: 15 }}>Ready</span></button></State>
            <State cap="Settings"><SettingsX /></State>
            <State cap="Pressed"><SettingsX pressed /></State>
          </El>
          <El name="The circles" recipe={r.circles}>
            <State cap="Rest"><CircleX /></State>
            <State cap="Pressed"><CircleX state="pressed" /></State>
            <State cap="Open"><CircleX state="open" /></State>
            <State cap="Locked, brewing"><CircleX state="locked" /></State>
            <State cap="Off"><CircleX v="Off" u="" name="Milk" /></State>
          </El>
          <El name="Keys on the sheet" recipe={r.keysSheet}>
            <State cap="Rest"><KeyX ground="sheet" w={52}><span className={f.minus}>−</span></KeyX></State>
            <State cap="Pressed"><KeyX ground="sheet" w={52} pressed><span className={f.minus}>+</span></KeyX></State>
            <State cap="Disabled"><KeyX ground="sheet" w={52} disabled><span className={f.minus}>−</span></KeyX></State>
            <State cap="Rest"><KeyX ground="sheet">Now</KeyX></State>
            <State cap="Picked"><KeyX ground="sheet" on>Now</KeyX></State>
          </El>
          <El name="Segmented, on the sheet" recipe={r.segSheet}>
            <State cap="Regular picked"><SegX ground="sheet" two w={420} /></State>
          </El>
        </div>
      </div>
    </Phone>
  )
}

/* ---------- depth: a well, pressed, resting, raised ---------- */

const DEPTH_NOTE: Record<GlassId, { well: string; pressed: string; rest: string; raised: string; edge: string }> = {
  "lit-glass": {
    well: "Inner shadows only: dark line top, light line bottom",
    pressed: "The rest's layers, a black wash, 97 %",
    rest: "Body + rims + 0.5 outline (on black no drop: it can't show)",
    raised: "Picked: the other glass (light on black, dark on the sheet)",
    edge: "The sheet's foot: inner #fff 1.5 at its edge, black 4.5 % 2.5 above it (its thickness), and an outer white 28 % 0.5 where it meets the black. Shadows can't fall on black, so the sheet rises by its lit lip, not a drop.",
  },
  "coffee-glass": {
    well: "Inner shadows only: dark line top, light line bottom",
    pressed: "The rest's layers, a black wash, 97 %",
    rest: "Body + rims; Brew is the coffee under the rim",
    raised: "Picked: rimmed in the coffee (on the sheet, a 9 % tint of it too)",
    edge: "As Lit glass: the lit lip at the sheet's foot, a white hairline where it meets the black.",
  },
  "smoked-glass": {
    well: "Inner shadows along the light: −1 −1 dark, +1 +1 light",
    pressed: "The body thins (white 3.5 %), 97 %",
    rest: "Smoke + a stroke along the light (−45°) + background blur",
    raised: "Picked: the clear pane on black, smoked black on the sheet",
    edge: "Lit from the top left: the sheet's foot catches the light at its left and fades to 15 % at its right (a lip masked by a 90° gradient), a white 16 % hairline below.",
  },
}

function Depth({ id }: { id: GlassId }) {
  const n = DEPTH_NOTE[id]
  const cols: [string, string][] = [["Pressed in", n.well], ["Pressed", n.pressed], ["Resting", n.rest], ["Raised", n.raised]]
  return (
    <Phone skin={id} style={coffeeVars("geisha")}>
      <div className={f.depth}>
        <div className={f.drow}>
          <div className={f.dlabel} />
          {cols.map(([h, t]) => (
            <div key={h} className={f.dhead}>
              <span className={f.name}>{h}</span>
              <span className={f.recipe}>{t}</span>
            </div>
          ))}
        </div>
        <div className={`${f.drow} ${f.band}`}>
          <div className={f.dlabel}><span className={f.name}>On black</span><span className={f.recipe}>A key, 80 × 52; the well is the segmented control's track</span></div>
          <div className={f.dcell}><div className={f.well} data-part="segmented" data-ground="black" /></div>
          <div className={f.dcell}><KeyX w={80} pressed><span className={f.minus}>+</span></KeyX></div>
          <div className={f.dcell}><KeyX w={80}><span className={f.minus}>+</span></KeyX></div>
          <div className={f.dcell}><KeyX w={80} on><span className={f.minus}>+</span></KeyX></div>
        </div>
        <div className={`${f.drow} ${f.bandSheet}`}>
          <div className={f.dlabel}><span className={f.name}>On the sheet</span><span className={f.recipe}>A circle, 80; the well is a circle locked while brewing</span></div>
          <div className={f.dcell}><CircleX state="locked" /></div>
          <div className={f.dcell}><CircleX state="pressed" /></div>
          <div className={f.dcell}><CircleX /></div>
          <div className={f.dcell}><CircleX state="open" /></div>
        </div>
        <div className={f.drow} style={{ alignItems: "flex-start", marginTop: 24 }}>
          <div className={f.dlabel}><span className={f.name}>The sheet over the black</span><span className={f.recipe}>{n.edge}</span></div>
          <div className={f.edgeZoom}>
            <div className={f.edgeSheet} data-part="top-sheet" />
          </div>
        </div>
      </div>
    </Phone>
  )
}

/* ---------- colour: the material with three coffees ---------- */

const THREE_COFFEES = ["geisha", "pink", "gayo"]
function Colour({ id }: { id: GlassId }) {
  return (
    <Phone skin={id}>
      <div className={f.colours}>
        {THREE_COFFEES.map((cid) => {
          const c = coffeeOf(cid)
          return (
            <div key={cid} className={f.coffeeCol} style={coffeeVars(cid)}>
              <div className={f.coffeeName}>{c.name}<span>{`${c.roast[0].toUpperCase()}${c.roast.slice(1).replace("-", " ")} roast`}</span></div>
              <div className={f.barRow}>
                <Brew w={260} />
                <Alarm on />
              </div>
              <div className={f.barRow}>
                <KeyX w={52}><span className={f.minus}>−</span></KeyX>
                <KeyX w={52}><span className={f.minus}>+</span></KeyX>
                <KeyX on>Now</KeyX>
              </div>
              <SegX ground="black" w={348} />
              <div className={f.barRow} style={{ gap: 16 }}>
                <DrawnCard coffee={c} picked light />
              </div>
              <div className={f.miniSheet} data-part="top-sheet" style={{ position: "relative" }}>
                <div className={f.circles3}>
                  <CircleX state="open" />
                  <CircleX v="15" u="g" name="Coffee" />
                  <CircleX v="Off" u="" name="Milk" />
                </div>
                <SegX ground="sheet" two w={308} />
              </div>
            </div>
          )
        })}
      </div>
    </Phone>
  )
}

export const framesOf = (id: GlassId, label: string): FrameSpec[] => [
  { id: `${id}--components`, name: "Components", group: label, w: 1200, h: 940, fill: "#000", render: () => <ComponentSheet id={id} /> },
  { id: `${id}--depth`, name: "Depth", group: label, w: 1200, h: 760, fill: "#000", render: () => <Depth id={id} /> },
  { id: `${id}--colour`, name: "Colour, three coffees", group: label, w: 1200, h: 760, fill: "#000", render: () => <Colour id={id} /> },
]
