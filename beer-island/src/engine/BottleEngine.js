// The bottle: renderer, scene, shaders and physics behind one small API (see AGENTS.md).
// Plain JS over a WebGL2 context, shared by the app (expo-gl) and the lab (a browser canvas).
import * as THREE from 'three'
import { BEER, CAPS, EMBOSS, GLASS, KINDS, RIGS, normalizeLook } from './look.js'
import { profileGLSL, profileOf } from './profile.js'
import { bottleGeometry, bottleLength, capGeometry, swingClosure } from './geometry.js'
import { BOTTLE_VERT, CAP_FRAG, CAP_VERT, NB, ND, bottleFrag } from './shaders/bottle.glsl.js'
import { Needle } from './physics/needle.js'
import { Slosh } from './physics/slosh.js'
import { Bubbles } from './physics/bubbles.js'
import { Drops } from './physics/drops.js'
import { clamp, makeRng, wrapPi } from './physics/rng.js'
import { FillTable } from './physics/fillTable.js'

export const SPAN = 0.9 // the bottle's length as a fraction of the view (islandGeometry.BOTTLE_SPAN)
// How far the 'optical' pivot moves from the bottle's middle toward its silhouette's centroid. A
// bottle spun on a table turns about its weight, which the full body pulls toward the base, and
// squinting at a render (blur-to-place, 2026-12-09) puts its blob 42-45% up from the base, next
// to the centroid (41-42%): 0.7 lands within ~1.5 pt of the blob and costs the bottle less size
// than going all the way (the neck end reaches further from the pivot).
export const OPTICAL_K = 0.7
const OPTICAL_MEMO = new Map()
export function opticalPivot(kind) {
  if (OPTICAL_MEMO.has(kind)) return OPTICAL_MEMO.get(kind)
  const p = profileOf(kind)
  const L = bottleLength(kind)
  let a = 0
  let m = 0
  for (let y = 0.25; y < L; y += 0.5) {
    const r = Math.max(0, p.outer(Math.min(y, p.glassTop)) || 0)
    a += r
    m += r * y
  }
  const centroid = a > 0 ? m / a / L : 0.5
  const v = 0.5 + OPTICAL_K * (centroid - 0.5)
  OPTICAL_MEMO.set(kind, v)
  return v
}
const FOV = 14 // a narrow lens: the bottle reads flat, like a compass needle, with a hint of depth
const G = 9.81

function makeRenderer({ gl, canvas, width, height }) {
  if (canvas) {
    return new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false, powerPreference: 'high-performance' })
  }
  // expo-gl: hand three a fake canvas whose getContext() returns the expo-gl context, the way
  // react-three-fiber does. Passing `context: gl` instead trips three's WebGL1 check on expo-gl
  // builds that report their WebGL2 context as WebGL1.
  const listeners = {}
  const fake = {
    width,
    height,
    clientWidth: width,
    clientHeight: height,
    style: {},
    getContext: () => gl,
    addEventListener(type, fn) {
      ;(listeners[type] ||= []).push(fn)
    },
    removeEventListener(type, fn) {
      listeners[type] = (listeners[type] || []).filter((f) => f !== fn)
    },
    dispatchEvent() {},
  }
  return new THREE.WebGLRenderer({ canvas: fake, antialias: true, alpha: false })
}

const rotZ = (v, a) => {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]
}

