import { contrast } from "./colour"
import { colourAt, type Field } from "./field"

/** The two inks words may wear on a field */
export const INK = { dark: "#111113", light: "#FFFFFF" } as const

export type Box = { x: number; y: number; w: number; h: number }

/**
 * The one ink that reads best where words sit on a field: the one whose weakest contrast is higher, sampled on a grid
 * across each word's own box (a line at a time, so a block is judged under its words and not the gaps beside them,
 * and where it's worst: across a white meeting or a deep core)
 */
export function inkFor(f: Pick<Field, "cx" | "cy" | "r" | "stops">, boxes: Box | Box[]) {
  let dark = Infinity, light = Infinity
  for (const box of Array.isArray(boxes) ? boxes : [boxes])
    for (let j = 0; j <= 3; j++)
      for (let i = 0; i <= 6; i++) {
        const c = colourAt(f, box.x + (box.w * i) / 6, box.y + (box.h * j) / 3)
        dark = Math.min(dark, contrast(c, INK.dark))
        light = Math.min(light, contrast(c, INK.light))
      }
  return dark >= light ? { ink: INK.dark, contrast: dark } : { ink: INK.light, contrast: light }
}
