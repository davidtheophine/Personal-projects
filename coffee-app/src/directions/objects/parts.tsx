import { useRef, useState, type ReactNode } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Minus, Plus, SlidersHorizontal, X } from "lucide-react"
import type { Bag, Brew } from "../../brew/types"
import { RIG } from "./assets/rig"
import s from "./objects.module.css"

/** Studio objects: the parts both the phone and the board draw from */

const PNG = import.meta.glob("./assets/*.png", { eager: true, import: "default" }) as Record<string, string>
export const img = (name: string) => PNG[`./assets/${name}.png`]

/** springs (Figma Motion: spring stiffness / damping) */
export const SPRING = {
  press: { type: "spring", stiffness: 700, damping: 34 },
  release: { type: "spring", stiffness: 520, damping: 26 },
  sheet: { type: "spring", stiffness: 380, damping: 38 },
  arrive: { type: "spring", stiffness: 260, damping: 18 },
  tilt: { type: "spring", stiffness: 200, damping: 30 },
} as const

/* ---------- status bar, in ink ---------- */
export function StatusBar({ dark }: { dark?: boolean }) {
  const c = dark ? "#fff" : "var(--ink)"
  return (
    <div className={s.status} style={{ color: c }} aria-hidden>
      <span className={s.statusTime}>9:41</span>
      <svg width="78" height="13" viewBox="0 0 78 13" fill={c}>
        <rect x="0" y="8" width="3.2" height="4.5" rx="1" />
        <rect x="5" y="5.5" width="3.2" height="7" rx="1" />
        <rect x="10" y="3" width="3.2" height="9.5" rx="1" />
        <rect x="15" y="0.5" width="3.2" height="12" rx="1" />
        <path d="M30.5 3.3a10 10 0 0 1 14 0l-1.4 1.5a8 8 0 0 0-11.2 0zM33.3 6.2a6 6 0 0 1 8.4 0l-1.4 1.5a4 4 0 0 0-5.6 0zM36.1 9.1a2 2 0 0 1 2.8 0L37.5 10.6z" />
        <rect x="51.5" y="0.8" width="23" height="11.4" rx="3.6" fill="none" stroke={c} strokeOpacity="0.4" />
        <rect x="53.5" y="2.8" width="19" height="7.4" rx="2" />
        <path d="M76 4.6v3.8c.8-.3 1.3-1.1 1.3-1.9s-.5-1.6-1.3-1.9z" fillOpacity="0.45" />
      </svg>
    </div>
  )
}

/* ---------- pills and round buttons ---------- */
type PillProps = {
  kind?: "ink" | "white"
  disabled?: boolean
  /** a still of the pressed state, for the board */
  pressed?: boolean
  wide?: boolean
  onClick?: () => void
  children: ReactNode
}
export function Pill({ kind = "ink", disabled, pressed, wide, onClick, children }: PillProps) {
  const reduce = useReducedMotion()
  const cls = [s.pill, kind === "ink" ? s.pillInk : s.pillWhite, disabled && s.pillOff, pressed && s.isPressed, wide && s.pillWide].filter(Boolean).join(" ")
  return (
    <motion.button
      type="button"
      className={cls}
      disabled={disabled}
      aria-disabled={disabled}
      onClick={onClick}
      style={pressed ? { scale: 0.965, y: 1 } : undefined}
      whileTap={disabled || reduce ? undefined : { scale: 0.965, y: 1, transition: SPRING.press }}
      transition={SPRING.release}
    >
      {children}
    </motion.button>
  )
}

const ICONS = { minus: Minus, plus: Plus, close: X, tune: SlidersHorizontal }
export function Round({ icon, size = 44, label, disabled, pressed, onClick }: { icon: keyof typeof ICONS; size?: number; label: string; disabled?: boolean; pressed?: boolean; onClick?: () => void }) {
  const reduce = useReducedMotion()
  const I = ICONS[icon]
  return (
    <motion.button
      type="button"
      aria-label={label}
      className={[s.round, disabled && s.roundOff, pressed && s.isPressed].filter(Boolean).join(" ")}
      style={{ width: size, height: size, ...(pressed ? { scale: 0.94 } : {}) }}
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled || reduce ? undefined : { scale: 0.94, transition: SPRING.press }}
      transition={SPRING.release}
    >
      <I size={size > 50 ? 22 : 20} strokeWidth={1.9} />
    </motion.button>
  )
}

