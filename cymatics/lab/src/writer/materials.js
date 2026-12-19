// The Writer's materials (v10, the brushed column; v11, its finishes and turned keys). David, 2026-12-14, of the flat machine's: "too
// shiny and doesn't reflect light well… the textures seem off… looks really poor and blocky"; of v9's
// satin white column: "looks like it's made of plastic… make it have some sort of texture… different
// material, and a bit of glass". So the column's face and the keys are brushed aluminium (`brushed`:
// anisotropic, the highlight drawn out across fine vertical streaks, `brushMaps`); the head, the keys'
// panel, the hub and the plinth graphite (bead-blasted and anodised); the rail satin aluminium; polish
// only on the turned and bright parts (the spindle, the window's bezel and trim). Black rubber where a
// part grips: the feet. The round window's ring is black glass (`blackGlass`, opaque and lit: it
// mirrors the room); clear glass over the displays (`tintMaterial` under a `lensMaterial`). The desk
// under it is charcoal wool felt. (`paint`, `shell`, `ribbed`, `mat` and `crimson` are the earlier
// machines', unused by v10.)
// They're lit (three's physical materials, through the scene's output pass: AgX, then sRGB).
//
// What must look exactly like itself is an image surface: it writes its own display values with
// alpha 0, and the output pass passes those through untouched (scene.js). The plate on the head's
// screen, the records' frames and labels are, and so is the key's lamp: lit through AgX, a bright red
// drifts toward salmon.
//
//   RED_ON, RED_OFF            the record lamp, lit and not (sRGB hex)
//   materials()                the shared lit materials: { paint, satin, graphite, rubber, ribbed,
//                              mat, shell, brushed, keys, blackGlass, polished, crimson, felt }
//   FINISHES                   the machine's colourways (v11), each { key, label, line, body, trim,
//                              keys, rail (sRGB hex numbers), ink (the keys' symbols, '#rrggbb'),
//                              swatch (the column as it renders, for the dock's swatch: the studio
//                              lifts anodised colours well over their hex) }
//   finishOf(key)              one of them (Silver for a key it doesn't know)
//   setFinish(key) → finish    recolours the shared materials: the column (brushed), the plinth, head
//                              and hub (graphite), the keys, the rail (satin)
//   setFlat(material, hex)     a flatMaterial's colour
//   exactShadedMaterial(map)   an image surface that takes the key light's shadow (the plate on its
//                              screen, a label): its texels exactly, darkened only where a shadow falls
//   flatMaterial(hex)          a surface exactly one colour
//   tintMaterial(k)            smoked glass's tint: what's behind it darkened to k (alpha kept)
//   lensMaterial(spec?)        clear glass over an image surface: only what it reflects, added (the
//                              colour under it stays exact); spec: its reflectance (1: plain glass)
//   tube, disc, cmUV           geometry: an open cylinder's wall, a disc facing down, uv in cm
//   contactShadow(…)           the soft dark a body leaves where it stands on a surface
import * as THREE from 'three'

const SHELL = 0xdddcd8
export const RED_ON = '#ff1f2e' // a true red, a hair toward crimson: never orange
export const RED_OFF = '#8e0f1a' // the same red, unlit
const PAINT = 0xcfccc6 // sRGB: a light warm grey powder coat
const ALUMINIUM = 0xd0d3d6 // sRGB: satin aluminium, clear anodised
const GRAPHITE = 0x4a4d52 // sRGB: graphite anodised
const BRUSHED = 0xcdd0d4 // sRGB: brushed aluminium, clear anodised
const RUBBER = 0x161617 // sRGB: black rubber
const CRIMSON = 0x8c1326 // sRGB: crimson anodised (a red a hair toward blue: never orange)
const FELT = 0x242322 // sRGB: dark charcoal wool, a hair warm (the map darkens it further, fibre by fibre)

let cache = null

