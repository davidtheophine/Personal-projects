import * as THREE from 'three'

// Integer-hash value noise -- no trig, so a million samples is affordable.
// Same approach as metal-card/src/card/proceduralMaps.js.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi), b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}

export function makeCanvas(size = 512) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return { canvas: c, ctx: c.getContext('2d') }
}

export function toTexture(canvas, colorSpace = THREE.SRGBColorSpace) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = colorSpace
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

// A woven-fabric wash, clipped to whatever path is already on the context.
// Keeps flat colour fields from reading as dead vector fills.
export function fabricWash(ctx, size, strength = 0.06) {
  const img = ctx.getImageData(0, 0, size, size)
  const d = img.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      if (d[i + 3] < 8) continue
      const weave = (vnoise(x * 0.55, y * 0.55) - 0.5) * 0.6
                  + (vnoise(x * 0.09, y * 0.09) - 0.5) * 1.4
      const f = 1 + weave * strength * 2
      d[i] = Math.max(0, Math.min(255, d[i] * f))
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * f))
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * f))
    }
  }
  ctx.putImageData(img, 0, 0)
}

// Slightly darker / lighter variants of a hex, for seams and shading.
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const m = (v) => Math.max(0, Math.min(255, Math.round(v + amount * 255)))
  return `rgb(${m(r)},${m(g)},${m(b)})`
}
