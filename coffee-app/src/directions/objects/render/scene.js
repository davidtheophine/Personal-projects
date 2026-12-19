// The studio: every object Ondo shows, modelled in three.js with real materials, lit by softboxes, standing on a
// white ground with a tight contact shadow and a faint wide one. render.mjs drives it (puppeteer) and saves PNGs @2x.
// Units are centimetres. Nothing here ships: it only makes the pictures in ../assets.
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { HorizontalBlurShader } from "three/addons/shaders/HorizontalBlurShader.js"
import { VerticalBlurShader } from "three/addons/shaders/VerticalBlurShader.js"

const SS = 2 // supersampling before the downscale
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.toneMapping = THREE.NeutralToneMapping
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.setPixelRatio(1)
document.body.appendChild(renderer.domElement)

// ---------- deterministic noise ----------
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const reseed = (s) => (seed = s)

// ---------- the studio light: softboxes in a dark room, baked to an environment ----------
function studioEnv() {
  const env = new THREE.Scene()
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(200, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      // a dark room, a white sweep under the object (the floor bounces light back up)
      fragmentShader:
        "varying vec3 p; void main(){ float y = normalize(p).y; float floorL = smoothstep(0.05, -0.35, y) * 0.55; float wall = 0.035 + 0.05 * smoothstep(0.0, 0.8, y); gl_FragColor = vec4(vec3(wall + floorL), 1.); }",
    }),
  )
  env.add(room)
  const box = (w, h, pos, intensity) => {
    // a softbox: brightest in its middle, falling off to its edges (so flat faces get a gradient, not a slab)
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { k: { value: intensity } },
        vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "uniform float k; varying vec2 u; void main(){ vec2 d = abs(u - .5) * 2.; float f = (1. - smoothstep(.55, 1., d.x)) * (1. - smoothstep(.75, 1., d.y)); gl_FragColor = vec4(vec3(k * (.25 + .75 * f)), 1.); }",
      }),
    )
    m.position.set(...pos)
    m.lookAt(0, 20, 0)
    env.add(m)
  }
  box(110, 110, [0, 150, 20], 2.6) // overhead
  box(40, 140, [-130, 40, 70], 5.0) // key strip, front left
  box(26, 140, [120, 50, -60], 3.2) // rim strip, back right
  box(160, 40, [10, 10, 170], 1.4) // low front fill
  box(90, 26, [-20, 90, 150], 3.0) // a high front strip: the line of light along a face looking at you
  const pmrem = new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(env, 0.0, 1, 400).texture
  pmrem.dispose()
  return tex
}
const ENV = studioEnv()

// ---------- textures ----------
function noiseNormal(size, scale, strength, octaves = 3) {
  // value noise height field → normal map
  const h = new Float32Array(size * size)
  for (let o = 0; o < octaves; o++) {
    const cells = scale * 2 ** o
    const g = Array.from({ length: (cells + 1) * (cells + 1) }, () => rnd())
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, fy = (y / size) * cells
        const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
        const at = (i, j) => g[(j % cells) * (cells + 1) + (i % cells)]
        const v = at(ix, iy) * (1 - sx) * (1 - sy) + at(ix + 1, iy) * sx * (1 - sy) + at(ix, iy + 1) * (1 - sx) * sy + at(ix + 1, iy + 1) * sx * sy
        h[y * size + x] += v / 2 ** o
      }
  }
  const c = document.createElement("canvas")
  c.width = c.height = size
  const ctx = c.getContext("2d")
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const l = h[y * size + ((x - 1 + size) % size)], r = h[y * size + ((x + 1) % size)]
      const u = h[((y - 1 + size) % size) * size + x], d = h[((y + 1) % size) * size + x]
      let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1
      const len = Math.hypot(nx, ny, nz)
      const i = (y * size + x) * 4
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255
      img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
reseed(11)
const POWDER_N = noiseNormal(512, 128, 1.6, 2)
reseed(23)
const PAPER_N = noiseNormal(512, 10, 3.0, 4)
reseed(31)
const BEAN_N = noiseNormal(256, 8, 4, 3)

/** turned aluminium: the brushing runs round the centre (anisotropy direction tangential, for a cap's planar UVs) */
function turnedMap(size = 256) {
  const c = document.createElement("canvas")
  c.width = c.height = size
  const x = c.getContext("2d")
  const img = x.createImageData(size, size)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const dx = i / size - 0.5, dy = j / size - 0.5, l = Math.hypot(dx, dy) || 1
      const k = (j * size + i) * 4
      img.data[k] = (-dy / l * 0.5 + 0.5) * 255
      img.data[k + 1] = (dx / l * 0.5 + 0.5) * 255
      img.data[k + 2] = 255
      img.data[k + 3] = 255
    }
  x.putImageData(img, 0, 0)
  return new THREE.CanvasTexture(c)
}
const TURNED = turnedMap()
const turned = () => new THREE.MeshPhysicalMaterial({ color: 0xdadcdf, roughness: 0.26, metalness: 1, anisotropy: 0.9, anisotropyMap: TURNED, envMap: ENV })