// The machine's finishes (v11; David: "explore some color there. It doesn't just have to be white…
// some more tasteful buttons"): anodised aluminium in a few colourways, each a whole look: the column's
// brushed face, the plinth, the head and the hub behind the record (trim), the keys (turned metal) and
// the ink of their symbols, the rail. Never orange; the red is the record light's alone.
export const FINISHES = [
  { key: 'silver', label: 'Silver', line: 'Brushed aluminium, clear anodised, on graphite, with graphite keys.', body: BRUSHED, trim: GRAPHITE, keys: 0x3d4045, ink: '#d6d8dc', rail: ALUMINIUM, swatch: '#bcbdbf' },
  { key: 'graphite', label: 'Graphite', line: 'Dark grey anodised aluminium on black, with silver keys.', body: 0x3a3d42, trim: 0x1c1d20, keys: 0xd0d3d7, ink: '#2a2b2f', rail: 0xb9bcc0, swatch: '#44494f' },
  { key: 'cobalt', label: 'Cobalt', line: 'Deep blue anodised aluminium on blue-black, with silver keys.', body: 0x1c3060, trim: 0x1b1f29, keys: 0xd0d3d7, ink: '#2a2b2f', rail: 0xc4c8cd, swatch: '#184076' },
  { key: 'sage', label: 'Sage', line: 'Grey-green anodised aluminium on dark olive, with silver keys.', body: 0x76836f, trim: 0x272b26, keys: 0xd0d3d7, ink: '#2a2b2f', rail: 0xc4c8c4, swatch: '#868f80' },
  { key: 'oxblood', label: 'Oxblood', line: 'Deep wine-red anodised aluminium on black, with silver keys.', body: 0x4c1620, trim: 0x1c1718, keys: 0xd0d3d7, ink: '#2a2b2f', rail: 0xbfc2c6, swatch: '#5a1621' },
]
export const finishOf = (key) => FINISHES.find((f) => f.key === key) ?? FINISHES[0]
export function setFinish(key) {
  const f = finishOf(key)
  const M = materials()
  M.brushed.color.setHex(f.body)
  M.graphite.color.setHex(f.trim)
  M.keys.color.setHex(f.keys)
  M.satin.color.setHex(f.rail)
  return f
}

// a flat normal map: the keys' turned finish needs their uv's tangent frame, and nothing more
const FLAT_NORMAL = (() => {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1)
  t.needsUpdate = true
  return t
})()

function rng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth noise along n samples: random values every `step` samples, eased between (−1 … 1). */
function noise1(n, step, rnd, wrap = true) {
  const m = Math.ceil(n / step)
  const knots = Array.from({ length: m + 1 }, () => 2 * rnd() - 1)
  if (wrap) knots[m] = knots[0]
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const f = i / step
    const j = Math.floor(f)
    const u = f - j
    const e = u * u * (3 - 2 * u)
    out[i] = knots[j] + (knots[Math.min(m, j + 1)] - knots[j]) * e
  }
  return out
}

function dataTexture(data, w, h) {
  const t = new THREE.DataTexture(data, w, h)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 16
  t.needsUpdate = true
  return t
}

/** Bead-blasting: an even grain of tiny round dents, each its own size and depth (0.05–0.12 mm), so
 * evenly spread that from a hand's length it's one soft satin: the light on it is broad and smooth,
 * with no mottle. The normal map tilts into the dents; the roughness map is a hair rougher in the
 * deeper ones. It tiles every BLAST_CM (every blasted surface's uv is in cm: cmUV). */
export const BLAST_CM = 1.2
function blastMaps() {
  const N = 512
  const rnd = rng(0xb1a57)
  const h = new Float32Array(N * N)
  // the dents: soft round pits, about 2–5 texels across (0.05–0.12 mm), packed close
  for (let n = 0; n < 26000; n++) {
    const cx = rnd() * N
    const cy = rnd() * N
    const r = 1.1 + 1.6 * rnd() * rnd()
    const d = 0.55 + 0.45 * rnd()
    const R = Math.ceil(2.2 * r)
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const q = (dx * dx + dy * dy) / (r * r)
        if (q > 4.8) continue
        const x = (Math.floor(cx) + dx + N) % N
        const y = (Math.floor(cy) + dy + N) % N
        h[y * N + x] -= d * Math.exp(-q)
      }
    }
  }
  const nor = new Uint8Array(N * N * 4)
  const rough = new Uint8Array(N * N * 4)
  const S = 0.32 // the dents' slope
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const gx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * 0.5 * S
      const gy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * 0.5 * S
      const l = Math.hypot(gx, gy, 1)
      nor[i * 4] = Math.round(255 * (0.5 - (0.5 * gx) / l))
      nor[i * 4 + 1] = Math.round(255 * (0.5 - (0.5 * gy) / l))
      nor[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l))
      nor[i * 4 + 3] = 255
      const r = 0.44 + 0.04 * Math.min(1, -h[i])
      rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0, r)))
      rough[i * 4 + 3] = 255
    }
  }
  const normal = dataTexture(nor, N, N)
  const roughness = dataTexture(rough, N, N)
  for (const t of [normal, roughness]) t.repeat.set(1 / BLAST_CM, 1 / BLAST_CM)
  return { normal, roughness }
}

