// The Writer's space: the device stands on charcoal wool felt (it takes the shake out of the table, and
// it's dark, so the plate's light is the brightest thing there), a seamless sweep as a product
// photographer lays one: flat under the machine, curving up into a wall well behind it, so a view from
// the front never meets a horizon (v8: the upright machine is seen from the front). Lit by one big soft light
// up and to the left, in front, as a product photographer would light a small metal thing. The metal
// reflects a dark studio: the softbox that is the key light, a dim panel over the camera for the
// faces, a strip behind on the right for the edges facing away, a dark floor. No glow, no pool of
// light, no vignette: the felt is evenly lit, the device's shadow falls on it.
//
//   KEY                         the key light's direction (to the light)
//   const sp = makeSpace(scene)
//   sp.key                      the DirectionalLight (it casts the soft shadows)
//   sp.aim(x, y, z, span, deep) the key's shadow box (cm: its middle, its size across and along the
//                               light); one box covers the machine and the Rolls
//   studio()                    the studio scene the metal reflects, for PMREM
//   vinylStudio()               the darker one the records reflect
import * as THREE from 'three'
import { materials } from './materials.js'

export const KEY = new THREE.Vector3(-0.46, 0.72, 0.52).normalize()
const KEY_LUX = 2.6
const FILL = new THREE.Vector3(0.7, 0.35, 0.62).normalize() // a faint fill from the right, no shadow
const FILL_LUX = 0.18
export const DESK = 3000 // the felt's width, and how far it runs (cm): past every framing's edge
const SWEEP = { z: -95, r: 70 } // where the floor starts to curve up (cm), and how wide the curve is
const BOX = { x: 22, y: 3, z: -6, span: 92, deep: 100 } // the key's shadow box (cm)

export function makeSpace(scene) {
  const M = materials()
  const desk = new THREE.Mesh(sweep(), M.felt)
  // the felt takes little of the room's light: the key is what lights it, so its shadows are deep
  M.felt.envMapIntensity = 0.1
  desk.receiveShadow = true
  desk.name = 'desk'
  scene.add(desk)

  const key = new THREE.DirectionalLight(0xffffff, KEY_LUX)
  key.castShadow = true
  key.shadow.mapSize.set(4096, 4096)
  key.shadow.bias = -0.00012
  key.shadow.normalBias = 0.01
  scene.add(key, key.target)
  const fill = new THREE.DirectionalLight(0xffffff, FILL_LUX)
  fill.position.copy(FILL).multiplyScalar(100)
  scene.add(fill)

  const sp = {
    key,
    desk,
    // the shadow box: square to the light, `span` cm across round (x, y, z), `deep` cm along it
    aim(x, y, z, span, deep = 100) {
      key.target.position.set(x, y, z)
      key.position.set(x, y, z).addScaledVector(KEY, deep / 2 + 10)
      const c = key.shadow.camera
      c.left = -span / 2
      c.right = span / 2
      c.top = span / 2
      c.bottom = -span / 2
      c.near = 10
      c.far = deep + 10
      c.updateProjectionMatrix()
      key.target.updateMatrixWorld()
      key.updateMatrixWorld()
    },
  }
  // one box for all of it: the machine, its shadow on the felt, and the Rolls beside it
  sp.aim(BOX.x, BOX.y, BOX.z, BOX.span, BOX.deep)
  return sp
}

