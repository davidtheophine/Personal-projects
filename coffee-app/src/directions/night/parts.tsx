import { useId, useRef, type ReactNode, type PointerEvent as RPointerEvent } from "react"
import { motion, useReducedMotion } from "motion/react"
import type { Level } from "../../brew/types"
import s from "./night.module.css"

/** Night console's parts: the plan view, the cups ring, the taste ruler, the buttons and the edges */

export const T = {
  press: { type: "spring" as const, stiffness: 700, damping: 40 },
  segment: { type: "spring" as const, stiffness: 520, damping: 38 },
  sheet: { type: "spring" as const, stiffness: 380, damping: 38 },
  level: { type: "spring" as const, stiffness: 110, damping: 22, mass: 1.4 },
  fade: { duration: 0.16, ease: [0.2, 0, 0, 1] as [number, number, number, number] },
}

export const INK = { i1: "#F2F2F2", i2: "#A3A3A3", i3: "#6B6B6B", i4: "#3F3F3F", s1: "#0B0B0B", s2: "#121212", s3: "#1A1A1A", s4: "#242424", l1: "#1F1F1F", l2: "#333333", wl: "#4C9BFF", wb: "#0D2240", fault: "#F0524A" }

const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "")
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/** 0° at 12 o'clock, clockwise */
function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const
}
function wedge(cx: number, cy: number, a0: number, a1: number, ro: number, ri: number) {
  const [x0, y0] = polar(cx, cy, ro, a0)
  const [x1, y1] = polar(cx, cy, ro, a1)
  const [x2, y2] = polar(cx, cy, ri, a1)
  const [x3, y3] = polar(cx, cy, ri, a0)
  const large = a1 - a0 > 180 ? 1 : 0
  return `M${x0} ${y0}A${ro} ${ro} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 ${large} 0 ${x3} ${y3}Z`
}
function arc(cx: number, cy: number, r: number, a0: number, a1: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = polar(cx, cy, r, a0)
  const [x1, y1] = polar(cx, cy, r, a1)
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  return `M${x0} ${y0}A${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`
}

/* ------------------------------------------------------------------ status bar */

export function StatusBar({ time = "9:41" }: { time?: string }) {
  return (
    <div className={s.status} aria-hidden>
      <span className={s.statusTime}>{time}</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill="currentColor">
        <rect x="0" y="8" width="3.2" height="4.5" rx="1" />
        <rect x="5" y="5.5" width="3.2" height="7" rx="1" />
        <rect x="10" y="3" width="3.2" height="9.5" rx="1" />
        <rect x="15" y="0.5" width="3.2" height="12" rx="1" />
        <path d="M31.5 3.2a9.4 9.4 0 0 1 12.9 0l1.1-1.1A11 11 0 0 0 30.4 2.1zM33.7 5.4a6.3 6.3 0 0 1 8.5 0l1.1-1.1a7.9 7.9 0 0 0-10.7 0zM36 7.7a3.1 3.1 0 0 1 4 0L38 9.8z" transform="translate(0 1.6)" />
        <rect x="52" y="0.8" width="22" height="11.4" rx="3.4" fill="none" stroke="currentColor" strokeOpacity=".45" />
        <rect x="54" y="2.8" width="16" height="7.4" rx="1.8" />
        <path d="M75.6 4.6v3.8a2 2 0 0 0 0-3.8z" fillOpacity=".45" />
      </svg>
    </div>
  )
}

export function HomeIndicator() {
  return <div className={s.homeBar} aria-hidden />
}

/* ------------------------------------------------------------------ buttons */

/** The one primary: a pale pill (never pure white), black words. Disabled: dark, with its reason said elsewhere */
export function Pill({ children, onClick, disabled, pressed, wide }: { children: ReactNode; onClick?: () => void; disabled?: boolean; pressed?: boolean; wide?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={s.pill}
      data-disabled={disabled || undefined}
      data-pressed={pressed || undefined}
      data-wide={wide || undefined}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      whileTap={disabled || reduce ? undefined : { scale: 0.97 }}
      transition={T.press}
      style={pressed ? { scale: 0.97 } : undefined}
    >
      {children}
    </motion.button>
  )
}