/** Powder coat's orange peel: soft round swells about a millimetre across, so shallow that only the
 * light running along a face shows them. It tiles every PEEL_CM. */
export const PEEL_CM = 1.6
function peelMaps() {
  const N = 256
  const rnd = rng(0x9ee1)
  const h = new Float32Array(N * N)
  for (let n = 0; n < 900; n++) {
    const cx = rnd() * N
    const cy = rnd() * N
    const r = 5 + 9 * rnd()
    const d = rnd() - 0.5
    const R = Math.ceil(2.5 * r)
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        const q = (dx * dx + dy * dy) / (r * r)
        if (q > 6) continue
        const x = (Math.floor(cx) + dx + N) % N
        const y = (Math.floor(cy) + dy + N) % N
        h[y * N + x] += d * Math.exp(-q)
      }
    }
  }
  const nor = new Uint8Array(N * N * 4)
  const S = 0.09
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const gx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * 0.5 * S
      const gy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * 0.5 * S
      const l = Math.hypot(gx, gy, 1)
      nor[i * 4] = Math.round(255 * (0.5 - (0.5 * gx) / l))
      nor[i * 4 + 1] = Math.round(255 * (0.5 - (0.5 * gy) / l))
      nor[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l))
      nor[i * 4 + 3] = 255
    }
  }
  const normal = dataTexture(nor, N, N)
  normal.repeat.set(1 / PEEL_CM, 1 / PEEL_CM)
  return { normal }
}

/** Brushed aluminium: fine streaks running along v (the brush's strokes), each its own width and depth,
 * fading in and out along its length, so the metal's light runs across them in a soft band, as a real
 * brushed panel's does. The normal map tilts across the streaks only; the roughness map is a hair
 * rougher in the deeper ones. It tiles every BRUSH_CM across and BRUSH_LEN along (uv in cm). */
export const BRUSH_CM = 2.4
export const BRUSH_LEN = 9
function brushMaps() {
  const W = 1024
  const H = 64
  const rnd = rng(0xb7a5)
  const h = new Float32Array(W * H)
  for (let n = 0; n < 2600; n++) {
    const x = rnd() * W
    const w = 0.55 + 2.6 * rnd() ** 2 // texels across (0.013–0.075 mm)
    const d = (rnd() - 0.5) * (0.5 + rnd())
    const y0 = rnd() * H
    const len = H * (0.25 + 1.1 * rnd())
    const R = Math.ceil(2 * w)
    for (let dy = 0; dy < len; dy++) {
      const y = Math.floor(y0 + dy) % H
      const fade = Math.sin((Math.PI * (dy + 0.5)) / len)
      for (let dx = -R; dx <= R; dx++) {
        const xx = (((Math.floor(x) + dx) % W) + W) % W
        h[y * W + xx] += d * fade * Math.exp(-(dx * dx) / (w * w))
      }
    }
  }
  const nor = new Uint8Array(W * H * 4)
  const rough = new Uint8Array(W * H * 4)
  const S = 0.5
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const gx = (h[y * W + ((x + 1) % W)] - h[y * W + ((x + W - 1) % W)]) * 0.5 * S
      const l = Math.hypot(gx, 1)
      nor[i * 4] = Math.round(255 * (0.5 - (0.5 * gx) / l))
      nor[i * 4 + 1] = 128
      nor[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l))
      nor[i * 4 + 3] = 255
      const r = 0.3 + 0.06 * Math.tanh(1.5 * Math.abs(h[i]))
      rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = Math.round(255 * r)
      rough[i * 4 + 3] = 255
    }
  }
  const normal = dataTexture(nor, W, H)
  const roughness = dataTexture(rough, W, H)
  for (const t of [normal, roughness]) t.repeat.set(1 / BRUSH_CM, 1 / BRUSH_LEN)
  return { normal, roughness }
}

/** Fine ribs across u (a moulded rubber band's grip, a mat's rings): RIB_CM apart, each a soft round
 * ridge. */
