import { Check, Moon, Sun } from "lucide-react"
import type { CSSProperties, ReactNode } from "react"
import { ease } from "./motion"
import "./mint.css"

/*
 * David's Mint components, from his portfolio (src/components/react/mint/MintComponents.tsx), for the film.
 *
 * The markup and class names are his, so mint.css (copied next to this) draws them exactly as his site does. What
 * changes is where the motion comes from. On his site a click sets state and motion/react springs, AnimatePresence
 * and CSS transitions run on the wall clock; here every frame is a pure function of t, so each component takes
 * `since` (seconds since its click, negative before it) and computes every moving value itself, on the same springs,
 * curves and durations his code uses (MINT below, copied from it). mint.css's film block turns every transition off.
 */

/* --- Mint's motion system, as shipped (MintComponents.tsx) --------------------------------------------------------- */
type Spring = { stiffness: number; damping: number; mass: number }
export const MINT = {
  spring: {
    bounce: { stiffness: 325, damping: 20, mass: 1 },
    snap: { stiffness: 440, damping: 32, mass: 1 },
    lead: { stiffness: 320, damping: 27, mass: 1 },
  },
  dur: { instant: 0.07, fast: 0.1, moderate: 0.2, slow: 0.3 },
  ease: { enter: [0.05, 0.2, 0.5, 1] as const },
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, p: number) => a + (b - a) * p

/** A CSS cubic-bezier as a function of progress (x in 0..1 → y), solved by bisection: exact enough at any frame */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3
  return (x: number) => {
    const p = clamp(x)
    if (p === 0 || p === 1) return p
    let lo = 0
    let hi = 1
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2
      if (at(x1, x2, mid) < p) lo = mid
      else hi = mid
    }
    return at(y1, y2, (lo + hi) / 2)
  }
}
/** CSS `ease`, which every transition in mint.css uses */
const cssEase = bezier(0.25, 0.1, 0.25, 1)
/** motion's default tween ease, for the switch's two timed steps */
const tween = bezier(0, 0, 0.58, 1)
const enter = bezier(...MINT.ease.enter)
const strong = { out: bezier(...ease.out), inOut: bezier(...ease.inOut) }

/** A spring's step response from rest, 0 → 1 (overshooting where it's underdamped), t seconds after release */
export function spring(t: number, { stiffness: k, damping: c, mass: m }: Spring) {
  if (t <= 0) return 0
  const w0 = Math.sqrt(k / m)
  const z = c / (2 * Math.sqrt(k * m))
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z)
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t))
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t)
}

/** A colour part-way between two (custom properties welcome), as a CSS transition would show it */
const mix = (from: string, to: string, p: number) => (p <= 0 ? from : p >= 1 ? to : `color-mix(in srgb, ${to} ${(p * 100).toFixed(2)}%, ${from})`)

/* --- The stage: one Mint scope, light or dark ---------------------------------------------------------------------- */

/** The scope every token in mint.css hangs off; `dark` flips them, as his gallery's MintModeSwitch does */
export function MintScope({ dark, children, style }: { dark: boolean; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`mint mint-tc mint-film${dark ? " dark" : ""}`} data-mode={dark ? "dark" : "light"} style={style}>
      {children}
    </div>
  )
}

/* --- Switch: squish, glide, settle --------------------------------------------------------------------------------- */

/** The knob, off → on at since = 0: it runs to the midpoint stretching to 1.5 (0.12 s), on to the far edge into 0.9
    (0.12 s), then the bounce spring settles it to 1. Its offset, stretch and centre (the film matches cuts on it) */
export function switchKnob(since: number) {
  const travel = 52 - 23.4 - 2.6 * 2
  const mid = travel / 2
  let x = 0
  let sx = 1
  if (since > 0 && since < 0.12) {
    const p = tween(since / 0.12)
    x = lerp(0, mid, p)
    sx = lerp(1, 1.5, p)
  } else if (since >= 0.12 && since < 0.24) {
    const p = tween((since - 0.12) / 0.12)
    x = lerp(mid, travel, p)
    sx = lerp(1.5, 0.9, p)
  } else if (since >= 0.24) {
    x = travel
    sx = 0.9 + 0.1 * spring(since - 0.24, MINT.spring.bounce)
  }
  // the knob's centre in the switch's own px (it stretches from its left edge)
  return { x, sx, cx: 2.6 + x + 11.7 * sx, cy: 2.6 + 11.7 }
}