/* ---------- the machine, the hero ---------- */
type P = [number, number]
const ringPath = (pts: P[], w: number, h: number) => pts.map(([x, y], i) => `${i ? "L" : "M"}${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join(" ")

/** which render shows the machine now, and how lit its ring is */
export function machineLook(brew: Pick<Brew, "phase" | "progress" | "blocked">, still?: boolean) {
  if (brew.phase === "done") return { frames: [{ name: "machine-done", o: 1 }], ring: 1 }
  if (brew.phase === "brewing") {
    if (still) return { frames: [{ name: "machine-brewing", o: 1 }], ring: brew.progress }
    const seq = ["machine-ready", "machine-p25", "machine-p50", "machine-p75", "machine-done"]
    const f = Math.min(3.999, brew.progress * 4)
    const i = Math.floor(f)
    return { frames: [{ name: seq[i], o: 1 }, { name: seq[i + 1], o: f - i }], ring: brew.progress }
  }
  if (brew.blocked) return { frames: [{ name: "machine-water", o: 1 }], ring: 0 }
  return { frames: [{ name: "machine-ready", o: 1 }], ring: 0 }
}

export function Machine({ brew, still, width = 352, words, children }: { brew: Pick<Brew, "phase" | "progress" | "blocked">; still?: boolean; width?: number; words?: ReactNode; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const h = (width * 900) / 720
  const look = machineLook(brew, still)
  const rig = RIG["machine-ready"]
  const [tilt, setTilt] = useState(0)
  const live = !still && !reduce
  // every frame stays mounted, so the crossfade never waits on a decode
  const all = ["machine-ready", "machine-water", "machine-p25", "machine-p50", "machine-p75", "machine-done", "machine-brewing"]
  return (
    <div
      className={s.heroStage}
      style={{ width, height: h }}
      onPointerMove={live ? (e) => { const r = e.currentTarget.getBoundingClientRect(); setTilt(((e.clientX - r.left) / r.width - 0.5) * 8) } : undefined}
      onPointerLeave={live ? () => setTilt(0) : undefined}
    >
      <motion.div className={s.hero} animate={{ rotateY: tilt }} transition={SPRING.tilt}>
        {all.map((n) => {
          const f = look.frames.find((x) => x.name === n)
          const below = look.frames.indexOf(f!) === 0
          return (
            <img
              key={n}
              src={img(n)}
              alt=""
              className={s.heroImg}
              style={{ opacity: f ? f.o : 0, zIndex: f ? (below ? 1 : 2) : 0, transition: still ? undefined : "opacity 260ms linear" }}
              draggable={false}
            />
          )
        })}
        {rig?.ring && look.ring > 0 && (
          <svg className={s.heroRing} viewBox={`0 0 720 900`} aria-hidden>
            <path d={ringPath(rig.ring, 720, 900)} pathLength={1} fill="none" stroke="var(--lit)" strokeWidth={4.6} strokeLinecap="round" strokeDasharray={`${Math.max(0.004, look.ring)} 1`} />
          </svg>
        )}
        {words}
        {children}
      </motion.div>
    </div>
  )
}

/** a word on the picture, at a part of the machine (fractions of the render) */
export function OnPicture({ at, width, dx = 10, children }: { at: P; width: number; dx?: number; children: ReactNode }) {
  const h = (width * 900) / 720
  return (
    <div className={s.onPic} style={{ left: at[0] * width + dx, top: at[1] * h }}>
      {children}
    </div>
  )
}

export const cupsWord = (n: number) => (n === 0 ? "Under a cup" : n === 1 ? "1 cup" : `${n} cups`)

/** the levels, read as words beside the hopper and the tank */
export function LevelWords({ water, beans, width, onFilled }: { water: { cups: number; low: boolean }; beans: { cups: number; low: boolean }; width: number; onFilled?: () => void }) {
  const r = RIG["machine-ready"]
  const rw = RIG[water.low ? "machine-water" : "machine-ready"]
  return (
    <>
      <OnPicture at={r.hopper!} width={width}>
        <span className={s.levelFig}>{cupsWord(beans.cups)}</span>
        <span className={s.levelWord}>{beans.low ? "Beans low" : "of beans"}</span>
      </OnPicture>
      <OnPicture at={[rw.tank![0], rw.tank![1] - (water.low ? 0.03 : 0)]} width={width}>
        {water.low ? (
          <>
            <span className={s.levelFig}>Low</span>
            <span className={s.levelWord}>{cupsWord(water.cups).toLowerCase()}</span>
            {onFilled && (
              <span className={s.levelAct}>
                <Pill kind="white" onClick={onFilled}>Filled it</Pill>
              </span>
            )}
          </>
        ) : (
          <>
            <span className={s.levelFig}>{cupsWord(water.cups)}</span>
            <span className={s.levelWord}>of water</span>
          </>
        )}
      </OnPicture>
    </>
  )
}

/* ---------- the bag ---------- */
export function Dots({ n }: { n: number }) {
  return (
    <span className={s.dots} aria-hidden>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < n ? s.dotOn : undefined} />
      ))}
    </span>
  )
}
export function BagRow({ bag }: { bag: Bag }) {
  return (
    <div className={s.bagRow}>
      <img src={img(`bag-${bag.id}`)} alt="" className={s.bagThumb} draggable={false} />
      <div className={s.bagText}>
        <span className={s.bagName}>{bag.name}</span>
        <span className={s.bagMeta}>
          {bag.roaster}
          <span className={s.sep}> · </span>
          <Dots n={bag.dialIn.tastings} /> {bag.dialIn.word}
        </span>
      </div>
    </div>
  )
}

/* ---------- taste: a recessed track, the machine's knob as its thumb ---------- */
export function Taste({ value, word, onChange, width = 342 }: { value: number; word: string; onChange?: (v: number) => void; width?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const TH = 44
  const set = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    const v = (clientX - r.left - TH / 2) / (r.width - TH)
    onChange?.(Math.round(Math.max(0, Math.min(1, v)) * 20) / 20)
  }
  return (
    <div className={s.taste} style={{ width }}>
      <div className={s.tasteWord}>{word}</div>
      <div
        ref={ref}
        className={s.tasteHit}
        role="slider"
        aria-label="Taste"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={value}
        aria-valuetext={word}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") onChange?.(Math.max(0, value - 0.05))
          if (e.key === "ArrowRight") onChange?.(Math.min(1, value + 0.05))
        }}
        onPointerDown={onChange ? (e) => { e.currentTarget.setPointerCapture(e.pointerId); set(e.clientX) } : undefined}
        onPointerMove={onChange ? (e) => { if (e.buttons) set(e.clientX) } : undefined}
      >
        <div className={s.tasteTrack} />
        <div className={s.tasteNotch} title="Where this bag is dialled in" />
        <motion.div className={s.tasteThumb} style={{ width: TH, height: TH }} animate={{ x: value * (width - TH) }} transition={SPRING.press}>
          <img src={img("thumb")} alt="" draggable={false} />
        </motion.div>
      </div>
      <div className={s.tasteEnds}>
        <span>Brighter</span>
        <span>Richer</span>
      </div>
    </div>
  )
}

/* ---------- cups: the carafe at the cups you picked ---------- */
export function Cups({ cups, onChange, still }: { cups: number; onChange?: (n: number) => void; still?: boolean }) {
  return (
    <div className={s.cups}>
      <Round icon="minus" size={52} label="One cup fewer" disabled={cups <= 1} onClick={() => onChange?.(cups - 1)} />
      <div className={s.cupsCenter}>
        <div className={s.carafe}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <img key={n} src={img(`carafe-${n}`)} alt="" draggable={false} style={{ opacity: n === cups ? 1 : 0, transition: still ? undefined : "opacity 320ms ease-out" }} />
          ))}
        </div>
        <div className={s.cupsFig}>
          <span className={s.cupsNum}>{cups}</span>
          <span className={s.cupsUnit}>{cups === 1 ? "cup" : "cups"}</span>
        </div>
      </div>
      <Round icon="plus" size={52} label="One cup more" disabled={cups >= 8} onClick={() => onChange?.(cups + 1)} />
    </div>
  )
}

/* ---------- segmented: Now | Tomorrow ---------- */
export function Segmented({ options, value, onChange, width = 342 }: { options: string[]; value: number; onChange?: (i: number) => void; width?: number }) {
  const half = (width - 6) / 2
  return (
    <div className={s.seg} role="tablist" style={{ width }}>
      <motion.div className={s.segThumb} style={{ width: half }} animate={{ x: value * half }} transition={SPRING.release} />
      {options.map((o, i) => (
        <button key={o} type="button" role="tab" aria-selected={i === value} className={i === value ? s.segOn : undefined} onClick={() => onChange?.(i)}>
          {o}
        </button>
      ))}
    </div>
  )
}

/* ---------- the ring, drawn alone (pairing, the island) ---------- */
export function RingMark({ size, progress, track = "rgba(255,255,255,.18)", stroke = 3 }: { size: number; progress: number; track?: string; stroke?: number }) {
  const r = size / 2 - stroke
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lit)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * progress} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  )
}