export const RIB_CM = 0.12
function ribMaps() {
  const N = 64
  const nor = new Uint8Array(N * 4 * 4)
  for (let x = 0; x < N; x++) {
    const a = (2 * Math.PI * x) / N
    const g = 0.55 * Math.sin(a) // the ridge's slope across it
    const l = Math.hypot(g, 1)
    for (let y = 0; y < 4; y++) {
      const i = (y * N + x) * 4
      nor[i] = Math.round(255 * (0.5 - (0.5 * g) / l))
      nor[i + 1] = 128
      nor[i + 2] = Math.round(255 * (0.5 + 0.5 / l))
      nor[i + 3] = 255
    }
  }
  const normal = dataTexture(nor, N, 4)
  normal.repeat.set(1 / RIB_CM, 1)
  return { normal }
}

/** Wool felt, charcoal: short fibres every way, a few lighter or darker than the rest, raised over a
 * matted base. The colour map is the fibres' tone (it multiplies the felt's colour), the normal map
 * their relief. It tiles every FELT_CM. */
export const FELT_CM = 4
function feltMaps() {
  const N = 1024
  const rnd = rng(0xfe17)
  const h = new Float32Array(N * N)
  const tone = new Float32Array(N * N).fill(1)
  const lay = (x, y, a, v) => {
    const ix = ((Math.floor(x) % N) + N) % N
    const iy = ((Math.floor(y) % N) + N) % N
    const i = iy * N + ix
    h[i] = Math.max(h[i], a)
    tone[i] = tone[i] * 0.6 + v * 0.4
  }
  for (let n = 0; n < 60000; n++) {
    let x = rnd() * N
    let y = rnd() * N
    let a = rnd() * Math.PI * 2
    const len = 10 + 28 * rnd() // 0.04–0.15 cm
    const bend = (rnd() - 0.5) * 0.12
    const v = 0.72 + 0.56 * rnd() ** 1.6 // its tone: most a little darker, a few light
    const top = 0.4 + 0.6 * rnd()
    for (let j = 0; j < len; j++) {
      lay(x, y, top * Math.sin((Math.PI * (j + 0.5)) / len), v)
      x += Math.cos(a)
      y += Math.sin(a)
      a += bend
    }
  }
  const nor = new Uint8Array(N * N * 4)
  const col = new Uint8Array(N * N * 4)
  const S = 1.4
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const gx = (h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)]) * 0.5 * S
      const gy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * 0.5 * S
      const l = Math.hypot(gx, gy, 1)
      nor[i * 4] = Math.round(255 * (0.5 - (0.5 * gx) / l))
      nor[i * 4 + 1] = Math.round(255 * (0.5 - (0.5 * gy) / l))
      nor[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l))
      nor[i * 4 + 3] = 255
      const t = Math.min(1, 0.78 * tone[i] * (0.82 + 0.18 * h[i]))
      col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = Math.round(255 * t)
      col[i * 4 + 3] = 255
    }
  }
  const normal = dataTexture(nor, N, N)
  const map = dataTexture(col, N, N)
  map.colorSpace = THREE.SRGBColorSpace
  for (const t of [normal, map]) t.repeat.set(1 / FELT_CM, 1 / FELT_CM)
  return { normal, map }
}

