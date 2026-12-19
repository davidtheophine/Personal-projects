import { createContext, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { motion, useMotionValueEvent, useReducedMotion, useSpring } from "motion/react"
import { STAGES, strengthWord } from "../../brew/data"
import type { Bag, Level as LevelT } from "../../brew/types"
import s from "./instrument.module.css"

/** The board's "cup ready" frame shows Home after a brew has run: Phone reads this to draw it as done */
export const ForceDone = createContext(false)

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")
export const KEY_TRAVEL = { type: "spring", stiffness: 900, damping: 40, mass: 1 } as const
export const KEY_LATCH = { type: "spring", stiffness: 600, damping: 30 } as const
export const DETENT = { stiffness: 700, damping: 26 }
export const SHEET = { type: "spring", stiffness: 420, damping: 40 } as const

/** A plate of bead-blasted aluminium, carrying the tokens (Figma: linear fill + Noise mono) */
export function Face({ children, className, style }: { children?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cx(s.tokens, s.face, className)} style={style}>
      {children}
    </div>
  )
}

/** The status bar, in the face's ink */
export function StatusBar({ ink = "var(--ink-1)" }: { ink?: string }) {
  return (
    <div className={s.status} style={{ color: ink }}>
      <span className={s.statusTime}>9:41</span>
      <span className={s.statusIcons} aria-hidden>
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 2.4c2.2 0 4.2.8 5.7 2.2l1.2-1.3A10 10 0 0 0 8 .6 10 10 0 0 0 1.1 3.3l1.2 1.3A8.2 8.2 0 0 1 8 2.4Z" />
          <path d="M8 5.9c1.3 0 2.4.5 3.3 1.2l1.2-1.3A6.6 6.6 0 0 0 8 4.1c-1.7 0-3.3.6-4.5 1.7l1.2 1.3c.9-.7 2-1.2 3.3-1.2Z" />
          <path d="M8 9.3c.4 0 .8.1 1 .4L8 11.4 7 9.7c.3-.3.6-.4 1-.4Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" opacity=".45" />
        </svg>
      </span>
    </div>
  )
}

export type LampState = "off" | "on" | "breathe" | "alert"
/** The one LED: a lens set in a bezel. Its colour is the only state colour on the face */
export function Lamp({ state, still }: { state: LampState; still?: boolean }) {
  const reduce = useReducedMotion()
  const breathe = state === "breathe" && !still && !reduce
  return (
    <span className={s.lamp} data-state={state} role="img" aria-label={`lamp ${state === "alert" ? "red" : state === "off" ? "off" : "green"}`}>
      <motion.span className={s.lampLens} animate={breathe ? { opacity: [1, 0.55, 1] } : { opacity: 1 }} transition={breathe ? { duration: 2.4, ease: "easeInOut", repeat: Infinity } : { duration: 0.12 }} />
    </span>
  )
}

export type KeyMode = "rest" | "pressed" | "latched" | "disabled"
/** The primary: a black anodised round key in a milled well. It travels on press and latches while brewing */
export function BrewKey({ mode, label, size = 128, onPress, still }: { mode: KeyMode; label: string; size?: number; onPress?: () => void; still?: boolean }) {
  const reduce = useReducedMotion()
  const z = mode === "rest" ? 0 : mode === "latched" ? -8 : -10
  const well = size + 16
  return (
    <span className={s.keyWell} style={{ width: well, height: well }}>
      <motion.button
        type="button"
        className={s.keyCap}
        data-mode={mode}
        aria-disabled={mode === "disabled"}
        aria-pressed={mode === "latched"}
        style={{ width: size, height: size, transformPerspective: 600 }}
        initial={false}
        animate={{ z }}
        whileTap={mode === "disabled" || mode === "latched" ? undefined : { z: -10 }}
        transition={still || reduce ? { duration: 0 } : mode === "latched" ? KEY_LATCH : KEY_TRAVEL}
        onClick={mode === "disabled" ? undefined : onPress}
      >
        <span className={s.keyLabel}>{label}</span>
      </motion.button>
    </span>
  )
}