// ---------- materials ----------
const mat = {
  powder: () => new THREE.MeshPhysicalMaterial({ color: 0x1a1b1d, roughness: 0.5, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.45, normalMap: POWDER_N, normalScale: new THREE.Vector2(0.12, 0.12), envMap: ENV }),
  alu: () => new THREE.MeshPhysicalMaterial({ color: 0xd9dbde, roughness: 0.3, metalness: 1, anisotropy: 0.5, normalMap: POWDER_N, normalScale: new THREE.Vector2(0.08, 0.08), envMap: ENV }),
  smoked: () => new THREE.MeshPhysicalMaterial({ color: 0x8c8d92, transmission: 1, roughness: 0.05, thickness: 0.3, ior: 1.5, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: 1.2 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.02, thickness: 0.3, ior: 1.5, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: 1.3, depthWrite: false }),
  water: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.0, thickness: 5, ior: 1.33, attenuationColor: new THREE.Color(0xa6d6ee), attenuationDistance: 11, envMap: ENV, envMapIntensity: 1.1 }),
  coffee: () => new THREE.MeshPhysicalMaterial({ color: 0x341609, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMap: ENV }),
  ceramic: () => new THREE.MeshPhysicalMaterial({ color: 0xf1f1f1, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06, envMap: ENV }),
  ledOff: () => new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.25, clearcoat: 1, envMap: ENV }),
  ledOn: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1dbf63).multiplyScalar(1.6), toneMapped: false }),
  bean: () => new THREE.MeshPhysicalMaterial({ color: 0x6a3d22, roughness: 0.55, normalMap: BEAN_N, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 0.25, clearcoatRoughness: 0.5, envMap: ENV }),
}
const glassy = (m) => ((m.userData.glass = true), m)

// ---------- geometry helpers ----------
const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)
const rbox = (w, h, d, r, seg = 6) => new RoundedBoxGeometry(w, h, d, seg, r)
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  return o
}

/** a coffee bean, about 1.1 cm long: an ellipsoid with a flat side and an S crease */
function beanGeometry() {
  const g = new THREE.SphereGeometry(0.5, 32, 24)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let x = v.x * 0.78, y = v.y * 1.12, z = v.z * 0.62
    if (z > 0) z *= 0.45 // the flat side
    // the crease: a groove along the flat side, a gentle S
    const cx = 0.06 * Math.sin(y * 4.2)
    const d = Math.abs(x - cx)
    if (z > 0) z -= 0.14 * Math.exp(-(d * d) / 0.004) * (1 - Math.abs(y) / 0.62)
    p.setXYZ(i, x, y, z)
  }
  g.computeVertexNormals()
  return g
}
const BEAN = beanGeometry()

// ---------- the label print (each roaster's own) ----------
function wrapLines(ctx, text, maxW) {
  const words = text.split(" ")
  const lines = []
  let line = ""
  for (const w of words) {
    const t = line ? line + " " + w : w
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = t
  }
  if (line) lines.push(line)
  return lines
}
function labelTexture(bag) {
  const W = 1200, H = 1900
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const x = c.getContext("2d")
  x.fillStyle = "#f6f6f5"
  x.fillRect(0, 0, W, H)
  // the printed panel, in the roaster's colour
  const L = 70, T = 470, R = W - 70, B = H - 90
  x.fillStyle = bag.label
  x.beginPath()
  x.roundRect(L, T, R - L, B - T, 34)
  x.fill()
  x.fillStyle = bag.ink
  x.strokeStyle = bag.ink
  const cx = W / 2
  if (bag.id === "geisha") {
    x.textAlign = "center"
    x.font = '400 78px "Instrument Serif"'
    x.fillText("Kite Hill Coffee", cx, T + 130)
    // jasmine: five round petals
    const fy = T + 420
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2
      x.beginPath()
      x.arc(cx + Math.cos(a) * 92, fy + Math.sin(a) * 92, 82, 0, Math.PI * 2)
      x.fill()
    }
    x.fillStyle = bag.label
    x.beginPath()
    x.arc(cx, fy, 34, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = bag.ink
    x.font = '400 250px "Instrument Serif"'
    x.fillText("Geisha", cx, T + 850)
    x.font = '400 54px "Inter"'
    x.fillText("Finca Las Nubes · Panama", cx, T + 960)
    x.fillText("Washed · 1,750 m", cx, T + 1030)
    x.font = '500 50px "Inter"'
    x.fillText("200 g", cx, B - 70)
  } else if (bag.id === "hambela") {
    x.textAlign = "left"
    x.font = '800 66px "Archivo"'
    x.fontStretch = "expanded"
    x.fillText("NORTHLINE", L + 70, T + 130)
    x.font = '400 54px "Archivo"'
    x.fillText("Roasters", L + 70, T + 200)
    // berries: overlapping circles
    x.globalAlpha = 1
    const berries = [[0, 0, 120], [150, -60, 96], [120, 110, 104], [-40, 160, 80], [260, 60, 70]]
    for (const [dx, dy, r] of berries) {
      x.beginPath()
      x.arc(L + 330 + dx, T + 520 + dy, r, 0, Math.PI * 2)
      x.lineWidth = 16
      x.stroke()
    }
    x.font = '800 150px "Archivo"'
    const lines = ["Hambela", "Natural"]
    lines.forEach((l, i) => x.fillText(l, L + 70, T + 920 + i * 150))
    x.font = '400 52px "Archivo"'
    x.fillText("Guji, Ethiopia · 2,100 m", L + 70, B - 140)
    x.fillText("250 g", L + 70, B - 70)
  } else {
    x.textAlign = "left"
    x.font = '700 70px "Bricolage Grotesque"'
    x.fillText("Low Tide Coffee", L + 70, T + 130)
    // hibiscus: a wide five-petal star, its points rounded
    const sx = R - 260, sy = T + 380
    x.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2
      const r = i % 2 ? 92 : 178
      x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r)
    }
    x.closePath()
    x.lineJoin = "round"
    x.lineWidth = 34
    x.fill()
    x.stroke()
    x.fillStyle = bag.label
    x.beginPath()
    x.arc(sx, sy, 24, 0, Math.PI * 2)
    x.fill()
    x.fillStyle = bag.ink
    x.font = '700 138px "Bricolage Grotesque"'
    const lines = wrapLines(x, "Pink Bourbon Thermal Shock", R - L - 140)
    lines.forEach((l, i) => x.fillText(l, L + 70, T + 760 + i * 138))
    x.font = '500 52px "Bricolage Grotesque"'
    x.fillText("Huila, Colombia · Anaerobic", L + 70, B - 140)
    x.fillText("150 g", L + 70, B - 70)
  }
  // a faint print grain
  x.globalAlpha = 0.05
  reseed(99)
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = rnd() > 0.5 ? "#000" : "#fff"
    x.fillRect(rnd() * W, rnd() * H, 2, 2)
  }
  x.globalAlpha = 1
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ---------- objects ----------
const BAGS = {
  geisha: { id: "geisha", label: "#F2D649", ink: "#141414" },
  hambela: { id: "hambela", label: "#4B3FD9", ink: "#FFFFFF" },
  pink: { id: "pink", label: "#F0468C", ink: "#141414" },
}

