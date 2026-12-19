// sRGB hex ↔ linear, for the Look Lab's palettes (the shaders work in linear light).
const decode = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

/** '#rrggbb' → [r, g, b] linear, 0 … 1. */
export function srgbToLinear(hex) {
  const h = String(hex).replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (x) => x + x) : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => decode(v / 255))
}
