import { useState, type ReactNode } from "react"
import { motion } from "motion/react"
import { MotionSpec, PhoneShot, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE, strengthWord } from "../../brew/data"
import type { Bag } from "../../brew/types"
import type { Direction, FrameSpec, PhoneProps } from "../types"
import { Phone, TasteCheck } from "./Phone"
import { BagRow, Cups, Dots, img, LevelWords, Machine, Pill, RingMark, Round, Segmented, StatusBar, Taste } from "./parts"
import k from "./objects.module.css"
import f from "./frames.module.css"

/** Studio objects: its frames on the canvas. Ids are for keeps: votes and comments are filed under them */

const DonePhone = (p: PhoneProps) => <Phone {...p} force="done" />
const Kit = ({ children, className }: { children: ReactNode; className?: string }) => <div className={`${k.kit} ${className ?? ""}`}>{children}</div>
const State = ({ caption, children, w }: { caption: ReactNode; children: ReactNode; w?: number }) => (
  <div className={f.state} style={{ width: w }}>
    <div className={f.stateBody}>{children}</div>
    <Spec>{caption}</Spec>
  </div>
)

/* ---------- controls ---------- */
function BrewControl() {
  return (
    <Kit className={f.row}>
      <State caption={<><b>Rest</b> raise/ink · h 60</>} w={260}>
        <div className={f.pillBox}><Pill wide>Brew 2 cups</Pill></div>
      </State>
      <State caption={<><b>Pressed</b> scale .965 · press-ink · spring 700/34</>} w={260}>
        <div className={f.pillBox}><Pill wide pressed>Brew 2 cups</Pill></div>
      </State>
      <State caption={<><b>Disabled</b> press/well · its reason above, in ink</>} w={260}>
        <div className={f.pillBox}>
          <div className={`${k.footLine} ${k.footReason}`}>Add water to brew 2 cups</div>
          <Pill wide disabled>Brew 2 cups</Pill>
        </div>
      </State>
      <State caption={<><b>Brewing</b> steps down to raise/white · the ring is lit</>} w={260}>
        <div className={f.pillBox}>
          <div className={f.brewingMini}>
            <div className={f.miniKnob}>
              <img src={img("knob-search")} alt="" />
              <span className={f.miniRing}><RingMark size={44} progress={0.42} track="transparent" stroke={2} /></span>
            </div>
            <span className={f.miniTime}>2:48 left</span>
          </div>
          <Pill kind="white" wide>Stop</Pill>
        </div>
      </State>
    </Kit>
  )
}