/** A dark round button: a lip of light on its top edge, pressed in when touched; never a glow */
export function Round({ children, label, onClick, size = 56, active, pressed }: { children: ReactNode; label: string; onClick?: () => void; size?: number; active?: boolean; pressed?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      aria-label={label}
      className={s.round}
      data-active={active || undefined}
      data-pressed={pressed || undefined}
      style={{ width: size, height: size, ...(pressed ? { scale: 0.94 } : {}) }}
      onClick={onClick}
      whileTap={reduce ? undefined : { scale: 0.94 }}
      transition={T.press}
    >
      {children}
      {active && <span className={s.roundDot} />}
    </motion.button>
  )
}

/** A dark pill (secondary): Stop, the taste-check answers */
export function DarkPill({ children, onClick, pressed, picked }: { children: ReactNode; onClick?: () => void; pressed?: boolean; picked?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={s.darkPill}
      data-pressed={pressed || undefined}
      data-picked={picked || undefined}
      onClick={onClick}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={T.press}
    >
      {children}
    </motion.button>
  )
}

/** Two choices on a track: the picked one a step lighter, its words white */
export function Segmented({ options, value, onChange, still }: { options: string[]; value: number; onChange?: (i: number) => void; still?: boolean }) {
  const id = useId()
  const reduce = useReducedMotion()
  return (
    <div className={s.seg} role="tablist">
      {options.map((o, i) => (
        <button key={o} type="button" role="tab" aria-selected={i === value} className={s.segOpt} data-on={i === value || undefined} onClick={() => onChange?.(i)}>
          {i === value && <motion.span layoutId={`seg${id}`} className={s.segThumb} transition={still || reduce ? { duration: 0 } : T.press} />}
          <span className={s.segLabel}>{o}</span>
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ edges: progressive blur */

/** Progressive background blur: five layers, each blurrier and masked further toward the edge, plus a tint to black */
export function Edge({ side, height }: { side: "top" | "bottom"; height: number }) {
  const blurs = [0.5, 1.5, 3, 6, 12]
  const dir = side === "top" ? "to top" : "to bottom"
  return (
    <div className={s.edge} data-side={side} style={{ height }} aria-hidden>
      {blurs.map((b, i) => {
        const a = (i / blurs.length) * 100
        const m = ((i + 1) / blurs.length) * 100
        const mask = `linear-gradient(${dir}, transparent ${a}%, #000 ${m}%)`
        return <div key={b} className={s.edgeLayer} style={{ backdropFilter: `blur(${b}px)`, WebkitBackdropFilter: `blur(${b}px)`, maskImage: mask, WebkitMaskImage: mask }} />
      })}
      <div className={s.edgeTint} style={{ background: side === "top" ? `linear-gradient(${dir}, rgba(0,0,0,0) 0%, rgba(0,0,0,.72) 100%)` : `linear-gradient(${dir}, rgba(0,0,0,0) 0%, rgba(0,0,0,.8) 50%, rgba(0,0,0,.94) 100%)` }} />
    </div>
  )
}

/* ------------------------------------------------------------------ the plan view */

export type Zone = "tank" | "hopper" | "carafe"
const fmtL = (l: number) => l.toFixed(1)

/**
 * The machine from above: the tank at the back, the hopper on the column, the round front control, the carafe on its
 * base. Each zone holds its level; tap one to act on it. `crop` draws one zone alone (the Levels frame)
 */
export function PlanView({
  water,
  beans,
  carafe = 0,
  carafeCups = 0,
  target = 0,
  ring = 0,
  carafeWord,
  picked,
  onZone,
  crop,
  outline,
  still,
  width = 320,
}: {
  water: Level
  beans: Level
  /** carafe fill 0–1 of its 8 cups */
  carafe?: number
  carafeCups?: number
  /** where the brew will stop, 0–1 of the carafe */
  target?: number
  /** the front control's ring, 0–1 (lit only for state) */
  ring?: number
  carafeWord?: string
  picked?: Zone | null
  onZone?: (z: Zone) => void
  crop?: Zone
  /** pairing: the machine not yet known, drawn in dashed outline */
  outline?: boolean
  still?: boolean
  width?: number
}) {
  const uid = safeId(useId())
  const reduce = useReducedMotion()
  const tr = still || reduce ? { duration: 0 } : T.level
  const view = crop === "tank" ? [44, 14, 232, 108] : crop === "hopper" ? [84, 124, 152, 152] : crop === "carafe" ? [36, 270, 248, 144] : [0, 0, 320, 420]
  const height = (width / view[2]) * view[3]

  // tank: back of the machine, filled from its front edge
  const tk = { x: 48, y: 18, w: 224, h: 100, r: 26 }
  const wf = clamp(water.now / water.capacity)
  const wy = tk.y + tk.h - wf * tk.h
  // hopper on the column
  const hp = { cx: 160, cy: 200, r: 70 }
  const bf = clamp(beans.now / beans.capacity)
  const by = hp.cy + hp.r - bf * 2 * hp.r
  // the words stay clear of the beans' surface: above it, or down in the beans when it's high
  const bty = by > hp.cy + 6 ? Math.min(hp.cy, by - 28) : Math.max(by + 40, hp.cy + 20)
  const bHalf = Math.sqrt(Math.max(0, hp.r * hp.r - (by - hp.cy) ** 2))
  // front control and carafe
  const ct = { cx: 160, cy: 292 }
  const cf = { cx: 160, cy: 358, r: 42 }
  const cfy = cf.cy + cf.r - clamp(carafe) * 2 * cf.r
  const cHalf = Math.sqrt(Math.max(0, cf.r * cf.r - (cfy - cf.cy) ** 2))
  // where this brew will stop, dashed, while the carafe fills toward it
  const ty = cf.cy + cf.r - clamp(target) * 2 * cf.r
  const tHalf = Math.sqrt(Math.max(0, cf.r * cf.r - (ty - cf.cy) ** 2))
  const stroke = (z: Zone) => (picked === z ? INK.i3 : INK.l2)
  const dash = outline ? "3 4" : undefined
  const zoneProps = (z: Zone, label: string) =>
    onZone ? { role: "button", tabIndex: 0, "aria-label": label, className: s.zone, onClick: () => onZone(z), onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && onZone(z) } : {}

  return (
    <svg className={s.plan} style={crop ? { overflow: "hidden" } : undefined} width={width} height={height} viewBox={view.join(" ")} role="img" aria-label="Ondo from above">
      <defs>
        <clipPath id={`tk${uid}`}>
          <rect x={tk.x} y={tk.y} width={tk.w} height={tk.h} rx={tk.r} />
        </clipPath>
        <clipPath id={`hp${uid}`}>
          <circle cx={hp.cx} cy={hp.cy} r={hp.r} />
        </clipPath>
        <clipPath id={`cf${uid}`}>
          <circle cx={cf.cx} cy={cf.cy} r={cf.r} />
        </clipPath>
        <pattern id={`bn${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
          <ellipse cx="1.6" cy="1.8" rx="1.25" ry="0.95" fill="#555" />
          <ellipse cx="4.6" cy="4.8" rx="1.25" ry="0.95" fill="#4A4A4A" />
        </pattern>
        <pattern id={`ht${uid}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={INK.i4} strokeWidth="1" />
        </pattern>
        <filter id={`gl${uid}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .05 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      {/* base plate */}
      {!crop && <rect x="36" y="6" width="248" height="408" rx="48" fill={outline ? "none" : INK.s1} stroke={INK.l2} strokeDasharray={dash} />}

      {/* tank */}
      <g {...zoneProps("tank", water.low ? "Water low: fill the tank" : "Water")}>
        <rect x={tk.x} y={tk.y} width={tk.w} height={tk.h} rx={tk.r} fill={picked === "tank" ? INK.s4 : INK.s2} className={s.zoneFill} />
        {!outline && (
          <g clipPath={`url(#tk${uid})`}>
            {water.low && <rect x={tk.x} y={tk.y} width={tk.w} height={wy - tk.y} fill={`url(#ht${uid})`} />}
            <motion.rect x={tk.x} width={tk.w} fill={INK.wb} initial={false} animate={{ y: wy, height: tk.y + tk.h - wy }} transition={tr} />
            <motion.line x1={tk.x} x2={tk.x + tk.w} stroke={INK.wl} strokeWidth="1.5" initial={false} animate={{ y1: wy, y2: wy }} transition={tr} />
          </g>
        )}
        <rect x={tk.x + 0.5} y={tk.y + 0.5} width={tk.w - 1} height={tk.h - 1} rx={tk.r} fill="none" stroke={stroke("tank")} strokeDasharray={dash} />
        {!outline && (
          <>
            <text x={tk.x + 22} y={wf >= 0.42 ? tk.y + tk.h - 24 : tk.y + 40} className={s.svValue}>
              {water.low ? "Low" : `${water.cups} cups`}
              <tspan className={s.svAside} dx="8">{water.low ? (water.cups === 0 ? "fill to brew" : `${water.cups} ${water.cups === 1 ? "cup" : "cups"} left`) : "of water"}</tspan>
            </text>
            <text x={tk.x + tk.w - 22} y={wf >= 0.42 ? tk.y + tk.h - 25 : tk.y + 39} className={s.svReading} textAnchor="end">{fmtL(water.now)} L</text>
          </>
        )}
      </g>

      {/* hopper (smoked glass) */}
      <g {...zoneProps("hopper", "Beans")}>
        <circle cx={hp.cx} cy={hp.cy} r={hp.r} fill={picked === "hopper" ? INK.s4 : INK.s2} className={s.zoneFill} />
        {!outline && (
          <g clipPath={`url(#hp${uid})`}>
            {beans.low && <rect x={hp.cx - hp.r} y={hp.cy - hp.r} width={hp.r * 2} height={by - (hp.cy - hp.r)} fill={`url(#ht${uid})`} />}
            <motion.rect x={hp.cx - hp.r} width={hp.r * 2} fill={`url(#bn${uid})`} initial={false} animate={{ y: by, height: hp.cy + hp.r - by }} transition={tr} />
            <motion.line stroke={INK.i3} strokeWidth="1.5" initial={false} animate={{ x1: hp.cx - bHalf, x2: hp.cx + bHalf, y1: by, y2: by }} transition={tr} />
            <rect x={hp.cx - hp.r} y={hp.cy - hp.r} width={hp.r * 2} height={hp.r * 2} filter={`url(#gl${uid})`} />
          </g>
        )}
        <circle cx={hp.cx} cy={hp.cy} r={hp.r - 0.5} fill="none" stroke={stroke("hopper")} strokeDasharray={dash} />
        {!outline && (
          <>
            <text x={hp.cx} y={bty - 14} className={s.svLabel} textAnchor="middle">Beans</text>
            <text x={hp.cx} y={bty + 12} className={s.svValue} textAnchor="middle">{beans.low ? "Low" : `${beans.cups} cups`}</text>
          </>
        )}
      </g>

      {/* the front control: press to brew, turn to adjust; its ring lit only for state */}
      <circle cx={ct.cx} cy={ct.cy} r="15" fill="none" stroke={INK.l2} strokeWidth="1.5" strokeDasharray={dash} />
      {ring > 0 && (ring >= 1 ? <circle cx={ct.cx} cy={ct.cy} r="15" fill="none" stroke={INK.i1} strokeWidth="1.5" /> : <path d={arc(ct.cx, ct.cy, 15, 0, ring * 360)} fill="none" stroke={INK.i1} strokeWidth="1.5" strokeLinecap="round" />)}
      <circle cx={ct.cx} cy={ct.cy} r="10" fill={outline ? "none" : INK.s3} stroke={outline ? INK.l2 : "none"} strokeDasharray={dash} />

      {/* carafe */}
      <g {...zoneProps("carafe", "Carafe: brew")}>
        <path d={`M${cf.cx + cf.r - 2} ${cf.cy - 12}h12a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-12`} fill="none" stroke={stroke("carafe")} strokeWidth="1.5" strokeDasharray={dash} />
        <circle cx={cf.cx} cy={cf.cy} r={cf.r} fill={picked === "carafe" ? INK.s4 : INK.s2} className={s.zoneFill} />
        {!outline && carafe > 0 && (
          <g clipPath={`url(#cf${uid})`}>
            <motion.rect x={cf.cx - cf.r} width={cf.r * 2} fill={INK.s4} initial={false} animate={{ y: cfy, height: cf.cy + cf.r - cfy }} transition={tr} />
            <motion.line stroke={INK.i1} strokeWidth="1.5" initial={false} animate={{ x1: cf.cx - cHalf, x2: cf.cx + cHalf, y1: cfy, y2: cfy }} transition={tr} />
          </g>
        )}
        {!outline && target > 0 && carafe < target && (
          <line x1={cf.cx - tHalf} x2={cf.cx + tHalf} y1={ty} y2={ty} stroke={INK.i3} strokeWidth="1" strokeDasharray="2 3" />
        )}
        <circle cx={cf.cx} cy={cf.cy} r={cf.r - 0.5} fill="none" stroke={stroke("carafe")} strokeDasharray={dash} />
        {!outline && (
          <>
            <text x={58} y={cf.cy - 4} className={s.svLabel}>Carafe</text>
            <text x={58} y={cf.cy + 15} className={s.svAsideStrong}>{carafeWord ?? (carafeCups ? `${carafeCups} cups` : "Empty")}</text>
          </>
        )}
      </g>
    </svg>
  )
}

/* ------------------------------------------------------------------ the cups ring */

/**
 * Cups, 1–8: a ring of eight segments, the chosen count lit. Segments past the water in the tank are drawn in outline
 * (you can pick them; Start then says why it can't). Numerals sit on the arc, upright all the way round
 */
export function CupsRing({ cups, onCups, waterCups = 8, still, size = 268 }: { cups: number; onCups?: (n: number) => void; waterCups?: number; still?: boolean; size?: number }) {
  const uid = safeId(useId())
  const reduce = useReducedMotion()
  const c = 134
  const ro = 112
  const ri = 84
  const gap = 2.5
  const prev = useRef(cups)
  const from = prev.current
  prev.current = cups
  const dragging = useRef(false)

  const pick = (e: RPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 268 - c
    const y = ((e.clientY - r.top) / r.height) * 268 - c
    if (Math.hypot(x, y) < 50) return
    let deg = (Math.atan2(x, -y) * 180) / Math.PI
    if (deg < 0) deg += 360
    onCups?.(Math.min(8, Math.floor(deg / 45) + 1))
  }

  return (
    <svg
      className={s.ring}
      width={size}
      height={size}
      viewBox="0 0 268 268"
      role="slider"
      aria-label="Cups"
      aria-valuemin={1}
      aria-valuemax={8}
      aria-valuenow={cups}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") onCups?.(Math.min(8, cups + 1))
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") onCups?.(Math.max(1, cups - 1))
      }}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        pick(e)
      }}
      onPointerMove={(e) => dragging.current && pick(e)}
      onPointerUp={() => (dragging.current = false)}
    >
      <defs>
        {Array.from({ length: 8 }, (_, i) => {
          const mid = i * 45 + 22.5
          const bottom = mid > 90 && mid < 270
          // upright numerals: the bottom half runs counter-clockwise on a slightly larger circle
          const d = bottom ? arc(c, c, 129, mid + 20, mid - 20, 0) : arc(c, c, 122, mid - 20, mid + 20, 1)
          return <path key={i} id={`n${uid}${i}`} d={d} />
        })}
      </defs>
      {Array.from({ length: 8 }, (_, i) => {
        const n = i + 1
        const lit = n <= cups
        const dry = n > waterCups
        const delay = still || reduce ? 0 : (lit ? Math.max(0, n - from - 1) : Math.max(0, from - n)) * 0.022
        const d = wedge(c, c, i * 45 + gap / 2, (i + 1) * 45 - gap / 2, ro, ri)
        return dry && !lit ? (
          <path key={i} d={d} fill="none" stroke={INK.l2} strokeDasharray="2 3" />
        ) : (
          <motion.path
            key={i}
            d={d}
            initial={false}
            animate={{ fill: lit ? INK.i1 : INK.s3 }}
            transition={still || reduce ? { duration: 0 } : { duration: 0.18, ease: [0.2, 0, 0, 1], delay }}
          />
        )
      })}
      {Array.from({ length: 8 }, (_, i) => {
        const n = i + 1
        const fill = n === cups ? INK.i1 : n > waterCups ? INK.i4 : INK.i3
        return (
          <text key={i} className={s.ringNum} fill={fill}>
            <textPath href={`#n${uid}${i}`} startOffset="50%" textAnchor="middle">
              {n}
            </textPath>
          </text>
        )
      })}
      <text x={c} y={c + 14} textAnchor="middle" className={s.ringFigure}>{cups}</text>
      <text x={c} y={c + 38} textAnchor="middle" className={s.ringUnit}>{cups === 1 ? "cup" : "cups"} · {cups * 250} ml</text>
    </svg>
  )
}

/* ------------------------------------------------------------------ the taste ruler */

/** Brighter ↔ Richer: a ruler whose ticks grow and brighten toward a white pin; a notch marks the bag's balance */
export function TasteRuler({ value, onValue, width = 338 }: { value: number; onValue?: (v: number) => void; width?: number }) {
  const pad = 12
  const span = width - pad * 2
  const n = 41
  const step = span / (n - 1)
  const px = pad + value * span
  const dragging = useRef(false)
  const set = (e: RPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const v = clamp(((e.clientX - r.left) * (width / r.width) - pad) / span)
    onValue?.(Math.round(v * 40) / 40)
  }
  const mix = (t: number) => {
    const a = 0x3f
    const b = 0xa3
    const v = Math.round(a + (b - a) * t).toString(16).padStart(2, "0")
    return `#${v}${v}${v}`
  }
  return (
    <svg
      className={s.ruler}
      width={width}
      height="76"
      viewBox={`0 0 ${width} 76`}
      role="slider"
      aria-label="Taste, brighter to richer"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={value}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onValue?.(clamp(value + 0.05))
        if (e.key === "ArrowLeft") onValue?.(clamp(value - 0.05))
      }}
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        set(e)
      }}
      onPointerMove={(e) => dragging.current && set(e)}
      onPointerUp={() => (dragging.current = false)}
    >
      {Array.from({ length: n }, (_, i) => {
        const x = pad + i * step
        const t = Math.max(0, 1 - Math.abs(x - px) / (step * 7)) ** 1.4
        const len = 8 + 20 * t
        return <rect key={i} x={x - 0.75} y={36 - len / 2} width="1.5" height={len} rx="0.75" fill={mix(t)} />
      })}
      <rect x={px - 1} y="14" width="2" height="44" rx="1" fill={INK.i1} />
      {/* the bag's dialled-in balance */}
      <path d={`M${pad + span / 2 - 3.5} 70h7l-3.5-5z`} fill={INK.i3} />
    </svg>
  )
}

