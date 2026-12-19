import { useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Bean, Check, ChevronDown, Droplet, Ellipsis, GripHorizontal, Lock } from "lucide-react"
import { BAGS, STAGES } from "../../brew/data"
import type { Bag, BagId } from "../../brew/types"
import { Sleeve } from "./Sleeve"
import { MODES, N, type Mode } from "./tokens"
import s from "./player.module.css"

export const modeVars = (m: Mode) =>
  ({ "--p-ground": m.ground, "--p-glass": m.glass, "--p-ink": m.ink, "--p-ink2": m.ink2, "--p-ink3": m.ink3, "--p-track": m.track, "--p-on": m.onInk }) as CSSProperties

const TOTAL = STAGES.reduce((a, x) => a + x.seconds, 0)
export const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`
export const elapsedOf = (progress: number) => fmt(Math.round(TOTAL * progress))
export const remainingOf = (progress: number) => `−${fmt(Math.max(0, Math.round(TOTAL * (1 - progress))))}`
/** what you'd call it over the counter: "Geisha", "Hambela", "Pink Bourbon" */
export const shortName = (name: string) => {
  const w = name.split(" ")
  return w.length > 2 ? w.slice(0, 2).join(" ") : w[0]
}
export const cupsWord = (n: number) => (n === 0 ? "Under a cup" : n === 1 ? "1 cup" : `${n} cups`)

/* ── the status bar, in the ink it sits on ─────────────────────────────────────────────── */
export function Status({ ink = N.ink }: { ink?: string }) {
  return (
    <div className={s.status} style={{ color: ink }} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill="currentColor">
        <rect x="0" y="8" width="3.2" height="4.5" rx="1" />
        <rect x="5" y="5.6" width="3.2" height="6.9" rx="1" />
        <rect x="10" y="3" width="3.2" height="9.5" rx="1" />
        <rect x="15" y="0.4" width="3.2" height="12.1" rx="1" />
        <path d="M31 2.6a10.6 10.6 0 0 1 7.6 3.1l1.3-1.4A12.6 12.6 0 0 0 31 .6a12.6 12.6 0 0 0-8.9 3.7l1.3 1.4A10.6 10.6 0 0 1 31 2.6Zm0 3.6a6.9 6.9 0 0 1 4.9 2l1.3-1.4a8.9 8.9 0 0 0-12.4 0l1.3 1.4a6.9 6.9 0 0 1 4.9-2Zm0 3.6a3.2 3.2 0 0 1 2.3.9L31 13l-2.3-2.3a3.2 3.2 0 0 1 2.3-.9Z" />
        <rect x="49.5" y="0.5" width="24" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity="0.4" />
        <rect x="51.5" y="2.5" width="18" height="8" rx="2.2" />
        <path d="M75.2 4.4v4.2c.8-.3 1.4-1.1 1.4-2.1s-.6-1.8-1.4-2.1Z" fillOpacity="0.45" />
      </svg>
    </div>
  )
}

/* ── the brew button: play, stop (with its progress ring), done, or can't (with its reason nearby) ───── */
export type BrewKind = "play" | "stop" | "done" | "disabled"
export function BrewButton({ kind, size, progress = 0, onClick, pressed, label, style }: { kind: BrewKind; size: number; progress?: number; onClick?: () => void; pressed?: boolean; label?: string; style?: CSSProperties }) {
  const sw = size * 0.042
  const r = size / 2 - sw / 2 - size * 0.02
  const c = 2 * Math.PI * r
  const tri = size * 0.3
  return (
    <button
      type="button"
      className={s.brewBtn}
      data-kind={kind}
      data-pressed={pressed || undefined}
      aria-label={label ?? (kind === "play" ? "Brew" : kind === "stop" ? "Stop" : kind === "done" ? "Done" : "Can't brew yet")}
      aria-disabled={kind === "disabled" || undefined}
      onClick={(e) => {
        e.stopPropagation()
        if (kind !== "disabled") onClick?.()
      }}
      style={{ width: size, height: size, ...style }}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden>
        {kind === "play" && (
          <>
            <circle cx={size / 2} cy={size / 2} r={size / 2} fill="var(--p-ink)" />
            <path d={triangle(size / 2 + tri * 0.12, size / 2, tri)} fill="var(--p-on)" />
          </>
        )}
        {kind === "done" && (
          <>
            <circle cx={size / 2} cy={size / 2} r={size / 2} fill="var(--p-ink)" />
            <path d={`M ${size * 0.33} ${size * 0.51} L ${size * 0.45} ${size * 0.63} L ${size * 0.68} ${size * 0.39}`} fill="none" stroke="var(--p-on)" strokeWidth={size * 0.07} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {kind === "disabled" && (
          <>
            <circle cx={size / 2} cy={size / 2} r={size / 2 - sw / 2} fill="none" stroke="var(--p-ink3)" strokeWidth={sw} />
            <path d={triangle(size / 2 + tri * 0.12, size / 2, tri)} fill="var(--p-ink3)" />
          </>
        )}
        {kind === "stop" && (
          <>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--p-track)" strokeWidth={sw} />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--p-ink)" strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${c * progress} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
            <rect x={size * 0.37} y={size * 0.37} width={size * 0.26} height={size * 0.26} rx={size * 0.05} fill="var(--p-ink)" />
          </>
        )}
      </svg>
    </button>
  )
}
/** a play triangle with softened corners, centred on its own visual centre */
function triangle(cx: number, cy: number, h: number) {
  const w = h * 0.88
  const x0 = cx - w / 2
  const x1 = cx + w / 2
  const k = h * 0.07
  return `M ${x0 + k} ${cy - h / 2 + k * 0.6} Q ${x0} ${cy - h / 2} ${x0} ${cy - h / 2 + k * 1.8} L ${x0} ${cy + h / 2 - k * 1.8} Q ${x0} ${cy + h / 2} ${x0 + k} ${cy + h / 2 - k * 0.6} L ${x1 - k * 0.9} ${cy + k * 0.9} Q ${x1} ${cy} ${x1 - k * 0.9} ${cy - k * 0.9} Z`
}

/* ── the brew as a track: chapters along the scrubber (heat, bloom, four pours, drawdown) ────────── */
const CHAPTERS = [
  { id: "heat", secs: 25 },
  { id: "bloom", secs: 45 },
  { id: "pour1", secs: 45 },
  { id: "pour2", secs: 45 },
  { id: "pour3", secs: 45 },
  { id: "pour4", secs: 45 },
  { id: "drawdown", secs: 40 },
]
export function Chapters({ progress, live }: { progress: number; live?: boolean }) {
  let t0 = 0
  const at = progress * TOTAL
  return (
    <div className={s.chapters} aria-label="Brew progress">
      {CHAPTERS.map((ch) => {
        const start = t0
        t0 += ch.secs
        const f = Math.max(0, Math.min(1, (at - start) / ch.secs))
        const now = live && at >= start && at < start + ch.secs
        return (
          <span key={ch.id} className={s.chapter} data-now={now || undefined} style={{ flexGrow: ch.secs }}>
            <span className={s.chapterFill} style={{ transform: `scaleX(${f})` }} />
          </span>
        )
      })}
    </div>
  )
}
/** the live mark: three pours, moving only while it really brews */
export function Live({ run }: { run?: boolean }) {
  return (
    <span className={s.live} data-run={run || undefined} aria-hidden>
      <i />
      <i />
      <i />
    </span>
  )
}

/** Home's version of the track: the stage, the time left, and the chapters named under the line */
export function HomeTrack({ progress, detail, left, run }: { progress: number; detail: string; left: string; run?: boolean }) {
  const at = progress * TOTAL
  let t0 = 0
  const names = ["Heat", "Bloom", "Pour 1", "2", "3", "4", "Drawdown"]
  return (
    <div className={s.track}>
      <div className={s.trackHead}>
        <span className={s.trackLead}>
          <Live run={run} /> {detail}
        </span>
        <span className={s.underSoft}>
          <span className={s.num}>{left}</span> left
        </span>
      </div>
      <Chapters progress={progress} live />
      <div className={s.trackNames}>
        {CHAPTERS.map((ch, i) => {
          const start = t0
          t0 += ch.secs
          const now = at >= start && at < start + ch.secs
          return (
            <span key={ch.id} className={s.trackName} data-now={now || undefined} style={{ flexGrow: ch.secs }}>
              {names[i]}
            </span>
          )
        })}
      </div>
    </div>
  )
}

export function Scrubber({ progress, live, label }: { progress: number; live?: boolean; label: ReactNode }) {
  return (
    <div className={s.scrubber}>
      <div className={s.scrubLabel}>{label}</div>
      <Chapters progress={progress} live={live} />
      <div className={s.scrubTimes}>
        <span>{elapsedOf(progress)}</span>
        <span>{remainingOf(progress)}</span>
      </div>
    </div>
  )
}

/* ── taste, as the volume line: thumbless, thickens under the finger, the word read back above ───── */
export function TasteLine({ value, word, onChange, locked, held: forceHeld }: { value: number; word: string; onChange?: (v: number) => void; locked?: boolean; held?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [heldNow, setHeld] = useState(false)
  const held = heldNow || !!forceHeld
  const set = (x: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r || !onChange) return
    onChange(Math.round(Math.max(0, Math.min(1, (x - r.left) / r.width)) * 20) / 20)
  }
  return (
    <div className={s.taste} data-locked={locked || undefined} data-held={held || undefined}>
      <div className={s.readRow}>
        <span className={s.readEnd}>Brighter</span>
        <span className={s.readWord}>{locked ? <><Lock size={13} strokeWidth={2.4} /> {word}, set for this brew</> : word}</span>
        <span className={s.readEnd}>Richer</span>
      </div>
      <div
        ref={ref}
        className={s.lineHit}
        role="slider"
        aria-label="Taste"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={word}
        aria-disabled={locked || undefined}
        onPointerDown={(e) => {
          if (locked) return
          e.stopPropagation()
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          setHeld(true)
          set(e.clientX)
        }}
        onPointerMove={(e) => heldNow && set(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div className={s.line}>
          <div className={s.lineFill} style={{ transform: `scaleX(${value})` }} />
        </div>
        <span className={s.lineMid} />
      </div>
    </div>
  )
}

/* ── cups, 1 to 8: every real choice visible, the chosen one filled ───────────────────────── */
export function Cups({ value, onChange, locked, max }: { value: number; onChange?: (n: number) => void; locked?: boolean; max?: number }) {
  return (
    <div className={s.cups} data-locked={locked || undefined}>
      <div className={s.readRow}>
        <span className={s.readWord}>
          {locked && <Lock size={13} strokeWidth={2.4} />} {value === 1 ? "1 cup" : `${value} cups`} <span className={s.readSoft}>· {(value * 250).toLocaleString("en-US")} ml of water</span>
        </span>
      </div>
      <div className={s.cupRow} role="radiogroup" aria-label="Cups">
        {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            className={s.cup}
            data-on={n === value || undefined}
            data-over={max !== undefined && n > max ? true : undefined}
            disabled={locked}
            onClick={(e) => {
              e.stopPropagation()
              onChange?.(n)
            }}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ── the levels, read in cups: the same line, thin and not draggable, red only when it needs you ──── */
export function Levels({ water, beans, onRefill }: { water: { cups: number; low: boolean; now: number; capacity: number }; beans: { cups: number; low: boolean; now: number; capacity: number }; onRefill?: () => void }) {
  return (
    <div className={s.levels}>
      <Meter icon={<Droplet size={15} strokeWidth={2.2} />} label="Water" level={water} lowWord="Add water" onClick={water.low ? onRefill : undefined} />
      <Meter icon={<Bean size={15} strokeWidth={2.2} />} label="Beans" level={beans} lowWord="Add beans" />
    </div>
  )
}
function Meter({ icon, label, level, lowWord, onClick }: { icon: ReactNode; label: string; level: { cups: number; low: boolean; now: number; capacity: number }; lowWord: string; onClick?: () => void }) {
  const f = Math.max(0.03, level.now / level.capacity)
  const Tag = onClick ? "button" : "div"
  return (
    <Tag type={onClick ? "button" : undefined} className={s.meter} data-low={level.low || undefined} onClick={onClick} aria-label={`${label}: ${cupsWord(level.cups)}${level.low ? `, ${lowWord.toLowerCase()}` : ""}`}>
      <span className={s.meterIcon}>{icon}</span>
      <span className={s.meterTrack}>
        <span className={s.meterFill} style={{ transform: `scaleX(${f})` }} />
      </span>
      <span className={s.meterText}>{level.low ? <span className={s.meterLow}>{lowWord}</span> : cupsWord(level.cups)}</span>
    </Tag>
  )
}

/* ── dial-in, as a mark and a word: a ring (new), half (learning), full (dialed in) ───────── */
export function DialIn({ bag, ink = "currentColor" }: { bag: Bag; ink?: string }) {
  const t = bag.dialIn.tastings
  return (
    <span className={s.dialIn}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <circle cx="6" cy="6" r="5" fill="none" stroke={ink} strokeWidth="1.4" />
        {t >= 3 ? <circle cx="6" cy="6" r="5" fill={ink} /> : t >= 1 ? <path d="M6 1a5 5 0 0 1 0 10Z" fill={ink} /> : null}
      </svg>
      {bag.dialIn.word}
    </span>
  )
}

/* ── the hero: the sleeve, with the name printed straight on its flat field ─────────────── */
export function Hero({ bag, lifted, size = 354 }: { bag: Bag; lifted?: boolean; size?: number }) {
  return (
    <div className={s.hero} data-lifted={lifted || undefined} style={{ width: size, height: size, color: bag.label.ink, ["--hs" as string]: `${size}px` }}>
      <Sleeve id={bag.id} size={size} />
      <div className={s.heroWords}>
        <div className={s.heroName} lang="en">{bag.name}</div>
        <div className={s.heroLine}>
          {[bag.country, bag.process, ...(size >= 300 ? [bag.altitude.replace(" ", "\u00a0")] : [])].map((w, i) => (
            <span key={w} className={s.seg}>
              {i ? " · " : ""}
              {w}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ── the bar, at rest (frames): the same layers the phone morphs into the player ──────────── */
export type BarKind = "ready" | "brewing" | "done" | "scheduled" | "water"
export function barLine(kind: BarKind, o: { cups: number; detail?: string; left?: string; reason?: string | null; time?: string }) {
  if (kind === "brewing") return <>{o.detail} · <span className={s.num}>{o.left}</span> left</>
  if (kind === "done") return <>Ready to pour · {o.cups === 1 ? "1 cup" : `${o.cups} cups`}</>
  if (kind === "scheduled") return <>Brew now, or wait for <span className={s.num}>{o.time ?? "7:00"}</span></>
  if (kind === "water") return <><Droplet size={13} strokeWidth={2.4} className={s.inlineIcon} /> {o.reason ?? `Add water to brew ${o.cups} cups`}</>
  return <>Ready to brew {o.cups === 1 ? "1 cup" : `${o.cups} cups`}</>
}
export const kindOfBar = (k: BarKind): BrewKind => (k === "brewing" ? "stop" : k === "done" ? "done" : k === "water" ? "disabled" : "play")

export function Bar({ bagId, kind, cups = 2, progress = 0.42, detail = "Pour 2 of 4", left = "2:48", pressed, width = 382 }: { bagId: BagId; kind: BarKind; cups?: number; progress?: number; detail?: string; left?: string; pressed?: boolean; width?: number }) {
  const bag = BAGS[bagId]
  return (
    <div className={s.barStatic} style={{ ...modeVars(MODES[bagId]), width }}>
      <span className={s.barShadow} />
      <span className={s.barSurface} />
      <span className={s.barThumb}>
        <Sleeve id={bagId} size={44} radius={7} grain={false} />
      </span>
      <BarText name={bag.name} line={barLine(kind, { cups, detail, left })} />
      <span className={s.barBtnSlot}>
        <BrewButton kind={kindOfBar(kind)} size={48} progress={progress} pressed={pressed} />
      </span>
    </div>
  )
}
export function BarText({ name, line }: { name: string; line: ReactNode }) {
  return (
    <span className={s.barText}>
      <span className={s.barName}>{name}</span>
      <span className={s.barLine}>{line}</span>
    </span>
  )
}

/* ── the queue: up next, with a handle that says it reorders ──────────────────────────── */
export function QueueRow({ bag, onClick }: { bag: Bag; onClick?: () => void }) {
  return (
    <button type="button" className={s.qRow} onClick={onClick}>
      <span className={s.qThumb}>
        <Sleeve id={bag.id} size={52} radius={6} grain={false} />
      </span>
      <span className={s.qText}>
        <span className={s.qName}>{bag.name}</span>
        <span className={s.qSub}>
          {bag.roaster} · <span className={s.num}>{bag.leftG} g</span> left
        </span>
      </span>
      <GripHorizontal size={20} className={s.qGrip} aria-hidden />
    </button>
  )
}

/* ── the player's top: a grabber, close, where it plays, more ─────────────────────────── */
export function PlayerTop({ onClose }: { onClose?: () => void }) {
  return (
    <div className={s.pTop}>
      <span className={s.grabber} />
      <button type="button" className={s.pRound} aria-label="Close" onClick={onClose}>
        <ChevronDown size={22} strokeWidth={2.2} />
      </button>
      <span className={s.pWhere}>
        <MachineGlyph /> Kitchen
      </span>
      <button type="button" className={s.pRound} aria-label="More">
        <Ellipsis size={20} strokeWidth={2.2} />
      </button>
    </div>
  )
}

/** the machine, as a 14 pt glyph: hopper, column, the round control */
export function MachineGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M4 1.2h6l-.6 2.6H4.6Z" strokeLinejoin="round" />
      <rect x="3.2" y="3.8" width="7.6" height="9" rx="1.6" />
      <circle cx="7" cy="7.4" r="1.6" />
    </svg>
  )
}

/* ── taste check: after the cup, optional; it calibrates the next one ─────────────────── */
export function TasteCheck({ bag, onPick, picked }: { bag: Bag; onPick?: (k: "bright" | "right" | "rich") => void; picked?: "bright" | "right" | "rich" }) {
  const opts: { k: "bright" | "right" | "rich"; w: string }[] = [
    { k: "bright", w: "Too bright" },
    { k: "right", w: "Just right" },
    { k: "rich", w: "Too rich" },
  ]
  return (
    <div className={s.check}>
      <div className={s.checkHead}>
        <span className={s.checkTitle}>How was the {shortName(bag.name)}?</span>
        <span className={s.checkSub}>Your answer tunes the next cup. You can skip it.</span>
      </div>
      <div className={s.checkOpts}>
        {opts.map((o) => (
          <button key={o.k} type="button" className={s.checkOpt} data-on={picked === o.k || undefined} onClick={() => onPick?.(o.k)}>
            {picked === o.k && <Check size={15} strokeWidth={2.6} />}
            {o.w}
          </button>
        ))}
      </div>
    </div>
  )
}