function TasteControl() {
  const [v, setV] = useState(0.5)
  return (
    <Kit className={f.row}>
      {[0.1, 0.3, 0.7].map((x) => (
        <State key={x} caption={<><b>{strengthWord(x)}</b> {x.toFixed(2)} · thumb = the knob render · track press/well</>} w={342}>
          <Taste value={x} word={strengthWord(x)} />
        </State>
      ))}
      <State caption={<><b>Live</b> drag, or ← → · the notch is this bag's balance</>} w={342}>
        <Taste value={v} word={strengthWord(v)} onChange={setV} />
      </State>
    </Kit>
  )
}

function CupsControl() {
  const [n, setN] = useState(4)
  return (
    <Kit className={f.row}>
      <State caption={<><b>1 cup</b> − disabled at the end</>} w={342}><Cups cups={1} still /></State>
      <State caption={<><b>2 cups</b> one carafe render per cup</>} w={342}><Cups cups={2} still /></State>
      <State caption={<><b>8 cups</b> + disabled · 1.2 L</>} w={342}><Cups cups={8} still /></State>
      <State caption={<><b>Live</b> crossfade 320 ms between renders</>} w={342}><Cups cups={n} onChange={setN} /></State>
    </Kit>
  )
}

function ButtonsNav() {
  const [seg, setSeg] = useState(0)
  return (
    <Kit className={f.row}>
      <State caption={<><b>Primary</b> once per screen</>} w={220}><div className={f.pillBox}><Pill wide>Brew 2 cups</Pill></div></State>
      <State caption={<><b>Secondary</b> raise/white · h 34–60</>} w={200}><div className={f.pillBox}><Pill kind="white" wide>Stop</Pill><span className={f.smallPill}><Pill kind="white">Filled it</Pill></span></div></State>
      <State caption={<><b>Round</b> 44 · 52 · 60 · Lucide 1.9</>} w={260}>
        <div className={f.rounds}>
          <Round icon="tune" size={60} label="Cups and taste" />
          <Round icon="plus" size={52} label="More" />
          <Round icon="minus" size={52} label="Fewer" disabled />
          <Round icon="close" label="Close" />
        </div>
      </State>
      <State caption={<><b>Segmented</b> well + raised thumb · spring 520/26</>} w={342}>
        <Segmented options={["Now", "Tomorrow, 7:00"]} value={seg} onChange={setSeg} />
      </State>
      <State caption={<><b>Sheet top</b> radius 40 · grabber 36×5</>} w={300}>
        <div className={f.sheetTop}>
          <div className={k.grabber} />
          <div className={k.sheetHead}>
            <div>
              <div className={k.title}>Brew</div>
              <div className={k.sub}>Hambela Natural</div>
            </div>
            <Round icon="close" label="Close" />
          </div>
        </div>
      </State>
    </Kit>
  )
}

/* ---------- status ---------- */
function Levels() {
  const m = MACHINE.ready
  const low = MACHINE.water
  const W = 330
  return (
    <Kit className={f.row}>
      <State caption={<><b>Normal</b> words on the render, at the hopper and the tank</>} w={360}>
        <div className={f.levelCrop}>
          <Machine brew={{ phase: "ready", progress: 0, blocked: null }} still width={W} words={<LevelWords water={{ cups: m.water.cups, low: false }} beans={m.beans} width={W} />} />
        </div>
      </State>
      <State caption={<><b>Low</b> the tank shows it, a word says it, one way out</>} w={360}>
        <div className={f.levelCrop}>
          <Machine brew={{ phase: "ready", progress: 0, blocked: "Add water to brew 2 cups" }} still width={W} words={<LevelWords water={{ cups: low.water.cups, low: true }} beans={low.beans} width={W} onFilled={() => {}} />} />
        </div>
      </State>
      <State caption={<><b>Compact</b> the drop and the bean, 40 · for lists and alerts</>} w={300}>
        <div className={f.compact}>
          <div className={f.chip}><img src={img("drop")} alt="" /><span><b>4 cups</b> of water</span></div>
          <div className={f.chip}><img src={img("bean")} alt="" /><span><b>6 cups</b> of beans</span></div>
          <div className={f.chip}><img src={img("drop")} alt="" /><span><b>Low</b> under a cup of water</span></div>
          <div className={f.chip}><img src={img("bean")} alt="" /><span><b>Low</b> 1 cup of beans</span></div>
        </div>
      </State>
    </Kit>
  )
}

function BagCard({ bag }: { bag: Bag }) {
  return (
    <div className={f.bagCard}>
      <img src={img(`bag-${bag.id}`)} alt="" className={f.bagImg} />
      <div className={f.bagName}>{bag.name}</div>
      <div className={f.bagLine}>{bag.roaster} · {bag.country}</div>
      <div className={f.bagNotes}>{bag.notes.join(", ")}</div>
      <div className={f.bagDial}><Dots n={bag.dialIn.tastings} /> {bag.dialIn.word}</div>
    </div>
  )
}
function BagCards() {
  return (
    <Kit className={f.row}>
      {BAG_ORDER.map((id) => (
        <State key={id} caption={<><b>{BAGS[id].dialIn.word}</b> label {BAGS[id].label.colour} · {BAGS[id].dialIn.tastings} of 3 tastings</>} w={280}>
          <BagCard bag={BAGS[id]} />
        </State>
      ))}
      <State caption={<><b>On Home</b> the bag row · 60 render</>} w={340}>
        <div className={f.bagRows}>
          {BAG_ORDER.map((id) => <BagRow key={id} bag={BAGS[id]} />)}
        </div>
      </State>
    </Kit>
  )
}

/* ---------- moments ---------- */
function Pairing() {
  return (
    <Kit className={f.row}>
      <State caption={<><b>Searching</b> the ring is dark · hold the knob</>} w={320}>
        <div className={f.pairSheet}>
          <div className={f.pairKnob}><img src={img("knob-search")} alt="" /></div>
          <div className={f.pairTitle}>Looking for your Ondo</div>
          <div className={k.sub}>Plug it in, then hold its knob for three seconds.</div>
          <div className={f.pairAct}><Pill kind="white" wide>Use its code instead</Pill></div>
        </div>
      </State>
      <State caption={<><b>Found</b> its picture, its name, one action</>} w={320}>
        <div className={f.pairSheet}>
          <img className={f.pairMachine} src={img("machine-front")} alt="" />
          <div className={f.pairTitle}>Ondo · Kitchen</div>
          <div className={k.sub}>Found nearby</div>
          <div className={f.pairAct}><Pill wide>Connect</Pill></div>
        </div>
      </State>
      <State caption={<><b>Connected</b> the ring lights once, all the way round</>} w={320}>
        <div className={f.pairSheet}>
          <div className={f.pairKnob}>
            <img src={img("knob-search")} alt="" />
            <span className={f.pairRing}><RingMark size={148} progress={1} track="transparent" stroke={3.4} /></span>
          </div>
          <div className={f.pairTitle}>Connected</div>
          <div className={k.sub}>Ondo is in the Kitchen. Next, the bag you have open.</div>
          <div className={f.pairAct}><Pill kind="white" wide>Scan a bag</Pill></div>
        </div>
      </State>
    </Kit>
  )
}

function LiveActivity() {
  return (
    <div className={`${k.kit} ${f.lock}`}>
      <StatusBar dark />
      <div className={f.island}>
        <span className={f.islandL}><RingMark size={20} progress={0.42} stroke={2.4} /></span>
        <span className={f.islandR}>2:48</span>
      </div>
      <div className={f.lockDate}>Tuesday 16 December</div>
      <div className={f.lockTime}>9:41</div>
      <div className={f.la}>
        <img src={img("carafe-dark")} alt="" className={f.laImg} />
        <div className={f.laText}>
          <span className={f.laStage}>Pour 2 of 4 · Hambela Natural</span>
          <span className={f.laTime}>2:48<em>left</em></span>
        </div>
        <div className={f.laBar}><i style={{ width: "42%" }} /></div>
      </div>
    </div>
  )
}

function TasteChecks() {
  return (
    <Kit className={f.row}>
      <State caption={<><b>Asking</b> the cup lands (spring 260/18), one question</>} w={380}><div className={f.checkBox}><TasteCheck still /></div></State>
      <State caption={<><b>Answered</b> the pick stays pressed in · the next cup changes</>} w={380}><div className={f.checkBox}><TasteCheck still picked={0} /></div></State>
    </Kit>
  )
}

function AppIcon() {
  return (
    <Kit className={f.iconRow}>
      <div className={f.icon} style={{ width: 180, height: 180, borderRadius: 40 }}><img src={img("icon")} alt="" /></div>
      <div className={f.iconSmall}>
        <div className={f.icon} style={{ width: 64, height: 64, borderRadius: 14.5 }}><img src={img("icon")} alt="" /></div>
        <span>Ondo</span>
      </div>
    </Kit>
  )
}

/* ---------- foundations ---------- */
function TypeFrame() {
  return (
    <Kit className={f.type}>
      <div className={f.typeRow}><span className={k.figure}>2:48</span><Spec><b>figure/xl</b> Funnel Display 500 · 72/66 · −3.5% · tnum</Spec></div>
      <div className={f.typeRow}><span className={f.typeFig}>8</span><Spec><b>figure/l</b> Funnel Display 500 · 44/44 · −3%</Spec></div>
      <div className={f.typeRow}><span className={k.title}>Ready to pour</span><Spec><b>title</b> Funnel Display 500 · 34/36 · −2%</Spec></div>
      <div className={f.typeRow}><span className={k.bagName}>Pink Bourbon Thermal Shock</span><Spec><b>title/s</b> Funnel Display 500 · 21/24 · −1.5%</Spec></div>
      <div className={f.typeRow}><span className={f.typeLabel}>Brew 2 cups</span><Spec><b>label</b> Inter 560 · 17/22 · −1%</Spec></div>
      <div className={f.typeRow}><span className={k.sub}>Low Tide Coffee · New bag</span><Spec><b>body</b> Inter 450 · 15/20 · ink/2</Spec></div>
      <div className={f.typeRow}><span className={k.footLine}>94 °C · 1:16.5 · Medium-fine</span><Spec><b>meta</b> Inter 450 · 13/18 · ink/3 · tnum</Spec></div>
    </Kit>
  )
}

const COLOURS: [string, string, string][] = [
  ["ground", "#FFFFFF", "the studio, every screen"],
  ["tray", "#F2F2F2", "wells: tracks, disabled, segments"],
  ["ink/1", "#141516", "the machine's powder coat"],
  ["ink/2", "#5C5D5F", "body"],
  ["ink/3", "#8F9093", "metadata"],
  ["ink/4", "#C2C3C5", "disabled words"],
  ["lit", "#1DBF63", "the ring's light: brewing, ready, connected"],
]
function ColourFrame() {
  return (
    <Kit className={f.colours}>
      <div className={f.swatches}>
        {COLOURS.map(([n, hex, job]) => (
          <div key={n} className={f.swatch}>
            <i style={{ background: hex }} />
            <b>{n}</b>
            <span>{hex}</span>
            <span className={f.swatchJob}>{job}</span>
          </div>
        ))}
      </div>
      <div className={f.modes}>
        <Spec><b>Mode: bag</b> the roasters' print, on the bag renders only</Spec>
        <div className={f.modeRow}>
          {BAG_ORDER.map((id) => (
            <div key={id} className={f.mode}>
              <img src={img(`bag-${id}`)} alt="" />
              <span><b>{BAGS[id].roaster}</b>{BAGS[id].label.colour}</span>
            </div>
          ))}
        </div>
      </div>
    </Kit>
  )
}

const MATERIALS: [string, string, string, string][] = [
  ["puck-powder", "Powder coat", "the body · ink/1", "image fill · Noise mono 4% · 0.5"],
  ["puck-alu", "Turned aluminium", "the knob, the lids, the base", "image fill · Shader chrome, radial"],
  ["hopper", "Smoked glass", "the hopper, beans seen through", "Glass refraction .3 · frost 2 · tint 55%"],
  ["carafe-2", "Clear glass, water", "the carafe, the tank", "Glass refraction .5 · depth 20"],
  ["bag-hambela", "Matte paper", "the bags, printed", "Texture 1.2 / .4 · Noise mono 6%"],
  ["puck-ceramic", "Glazed ceramic", "the cup", "image fill · Inner 0 −1 0 6%"],
]
function MaterialsFrame() {
  return (
    <Kit className={f.row}>
      {MATERIALS.map(([src, name, use, fx]) => (
        <State key={src} caption={<><b>{name}</b> {fx}</>} w={210}>
          <div className={f.mat}>
            <img src={img(src)} alt="" />
            <span>{use}</span>
          </div>
        </State>
      ))}
      <State caption={<><b>Tactile pill</b> Drop 0 1 1 35% · 0 10 24 −8 30% · Inner 0 1 0 #FFF 20% · Inner 0 −2 4 40%</>} w={280}>
        <div className={f.pillBox}><Pill wide>Brew</Pill><Pill kind="white" wide>Stop</Pill></div>
      </State>
    </Kit>
  )
}

function PourLoop() {
  return (
    <div className={f.pour}>
      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
        <motion.img key={n} src={img(`carafe-${n}`)} alt="" initial={{ opacity: n === 1 ? 1 : 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.2, times: [0, 0.25, 0.75, 1], repeat: Infinity, repeatDelay: 8.4, delay: (n - 1) * 1.2 }} />
      ))}
    </div>
  )
}
function MotionFrame() {
  return (
    <Kit className={f.row}>
      <div className={f.motion}>
        <MotionSpec title="Press" timing="in 1 frame · out ~180 ms" easing="spring 700/34 in · 520/26 out" figma="scale .965 · y +1 · effect raise → press">
          <motion.div className={f.motionPill} animate={{ scale: [1, 0.965, 0.965, 1, 1], y: [0, 1, 1, 0, 0] }} transition={{ duration: 1.8, times: [0, 0.05, 0.3, 0.42, 1], repeat: Infinity, ease: "easeOut" }}>
            <Pill wide>Brew 2 cups</Pill>
          </motion.div>
        </MotionSpec>
      </div>
      <div className={f.motion}>
        <MotionSpec title="Sheet" timing="~420 ms to rest" easing="spring 380/38 from y 100%" figma="position y spring · scrim 0 → 30%">
          <div className={f.miniPhone}>
            <motion.div className={f.miniScrim} animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 2.6, times: [0, 0.2, 0.8, 1], repeat: Infinity }} />
            <motion.div className={f.miniSheet} animate={{ y: ["105%", "0%", "0%", "105%"] }} transition={{ duration: 2.6, times: [0, 0.22, 0.8, 0.95], repeat: Infinity, ease: [0.2, 0.9, 0.25, 1] }}>
              <div className={k.grabber} />
              <img src={img("carafe-2")} alt="" />
            </motion.div>
          </div>
        </MotionSpec>
      </div>
      <div className={f.motion}>
        <MotionSpec title="The cup lands" timing="once, ~600 ms" easing="spring 260/18 (≈6% overshoot)" figma="y −28 → 0 · opacity 0 → 1">
          <motion.img src={img("cup")} alt="" className={f.motionCup} animate={{ y: [-28, 0, 0, -28], opacity: [0, 1, 1, 0] }} transition={{ duration: 2.4, times: [0, 0.15, 0.92, 1], repeat: Infinity, ease: [0.3, 1.4, 0.5, 1] }} />
        </MotionSpec>
      </div>
      <div className={f.motion}>
        <MotionSpec title="Pour" timing="320 ms per cup" easing="ease-out dissolve" figma="image fill swap · dissolve 320 ms">
          <PourLoop />
        </MotionSpec>
      </div>
    </Kit>
  )
}

