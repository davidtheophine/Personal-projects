import { useEffect } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import type { Bag } from "../../brew/types"
import type { HomeState } from "../types"
import { NOTES } from "./tokens"
import s from "./lens.module.css"

/**
 * The lens: one glass disc, the machine's gauge. Behind it, the coffee's tasting notes as flat circles; the glass
 * frosts them. One turn of the lens is this brew, read clockwise from 12 o'clock:
 *   ready    the colour all round, frosted: the whole brew is covered (water and beans). The cups on the glass.
 *   water    the colour only as far as the water reaches; the rest is empty glass, its edge in red.
 *   brewing  the brewed part clears: the colour sweeps round sharp and full over the frosted rest.
 *   done     all clear: the coffee in focus.
 *   offline  grey glass, nothing behind it.
 */

const EASE = [0.22, 0.8, 0.2, 1] as const

/** A mask showing the sector from a to b degrees, clockwise from 12 o'clock, its edges feathered half a degree */
function sector(a: number, b: number) {
  const A = Math.max(0, a)
  const B = Math.min(360, b)
  if (B - A < 0.25) return "linear-gradient(transparent, transparent)"
  if (A < 0.01 && B > 359.99) return "none"
  const f = Math.min(0.5, (B - A) / 4)
  return `conic-gradient(from 0deg, transparent ${A}deg, #000 ${A + f}deg, #000 ${B - f}deg, transparent ${B}deg)`
}

/** A point on the lens at an angle (clockwise from 12) and a radius, in its own pixels */
const at = (R: number, deg: number, r: number) => [R + r * Math.sin((deg * Math.PI) / 180), R - r * Math.cos((deg * Math.PI) / 180)] as const
const arc = (R: number, a: number, b: number, r: number) => {
  const [x1, y1] = at(R, a, r)
  const [x2, y2] = at(R, b, r)
  return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`
}

export type LensProps = {
  bag: Bag
  phase: HomeState
  cups: number
  /** how many cups the water in the tank makes */
  waterCups: number
  /** 0–1 while it brews */
  progress: number
  size?: number
  still?: boolean
  /** Ready and Low water: a tap opens the brew sheet */
  onTap?: () => void
  /** frames: drawn held down */
  pressed?: boolean
  /** no figure: a small lens in a swatch */
  bare?: boolean
}

export function Lens({ bag, phase, cups, waterCups, progress, size = 312, still, onTap, pressed, bare }: LensProps) {
  const reduce = useReducedMotion()
  const instant = !!(still || reduce)
  const reach = phase === "offline" ? 0 : phase === "water" ? Math.max(0, Math.min(1, waterCups / cups)) * 360 : 360
  const cleared = phase === "brewing" ? progress * 360 : phase === "done" ? 360 : 0

  // where the colour reaches, and how far the glass has cleared: motion values, so a change sweeps rather than jumps
  const colour = useMotionValue(reach)
  const clear = useMotionValue(cleared)
  const frost = useMotionValue(1)
  useEffect(() => {
    if (instant) return void colour.set(reach)
    const a = animate(colour, reach, { duration: 0.8, ease: EASE })
    return () => a.stop()
  }, [reach, instant, colour])
  useEffect(() => {
    if (instant || phase === "brewing") return void clear.set(cleared)
    if (cleared < clear.get()) {
      // the glass frosts over again (Done, Stop): it fades back, never sweeps backwards
      clear.set(cleared)
      frost.set(0)
      const a = animate(frost, 1, { duration: 0.5, ease: "easeOut" })
      return () => a.stop()
    }
    const a = animate(clear, cleared, { duration: 0.6, ease: EASE })
    return () => a.stop()
  }, [cleared, phase, instant, clear, frost])
  const colourMask = useTransform(colour, (d) => sector(0, d))
  const ghostMask = useTransform(colour, (d) => sector(d, 360))
  const frostMask = useTransform(clear, (d) => sector(d, 360))
  const notes = NOTES[bag.id]
  const place = (n: (typeof notes)[number]) => ({ left: `${(n.x - n.d / 2) * 100}%`, top: `${(n.y - n.d / 2) * 100}%`, width: `${n.d * 100}%`, height: `${n.d * 100}%` })

  const R = size / 2
  const showCups = !bare && (phase === "ready" || phase === "water")
  const Tag = onTap ? motion.button : motion.div
  const word = cups === 1 ? "cup" : "cups"
  return (
    <Tag
      type={onTap ? "button" : undefined}
      className={s.lens}
      style={{ width: size, height: size, ["--frost" as string]: `${(6 * size) / 312}px`, ["--clear" as string]: `${(1.5 * size) / 312}px` }}
      data-phase={phase}
      data-pressed={pressed || undefined}
      onClick={onTap}
      whileTap={onTap && !reduce ? { scale: 0.985 } : undefined}
      transition={{ type: "spring", stiffness: 600, damping: 40 }}
      aria-label={onTap ? `${cups} ${word}: change the brew` : undefined}
    >
      {phase === "water" && (
        // what the water can't make: the same shapes, in grey glass
        <motion.span className={s.lensColour} style={{ maskImage: ghostMask, WebkitMaskImage: ghostMask }} aria-hidden>
          {notes.map((n) => (
            <span key={n.note} className={`${s.note} ${s.ghost}`} style={place(n)} />
          ))}
        </motion.span>
      )}
      <motion.span className={s.lensColour} style={{ maskImage: colourMask, WebkitMaskImage: colourMask }} aria-hidden>
        {notes.map((n) => (
          <span key={n.note} className={s.note} style={{ ...place(n), background: n.colour }} />
        ))}
      </motion.span>
      <span className={s.lensGlass} aria-hidden />
      <motion.span className={s.lensFrost} style={{ maskImage: frostMask, WebkitMaskImage: frostMask, opacity: frost }} aria-hidden />
      <span className={s.lensRim} aria-hidden />
      <svg className={s.lensMarks} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {phase === "water" && reach < 359.5 && (
          <>
            <path d={arc(R, Math.max(reach, 0.01), 359.99, R - 7)} className={s.short} />
            <line x1={at(R, reach, R * 0.5)[0]} y1={at(R, reach, R * 0.5)[1]} x2={at(R, reach, R - 2)[0]} y2={at(R, reach, R - 2)[1]} className={s.limit} />
          </>
        )}
        {phase === "brewing" && progress > 0.002 && progress < 0.998 && (
          <line x1={R} y1={R} x2={at(R, cleared, R - 2)[0]} y2={at(R, cleared, R - 2)[1]} className={s.hand} />
        )}
      </svg>
      {showCups && (
        <span className={s.lensFace}>
          <span className={s.figure}>{cups}</span>
          <span className={s.caption}>{word}</span>
        </span>
      )}
    </Tag>
  )
}

/** The coffee's small mark: the same circles, sharp, in a small disc (Home's row, the coffee sheet) */
export function CoffeeMark({ bag, size = 40 }: { bag: Bag; size?: number }) {
  return (
    <span className={s.mark} style={{ width: size, height: size }} aria-hidden>
      {NOTES[bag.id].map((n) => (
        <span key={n.note} className={s.note} style={{ left: `${(n.x - n.d / 2) * 100}%`, top: `${(n.y - n.d / 2) * 100}%`, width: `${n.d * 100}%`, height: `${n.d * 100}%`, background: n.colour }} />
      ))}
    </span>
  )
}