/** A raised aluminium key (the secondary) */
export function SoftKey({ children, onPress, pressed, className, style, label }: { children: ReactNode; onPress?: () => void; pressed?: boolean; className?: string; style?: CSSProperties; label?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={cx(s.soft, className)}
      data-pressed={pressed ? "true" : "false"}
      aria-pressed={pressed}
      aria-label={label}
      style={{ transformPerspective: 400, ...(style as Record<string, string | number>) }}
      initial={false}
      animate={{ z: pressed ? -3 : 0 }}
      whileTap={{ z: -3 }}
      transition={reduce ? { duration: 0 } : pressed ? KEY_LATCH : KEY_TRAVEL}
      onClick={onPress}
    >
      {children}
    </motion.button>
  )
}

/** Cups: eight latching keys; the chosen one stays down */
export function CupKeys({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <div className={s.cups} role="radiogroup" aria-label="cups">
      {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
        <SoftKey key={n} className={s.cupKey} pressed={n === value} onPress={() => onChange?.(n)} label={`${n} ${n === 1 ? "cup" : "cups"}`}>
          {n}
        </SoftKey>
      ))}
    </div>
  )
}

/** 500 ml, then litres: 1 L, 1.25 L, 2 L */
export const waterFor = (cups: number) => (cups * 250 < 1000 ? `${cups * 250} ml` : `${+((cups * 250) / 1000).toFixed(2)} L`)
export const cupsWord = (n: number) => `${n} ${n === 1 ? "cup" : "cups"}`

/** Words in the grotesk, every figure in it set in the mono (tabular): "500 ml water · 30 g beans" */
export function Fig({ children, className, style }: { children: string; className?: string; style?: CSSProperties }) {
  const parts = children.split(/(\d[\d:.,]*\d|\d)/)
  return (
    <span className={className} style={style}>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} className={s.figIn}>
            {p.split(",").map((q, j) => (j ? [<span key={j} className={s.figComma}>,</span>, q] : q))}
          </span>
        ) : (
          p.split(" · ").map((q, j) => (j ? [<span key={`s${j}`} className={s.sep}>·</span>, q] : q))
        ),
      )}
    </span>
  )
}
export const tasteWord = (v: number) => strengthWord(v).toLowerCase()

/** What the machine works out from the taste: the numbers, one step down */
export function recipeFor(bag: Bag, v: number) {
  const t = bag.recipe.tempC + Math.round((v - 0.5) * 4)
  const base = parseFloat(bag.recipe.ratio.split(":")[1])
  const r = base + (0.5 - v) * 2
  return { temp: `${t} °C`, ratio: `1:${r.toFixed(1).replace(/\.0$/, "")}`, grind: bag.recipe.grind.toLowerCase() }
}

/**
 * The taste arc: a wide, shallow ruler low on the screen. 41 ticks, 11 detents; ticks lengthen and darken toward the
 * pin; the pin's word rides the arc above it, glyph by glyph (textPath). Drag, tap or arrow keys; it snaps to detents.
 */