/** a flat-bottom paper bag, its top pinched into a crimped seal, the front printed */
function bag(id) {
  const b = BAGS[id]
  const W = 12, H = 19, D = 7
  const g = new THREE.BoxGeometry(W, H, D, 40, 60, 24)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  const ss = (a, bb, t) => {
    const k = Math.min(1, Math.max(0, (t - a) / (bb - a)))
    return k * k * (3 - 2 * k)
  }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const ty = (v.y + H / 2) / H // 0 bottom → 1 top
    const ux = v.x / (W / 2)
    // the gusset closes into the seal over the top quarter
    const close = ss(0.66, 0.9, ty)
    let z = v.z * (1 - close * 0.965)
    // pillowing: the faces bulge in the middle, less at the seams
    const bulge = (1 - ux * ux) * Math.sin(Math.min(1, ty / 0.85) * Math.PI) * 0.55 * (1 - close)
    z += Math.sign(v.z) * bulge
    let x = v.x * (1 - 0.035 * close) * (1 + 0.025 * Math.sin(ty * Math.PI))
    // the side gussets fold in a little where the top closes
    x -= Math.sign(v.x) * close * 0.35 * (1 - Math.abs(v.z) / (D / 2))
    p.setXYZ(i, x, v.y + H / 2, z)
  }
  g.computeVertexNormals()
  const paper = () =>
    new THREE.MeshPhysicalMaterial({ color: 0xf4f4f3, roughness: 0.9, normalMap: PAPER_N, normalScale: new THREE.Vector2(0.55, 0.55), sheen: 0.3, sheenRoughness: 0.8, envMap: ENV })
  const front = paper()
  front.map = labelTexture(b)
  front.color.set(0xffffff)
  const mats = [paper(), paper(), paper(), paper(), front, paper()]
  const group = new THREE.Group()
  group.add(new THREE.Mesh(g, mats))
  // the crimped seal along the top
  const sealN = (() => {
    const c = document.createElement("canvas")
    c.width = 256
    c.height = 16
    const x = c.getContext("2d")
    for (let i = 0; i < 256; i++) {
      const s = Math.sin(i * 0.9)
      x.fillStyle = `rgb(${128 + s * 90},128,230)`
      x.fillRect(i, 0, 1, 16)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = THREE.RepeatWrapping
    return t
  })()
  const seal = mesh(rbox(W * 0.968, 1.4, 0.32, 0.12, 2), new THREE.MeshPhysicalMaterial({ color: 0xf2f2f1, roughness: 0.85, normalMap: sealN, normalScale: new THREE.Vector2(1, 1), envMap: ENV }), 0, H + 0.35, 0)
  group.add(seal)
  return { group, box: new THREE.Box3(new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W / 2, H + 1.1, D / 2)) }
}

