import type { Bag, BagId } from "../../brew/types"
import { BAG_ORDER, STAGES } from "../../brew/data"

/** Roaster's print: the one ink and its screen tints (ink mixed with paper), as the variables hold them */
export const INK = {
  ink: "#16213F",
  i72: "#575F75",
  i48: "#8F94A3",
  i24: "#C7CAD1",
  i12: "#E3E4E8",
  i6: "#F1F2F3",
  paper: "#FFFFFF",
}

/** The phone's clock (the status bar says 9:41): a time this many seconds from now, "9:44" */
export function clockIn(seconds: number, base = 9 * 60 + 41) {
  const m = base + Math.round(seconds / 60)
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`
}

/** What the taste mark asks of the machine: a touch cooler and longer for brighter, warmer and tighter for richer */
export function recipeFor(bag: Bag, strength: number) {
  const d = strength - 0.5
  const temp = bag.recipe.tempC + Math.round(d * 4)
  const base = parseFloat(bag.recipe.ratio.split(":")[1])
  const r = Math.round((base - d * 1.6) * 10) / 10
  return { temp, ratio: `1:${r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)}`, grind: bag.recipe.grind, bloom: bag.recipe.bloomS, pulses: bag.recipe.pulses }
}

export const bagIndex = (id: BagId) => BAG_ORDER.indexOf(id) + 1

/** The stages as the ticket's strip draws them: heat, bloom, four pours, drawdown, widths by real seconds */
export const STRIP = (() => {
  const pour = STAGES.find((s) => s.id === "pour")!
  const parts: { id: string; label: string; seconds: number }[] = []
  for (const s of STAGES) {
    if (s.id === "pour") for (let i = 1; i <= 4; i++) parts.push({ id: `pour${i}`, label: `Pour ${i}`, seconds: pour.seconds / 4 })
    else parts.push({ id: s.id, label: s.label, seconds: s.seconds })
  }
  const total = parts.reduce((a, p) => a + p.seconds, 0)
  let at = 0
  return parts.map((p) => {
    const from = at / total
    at += p.seconds
    return { ...p, from, to: at / total }
  })
})()

/** A small seeded random, so every hand mark is the same hand every render */
function rand(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const pathOf = (pts: [number, number][]) => {
  // a smooth line through the points (Catmull-Rom as cubic Béziers)
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d
}

/** A pen circle around a choice: an open ellipse that runs past where it began, tilted a little, never quite round */
export function penCircle(cx: number, cy: number, rx: number, ry: number, seed = 3) {
  const r = rand(seed)
  const tilt = -0.18 + r() * 0.1
  const start = -2.2 + r() * 0.3
  const sweep = Math.PI * 2 + 0.55
  const pts: [number, number][] = []
  const n = 22
  for (let i = 0; i <= n; i++) {
    const t = start + (sweep * i) / n
    const k = 1 + 0.05 * Math.sin(t * 2 + seed) + (i / n) * 0.07
    const x = Math.cos(t) * rx * k
    const y = Math.sin(t) * ry * k
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)])
  }
  return pathOf(pts)
}

/** A pen cross in a tick box of size s */
export function penCross(s: number, seed = 5) {
  const r = rand(seed)
  const j = () => (r() - 0.5) * s * 0.12
  const a = pathOf([[s * 0.12 + j(), s * 0.16 + j()], [s * 0.5 + j(), s * 0.52], [s * 0.9 + j(), s * 0.9 + j()]])
  const b = pathOf([[s * 0.86 + j(), s * 0.1 + j()], [s * 0.5, s * 0.5 + j()], [s * 0.14 + j(), s * 0.88 + j()]])
  return `${a} ${b}`
}

/** A pen tick, for "done" */
export function penTick(s: number) {
  return pathOf([[s * 0.1, s * 0.52], [s * 0.36, s * 0.8], [s * 0.62, s * 0.42], [s * 1.02, s * -0.06]])
}

/** The stroke a cupper makes across the scale: a short slanted line, a little bowed */
export function penStroke(x: number, y: number, h: number, seed = 7) {
  const r = rand(seed)
  return pathOf([[x - 2.4 + r(), y - h / 2], [x + 0.6, y - h / 6], [x - 0.2 + r() * 0.4, y + h / 6], [x + 2.2, y + h / 2]])
}

/**
 * The bag's motif as a halftone: a 45° screen of dots, each sized by the motif's tone under it, as a Halftone
 * shader would print it. Tone is 0–1; the motif bleeds off the chip like packaging art.
 */
export function halftone(bag: Bag, w: number, h: number, cell = 4) {
  const tone = MOTIF[bag.id](w, h)
  const dots: { x: number; y: number; r: number }[] = []
  const s = cell / Math.SQRT2
  const maxR = s * 0.66
  for (let j = 0, y = 0; y <= h + s; j++, y = j * s) {
    for (let x = j % 2 ? s : 0; x <= w + s; x += 2 * s) {
      const t = tone(x, y)
      if (t > 0.04) dots.push({ x, y, r: maxR * Math.sqrt(Math.min(1, t)) })
    }
  }
  return dots
}

const soft = (d: number, edge: number) => Math.max(0, Math.min(1, 0.5 - d / edge))

const MOTIF: Record<BagId, (w: number, h: number) => (x: number, y: number) => number> = {
  /** a jasmine flower: five long round-tipped petals with gaps between them, an open centre */
  geisha: (w, h) => {
    const cx = w * 0.6
    const cy = h * 0.58
    const R = Math.min(w, h) * 0.66
    const dirs = [0, 1, 2, 3, 4].map((k) => (k * 72 - 90 + 16) * (Math.PI / 180))
    return (x, y) => {
      const dx = x - cx
      const dy = y - cy
      let t = 0
      for (const a of dirs) {
        const along = dx * Math.cos(a) + dy * Math.sin(a) - R * 0.5
        const across = -dx * Math.sin(a) + dy * Math.cos(a)
        const e = Math.hypot(along / (R * 0.36), across / (R * 0.2)) - 1
        const inside = soft(e, 0.22)
        // each petal is darker at its tip, lighter at its heart, the way a printed flower is shaded
        t = Math.max(t, inside * (0.42 + 0.5 * Math.max(0, Math.min(1, 0.5 + along / (R * 0.72)))))
      }
      return t
    }
  },
  /** a cluster of berries: round, barely touching, each with a highlight knocked out of it */
  hambela: (w, h) => {
    const m = Math.min(w, h)
    const berries = [
      [0.56, 0.3, 0.17],
      [0.86, 0.46, 0.16],
      [0.34, 0.56, 0.16],
      [0.66, 0.64, 0.17],
      [0.44, 0.9, 0.15],
      [0.94, 0.86, 0.15],
      [0.14, 0.86, 0.14],
    ].map(([x, y, r]) => [x * w, y * h, r * m * 1.1] as const)
    return (x, y) => {
      let t = 0
      for (const [bx, by, br] of berries) {
        const d = Math.hypot(x - bx, y - by)
        const inside = soft(d - br, br * 0.14)
        const hi = Math.hypot(x - (bx - br * 0.36), y - (by - br * 0.36))
        const shade = hi < br * 0.22 ? 0.06 : 0.45 + 0.5 * Math.min(1, hi / (br * 1.3))
        t = Math.max(t, inside * shade)
      }
      return t
    }
  },
  /** a hibiscus: a wide five-petal star with a dark throat */
  pink: (w, h) => {
    const cx = w * 0.56
    const cy = h * 0.56
    const R = Math.min(w, h) * 0.9
    return (x, y) => {
      const dx = x - cx
      const dy = y - cy
      const a = Math.atan2(dy, dx) + 0.3
      const rr = R * (0.34 + 0.32 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.8))
      const d = Math.hypot(dx, dy)
      const petal = soft(d - rr, R * 0.1)
      const throat = d < R * 0.16 ? 1 : 0.35 + 0.4 * (d / rr)
      return petal * Math.min(1, throat)
    }
  },
}