// the felt: a floor from the front to SWEEP.z, a quarter circle up, and a wall; uv in cm along it
function sweep() {
  const prof = [[DESK / 2, 0, 0, 1, 0]] // z, y, normal (y, z), and the run (cm)
  const at = (z, y, ny, nz) => {
    const p = prof[prof.length - 1]
    prof.push([z, y, ny, nz, p[4] + Math.hypot(z - p[0], y - p[1])])
  }
  at(SWEEP.z, 0, 1, 0)
  for (let i = 1; i <= 24; i++) {
    const f = (i / 24) * (Math.PI / 2)
    at(SWEEP.z - SWEEP.r * Math.sin(f), SWEEP.r * (1 - Math.cos(f)), Math.cos(f), Math.sin(f))
  }
  at(SWEEP.z - SWEEP.r, DESK / 2, 0, 1)
  const pos = []
  const nor = []
  const uv = []
  const index = []
  for (let j = 0; j < prof.length; j++) {
    const [z, y, ny, nz, run] = prof[j]
    for (const x of [-DESK / 2, DESK / 2]) {
      pos.push(x, y, z)
      nor.push(0, ny, nz)
      uv.push(x, run)
    }
    if (j > 0) {
      const a = 2 * (j - 1)
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  return g
}

const ease = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// a dark dome, a little lighter overhead
function dome(s, low, high) {
  const g = new THREE.SphereGeometry(300, 64, 32)
  const dp = g.getAttribute('position')
  const dc = new Float32Array(dp.count * 3)
  for (let i = 0; i < dp.count; i++) {
    const u = Math.min(1, Math.max(0, (dp.getY(i) / 300 + 0.15) / 0.9))
    dc.fill(low + (high - low) * u * u * (3 - 2 * u), 3 * i, 3 * i + 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(dc, 3))
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
}

// a panel `dist` cm out along `dir`, facing the middle, its radiance at(x, y) across it (−1 … 1)
function panel(s, w, h, dir, dist, at) {
  const g = new THREE.PlaneGeometry(w, h, 24, 24)
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  m.position.copy(dir.clone().normalize().multiplyScalar(dist))
  m.lookAt(0, 0, 0)
  m.updateMatrixWorld()
  const p = g.getAttribute('position')
  const c = new Float32Array(p.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    c.fill(at(v.x / (w / 2), v.y / (h / 2)), 3 * i, 3 * i + 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  s.add(m)
}

// a direction from its bearing (degrees round from the front, +z, toward +x) and its height (degrees)
const toward = (az, el) => {
  const a = (az * Math.PI) / 180
  const e = (el * Math.PI) / 180
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
}

// The studio the metal reflects, in linear radiance. A panel `at(direction)` bright across it, facing
// the middle.
export function studio() {
  const s = new THREE.Scene()
  dome(s, 0.008, 0.078)
  // the softbox: the key light itself, big and soft, its edge falling off over its last fifth
  panel(s, 110, 110, KEY, 120, (x, y) => 3.2 * (1 - ease(0.78, 1, Math.max(Math.abs(x), Math.abs(y)))))
  // over the camera: what the faces turned to it reflect, brighter toward the key's side and the top
  panel(s, 160, 70, new THREE.Vector3(0, 0.45, 1), 130, (x, y) => 0.5 + 0.3 * ease(1, -1, x) + 0.15 * ease(-1, 1, y))
  // a white card low in front, as a photographer sets under the lens: the faces turned to the camera
  // reflect it (from a little above they'd see the dark felt), so the metal reads light, not grey
  panel(s, 220, 60, new THREE.Vector3(0, -0.12, 1), 125, (x) => 0.55 + 0.2 * ease(1, -1, x))
  // a broad panel overhead, dimmer than the key: the tops read as satin metal, not a dark mirror
  panel(s, 170, 170, new THREE.Vector3(0.1, 1, -0.15), 130, (x, y) => 0.55 * (1 - ease(0.6, 1, Math.max(Math.abs(x), Math.abs(y)))))
  // a strip behind on the right: the edges facing away catch a line of it
  panel(s, 26, 140, new THREE.Vector3(0.9, 0.25, -0.55), 120, () => 1.5)
  // the floor: the felt, dark
  panel(s, 260, 260, new THREE.Vector3(0, -1, 0.05), 110, () => 0.012)
  return s
}

// The studio the records reflect. A record is black lacquer, so it should read black, with light only
// where a light is: no card or panel behind the camera (they turned the records grey). The key's
// softbox; two tall strips in front, off to either side, so a record turning in the row catches one as
// a band sliding across it; a long soft strip high behind, for the record lying on the platter.
export function vinylStudio() {
  const s = new THREE.Scene()
  dome(s, 0.003, 0.02)
  panel(s, 110, 110, KEY, 120, (x, y) => 3.2 * (1 - ease(0.78, 1, Math.max(Math.abs(x), Math.abs(y)))))
  const strip = (k) => (x, y) => k * (1 - ease(0.55, 1, Math.abs(x))) * (1 - ease(0.8, 1, Math.abs(y)))
  panel(s, 16, 150, toward(-40, 4), 120, strip(0.95))
  panel(s, 16, 150, toward(54, 4), 120, strip(0.65))
  panel(s, 220, 36, toward(180, 64), 130, (x, y) => 0.5 * (1 - ease(0.6, 1, Math.abs(x))) * (1 - ease(0.3, 1, Math.abs(y))))
  panel(s, 260, 260, new THREE.Vector3(0, -1, 0.05), 110, () => 0.006)
  return s
}
