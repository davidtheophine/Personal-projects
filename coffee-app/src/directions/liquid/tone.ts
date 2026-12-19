import type { BagId } from "../../brew/types"

/**
 * The coffee's colour, as physics: an absorption per unit depth for red, green and blue (Beer–Lambert). The cup is
 * white, so what you see is the white glaze through the coffee; shallow near the wall, deep in the middle. Red passes
 * most, blue least, and green is held well below red so the tone stays red-brown to near-black, never orange.
 *
 * Each bag has its own spectrum (its "mode") and density; the taste (0 brighter … 1 richer) scales the density.
 */
export type Tone = { sigma: [number, number, number] }

/** Per bag: how strongly green and blue are absorbed relative to red, and the density at its balanced taste */
const SPECTRUM: Record<BagId, { g: number; b: number; density: number }> = {
  // washed Geisha: tea-like and clear, a light red-brown
  geisha: { g: 2.25, b: 2.95, density: 1.05 },
  // Ethiopian natural: deeper, a wine-dark red
  hambela: { g: 2.8, b: 2.9, density: 1.75 },
  // Pink Bourbon: bright, a rose-red brown
  pink: { g: 2.6, b: 2.75, density: 1.2 },
}

/** The taste's density multiplier: 0 (brighter) is thinner, 1 (richer) nearly opaque */
export const strengthDensity = (strength: number) => 0.75 * Math.pow(5, strength)

export function toneOf(bag: BagId, strength: number): Tone {
  const s = SPECTRUM[bag]
  const k = s.density * strengthDensity(strength)
  return { sigma: [k, k * s.g, k * s.b] }
}

/** The colour of the coffee at a given depth through white glaze (sRGB hex), for type and swatches that wear it */
export function toneHex(bag: BagId, strength: number, depth = 0.55): string {
  const { sigma } = toneOf(bag, strength)
  const c = sigma.map((x) => Math.exp(-x * depth * 2.1) * 0.9)
  const srgb = c.map((v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)))
  return "#" + srgb.map((v) => v.toString(16).padStart(2, "0")).join("")
}
