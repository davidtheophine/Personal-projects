import * as THREE from 'three'

// Cheap integer hash -> [0,1). (Same approach as the metal-card procedural maps.)
function hash(x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return (n >>> 0) / 4294967295
}

function vnoise(x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}

// A subtle tiling paper-fibre normal map: fine multi-octave grain with a faint
// horizontal "laid" bias so it reads as stock, not sandpaper. Very low
// amplitude — the point is a whisper of tooth under grazing light, not texture
// you consciously notice.
export function makePaperNormal({ size = 512, strength = 1.1 } = {}) {
  const h = new Float32Array(size * size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const uu = i / size
      const vv = j / size
      // fine isotropic grain
      let g = 0
      let amp = 1
      let f = 90
      for (let o = 0; o < 3; o++) {
        g += vnoise(uu * f, vv * f) * amp
        amp *= 0.5
        f *= 2.17
      }
      // faint horizontal fibre streaks
      const laid = vnoise(uu * 12, vv * 220) * 0.25
      h[j * size + i] = g * 0.75 + laid
    }
  }

  const img = new ImageData(size, size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const idx = j * size + i
      const l = h[j * size + (i - 1 + size) % size]
      const r = h[j * size + (i + 1) % size]
      const d = h[((j - 1 + size) % size) * size + i]
      const u = h[((j + 1) % size) * size + i]
      const nx = -(r - l) * strength
      const ny = -(u - d) * strength
      const len = Math.hypot(nx, ny, 1) || 1
      const p = idx * 4
      img.data[p] = (nx / len * 0.5 + 0.5) * 255
      img.data[p + 1] = (ny / len * 0.5 + 0.5) * 255
      img.data[p + 2] = (1 / len * 0.5 + 0.5) * 255
      img.data[p + 3] = 255
    }
  }

  const c = document.createElement('canvas')
  c.width = c.height = size
  c.getContext('2d').putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 3)
  t.anisotropy = 4
  return t
}
