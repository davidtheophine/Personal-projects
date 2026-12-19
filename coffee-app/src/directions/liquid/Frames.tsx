import { useEffect, useRef, useState, type ReactNode } from "react"
import { MotionConfig, motion } from "motion/react"
import { ChevronRight, X } from "lucide-react"
import { BAGS, BAG_ORDER, strengthWord } from "../../brew/data"
import type { Bag, BagId, Level } from "../../brew/types"
import { MotionSpec, Spec } from "../../board/Board"
import { ArcText, BloomRings, Cup, CupCanvas, png, rimOf, type CupHandle } from "./Cup"
import { BrewButton, CupsRow, LevelLine, NotesArc, StatusBar, TasteCup, coffeeInk } from "./Parts"
import { LiquidPhone, TasteCheck, type Moment } from "./Phone"
import { toneHex } from "./tone"
import s from "./liquid.module.css"
import f from "./frames.module.css"

/** A frame's own surface, with the direction's tokens */
const Board = ({ children, sheet, dark, className }: { children: ReactNode; sheet?: boolean; dark?: boolean; className?: string }) => (
  <MotionConfig reducedMotion="user">
    <div className={`${s.board} ${f.surface} ${className ?? ""}`} data-sheet={sheet || undefined} data-dark={dark || undefined}>
      {children}
    </div>
  </MotionConfig>
)

const State = ({ name, children, spec }: { name: string; children: ReactNode; spec?: ReactNode }) => (
  <div className={f.state}>
    <div className={f.stateBody}>{children}</div>
    <Spec>
      <span className="bd-spec-title">{name}</span>
      {spec}
    </Spec>
  </div>
)

/** A phone frame for a moment no state starts in (the cup ready, the taste check) */
export const MomentShot = ({ moment, bag, strength }: { moment: Moment; bag: Bag; strength?: number }) => (
  <div className="bd-phone">
    <LiquidPhone screen="home" state="ready" bag={bag} still moment={moment} strength={strength} />
  </div>
)

/* ——— Controls ——— */

export function BrewControl() {
  const ink = coffeeInk("geisha", 0.5)
  return (
    <Board className={f.grid2}>
      <State name="Rest" spec={<><span>fill coffee/deep (Geisha · balanced)</span><span className="bd-spec-figma">drop shadow 0 1 1.5 22% + 0 10 22 −10 30%</span></>}>
        <BrewButton look="rest" label="Brew 2 cups" ink={ink} />
      </State>
      <State name="Pressed" spec={<><span>scale .97 · fill +50% light</span><span className="bd-spec-figma">spring 700 / 40, under 120 ms</span></>}>
        <BrewButton look="pressed" label="Brew 2 cups" ink={ink} />
      </State>
      <State name="Disabled, with its reason" spec={<><span>fill grey/88 · ink/3 label</span><span>the reason above, in ink</span></>}>
        <BrewButton look="disabled" label="Brew 2 cups" reason="Add water to brew 2 cups" ink={ink} />
      </State>
      <State name="Brewing" spec={<><span>steps down to a quiet outline</span><span className="bd-spec-figma">stroke 1 inside grey/79</span></>}>
        <BrewButton look="brewing" label="Stop" ink="" />
      </State>
    </Board>
  )
}

function TasteLive({ bag, start }: { bag: Bag; start: number }) {
  const [v, setV] = useState(start)
  const cup = useRef<CupHandle>(null)
  return (
    <div className={f.tasteOne}>
      <TasteCup bag={bag} strength={v} size={264} width={354} onChange={setV} cupRef={cup} />
      <p className={s.tasteWord}>{strengthWord(v)}</p>
    </div>
  )
}

export function TasteControl() {
  return (
    <Board sheet className={f.row3}>
      <State name="Brighter" spec={<><span>Geisha · strength 0</span><span className="bd-spec-figma">shader uSigma × 0.75</span></>}>
        <TasteLive bag={BAGS.geisha} start={0} />
      </State>
      <State name="Balanced, the bag's own" spec={<><span>Hambela · strength .5</span><span className="bd-spec-figma">uSigma × 1.68</span></>}>
        <TasteLive bag={BAGS.hambela} start={0.5} />
      </State>
      <State name="Richer" spec={<><span>Pink Bourbon · strength 1</span><span className="bd-spec-figma">uSigma × 3.75</span><span>drag the cup, or tap a stop</span></>}>
        <TasteLive bag={BAGS.pink} start={1} />
      </State>
    </Board>
  )
}