/** The switch, off → on at since = 0: the knob as above; the track floods green over 300 ms */
export function FilmSwitch({ since, label }: { since: number; label: string }) {
  const { x, sx } = switchKnob(since)
  const c = since <= 0 ? 0 : cssEase(since / 0.3)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={since > 0}
      aria-label={label}
      className="mint-switch"
      style={{ backgroundColor: mix("var(--switch-track)", "var(--switch-on)", c), outlineColor: mix("var(--border-heavy)", "var(--switch-on)", c) }}
    >
      <svg className="mint-switch__knob" data-part="knob" viewBox="0 0 180 180" aria-hidden="true" style={{ transformOrigin: "left center", transform: `translateX(${x}px) scaleX(${sx})` }}>
        <circle cx="90" cy="90" r="88" />
      </svg>
    </button>
  )
}

/* --- Segmented control: the pill's two edges on two springs -------------------------------------------------------- */

/** The segmented pill's two edges (its left, and its right inset) `since` the pick, and its centre, in the track's px.
    The leading edge snaps, the trailing one follows (lead), so the pill stretches the way it goes and gathers up */
export function segPill(n: number, from: number, to: number, since: number, optW = 72, pad = 4) {
  const trackW = n * optW + pad * 2
  const forward = to >= from
  const edge = (i: number) => ({ left: pad + i * optW, right: trackW - pad - (i + 1) * optW })
  const a = edge(from)
  const b = edge(to)
  const left = lerp(a.left, b.left, spring(since, forward ? MINT.spring.lead : MINT.spring.snap))
  const right = lerp(a.right, b.right, spring(since, forward ? MINT.spring.snap : MINT.spring.lead))
  return { left, right, cx: (left + trackW - right) / 2 }
}

/** Every option is the same width (the shipped min-width, or the mode switch's square), so the pill's geometry is
    known without measuring: no layout read, no effect, nothing that waits a frame */
