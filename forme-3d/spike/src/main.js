// FORME 3D, Phase 0 spike: does the scanned man hold up in a browser?
//
// URL params (all optional, so screenshots can be scripted):
//   ?shot=full|head|torso|legs|feet   camera shot (default full)
//   ?rot=0                            turntable angle in degrees
//   ?shoes=0                          hide the scanned shoes
//   ?bare                             hide the HUD
//   ?exposure=1.0                     tone-mapping exposure

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CONFIG } from './config.js'
import { shoeMatrix, SHOE_FEET, SNEAKER } from './placement.js'

const params = new URLSearchParams(location.search)
if (params.has('bare')) document.body.classList.add('bare')

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
// Khronos PBR Neutral keeps skin and fabric hues true; ACES shifts them.
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = Number(params.get('exposure') ?? CONFIG.exposure)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap // r187 removed PCFSoft; radius below softens PCF
document.body.prepend(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(CONFIG.background)

// Soft studio: a neutral room for reflections, plus a key, fill and rim.
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = CONFIG.light.environment

const key = new THREE.DirectionalLight(CONFIG.light.keyColor, CONFIG.light.key)
key.position.set(...CONFIG.light.keyPosition)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
key.shadow.camera.left = -1.2; key.shadow.camera.right = 1.2
key.shadow.camera.top = 2.2; key.shadow.camera.bottom = -0.2
key.shadow.camera.near = 0.5; key.shadow.camera.far = 8
key.shadow.bias = -0.0004
key.shadow.normalBias = 0.02
key.shadow.radius = 6
scene.add(key)

const fill = new THREE.DirectionalLight(0xdfe6ff, CONFIG.light.fill)
fill.position.set(2.4, 1.6, 2.0)
scene.add(fill)

const rim = new THREE.DirectionalLight(0xffffff, CONFIG.light.rim)
rim.position.set(0.6, 2.6, -3.0)
scene.add(rim)

// Floor that only receives the shadow, so the background stays one flat grey.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.16 }))
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)


// ---------------------------------------------------------------- skin
// Two cheap tricks that do most of the work of a skin shader:
//  - wrap lighting: light reaches a little past the shadow line, and that
//    wrapped light is warmer (it travelled under the skin). Softens the
//    "plastic" terminator a plain Lambert gives a scan.
//  - matte hair: the scan's head is one material, so hair would share the
//    skin's sheen and read as wet. Dark texels (hair, brows) get rougher.
// Every scan part also hides whatever the worn garments cover (coverMask is a
// per-vertex bitfield from pipeline/fit-garments.mjs), so his scanned sweater,
// jeans and shoes can never poke through. `flat` keeps one mask per triangle.
const wornBits = { value: 0 }
// Hidden below this height (scan space) while sneakers are on: his scanned shoes
// and jeans hems, which the sneakers and our hems replace.
const hideBelow = { value: -1 }
function patchScan(material, { skin }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWornBits = wornBits
    shader.uniforms.uHideBelow = hideBelow
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float coverMask;\nflat varying int vCoverMask;\nvarying float vScanY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoverMask = int( coverMask + 0.5 );\nvScanY = position.y;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform int uWornBits;\nuniform float uHideBelow;\nflat varying int vCoverMask;\nvarying float vScanY;')
      .replace('void main() {', 'void main() {\n  if ( ( vCoverMask & uWornBits ) != 0 || vScanY < uHideBelow ) discard;')
    if (skin) skinShader(shader)
  }
  material.needsUpdate = true
}