const frames: FrameSpec[] = [
  { id: "home-ready", name: "Home · Ready", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="ready" bag={BAGS.geisha} /> },
  { id: "home-brewing", name: "Home · Brewing", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="brewing" bag={BAGS.hambela} /> },
  { id: "brew-sheet", name: "Brew sheet", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} screen="brew" state="ready" bag={BAGS.pink} /> },
  { id: "home-water", name: "Home · Needs water", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="water" bag={BAGS.pink} /> },
  { id: "home-scheduled", name: "Home · Scheduled", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={Phone} state="scheduled" bag={BAGS.hambela} /> },
  { id: "home-done", name: "Home · Ready to pour", group: "Screens", w: 402, h: 874, render: () => <PhoneShot Phone={DonePhone} state="ready" bag={BAGS.geisha} /> },
  { id: "brew-control", name: "Brew control", group: "Controls", w: 1220, h: 250, fill: "#ffffff", render: () => <BrewControl /> },
  { id: "taste-control", name: "Taste · Brighter ↔ Richer", group: "Controls", w: 1520, h: 240, fill: "#ffffff", render: () => <TasteControl /> },
  { id: "cups-control", name: "Cups", group: "Controls", w: 1520, h: 360, fill: "#ffffff", render: () => <CupsControl /> },
  { id: "buttons-nav", name: "Buttons and navigation", group: "Controls", w: 1560, h: 250, fill: "#ffffff", render: () => <ButtonsNav /> },
  { id: "levels", name: "Levels", group: "Status", w: 1120, h: 500, fill: "#ffffff", render: () => <Levels /> },
  { id: "bag-cards", name: "Bag cards", group: "Status", w: 1300, h: 580, fill: "#ffffff", render: () => <BagCards /> },
  { id: "pairing", name: "Pairing", group: "Moments", w: 1080, h: 580, fill: "#f2f2f2", render: () => <Pairing /> },
  { id: "live-activity", name: "Live Activity", group: "Moments", w: 402, h: 420, fill: "#1c1d1f", render: () => <LiveActivity /> },
  { id: "taste-check", name: "Taste check", group: "Moments", w: 860, h: 330, fill: "#ffffff", render: () => <TasteChecks /> },
  { id: "app-icon", name: "App icon", group: "Moments", w: 400, h: 260, fill: "#ffffff", render: () => <AppIcon /> },
  { id: "type", name: "Type", group: "Foundations", w: 880, h: 480, fill: "#ffffff", render: () => <TypeFrame /> },
  { id: "colour", name: "Colour", group: "Foundations", w: 960, h: 420, fill: "#ffffff", render: () => <ColourFrame /> },
  { id: "materials", name: "Materials", group: "Foundations", w: 1850, h: 330, fill: "#ffffff", render: () => <MaterialsFrame /> },
  { id: "motion", name: "Motion", group: "Foundations", w: 1400, h: 360, fill: "#ffffff", render: () => <MotionFrame /> },
]

export const direction: Direction = { id: "objects", name: "Studio objects", idea: "Things you could hold", Phone, frames }