function CupsLive({ bag, start }: { bag: BagId; start: number }) {
  const [n, setN] = useState(start)
  return (
    <div className={f.cupsOne}>
      <div className={s.cupsHead}>
        <span className={s.cupsCount}>{n} {n === 1 ? "cup" : "cups"}</span>
        <span className={s.cupsMl}>{n * 250} ml</span>
      </div>
      <CupsRow bag={bag} cups={n} onChange={setN} />
    </div>
  )
}

export function CupsControl() {
  return (
    <Board sheet className={f.stack}>
      <State name="1 cup · Hambela" spec={<span>tap a cup: it and the ones before it fill</span>}>
        <CupsLive bag="hambela" start={1} />
      </State>
      <State name="2 cups · Geisha (default)" spec={<span>a cup 36 on a 44 pitch · shader stills @2x</span>}>
        <CupsLive bag="geisha" start={2} />
      </State>
      <State name="8 cups, the carafe · Pink Bourbon" spec={<span>250 ml a cup · figures tabular</span>}>
        <CupsLive bag="pink" start={8} />
      </State>
    </Board>
  )
}

export function ButtonsNav() {
  const [when, setWhen] = useState<"now" | "later">("now")
  return (
    <Board sheet className={f.stack}>
      <State name="Primary, once a screen" spec={<span>h 56 · pill · fill coffee/deep</span>}>
        <BrewButton look="rest" label="Brew now" ink={coffeeInk("hambela", 0.5)} />
      </State>
      <State name="Quiet" spec={<span>h 56 · stroke grey/79</span>}>
        <BrewButton look="brewing" label="How was it?" ink="" icon={false} />
      </State>
      <State name="Opens the sheet · close · when" spec={<span>a row that opens has a chevron · the choice is underlined</span>}>
        <div className={f.navRow}>
          <button type="button" className={s.settings}>
            2 cups · Balanced
            <ChevronRight size={16} strokeWidth={1.75} />
          </button>
          <span className={s.close} aria-label="Close" role="img">
            <X size={18} strokeWidth={1.75} />
          </span>
        </div>
        <div className={f.navRow} style={{ justifyContent: "flex-start", gap: 22, marginTop: 14 }}>
          {(
            [
              ["now", "Now"],
              ["later", "Tomorrow, 7:00"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={when === id} className={s.whenOption} onClick={() => setWhen(id)}>
              {label}
            </button>
          ))}
        </div>
      </State>
    </Board>
  )
}

/* ——— Status ——— */

const lv = (now: number, capacity: number, per: number, low: number): Level => ({ now, capacity, unit: capacity > 10 ? "g" : "L", cups: Math.floor(now / per), low: now < low })

export function Levels() {
  return (
    <Board className={f.stack}>
      <State name="Normal" spec={<span>read in cups · hairline 2, ink on grey/82</span>}>
        <div className={s.levels} style={{ position: "static" }}>
          <LevelLine name="Water" level={lv(1.1, 1.5, 0.25, 0.5)} />
          <LevelLine name="Beans" level={lv(96, 300, 15, 30)} />
        </div>
      </State>
      <State name="Low" spec={<span>says so in words · the line runs short · tap to say it's filled</span>}>
        <div className={s.levels} style={{ position: "static" }}>
          <LevelLine name="Water" level={lv(0.2, 1.5, 0.25, 0.5)} onTap={() => {}} hint="Tap once it's filled" />
          <LevelLine name="Beans" level={lv(22, 300, 15, 30)} />
        </div>
      </State>
    </Board>
  )
}

const dots = (n: number) => (
  <span className={f.tastings} aria-label={`${n} of 3 tastings`}>
    {[0, 1, 2].map((i) => (
      <i key={i} data-on={i < n || undefined} />
    ))}
  </span>
)

export function BagCards() {
  return (
    <Board className={f.bags}>
      {BAG_ORDER.map((id) => {
        const b = BAGS[id]
        const size = 300
        return (
          <article key={id} className={f.bag}>
            <div className={f.bagCup} style={{ width: size, height: size }}>
              <Cup size={size} bag={id} />
              <NotesArc bag={b} size={size} rim={rimOf(size)} />
            </div>
            <h3 className={f.bagName}>{b.name}</h3>
            <p className={s.byline}>
              {b.roaster} · {b.region}, {b.country}
            </p>
            <p className={f.bagFacts}>
              {b.process} · {b.altitude} · {b.leftG} g left
            </p>
            <p className={f.dial}>
              {dots(b.dialIn.tastings)}
              {b.dialIn.word}
            </p>
          </article>
        )
      })}
    </Board>
  )
}

/* ——— Moments ——— */

function Ripples({ size, rim, count, settled }: { size: number; rim: number; count: number; settled?: boolean }) {
  const c = size / 2
  return (
    <svg className={s.overlay} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <circle key={i} cx={c} cy={c} r={rim + 14 + i * (settled ? 7 : 12)} fill="none" stroke="var(--ink)" strokeOpacity={settled ? 0.22 : 0.3 - i * 0.09} strokeWidth={1} />
      ))}
    </svg>
  )
}

