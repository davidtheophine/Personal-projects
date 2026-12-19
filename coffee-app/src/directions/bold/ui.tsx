import { useRef, useState, type ReactNode } from "react"
import type { Bag, Brew, Level } from "../../brew/types"
import { BagArt, CupGlyph, DialMark, HopperGlyph, Icon, INK, TankGlyph } from "./draw"
import s from "./bold.module.css"

export const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(" ")
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`

/** The status bar, in ink */
export function StatusBar({ ink = INK }: { ink?: string }) {
  return (
    <div className={s.status} style={{ color: ink }}>
      <span className={s.statusTime}>9:41</span>
      <span className={s.statusIcons}>
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={i * 5} y={9 - i * 3} width="3" height={3 + i * 3} rx="1" fill={ink} />
          ))}
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" aria-hidden fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round">
          <path d="M1.5 4.2 A10 10 0 0 1 15.5 4.2" />
          <path d="M4.3 7 A6 6 0 0 1 12.7 7" />
          <circle cx="8.5" cy="10" r="1.4" fill={ink} stroke="none" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
          <rect x="1" y="1" width="22" height="11" rx="3.5" fill="none" stroke={ink} strokeWidth="1.6" opacity="0.45" />
          <rect x="3" y="3" width="18" height="7" rx="2" fill={ink} />
          <path d="M25 4.5 V8.5" stroke={ink} strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
        </svg>
      </span>
    </div>
  )
}

/** The Brew control: rest (green, on its shadow), disabled (dashed, sunk, with its reason), brewing (a sunk track filling green) */
export function BrewControl({ brew, onStart, pressed, side }: { brew: Pick<Brew, "phase" | "progress" | "stageDetail" | "timeLeft" | "cups" | "blocked">; onStart?: () => void; pressed?: boolean; side?: ReactNode }) {
  if (brew.phase === "brewing") {
    return (
      <div className={s.row}>
        <div className={s.track} role="progressbar" aria-valuenow={Math.round(brew.progress * 100)} aria-label="Brewing">
          <div className={s.trackFill} style={{ width: `${Math.max(4, brew.progress * 100)}%` }} />
          <div className={s.trackText}>
            <span>{brew.stageDetail}</span>
            <span>{brew.timeLeft}</span>
          </div>
        </div>
        {side}
      </div>
    )
  }
  const label = brew.phase === "scheduled" ? "Brew now" : `Brew ${plural(brew.cups, "cup")}`
  if (brew.blocked) {
    return (
      <div className={s.actions} style={{ marginTop: 0, paddingLeft: 0 }}>
        <span className={s.reason}>
          <Icon name="drop" w={18} />
          {brew.blocked}
        </span>
        <div className={s.row}>
          <button type="button" className={cx(s.btn, s.disabled)} aria-disabled="true">
            {label}
          </button>
          {side}
        </div>
      </div>
    )
  }
  return (
    <div className={s.row}>
      <button type="button" className={cx(s.btn, s.primary)} data-pressed={pressed || undefined} onClick={onStart}>
        {label}
      </button>
      {side}
    </div>
  )
}

/** A square secondary beside the Brew control */
export function SquareButton({ icon, label, onClick, pressed }: { icon: "sliders" | "stop"; label: string; onClick?: () => void; pressed?: boolean }) {
  return (
    <button type="button" className={cx(s.btn, s.square, icon === "stop" && s.squareLabel)} aria-label={label} onClick={onClick} data-pressed={pressed || undefined}>
      <Icon name={icon} />
      {icon === "stop" && <span>Stop</span>}
    </button>
  )
}

/** Cups 1–8, drawn as cups. Full cups are the count; the ones past the tank's water are dashed */
export function CupsControl({ cups, water, onCups }: { cups: number; water: number; onCups?: (n: number) => void }) {
  const short = cups > water
  return (
    <div className={s.section} style={{ marginTop: 0 }}>
      <div className={s.sectionHead}>
        <span className={s.headM}>{plural(cups, "cup")}</span>
        <span className={s.meta} style={short ? { color: INK } : undefined}>
          {short ? `Water for ${water} only` : `Water for ${water}`}
        </span>
      </div>
      <div className={s.cups} role="radiogroup" aria-label="Cups">
        {Array.from({ length: 8 }, (_, i) => (
          <button key={i} type="button" role="radio" aria-checked={i + 1 === cups} aria-label={plural(i + 1, "cup")} className={s.cupBtn} onClick={() => onCups?.(i + 1)}>
            <CupGlyph full={i < cups} missing={i >= water} />
          </button>
        ))}
      </div>
    </div>
  )
}

const STOPS = [0, 0.25, 0.5, 0.75, 1]
/** Taste, Brighter ↔ Richer: five detents, the span from Balanced inked, a thumb that sinks while held */
export function TasteControl({ strength, word, onStrength, held: heldProp }: { strength: number; word: string; onStrength?: (v: number) => void; held?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)
  const at = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const v = Math.max(0, Math.min(1, (clientX - r.left) / r.width))
    const snap = STOPS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))
    if (snap !== strength) onStrength?.(snap)
  }
  const pct = (v: number) => `calc(18px + ${v} * (100% - 36px))`
  const span = (v: number) => `calc(${v} * (100% - 36px))`
  const lo = Math.min(0.5, strength)
  const hi = Math.max(0.5, strength)
  return (
    <div className={s.section} style={{ marginTop: 0 }}>
      <div className={s.sectionHead}>
        <span className={s.headS}>{word}</span>
        <span className={s.meta}>Taste</span>
      </div>
      <div
        ref={ref}
        className={s.taste}
        role="slider"
        aria-label="Taste"
        aria-valuetext={word}
        aria-valuenow={strength}
        aria-valuemin={0}
        aria-valuemax={1}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setHeld(true)
          at(e.clientX)
        }}
        onPointerMove={(e) => held && at(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") onStrength?.(Math.max(0, strength - 0.25))
          if (e.key === "ArrowRight") onStrength?.(Math.min(1, strength + 0.25))
        }}
      >
        <div className={s.tasteTrack} />
        <div className={s.tasteSpan} style={{ left: pct(lo), width: span(hi - lo) }} />
        {STOPS.map((v) => (
          <span key={v} className={s.tasteStop} style={{ left: pct(v), opacity: v === 0.5 ? 1 : 0.9 }} />
        ))}
        <span className={s.tasteThumb} style={{ left: pct(strength) }} data-held={held || heldProp || undefined} />
      </div>
      <div className={s.tasteEnds}>
        <span>Brighter</span>
        <span>Richer</span>
      </div>
    </div>
  )
}

/** A level, read in cups, with its drawing; low turns the drawing dashed and the caption into the fix */
export function LevelItem({ kind, level, onFix }: { kind: "water" | "beans"; level: Level; onFix?: () => void }) {
  const frac = level.now / level.capacity
  const fix = kind === "water" ? "Fill the tank" : "Top up beans"
  const Tag = level.low && onFix ? "button" : "div"
  return (
    <Tag type={Tag === "button" ? "button" : undefined} className={cx(s.level, level.low && onFix && s.levelTap)} onClick={level.low ? onFix : undefined}>
      {kind === "water" ? <TankGlyph level={frac} /> : <HopperGlyph level={frac} />}
      <span className={s.levelText}>
        <span className={s.headS}>{plural(level.cups, "cup")}</span>
        {level.low ? <span className={s.levelFix}>{fix}</span> : <span className={s.meta}>of {kind}</span>}
      </span>
    </Tag>
  )
}

/** A bag card: the bag drawn, its name (wraps on words), roaster, origin, and how far it's dialled in */
export function BagCard({ bag, w = 360 }: { bag: Bag; w?: number }) {
  return (
    <div style={{ width: w, display: "flex", gap: 18, padding: "18px 18px 18px 22px", border: "2px solid var(--ink)", borderRadius: 20, boxShadow: "var(--shadow-ui)", background: "var(--paper)", alignItems: "flex-start" }}>
      <BagArt bag={bag} w={84} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: 1, paddingTop: 2 }}>
        <span className={s.headM} style={{ fontSize: 24, lineHeight: "26px" }}>
          {bag.name}
        </span>
        <span className={s.small} style={{ color: "var(--ink-2)" }}>
          {bag.roaster}
        </span>
        <span className={s.meta}>
          {bag.country} · {bag.process} · {bag.altitude.replace(" ", "\u00a0")}
        </span>
        <span className={s.meta} style={{ color: "var(--ink-2)" }}>
          {bag.notes.join(", ")}
        </span>
        <span className={s.small} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
          <DialMark word={bag.dialIn.word} />
          {bag.dialIn.word}
          <span className={s.meta}>· {bag.leftG} g left</span>
        </span>
      </div>
    </div>
  )
}