export function materials() {
  if (cache) return cache
  const blast = blastMaps()
  const peel = peelMaps()
  const rib = ribMaps()
  const felt = feltMaps()
  const brush = brushMaps()
  const ribs = (repeatV = 1) => {
    const t = rib.normal.clone()
    t.repeat.set(1 / RIB_CM, repeatV)
    t.needsUpdate = true
    return t
  }
  cache = {
    // the body: powder coat, a dielectric, so the key light shows its colour; its peel only in the
    // light that runs along a face
    paint: new THREE.MeshPhysicalMaterial({ color: PAINT, roughness: 0.5, metalness: 0, normalMap: peel.normal, normalScale: new THREE.Vector2(0.6, 0.6) }),
    // machined parts: bead-blasted, clear anodised, a soft sheen and no mirror
    satin: new THREE.MeshPhysicalMaterial({ color: ALUMINIUM, metalness: 1, roughness: 0.4, normalMap: blast.normal, normalScale: new THREE.Vector2(0.22, 0.22) }),
    graphite: new THREE.MeshPhysicalMaterial({ color: GRAPHITE, metalness: 1, roughness: 0.44, normalMap: blast.normal, normalScale: new THREE.Vector2(0.22, 0.22) }),
    // black rubber: the feet; ribbed round the platter's rim; ringed on its mat
    rubber: new THREE.MeshPhysicalMaterial({ color: RUBBER, roughness: 0.86, metalness: 0, specularIntensity: 0.5 }),
    ribbed: new THREE.MeshPhysicalMaterial({ color: RUBBER, roughness: 0.8, metalness: 0, specularIntensity: 0.55, normalMap: ribs(), normalScale: new THREE.Vector2(0.8, 0.8) }),
    mat: new THREE.MeshPhysicalMaterial({ color: 0x111112, roughness: 0.82, metalness: 0, specularIntensity: 0.5, normalMap: ribs(), normalScale: new THREE.Vector2(0.45, 0.45) }),
    // the column's shell: a satin white plastic, cool, its fine texture only in the light that runs
    // along a face (no clearcoat: a lacquered shine read cheap)
    shell: new THREE.MeshPhysicalMaterial({ color: SHELL, roughness: 0.46, metalness: 0, normalMap: peel.normal, normalScale: new THREE.Vector2(0.3, 0.3) }),
    // the column (v10): brushed aluminium, its strokes running up it, so its light lies across it in a
    // soft band (anisotropy across the strokes: three stretches the highlight along the tangent, u)
    brushed: new THREE.MeshPhysicalMaterial({
      color: BRUSHED,
      metalness: 1,
      roughness: 1,
      roughnessMap: brush.roughness,
      normalMap: brush.normal,
      normalScale: new THREE.Vector2(0.16, 0.16),
      anisotropy: 0.72,
      anisotropyRotation: 0,
    }),
    // the keys (v11): turned metal, its fine rings round the middle, so its light lies across them in a
    // streak from the middle out (anisotropy along the radius, the lathe's v: a quarter turn from u)
    keys: new THREE.MeshPhysicalMaterial({ color: FINISHES[0].keys, metalness: 1, roughness: 0.4, normalMap: FLAT_NORMAL, anisotropy: 0.65, anisotropyRotation: Math.PI / 2 }),
    // the round window's ring: black glass, polished, so the room's lights lie in it sharp
    blackGlass: new THREE.MeshPhysicalMaterial({ color: 0x040405, metalness: 0, roughness: 0.04, specularIntensity: 1 }),
    // small turned parts: polished
    polished: new THREE.MeshPhysicalMaterial({ color: 0xe4e6e8, metalness: 1, roughness: 0.14 }),
    // the record key: anodised crimson
    crimson: new THREE.MeshPhysicalMaterial({ color: CRIMSON, metalness: 1, roughness: 0.38, normalMap: blast.normal, normalScale: new THREE.Vector2(0.2, 0.2) }),
    // charcoal wool felt: the desk. Wool scatters its light into its fibres and hardly mirrors any: a
    // plain dielectric's 4% (F0 0.04, spread wide at roughness 1) lit it as much as its colour did, so
    // the felt read mid-grey however dark it was; at a fifth of that, its colour is what you see
    felt: new THREE.MeshPhysicalMaterial({ color: FELT, map: felt.map, normalMap: felt.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 1, metalness: 0, specularIntensity: 0.2 }),
  }
  return cache
}

const IMAGE_VS = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const FLAT_FS = /* glsl */ `
precision highp float;
precision highp int;
uniform vec3 uColour;
out vec4 fragColor;
void main() {
  fragColor = vec4(uColour, 0.0);
}
`

const srgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

/** A flatMaterial's colour, now `hex` (sRGB). */
export function setFlat(m, hex) {
  m.uniforms.uColour.value.set(...srgbOf(hex))
}

/** A surface exactly `hex` (sRGB), whatever lights it. */
export function flatMaterial(hex) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: IMAGE_VS,
    fragmentShader: FLAT_FS,
    uniforms: { uColour: { value: new THREE.Vector3(...srgbOf(hex)) } },
  })
}

/** Smoked glass's tint: whatever lies behind it, darkened to `k` (alpha left alone, so an image
 * surface under it is still passed through). Lay a lensMaterial over it for the glass's reflection. */
export function tintMaterial(k) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: IMAGE_VS,
    fragmentShader: FLAT_FS,
    uniforms: { uColour: { value: new THREE.Vector3(k, k, k) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  })
}

/** Clear glass over an image surface (the record light's lens): it adds only the light it reflects,
 * and leaves alpha alone, so what's under it is still passed through exactly. */
