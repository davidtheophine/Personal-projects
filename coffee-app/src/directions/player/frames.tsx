import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import { Check } from "lucide-react"
import { MotionSpec, Spec } from "../../board/Board"
import { BAGS, BAG_ORDER, MACHINE } from "../../brew/data"
import type { BagId } from "../../brew/types"
import { Machine } from "./Machine"
import { Phone } from "./Phone"
import { Bar, BrewButton, Chapters, Cups, DialIn, Hero, Levels, Live, MachineGlyph, PlayerTop, Status, TasteCheck, TasteLine, elapsedOf, modeVars, remainingOf } from "./parts"
import { Sleeve } from "./Sleeve"
import { MODES, N } from "./tokens"
import s from "./player.module.css"
import f from "./frames.module.css"

/** A tinted crop of the player, for showing a control where it lives */
function OnTint({ id, children, pad = 20, style }: { id: BagId; children: ReactNode; pad?: number; style?: CSSProperties }) {
  return (
    <div className={f.tint} style={{ ...modeVars(MODES[id]), background: MODES[id].ground, padding: pad, ...style }}>
      {children}
    </div>
  )
}
function Cell({ children, spec, w }: { children: ReactNode; spec: ReactNode; w?: number }) {
  return (
    <div className={f.cell} style={{ width: w }}>
      <div className={f.cellBody}>{children}</div>
      <Spec>{spec}</Spec>
    </div>
  )
}

/** "rgb(20 20 20 / 0.14)" → "#141414 14%", as Figma writes a variable with opacity */
const hexOf = (v: string) => {
  const m = v.match(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/)
  if (!m) return v
  const h = [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, "0")).join("").toUpperCase()
  return `#${h} ${Math.round(Number(m[4]) * 100)}%`
}