export function TasteEnds() {
  return (
    <div className={s.rulerEnds}>
      <span>Brighter</span>
      <span>Richer</span>
    </div>
  )
}

/* ------------------------------------------------------------------ stage bar (Live Activity) */

export function StageBar({ progress }: { progress: number }) {
  // the four stages by length: heat 25, bloom 45, pour 180, drawdown 40 (of 290 s)
  const lens = [25, 45, 180, 40]
  const total = 290
  let acc = 0
  return (
    <div className={s.stages}>
      {lens.map((l, i) => {
        const start = acc / total
        acc += l
        const end = acc / total
        const f = clamp((progress - start) / (end - start))
        return (
          <span key={i} className={s.stage} style={{ flex: l }}>
            <span className={s.stageFill} style={{ width: `${f * 100}%`, background: f >= 1 ? INK.i2 : INK.i1 }} />
          </span>
        )
      })}
    </div>
  )
}

/** The machine's front control, small: a dark disc in its ring, the ring lit with the brew's progress */
export function ControlMark({ progress, size = 48 }: { progress: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="24" r="21" fill="none" stroke={INK.l2} strokeWidth="2.5" />
      {progress > 0 && <path d={arc(24, 24, 21, 0, Math.min(359.9, progress * 360))} fill="none" stroke={INK.i1} strokeWidth="2.5" strokeLinecap="round" />}
      <circle cx="24" cy="24" r="13" fill={INK.s3} />
      <circle cx="24" cy="24" r="12.5" fill="none" stroke="rgba(255,255,255,.08)" />
    </svg>
  )
}
