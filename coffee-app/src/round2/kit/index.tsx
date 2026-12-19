import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react"
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react"
import type { Bag } from "../../brew/types"
import type { HomeState, R2PhoneProps, Sheet as SheetValue } from "../types"
import k from "./kit.module.css"

/**
 * Round 2's shared parts, the ones every direction would otherwise build the same way: the status bar, a sheet over
 * Home (drag its grabber down to close), the pull-up at Home's foot that opens the settings sheet, and a still phone
 * for the canvas. They carry no look of their own: each takes a className and CSS variables, so a direction styles
 * them (--sheet-bg, --sheet-radius, --sheet-shadow, --scrim, --grabber).
 */

/** 9:41, signal, wifi and battery, in the ink you give it ("#000" on light, "#fff" on dark) */
export function StatusBar({ ink = "#000", className, style }: { ink?: string; className?: string; style?: CSSProperties }) {
  return (
    <div className={`${k.status} ${className ?? ""}`} style={{ color: ink, ...style }} aria-hidden>
      <span className={k.clock}>9:41</span>
      <span className={k.icons}>
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 2.4c2.3 0 4.4.9 5.9 2.4l1.1-1.1C13.2 1.9 10.7.8 8 .8S2.8 1.9 1 3.7l1.1 1.1C3.6 3.3 5.7 2.4 8 2.4Zm0 3.2c1.4 0 2.7.5 3.7 1.5l1.1-1.1C11.5 4.7 9.8 4 8 4s-3.5.7-4.8 2l1.1 1.1c1-1 2.3-1.5 3.7-1.5Zm0 3.2c-.6 0-1.1.2-1.5.6L8 11l1.5-1.6c-.4-.4-.9-.6-1.5-.6Z" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x=".5" y=".5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor" />
          <path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fill="currentColor" opacity=".45" />
        </svg>
      </span>
    </div>
  )
}

/** The home indicator at the foot of the screen */
export function HomeIndicator({ ink = "#000" }: { ink?: string }) {
  return <span className={k.indicator} style={{ background: ink }} aria-hidden />
}

/**
 * A sheet over Home. It rises from the foot (a spring), Home stays visible behind a scrim, and it closes by a tap on
 * the scrim, a drag down on its grabber, or Escape. With `still` it's drawn open, without motion (frames).
 * `full` makes it the screen's full height less the status bar (the scanner).
 */
export function Sheet({ open, onClose, still, label, full, className, scrimClassName, children }: {
  open: boolean
  onClose: () => void
  still?: boolean
  /** what it's for, for screen readers ("Settings") */
  label: string
  full?: boolean
  className?: string
  scrimClassName?: string
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  const y = useMotionValue(0)
  const drag = useRef<{ y0: number; t0: number } | null>(null)
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) setShown(true)
  }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])
  if (!shown) return null
  const instant = still || reduce
  return (
    <div className={k.sheetLayer} data-open={open || undefined}>
      <motion.div
        className={`${k.scrim} ${scrimClassName ?? ""}`}
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: 0.22 }}
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        role="dialog"
        aria-label={label}
        className={`${k.sheet} ${full ? k.full : ""} ${className ?? ""}`}
        style={{ y }}
        initial={instant ? false : { y: "100%" }}
        animate={{ y: open ? 0 : "100%" }}
        transition={instant ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 40 }}
        onAnimationComplete={() => !open && setShown(false)}
      >
        <div
          className={k.grab}
          onPointerDown={(e) => {
            drag.current = { y0: e.clientY, t0: performance.now() }
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => drag.current && y.set(Math.max(0, e.clientY - drag.current.y0))}
          onPointerUp={(e) => {
            const d = drag.current
            drag.current = null
            if (!d) return
            const dy = e.clientY - d.y0
            const v = dy / Math.max(1, performance.now() - d.t0)
            if (dy > 90 || v > 0.6) onClose()
            else animate(y, 0, { type: "spring", stiffness: 500, damping: 40 })
          }}
        >
          <span className={k.grabber} />
        </div>
        {children}
      </motion.div>
    </div>
  )
}

/**
 * Home's foot: the settings sheet, pulled down to one line. A tap or a drag up opens it (calls onOpen). Put the
 * preset's line in it (home.presetLine) and anything else that sits on that line.
 */
export function PullUp({ onOpen, disabled, className, children, label = "Settings" }: { onOpen: () => void; disabled?: boolean; className?: string; children: ReactNode; label?: string }) {
  const from = useRef<number | null>(null)
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}: pull up`}
      aria-disabled={disabled || undefined}
      className={`${k.pull} ${className ?? ""}`}
      onPointerDown={(e) => !disabled && (from.current = e.clientY)}
      onPointerMove={(e) => {
        if (from.current !== null && from.current - e.clientY > 24) {
          from.current = null
          onOpen()
        }
      }}
      onPointerUp={() => {
        if (from.current !== null && !disabled) onOpen()
        from.current = null
      }}
      onKeyDown={(e) => !disabled && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen())}
    >
      <span className={k.pullGrabber} aria-hidden />
      {children}
    </div>
  )
}

/** A phone on the canvas: 402 × 874 (an iPhone 17 frame in Figma), the direction's Phone, frozen where it starts */
export function R2Shot({ Phone, state = "ready", bag, sheet = null, scanStep }: { Phone: ComponentType<R2PhoneProps>; state?: HomeState; bag: Bag; sheet?: SheetValue; scanStep?: R2PhoneProps["scanStep"] }) {
  return (
    <div className={k.shot}>
      <Phone state={state} bag={bag} sheet={sheet} scanStep={scanStep} still />
    </div>
  )
}