/** the carafe: glass, flat base, a black loop handle; coffee to the cups (8 cups ≈ 1.2 L) */
function carafe(cups = 0, opts = {}) {
  const group = new THREE.Group()
  const outer = [[0, 0], [1.5, 0], [3, 0], [4.4, 0], [5.3, 0], [5.75, 0.35], [5.9, 1.2], [5.9, 9.5], [5.6, 12.2], [4.4, 14.6], [4.25, 15.6], [4.5, 16.6], [4.62, 16.8]]
  const innerWall = outer.slice(5).map(([r, y]) => [r - 0.28, Math.max(0.75, y)]).reverse()
  const prof = [...outer, ...innerWall, [5.2, 0.5], [4.4, 0.45], [3, 0.45], [1.5, 0.45], [0, 0.45]]
  group.add(mesh(lathe(prof, 128), glassy(mat.glass())))
  // handle: a flat black loop on the right
  const handle = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.55, 20, 64, Math.PI * 1.05), mat.powder())
  handle.rotation.z = -Math.PI / 2 - 0.02
  handle.scale.set(1, 1.25, 1)
  handle.position.set(5.6, 9.6, 0)
  group.add(handle)
  if (cups > 0) {
    const level = 0.55 + (cups / 8) * 10.4
    const r = (y) => {
      // inner radius at y
      for (let i = 1; i < outer.length; i++) {
        const [r0, y0] = outer[i - 1], [r1, y1] = outer[i]
        if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) - 0.3
      }
      return 4
    }
    const pts = [[0, 0.55]]
    for (let y = 0.55; y < level; y += 0.4) pts.push([r(y), y])
    pts.push([r(level), level], [0, level])
    group.add(mesh(lathe(pts, 96), mat.coffee()))
  }
  if (opts.markLevel) group.userData.level = 0.55 + (cups / 8) * 10.4
  return { group, box: new THREE.Box3(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(9.8, 16.8, 6)) }
}

/** the machine: base, column, smoked hopper, clear tank behind, brew head over the carafe, one round control */
function machine({ water = 1.1, beans = 96, cups = 0, ring = 0 } = {}) {
  const group = new THREE.Group()
  const anchors = {}
  const ink = mat.powder()
  const alu = mat.alu()
  // base plinth
  group.add(mesh(rbox(19, 1.8, 30, 0.85), alu, 0, 0.9, 0))
  // column (front face at z = 3)
  group.add(mesh(rbox(15, 36, 10, 2.4), ink, 0, 1.8 + 18, -2))
  // water tank behind the column, clear, wider than it so you see the water from either side (1.5 L)
  const tw = 17.2, th = 20, td = 7.4, ty0 = 12.5, tz = -10.9
  group.add(mesh(rbox(tw, th, td, 1.1, 4), glassy(mat.glass()), 0, ty0 + th / 2, tz))
  const wh = (water / 1.5) * (th - 1.2)
  if (wh > 0.05) {
    const w = mesh(rbox(tw - 0.6, wh, td - 0.6, 0.7, 4), glassy(mat.water()), 0, ty0 + 0.35 + wh / 2, tz)
    w.renderOrder = 2 // drawn over the tank's glass (a transmissive surface paints over what it doesn't see)
    group.add(w)
  }
  group.add(mesh(rbox(tw + 0.2, 0.9, td + 0.2, 0.4, 3), alu, 0, ty0 + th + 0.45, tz)) // its lid
  anchors.tank = new THREE.Vector3(tw / 2, ty0 + Math.max(1.5, wh), tz)
  anchors.tankTop = new THREE.Vector3(tw / 2, ty0 + th, tz)
  // hopper on top: smoked glass, an aluminium lid, the beans inside (300 g full)
  const hy = 37.8, hr = 5.8, hh = 8.6
  const hop = [[hr - 0.25, 0], [hr, 0], [hr, hh], [hr - 0.25, hh], [hr - 0.25, 0.3]]
  group.add(mesh(lathe(hop, 96), glassy(mat.smoked()), 0, hy, -2))
  group.add(mesh(new THREE.CylinderGeometry(hr + 0.15, hr + 0.15, 1.1, 96), [alu, turned(), alu], 0, hy + hh + 0.55, -2))
  group.add(mesh(new THREE.CylinderGeometry(hr - 0.3, hr - 0.3, 0.4, 64), ink, 0, hy + 0.2, -2))
  const bh = Math.max(0.6, (beans / 300) * (hh - 0.8))
  reseed(5)
  const count = Math.round(bh * 150)
  const inst = new THREE.InstancedMesh(BEAN, mat.bean(), count)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (hr - 0.75)
    const y = hy + 0.6 + rnd() * bh + 0.25 * (1 - rr / hr)
    e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)
    q.setFromEuler(e)
    m4.compose(new THREE.Vector3(Math.cos(a) * rr, y, -2 + Math.sin(a) * rr), q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.95 + rnd() * 0.15))
    inst.setMatrixAt(i, m4)
  }
  group.add(inst)
  anchors.hopper = new THREE.Vector3(hr, hy + bh, -2)
  anchors.hopperTop = new THREE.Vector3(hr, hy + hh + 1.1, -2)
  // brew head arm over the carafe
  group.add(mesh(rbox(13, 5, 12, 2.0), ink, 0, 24.6, 3.2))
  group.add(mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.3, 48), alu, 0, 22.0, 6.8)) // shower outlet
  // the one control: a turned aluminium knob in a thin ring, on the column's face
  const cy = 31.4, cz = 3
  const knob = mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.3, 96), alu, 0, cy, cz + 0.65)
  knob.rotation.x = Math.PI / 2
  group.add(knob)
  const knobFace = mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.06, 96), turned(), 0, cy, cz + 1.31)
  knobFace.rotation.x = Math.PI / 2
  group.add(knobFace)
  const ringR = 3.2
  const ringMesh = mesh(new THREE.TorusGeometry(ringR, 0.13, 16, 160), mat.ledOff(), 0, cy, cz + 0.02)
  group.add(ringMesh)
  if (ring > 0) {
    const lit = mesh(new THREE.TorusGeometry(ringR, 0.14, 16, 160, Math.PI * 2 * ring), mat.ledOn(), 0, cy, cz + 0.05)
    lit.rotation.z = -Math.PI / 2
    lit.scale.x = -1
    group.add(lit)
  }
  anchors.ring = { c: new THREE.Vector3(0, cy, cz + 0.05), r: ringR }
  anchors.knob = new THREE.Vector3(0, cy, cz + 1.3)
  // carafe on the base, under the head
  const cf = carafe(cups)
  cf.group.position.set(0, 1.8, 7.6)
  cf.group.rotation.y = -0.35
  group.add(cf.group)
  anchors.carafe = new THREE.Vector3(6, 1.8 + 6, 7.6)
  return { group, anchors, box: new THREE.Box3(new THREE.Vector3(-9.5, 0, -15), new THREE.Vector3(9.5, 49, 15)) }
}