export function Pairing() {
  const size = 270
  const rim = rimOf(size)
  return (
    <Board className={f.row3}>
      <State name="Searching" spec={<span>rings leave the cup, slowly, while it looks</span>}>
        <div className={f.pair}>
          <div className={f.pairCup} style={{ width: size, height: size }}>
            <Cup size={size} bag="geisha" level={0} />
            <Ripples size={size} rim={rim} count={3} />
          </div>
          <h3 className={f.pairTitle}>Looking for your Ondo</h3>
          <p className={s.underNote}>Plug it in and keep your phone close.</p>
        </div>
      </State>
      <State name="Found" spec={<span>its name on the arc · press the round control to pair</span>}>
        <div className={f.pair}>
          <div className={f.pairCup} style={{ width: size, height: size }}>
            <Cup size={size} bag="geisha" level={0} />
            <svg className={s.overlay} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
              <ArcText cx={size / 2} cy={size / 2} r={rim + 16} span={52} side="top" className={f.pairArc}>
                Ondo · Kitchen
              </ArcText>
            </svg>
          </div>
          <h3 className={f.pairTitle}>Press the round control</h3>
          <p className={s.underNote}>On the front of Ondo, once. Its ring lights.</p>
        </div>
      </State>
      <State name="Connected" spec={<span>the first cup is poured into the empty one</span>}>
        <div className={f.pair}>
          <div className={f.pairCup} style={{ width: size, height: size }}>
            <Cup size={size} bag="geisha" />
            <svg className={s.overlay} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
              <ArcText cx={size / 2} cy={size / 2} r={rim + 16} span={52} side="top" className={f.pairArc}>
                Ondo · Kitchen
              </ArcText>
            </svg>
          </div>
          <h3 className={f.pairTitle}>Connected</h3>
          <p className={s.underNote}>Ondo is in the kitchen, ready for a bag.</p>
          <div style={{ width: "100%", marginTop: 20 }}>
            <BrewButton look="rest" label="Scan your first bag" ink={coffeeInk("geisha", 0.5)} />
          </div>
        </div>
      </State>
    </Board>
  )
}

export function LiveActivity() {
  const size = 96
  const rim = rimOf(size)
  return (
    <Board dark className={f.lock}>
      <StatusBar ink="#fff" />
      <div className={f.island}>
        <span className={f.islandCup}>
          <img src={png("brewing-hambela")} width={30} height={30} alt="" />
        </span>
        <span className={f.islandTime}>2:48</span>
      </div>
      <p className={f.lockDate}>Tuesday 16 December</p>
      <p className={f.lockClock}>9:41</p>
      <div className={f.activity}>
        <div className={f.activityCup} style={{ width: size, height: size }}>
          <img src={png("brewing-hambela")} width={size} height={size} alt="" />
          <BloomRings size={size} rim={rim} rings={[1, 1, 0.4, 0, 0]} gap={3.5} first={5} className={s.overlay} />
        </div>
        <div className={f.activityText}>
          <p className={f.activityName}>Hambela Natural</p>
          <p className={f.activityStage}>Pour 2 of 4 · 2 cups</p>
        </div>
        <div className={f.activityTime}>
          <span>2:48</span>
          <small>Ready 9:44</small>
        </div>
      </div>
      <Spec>
        <span className="bd-spec-title">Lock Screen, brewing</span>
        <span>the cup as it fills · rings for the pours</span>
        <span className="bd-spec-figma">background blur 30 · fill #2C2C2C 72%</span>
      </Spec>
    </Board>
  )
}

export function TasteCheckFrame() {
  return (
    <Board className={f.check}>
      <div className={f.checkCup}>
        <Cup size={210} bag="pink" />
      </div>
      <TasteCheck bag={BAGS.pink} strength={0.5} picked={0} />
      <Spec>
        <span className="bd-spec-title">After the cup, optional</span>
        <span>tap the cup you'd rather have had · the next brew moves a stop toward it</span>
      </Spec>
    </Board>
  )
}