/* ── Controls ─────────────────────────────────────────── */
export function BrewControl() {
  return (
    <div className={`${s.kit} ${f.stack}`}>
      <Cell spec={<><b>Rest</b><span>ink circle 48, ▶ in player/on</span><span>tap = brew 2 cups</span></>}>
        <Bar bagId="geisha" kind="ready" width={354} />
      </Cell>
      <Cell spec={<><b>Pressed</b><span>scale .92 · 140 ms ease-out</span><span>within the first frame</span></>}>
        <Bar bagId="geisha" kind="ready" pressed width={354} />
      </Cell>
      <Cell spec={<><b>Can’t, with its reason</b><span>stroke ink/3 · the line says why</span></>}>
        <Bar bagId="pink" kind="water" width={354} />
      </Cell>
      <Cell spec={<><b>Brewing</b><span>ring = progress · square = stop, quiet</span></>}>
        <Bar bagId="hambela" kind="brewing" width={354} />
      </Cell>
      <div className={f.btnRow}>
        {(
          [
            ["geisha", "play", "Brew"],
            ["geisha", "pressed", "Pressed"],
            ["pink", "disabled", "Can’t"],
            ["hambela", "stop", "Stop"],
          ] as const
        ).map(([id, k, w]) => (
          <div key={w} className={f.btnTile}>
            <OnTint id={id} pad={12}>
              <BrewButton kind={k === "pressed" ? "play" : k} pressed={k === "pressed"} size={76} progress={0.42} />
            </OnTint>
            <span className={f.cap}>{w} · in the player, 76</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TasteControl() {
  const [v, setV] = useState(0.3)
  const word = (x: number) => (x < 0.2 ? "Brighter" : x < 0.4 ? "A touch brighter" : x <= 0.6 ? "Balanced" : x <= 0.8 ? "A touch richer" : "Richer")
  return (
    <div className={`${s.kit} ${f.stack}`}>
      <Cell spec={<><b>Rest</b><span>track 7, fill ink, no thumb · drag it</span><span>the notch = this bag’s balance</span></>}>
        <OnTint id="hambela">
          <TasteLine value={v} word={word(v)} onChange={setV} />
        </OnTint>
      </Cell>
      <Cell spec={<><b>Held</b><span>track scaleY 1.7 · the word reads back as it moves</span></>}>
        <OnTint id="hambela">
          <TasteLine value={0.72} word={word(0.72)} held />
        </OnTint>
      </Cell>
      <Cell spec={<><b>Locked while it brews</b><span>a lock and the words, not only faint</span></>}>
        <OnTint id="geisha">
          <TasteLine value={0.5} word="Balanced" locked />
        </OnTint>
      </Cell>
    </div>
  )
}

export function CupsControl() {
  const [n, setN] = useState(2)
  return (
    <div className={`${s.kit} ${f.stack}`}>
      <Cell spec={<><b>Chosen</b><span>8 real choices, the chosen one filled · tap</span></>}>
        <OnTint id="geisha">
          <Cups value={n} onChange={setN} max={4} />
        </OnTint>
      </Cell>
      <Cell spec={<><b>More than the tank holds</b><span>numerals past the water in ink/3; Brew says why</span></>}>
        <OnTint id="pink">
          <Cups value={6} max={2} />
        </OnTint>
      </Cell>
      <Cell spec={<><b>Locked while it brews</b></>}>
        <OnTint id="hambela">
          <Cups value={3} locked />
        </OnTint>
      </Cell>
    </div>
  )
}

export function ButtonsNav() {
  return (
    <div className={`${s.kit} ${f.stack}`}>
      <Cell spec={<><b>Player top</b><span>grabber (drag down to close) · close · where it plays · more</span></>}>
        <OnTint id="pink" pad={0} style={{ paddingBottom: 6 }}>
          <PlayerTop />
        </OnTint>
      </Cell>
      <Cell spec={<><b>Round, on white</b><span>40 · fill/1 · pressed scale .94</span></>}>
        <div className={f.center} style={{ justifyContent: "flex-start", gap: 16 }}>
          <span className={s.roundBtn} style={{ display: "inline-grid" }}>
            <MachineGlyph size={18} />
          </span>
          <span className={s.roundBtn} style={{ display: "inline-grid", transform: "scale(0.94)", background: "#e8e8e8" }}>
            <MachineGlyph size={18} />
          </span>
        </div>
      </Cell>
      <Cell spec={<><b>Choice</b><span>46 pill, line 1.2 · chosen = ink, with a tick</span></>}>
        <div className={f.center} style={{ gap: 8 }}>
          <span className={s.checkOpt}>Too bright</span>
          <span className={s.checkOpt} data-on>
            <Check size={15} strokeWidth={2.6} />
            Just right
          </span>
        </div>
      </Cell>
      <Cell spec={<><b>The one primary</b><span>ink pill 52 · used once a screen (here, a pairing card)</span></>}>
        <div className={f.center}>
          <button type="button" className={f.primary}>Add to Kitchen</button>
        </div>
      </Cell>
    </div>
  )
}

/* ── Status ───────────────────────────────────────────── */
export function LevelsFrame() {
  const m = MACHINE.ready
  return (
    <div className={`${s.kit} ${f.stack}`}>
      <Cell spec={<><b>Normal</b><span>read in cups · line 46×4, not draggable</span></>}>
        <Levels water={m.water} beans={m.beans} />
      </Cell>
      <Cell spec={<><b>Low water</b><span>needs/red, the word and the tap to fix it</span></>}>
        <Levels water={MACHINE.water.water} beans={m.beans} />
      </Cell>
      <Cell spec={<><b>Low beans</b></>}>
        <Levels water={m.water} beans={{ now: 22, capacity: 300, cups: 1, low: true }} />
      </Cell>
    </div>
  )
}

export function BagCards() {
  return (
    <div className={`${s.kit} ${f.shelf}`}>
      {BAG_ORDER.map((id) => {
        const b = BAGS[id]
        return (
          <button key={id} type="button" className={f.album}>
            <span className={f.albumArt}>
              <Sleeve id={id} size={172} />
            </span>
            <span className={f.albumName}>{b.name}</span>
            <span className={f.albumSub}>{b.roaster}</span>
            <span className={f.albumMeta}>
              <DialIn bag={b} />
              <span className={f.albumLeft}>· {b.leftG} g left</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function Sleeves() {
  return (
    <div className={f.sleeves}>
      {BAG_ORDER.map((id) => (
        <div key={id} className={f.sleeveCell}>
          <div className={f.sleeveArt}>
            <Sleeve id={id} size={300} />
          </div>
          <Spec>
            <b>{BAGS[id].roaster}</b>
            <span>{BAGS[id].label.colour}</span>
            <span>{id === "geisha" ? "Instrument Serif italic" : id === "hambela" ? "Geist Mono" : "Archivo 125 ExtraBold"}</span>
          </Spec>
        </div>
      ))}
    </div>
  )
}

/* ── Moments ──────────────────────────────────────────── */
export function Pairing() {
  return (
    <div className={`${s.kit} ${f.pairing}`}>
      <div className={f.pairCell}>
        <div className={f.pairCard}>
          <div className={f.pairArt}>
            <Machine ring="search" width={92} />
            <svg className={f.pairPhone} width="44" height="88" viewBox="0 0 44 88" aria-hidden>
              <rect x="1" y="1" width="42" height="86" rx="9" fill="#FFFFFF" stroke="#0B0B0C" strokeWidth="1.6" />
              <rect x="15" y="5.5" width="14" height="4" rx="2" fill="#0B0B0C" />
            </svg>
          </div>
          <div className={f.pairTitle}>Hold your iPhone near Ondo</div>
          <div className={f.pairBody}>Right by the round control. It chimes when it hears you.</div>
          <div className={f.pairStatus}>
            <Live run={false} /> Listening for Ondo
          </div>
          <button type="button" className={f.textBtn}>Set it up another way</button>
        </div>
        <span className={f.cap}>Searching · the ring turns while it listens</span>
      </div>
      <div className={f.pairCell}>
        <div className={f.pairCard}>
          <div className={f.pairArt}>
            <Machine ring="on" width={92} />
          </div>
          <div className={f.pairTitle}>Ondo · Kitchen</div>
          <div className={f.pairBody}>That chime was it. It’ll live in the Kitchen, where you’re standing.</div>
          <div className={f.rooms}>
            {["Kitchen", "Living room", "Office"].map((r, i) => (
              <span key={r} className={s.checkOpt} data-on={i === 0 || undefined} style={{ flex: "none", padding: "0 14px", height: 38 }}>
                {r}
              </span>
            ))}
          </div>
          <button type="button" className={f.primary}>Add to Kitchen</button>
        </div>
        <span className={f.cap}>Found · it chimed, the ring holds</span>
      </div>
      <div className={f.pairCell}>
        <div className={f.pairCard}>
          <div className={f.pairArt}>
            <Machine ring="off" width={92} />
            <span className={f.pairTick}>
              <Check size={16} strokeWidth={3} />
            </span>
          </div>
          <div className={f.pairTitle}>It’s in the Kitchen</div>
          <div className={f.pairBody}>Whenever it brews, it shows in the bar at the foot of every screen.</div>
          <div className={f.pairBar}>
            <Bar bagId="geisha" kind="ready" width={314} />
          </div>
          <button type="button" className={f.primary}>Done</button>
        </div>
        <span className={f.cap}>Connected · the ring goes dark again</span>
      </div>
    </div>
  )
}

function Island({ id, progress }: { id: BagId; progress: number }) {
  const r = 9
  const c = 2 * Math.PI * r
  return (
    <div className={f.island}>
      <span className={f.islandArt}>
        <Sleeve id={id} size={24} radius={6} grain={false} />
      </span>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r={r} fill="none" stroke="rgb(255 255 255 / 0.22)" strokeWidth="2.4" />
        <circle cx="12" cy="12" r={r} fill="none" stroke={MODES[id].label} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={`${c * progress} ${c}`} transform="rotate(-90 12 12)" />
      </svg>
    </div>
  )
}
function Activity({ id, done }: { id: BagId; done?: boolean }) {
  const b = BAGS[id]
  const p = done ? 1 : 0.42
  return (
    <div className={f.la} style={{ ...modeVars(MODES[id]), background: MODES[id].ground, color: MODES[id].ink }}>
      <div className={f.laTop}>
        <span className={f.laArt}>
          <Sleeve id={id} size={56} radius={8} grain={false} />
        </span>
        <span className={f.laText}>
          <span className={f.laName}>{b.name}</span>
          <span className={f.laLine}>{done ? "Ready to pour · 2 cups" : "Pour 2 of 4 · 2 cups"}</span>
        </span>
        <BrewButton kind={done ? "done" : "stop"} size={44} progress={p} />
      </div>
      {done ? (
        <div className={f.laDone}>How was it? Open to say, and the next cup listens.</div>
      ) : (
        <div className={f.laScrub}>
          <Chapters progress={p} live />
          <div className={s.scrubTimes}>
            <span>{elapsedOf(p)}</span>
            <span>{remainingOf(p)}</span>
          </div>
        </div>
      )}
    </div>
  )
}
export function LiveActivity() {
  return (
    <div className={`${s.kit} ${f.lock}`}>
      <Status ink="#FFFFFF" />
      <Island id="pink" progress={0.42} />
      <div className={f.lockDate}>Wednesday 16 December</div>
      <div className={f.lockTime}>9:41</div>
      <div className={f.laStack}>
        <Activity id="pink" />
        <span className={f.capDark}>Brewing · the bar, on the Lock Screen; the Island keeps the ring</span>
        <Activity id="hambela" done />
        <span className={f.capDark}>Cup ready · it stays until you’ve poured</span>
      </div>
    </div>
  )
}

export function TasteCheckFrame() {
  return (
    <div className={`${s.kit} ${f.row}`}>
      <Cell spec={<><b>Asked</b><span>on Home, once the cup is ready · optional</span></>} w={354}>
        <div className={f.checkPad}>
          <TasteCheck bag={BAGS.pink} />
        </div>
      </Cell>
      <Cell spec={<><b>Answered</b><span>the next cup moves a step; the note says so</span></>} w={354}>
        <div className={f.checkPad}>
          <TasteCheck bag={BAGS.geisha} picked="bright" />
          <div className={f.checkNote}>Next cup a touch richer</div>
        </div>
      </Cell>
    </div>
  )
}

function Icon({ size }: { size: number }) {
  const r = size * 0.31
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block", borderRadius: size * 0.2237 }} aria-hidden>
      <rect width={size} height={size} fill="#0B0B0C" />
      <circle cx={size / 2} cy={size / 2} r={size * 0.23} fill="#1F1F22" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth={size * 0.045} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#FFFFFF" strokeWidth={size * 0.045} strokeLinecap="round" strokeDasharray={`${c * 0.62} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  )
}
export function AppIcon() {
  return (
    <div className={`${s.kit} ${f.icons}`}>
      <div className={f.iconCell}>
        <Icon size={180} />
        <span className={f.cap}>180 · the round control, its ring lit part-way</span>
      </div>
      <div className={f.iconSmall}>
        <div className={f.iconCell}>
          <Icon size={60} />
          <span className={f.cap}>60</span>
        </div>
        <div className={f.iconCell}>
          <Icon size={40} />
          <span className={f.cap}>40</span>
        </div>
      </div>
    </div>
  )
}

/* ── Foundations ──────────────────────────────────────── */
export function TypeFrame() {
  const rows: [string, CSSProperties, string][] = [
    ["Pink Bourbon Thermal Shock", { font: "700 38px/38px 'Instrument Sans'", fontStretch: "86%", letterSpacing: "-0.032em", maxWidth: 300 }, "Name on the sleeve · Bold 38/38 · wdth 86 · −3.2% · wraps at words"],
    ["Kitchen", { font: "700 34px/40px 'Instrument Sans'", fontStretch: "92%", letterSpacing: "-0.028em" }, "Room · Bold 34/40 · wdth 92 · −2.8%"],
    ["Hambela Natural", { font: "700 27px/30px 'Instrument Sans'", fontStretch: "88%", letterSpacing: "-0.026em" }, "Player name · Bold 27/30 · wdth 88"],
    ["Up next", { font: "700 21px/26px 'Instrument Sans'", fontStretch: "92%", letterSpacing: "-0.015em" }, "Section · Bold 21/26 · wdth 92"],
    ["Pour 2 of 4", { font: "600 18px/24px 'Instrument Sans'", letterSpacing: "-0.01em" }, "Stage · SemiBold 18/24"],
    ["Jasmine, bergamot, white peach", { font: "500 15px/20px 'Instrument Sans'", color: N.ink2 }, "Body · Medium 15/20 · ink/2"],
    ["2:02 −2:48 · 94° · 1:16.5", { font: "500 13px/18px 'Instrument Sans'", fontVariantNumeric: "tabular-nums" }, "Figures · Medium 12–15 · tabular (tnum) everywhere"],
  ]
  return (
    <div className={`${s.kit} ${f.type}`}>
      {rows.map(([t, st, cap]) => (
        <div key={cap} className={f.typeRow}>
          <div style={st}>{t}</div>
          <span className={f.cap}>{cap}</span>
        </div>
      ))}
      <div className={f.typeFaces}>
        <span className={f.typeFace} style={{ background: MODES.geisha.label, color: "#141414", font: "italic 400 32px/32px 'Instrument Serif'" }}>Kite Hill</span>
        <span className={f.typeFace} style={{ background: MODES.hambela.label, color: "#FFFFFF", font: "500 17px/32px 'Geist Mono'" }}>Northline</span>
        <span className={f.typeFace} style={{ background: MODES.pink.label, color: "#141414", font: "800 19px/32px 'Archivo'", fontStretch: "125%" }}>LOW TIDE</span>
      </div>
      <span className={f.cap}>The roasters’ own faces, only on their sleeves · Serif italic, Mono, Archivo 125</span>
    </div>
  )
}

export function ColourFrame() {
  const neutrals: [string, string][] = [
    ["ground", N.ground],
    ["fill/1", N.fill],
    ["line", N.line],
    ["ink/3", N.ink3],
    ["ink/2", N.ink2],
    ["ink", N.ink],
    ["needs", N.needs],
  ]
  return (
    <div className={`${s.kit} ${f.colour}`}>
      <div className={f.swRow}>
        {neutrals.map(([n, c]) => (
          <div key={n} className={f.sw}>
            <span className={f.swChip} style={{ background: c }} />
            <span className={f.swName}>{n}</span>
            <span className={f.swHex}>{c}</span>
          </div>
        ))}
      </div>
      <span className={f.cap}>The phone: white and true greys. One hue for a state: needs (water, beans)</span>
      <div className={f.modes}>
        {BAG_ORDER.map((id) => {
          const m = MODES[id]
          return (
            <div key={id} className={f.mode} style={{ background: m.ground, color: m.ink }}>
              <div className={f.modeTop}>
                <span className={f.modeArt}>
                  <Sleeve id={id} size={56} radius={6} grain={false} />
                </span>
                <span className={f.modeName}>cover/{id}</span>
              </div>
              {(
                [
                  ["label", m.label],
                  ["player/ground", m.ground],
                  ["player/ink", m.ink],
                  ["player/track", m.track],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className={f.modeVar}>
                  <span className={f.modeDot} style={{ background: v, boxShadow: `0 0 0 1px ${m.track}` }} />
                  <span>{k}</span>
                  <span className={f.modeHex}>{hexOf(v)}</span>
                </div>
              ))}
            </div>
          )
        })}
      </div>
      <span className={f.cap}>Variable collection “player”, a mode per cover: a flat tint sampled from the sleeve, a step deeper so its edge reads</span>
    </div>
  )
}

export function Materials() {
  return (
    <div className={`${s.kit} ${f.materials}`}>
      <Cell w={354} spec={<><b>Bar glass</b><span className={f.fig}>Background blur 24 · fill player/glass 84% · inner shadow 0 .5 white 50% · drop 0 1 2 #000 14% + 0 14 34 −6 #000 20%</span></>}>
        <div className={f.glassDemo}>
          <div className={f.glassRows}>
            {(["hambela", "pink"] as const).map((id) => (
              <div key={id} className={f.glassRow}>
                <Sleeve id={id} size={52} radius={6} grain={false} />
                <span>{BAGS[id].name}</span>
              </div>
            ))}
          </div>
          <div className={f.glassBar}>
            <Bar bagId="geisha" kind="ready" width={334} />
          </div>
        </div>
      </Cell>
      <Cell w={260} spec={<><b>Words on the sleeve</b><span className={f.fig}>No blur, no band: the forms keep clear of the lower left, the name sits on the flat field in the label’s ink</span></>}>
        <div className={f.center} style={{ padding: 16 }}>
          <Hero bag={BAGS.pink} size={228} />
        </div>
      </Cell>
      <Cell w={200} spec={<><b>Print grain</b><span className={f.fig}>Noise · mono · 11% · multiply, on sleeves ≥ 120</span></>}>
        <div className={f.grainCrop}>
          <div style={{ transform: "translate(-300px, -120px)" }}>
            <Sleeve id="hambela" size={800} />
          </div>
        </div>
      </Cell>
      <Cell w={300} spec={<><b>Resting · lifted</b><span className={f.fig}>stroke .5 #000 8% → drop 0 1 2 #000 16% + 0 22 40 −14 #000 36%</span></>}>
        <div className={f.liftPair}>
          <span className={f.liftRest}>
            <Sleeve id="geisha" size={112} />
          </span>
          <span className={f.liftUp}>
            <Sleeve id="geisha" size={112} />
          </span>
        </div>
      </Cell>
    </div>
  )
}

/* ── Motion specimens: the only frames that loop ──────────────────── */
function useTick(ms: number) {
  const [t, setT] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setT((x) => x + 1), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return t
}
function MorphSpecimen() {
  const t = useTick(2600)
  const open = t % 2 === 1
  return (
    <div className={f.miniPhone}>
      <div className={f.miniScale}>
        <Phone screen={open ? "brew" : "home"} state="ready" bag={BAGS.hambela} still={false} />
      </div>
    </div>
  )
}
function HoldSpecimen() {
  const t = useTick(1300)
  const held = t % 2 === 1
  const v = held ? 0.74 : 0.34
  return (
    <div style={{ width: 300 }}>
      <OnTint id="pink">
        <TasteLine value={v} word={v > 0.6 ? "A touch richer" : "A touch brighter"} held={held} />
      </OnTint>
    </div>
  )
}
function RingSpecimen() {
  const t = useTick(60)
  const p = (t % 120) / 120
  return (
    <OnTint id="geisha" pad={28} style={{ display: "flex", alignItems: "center", gap: 22, borderRadius: 18 }}>
      <BrewButton kind="stop" size={76} progress={p} />
      <span className={f.ringWord}>
        <Live run /> Pour {Math.min(4, Math.floor(p * 4) + 1)} of 4
      </span>
    </OnTint>
  )
}
export function MotionFrame() {
  return (
    <div className={`${s.kit} ${f.motion}`}>
      <div className={f.motionCell} style={{ width: 300 }}>
        <MotionSpec title="Bar ⇄ player" timing="open ≈ 480 ms · close ≈ 340 ms" easing="spring 300/32 open · 420/42 close" figma="Smart animate: Sleeve, Brew button and Surface are shared layers; words cross-fade">
          <MorphSpecimen />
        </MotionSpec>
      </div>
      <div className={f.motionCell} style={{ width: 360 }}>
        <MotionSpec title="Taste, held" timing="220 ms" easing="cubic-bezier(.23, 1, .32, 1)" figma="Track height 7 → 12 on press; the word swaps, never scales">
          <HoldSpecimen />
        </MotionSpec>
      </div>
      <div className={f.motionCell} style={{ width: 340 }}>
        <MotionSpec title="The ring and the pours" timing="linear, with the brew" easing="ring: linear · pours: 760–1040 ms ease-in-out, alternate" figma="Arc sweep bound to a progress variable; the live mark loops only while it brews">
          <RingSpecimen />
        </MotionSpec>
      </div>
    </div>
  )
}
