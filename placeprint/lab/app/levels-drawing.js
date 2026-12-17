// The drawing over the levels, as an exploded view is drawn: four posts down through the corners of
// every level (where they'd meet if laid back down), each level's edges run on past its corners (a
// printer's trim marks), a plumb line from you on the print down through every level to the ground
// under you, the print's size and the ground's, and a ruler up the relief, marked every fifth line. What a
// level hides is still drawn, fainter and dashed, as a technical drawing draws hidden edges.
//
// The lines are three.js's (screen-wide hairlines that sit in the scene, so the levels hide them); the
// words for the sizes are set flat by the view (labels()), so they never lean or turn upside down.
import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { BASE } from './levels-art.js'

const HW = 0.5 // a level's half width and half height (print widths)
const HH = 0.75
const OVER = 0.018 // a trim mark starts this far past its corner
const TRIM = 0.062 // and runs this far
const DIM = 0.074 // a size is drawn this far out from its edge (across the trim marks)
const SLASH = 0.011 // the slash at each end of a size
const RING = 0.045 // the ring round you on each level
const POST = 0.1 // the posts run on past the top and the bottom

const STYLES = {
  post: { w: 0.75, a: 0.3, dash: 0.012, gap: 0.01 },
  plumb: { w: 1, a: 0.62, dash: 0.0036, gap: 0.0095 },
  mark: { w: 0.85, a: 0.46 },
}
const HIDDEN = 0.3 // a hidden line's share of its seen strength

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// --- shapes (flat lists of segment ends: x, y, z, x, y, z, …) ---
function trims(z) {
  const out = []
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = sx * HW
      const y = sy * HH
      out.push(x + sx * OVER, y, z, x + sx * (OVER + TRIM), y, z) // the edge across, run on
      out.push(x, y + sy * OVER, z, x, y + sy * (OVER + TRIM), z) // the edge down, run on
    }
  return out
}
function ring(r, z, n = 56) {
  const out = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const b = ((i + 1) / n) * Math.PI * 2
    out.push(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(b) * r, Math.sin(b) * r, z)
  }
  return out
}
// a size along x (at height y) or along y (at x), between the trim marks, a slash at each end
const sizeX = (y, z) => [-HW, y, z, HW, y, z, -HW - SLASH, y - SLASH, z, -HW + SLASH, y + SLASH, z, HW - SLASH, y - SLASH, z, HW + SLASH, y + SLASH, z]
const sizeY = (x, z) => [x, -HH, z, x, HH, z, x - SLASH, -HH - SLASH, z, x + SLASH, -HH + SLASH, z, x - SLASH, HH - SLASH, z, x + SLASH, HH + SLASH, z]

const km = (m) => (m >= 9500 ? `${Math.round(m / 1000)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`)
const roundM = (m) => (Math.abs(m) >= 1000 ? Math.round(m / 10) * 10 : Math.abs(m) >= 100 ? Math.round(m / 5) * 5 : Math.round(m))
const metres = (m) => `${roundM(m).toLocaleString('en-GB')} m`

const NODE_VERT = `
attribute float aSize;
uniform float uScale;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale;
}`
const NODE_FRAG = `
uniform vec3 uInk;
uniform float uOpacity;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float a = 1.0 - smoothstep(1.0 - 2.0 * fwidth(r), 1.0, r);
  gl_FragColor = vec4(uInk, a * uOpacity);
  #include <colorspace_fragment>
}`