export function AppIcon() {
  return (
    <Board className={f.icons}>
      {[180, 120, 60].map((n) => (
        <figure key={n} className={f.iconFig}>
          <span className={f.icon} style={{ width: n, height: n, borderRadius: n * 0.2237 }}>
            <img src={png("icon")} width={n * 1.04} height={n * 1.04} alt="" />
          </span>
          <figcaption>{n}</figcaption>
        </figure>
      ))}
      <Spec>
        <span className="bd-spec-title">App icon</span>
        <span>a cup of Hambela on the table, from above · nothing else</span>
        <span className="bd-spec-figma">shader still @1024, corner smoothing 60%</span>
      </Spec>
    </Board>
  )
}

/* ——— Foundations ——— */

export function TypeFrame() {
  const rows: [string, string, ReactNode][] = [
    ["coffee/name", "Newsreader 400 · 40/42 · −2.2%", <span className={s.name}>Pink Bourbon</span>],
    ["coffee/moment", "Newsreader 400 · 34/38 · −2%", <span className={s.moment}>Ready to pour</span>],
    ["coffee/stage", "Newsreader 400 · 24/28", <span className={s.stage}>Pour 2 of 4</span>],
    ["coffee/notes", "Newsreader italic 400 · 15, on the arc", <span className={f.notesSample}>Jasmine · Bergamot · White peach</span>],
    ["figure/in-cup", "Inter 300 · 42/46 · −3.5% · tabular", <span className={s.inCupFigure}>2:48</span>],
    ["ui/action", "Inter 500 · 17/22 · −1%", <span className={f.uiAction}>Brew 2 cups</span>],
    ["ui/body", "Inter 400 · 15/20 · ink/2", <span className={s.byline} style={{ marginTop: 0 }}>Kite Hill Coffee · Panama, washed</span>],
    ["ui/value", "Inter 500 · 17/22 · tabular", <span className={s.levelValue}>2 cups · 500 ml</span>],
    ["ui/caption", "Inter 400 · 13/18 · ink/2", <span className={s.levelName}>Water</span>],
  ]
  return (
    <Board sheet className={f.type}>
      {rows.map(([name, spec, sample]) => (
        <div key={name} className={f.typeRow}>
          <div className={f.typeSample}>{sample}</div>
          <div className={f.typeSpec}>
            <b>{name}</b>
            <span>{spec}</span>
          </div>
        </div>
      ))}
    </Board>
  )
}

