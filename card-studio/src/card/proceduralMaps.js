import * as THREE from 'three'

// Cheap, fast integer hash -> [0,1).
function hash(x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return (n >>> 0) / 4294967295
}

// Smooth value noise.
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

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)

function toTexture(imageData, colorSpace) {
  const c = document.createElement('canvas')
  c.width = imageData.width
  c.height = imageData.height
  c.getContext('2d').putImageData(imageData, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = colorSpace
  t.anisotropy = 8
  return t
}

// Fine brushed/sandblasted normal + roughness maps for the card body edge.
// No logos — the card faces get their colour from the 2D compositor instead.
export function makeCardMaps({
  w = 512,
  h = 512,
  brushFreqX = 6,
  brushFreqY = 300,
  sandFreq = 480,
  sandOctaves = 3,
  brushStrength = 0.05,
  sandStrength = 0.5,
  roughBase = 0.42,
  roughVar = 0.08,
  normalStrength = 2.0,
} = {}) {
  const height = new Float32Array(w * h)
  const sandNorm = 1 / (2 - Math.pow(0.5, sandOctaves - 1))
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const idx = j * w + i
      const uu = i / w
      const vv = j / h
      const brush = vnoise(uu * brushFreqX, vv * brushFreqY)
      let sand = 0
      let amp = 1
      let f = sandFreq
      for (let o = 0; o < sandOctaves; o++) {
        sand += vnoise(uu * f, vv * f) * amp
        amp *= 0.5
        f *= 2.13
      }
      sand *= sandNorm
      height[idx] = brush * brushStrength + sand * sandStrength
    }
  }

  const nImg = new ImageData(w, h)
  const rImg = new ImageData(w, h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const idx = j * w + i
      const l = height[j * w + Math.max(i - 1, 0)]
      const r = height[j * w + Math.min(i + 1, w - 1)]
      const d = height[Math.max(j - 1, 0) * w + i]
      const u = height[Math.min(j + 1, h - 1) * w + i]
      const nx = -(r - l) * normalStrength
      const ny = -(u - d) * normalStrength
      const nz = 1
      const len = Math.hypot(nx, ny, nz) || 1
      const p = idx * 4
      nImg.data[p] = (nx / len * 0.5 + 0.5) * 255
      nImg.data[p + 1] = (ny / len * 0.5 + 0.5) * 255
      nImg.data[p + 2] = (nz / len * 0.5 + 0.5) * 255
      nImg.data[p + 3] = 255
      const rough = clamp(roughBase + (0.5 - height[idx]) * roughVar * 2, 0.04, 1)
      const rv = rough * 255
      rImg.data[p] = rv
      rImg.data[p + 1] = rv
      rImg.data[p + 2] = rv
      rImg.data[p + 3] = 255
    }
  }
  return {
    normalMap: toTexture(nImg, THREE.NoColorSpace),
    roughnessMap: toTexture(rImg, THREE.NoColorSpace),
  }
}

// A bright polished-chrome matcap for the holographic overlay shader.
export function makeChromeMatcap({ size = 512 } = {}) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0a0b0e'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
  ctx.clip()
  const g = ctx.createRadialGradient(size * 0.38, size * 0.32, size * 0.02, size * 0.5, size * 0.5, size * 0.62)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.25, '#d2d8e2')
  g.addColorStop(0.55, '#8b95a2')
  g.addColorStop(0.8, '#3c424c')
  g.addColorStop(1, '#12151b')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'lighter'
  const g2 = ctx.createRadialGradient(size * 0.7, size * 0.76, size * 0.01, size * 0.7, size * 0.76, size * 0.36)
  g2.addColorStop(0, 'rgba(190,205,235,0.55)')
  g2.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 0, size, size)
  ctx.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