function skinShader(shader) {
  {
    shader.defines = { ...(shader.defines ?? {}), SKIN_WRAP: '' }
    shader.uniforms.uSkinWrap = { value: CONFIG.skin.wrap }
    shader.uniforms.uSkinScatter = { value: new THREE.Color(CONFIG.skin.scatter) }
    shader.uniforms.uHairRoughness = { value: CONFIG.skin.hairRoughness }
    shader.uniforms.uHairLum = { value: new THREE.Vector2(...CONFIG.skin.hairLuminance) }
    const header = 'uniform float uSkinWrap;\nuniform vec3 uSkinScatter;\nuniform float uHairRoughness;\nuniform vec2 uHairLum;\n'
    const diffuseLine = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );'
    const physical = THREE.ShaderChunk.lights_physical_pars_fragment
    if (!physical.includes(diffuseLine)) console.warn('skin patch: three.js lighting chunk changed; wrap lighting skipped')
    const wrapped = physical.replace(diffuseLine, `
      float wrapNL = saturate( ( dot( geometryNormal, directLight.direction ) + uSkinWrap ) / ( 1.0 + uSkinWrap ) );
      vec3 scatter = mix( vec3( 1.0 ), uSkinScatter, saturate( ( wrapNL - dotNL ) * 2.0 ) );
      reflectedLight.directDiffuse += wrapNL * directLight.color * scatter * diffuseBRDF * ( 1.0 - F );`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + header)
      .replace('#include <lights_physical_pars_fragment>', wrapped)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float skinLum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        roughnessFactor = mix( uHairRoughness, roughnessFactor, smoothstep( uHairLum.x, uHairLum.y, skinLum ) );`)
  }
}

// A soft dark pool under the feet: grounds him without a hard cast shadow.
function contactShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, 'rgba(0,0,0,0.42)')
  grad.addColorStop(0.45, 'rgba(0,0,0,0.20)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(c)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.contactShadow.width, CONFIG.contactShadow.depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.002
  mesh.renderOrder = -1
  return mesh
}

// ---------------------------------------------------------------- camera
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, innerWidth / innerHeight, 0.02, 50)
const turntable = new THREE.Group()
scene.add(turntable)

let landmarks = null
const shotState = { target: new THREE.Vector3(0, 0.95, 0), position: new THREE.Vector3(0, 0.95, 5) }

// A shot frames a box of the body: its centre, the height to fit, and a small
// downward or upward tilt. Distance comes from the field of view, so it frames
// the same in portrait and landscape.
function frameShot(name) {
  const s = CONFIG.shots[name] ?? CONFIG.shots.full
  const L = landmarks
  const centre = new THREE.Vector3(...s.centre(L))
  const halfFovV = THREE.MathUtils.degToRad(camera.fov / 2)
  const aspect = camera.aspect
  // Fit the box height vertically, or its width horizontally, whichever is tighter.
  const distV = (s.height / 2) / Math.tan(halfFovV)
  const halfFovH = Math.atan(Math.tan(halfFovV) * aspect)
  const distH = (s.width / 2) / Math.tan(halfFovH)
  const dist = Math.max(distV, distH) * CONFIG.camera.margin
  const elev = THREE.MathUtils.degToRad(s.elevation ?? 0)
  shotState.target.copy(centre)
  shotState.position.set(centre.x, centre.y + Math.sin(elev) * dist, centre.z + Math.cos(elev) * dist)
  camera.position.copy(shotState.position)
  camera.lookAt(shotState.target)
}

// ---------------------------------------------------------------- the scan
const loader = new GLTFLoader()
let coverBytes = new Uint8Array(0)
let garmentIndex = {}
const scanPromise = Promise.all([
  loader.loadAsync('/assets/scan/scan.glb'),
  fetch('/assets/scan/scan.json').then((r) => r.json()),
  fetch('/assets/garments/scan-cover.bin').then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0))).then((b) => { coverBytes = new Uint8Array(b) }),
  fetch('/assets/garments/garments.json').then((r) => (r.ok ? r.json() : {})).then((j) => { garmentIndex = j }),
])

const parts = {}
let garmentsDone
const garmentsReady = () => new Promise((r) => { garmentsDone = r })
scanPromise.then(async ([gltf, manifest]) => {
  landmarks = manifest.landmarks
  const scan = gltf.scene
  // Centre the body on the turntable axis (the scan stands slightly off x=0).
  const cx = landmarks.head.center[0]
  const cz = (landmarks.torso.min[2] + landmarks.torso.max[2]) / 2
  scan.position.set(-cx, 0, -cz)
  scan.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    parts[o.name] = o
    const m = o.material
    m.envMapIntensity = 1
    if (m.normalMap) m.normalScale.set(CONFIG.skin.normalStrength, CONFIG.skin.normalStrength * CONFIG.skin.normalFlipY)
    if (m.map) m.map.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const src = o.geometry.attributes._source
    const mask = new Float32Array(src.count)
    for (let i = 0; i < src.count; i++) mask[i] = coverBytes[src.getX(i)] ?? 0
    o.geometry.setAttribute('coverMask', new THREE.BufferAttribute(mask, 1))
    patchScan(m, { skin: CONFIG.skin.parts.includes(o.name) })
  })
  if (params.get('shoes') === '0' && parts.shoes) parts.shoes.visible = false
  turntable.add(scan)
  loadGarments(scan).then(() => {
    setupSeam()
    garmentsDone()
  })
  turntable.add(contactShadow())
  turntable.rotation.y = THREE.MathUtils.degToRad(Number(params.get('rot') ?? 0))
  setShot(params.get('shot') ?? 'full')
})
Promise.all([scanPromise, garmentsReady()]).then(() => {
  buildHud()
  // Two frames so textures have uploaded before a screenshot is allowed.
  requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true }))
})

// ---------------------------------------------------------------- garments
// Garments are fitted in the scan's own space by pipeline/fit-garments.mjs,
// so they parent straight onto the scan's node.
//   ?wear=sweater,jeans   (default)      ?wear=none
//   ?debug=cage-aligned | cage-wrapped   show the invisible fitting body
const worn = {}
async function loadGarments(scan) {
  const want = (params.get('wear') ?? CONFIG.defaultWear.join(',')).split(',').filter((id) => id && id !== 'none')
  // Fitted garments come from garments.json; rigid pieces (the sneaker) are placed separately.
  const jobs = want.filter((id) => garmentIndex[id]).map(async (id) => {
    const g = await loader.loadAsync(`/assets/garments/${id}.glb`)
    g.scene.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      o.material.side = THREE.DoubleSide
      if (o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy()
    })
    scan.add(g.scene)
    worn[id] = g.scene
    if (garmentIndex[id]) wornBits.value |= 1 << garmentIndex[id].bit
  })
  if (want.includes('sneaker')) jobs.push(loadSneakers(scan))
  const debug = params.get('debug')
  if (debug) jobs.push(loader.loadAsync(`/assets/garments/debug-${debug}.glb`).then((g) => {
    g.scene.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.45, depthWrite: false }) })
    scan.add(g.scene)
  }))
  await Promise.all(jobs)
}

// The sneaker is rigid: one model, scaled and turned onto each scanned shoe's
// footprint (pipeline/prep-scan.mjs), mirrored for the other foot. His
// scanned shoes are hidden while it's on. Its three built-in colourways
// (KHR_materials_variants) are the free "recolour" for shoes: ?shoe=0..2
const sneaker = { gltf: null, clones: [], variant: 0 }
async function loadSneakers(scan) {
  const g = await loader.loadAsync('/assets/shoes/sneaker.glb')
  sneaker.gltf = g
  // Measure the model as loaded (node transforms and units included), then
  // place it with the same maths the fitter uses (placement.js).
  const box = new THREE.Box3().setFromObject(g.scene)
  let shoeTop = -Infinity
  for (const { key, mirror } of SHOE_FEET) {
    const holder = new THREE.Group()
    holder.matrixAutoUpdate = false
    holder.matrix.copy(shoeMatrix(box, landmarks[key], { mirror, lengthScale: SNEAKER.lengthScale }))
    const shoe = g.scene.clone(true)
    shoe.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
    sneaker.clones.push(shoe)
    holder.add(shoe)
    scan.add(holder)
    holder.updateMatrixWorld(true)
    shoeTop = Math.max(shoeTop, new THREE.Box3().setFromObject(shoe).max.y - scan.position.y)
  }
  if (parts.shoes) parts.shoes.visible = false
  hideBelow.value = shoeTop + CONFIG.sneaker.hideScanAboveTop
  await selectVariant(Number(params.get('shoe') ?? CONFIG.sneaker.variant))
}

// KHR_materials_variants isn't built into three's GLTFLoader, so read the
// mappings from the raw glTF: variant names at the root, and per primitive a
// list of { material, variants }. parser.associations maps meshes back.
async function selectVariant(index) {
  const gltf = sneaker.gltf
  const json = gltf?.parser.json
  if (!json?.extensions?.KHR_materials_variants?.variants?.[index]) return
  // Clones aren't in parser.associations, so map by mesh name via the original.
  const byName = new Map()
  gltf.scene.traverse((o) => { if (o.isMesh) byName.set(o.name, gltf.parser.associations.get(o)) })
  const jobs = []
  for (const root of sneaker.clones) root.traverse((o) => {
    const a = o.isMesh && byName.get(o.name)
    if (a?.meshes === undefined) return
    const prim = json.meshes[a.meshes].primitives[a.primitives ?? 0]
    const hit = prim.extensions?.KHR_materials_variants?.mappings?.find((m) => m.variants.includes(index))
    if (hit) jobs.push(gltf.parser.getDependency('material', hit.material).then((m) => { o.material = m }))
  })
  await Promise.all(jobs)
  sneaker.variant = index
  document.querySelectorAll('#hud button[data-shoe]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shoe) === index)))
}

// ---------------------------------------------------------------- tint
// Divide the tint by the texture's own average colour (over the texels the
// garment uses, measured by the pipeline), so the knit keeps its stitch
// detail but averages to the product's colour.
function tintColour(material, hex) {
  if (!hex) return new THREE.Color(1, 1, 1)
  const want = new THREE.Color(hex) // three converts sRGB hex to linear
  const avg = new THREE.Color(...(material.userData.averageColour ?? [1, 1, 1])) // linear, from garments.json
  return new THREE.Color(want.r / avg.r, want.g / avg.g, want.b / avg.b)
}
function tintGarment(root, hex, id) {
  root.traverse((o) => {
    if (!o.isMesh) return
    o.material.userData.averageColour = garmentIndex[id]?.averageColour
    o.material.color.copy(tintColour(o.material, hex))
  })
}

// ---------------------------------------------------------------- seam swap
// The same garment drawn twice: the outgoing look where s > f and the
// incoming one where s < f, s being the fragment's position along the rail's
// screen direction across the garment. A glow rides the seam.
const seam = {
  f: { value: Number(params.get('seam') ?? 0) },
  range: { value: new THREE.Vector2(0, 1) },
  dir: { value: new THREE.Vector2(...CONFIG.seam.dir) },
  width: { value: CONFIG.seam.width },
  wobble: { value: CONFIG.seam.wobble },
  glow: { value: CONFIG.seam.glow },
  glowColor: { value: new THREE.Color(CONFIG.seam.glowColor) },
}
function patchSeam(material, side) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSeamF: seam.f, uSeamRange: seam.range, uSeamDir: seam.dir, uSeamWidth: seam.width,
      uSeamWobble: seam.wobble, uSeamGlow: seam.glow, uSeamGlowColor: seam.glowColor, uSeamSide: { value: side } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeamView;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSeamView = mvPosition.xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSeamView;
        uniform float uSeamF, uSeamWidth, uSeamWobble, uSeamGlow, uSeamSide;
        uniform vec2 uSeamRange, uSeamDir;
        uniform vec3 uSeamGlowColor;`)
      .replace('void main() {', `void main() {
        float seamS = ( dot( vSeamView.xy, uSeamDir ) - uSeamRange.x ) / max( 1e-4, uSeamRange.y - uSeamRange.x );
        vec2 across = vec2( -uSeamDir.y, uSeamDir.x );
        float t = dot( vSeamView.xy, across );
        seamS += uSeamWobble * ( sin( t * 90.0 ) + 0.6 * sin( t * 37.0 + 1.3 ) ); // a fabric edge, not a ruler
        float seamD = seamS - uSeamF;
        if ( uSeamSide * seamD < 0.0 ) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float seamBand = 1.0 - smoothstep( 0.0, uSeamWidth, abs( seamD ) );
        totalEmissiveRadiance += uSeamGlowColor * seamBand * uSeamGlow * sin( 3.14159265 * clamp( uSeamF, 0.0, 1.0 ) );`)
  }
  material.needsUpdate = true
}