export function TasteArc({ value, onChange, width = 402, still, engaged: forceEngaged }: { value: number; onChange?: (v: number) => void; width?: number; still?: boolean; engaged?: boolean }) {
  const id = useId().replace(/:/g, "")
  const reduce = useReducedMotion()
  const R = 480
  const H = 150
  const W = width
  const c = { x: W / 2, y: R + 78 }
  const half = Math.asin((W / 2 - 44) / R)
  const spring = useSpring(value, DETENT)
  const [shown, setShown] = useState(value)
  const [drag, setDrag] = useState(false)
  const engaged = forceEngaged || drag
  const svg = useRef<SVGSVGElement>(null)
  useMotionValueEvent(spring, "change", (v) => setShown(v))
  useEffect(() => {
    if (still || reduce) {
      spring.jump(value)
      setShown(value)
    } else spring.set(value)
  }, [value, still, reduce, spring])

  const ang = (v: number) => -half + 2 * half * v
  const pt = (a: number, r: number) => ({ x: c.x + r * Math.sin(a), y: c.y - r * Math.cos(a) })
  const arcPath = (r: number, a0: number, a1: number) => {
    const p0 = pt(a0, r)
    const p1 = pt(a1, r)
    return `M ${p0.x} ${p0.y} A ${r} ${r} 0 0 1 ${p1.x} ${p1.y}`
  }
  const snap = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 10) / 10
  const fromX = (clientX: number) => {
    const box = svg.current!.getBoundingClientRect()
    const x = ((clientX - box.left) / box.width) * W
    const a = Math.asin(Math.max(-1, Math.min(1, (x - c.x) / R)))
    return snap((a + half) / (2 * half))
  }

  const sigma = engaged ? 0.1 : 0.07
  const rise = engaged ? 28 : 20
  const ticks = Array.from({ length: 41 }, (_, i) => {
    const tv = i / 40
    const major = i % 4 === 0
    const b = Math.exp(-(((tv - shown) / sigma) ** 2))
    const len = (major ? 10 : 6) + b * rise
    const a = ang(tv)
    const p0 = pt(a, R)
    const p1 = pt(a, R + len)
    const op = Math.min(1, (major ? 0.34 : 0.2) + b * 0.8)
    return <line key={i} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke="var(--ink-1)" strokeOpacity={op} strokeWidth={major ? 1.5 : 1.1} strokeLinecap="round" />
  })
  const wordR = R + 56
  const wordA0 = -half - 0.2
  const wordOffset = (ang(shown) - wordA0) * wordR
  const endR = R - 24
  const endA0 = -half - 0.2
  const pin0 = pt(ang(shown), R - 6)
  const pin1 = pt(ang(shown), R + 44)
  const mid = pt(0, R - 13)

  return (
    <svg
      ref={svg}
      className={s.arc}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      tabIndex={0}
      aria-label="taste"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      aria-valuetext={strengthWord(value)}
      onPointerDown={(e) => {
        if (!onChange) return
        e.currentTarget.setPointerCapture(e.pointerId)
        setDrag(true)
        onChange(fromX(e.clientX))
      }}
      onPointerMove={(e) => {
        if (drag && onChange) {
          const v = fromX(e.clientX)
          if (v !== value) onChange(v)
        }
      }}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      onKeyDown={(e) => {
        if (!onChange) return
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange(snap(value - 0.1))
        if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange(snap(value + 0.1))
      }}
    >
      <defs>
        <path id={`w${id}`} d={arcPath(wordR, wordA0, half + 0.2)} />
        <path id={`e${id}`} d={arcPath(endR, endA0, half + 0.2)} />
      </defs>
      {ticks}
      <circle cx={mid.x} cy={mid.y} r={2.5} fill="var(--ink-1)" opacity={0.55} />
      <line className={s.arcPin} x1={pin0.x} y1={pin0.y} x2={pin1.x} y2={pin1.y} stroke="var(--ink-1)" strokeWidth={2} strokeLinecap="round" />
      <text className={s.arcWord}>
        <textPath href={`#w${id}`} startOffset={wordOffset} textAnchor="middle">
          {tasteWord(value)}
        </textPath>
      </text>
      <text className={s.arcEnd}>
        <textPath href={`#e${id}`} startOffset={(ang(0) - endA0) * endR} textAnchor="middle">
          brighter
        </textPath>
      </text>
      <text className={s.arcEnd}>
        <textPath href={`#e${id}`} startOffset={(ang(1) - endA0) * endR} textAnchor="middle">
          richer
        </textPath>
      </text>
    </svg>
  )
}

/** A level: its name, cup ticks printed over a milled slot, the fill, the figure */
export function Level({ name, level, onPress }: { name: string; level: LevelT; onPress?: () => void }) {
  const cap = Math.round(level.unit === "L" ? level.capacity / 0.25 : level.capacity / 15)
  const frac = Math.max(0, Math.min(1, level.now / level.capacity))
  const Tag = onPress ? "button" : "div"
  return (
    <Tag className={s.level} data-tap={onPress ? "true" : "false"} onClick={onPress} {...(onPress ? { type: "button" as const, "aria-label": `${name}: ${cupsWord(level.cups)}, tap to refill` } : {})}>
      <span className={cx(s.print, s.levelName)}>{name}</span>
      <span className={s.levelScale}>
        <span className={s.levelTicks}>
          {Array.from({ length: cap + 1 }, (_, i) => (
            <span key={i} className={s.levelTick} style={{ left: `calc(${(i / cap) * 100}% - ${i === cap ? 1 : 0}px)`, opacity: i <= level.cups ? 1 : 0.45, height: i % 4 === 0 || level.unit === "L" ? 6 : 4, marginTop: i % 4 === 0 || level.unit === "L" ? 0 : 2 }} />
          ))}
        </span>
        <span className={s.levelSlot}>
          <span className={s.levelFill} style={{ width: `${frac * 100}%` }} />
        </span>
      </span>
      <span className={cx(s.label, s.levelValue)} style={{ fontWeight: 500 }}>
        <Fig>{cupsWord(level.cups)}</Fig>
        {level.low && <span className={s.label} style={{ marginLeft: 8 }}>low</span>}
      </span>
    </Tag>
  )
}

