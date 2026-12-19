// The Writer's 3D scene (v10, 2026-12-14): the column turntable (turntable.js) on a desk of charcoal felt
// under one big soft light (space.js), and over it a row of records floating in the air (carousel.js),
// the blank first, the one in focus straight over the machine, so it drops straight down into it. A
// long lens on the machine. Three framings, each reached in one eased move:
//   'row'    the records at eye level, the column's top under the one in focus, through a wider lens
//            (ROW_FOV), so the stacked records' near edges stand bigger than their far ones;
//   'deck'   the machine from the front, a little from the left and above, a record standing in it,
//            the boom out to its left;
//   'close'  straight on at the print point as the head writes or reads (David, 2026-12-14: "I want it
//            to be in focus so I can see the visualizations take place and then get printed"; v11b: "then
//            we can focus on that, perhaps to show it being printed"): the point in the middle, the head
//            sitting on the record straight under it, its screen showing the plate live, and the frames
//            coming out from under its edge and rising up the record, curving right as they go. From
//            above, so the head, in front, never hides the spot or what rises from it, and a hair to the
//            right, so the head reads solid while its slit still sits under the spot.
// No vignette, no spot, no bloom, no glow.
//
// It draws into a 4× multisampled half-float target, then one output pass writes the canvas: AgX and
// sRGB where the scene is lit (alpha 1), the values as they are where an image surface wrote them
// (alpha 0: the records' prints and labels, the head's glass, the key's light), mixed along their edges.
//
//   const sc = new WriterScene({ live })
//   sc.render(renderer)
//   sc.setView(name, seconds?)    'row' | 'deck' | 'close': the camera glides there
//   sc.view, sc.viewAt            where it's going, and how far there it is (0 … 1)
//   sc.turntable                  (turntable.js)
//   sc.sparks                     (sparks.js)
//   sc.hold(record)               a record into the scene (its holder: place it with sc.place)
//   sc.drop(record)               out of it
//   sc.place(record, pose)        { x, y, z, yaw, tilt, spin }: where it is, its turn about the vertical,
//                                 its tilt from lying flat (π/2: upright, its face to the front), and
//                                 its turn about its own axis (counter-clockwise, seen from its face)
//   rowPose(o, { spin, bob })    the pose of a record o places from the row's focus (carousel.js slot:
//                                 square to you in focus, turned toward it in the stacks)
//   platterPose(spin)             a record on the platter (upright, its face to the front)
//   blendPose(a, b, u)            between two poses (u: 0 … 1)
//   sc.pick(clientX, clientY)     { kind: 'record', record, x, y } (x, y: the record's own frame, cm) |
//                                 { kind: 'key' | 'play' | 'eject' | 'head' } | null
//   sc.ray(clientX, clientY)
//   sc.project(p)                 where a world point falls on the page (CSS px)
//   sc.glassRect(mesh?)           the head's screen (or another mesh) on the page (CSS px)
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { FS_HEADER, TONEMAP } from '../render/shaders/common.glsl.js'
import { RECORD_R } from './groove.js'
import { setVinylEnv } from './record.js'
import { VISIBLE, slot } from './carousel.js'
import { installSoftShadows } from './softShadows.js'
import { makeSpace, studio, vinylStudio } from './space.js'
import { Sparks } from './sparks.js'
import { DECK, HUB, buildTurntable } from './turntable.js'

const FOV = 18 // vertical, degrees: a long lens on the machine
const ROW_FOV = 30 // and a wider one on the row, so a turned record's near edge stands bigger than its far one (v11: "be 3D objects")
const VIEW_S = 1.4 // the camera's glide between framings
const EXPOSURE = 1.0
const ENV = 1.0
export const SLIDE = 0.15 // a record drops in and lifts out this far in front of the mat
// the row's middle, in the air over the machine: the record in focus (slot 0, brought forward) straight
// over the platter, its foot a few cm over the panel's arch, so it drops straight down into its place
export const ROW = { x: HUB.x, y: DECK.bounds.y1 + 3.5 + RECORD_R, z: HUB.z + SLIDE - slot(0).z }
const deg = (d) => (d * Math.PI) / 180
export const CLOSE = { az: 3, el: 6, w: 17.5, dx: 0.6, up: 5.4, down: 6.0 } // the close framing: its bearing and height (degrees), its width (cm), its middle right of the spot, and the room over the spot (what it prints, rising) and under it (the head, and the awake dock under its screen: writer-check page) (cm)
const inOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2)

const OUTPUT_FS = /* glsl */ `${FS_HEADER}
${TONEMAP}
uniform sampler2D uScene;
uniform float uExposure;
out vec4 fragColor;
void main() {
  vec4 c = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0);
  vec3 lit = srgbEncode(agx(max(c.rgb, 0.0) * uExposure));
  fragColor = vec4(mix(clamp(c.rgb, 0.0, 1.0), lit, clamp(c.a, 0.0, 1.0)), 1.0);
}
`