export class Drawing {
  /** items: the view's levels ({ key, obj }), each drawing's own marks go on its level */
  constructor(scene, items, pixelRatio) {
    this.mats = [] // { mat, owner ('stack' or a level), a }
    this.alpha = { stack: 0 }
    this.stack = new THREE.Group() // in the stack's own frame (set each frame from its pose)
    scene.add(this.stack)
    this.posts = this.lines('post', 'stack', this.stack, [0, 0, 0, 0, 0, 1])
    this.plumb = this.lines('plumb', 'stack', this.stack, [0, 0, 0, 0, 0, 1])
    // the ends of the posts, and the plumb line's under the ground
    const ng = new THREE.BufferGeometry()
    ng.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3))
    ng.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array([4, 4, 4, 4, 4, 4, 4, 4, 4]), 1))
    this.nodeMat = new THREE.ShaderMaterial({
      uniforms: { uInk: { value: new THREE.Color('#FFFFFF') }, uOpacity: { value: 0 }, uScale: { value: pixelRatio } },
      vertexShader: NODE_VERT,
      fragmentShader: NODE_FRAG,
      transparent: true,
      depthWrite: false,
    })
    this.nodes = new THREE.Points(ng, this.nodeMat)
    this.nodes.renderOrder = 7
    this.nodes.frustumCulled = false
    this.stack.add(this.nodes)
    // on each level: its trim marks, and a ring round you (the ground's on its relief)
    this.levels = items.map((it, i) => {
      const g = new THREE.Group()
      it.obj.add(g)
      const ground = it.key === 'ground'
      const z = ground ? -BASE - 0.0006 : 0.0015
      this.lines('mark', i, g, trims(z))
      const you = new THREE.Group()
      you.position.z = z
      g.add(you)
      this.lines('mark', `ring${i}`, you, ring(RING, 0)) // (the stack's, on this level: gone with either)
      return { g, you, ground, z }
    })
    // the print's size, along its top and its left edge
    this.lines('mark', 0, this.levels[0].g, [...sizeX(HH + DIM, 0.0015), ...sizeY(-HW - DIM, 0.0015)])
    this.words = [
      { level: 0, at: new THREE.Vector3(0, HH + DIM, 0.0015), text: '24 cm' },
      { level: 0, at: new THREE.Vector3(-HW - DIM, 0, 0.0015), text: '36 cm' },
    ]
    // the ground's width along its south edge, and a ruler up its south-west corner (set with it)
    const G = this.levels.length - 1
    this.lines('mark', G, this.levels[G].g, sizeX(-HH - DIM, -BASE - 0.0006))
    this.rulerLines = this.lines('mark', G, this.levels[G].g, [0, 0, 0, 0, 0, 1])
    this.key = ''
  }

  // a set of lines: drawn where it's seen, and again (fainter, dashed) where a level hides it
  lines(style, owner, parent, positions) {
    const S = STYLES[style]
    const geo = new LineSegmentsGeometry()
    geo.setPositions(positions)
    const seen = new LineMaterial({ color: 0xffffff, linewidth: S.w, transparent: true, depthWrite: false, opacity: 0 })
    if (S.dash) Object.assign(seen, { dashed: true, dashSize: S.dash, gapSize: S.gap })
    const hid = new LineMaterial({ color: 0xffffff, linewidth: S.w, transparent: true, depthWrite: false, opacity: 0, depthFunc: THREE.GreaterDepth })
    Object.assign(hid, { dashed: true, dashSize: S.dash ? S.dash * 0.6 : 0.006, gapSize: S.gap ? S.gap * 1.3 : 0.009 })
    const a = new LineSegments2(geo, seen)
    const b = new LineSegments2(geo, hid)
    a.renderOrder = 5
    b.renderOrder = 6
    for (const l of [a, b]) {
      l.frustumCulled = false
      parent.add(l)
    }
    a.computeLineDistances()
    this.mats.push({ mat: seen, owner, a: S.a }, { mat: hid, owner, a: S.a * HIDDEN })
    return { geo, line: a, set: (p) => (geo.setPositions(p), a.computeLineDistances()) }
  }

  setTheme(ink) {
    for (const m of this.mats) m.mat.color.set(ink)
    this.nodeMat.uniforms.uInk.value.set(ink)
  }
  setSize(w, h) {
    for (const m of this.mats) m.mat.resolution.set(w, h)
  }

  // the ground's own: its width along its south edge, and a ruler up its south-west corner, marked at
  // its lines (every fifth longer), to its highest point
  setGround(g) {
    this.g = g
    this.words = this.words.filter((w) => w.level === 0)
    this.words.push({ level: this.levels.length - 1, at: new THREE.Vector3(0, -HH - DIM, -BASE), text: km(g.across) })
    this.rulerWord = { level: this.levels.length - 1, at: new THREE.Vector3(-HW - DIM, -HH, 0), text: metres(g.top), side: true }
    this.words.push(this.rulerWord)
    this.uZ = -1
  }

  raise(uZ) {
    const g = this.g
    if (!g || Math.abs(uZ - this.uZ) < 5e-4) return
    this.uZ = uZ
    const x = -HW - DIM
    const y = -HH
    const top = Math.max(0, (g.top - g.lo) * g.k) * uZ
    const out = [x, y, -BASE, x, y, top]
    const every = g.step * 5
    for (let m = Math.ceil((g.lo + 1e-6) / every) * every; m <= g.top; m += every) {
      const z = (m - g.lo) * g.k * uZ
      out.push(x, y, z, x - 0.024, y, z)
    }
    out.push(x - 0.014, y, top, x + 0.014, y, top) // its top, across
    this.rulerLines.set(out)
    this.rulerWord.at.set(x, y, top)
    this.levels[this.levels.length - 1].you.position.z = g.you * uZ + 0.003
  }

  /**
   * Each frame: the stack's pose (pos, quat, scale), each level's height in it now (zs, its own
   * frame), how open it is (o), how far the furthest level is turned out to you on its own (out),
   * each level's own strength (alphas), how far the relief has risen (uZ); and what's being looked
   * at: how far each level is (focus: under the pointer, or on its own) and the stack as a whole
   * (inspect: a level under the pointer). At rest it isn't drawn at all: the stack is there to be
   * looked at.
   */
  layout({ pos, quat, scale, zs, o, out, alphas, uZ, focus, inspect }) {
    this.stack.position.copy(pos)
    this.stack.quaternion.copy(quat)
    this.stack.scale.setScalar(scale)
    const top = zs[0] + POST
    const bottom = zs[zs.length - 1] - BASE - POST
    const key = `${top.toFixed(4)}|${bottom.toFixed(4)}`
    if (key !== this.key) {
      this.key = key
      const p = []
      const n = this.nodes.geometry.attributes.position
      let k = 0
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          p.push(sx * HW, sy * HH, top, sx * HW, sy * HH, bottom)
          n.setXYZ(k++, sx * HW, sy * HH, top)
          n.setXYZ(k++, sx * HW, sy * HH, bottom)
        }
      this.posts.set(p)
      this.plumb.set([0, 0, zs[0], 0, 0, bottom])
      n.setXYZ(8, 0, 0, bottom)
      n.needsUpdate = true
    }
    this.raise(uZ)
    // only once the levels are out, and gone before they go back. A level under the pointer brings
    // the stack's posts and plumb line, and its own marks and sizes; one on its own keeps its own
    const draw = smooth(0.8, 1, o)
    this.alpha.stack = draw * (1 - out) * inspect
    alphas.forEach((a, i) => {
      this.alpha[i] = draw * a * focus[i]
      this.alpha[`ring${i}`] = this.alpha.stack * a
    })
    for (const m of this.mats) {
      m.mat.opacity = m.a * (this.alpha[m.owner] || 0)
      m.mat.visible = m.mat.opacity > 0.003
    }
    this.nodeMat.uniforms.uOpacity.value = 0.7 * this.alpha.stack
    this.nodes.visible = this.alpha.stack > 0.003
  }

  /** the sizes' words: each a point (world) and its strength now */
  labels(items) {
    return this.words
      .map((w) => ({ ...w, a: this.alpha[w.level] || 0, world: w.at.clone().applyMatrix4(items[w.level].obj.matrixWorld), centre: new THREE.Vector3(0, 0, w.at.z).applyMatrix4(items[w.level].obj.matrixWorld) }))
      .filter((w) => w.a > 0.01)
  }
}