/** the hopper alone: smoked glass, turned lid, beans to a level */
function hopperObj() {
  const group = new THREE.Group()
  const hr = 5.8, hh = 8.6
  group.add(mesh(lathe([[hr - 0.25, 0], [hr, 0], [hr, hh], [hr - 0.25, hh], [hr - 0.25, 0.3]], 96), glassy(mat.smoked()), 0, 0.6, 0))
  group.add(mesh(new THREE.CylinderGeometry(hr + 0.15, hr + 0.15, 1.1, 96), [mat.alu(), turned(), mat.alu()], 0, 0.6 + hh + 0.55, 0))
  group.add(mesh(new THREE.CylinderGeometry(hr + 0.1, hr + 0.1, 0.6, 96), mat.powder(), 0, 0.3, 0))
  reseed(8)
  const bh = 4.2, count = 640
  const inst = new THREE.InstancedMesh(BEAN, mat.bean(), count)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (hr - 0.75)
    e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)
    q.setFromEuler(e)
    m4.compose(new THREE.Vector3(Math.cos(a) * rr, 1.2 + rnd() * bh, Math.sin(a) * rr), q, new THREE.Vector3(1, 1, 1))
    inst.setMatrixAt(i, m4)
  }
  group.add(inst)
  return { group, box: new THREE.Box3(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 10.3, 6)) }
}

/** a glazed ceramic cup with coffee in it, on its saucer-less foot */
function cup() {
  const group = new THREE.Group()
  const outer = [[0, 0], [2.6, 0], [2.8, 0.25], [2.9, 0.6], [3.6, 2.5], [4.15, 5.2], [4.3, 6.6], [4.32, 6.8]]
  const inner = [[4.05, 6.8], [4.0, 6.4], [3.85, 5.0], [3.3, 2.6], [2.5, 1.0], [0, 0.8]]
  group.add(mesh(lathe([...outer, ...inner], 128), mat.ceramic()))
  group.add(mesh(new THREE.CircleGeometry(3.93, 96).rotateX(-Math.PI / 2), mat.coffee(), 0, 5.6, 0))
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.42, 20, 64, Math.PI * 1.15), mat.ceramic())
  handle.rotation.z = -Math.PI / 2 - 0.08
  handle.position.set(4.0, 3.9, 0)
  group.add(handle)
  return { group, box: new THREE.Box3(new THREE.Vector3(-4.4, 0, -4.4), new THREE.Vector3(6.2, 6.8, 4.4)) }
}

/** a drop of water, resting on the ground */
function drop() {
  const pts = []
  for (let i = 0; i <= 64; i++) {
    const t = i / 64 // 0 bottom → 1 tip
    const y = t * 3.6
    const r = t < 0.36 ? Math.sqrt(Math.max(0, 1 - ((t - 0.36) / 0.36) ** 2)) * 1.6 : 1.6 * Math.cos(((t - 0.36) / 0.64) * Math.PI / 2) ** 1.6
    pts.push([Math.max(0.0001, r * (t < 0.02 ? t / 0.02 : 1)), y])
  }
  pts[0] = [0, 0]
  pts[pts.length - 1] = [0, 3.6]
  const m = mat.water()
  m.thickness = 2.6
  m.attenuationColor = new THREE.Color(0x7dbfe9)
  m.attenuationDistance = 5
  m.envMapIntensity = 1.6
  const group = new THREE.Group()
  group.add(mesh(lathe(pts, 96), glassy(m)))
  return { group, box: new THREE.Box3(new THREE.Vector3(-1.6, 0, -1.6), new THREE.Vector3(1.6, 3.6, 1.6)) }
}