const TOTAL = STAGES.reduce((a, x) => a + x.seconds, 0)
/** The brew as a ruler: a tick every 10 s, the stages' bounds long, the four pours as dots, the pin where it is */
export function StageRuler({ progress, width = 354, current }: { progress: number; width?: number; current: string }) {
  const W = width
  const xAt = (sec: number) => (sec / TOTAL) * W
  const now = progress * TOTAL
  let acc = 0
  const bounds = STAGES.map((st) => {
    const b = { ...st, start: acc }
    acc += st.seconds
    return b
  })
  const pour = bounds.find((b) => b.id === "pour")!
  return (
    <div className={s.stage} style={{ width: W, height: 52 }}>
      <svg width={W} height={30} viewBox={`0 0 ${W} 30`} style={{ overflow: "visible", display: "block" }}>
        {Array.from({ length: Math.floor(TOTAL / 10) + 1 }, (_, i) => {
          const x = xAt(i * 10)
          return <line key={i} x1={x} x2={x} y1={10} y2={16} stroke="var(--ink-1)" strokeOpacity={i * 10 <= now ? 0.9 : 0.28} strokeWidth={1} />
        })}
        {[...bounds.map((b) => b.start), TOTAL].map((sec, i) => {
          const x = Math.min(W - 0.75, Math.max(0.75, xAt(sec)))
          return <line key={`b${i}`} x1={x} x2={x} y1={2} y2={16} stroke="var(--ink-1)" strokeOpacity={sec <= now ? 1 : 0.4} strokeWidth={1.5} />
        })}
        {Array.from({ length: 4 }, (_, i) => {
          const x = xAt(pour.start + (pour.seconds / 4) * i + 6)
          return <circle key={`p${i}`} cx={x} cy={6} r={1.75} fill="var(--ink-1)" opacity={pour.start + (pour.seconds / 4) * i <= now ? 1 : 0.35} />
        })}
        <rect x={0} y={20} width={W} height={4} rx={2} fill="var(--alu-well)" />
        <rect x={0} y={20} width={Math.max(4, xAt(now))} height={4} rx={2} fill="var(--ink-1)" />
        <line x1={xAt(now)} x2={xAt(now)} y1={-4} y2={28} stroke="var(--ink-1)" strokeWidth={2} strokeLinecap="round" />
      </svg>
      {bounds.map((b, i) => (
        <span key={b.id} className={cx(s.print, s.stageLabel)} style={i === bounds.length - 1 ? { right: 0, color: b.id === current ? "var(--ink-1)" : undefined } : { left: xAt(b.start), color: b.id === current ? "var(--ink-1)" : "var(--ink-3)" }}>
          {b.id === "drawdown" ? "drawdown" : b.id}
        </span>
      ))}
    </div>
  )
}