export function lensMaterial(spec = 1) {
  return new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    metalness: 0,
    roughness: 0.06,
    specularIntensity: spec,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  })
}

// The pieces of three's shadow lookup an image surface needs (ShaderLib.shadow's): its vertex finds
// where it is in the key light's map, its fragment reads the mask (1 lit … 0 in full shadow; the
// Writer's soft shadows, softShadows.js).
export const SHADOW_VS_PARS = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
`
export const SHADOW_VS_MAIN = /* glsl */ `
  #include <defaultnormal_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
`
export const SHADOW_FS_PARS = /* glsl */ `
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
`

const SHADED_VS = /* glsl */ `
${SHADOW_VS_PARS}
out vec2 vUv;
void main() {
  vUv = uv;
  vec3 objectNormal = normal;
  vec3 transformed = position;
  ${SHADOW_VS_MAIN}
}
`
const SHADED_FS = /* glsl */ `
precision highp sampler2D;
${SHADOW_FS_PARS}
uniform sampler2D uMap;
uniform float uShade;
in vec2 vUv;
out vec4 fragColor; // (a GLSL3 ShaderMaterial declares its own output: three defines none)
void main() {
  vec3 c = texture(uMap, vUv).rgb;
  fragColor = vec4(c * (1.0 - uShade * (1.0 - getShadowMask())), 0.0);
}
`

/** An image surface that takes the key light's shadow: `map` exactly (display values), darkened by
 * `shade` (a share of it) where a shadow falls, as a print would be under the edge that shades it. */
export function exactShadedMaterial(map, shade = 0.55) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    lights: true,
    vertexShader: SHADED_VS,
    fragmentShader: SHADED_FS,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, { uMap: { value: null }, uShade: { value: shade } }]),
  })
  m.uniforms.uMap.value = map // (merge clones textures: set it after)
  return m
}

/** A tube (three's CylinderGeometry, open or closed) whose uv is in cm: round it, and along it. */
export function tube(r0, r1, h, segs, open = true, start = 0, length = Math.PI * 2) {
  return cmUV(new THREE.CylinderGeometry(r0, r1, h, segs, 1, open, start, length), Math.max(r0, r1) * length, h)
}

/** A disc (three's CircleGeometry) whose uv is in cm. */
export function disc(r, segs) {
  return cmUV(new THREE.CircleGeometry(r, segs), 2 * r)
}

/** Scale a geometry's uv by (sx, sy): cylinders and lathes come in 0…1, the grain maps want cm. */
export function cmUV(geometry, sx, sy = sx) {
  const uv = geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy)
  uv.needsUpdate = true
  return geometry
}

// A contact shadow: where a thing stands on a surface, the light from the room can't get in under its
// edge, so the surface darkens right at its foot and lightens within a finger's width. A flat decal on
// the surface round the thing's footprint (a rounded rectangle: w × d, corners r, centred on its
// origin), darkest at the edge and gone `soft` cm out. Not lit, nothing picks it (raycast: none).
const CONTACT_VS = /* glsl */ `
out vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const CONTACT_FS = /* glsl */ `
uniform vec2 uHalf;
uniform float uR;
uniform float uSoft;
uniform float uStrength;
in vec2 vP;
out vec4 fragColor;
void main() {
  vec2 q = abs(vP) - uHalf + uR;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR; // outside the footprint: > 0
  float u = clamp(d / uSoft, 0.0, 1.0);
  float a = uStrength * (1.0 - u) * (1.0 - u) * step(-0.02, d);
  fragColor = vec4(0.0, 0.0, 0.0, a);
}
`
export function contactShadow({ w, d, r = 0, soft = 0.8, strength = 0.5, sides = [true, true] }) {
  // (sides: whether it spreads past the footprint along x and along z; not where the surface ends
  // there, as the rail's front and back under the block, or it would hang in the air)
  const g = new THREE.PlaneGeometry(w + (sides[0] ? 2 * soft : 0), d + (sides[1] ? 2 * soft : 0)).rotateX(-Math.PI / 2)
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: CONTACT_VS,
    fragmentShader: CONTACT_FS,
    uniforms: { uHalf: { value: new THREE.Vector2(w / 2, d / 2) }, uR: { value: Math.min(r, w / 2, d / 2) }, uSoft: { value: soft }, uStrength: { value: strength } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.raycast = () => {}
  mesh.name = 'contact'
  mesh.userData.strength = strength
  return mesh
}