function beanObj() {
  const group = new THREE.Group()
  const b = new THREE.Mesh(BEAN, mat.bean())
  b.scale.setScalar(3)
  b.rotation.set(-1.2, 0.3, 0.5)
  b.position.y = 0.95
  group.add(b)
  return { group, box: new THREE.Box3(new THREE.Vector3(-1.7, 0, -1.7), new THREE.Vector3(1.7, 2.6, 1.7)) }
}

/** the control alone, face on: for the taste thumb and the app icon */
function knobObj({ ring = 0 } = {}) {
  const group = new THREE.Group()
  const plate = mesh(rbox(12, 12, 1, 0.5), mat.powder(), 0, 0, -0.5)
  if (ring >= 0) group.add(plate)
  const k = mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.3, 128), mat.alu(), 0, 0, 0.65)
  k.rotation.x = Math.PI / 2
  group.add(k)
  const face = mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.06, 128), turned(), 0, 0, 1.31)
  face.rotation.x = Math.PI / 2
  group.add(face)
  group.add(mesh(new THREE.TorusGeometry(3.2, 0.13, 16, 160), mat.ledOff(), 0, 0, 0.02))
  if (ring > 0) {
    const lit = mesh(new THREE.TorusGeometry(3.2, 0.14, 16, 160, Math.PI * 2 * ring), mat.ledOn(), 0, 0, 0.05)
    lit.rotation.z = -Math.PI / 2
    lit.scale.x = -1
    group.add(lit)
  }
  return { group, box: new THREE.Box3(new THREE.Vector3(-3.4, -3.4, -1), new THREE.Vector3(3.4, 3.4, 1.4)) }
}

/** a bare knob (no plate), for the taste thumb */
function thumbObj() {
  const group = new THREE.Group()
  const k = mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.3, 128), mat.alu(), 0, 0, 0.65)
  k.rotation.x = Math.PI / 2
  group.add(k)
  const face = mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.06, 128), turned(), 0, 0, 1.31)
  face.rotation.x = Math.PI / 2
  group.add(face)
  return { group, box: new THREE.Box3(new THREE.Vector3(-2.6, -2.6, 0), new THREE.Vector3(2.6, 2.6, 1.4)) }
}

/** a material sample: a turned puck */
function puck(kind) {
  const group = new THREE.Group()
  const prof = [[0, 0], [2.7, 0], [2.95, 0.12], [3.0, 0.4], [3.0, 1.1], [2.9, 1.35], [2.65, 1.45], [0, 1.45]]
  const m = { powder: mat.powder, alu: mat.alu, smoked: mat.smoked, glass: mat.glass, ceramic: mat.ceramic, paper: null }[kind]
  let material
  if (kind === "paper") material = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f3, roughness: 0.9, normalMap: PAPER_N, normalScale: new THREE.Vector2(0.8, 0.8), sheen: 0.3, envMap: ENV })
  else material = m()
  if (kind === "glass") material.depthWrite = true
  const o = mesh(lathe(prof, 128), kind === "glass" || kind === "smoked" ? glassy(material) : material)
  group.add(o)
  if (kind === "glass") {
    // water in a glass dish reads as the tank's water
    const w = mat.water()
    w.thickness = 1
    const wm = mesh(lathe([[0, 0.25], [2.7, 0.25], [2.7, 1.0], [0, 1.0]], 96), glassy(w))
    wm.renderOrder = 2
    group.add(wm)
  }
  if (kind === "smoked") {
    reseed(3)
    const inst = new THREE.InstancedMesh(BEAN, mat.bean(), 26)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28, rr = Math.sqrt(rnd()) * 2.1
      e.set(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)
      q.setFromEuler(e)
      m4.compose(new THREE.Vector3(Math.cos(a) * rr, 0.55 + rnd() * 0.35, Math.sin(a) * rr), q, new THREE.Vector3(1, 1, 1))
      inst.setMatrixAt(i, m4)
    }
    group.add(inst)
  }
  return { group, box: new THREE.Box3(new THREE.Vector3(-3, 0, -3), new THREE.Vector3(3, 1.45, 3)) }
}