export function rowPose(o, { spin = 0, bob = 0 } = {}) {
  const s = slot(o)
  return { x: ROW.x + s.x, y: ROW.y + bob, z: ROW.z + s.z, yaw: s.yaw, tilt: Math.PI / 2, spin, hidden: s.hidden }
}

export function platterPose(spin) {
  return { x: HUB.x, y: HUB.y, z: HUB.z, yaw: 0, tilt: Math.PI / 2, spin, hidden: false }
}

export function blendPose(a, b, u) {
  const m = (p, q) => p + (q - p) * u
  return { x: m(a.x, b.x), y: m(a.y, b.y), z: m(a.z, b.z), yaw: m(a.yaw, b.yaw), tilt: m(a.tilt, b.tilt), spin: m(a.spin, b.spin), hidden: u < 0.5 ? a.hidden : b.hidden }
}

export class WriterScene {
  constructor({ live }) {
    const scene = new THREE.Scene()
    this.scene = scene
    this.camera = new THREE.PerspectiveCamera(FOV, 1.6, 2, 4000)
    this.space = makeSpace(scene)
    this.key = this.space.key
    installSoftShadows(this.key, { reach: 40 })

    this.turntable = buildTurntable(live)
    scene.add(this.turntable.group)
    this.sparks = new Sparks()
    scene.add(this.sparks.mesh)
    this.holders = new Map()

    this.view = 'row'
    this.closeView = { ...CLOSE }
    this.from = null
    this.viewT0 = -1e9
    this.viewS = VIEW_S
    this.viewAt = 1
    this.pose = null
    this.box = null
    this.output = new Engine.Pass({ fragmentShader: OUTPUT_FS, uniforms: { uScene: { value: null }, uExposure: { value: EXPOSURE } } })
    this.target = null
    this.envReady = false
    this.raycaster = new THREE.Raycaster()
    this.clear = new THREE.Color(0, 0, 0)
  }

  add(o) {
    this.scene.add(o)
    return o
  }

  hold(record) {
    if (this.holders.has(record)) return
    const holder = new THREE.Group()
    const tilt = new THREE.Group()
    holder.add(tilt)
    tilt.add(record.group)
    this.scene.add(holder)
    this.holders.set(record, { holder, tilt })
  }

  drop(record) {
    const h = this.holders.get(record)
    if (!h) return
    this.scene.remove(h.holder)
    h.tilt.remove(record.group)
    this.holders.delete(record)
  }

  place(record, pose) {
    const h = this.holders.get(record)
    if (!h) return
    h.holder.visible = !pose.hidden
    h.holder.position.set(pose.x, pose.y, pose.z)
    h.holder.rotation.set(0, pose.yaw, 0)
    h.tilt.rotation.set(pose.tilt, 0, 0)
    record.group.rotation.set(0, pose.spin, 0)
  }

  setView(name, seconds = VIEW_S) {
    if (name === this.view) return
    this.from = { name: this.view, pose: this.pose }
    this.view = name
    this.viewT0 = performance.now() / 1000
    this.viewS = seconds
    this.viewAt = 0
  }

  // a framing: the camera's target, its bearing round it (az, from the front; el, above), its lens
  // (fov, vertical degrees) and its distance, so that a box `w` × `h` cm round the target fills the view
  framing(name, aspect) {
    const fit = (w, h, fov = FOV) => {
      const t = Math.tan(deg(fov / 2))
      return Math.max(h / 2 / t, w / 2 / (t * aspect))
    }
    const B = DECK.bounds
    if (name === 'deck') {
      // the whole machine, a record standing in it and the boom out to its left, from a little left of
      // the front and above
      return { target: new THREE.Vector3((B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2 + 0.3, HUB.z), az: deg(-6), el: deg(8), fov: FOV, dist: fit(B.x1 - B.x0 + 7, B.y1 - B.y0 + 6) }
    }
    if (name === 'close') {
      // straight on at the print point: the head under it with its screen, the frames rising from it
      const s = this.turntable.spot
      const C = this.closeView
      return { target: new THREE.Vector3(s.x + C.dx, s.y + (C.up - C.down) / 2, HUB.z + 0.8), az: deg(C.az), el: deg(C.el), fov: FOV, dist: fit(C.w, C.up + C.down) }
    }
    // the row: the record in focus and the stacks either side, the column's top and its round window
    // under it
    const top = ROW.y + RECORD_R + 4
    const foot = HUB.y - DECK.window.r - 2
    // the last of each stack whole: its edge turned toward you stands nearer than the target, so the width
    // it needs is measured there (writer-check row)
    const end = slot(VISIBLE)
    const reach = end.x + RECORD_R * Math.cos(end.yaw) + 1
    const near = end.z + RECORD_R * Math.abs(Math.sin(end.yaw)) - 6
    const wide = reach / (Math.tan(deg(ROW_FOV / 2)) * aspect) + near
    return { target: new THREE.Vector3(ROW.x, (top + foot) / 2, ROW.z + 6), az: 0, el: deg(5), fov: ROW_FOV, dist: Math.max(fit(0, top - foot, ROW_FOV), wide) }
  }

  placeCamera(pose) {
    const { target, az, el, dist } = pose
    this.camera.position.set(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az))
    this.camera.lookAt(target)
  }

