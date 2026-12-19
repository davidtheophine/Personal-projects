/**
 * Colour checks for the radar. The colours themselves come from the shared palette (`coffeeStops`, `coffeeTone`,
 * `familyColour`, `tone` in data.ts): nothing here pales, deepens or mixes a colour on its own.
 */

/** WCAG contrast between two colours, 1 to 21 */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    const [r, g, bl] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
