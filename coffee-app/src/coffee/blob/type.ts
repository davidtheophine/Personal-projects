/** Inter Regular advance widths in em (measured in Chrome from public/fonts, cv11 on), so words on the edge can be spaced without measuring the page */
const ADV: Record<string, number> = {
  a: 0.5615, b: 0.6123, c: 0.5713, d: 0.6123, e: 0.5831, f: 0.3331, g: 0.6133, h: 0.5913, i: 0.2422, j: 0.2422, k: 0.5489, l: 0.2422, m: 0.876,
  n: 0.5909, o: 0.5996, p: 0.6123, q: 0.6123, r: 0.3913, s: 0.5279, t: 0.3272, u: 0.5913, v: 0.562, w: 0.8184, x: 0.5459, y: 0.562, z: 0.5523,
  A: 0.7039, B: 0.6543, C: 0.7305, D: 0.7217, E: 0.6011, F: 0.5904, G: 0.7461, H: 0.7432, I: 0.2686, J: 0.5709, K: 0.6719, L: 0.5654, M: 0.9034,
  N: 0.7534, O: 0.7647, P: 0.6387, Q: 0.7647, R: 0.6436, S: 0.6416, T: 0.6456, U: 0.7442, V: 0.7039, W: 1.0086, X: 0.6822, Y: 0.6787, Z: 0.6289,
  " ": 0.2813, "-": 0.46, "'": 0.2998, "·": 0.2881, é: 0.5831, í: 0.2422, ú: 0.5913,
}
export const textWidth = (s: string, size: number, tracking = 0) => [...s].reduce((a, ch) => a + (ADV[ch] ?? 0.58), 0) * size + tracking * size * Math.max(0, s.length - 1)

export const INK = { light: "#111113", dark: "#FFFFFF" }