  frame(width, height) {
    const aspect = width / Math.max(1, height)
    const now = performance.now() / 1000
    const u = Math.min(1, Math.max(0, (now - this.viewT0) / this.viewS))
    this.viewAt = u
    const to = this.framing(this.view, aspect)
    let pose = to
    if (u < 1 && this.from?.pose) {
      const a = this.from.pose
      const e = inOut(u)
      pose = {
        target: a.target.clone().lerp(to.target, e),
        az: a.az + (to.az - a.az) * e,
        el: a.el + (to.el - a.el) * e,
        dist: a.dist * Math.pow(to.dist / a.dist, e), // (a push in reads even when it's measured in ratios)
        fov: a.fov + (to.fov - a.fov) * e,
      }
    }
    this.pose = pose
    this.camera.aspect = aspect
    this.camera.fov = pose.fov
    this.placeCamera(pose)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    // the key's shadow box: the machine alone when we're on it, else the row and the machine
    const near = this.view !== 'row' ? u > 0.5 : u < 0.5 && this.from?.name !== 'row'
    const box = near ? 'near' : 'wide'
    if (box !== this.box) {
      this.box = box
      if (near) this.space.aim(HUB.x, HUB.y * 0.8, 0, 68, 90)
      else this.space.aim(ROW.x, ROW.y / 2, ROW.z, 330, 260)
    }
  }

  render(renderer) {
    const r = renderer
    if (!this.envReady) {
      r.shadowMap.enabled = true
      r.shadowMap.type = THREE.BasicShadowMap // a plain depth map, read by softShadows.js
      const pm = new THREE.PMREMGenerator(r)
      this.scene.environment = pm.fromScene(studio(), 0.02, 0.1, 1000).texture // far enough for the whole room
      this.scene.environmentIntensity = ENV
      const vinyl = pm.fromScene(vinylStudio(), 0.02, 0.1, 1000).texture
      setVinylEnv(vinyl)
      for (const rec of this.holders.keys()) rec.setEnv(vinyl)
      pm.dispose()
      this.envReady = true
    }
    const s = Engine.size()
    const W = Math.max(1, Math.round(s.width * s.dpr))
    const H = Math.max(1, Math.round(s.height * s.dpr))
    if (!this.target || this.target.width !== W || this.target.height !== H) {
      this.target?.dispose()
      this.target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, stencilBuffer: false })
    }
    const now = performance.now() / 1000
    this.onFrame?.(now)
    this.frame(s.width, s.height)
    this.turntable.update(now)
    this.sparks.update(now, W, H)
    r.setRenderTarget(this.target)
    r.setClearColor(this.clear, 1)
    r.clear(true, true, false)
    r.render(this.scene, this.camera)
    this.output.uniforms.uScene.value = this.target.texture
    this.output.render(null)
  }

  ray(clientX, clientY) {
    const rect = Engine.getCanvas().getBoundingClientRect()
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    return this.raycaster
  }

  /** What's under the pointer: a record (where on it, in its own frame), a key, the head. */
  pick(clientX, clientY) {
    const rc = this.ray(clientX, clientY)
    const T = this.turntable
    const parts = new Map([
      [T.key, 'key'],
      [T.play, 'play'],
      [T.eject, 'eject'],
      [T.head, 'head'],
    ])
    const objs = [...parts.keys(), ...[...this.holders.values()].filter((h) => h.holder.visible).map((h) => h.holder)]
    const hits = rc.intersectObjects(objs, true)
    for (const h of hits) {
      let o = h.object
      while (o && !parts.has(o) && !o.userData.record) o = o.parent
      if (!o) continue
      if (parts.has(o)) return { kind: parts.get(o) }
      const local = o.worldToLocal(h.point.clone())
      return { kind: 'record', record: o.userData.record, x: local.x, y: -local.z }
    }
    return null
  }

  /** Where a world point falls on the page, CSS px from the canvas's top left (for the checks). */
  project(p) {
    const v = (p.isVector3 ? p.clone() : new THREE.Vector3(...p)).project(this.camera)
    const s = Engine.size()
    return [((v.x + 1) / 2) * s.width, ((1 - v.y) / 2) * s.height]
  }

  /** The head's screen (or another mesh) on the page (CSS px): its bounding box. */
  glassRect(mesh = this.turntable.glass) {
    const g = mesh
    g.updateMatrixWorld()
    const box = new THREE.Box3().setFromObject(g)
    const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => this.project([i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z]))
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
  }
}