/** The bag, drawn flat in the roaster's own label colour, its motif in the label's ink */
export function BagArt({ bag, w = 76 }: { bag: Bag; w?: number }) {
  const h = (w / 80) * 104
  const id = useId().replace(/:/g, "")
  const ink = bag.label.ink
  const motif = () => {
    const cxm = 40
    const cym = 62
    if (bag.id === "geisha")
      return (
        <g fill={ink}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2
            return <circle key={i} cx={cxm + Math.cos(a) * 8} cy={cym + Math.sin(a) * 8} r={6.2} />
          })}
          <circle cx={cxm} cy={cym} r={3.2} fill={bag.label.colour} />
        </g>
      )
    if (bag.id === "hambela")
      return (
        <g fill="none" stroke={ink} strokeWidth={1.6}>
          {[[34, 56, 7], [46, 55, 6.5], [40, 66, 7], [29, 67, 5.5], [51, 66, 5.5], [40, 76, 5]].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
      )
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2
      const r = i % 2 === 0 ? 17 : 8.5
      return `${cxm + Math.cos(a) * r},${cym + Math.sin(a) * r}`
    }).join(" ")
    return (
      <g>
        <polygon points={pts} fill={ink} strokeLinejoin="round" stroke={ink} strokeWidth={3} />
        <circle cx={cxm} cy={cym} r={3} fill={bag.label.colour} />
      </g>
    )
  }
  return (
    <svg width={w} height={h} viewBox="0 0 80 104" style={{ display: "block", flex: "none", filter: "drop-shadow(0 1px 0.5px rgb(0 0 0 / 22%)) drop-shadow(0 6px 10px rgb(0 0 0 / 10%))" }} aria-hidden>
      <defs>
        <linearGradient id={`g${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".12" />
          <stop offset=".18" stopColor="#000" stopOpacity="0" />
          <stop offset=".78" stopColor="#fff" stopOpacity=".06" />
          <stop offset="1" stopColor="#000" stopOpacity=".14" />
        </linearGradient>
      </defs>
      <path d="M6 4 H74 L76 98 Q76 102 72 102 H8 Q4 102 4 98 Z" fill={bag.label.colour} />
      <path d="M6 4 H74 L74.4 16 H5.6 Z" fill="#000" opacity=".08" />
      <path d="M6 16 H74.4" stroke="#000" strokeOpacity=".14" strokeWidth=".8" />
      {motif()}
      <path d="M6 4 H74 L76 98 Q76 102 72 102 H8 Q4 102 4 98 Z" fill={`url(#g${id})`} />
    </svg>
  )
}

export type Ring = "off" | "on" | "alert"
/** The machine, front elevation: smoked-glass hopper, clear tank behind, the aluminium column, the round control
 *  whose thin ring is the lamp, the glass carafe on a flat base. Symmetric; nothing on it that doesn't work */
export function Machine({ w = 120, ring = "off", cups = 0.45, ringOpacity = 1 }: { w?: number; ring?: Ring; cups?: number; ringOpacity?: number }) {
  const id = useId().replace(/:/g, "")
  const h = (w / 120) * 200
  const ringColour = ring === "on" ? "var(--lamp-on)" : ring === "alert" ? "var(--lamp-alert)" : "#b5b7ba"
  const coffeeTop = 184 - 46 * cups
  return (
    <svg width={w} height={h} viewBox="0 0 120 200" style={{ display: "block", flex: "none", overflow: "visible" }} aria-hidden>
      <defs>
        <linearGradient id={`al${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#c4c5c8" />
          <stop offset=".18" stopColor="#e6e7e9" />
          <stop offset=".55" stopColor="#dedfe1" />
          <stop offset="1" stopColor="#babbbe" />
        </linearGradient>
        <linearGradient id={`sm${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#1f2023" stopOpacity=".9" />
          <stop offset=".2" stopColor="#55575c" stopOpacity=".7" />
          <stop offset=".45" stopColor="#3a3c40" stopOpacity=".75" />
          <stop offset="1" stopColor="#1c1d20" stopOpacity=".92" />
        </linearGradient>
        <linearGradient id={`gl${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".16" stopColor="#fff" stopOpacity=".6" />
          <stop offset=".26" stopColor="#fff" stopOpacity=".08" />
          <stop offset=".85" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#fff" stopOpacity=".35" />
        </linearGradient>
        <linearGradient id={`bay${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#a9abaf" />
          <stop offset=".25" stopColor="#c3c5c8" />
          <stop offset="1" stopColor="#cfd0d3" />
        </linearGradient>
      </defs>
      {/* contact shadow on the counter */}
      <ellipse cx="60" cy="196" rx="50" ry="2.2" fill="#000" opacity=".22" />
      {/* the clear tank, behind: its glass edges and the water in it */}
      <rect x="22" y="26" width="76" height="96" rx="6" fill="#f3f6f8" opacity=".5" stroke="#8f9399" strokeOpacity=".45" strokeWidth=".75" />
      <rect x="23" y="52" width="74" height="69" rx="5" fill="#bfd0d9" opacity=".55" />
      {/* hopper: an aluminium lid over smoked glass, beans inside */}
      <path d="M33 12 H87 L84 44 H36 Z" fill={`url(#sm${id})`} />
      <path d="M34.6 30 H85.4 L84 44 H36 Z" fill="#141516" opacity=".55" />
      <path d="M38 14 L40.5 41" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="31" y="6" width="58" height="7" rx="2.5" fill={`url(#al${id})`} />
      <rect x="31" y="12.2" width="58" height=".8" fill="#000" opacity=".18" />
      {/* column */}
      <rect x="26" y="42" width="68" height="146" rx="7" fill={`url(#al${id})`} />
      <rect x="26" y="42" width="68" height="146" rx="7" fill="none" stroke="#000" strokeOpacity=".1" strokeWidth=".75" />
      <rect x="27" y="42.6" width="66" height=".8" rx=".4" fill="#fff" opacity=".8" />
      {/* the round control and its state ring */}
      <circle cx="60" cy="80" r="13" fill="none" stroke={ringColour} strokeWidth="1.6" opacity={ringOpacity} />
      <circle cx="60" cy="80" r="10.5" fill="#1a1b1d" />
      <circle cx="60" cy="80" r="9" fill="#2a2b2e" />
      <path d="M53.5 76 a8 8 0 0 1 13 0" stroke="#fff" strokeOpacity=".12" strokeWidth="1" fill="none" />
      {/* carafe bay */}
      <rect x="32" y="106" width="56" height="82" rx="4" fill={`url(#bay${id})`} />
      <rect x="47" y="106" width="26" height="4" rx="2" fill="#2a2b2e" />
      {/* carafe: glass, coffee in it, lid and handle */}
      <path d={`M39 ${coffeeTop} H81 V178 Q81 186 73 186 H47 Q39 186 39 178 Z`} fill="#1b1918" opacity=".92" />
      <rect x="39" y="124" width="42" height="62" rx="7" fill={`url(#gl${id})`} stroke="#fff" strokeOpacity=".75" strokeWidth=".8" />
      <rect x="37.5" y="120" width="45" height="5" rx="2" fill="#2a2b2e" />
      <path d="M81 134 h4 q3 0 3 3 v24 q0 3 -3 3 h-4" fill="none" stroke="#2a2b2e" strokeWidth="2.2" />
      {/* base */}
      <rect x="22" y="187" width="76" height="8" rx="2.5" fill={`url(#al${id})`} />
      <rect x="22" y="187" width="76" height=".9" fill="#000" opacity=".18" />
    </svg>
  )
}

/** The slide switch: two printed positions either side of a milled track */
export function SlideSwitch({ on, onChange, left, right, still }: { on: boolean; onChange?: (on: boolean) => void; left: string; right: string; still?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <span className={s.switch}>
      <span className={cx(s.label, s.switchWord)} data-on={!on} onClick={() => onChange?.(false)}>
        {left}
      </span>
      <button type="button" className={s.switchTrack} role="switch" aria-checked={on} aria-label={`${left} or ${right}`} onClick={() => onChange?.(!on)}>
        <motion.span className={s.switchThumb} initial={false} animate={{ x: on ? 24 : 0 }} transition={still || reduce ? { duration: 0 } : KEY_LATCH} />
      </button>
      <span className={cx(s.label, s.switchWord)} data-on={on} onClick={() => onChange?.(true)}>
        {right}
      </span>
    </span>
  )
}

export const shortName = (bag: Bag) => {
  const w = bag.name.split(" ")
  return w.length > 2 ? w.slice(0, 2).join(" ") : w[0]
}

/** After a cup: how was it? Three latching keys; the answer moves the next cup along the taste arc */
export function TasteCheck({ bag, answer, onAnswer }: { bag: Bag; answer: number | null; onAnswer?: (a: number) => void }) {
  const opts = ["too bright", "just right", "too rich"]
  const next = answer === null ? null : answer === 0 ? "next cup: a touch richer" : answer === 2 ? "next cup: a touch brighter" : "next cup: the same"
  return (
    <div className={s.check}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span className={s.label}>How was the {shortName(bag)}?</span>
        <span className={cx(s.print, s.dim3)}>{next ?? "optional"}</span>
      </div>
      <div className={s.checkKeys}>
        {opts.map((o, i) => (
          <SoftKey key={o} pressed={answer === i} onPress={() => onAnswer?.(i)}>
            <span className={s.label} style={{ fontSize: 15, color: answer === i ? "var(--ink-1)" : "var(--ink-2)" }}>{o}</span>
          </SoftKey>
        ))}
      </div>
    </div>
  )
}