// ---------- contact shadow (rendered from below, blurred), two of them: tight and wide ----------
class Contact {
  constructor(size, height, res = 1024) {
    this.size = size
    this.group = new THREE.Group()
    this.rt = new THREE.WebGLRenderTarget(res, res)
    this.rt.texture.generateMipmaps = false
    this.rtBlur = new THREE.WebGLRenderTarget(res, res)
    this.rtBlur.texture.generateMipmaps = false
    const pg = new THREE.PlaneGeometry(size, size).rotateX(Math.PI / 2)
    this.plane = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: this.rt.texture, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }))
    this.plane.material.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.a *= 1.0 - smoothstep(0.22, 0.48, length(vMapUv - 0.5));")
    }
    this.plane.renderOrder = 1
    this.plane.scale.y = -1
    this.group.add(this.plane)
    this.blurPlane = new THREE.Mesh(pg)
    this.blurPlane.visible = false
    this.group.add(this.blurPlane)
    this.cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, height)
    this.cam.rotation.x = Math.PI / 2
    this.group.add(this.cam)
    this.depth = new THREE.MeshDepthMaterial()
    this.darkness = { value: 1 }
    this.depth.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = this.darkness
      shader.fragmentShader = "uniform float darkness;\n" + shader.fragmentShader.replace("gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );", "gl_FragColor = vec4( vec3( 0.0 ), pow( 1.0 - fragCoordZ, 1.6 ) * darkness );")
    }
    this.depth.depthTest = false
    this.depth.depthWrite = false
    this.hBlur = new THREE.ShaderMaterial(HorizontalBlurShader)
    this.hBlur.depthTest = false
    this.vBlur = new THREE.ShaderMaterial(VerticalBlurShader)
    this.vBlur.depthTest = false
    this.res = res
  }
  blur(cm) {
    const amount = (cm / this.size) * 256
    this.blurPlane.visible = true
    this.blurPlane.material = this.hBlur
    this.hBlur.uniforms.tDiffuse.value = this.rt.texture
    this.hBlur.uniforms.h.value = amount / 256
    renderer.setRenderTarget(this.rtBlur)
    renderer.render(this.blurPlane, this.cam)
    this.blurPlane.material = this.vBlur
    this.vBlur.uniforms.tDiffuse.value = this.rtBlur.texture
    this.vBlur.uniforms.v.value = amount / 256
    renderer.setRenderTarget(this.rt)
    renderer.render(this.blurPlane, this.cam)
    this.blurPlane.visible = false
  }
  render(scene, subject, { darkness, glassDarkness, blur, opacity }, others) {
    this.plane.material.opacity = opacity
    const hidden = [...others.map((o) => o.group), this.group]
    hidden.forEach((h) => (h.visible = false))
    const glass = [], solid = []
    subject.traverse((o) => {
      if (o.isMesh) (o.material.userData?.glass ? glass : solid).push(o)
    })
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha()
    renderer.setClearColor(0x000000, 0)
    scene.overrideMaterial = this.depth
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.autoClear = false
    glass.forEach((o) => (o.visible = false))
    this.darkness.value = darkness
    renderer.render(scene, this.cam)
    glass.forEach((o) => (o.visible = true))
    solid.forEach((o) => (o.visible = false))
    this.darkness.value = glassDarkness
    renderer.render(scene, this.cam)
    solid.forEach((o) => (o.visible = true))
    renderer.autoClear = true
    scene.overrideMaterial = null
    this.blur(blur)
    this.blur(blur * 0.4)
    renderer.setRenderTarget(null)
    renderer.setClearColor(cc, ca)
    hidden.forEach((h) => (h.visible = true))
    this.blurPlane.visible = false
  }
}

// ---------- the shot ----------
const BUILD = { machine, hopper: hopperObj, bag: (o) => bag(o.id), carafe: (o) => carafe(o.cups), cup, drop, bean: beanObj, knob: knobObj, thumb: thumbObj, puck: (o) => puck(o.mat) }

function frameCamera(cam, box, yaw, pitch, margin, aspect, offset) {
  const c = box.getCenter(new THREE.Vector3())
  if (offset) c.add(new THREE.Vector3(...offset))
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  let d = box.getSize(new THREE.Vector3()).length() * 2
  const corners = []
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z))
  let target = c.clone()
  for (let it = 0; it < 8; it++) {
    cam.position.copy(target).addScaledVector(dir, d)
    cam.lookAt(target)
    cam.updateMatrixWorld()
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
    for (const k of corners) {
      const p = k.clone().project(cam)
      x0 = Math.min(x0, p.x), x1 = Math.max(x1, p.x), y0 = Math.min(y0, p.y), y1 = Math.max(y1, p.y)
    }
    const s = Math.max((x1 - x0) / 2 / (1 - margin), (y1 - y0) / 2 / (1 - margin))
    // recentre on the projected middle
    const mid = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0.5).unproject(cam)
    const midT = mid.sub(cam.position).normalize().multiplyScalar(d).add(cam.position)
    target.add(midT.sub(target).multiplyScalar(0.9))
    d *= s
  }
  cam.position.copy(target).addScaledVector(dir, d)
  cam.lookAt(target)
  cam.updateMatrixWorld()
}

