import { stackOf, type Pt, type Stack } from "../../coffee/contour/stack"
import type { Coffee } from "../../coffee/types"

/**
 * The Contour as a field: the coffee's stack drawn bigger than its card, so the card is a window onto its rings, the
 * rim's tone running out to the card's edges and the core somewhere inside. Every coffee at the same zoom, so the
 * spacing of the rings still says how it tastes.
 *
 * `inkFor` reads the rings under a box of the card (the words' place) and says which ink reads there best: black or
 * white, whichever keeps the higher contrast against every ring the words cross.
 */
export type Field = {
  st: Stack
  /** the card's top-left in the stack's box */
  ox: number
  oy: number
  /** the rim's tone: the card's ground */
  ground: string
  colourAt: (p: Pt) => string
  inkFor: (box: { x: number; y: number; w: number; h: number }) => Ink
}
export type Ink = { colour: string; contrast: number; light: boolean }

/** How much bigger than the card the stack is drawn, and where in the card its core sits (a share of w and h) */
export const FIELD = { zoom: 1.7, rings: 12, coreAt: { x: 0.5, y: 0.4 }, pull: 0.55 }

export function fieldOf(c: Coffee, w: number, h: number, dark = true, opts: Partial<typeof FIELD> = {}): Field {
  const o = { ...FIELD, ...opts }
  const W = w * o.zoom
  const H = h * o.zoom
  const st = stackOf(c, "hero", W, H, dark, { n: o.rings })
  // the pivot in the box, and the outline's centre: the window sits between them (pull 1 = on the pivot), so a
  // coffee that leans hard still shows its core well inside the card and its outline's bulk around it
  const px = st.pivot.x + st.dx
  const py = st.pivot.y + st.dy
  const cx = W / 2
  const cy = H / 2
  const fx = cx + (px - cx) * o.pull
  const fy = cy + (py - cy) * o.pull
  const ox = fx - w * o.coreAt.x
  const oy = fy - h * o.coreAt.y

  const inside = (q: Pt) => {
    // ray cast against the outline (in the stack's own coordinates)
    let hit = false
    const P = st.poly
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      if (P[i].y > q.y !== P[j].y > q.y && q.x < ((P[j].x - P[i].x) * (q.y - P[i].y)) / (P[j].y - P[i].y) + P[i].x) hit = !hit
    }
    return hit
  }
  const colourAt = (p: Pt) => {
    // the card's point in the stack's coordinates; the innermost ring holding it is the one on top
    const q = { x: p.x + ox - st.dx, y: p.y + oy - st.dy }
    for (let i = st.scales.length - 1; i >= 0; i--) {
      const s = st.scales[i]
      if (inside({ x: st.pivot.x + (q.x - st.pivot.x) / s, y: st.pivot.y + (q.y - st.pivot.y) / s })) return st.steps[i].colour
    }
    return st.steps[0].colour
  }
  const inkFor = (b: { x: number; y: number; w: number; h: number }): Ink => {
    const seen = new Set<string>()
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) seen.add(colourAt({ x: b.x + (b.w * i) / 8, y: b.y + (b.h * j) / 4 }))
    const min = (ink: string) => Math.min(...[...seen].map((s) => contrast(ink, s)))
    const black = min(INK.dark)
    const white = min(INK.light)
    return black >= white ? { colour: INK.dark, contrast: black, light: false } : { colour: INK.light, contrast: white, light: true }
  }
  return { st, ox, oy, ground: st.steps[0].colour, colourAt, inkFor }
}

/** the two inks a word may take on a coffee: near-black (a little of the colour shows through) and white */
export const INK = { dark: "#0B0B0C", light: "#FFFFFF" }

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string) => {
  const x = lum(a)
  const y = lum(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