// ?seam=0..1&from=ecru&to=navy freezes the swap for screenshots; the HUD's
// colour swatches run it live: the new colourway sweeps across him on a
// critically damped spring (no overshoot: nothing was thrown), then commits.
let seamPair = null
window.__seamF = () => seam.f.value // read by spike/scripts/sweep.mjs
const knitHex = (id) => CONFIG.zaraKnits.find((k) => k.id === id)?.hex
const sweep = { current: params.get('from') ?? params.get('tint') ?? 'ecru', next: null, v: 0 }
function setupSeam() {
  const top = worn.sweater
  if (!top) return
  const from = knitHex(sweep.current), to = knitHex(params.get('to') ?? 'navy')
  const incoming = top.clone(true)
  top.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); patchSeam(o.material, +1) } })
  incoming.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); patchSeam(o.material, -1) } })
  tintGarment(top, from, 'sweater')
  tintGarment(incoming, to, 'sweater')
  top.parent.add(incoming)
  seamPair = { outgoing: top, incoming }
}
const _corner = new THREE.Vector3()
function updateSeamRange() {
  if (!seamPair) return
  // The garment's extent along the seam direction, in view space, every frame
  // (the camera and turntable move).
  const box = new THREE.Box3().setFromObject(seamPair.outgoing)
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < 8; i++) {
    _corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse)
    const d = _corner.x * seam.dir.value.x + _corner.y * seam.dir.value.y
    lo = Math.min(lo, d); hi = Math.max(hi, d)
  }
  seam.range.value.set(lo, hi)
}