export function ColourFrame() {
  const neutrals: [string, string][] = [
    ["table", "#EDEDED"],
    ["sheet", "#FFFFFF"],
    ["ink/1", "#141414"],
    ["ink/2", "#5E5E5E"],
    ["ink/3", "#969696"],
    ["hairline", "#D2D2D2"],
  ]
  return (
    <Board sheet className={f.colour}>
      <div className={f.neutrals}>
        {neutrals.map(([n, hex]) => (
          <div key={n} className={f.swatch}>
            <span style={{ background: hex }} />
            <b>{n}</b>
            <small>{hex}</small>
          </div>
        ))}
      </div>
      <div className={f.modes}>
        {BAG_ORDER.map((id) => (
          <div key={id} className={f.mode}>
            <p className={f.modeName}>
              coffee · <i>{BAGS[id].name}</i>
            </p>
            <div className={f.ramp}>
              {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                <div key={v} className={f.rampStep}>
                  <img src={png(`cup-${id}-${v * 100}`)} width={84} height={84} alt="" />
                  <span className={f.chip} style={{ background: toneHex(id, v, 0.9) }} />
                  <small>{toneHex(id, v, 0.9).toUpperCase()}</small>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Spec>
        <span className="bd-spec-title">The coffee is the only colour</span>
        <span>a mode per bag, a step per taste · red-brown to near-black, hue 0–19° (orange starts near 25°)</span>
        <span className="bd-spec-figma">variables: coffee/thin, coffee/deep per mode · button fill = coffee/deep</span>
      </Spec>
    </Board>
  )
}

export function MaterialsFrame() {
  const crop = (name: string, scale: number, x: number, y: number) => (
    <span className={f.crop}>
      <img src={png(name)} style={{ width: 375 * scale, height: 375 * scale, left: -x * scale, top: -y * scale }} alt="" />
    </span>
  )
  return (
    <Board sheet className={f.materials}>
      <figure className={f.mat}>
        {crop("cup-geisha-50", 1.6, 72, 88)}
        <figcaption>
          <b>Coffee surface</b>
          <span>Beer–Lambert through the glaze, the window's reflection, meniscus</span>
          <span className="bd-spec-figma">shader fill “cup” · uSigma, uLevel, uRipple</span>
        </figcaption>
      </figure>
      <figure className={f.mat}>
        {crop("cup-hambela-50", 1.6, 30, 30)}
        <figcaption>
          <b>Glaze, the rim</b>
          <span>white, a rounded lip, a soft gloss; the wall in its own shade</span>
          <span className="bd-spec-figma">part of the shader fill · or a ring: Glass refraction .2, light 135°, frost 0</span>
        </figcaption>
      </figure>
      <figure className={f.mat}>
        {crop("cup-pink-50", 1.6, 205, 205)}
        <figcaption>
          <b>Cup on the table</b>
          <span>a tight contact shadow and a faint wide one, away from the window</span>
          <span className="bd-spec-figma">drop shadow 0 0 3 30% + 6 10 28 14%</span>
        </figcaption>
      </figure>
      <figure className={f.mat}>
        <span className={f.crop} data-sheet>
          <span className={f.sheetSample} />
        </span>
        <figcaption>
          <b>Sheet over the table</b>
          <span>white over #EDEDED, radius 30; Home dims under it</span>
          <span className="bd-spec-figma">fill #FFF · layer under: #0E0E0E 26%</span>
        </figcaption>
      </figure>
    </Board>
  )
}

function RippleSpecimen() {
  const cup = useRef<CupHandle>(null)
  useEffect(() => {
    const pts = [
      [0.3, 0.2],
      [-0.25, -0.3],
      [0.05, 0.35],
    ]
    let i = 0
    const fire = () => {
      const [x, y] = pts[i++ % pts.length]
      cup.current?.ripple(x, y, 0.0005)
    }
    const t0 = setTimeout(fire, 400)
    const id = setInterval(fire, 2600)
    return () => (clearTimeout(t0), clearInterval(id))
  }, [])
  return (
    <div
      style={{ width: 300, height: 300, cursor: "pointer" }}
      onPointerDown={(e) => {
        const b = e.currentTarget.getBoundingClientRect()
        cup.current?.ripple((e.clientX - b.left - 150) / 100, -(e.clientY - b.top - 150) / 100, 0.0005)
      }}
    >
      <CupCanvas size={300} bag="geisha" strength={0.5} level={1} handle={cup} />
    </div>
  )
}

function RingSpecimen() {
  const size = 270
  const rim = rimOf(size)
  const c = size / 2
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <img src={png("brewing-geisha")} width={size} height={size} alt="" />
      <svg className={s.overlay} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={c} cy={c} r={rim + 15} fill="none" stroke="var(--ring-done)" />
        <motion.circle
          cx={c}
          cy={c}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={1.25}
          initial={{ r: rim + 2, opacity: 0 }}
          animate={{ r: [rim + 2, rim + 22, rim + 22], opacity: [0, 1, 0.3] }}
          transition={{ duration: 2.4, times: [0, 0.45, 1], ease: [0.16, 1, 0.3, 1], repeat: Infinity, repeatDelay: 0.6 }}
        />
      </svg>
    </div>
  )
}

function DeepenSpecimen() {
  const steps = [0, 0.5, 1, 0.5]
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % steps.length), 1400)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const v = steps[i]
  return (
    <div className={f.deepen}>
      <div style={{ position: "relative", width: 240, height: 240 }}>
        {[0, 0.5, 1].map((x) => (
          <motion.img key={x} src={png(`cup-hambela-${x * 100}`)} width={240} height={240} alt="" style={{ position: "absolute", inset: 0 }} animate={{ opacity: x === v ? 1 : 0 }} transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }} />
        ))}
      </div>
      <motion.p className={s.tasteWord} key={v} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 500, damping: 40 }}>
        {strengthWord(v)}
      </motion.p>
    </div>
  )
}

export function MotionFrame() {
  return (
    <Board sheet className={f.motion}>
      <MotionSpec title="A touch makes a ripple" timing="ring out at .62 rim/s, fades over 1.8 s" easing="damped wave, exp(−1.1 t)" figma="shader uRipple keyframed · live, tap it">
        <RippleSpecimen />
      </MotionSpec>
      <MotionSpec title="Each pour, a ring" timing="2.4 s out, then settles to its slot" easing="cubic .16, 1, .3, 1" figma="Motion: stroke radius + opacity keyframes">
        <RingSpecimen />
      </MotionSpec>
      <MotionSpec title="The taste deepens the coffee" timing="240 ms cross-fade · word spring" easing="cubic .2, 0, 0, 1 · spring 500/40" figma="shader uSigma tween · text stagger off">
        <DeepenSpecimen />
      </MotionSpec>
    </Board>
  )
}