export function FilmSegmented({
  options,
  from,
  to,
  since,
  variant = "inset",
  optW = 72,
  pad = 4,
  label,
}: {
  options: { value: string; label: ReactNode; title?: string }[]
  from: number
  to: number
  since: number
  variant?: "inset" | "elevated"
  optW?: number
  pad?: number
  label: string
}) {
  const { left, right } = segPill(options.length, from, to, since, optW, pad)
  const ink = since <= 0 ? 0 : clamp(since / MINT.dur.fast)
  const on = since > 0 ? to : from
  return (
    <div className="mint-seg" data-variant={variant} role="radiogroup" aria-label={label}>
      <span className="mint-seg__pill" data-part="pill" aria-hidden style={{ left, right }} />
      {options.map((o, n) => {
        const c = n === to ? (n === from ? 1 : ink) : n === from ? 1 - ink : 0
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={n === on}
            className="mint-seg__opt"
            data-on={n === on}
            aria-label={o.title}
            style={{ width: optW, minWidth: optW, color: mix("var(--fg-tertiary)", "var(--fg-primary)", c) }}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Light and dark for the stage: MintSegmented with a sun and a moon, his gallery's own theme control; light to dark,
    or `back` to light */
export function FilmModeSwitch({ since, back = false }: { since: number; back?: boolean }) {
  return (
    <div className="mint-modeswitch">
      <FilmSegmented
        variant="inset"
        label="Preview theme"
        optW={30}
        pad={3}
        from={back ? 1 : 0}
        to={back ? 0 : 1}
        since={since}
        options={[
          { value: "light", label: <Sun size={15} strokeWidth={1.9} aria-hidden />, title: "Light" },
          { value: "dark", label: <Moon size={15} strokeWidth={1.9} aria-hidden />, title: "Dark" },
        ]}
      />
    </div>
  )
}

/* --- Chip: the tick grows in on Mint's enter curve ------------------------------------------------------------------ */

/** `since` set: this chip is picked at that moment (fills to ink over 100 ms, its tick opens 0 → 14 px over 200 ms);
    unset: it stays as `selected` says */
export function FilmChip({ children, selected = false, since }: { children: ReactNode; selected?: boolean; since?: number }) {
  const acting = since !== undefined
  const on = acting ? since > 0 : selected
  const fill = acting ? (since <= 0 ? 0 : clamp(since / MINT.dur.fast)) : selected ? 1 : 0
  const tick = acting ? (since <= 0 ? 0 : enter(since / MINT.dur.moderate)) : selected ? 1 : 0
  return (
    <button
      type="button"
      aria-pressed={on}
      className="mint-chip"
      data-on={on}
      data-part={acting ? "chip" : undefined}
      style={acting ? { backgroundColor: mix("var(--bg-secondary)", "var(--fg-primary)", fill), color: mix("var(--fg-secondary)", "var(--fg-inverted)", fill) } : undefined}
    >
      {on && (
        <span className="mint-chip__tick" style={{ opacity: tick, width: 14 * tick }}>
          <Check size={14} strokeWidth={2.6} aria-hidden />
        </span>
      )}
      <span>{children}</span>
    </button>
  )
}

/* --- Checkbox: the box floods, then the tick is written --------------------------------------------------------- */

/** Ticked at since = 0: fill and stroke to ink over 300 ms, the 14-unit tick drawn on over 100 ms after 100 ms */
export function FilmCheck({ children, since }: { children: ReactNode; since: number }) {
  const f = since <= 0 ? 0 : cssEase(since / MINT.dur.slow)
  const k = cssEase((since - 0.1) / 0.1)
  return (
    <button type="button" role="checkbox" aria-checked={since > 0} className="mint-check" data-shape="box" data-on={since > 0}>
      <span className="mint-check__control">
        <svg className="mint-check__box" viewBox="0 0 28 28" aria-hidden style={{ fill: mix("var(--input-bg)", "var(--fg-primary)", f), stroke: mix("var(--border-heavy)", "var(--fg-primary)", f) }}>
          <rect x="3.5" y="3.5" width="21" height="21" rx="6" />
        </svg>
        <svg className="mint-check__tick" viewBox="0 0 12 10" aria-hidden style={{ strokeDashoffset: 14 * (1 - k) }}>
          <path d="M1 5.2 L4.4 8.6 L11 1.6" pathLength={14} />
        </svg>
      </span>
      {children}
    </button>
  )
}

/* --- Progress: a step, its width eased over 300 ms ------------------------------------------------------------------ */

export function FilmProgress({ from, to, since, label }: { from: number; to: number; since: number; label: string }) {
  const value = lerp(from, to, since <= 0 ? 0 : cssEase(since / MINT.dur.slow))
  return (
    <div className="mint-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <div className="mint-progress__track">
        <span className="mint-progress__fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

/* --- Range: the head held and travelling ----------------------------------------------------------------------- */

const HEAD_W = 29
const at = (p: number) => `calc(${HEAD_W / 2}px + (100% - ${HEAD_W}px) * ${p})`

/** `value` is wherever the drag has it this frame; `held` how long the head has been held (it lifts to 1.04 on the
    shipped 140 ms curve), and `release` when the pointer lets go (it settles back to 1 on the same curve) */
export function FilmRange({ value, min = 0, max = 100, segments, color, held, release = Infinity, label }: { value: number; min?: number; max?: number; segments?: number; color?: "blue" | "red"; held: number; release?: number; label: string }) {
  const p = clamp((value - min) / Math.max(1e-6, max - min))
  const holding = held > 0 && held < release
  const up = held <= 0 ? 0 : strong.out(Math.min(held, release) / 0.14)
  const lift = held < release ? up : up * (1 - strong.out((held - release) / 0.14))
  return (
    <div className="mint-range" data-color={color} data-holding={holding} role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}>
      <div className="mint-range__track">
        <div className="mint-range__fill" style={{ width: at(p) }} />
        {segments ? (
          <div className="mint-range__dots">
            {Array.from({ length: segments + 1 }, (_, i) => (
              <span key={i} style={{ left: at(i / segments) }} />
            ))}
          </div>
        ) : null}
      </div>
      <div className="mint-range__head" data-part="head" style={{ left: at(p), scale: String(lerp(1, 1.04, lift)) } as CSSProperties} />
    </div>
  )
}

/** A drag from a to b over `dur` seconds, on his strong in-out curve */
export const drag = (since: number, a: number, b: number, dur: number) => lerp(a, b, since <= 0 ? 0 : strong.inOut(since / dur))