export class BottleEngine {
  constructor({ gl, canvas, width = 300, height = 300, look = {}, native = false, renderScale = 1, seed = 7 } = {}) {
    this.gl = gl
    this.native = native
    this.listeners = {}
    this.seed = seed
    this.rngImpl = makeRng(seed)
    const rng = () => this.rngImpl()
    this.look = normalizeLook(look)
    this.renderer = makeRenderer({ gl, canvas, width, height })
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.setClearColor(0x000000, 1)
    // a GLSL failure on the phone would otherwise only reach three's console.error
    this.renderer.debug.onShaderError = (glc, program, vs, fs) => {
      let log = ''
      try {
        log = [glc.getProgramInfoLog(program), glc.getShaderInfoLog(vs), glc.getShaderInfoLog(fs)].filter(Boolean).join('\n')
      } catch {}
      this.emit('error', new Error(`shader failed to compile: ${log.slice(0, 600)}`))
    }
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 20, 6000)
    this.group = new THREE.Group()
    this.scene.add(this.group)
    this.time = 0
    this.pose = { gravity: [0, -G, 0], userAccel: [0, 0, 0], rotationRate: [0, 0, 0] }
    this.tilt = [0, 0]
    this.fizzOff = [0, 0, 0]
    this.arrived = false
    this.facing = true
    this.quality = 1
    this.autoQuality = true
    this.slowFor = 0
    this.fastFor = 0
    this.needle = new Needle()
    this.needle.on('tick', (d) => this.emit('tick', d))
    this.needle.on('land', (d) => this.emit('land', d))
    const pk0 = KINDS[this.look.kind]?.profile ?? 'longneck'
    this.slosh = new Slosh({ kind: pk0, fill: this.look.fill, rng })
    this.bubbles = new Bubbles({ kind: pk0, max: NB, rng })
    this.drops = new Drops({ kind: pk0, max: ND, rng })
    this.rigU = {
      uRigI: { value: new THREE.Vector4(1, 1, 1, 0.6) },
      uRigWarm: { value: new THREE.Vector3(1, 1, 1) },
      uRigCard: { value: new THREE.Vector3(1, 1, 1) },
      uB2R: { value: new THREE.Matrix3() },
      uExposure: { value: 1 },
      uCardLeak: { value: 0.01 },
      uTextBand: { value: new THREE.Vector2(0, 0) },
      uCam: { value: new THREE.Vector3() },
    }
    // Bottle swaps (the app's pages, the lab's templates) reuse what an earlier build made: the
    // meshes' geometry per profile, and the compiled shader programs, which three would destroy
    // with the last material using them, so a material per program is kept (never drawn).
    // framing: the bottle's reach from its pivot spans span/2 of the view; pivot is a fraction
    // of its length from the base, or 'optical' (setFrame)
    this.frameOpts = { span: SPAN, pivot: 0.5 }
    this.geoCache = new Map()
    this.keepers = []
    this.prepared = new Set()
    this.push = null
    this.build(this.look.kind)
    this.maxScale = clamp(renderScale, 0.1, 1)
    this.minScale = Math.min(this.maxScale, 0.6)
    this.setSize(width, height, renderScale)
    this.applyLook()
    this.resetPhysics(true)
    try {
      this.renderer.compile(this.scene, this.camera)
      this.prepare(this.look) // keeps the first bottle's programs once it's swapped away
    } catch (e) {
      this.emit('error', e)
    }
  }

  // ---- events ------------------------------------------------------------------------------
  on(name, fn) {
    ;(this.listeners[name] ||= []).push(fn)
    return () => (this.listeners[name] = (this.listeners[name] || []).filter((f) => f !== fn))
  }
  emit(name, data) {
    for (const fn of this.listeners[name] || []) {
      try {
        fn(data)
      } catch {}
    }
  }

  // ---- scene -------------------------------------------------------------------------------
  build(kind) {
    this.disposeMeshes()
    this.kind = kind
    const pk = KINDS[kind]?.profile ?? kind
    this.profileKind = pk
    const prof = profileOf(pk)
    this.length = bottleLength(pk)
    this.pivotY = this.length * this.pivotFor(pk)
    const u = {
      ...this.rigU,
      uTime: { value: 0 },
      uPixMM: { value: 0.5 },
      uSurf: { value: new THREE.Vector4(0, 1, 0, 100) },
      uE1: { value: new THREE.Vector3(1, 0, 0) },
      uE2: { value: new THREE.Vector3(0, 0, 1) },
      uFoot: { value: new THREE.Vector4(0, 60, 0, 60) },
      uModes: { value: new Float32Array(8) },
      uRipple: { value: new THREE.Vector4(0, 0.9, 14, 0) },
      uBeer: { value: new THREE.Vector4(0.003, 0.01, 0.04, 0.2) },
      uBeerSca: { value: new THREE.Vector3(1, 0.9, 0.6) },
      uFoam: { value: new THREE.Vector4(0, 0.3, 1, 1.1) },
      uFizzOff: { value: new THREE.Vector3() },
      uGlass: { value: new THREE.Vector4(0.006, 0.002, 0.005, 0) },
      uCold: { value: new THREE.Vector4(0.6, 0.7, 1, 0) },
      uBub: { value: this.bubbles.data },
      uDrop: { value: this.drops.drops },
      uTrail: { value: this.drops.trails },
      uQuality: { value: this.quality ?? 1 },
      uGush: { value: 0 },
      uEmboss: { value: 0 },
      uEmbossDepth: { value: 1 },
    }
    this.uniforms = u
    this.bottleMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: BOTTLE_VERT,
      fragmentShader: bottleFrag(profileGLSL(pk)),
      uniforms: u,
      side: THREE.FrontSide,
    })
    this.capU = {
      ...this.rigU,
      uCap: { value: new THREE.Vector4(0.8, 0.8, 0.82, 1) },
      uCapY: { value: new THREE.Vector2(prof.capY0, prof.capY1) },
    }
    this.capMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: CAP_VERT,
      fragmentShader: CAP_FRAG,
      uniforms: this.capU,
    })
    const geo = this.geometryFor(pk)
    this.bottle = new THREE.Mesh(geo.bottle, this.bottleMat)
    this.bottle.position.y = -this.pivotY
    this.bottle.frustumCulled = false
    this.group.add(this.bottle)
    this.closure = prof.closure || 'crown'
    this.extras = []
    if (this.closure === 'swing') {
      // porcelain stopper + gasket + the bail's arch swing open together about the hinge;
      // the collar and the arms stay on the neck
      const parts = geo.swing
      const [hx, hy] = parts.hinge
      this.capPivot = new THREE.Group()
      this.capPivot.position.set(hx, hy - this.pivotY, 0)
      this.stopperParts = [
        this.closureMesh(parts.stopper, [0.86, 0.85, 0.82], 0.04),
        this.closureMesh(parts.gasket, [0.34, 0.03, 0.03], 0),
        this.closureMesh(parts.arch, [0.78, 0.79, 0.81], 1),
      ]
      for (const m of this.stopperParts) {
        m.position.set(-hx, -hy, 0)
        this.capPivot.add(m)
      }
      for (const w of parts.wires) {
        const m = this.closureMesh(w, [0.78, 0.79, 0.81], 1)
        m.position.y = -this.pivotY
        this.group.add(m)
      }
      this.cap = this.stopperParts[0]
      this.capMid = hy
      this.group.add(this.capPivot)
      this.capRest = this.capPivot.position.clone()
    } else {
      this.cap = new THREE.Mesh(geo.cap, this.capMat)
      // the cap hangs from a pivot at its own centre, so it can fly off and turn about itself
      this.capMid = (prof.capY0 + prof.capY1) / 2
      this.capPivot = new THREE.Group()
      this.capPivot.position.y = this.capMid - this.pivotY
      this.cap.position.y = -this.capMid
      this.cap.frustumCulled = false
      this.capPivot.add(this.cap)
      this.group.add(this.capPivot)
      this.capRest = this.capPivot.position.clone()
      // the cap can fly off on arrival, so it needs the camera in its own space
      this.capU.uCam = { value: new THREE.Vector3() }
      const inv = new THREE.Matrix4()
      this.cap.onBeforeRender = (r, sc, cam) => {
        inv.copy(this.cap.matrixWorld).invert()
        this.capU.uCam.value.copy(cam.position).applyMatrix4(inv)
      }
    }
    this.slosh.setGeometry(pk, this.look.fill)
    this.slosh.pivotY = this.pivotY
    this.bubbles.setGeometry(pk)
    this.drops.setGeometry(pk)
    this.frame3()
  }

  // A closure part (stopper, gasket, wire): the cap shader with its own colour and camera.
  closureMesh(geo, color, metal) {
    const u = {
      ...this.rigU,
      uCap: { value: new THREE.Vector4(color[0], color[1], color[2], metal) },
      uCapY: { value: new THREE.Vector2(-1000, -999) },
      uCam: { value: new THREE.Vector3() },
    }
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CAP_VERT, fragmentShader: CAP_FRAG, uniforms: u, side: THREE.DoubleSide })
    const m = new THREE.Mesh(geo, mat)
    m.frustumCulled = false
    const inv = new THREE.Matrix4()
    m.onBeforeRender = (r, sc, cam) => {
      inv.copy(m.matrixWorld).invert()
      u.uCam.value.copy(cam.position).applyMatrix4(inv)
    }
    m.userData.u = u
    this.extras.push(m)
    return m
  }

  // The meshes' geometry is cached (geometryFor) and outlives them; only dispose() frees it.
  disposeMeshes() {
    for (const m of this.extras || []) {
      m.parent && m.parent.remove(m)
      if (!m.geometry.userData.cached) m.geometry.dispose()
      m.material.dispose()
    }
    this.extras = []
    for (const m of [this.bottle, this.closure === 'swing' ? null : this.cap]) {
      if (!m) continue
      m.parent && m.parent.remove(m)
      if (!m.geometry.userData.cached) m.geometry.dispose()
      m.material.dispose()
    }
    if (this.capPivot) this.group.remove(this.capPivot)
    this.bottle = this.cap = this.capPivot = null
  }

  // The meshes for a profile, built once: the lathe (~50 ms in an interpreter) and the closure.
  geometryFor(pk) {
    let g = this.geoCache.get(pk)
    if (g) return g
    const prof = profileOf(pk)
    g = { bottle: bottleGeometry(pk), cap: null, swing: null }
    if ((prof.closure || 'crown') === 'swing') g.swing = swingClosure(pk)
    else g.cap = capGeometry(pk)
    const all = [g.bottle, g.cap, ...(g.swing ? [g.swing.stopper, g.swing.gasket, g.swing.arch, ...g.swing.wires] : [])]
    for (const x of all) if (x) x.userData.cached = true
    this.geoCache.set(pk, g)
    return g
  }

  // Get a look ready to swap in without a hitch: its fill-level table, its meshes and its
  // shader programs (compiled now and kept alive). Returns true if it did any work, so a host
  // can spread several over idle moments (the app does, before the island ever opens).
  prepare(look) {
    const L = normalizeLook({ ...this.look, ...look })
    const pk = KINDS[L.kind]?.profile ?? L.kind
    FillTable.get(pk, L.fill)
    if (this.prepared.has(pk)) return false
    this.prepared.add(pk)
    const geo = this.geometryFor(pk)
    const scene = new THREE.Scene()
    const keep = [new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BOTTLE_VERT, fragmentShader: bottleFrag(profileGLSL(pk)), uniforms: this.uniforms, side: THREE.FrontSide })]
    scene.add(new THREE.Mesh(geo.bottle, keep[0]))
    // the crown cap and the swing-top's parts share one shader, one-sided and two-sided
    const parts = geo.swing ? [geo.swing.stopper, geo.swing.gasket, geo.swing.arch, ...geo.swing.wires] : [geo.cap]
    for (const part of parts) {
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CAP_VERT, fragmentShader: CAP_FRAG, uniforms: this.capU, side: geo.swing ? THREE.DoubleSide : THREE.FrontSide })
      keep.push(m)
      scene.add(new THREE.Mesh(part, m))
    }
    for (const o of scene.children) o.frustumCulled = false
    try {
      this.renderer.compile(scene, this.camera)
      // Compiling isn't the whole of it: Metal (ANGLE in Chrome, and iOS's GL) builds a pipeline
      // for each shader the first time it draws into a framebuffer, ~200 ms on a Mac, which
      // stalled the first swap to each bottle. So draw it once, into one pixel of the target the
      // bottle really draws into, then redraw the frame so nothing of it is ever shown.
      if (this.bottle) {
        const r = this.renderer
        r.setRenderTarget(this.rt || null)
        r.setScissorTest(true)
        r.setScissor(0, 0, 1, 1)
        r.render(scene, this.camera)
        r.setScissorTest(false)
        r.setRenderTarget(null)
        this.render()
      }
    } catch (e) {
      this.emit('error', e)
    }
    this.keepers.push(...keep)
    return true
  }

  pivotFor(pk) {
    const p = this.frameOpts ? this.frameOpts.pivot : 0.5
    return p === 'optical' ? opticalPivot(pk) : clamp(Number.isFinite(p) ? p : 0.5, 0.3, 0.7)
  }

  // How the bottle sits in its view (the circle island frames it its own way):
  //   span   twice the bottle's reach from its pivot, as a fraction of the view's shorter side
  //   pivot  where it turns, as a fraction of its length from the base, or 'optical'
  setFrame({ span, pivot } = {}) {
    if (Number.isFinite(span)) this.frameOpts.span = clamp(span, 0.4, 0.995)
    if (pivot === 'optical' || Number.isFinite(pivot)) this.frameOpts.pivot = pivot
    this.placePivot()
    this.frame3()
  }

  // every part hangs from the pivot, so moving it shifts them all by the same amount
  placePivot() {
    if (!this.bottle) return
    const y = this.length * this.pivotFor(this.profileKind)
    const dy = y - this.pivotY
    if (Math.abs(dy) < 1e-6) return
    this.pivotY = y
    for (const o of this.group.children) o.position.y -= dy
    if (this.capRest) this.capRest.y -= dy
    this.slosh.pivotY = y
  }

  // camera framing: the bottle's reach from its pivot spans span/2 of the view's shorter side,
  // whichever way it points
  frame3() {
    const aspect = this.width && this.height ? this.width / this.height : 1
    this.camera.aspect = aspect
    const half = Math.tan(((FOV / 2) * Math.PI) / 180)
    const reach = Math.max(this.pivotY, this.length - this.pivotY)
    const span = this.frameOpts ? this.frameOpts.span : SPAN
    const viewH = (2 * reach) / span / Math.min(1, aspect)
    this.camDist = viewH / 2 / half
    this.camera.position.set(0, 0, this.camDist)
    this.camera.lookAt(0, 0, 0)
    this.camera.near = this.camDist * 0.5
    this.camera.far = this.camDist * 1.6
    this.camera.updateProjectionMatrix()
    this.viewH = viewH
  }

  setSize(width, height, renderScale = this.renderScale ?? 1) {
    this.width = Math.max(1, Math.round(width))
    this.height = Math.max(1, Math.round(height))
    this.renderScale = clamp(renderScale, 0.1, 1)
    this.renderer.setSize(this.width, this.height, false)
    if (this.rt) {
      this.rt.dispose()
      this.rt = null
    }
    if (this.renderScale < 0.999) {
      this.rt = new THREE.WebGLRenderTarget(Math.max(1, Math.round(this.width * this.renderScale)), Math.max(1, Math.round(this.height * this.renderScale)), {
        depthBuffer: true,
        magFilter: THREE.LinearFilter,
        minFilter: THREE.LinearFilter,
      })
      if (!this.blit) {
        this.blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
        this.blitScene = new THREE.Scene()
        this.blitMat = new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          uniforms: { uTex: { value: null } },
          vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: 'uniform sampler2D uTex; in vec2 vUv; layout(location = 0) out highp vec4 fragColor; void main(){ fragColor = vec4(texture(uTex, vUv).rgb, 1.0); }',
          depthTest: false,
          depthWrite: false,
        })
        this.blit = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMat)
        this.blit.frustumCulled = false
        this.blitScene.add(this.blit)
      }
    }
    this.frame3()
  }

  // ---- look ----------------------------------------------------------------------------------
  setLook(look) {
    const next = normalizeLook({ ...this.look, ...look, ...(look && look.kind && look.glass === undefined ? { glass: KINDS[look.kind]?.glass } : {}) })
    const kindChanged = next.kind !== this.kind
    this.look = next
    if (kindChanged) {
      this.build(next.kind)
      this.resetPhysics(true)
      try {
        this.renderer.compile(this.scene, this.camera)
      } catch (e) {
        this.emit('error', e)
      }
    }
    this.applyLook()
  }

  applyLook() {
    const L = this.look
    const u = this.uniforms
    const beer = BEER[L.beer] ?? BEER.pale
    u.uBeer.value.set(beer.absorb[0] * L.depth, beer.absorb[1] * L.depth, beer.absorb[2] * L.depth, L.haze)
    u.uBeerSca.value.set(...beer.scatter)
    const glass = GLASS[L.glass] ?? GLASS.flint
    u.uGlass.value.set(glass.absorb[0] * L.glassThickness, glass.absorb[1] * L.glassThickness, glass.absorb[2] * L.glassThickness, 0)
    u.uCold.value.set(L.frost, L.beads, 1, 0)
    u.uEmboss.value = Math.max(0, Object.keys(EMBOSS).indexOf(L.emboss))
    u.uEmbossDepth.value = L.embossDepth
    const rig = RIGS[L.rig] ?? RIGS.studio
    this.rigU.uRigI.value.set(L.key, L.rim, L.glow, L.top)
    this.rigU.uRigWarm.value.set(...rig.warm)
    this.rigU.uRigCard.value.set(...rig.card)
    const cap = CAPS[L.cap] ?? CAPS.silver
    this.capU.uCap.value.set(cap.color[0], cap.color[1], cap.color[2], cap.metal)
    if (this.closure === 'swing' && this.stopperParts) {
      // the gasket takes a painted cap's colour; metal caps keep the classic red rubber
      const g = cap.metal >= 0.9 ? [0.34, 0.03, 0.03] : cap.color
      this.stopperParts[1].userData.u.uCap.value.set(g[0], g[1], g[2], 0)
    }
    this.slosh.setGeometry(this.profileKind, L.fill)
    this.slosh.lively = L.lively
    this.slosh.damping = L.damping
    this.slosh.foamRate = L.foam
    this.drops.setCount(Math.round(L.drips * ND))
  }

  // ---- inputs --------------------------------------------------------------------------------
  setPose({ gravity, userAccel, rotationRate } = {}) {
    if (gravity && gravity.length === 3 && gravity.every(Number.isFinite)) this.pose.gravity = gravity
    if (userAccel && userAccel.length === 3 && userAccel.every(Number.isFinite)) this.pose.userAccel = userAccel
    if (rotationRate && rotationRate.length === 3 && rotationRate.every(Number.isFinite)) this.pose.rotationRate = rotationRate
  }

  // Words printed over the bottom of the view (the island's name and distance): the bottle eases
  // down under them. height: drawing-buffer px from the bottom; strength 0..1 (0 turns it off).
  setTextBand(height, strength = 0.72) {
    this.textBand = [Math.max(0, height || 0), clamp(strength, 0, 1)]
  }

  // A short shove of the bottle itself, device frame (m/s², like userAccel), over `seconds` on
  // a half-sine: the app gives a new bottle one as it slides in, so the beer surges and settles.
  nudge(accel, seconds = 0.25) {
    if (!accel || accel.length !== 3 || !accel.every(Number.isFinite)) return
    this.push = { a: [accel[0], accel[1], accel[2]], t: 0, T: Math.max(0.02, seconds) }
  }

  // angle: radians clockwise from screen-up. carry (optional, radians): how far the phone itself
  // turned under the bottle since the last call (the app reads it off the gyro): the needle is
  // carried back by it at once and holds its direction in the world (needle.js).
  setTarget(angle, carry = 0) {
    if (Number.isFinite(angle)) this.needle.setTarget(angle, carry)
  }

  snapNeedle(angle) {
    this.needle.snap(angle)
    this.resetPhysics(false)
  }

  // opts: search { speed, ramp } rad/s, 1/s; windDown { turns, seconds }; spin { turns };
  // pour { seconds, hold }
  trigger(name, opts = {}) {
    if (name === 'spin') this.needle.spin(opts.turns ?? this.look.spinTurns)
    else if (name === 'windDown') this.needle.windDown(opts.turns, opts.seconds)
    else if (name === 'search') this.needle.search(opts.speed ?? 6, opts.ramp ?? 2.2)
    else if (name === 'settle') this.needle.settle()
    else if (name === 'pour') {
      // the beer pours in from empty while the bottle searches: the level rises, the surface
      // churns, bubbles stream up and a head builds, then 'filled'. { hold: true } empties the
      // bottle and waits (the island is still growing, the bottle out of sight) for 'pourGo'.
      this.pour = { t: 0, T: Math.max(0.3, opts.seconds ?? 1.6), from: 0.012, to: this.look.fill, bubbleAt: 0, hold: !!opts.hold }
      this.slosh.setLiveFill(this.pour.from)
      this.slosh.foam = 0
      this.resetPhysics(false)
    } else if (name === 'pourGo') {
      if (this.pour) this.pour.hold = false
    } else if (name === 'shake') {
      this.slosh.shake(1)
      this.bubbles.burst(36, { n: this.slosh.n, d: this.slosh.d }, this.look.bubbleSize)
    } else if (name === 'arrive') {
      // You're here: the bottle stands up, and once it's upright the cap pops off
      this.arrived = true
      this.needle.setTarget(0)
      this.pop = { wait: 0.65, t: -1 }
      this.emit('arrived', {})
    } else if (name === 'depart') {
      this.arrived = false
      this.pop = null
      this.resetCap()
    }
  }

  gravityBottle() {
    return rotZ(this.pose.gravity, this.needle.angle)
  }

  resetPhysics(fresh) {
    const g = this.gravityBottle()
    const gl = Math.hypot(g[0], g[1], g[2]) || 1
    this.slosh.reset([-g[0] / gl, -g[1] / gl, -g[2] / gl])
    if (fresh) {
      this.bubbles.setGeometry(this.profileKind)
      this.drops.reset(Math.round(this.look.drips * ND), true)
    }
  }

  // ---- the loop ------------------------------------------------------------------------------
  step(dt) {
    dt = clamp(dt, 0, 1 / 15)
    if (dt <= 0) return
    const sub = Math.max(1, Math.ceil(dt * 240))
    const h = dt / sub
    let gB = this.gravityBottle()
    for (let i = 0; i < sub; i++) {
      this.needle.step(h)
      const th = this.needle.angle
      gB = rotZ(this.pose.gravity, th)
      let ua = this.pose.userAccel
      const p = this.push
      if (p) {
        const k = Math.sin(Math.PI * Math.min(1, p.t / p.T))
        ua = [ua[0] + p.a[0] * k, ua[1] + p.a[1] * k, ua[2] + p.a[2] * k]
        p.t += h
        if (p.t >= p.T) this.push = null
      }
      const aB = rotZ(ua, th)
      // the bottle's own show (searching, spinning in) sloshes the beer as hard as the physics
      // says, but only you moving the phone foams it up
      const own = this.needle.mode === 'search' || this.needle.mode === 'spin'
      this.slosh.step(h, { gravity: gB, accel: aB, omegaZ: -this.needle.vel, alphaZ: -this.needle.acc, stirScale: own ? 0.12 : 1 })
    }
    // 'facing': the neck has come round to straight ahead (a soft haptic detent in the app)
    const ahead = Math.abs(wrapPi(this.needle.angle))
    if (!this.facing && ahead < 0.07 && Math.abs(this.needle.vel) < 1.2 && this.needle.mode === 'track' && !this.arrived) {
      this.facing = true
      // at most one tap every few seconds: a phone swaying as you walk would re-arm it
      if (this.time - (this.lastFacing ?? -1e9) > 2.8) {
        this.lastFacing = this.time
        this.emit('facing', {})
      }
    } else if (this.facing && ahead > 0.16) this.facing = false
    const surf = { n: this.slosh.n, d: this.slosh.d }
    this.bubbles.step(dt, surf, { fizz: this.look.fizz, size: this.look.bubbleSize, boost: this.slosh.fizzBoost })
    this.drops.step(dt, gB)
    const n = this.slosh.n
    for (let k = 0; k < 3; k++) {
      this.fizzOff[k] += n[k] * 38 * dt
      if (Math.abs(this.fizzOff[k]) > 3.2 * 4096) this.fizzOff[k] = 0
    }
    this.stepPour(dt)
    this.stepPop(dt)
    this.gush = this.gush ?? 0
    if (this.gushTarget) {
      this.gush = Math.min(1, this.gush + dt / 1.3)
      if (this.gush >= 1) this.gushTarget = 0
    } else this.gush = Math.max(0, this.gush - dt / 4.5)
    // gyro parallax: the lights swim a few degrees as the phone turns, then settle back
    const rr = this.pose.rotationRate
    const decay = Math.exp(-dt / 1.1)
    this.tilt[0] = clamp((this.tilt[0] + rr[0] * dt * 0.35) * decay, -0.12, 0.12)
    this.tilt[1] = clamp((this.tilt[1] + rr[1] * dt * 0.35) * decay, -0.12, 0.12)
    this.time += dt
  }

  // The pour: fast at first, easing as it tops up (an ease-out on the level), like a tap.
  stepPour(dt) {
    const p = this.pour
    if (!p || p.hold) return
    p.t += dt
    const u = Math.min(1, p.t / p.T)
    const e = 1 - Math.pow(1 - u, 2.2)
    const f = p.from + (p.to - p.from) * e
    if (u >= 1) {
      this.pour = null
      this.slosh.setLiveFill(null)
      this.emit('filled', {})
      return
    }
    this.slosh.setLiveFill(f)
    // the stream churns the surface and lifts a head of foam; both fade as it slows
    const rate = 1 - u
    this.slosh.ripple = Math.max(this.slosh.ripple, 0.32 * rate) // the slosh keeps ripple under ~0.3
    this.slosh.foam = Math.min(0.9, this.slosh.foam + dt * (0.55 + 0.35 * this.look.foam) * rate)
    this.slosh.fizzBoost = Math.max(this.slosh.fizzBoost, 0.8 * rate)
    p.bubbleAt -= dt
    if (p.bubbleAt <= 0) {
      p.bubbleAt = 0.12
      this.bubbles.burst(Math.round(6 + 8 * rate), { n: this.slosh.n, d: this.slosh.d }, this.look.bubbleSize)
    }
  }

  // The cap flies off in a short arc, turning, and is gone; the beer gushes foam up the neck.
  stepPop(dt) {
    const p = this.pop
    if (!p || !this.cap) return
    if (p.t < 0) {
      p.wait -= dt
      if (p.wait <= 0) {
        p.t = 0
        this.slosh.shake(0.7)
        this.slosh.foam = Math.min(3, this.slosh.foam + 1.2 * Math.max(0.35, this.look.foam))
        this.bubbles.burst(48, { n: this.slosh.n, d: this.slosh.d }, this.look.bubbleSize)
        this.gushTarget = 1
        this.emit('pop', {})
      }
      return
    }
    p.t = Math.min(1, p.t + dt / 0.6)
    const e = 1 - Math.pow(1 - p.t, 3)
    if (this.closure === 'swing') {
      // flip the stopper open about its hinge, with a little overshoot and settle
      const k = p.t < 1 ? Math.sin(p.t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1
      this.capPivot.rotation.z = -2.45 * Math.min(1.06, k)
      if (p.t >= 1) p.done = true
      return
    }
    const L = this.length
    // up and off to the right in a short arc, turning, shrinking away at the end
    const r0 = this.capRest
    this.capPivot.position.set(r0.x + e * L * 0.12, r0.y + e * L * 0.2 - p.t * p.t * L * 0.06, 0)
    this.capPivot.rotation.z = -e * 2.2
    const sc = p.t < 0.6 ? 1 : 1 - (p.t - 0.6) / 0.4
    this.capPivot.scale.setScalar(Math.max(0.001, sc))
    if (p.t >= 1) {
      this.capPivot.visible = false
      p.done = true
    }
  }

  resetCap() {
    if (!this.capPivot) return
    this.capPivot.visible = true
    // back where build() put it (a swing-top's pivot is its hinge, off the axis)
    if (this.capRest) this.capPivot.position.copy(this.capRest)
    this.capPivot.rotation.set(0, 0, 0)
    this.capPivot.scale.setScalar(1)
    this.gush = 0
  }

  updateUniforms() {
    const th = this.needle.angle
    this.group.rotation.z = -th
    this.scene.updateMatrixWorld(true)
    const inv = new THREE.Matrix4().copy(this.bottle.matrixWorld).invert()
    this.rigU.uCam.value.copy(this.camera.position).applyMatrix4(inv)
    // bottle-space direction -> rig space (the rig is fixed to the phone; optionally to the bottle)
    const par = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.tilt[0], this.tilt[1], 0, 'XYZ'))
    const toWorld = this.look.followBottle ? new THREE.Matrix4() : new THREE.Matrix4().makeRotationZ(-th)
    this.rigU.uB2R.value.setFromMatrix4(new THREE.Matrix4().multiplyMatrices(par, toWorld))
    const u = this.uniforms
    const s = this.slosh
    u.uTime.value = this.time
    u.uPixMM.value = this.viewH / Math.max(1, this.height * (this.rt ? this.renderScale : 1))
    u.uSurf.value.set(s.n[0], s.n[1], s.n[2], s.d)
    u.uE1.value.set(...s.e1)
    u.uE2.value.set(...s.e2)
    u.uFoot.value.set(...s.foot)
    for (let k = 0; k < 8; k++) u.uModes.value[k] = s.a[k]
    u.uRipple.value.set(s.ripple, 0.9, 14, this.time)
    const L = this.look
    // a poured beer always wears a head (L.head: up to ~7 mm at rest); what the motion whips
    // up sits on top of it. Foam keeps its volume: spread over a big surface (the bottle lying
    // down, or the phone flat) it's thinner, but never less than a third
    const area = Math.max(400, (Math.PI / 4) * s.foot[1] * s.foot[3])
    const spread = clamp(2600 / area, 0.34, 1)
    const head = (L.head * 7) / 6.5
    u.uFoam.value.set((head + s.foam) * Math.sqrt(spread), clamp(L.fizz * (0.28 + 0.5 * s.fizzBoost), 0, 1), L.bubbleSize, 1.1)
    u.uFizzOff.value.set(...this.fizzOff)
    // gl_FragCoord is in the target's pixels when drawing at a reduced scale
    const tb = this.textBand || [0, 0]
    this.rigU.uTextBand.value.set(tb[0] * (this.rt ? this.renderScale : 1), tb[1])
    u.uGush.value = this.gush || 0
  }

  render() {
    if (!this.bottle) return
    this.updateUniforms()
    const r = this.renderer
    if (this.rt) {
      r.setRenderTarget(this.rt)
      r.render(this.scene, this.camera)
      r.setRenderTarget(null)
      this.blitMat.uniforms.uTex.value = this.rt.texture
      r.render(this.blitScene, this.blitCam)
    } else {
      r.render(this.scene, this.camera)
    }
    if (this.native && this.gl.endFrameEXP) this.gl.endFrameEXP()
  }

  frame(dt) {
    if (this.native && this.gl.flushEXP) this.gl.flushEXP()
    this.adapt(dt)
    this.step(dt)
    this.render()
  }

  // Quality: 1 is everything; lower trims the fizz samples and the fine bead layer. In auto mode
  // it steps down after ~1.5 s of slow frames and back up after ~5 s of fast ones.
  setQuality(q, auto = false) {
    this.quality = clamp(q, 0.5, 1)
    this.autoQuality = auto
    if (this.uniforms) this.uniforms.uQuality.value = this.quality
  }

  adapt(dt) {
    if (!this.autoQuality || !(dt > 0)) return
    if (dt > 0.026) {
      this.slowFor += dt
      this.fastFor = 0
    } else if (dt < 0.0185) {
      this.fastFor += dt
      this.slowFor = Math.max(0, this.slowFor - dt)
    }
    if (this.slowFor > 1.5 && this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality - 0.25)
      this.slowFor = 0
      this.emit('quality', this.quality)
    } else if (this.slowFor > 2.5 && this.renderScale > this.minScale + 0.01) {
      // still slow at the lowest quality: draw fewer pixels (into a target, upscaled)
      this.setSize(this.width, this.height, Math.max(this.minScale, this.renderScale - 0.2))
      this.slowFor = 0
      this.emit('quality', this.quality * this.renderScale)
    } else if (this.fastFor > 8 && this.renderScale < this.maxScale - 0.01) {
      this.setSize(this.width, this.height, Math.min(this.maxScale, this.renderScale + 0.2))
      this.fastFor = 0
      this.emit('quality', this.quality * this.renderScale)
    } else if (this.fastFor > 5 && this.quality < 1) {
      this.quality = Math.min(1, this.quality + 0.25)
      this.fastFor = 0
      this.emit('quality', this.quality)
    }
    this.uniforms.uQuality.value = this.quality
  }

  // A repeatable frame for stills and thumbnails: settle the beer, grow the bubble strings, draw.
  renderStill({ t = 1.5, seed = this.seed, warm = 2.5 } = {}) {
    // a still never carries the live state: no gyro parallax, the cap on, no gush, no pour
    this.tilt = [0, 0]
    this.pop = null
    if (this.pour) {
      this.pour = null
      this.slosh.setLiveFill(null)
    }
    this.gushTarget = 0
    this.gush = 0
    this.resetCap()
    this.rngImpl = makeRng(seed)
    this.resetPhysics(true)
    const surf = { n: this.slosh.n, d: this.slosh.d }
    for (let k = 0; k < Math.round(warm * 30); k++) {
      this.bubbles.step(1 / 30, surf, { fizz: this.look.fizz, size: this.look.bubbleSize, boost: 0 })
    }
    this.time = t
    this.fizzOff = [this.slosh.n[0] * 38 * t, this.slosh.n[1] * 38 * t, this.slosh.n[2] * 38 * t]
    this.render()
  }

  // Nothing is moving: the needle has landed, the beer is still and the phone isn't turning under
  // the bottle (the host may drop to 30 fps).
  isCalm() {
    const n = this.needle
    return !this.push && !this.pour && n.mode === 'track' && Math.abs(n.lastCarry || 0) < 0.002 && Math.abs(n.vel) < 0.05 && Math.abs(wrapPi(n.target - n.angle)) < 0.012 && this.slosh.agitation < 0.004 && !(this.pop && !this.pop.done) && (this.gush || 0) < 0.01 && this.slosh.foam < 0.12
  }

  stats() {
    return {
      angle: this.needle.angle,
      target: this.needle.target,
      surface: { n: [...this.slosh.n], d: this.slosh.d, foot: [...this.slosh.foot], modes: Array.from(this.slosh.a) },
      foam: this.slosh.foam,
      agitation: this.slosh.agitation,
      bubbles: this.bubbles.count,
    }
  }

  dispose() {
    this.disposeMeshes()
    for (const m of this.keepers) m.dispose()
    this.keepers = []
    for (const g of this.geoCache.values()) {
      for (const x of [g.bottle, g.cap, ...(g.swing ? [g.swing.stopper, g.swing.gasket, g.swing.arch, ...g.swing.wires] : [])]) if (x) x.dispose()
    }
    this.geoCache.clear()
    if (this.rt) this.rt.dispose()
    if (this.blit) {
      this.blit.geometry.dispose()
      this.blitMat.dispose()
    }
    try {
      this.renderer.dispose()
    } catch {}
    this.listeners = {}
  }
}