window.shoot = async (spec) => {
  const { w, h, yaw = 0.5, pitch = 0.16, fov = 22, margin = 0.08, bg = "#ffffff", exposure = 1, shadow = true, ortho = false, offset } = spec
  const scene = new THREE.Scene()
  scene.environment = ENV
  const built = BUILD[spec.kind](spec)
  scene.add(built.group)
  if (spec.rotY) built.group.rotation.y = spec.rotY
  // one warm-neutral key from front left, for the diffuse things (paper, ceramic)
  const key = new THREE.DirectionalLight(0xffffff, spec.key ?? 1.4)
  key.position.set(-30, 60, 40)
  scene.add(key)
  renderer.setSize(w * SS, h * SS, false)
  renderer.toneMappingExposure = exposure
  renderer.setClearColor(new THREE.Color(bg), 1)
  const cam = ortho ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000) : new THREE.PerspectiveCamera(fov, w / h, 1, 2000)
  if (ortho) {
    const b = built.box, size = b.getSize(new THREE.Vector3())
    const half = Math.max(size.x, size.y * (w / h)) / 2 / (1 - margin)
    cam.left = -half
    cam.right = half
    cam.top = half * (h / w)
    cam.bottom = -half * (h / w)
    cam.position.set(0, 0, 100)
    cam.lookAt(0, 0, 0)
    cam.updateProjectionMatrix()
  } else frameCamera(cam, built.box, yaw, pitch, margin, w / h, offset)
  const shadows = []
  if (shadow) {
    const size = built.box.getSize(new THREE.Vector3())
    const S = Math.max(size.x, size.z) * 2.2
    const tight = new Contact(S, size.y * 0.12 + 1.5, 1024)
    const wide = new Contact(S * 1.1, size.y * 0.9, 512)
    const c = built.box.getCenter(new THREE.Vector3())
    for (const s of [tight, wide]) {
      s.group.position.set(c.x, 0.005, c.z)
      scene.add(s.group)
      shadows.push(s)
    }
    scene.updateMatrixWorld()
    const ref = Math.max(size.x, size.y, size.z)
    tight.render(scene, built.group, { darkness: 2.2, glassDarkness: 0.4, blur: 0.006 * ref + 0.1, opacity: spec.tight ?? 1 }, [wide])
    wide.render(scene, built.group, { darkness: 1.0, glassDarkness: 0.25, blur: 0.04 * ref, opacity: spec.wide ?? 0.45 }, [tight])
    if (spec.debug) {
      const buf = new Uint8Array(1024 * 1024 * 4)
      renderer.readRenderTargetPixels(tight.rt, 0, 0, 1024, 1024, buf)
      let a = 0, mx = 0
      for (let i = 3; i < buf.length; i += 4) { a += buf[i]; mx = Math.max(mx, buf[i]) }
      console.log("shadow alpha sum", a, "max", mx, "plane vis", tight.plane.visible, tight.group.visible, tight.plane.material.opacity, JSON.stringify(tight.plane.getWorldPosition(new THREE.Vector3())), tight.plane.matrixWorld.determinant())
      if (spec.debug === "red") { tight.plane.material.map = null; tight.plane.material.color.set(0xff0000); tight.plane.material.opacity = 0.5 }
    }
  }
  renderer.setRenderTarget(null)
  renderer.render(scene, cam)
  // downscale
  const out = document.createElement("canvas")
  out.width = w
  out.height = h
  const ctx = out.getContext("2d")
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(renderer.domElement, 0, 0, w, h)
  // the render's ground meets the page's: feather the last few pixels of each edge into the ground colour, so no
  // box edge ever shows where the faint wide shadow reaches the frame
  if (shadow) {
    const f = Math.round(Math.min(w, h) * 0.045)
    const c = new THREE.Color(bg)
    const rgb = `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}`
    const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, `rgba(${rgb},1)`)
      g.addColorStop(1, `rgba(${rgb},0)`)
      ctx.fillStyle = g
      ctx.fillRect(rx, ry, rw, rh)
    }
    edge(0, h, 0, h - f * 2, 0, h - f * 2, w, f * 2)
    edge(0, 0, f, 0, 0, 0, f, h)
    edge(w, 0, w - f, 0, w - f, 0, f, h)
    edge(0, 0, 0, f * 0.6, 0, 0, w, f * 0.6)
  }
  // anchors in image fractions
  const proj = (v) => {
    const p = v.clone().project(cam)
    return [+((p.x + 1) / 2).toFixed(4), +((1 - p.y) / 2).toFixed(4)]
  }
  const meta = {}
  if (built.anchors) {
    for (const [k, v] of Object.entries(built.anchors)) {
      if (v.isVector3) meta[k] = proj(v)
    }
    const r = built.anchors.ring
    if (r) {
      const pts = []
      for (let i = 0; i <= 96; i++) {
        // start at 12 o'clock, clockwise as seen from the front
        const a = Math.PI / 2 - (i / 96) * Math.PI * 2
        pts.push(proj(new THREE.Vector3(r.c.x + Math.cos(a) * r.r, r.c.y + Math.sin(a) * r.r, r.c.z)))
      }
      meta.ring = pts
    }
  }
  scene.traverse((o) => {
    if (o.isMesh) o.geometry.dispose()
  })
  return { png: out.toDataURL("image/png"), meta }
}
window.ready = document.fonts.ready.then(() => Promise.all(['400 80px "Instrument Serif"', '800 80px "Archivo"', '400 80px "Archivo"', '700 80px "Bricolage Grotesque"', '500 80px "Bricolage Grotesque"', '400 50px "Inter"', '500 50px "Inter"'].map((f) => document.fonts.load(f)))).then(() => true)