function chooseKnit(id) {
  if (!seamPair || id === sweep.current) return
  if (sweep.next) commitSweep() // a new choice mid-sweep finishes the old one first
  sweep.next = id
  tintGarment(seamPair.incoming, knitHex(id), 'sweater')
  document.querySelectorAll('#hud button[data-knit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.knit === id)))
}
function commitSweep() {
  tintGarment(seamPair.outgoing, knitHex(sweep.next), 'sweater')
  sweep.current = sweep.next
  sweep.next = null
  seam.f.value = 0
  sweep.v = 0
}
function stepSweep(dt) {
  if (!sweep.next) return
  // Critically damped spring toward 1 (Apple's damping-ratio/response form).
  const omega = (2 * Math.PI) / CONFIG.seam.response
  const x = seam.f.value - 1.02 // aim a hair past the end so the seam fully clears
  sweep.v += (-omega * omega * x - 2 * omega * sweep.v) * dt
  seam.f.value += sweep.v * dt
  if (seam.f.value >= 1) commitSweep()
}

let currentShot = 'full'
function setShot(name) {
  currentShot = name
  frameShot(name)
  document.querySelectorAll('#hud button[data-shot]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shot === name)))
}

function buildHud() {
  const hud = document.getElementById('hud')
  hud.innerHTML = ''
  const row = (label) => { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span>${label}</span>`; hud.append(r); return r }
  const shots = row('Shot')
  for (const name of Object.keys(CONFIG.shots)) {
    const b = document.createElement('button')
    b.textContent = name[0].toUpperCase() + name.slice(1)
    b.dataset.shot = name
    b.addEventListener('pointerdown', () => setShot(name)) // respond on press, not release
    shots.append(b)
  }
  if (worn.sweater) {
    const knits = row('Sweater, Zara colours')
    for (const k of CONFIG.zaraKnits) {
      const b = document.createElement('button')
      b.dataset.knit = k.id
      b.title = `${k.name}, $${k.price}`
      b.className = 'swatch'
      b.style.background = k.hex
      b.setAttribute('aria-pressed', String(k.id === sweep.current))
      b.addEventListener('pointerdown', () => chooseKnit(k.id))
      knits.append(b)
    }
  }
  if (sneaker.gltf) {
    const shoes = row('Sneaker')
    ;['Beach', 'Midnight', 'Street'].forEach((name, i) => {
      const b = document.createElement('button')
      b.textContent = sneaker.gltf.parser.json.extensions?.KHR_materials_variants?.variants?.[i]?.name ?? name
      b.dataset.shoe = String(i)
      b.setAttribute('aria-pressed', String(i === sneaker.variant))
      b.addEventListener('pointerdown', () => selectVariant(i))
      shoes.append(b)
    })
  }
  setShot(currentShot)
}

// ---------------------------------------------------------------- turntable
// 1:1 drag, then momentum that decays exponentially (ζ<1 feel without a target).
let dragging = false, lastX = 0, lastT = 0, velocity = 0
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastT = performance.now(); velocity = 0
  renderer.domElement.setPointerCapture(e.pointerId)
})
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return
  const now = performance.now()
  const dx = e.clientX - lastX
  const rad = dx * CONFIG.turntable.radiansPerPixel
  turntable.rotation.y += rad
  velocity = rad / Math.max(1, now - lastT) * 1000 // rad/s
  lastX = e.clientX; lastT = now
})
// Wheel / trackpad pinch: dolly toward the shot's target, clamped.
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault()
  const offset = camera.position.clone().sub(shotState.target)
  const d = THREE.MathUtils.clamp(offset.length() * Math.exp(e.deltaY * CONFIG.camera.wheelZoom), CONFIG.camera.minDistance, CONFIG.camera.maxDistance)
  camera.position.copy(shotState.target).addScaledVector(offset.normalize(), d)
}, { passive: false })
renderer.domElement.addEventListener('pointerup', () => { dragging = false })
renderer.domElement.addEventListener('pointercancel', () => { dragging = false })

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  if (landmarks) frameShot(currentShot)
})

let prev = performance.now()
renderer.setAnimationLoop(() => {
  const now = performance.now()
  const dt = Math.min(0.05, (now - prev) / 1000)
  prev = now
  if (!dragging && Math.abs(velocity) > 1e-3) {
    turntable.rotation.y += velocity * dt
    velocity *= Math.pow(CONFIG.turntable.decayPerSecond, dt)
  }
  stepSweep(dt)
  updateSeamRange()
  renderer.render(scene, camera)
})
