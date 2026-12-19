import { motion, useReducedMotion } from "motion/react"
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import type { Bag } from "../../brew/types"
import { EXTENT, Motif, motifMaskUrl } from "./Motif"
import { MODES } from "./tokens"
import s from "./poster.module.css"

/** Riso grain: ground-colour speckle through solid ink (Figma: Noise, duo; or the Riso shader on the print layer) */
const GRAIN = (() => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 1.7'/></filter><rect width='180' height='180' filter='url(%23n)'/></svg>`
  return `url("data:image/svg+xml;utf8,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}")`
})()

export function Grain({ style }: { style?: CSSProperties }) {
  return <span className={s.grain} style={{ WebkitMaskImage: GRAIN, maskImage: GRAIN, ...style }} aria-hidden />
}

/** The name, set to the edge: words wrap whole; a bag change staggers it in by word (not on the first draw) */
export function Name({ bag, size, className }: { bag: Bag; size?: number; className?: string }) {
  const reduce = useReducedMotion()
  const first = useRef(true)
  const isFirst = first.current
  first.current = false
  const words = bag.name.split(" ")
  return (
    <h1 className={`${s.name} ${className ?? ""}`} style={{ fontSize: size ?? MODES[bag.id].nameSize }} key={bag.id} data-name>
      {words.map((w, i) => (
        <motion.span
          key={`${bag.id}-${i}`}
          className={s.word}
          initial={isFirst ? false : reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduce ? { duration: 0.16 } : { duration: 0.32, ease: [0.2, 0.8, 0.2, 1], delay: i * 0.045 }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </h1>
  )
}

/**
 * The poster's art frame: the motif as a 14% screen behind the words; then the print layer, the motif in solid ink
 * clipped from the bottom up to `progress`, with the same words knocked out of it in the ground colour.
 *
 * The motif is placed against the name (the element marked `data-name`): its lowest point lands `reach` of the way
 * down the name, its highest stays 6 px inside the frame, and it shrinks rather than cross either, so only poster
 * type ever sits on it, in every state.
 */
export function Art({ bag, progress, children, scale = 1, className }: { bag: Bag; progress: number; children: ReactNode; scale?: number; className?: string }) {
  const m = MODES[bag.id]
  const ref = useRef<HTMLDivElement>(null)
  const [geo, setGeo] = useState<{ top: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const name = el?.querySelector<HTMLElement>("[data-name]")
    if (!el || !name) return
    const measure = () => {
      const a = el.getBoundingClientRect()
      const n = name.getBoundingClientRect()
      const z = a.height ? el.offsetHeight / a.height : 1 // the canvas may be zoomed
      const next = { top: Math.round((n.top - a.top) * z), h: Math.round(n.height * z) }
      setGeo((g) => (g && g.top === next.top && g.h === next.h ? g : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(name)
    return () => ro.disconnect()
  }, [bag.id])

  const ext = EXTENT[m.motif]
  const want = m.motifBox.size * scale
  const floor = geo ? geo.top + m.motifBox.reach * geo.h : 0
  const size = geo ? Math.max(0, Math.min(want, (floor - 6) / (ext.bottom - ext.top))) : 0
  const box = { x: m.motifBox.x * scale + (want - size) / 2, y: floor - ext.bottom * size, size }
  // the print rises over the shape itself, from its lowest point to its highest
  const top = Math.max(0, box.y + box.size * (ext.bottom - (ext.bottom - ext.top) * progress))
  const mask = motifMaskUrl(m.motif)
  return (
    <div ref={ref} className={`${s.art} ${className ?? ""}`}>
      {geo && size > 0 && (
        <Motif kind={m.motif} size={box.size} look="screen" pitch={6 * Math.max(0.6, scale)} dot={0.9 * Math.max(0.6, scale)} style={{ position: "absolute", left: box.x, top: box.y, color: "var(--ink)" }} />
      )}
      <div className={s.artWords}>{children}</div>
      {geo && size > 0 && progress > 0 && (
        <div className={s.print} style={{ clipPath: `inset(${top}px 0 0 0)` }} aria-hidden>
          <div
            className={s.printInk}
            style={{ WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: `${box.size}px ${box.size}px`, maskSize: `${box.size}px ${box.size}px`, WebkitMaskPosition: `${box.x}px ${box.y}px`, maskPosition: `${box.x}px ${box.y}px`, WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" }}
          >
            <Grain />
            <div className={`${s.artWords} ${s.knock}`}>{children}</div>
          </div>
        </div>
      )}
    </div>
  )
}
