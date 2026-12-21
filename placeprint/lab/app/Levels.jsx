// The levels of a print, in 3D. The print lifts off the page and tilts back, and what it's made of
// opens out from under it, one level over the next: its light, its strands, its colours, the wind it
// was made from, and the ground, which rises into a relief as it comes out. Drag to turn the stack
// (a throw keeps it turning). A level under the pointer comes a little way out of the stack to the
// right, its name with it; a click (on it or its name) pulls it the rest of the way out as the others
// go, then turns it to face you. Back, it turns back first, then slides in as the others come back.
// Leaving turns the stack back the short way and lays it flat into the print on the page.
//
// three.js, drawn only while something moves. Everything that moves is a spring, so any of it can be
// reversed halfway (the button pressed again, another level picked while one is coming out).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { usePrint } from '../src/asset/prints.js'
import { LEVELS, levelsOf } from './levels-art.js'
import { Drawing } from './levels-drawing.js'

const RAD = Math.PI / 180
const N = LEVELS.length
const DIST = 10 // the camera's distance (world units; a print is 1 wide and 1.5 tall)
const FOV = 26
const GAP = 0.42 // between levels, in print widths
const PITCH = 24 // the stack seen from this high (degrees above its sheets)
const YAW = -32 // and turned this far
const THICK = 0.005 // a printed sheet's thickness
const STAGGER = 0.07 // each level a little after the one over it
// out of the stack: in its own plane, the way that's right on the screen (print widths)
const HOVER = 0.09 // a level under the pointer, this far
const OUT = 0.56 // one picked, this far, and then it turns to you
const TURN = 0.72 // (once it's this much of the way out)
const HOME = 0.2 // back, it turns until it's this little of the way round, then goes in
const CORNERS = [
  [-0.5, -0.75],
  [0.5, -0.75],
  [0.5, 0.75],
  [-0.5, 0.75],
]
const X = new THREE.Vector3(1, 0, 0)
const Z = new THREE.Vector3(0, 0, 1)
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
/** the nearest point on a quad's edge (screen px) to a point, clear of its corners */
const nearest = (px, py, pts) => {
  let best = pts[0]
  let bd = Infinity
  for (let k = 0; k < pts.length; k++) {
    const [ax, ay] = pts[k]
    const [bx, by] = pts[(k + 1) % pts.length]
    const vx = bx - ax
    const vy = by - ay
    const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1), 0.16, 0.84)
    const q = [ax + vx * t, ay + vy * t]
    const dd = Math.hypot(px - q[0], py - q[1])
    if (dd < bd) {
      bd = dd
      best = q
    }
  }
  return best
}
/** each level's height in the open stack (print widths, centred): a gap between each (GAP, or a view's
 * own), and under the wind room for the relief to rise into */
const heights = (room, gap = GAP) => {
  const span = (N - 1) * gap + room
  return LEVELS.map((_, i) => span / 2 - i * gap - (i === N - 1 ? room : 0))
}
/** sheets seen from `pitch` degrees above them, turned `yaw` (radians) about their own normal */
// a level's own pose on its own, before any drag: the relief leant back and turned to show its slopes,
// a sheet near enough flat to you
const homeOf = (key) => (key === 'ground' ? { pitch: 46, yaw: -26 * RAD } : { pitch: 82, yaw: 0 })
const tilt = (pitch, yaw, out = new THREE.Quaternion()) => out.setFromAxisAngle(X, -(90 - pitch) * RAD).multiply(new THREE.Quaternion().setFromAxisAngle(Z, yaw))

// a spring toward a target, set as Apple sets one: the time it takes and its bounce
export class Spring {
  constructor(x, duration = 0.6, bounce = 0) {
    this.x = x
    this.v = 0
    this.to = x
    this.tune(duration, bounce)
  }
  tune(duration, bounce = 0) {
    const w = (2 * Math.PI) / duration
    this.k = w * w
    this.c = (4 * Math.PI * (1 - bounce)) / duration
    return this
  }
  step(dt) {
    for (let t = dt; t > 1e-6; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240)
      this.v += (-this.k * (this.x - this.to) - this.c * this.v) * h
      this.x += this.v * h
    }
    if (Math.abs(this.x - this.to) < 2e-4 && Math.abs(this.v) < 2e-3) this.snap(this.to)
  }
  snap(x) {
    this.x = this.to = x
    this.v = 0
  }
  get moving() {
    return this.x !== this.to || this.v !== 0
  }
}

// --- the materials: a sheet (a print, or a clear film with a milky tint and a hairline edge), and
// the plaster relief, lit by the hour's sun, with a line every so many metres ---
const SHEET_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const SHEET_FRAG = `
uniform sampler2D map;
uniform float uHas;
uniform float uOpacity;
uniform vec3 uFrost;
uniform float uFrostA;
uniform vec3 uEdge;
uniform float uEdgeA;
varying vec2 vUv;
void main() {
  vec4 c = uHas > 0.5 ? texture2D(map, vUv) : vec4(0.0);
  float a1 = c.a + uFrostA * (1.0 - c.a);
  vec3 rgb1 = (c.rgb * c.a + uFrost * uFrostA * (1.0 - c.a)) / max(a1, 1e-4);
  vec2 px = max(fwidth(vUv), vec2(1e-6));
  vec2 dd = min(vUv, 1.0 - vUv) / px;
  float e = (1.0 - smoothstep(0.0, 1.3, min(dd.x, dd.y))) * uEdgeA;
  float a = e + a1 * (1.0 - e);
  vec3 rgb = (uEdge * e + rgb1 * a1 * (1.0 - e)) / max(a, 1e-4);
  gl_FragColor = vec4(rgb, a * uOpacity);
  #include <colorspace_fragment>
}`
// the plaster's light and its lines, shared by its top and its sides
const RELIEF = `
uniform vec3 uLight;
uniform float uStep;
uniform float uLo;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uLine;
uniform float uOpacity;
// lit as a hillshade is: flat ground the same light grey whatever the hour, slopes lighter toward
// the sun and darker away from it, so the hills read with the sun high or low
vec3 plaster(vec3 N) {
  float t = 0.8 + 1.3 * (max(dot(N, uLight), 0.0) - uLight.z);
  return mix(uShade, uLit, clamp(t, 0.0, 1.0));
}
// a line every step, every fifth heavier (the coast is one of them); fading where they crowd
vec3 contours(vec3 col, float m) {
  float f = m / uStep;
  float w = max(fwidth(f), 1e-5);
  float d = abs(fract(f + 0.5) - 0.5) / w;
  float k = floor(f + 0.5);
  float major = 1.0 - step(0.5, abs(k - 5.0 * floor(k / 5.0 + 0.5)));
  float width = mix(0.55, 1.0, major);
  float line = (1.0 - smoothstep(width - 0.5, width + 0.6, d)) * mix(0.45, 0.8, major);
  // where they crowd (a steep slope, or far off) the fine lines go first, so they never hatch
  line *= 1.0 - mix(smoothstep(0.1, 0.22, w), smoothstep(0.5, 1.1, w), major);
  // and none in the last half step over the lowest ground (the water's edge, where it only flickers)
  line *= smoothstep(uLo + 0.35 * uStep, uLo + 0.6 * uStep, m);
  return mix(col, uLine, line);
}`
// its sides: a strip round the edge from the top down to the base (lines on them too, like strata)
const GROUND_VERT = `
attribute float aH;
attribute float aTop;
uniform float uZ;
varying float vH;
varying vec3 vN;
void main() {
  vH = aH;
  vN = normal;
  vec3 p = position;
  if (aTop > 0.5) p.z *= uZ;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
const GROUND_FRAG = `${RELIEF}
varying float vH;
varying vec3 vN;
void main() {
  gl_FragColor = vec4(contours(plaster(normalize(vN)), vH), uOpacity);
  #include <colorspace_fragment>
}`
// its top: the grid gives the shape, a finer height map read per pixel gives the light and the lines,
// so neither shows the grid's triangles
const SURF_VERT = `
uniform float uZ;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z *= uZ;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
const SURF_FRAG = `${RELIEF}
uniform sampler2D uHt;
uniform vec2 uTexel;
uniform float uTall;
uniform float uSpan;
uniform float uZ;
varying vec2 vUv;
float ht(vec2 p) { return texture2D(uHt, p).r; }
void main() {
  float h = ht(vUv);
  vec2 e = uTexel * 1.25;
  float hx = ht(vUv + vec2(e.x, 0.0)) - ht(vUv - vec2(e.x, 0.0));
  float hy = ht(vUv + vec2(0.0, e.y)) - ht(vUv - vec2(0.0, e.y));
  // the slope as the relief has it (1 wide, 1.5 tall), a little steeper for the light alone
  float z = uTall * uZ * 1.4;
  vec3 N = normalize(vec3(-hx * z / (2.0 * e.x), -hy * z / (2.0 * e.y * 1.5), 1.0));
  float m = uLo + h * uSpan;
  // the sea (and a lake at the water line: the ground's own rule, at or under half a metre) flat and
  // a shade darker, so the coast is an edge in the plaster
  float wm = max(fwidth(m), 0.02);
  float wet = 1.0 - smoothstep(0.5 - wm, 0.5 + wm, m);
  vec3 col = mix(plaster(N), mix(plaster(vec3(0.0, 0.0, 1.0)), uShade, 0.2), wet);
  gl_FragColor = vec4(contours(col, m), uOpacity);
  #include <colorspace_fragment>
}`

const THEMES = {
  // (the plaster a shade greyer on the light page, so its flat ground doesn't melt into it)
  dark: { frost: '#FFFFFF', frostA: 0.07, edge: '#FFFFFF', filmEdgeA: 0.32, sheetEdgeA: 0.12, ink: '#FFFFFF', rgb: '255, 255, 255', lit: '#F4F4F4', shade: '#55585E', line: '#2B2E35' },
  light: { frost: '#000000', frostA: 0.045, edge: '#000000', filmEdgeA: 0.26, sheetEdgeA: 0.1, ink: '#0B0B0C', rgb: '11, 11, 12', lit: '#E1E2E4', shade: '#4A4D53', line: '#23262D' },
}

export class View {
  constructor(canvas, hooks) {
    this.canvas = canvas
    this.hooks = hooks
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // where its words land on the screen: on whole pixels, so they're crisp at rest (the launch film,
    // film/, moves them a fraction of a pixel a frame, and lets them land between)
    this.px = Math.round
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x000000, 0)
    this.renderer = renderer
    this.aniso = renderer.capabilities.getMaxAnisotropy()
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    this.camera.position.set(0, 0, DIST)
    this.camera.updateMatrixWorld() // (it never moves; set now, as layout() projects through it)
    this.ray = new THREE.Raycaster()
    this.open = new Spring(0, 0.95, 0.04)
    this.pitch = new Spring(PITCH, 0.5)
    this.yaw = YAW * RAD
    this.spin = 0 // how fast it's still turning after a throw (radians a second)
    // each level: how far out of the stack (pull), turned to you (flip), seen (the others go while one
    // is out) and drawn (look: its marks and sizes, under the pointer or on its own); retarget() sets them
    this.pull = LEVELS.map(() => new Spring(0, 0.3))
    this.flip = LEVELS.map(() => new Spring(0, 0.62, 0.04))
    this.seen = LEVELS.map(() => new Spring(1, 0.4))
    this.look = LEVELS.map(() => new Spring(0, 0.3))
    this.back = null // the level coming back into the stack
    this.shown = LEVELS.map(() => new Spring(0, 0.28))
    this.inspect = new Spring(0, 0.3) // a level under the pointer: the stack's drawing comes
    this.front = LEVELS.map(() => ({ pitch: 82, yaw: 0 })) // each level's own pose on its own
    this.want = { open: false, solo: null, hover: null }
    this.size = { w: 1, h: 1 }
    this.landed = true
    this.build()
    this.drawing = new Drawing(this.scene, this.items, renderer.getPixelRatio())
    this.theme = 'dark'
    for (const [k, f] of Object.entries(this.handlers)) canvas.addEventListener(k, f)
  }

  build() {
    this.items = LEVELS.map((L, i) => {
      const obj = new THREE.Group()
      this.scene.add(obj)
      const it = { key: L.key, i, obj }
      if (L.key === 'ground') {
        // (the top and the sides share these, so setting one sets both)
        const U = {
          uZ: { value: 0 },
          uLight: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() },
          uStep: { value: 100 },
          uLo: { value: 0 },
          uLit: { value: new THREE.Color('#F4F4F4') },
          uShade: { value: new THREE.Color('#55585E') },
          uLine: { value: new THREE.Color('#2B2E35') },
          uOpacity: { value: 1 },
        }
        it.ground = new THREE.ShaderMaterial({ uniforms: U, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, transparent: true })
        it.surface = new THREE.ShaderMaterial({
          uniforms: { ...U, uHt: { value: null }, uTexel: { value: new THREE.Vector2(1, 1) }, uTall: { value: 0.1 }, uSpan: { value: 100 } },
          vertexShader: SURF_VERT,
          fragmentShader: SURF_FRAG,
          transparent: true,
        })
      } else {
        const film = L.key === 'wind' || L.key === 'strands' // (clear films: the levels under them show through)
        it.film = film
        it.sheet = new THREE.ShaderMaterial({
          uniforms: {
            map: { value: null },
            uHas: { value: 0 },
            uOpacity: { value: 1 },
            uFrost: { value: new THREE.Color('#FFFFFF') },
            uFrostA: { value: 0 },
            uEdge: { value: new THREE.Color('#FFFFFF') },
            uEdgeA: { value: 0 },
          },
          vertexShader: SHEET_VERT,
          fragmentShader: SHEET_FRAG,
          transparent: true,
          side: film ? THREE.DoubleSide : THREE.FrontSide,
          depthWrite: !film,
        })
        if (film) obj.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1.5), it.sheet))
        else {
          // a printed sheet: its picture on top, white paper at its edges and back
          it.side = new THREE.MeshBasicMaterial({ color: new THREE.Color('#E9E9E9'), transparent: true })
          const box = new THREE.BoxGeometry(1, 1.5, THICK)
          box.translate(0, 0, -THICK / 2)
          obj.add(new THREE.Mesh(box, [it.side, it.side, it.side, it.side, it.sheet, it.side]))
        }
      }
      // what the pointer finds: the level's face (the ground's, halfway up its relief), where it is
      // now and where it sits in the stack (held there as it comes out, so it stays the one pointed at)
      const face = new THREE.PlaneGeometry(1, 1.5)
      const none = new THREE.MeshBasicMaterial({ visible: false })
      it.hit = new THREE.Mesh(face, none)
      it.hitRest = new THREE.Mesh(face, none)
      it.hit.userData.level = i
      it.hitRest.userData.level = i
      obj.add(it.hit, it.hitRest)
      it.rest = new THREE.Matrix4()
      return it
    })
    // the print's shadow on the page, as the stage draws it, while it still lies there
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
    this.shade.position.z = -THICK - 0.004
    this.items[0].obj.add(this.shade)
  }

  setTheme(theme) {
    const T = THEMES[theme] || THEMES.dark
    this.theme = THEMES[theme] ? theme : 'dark'
    this.drawing.setTheme(T.ink)
    const G = this.items[N - 1].ground.uniforms
    G.uLit.value.set(T.lit)
    G.uShade.value.set(T.shade)
    G.uLine.value.set(T.line)
    for (const it of this.items) {
      if (!it.sheet) continue
      const u = it.sheet.uniforms
      u.uFrost.value.set(T.frost)
      u.uFrostA.value = it.film ? T.frostA : 0
      u.uEdge.value.set(T.edge)
      u.uEdgeA.value = it.film ? T.filmEdgeA : it.key === 'print' ? 0 : T.sheetEdgeA
    }
    this.kick()
  }

  // the stage's size, and the print's box on it (css px): where the print lies flat
  setSize(w, h, rect) {
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.unit = (2 * DIST * Math.tan((FOV / 2) * RAD)) / h // world units per css px, at the middle
    this.drawing.setSize(w, h)
    const ink = this.hooks.ink()
    if (ink) {
      this.inkDpr = Math.min(window.devicePixelRatio || 1, 2)
      ink.width = Math.round(w * this.inkDpr)
      ink.height = Math.round(h * this.inkDpr)
    }
    if (rect) this.setRect(rect)
    this.fit()
    this.kick()
  }
  setRect(rect) {
    const { w, h } = this.size
    const u = this.unit
    this.rect = rect
    this.s0 = (rect.h * u) / 1.5
    this.p0 = { x: (rect.x + rect.w / 2 - w / 2) * u, y: -(rect.y + rect.h / 2 - h / 2) * u }
    // its shadow: the stage's own (0 1px 2px, 0 12px 30px, both black at 22%)
    const pad = 60
    const c = document.createElement('canvas')
    c.width = Math.round(rect.w + 2 * pad)
    c.height = Math.round(rect.h + 2 * pad)
    const ctx = c.getContext('2d')
    const far = c.width * 4
    for (const [y, blur] of [
      [1, 2],
      [12, 30],
    ]) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.22)'
      ctx.shadowBlur = blur
      ctx.shadowOffsetX = far
      ctx.shadowOffsetY = y
      ctx.fillRect(pad - far, pad, rect.w, rect.h)
    }
    const old = this.shade.material.map
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    this.shade.material.map = t
    this.shade.material.needsUpdate = true
    old && old.dispose()
    this.shade.scale.set(c.width / rect.w, (c.height / rect.h) * 1.5, 1)
    this.kick()
  }

  // where the stack sits when it's open: as big as fits (all the way round) with room for the
  // button over it, the words under it and the names beside it; and where a level sits on its own
  fit() {
    const { w, h } = this.size
    const u = this.unit
    const q = new THREE.Quaternion()
    const v = new THREE.Vector3()
    let r = 0
    let top = -Infinity
    let bottom = Infinity
    const zz = heights(this.room(), this.gap)
    const zs = [zz[0] + 0.07 + 0.1, zz[N - 1] - 0.03 - 0.12] // (with the drawing's posts over and under it)
    for (let a = 0; a < 360; a += 10) {
      tilt(PITCH, a * RAD, q)
      for (const z of zs)
        for (const x of [-0.5, 0.5])
          for (const y of [-0.75, 0.75]) {
            v.set(x, y, z).applyQuaternion(q)
            r = Math.max(r, Math.abs(v.x))
            top = Math.max(top, v.y)
            bottom = Math.min(bottom, v.y)
          }
    }
    const padT = 66
    const padB = 58
    // (a narrow stage, a phone's, has no room for the names beside it: the stack takes it all, and a
    // tap on a level brings it out with its name)
    this.narrow = w < 560
    const names = this.narrow ? 0 : clamp(w * 0.3, 150, 270)
    const roomW = this.narrow ? Math.max(100, w - 40) : Math.max(100, w - 32 - names - 24)
    const roomH = Math.max(100, h - padT - padB)
    const s = Math.min(roomW / (2 * r), roomH / (top - bottom)) * u * 0.92
    this.s1 = s
    const cx = this.narrow ? 0 : 32 + roomW / 2 - w / 2
    const cy = padT + roomH / 2 - h / 2
    this.p1 = { x: cx * u, y: -cy * u - ((top + bottom) / 2) * s }
    // on its own: as big as fits over its words, with what it's made from in a column beside it, the
    // two centred together; where they don't fit side by side (a phone), the column goes under its
    // words, with room made for that (as much as the caption takes, measured once drawn: setCaption).
    // Each level fits by its own outline as drawn, marks, sizes and the relief's height and all
    // (frontOf), so nothing it shows reaches the column
    const fT = 64
    const side = 56 + 232
    const beside = { l: 32, r: w - 32 - side, t: fT, b: h - 118 }
    const under = { l: 24, r: w - 24, t: fT, b: h - Math.max(118, (this.captionH || 260) + 44) }
    // (which: by each level as it first turns to you and the caption as it's usually drawn, so the
    // measured caption can't flip it back and forth; one way for all of them, so stepping through
    // them never moves the column from beside to under)
    this.tight =
      this.narrow ||
      this.items.some((it) => {
        const f = homeOf(it.key)
        const home = tilt(f.pitch, f.yaw)
        return this.fitIn(it.i, home, beside).s < this.fitIn(it.i, home, { ...under, b: h - 304 }).s * 0.8
      })
    const i = this.soloOf()
    const f = homeOf(this.items[i].key)
    const home = tilt(f.pitch, f.yaw)
    // (beside: the level and the column centred together, the column held still at their join however
    // the level's turned)
    const region = this.tight ? under : beside
    if (!this.tight) {
      const box = this.fitIn(i, home, beside).box
      const bw = Math.min(beside.r - beside.l, box.r - box.l)
      region.l = (w - (bw + side)) / 2
      region.r = region.l + bw
    }
    this.region = region
    this.colX = this.tight ? 0 : region.r + 56
    // (the caption under the level, kept on the stage: it's as wide as the stage less 48, at most 540)
    const half = Math.min(540, w - 48) / 2
    this.frontX = clamp((region.l + region.r) / 2, 24 + half, Math.max(24 + half, w - 24 - half)) - w / 2
    const root = this.hooks.root && this.hooks.root()
    if (root) root.style.setProperty('--front-x', `${this.frontX}px`)
    this.fronts = this.items.map(() => null) // (each level's pose on its own, fitted as it's turned)
  }

  /** the level on its own now (or the one most of the way out) */
  soloOf() {
    if (this.want.solo != null) return this.want.solo
    let i = 0
    for (let j = 1; j < N; j++) if (this.flip[j].x > this.flip[i].x) i = j
    return i
  }

  /**
   * Level i turned to q in front of you at pos and scale s: the box (stage css px) round all it shows
   * on its own: its corners and trim marks, the relief from its base to its highest point, and its
   * sizes' words where annotate() sets them
   */
  boxOf(i, q, pos, s) {
    const { w, h } = this.size
    const it = this.items[i]
    const M = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(s, s, s))
    const v = new THREE.Vector3()
    const px = (x, y, z) => {
      v.set(x, y, z).applyMatrix4(M).project(this.camera)
      return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]
    }
    const box = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }
    const add = (x, y, padX = 0, padY = 0) => {
      box.l = Math.min(box.l, x - padX)
      box.r = Math.max(box.r, x + padX)
      box.t = Math.min(box.t, y - padY)
      box.b = Math.max(box.b, y + padY)
    }
    const ground = it.key === 'ground'
    const tall = ground && this.groundOf ? this.groundOf.tall : 0
    const zs = ground ? [-0.03, tall] : [0]
    const R = 0.5 + 0.08 // (out to the trim marks' ends)
    const T = 0.75 + 0.08
    for (const z of zs) for (const x of [-R, R]) for (const y of [-T, T]) add(...px(x, y, z))
    // the sizes' words, as annotate() sets them (10.5 px mono, about 6.3 px a figure)
    for (const L of this.drawing.words) {
      if (L.level !== i) continue
      const z = L.side ? tall : L.at.z
      const [ax, ay] = px(L.at.x, L.at.y, z)
      const [cx, cy] = px(0, 0, z)
      let dx = ax - cx
      let dy = ay - cy
      const l = Math.hypot(dx, dy) || 1
      dx /= l
      dy /= l
      const tw = L.text.length * 6.3
      if (L.side) {
        dx = Math.sign(dx) || -1
        dy = 0
      }
      const off = 8 + (Math.abs(dx) * tw) / 2 + Math.abs(dy) * 6
      add(ax + dx * off, ay + dy * off, tw / 2 + 2, 8)
    }
    return box
  }

  /**
   * Level i turned to q: the scale and place that fit all it shows into region (stage css px), as big
   * as fits, in the region's middle
   */
  fitIn(i, q, region) {
    const { w, h } = this.size
    const u = this.unit
    const pos = new THREE.Vector3()
    let s = 1
    let box
    // (twice round: the view's perspective makes its size and middle shift a little with the scale)
    for (let k = 0; k < 3; k++) {
      box = this.boxOf(i, q, pos, s)
      const bw = Math.max(1, box.r - box.l)
      const bh = Math.max(1, box.b - box.t)
      s *= Math.min((region.r - region.l) / bw, (region.b - region.t) / bh)
      s = Math.max(0.05, s)
      box = this.boxOf(i, q, pos, s)
      pos.x += ((region.l + region.r) / 2 - (box.l + box.r) / 2) * u
      pos.y -= ((region.t + region.b) / 2 - (box.t + box.b) / 2) * u
    }
    box = this.boxOf(i, q, pos, s)
    return { pos, s, box, w, h }
  }

  /** level i's place on its own now: fitted to the region for the way it's turned (a drag included) */
  frontOf(i) {
    const f = this.front[i]
    const c = this.fronts && this.fronts[i]
    if (c && c.pitch === f.pitch && c.yaw === f.yaw && c.region === this.region && c.tall === (this.groundOf && this.groundOf.tall)) return c
    const q = tilt(f.pitch, f.yaw)
    const { pos, s } = this.fitIn(i, q, this.region)
    const out = { pitch: f.pitch, yaw: f.yaw, region: this.region, tall: this.groundOf && this.groundOf.tall, pos, scale: new THREE.Vector3(s, s, s), q }
    this.fronts[i] = out
    return out
  }

  /** the caption's height (css px): where it runs under a level on its own, the level sits above it */
  setCaption(hpx) {
    if (!hpx || Math.abs((this.captionH || 0) - hpx) < 2) return
    this.captionH = hpx
    if (this.tight) {
      this.fit()
      this.kick()
    }
  }

  room() {
    return this.groundOf ? clamp(this.groundOf.tall, 0.04, 0.3) : 0.11
  }

  setArt(art) {
    const tex = (canvas) => {
      const t = new THREE.CanvasTexture(canvas)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = this.aniso
      return t
    }
    for (const it of this.items) {
      if (it.key === 'ground') continue
      const src = it.key === 'print' ? art.paper : it.key === 'wind' ? art.wind.canvas : art[it.key]
      if (!src) continue
      const u = it.sheet.uniforms
      const old = u.map.value
      u.map.value = tex(src)
      u.uHas.value = 1
      old && old.dispose()
    }
    if (art.ground !== this.groundOf) this.setGround(art.ground)
    // the relief lit from where that hour's sun or moon is (held between 14° and 58° up, so it reads)
    const L = art.light3
    if (L) {
      const alt = clamp(L.alt, 14, 58) * RAD
      const az = L.az * RAD
      this.items[N - 1].ground.uniforms.uLight.value.set(Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)).normalize()
    }
    this.shown.forEach((s) => (this.reduce ? s.snap(1) : (s.to = 1)))
    this.kick()
  }

  setGround(g) {
    const it = this.items[N - 1]
    for (const m of it.meshes || []) {
      it.obj.remove(m)
      m.geometry.dispose()
    }
    const surf = new THREE.BufferGeometry()
    surf.setAttribute('position', new THREE.BufferAttribute(g.pos, 3))
    surf.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2))
    surf.setIndex(new THREE.BufferAttribute(g.index, 1))
    const walls = new THREE.BufferGeometry()
    walls.setAttribute('position', new THREE.BufferAttribute(g.walls.pos, 3))
    walls.setAttribute('normal', new THREE.BufferAttribute(g.walls.nrm, 3))
    walls.setAttribute('aH', new THREE.BufferAttribute(g.walls.hgt, 1))
    walls.setAttribute('aTop', new THREE.BufferAttribute(g.walls.top, 1))
    walls.setIndex(new THREE.BufferAttribute(g.walls.index, 1))
    it.meshes = [new THREE.Mesh(surf, it.surface), new THREE.Mesh(walls, it.ground)]
    for (const m of it.meshes) it.obj.add(m)
    // the height map, filtered (full floats where the GPU can filter them, else half)
    const full = this.renderer.extensions.has('OES_texture_float_linear')
    const data = full ? g.tex.data : Uint16Array.from(g.tex.data, (x) => THREE.DataUtils.toHalfFloat(x))
    const ht = new THREE.DataTexture(data, g.tex.w, g.tex.h, THREE.RedFormat, full ? THREE.FloatType : THREE.HalfFloatType)
    ht.minFilter = THREE.LinearFilter
    ht.magFilter = THREE.LinearFilter
    ht.needsUpdate = true
    const S = it.surface.uniforms
    const old = S.uHt.value
    S.uHt.value = ht
    old && old.dispose()
    S.uTexel.value.set(1 / g.tex.w, 1 / g.tex.h)
    S.uTall.value = g.tall
    S.uSpan.value = g.hi - g.lo
    S.uStep.value = g.step
    S.uLo.value = g.lo
    it.hit.position.z = g.tall * 0.5
    this.groundOf = g
    this.drawing.setGround(g)
    this.fit()
  }

  setOpen(open) {
    if (this.want.open === open) return
    this.want.open = open
    if (open) {
      this.landed = false
      this.open.tune(0.95, 0.04).to = 1
    } else {
      // back the short way round (a level out on its own coming back as it goes)
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))
      this.spin = 0
      this.open.tune(0.8, 0).to = 0
      if (this.want.solo != null) this.back = this.want.solo
      this.want.solo = null
      this.want.hover = null
    }
    if (this.reduce) this.open.snap(this.open.to)
    this.retarget()
    this.kick()
  }
  setSolo(i) {
    const was = this.want.solo
    if (i === was) return
    this.want.solo = i
    if (i != null) {
      this.front[i] = homeOf(this.items[i].key)
    }
    // the one that was out comes back (or, another wanted instead, goes where it is)
    this.back = i == null ? was : null
    this.spin = 0
    this.fit()
    this.retarget()
    this.kick()
  }
  setHover(i) {
    this.want.hover = i
    this.retarget()
    this.kick()
  }

  // where each level's springs are heading now. Run with every change and every frame, as some of it
  // waits on how far a level has got: one picked turns to you once it's most of the way out, and one
  // coming back goes in (and the rest come back) once it's turned most of the way back
  retarget() {
    const s = this.want.solo
    const back = this.back
    const home = back == null || this.flip[back].x < HOME
    const hov = this.want.open && s == null && home ? this.want.hover : null
    const hover0 = this.reduce ? 0 : HOVER
    // (it turns only once the rest have gone: turning, it would pass through them)
    const gone = this.seen.every((A, j) => j === s || A.x < 0.03)
    for (let j = 0; j < N; j++) {
      const P = this.pull[j]
      const F = this.flip[j]
      const A = this.seen[j]
      const K = this.look[j]
      const out = this.reduce ? 0 : this.items[j].room || OUT
      const hover = Math.min(hover0, out)
      if (j === s) {
        // out of the stack, then turned to you. One stepped to from another isn't there to be seen in
        // the stack: it's put straight out in front, to come up there as the other one goes
        if (A.x < 0.01 && F.x < 0.5) {
          P.snap(out)
          F.snap(1)
        }
        P.tune(0.42).to = out
        if (F.x > 0.002 || (P.x >= TURN * out && gone)) F.tune(0.62, 0.04).to = 1
        A.tune(0.42).to = 1
        K.to = 1
      } else if (j === back) {
        // turned back, then in
        F.tune(0.55).to = 0
        if (F.x < HOME || this.reduce) P.tune(0.42).to = j === hov ? hover : 0
        A.tune(0.42).to = 1
        K.to = 1
      } else if (F.x > 0.002) {
        // out in front, no longer wanted there (another stepped to): it goes where it is, then home unseen
        A.tune(0.42).to = 0
        K.to = 1
        if (A.x < 0.01) {
          P.snap(0)
          F.snap(0)
        }
      } else {
        // in the stack: the one under the pointer a little way out; all of them gone (quickly) while
        // one is out, and back as it goes in
        P.tune(0.3).to = j === hov ? hover : 0
        F.to = 0
        const show = s == null && home
        A.tune(show ? 0.42 : 0.3).to = show ? 1 : 0
        K.to = j === hov ? 1 : 0
      }
    }
    if (back != null && back !== s && this.flip[back].x === 0 && !this.pull[back].moving) this.back = null
    this.inspect.to = hov != null ? 1 : 0
    // (with less motion asked for, nothing slides or turns: the rest fade, then it's there on its own;
    // back, it's in its place and the rest fade in)
    if (this.reduce) for (const S of [...this.pull, ...this.flip, ...this.look, this.inspect]) S.snap(S.to)
  }

  // --- the frame: the stack's pose from its springs, then each level in it (or out of it, on its own) ---
  layout() {
    const o = clamp(this.open.x, 0, 1.06)
    const yaw = this.yaw * o
    const q = tilt(lerp(90, this.pitch.x, o), yaw)
    // it shrinks and moves ahead of the turn and the spread, so no level leaves the stage on the way
    const e = o < 1 ? 1 - (1 - o) * (1 - o) : 1 + (o - 1) * 0.5
    const s = lerp(this.s0, this.s1, e)
    const at = new THREE.Vector3(lerp(this.p0.x, this.p1.x, e), lerp(this.p0.y, this.p1.y, e), 0)
    const M = new THREE.Matrix4().compose(at, q, new THREE.Vector3(s, s, s))
    // the way out of the stack: in its plane, the way that's right on the screen (the stack only ever
    // leans back about the screen's own across, so that way always lies in it)
    const dx = Math.cos(yaw)
    const dy = -Math.sin(yaw)
    const zz = heights(this.room(), this.gap)
    const zs = []
    let uZ = 0
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const scl = new THREE.Vector3()
    const L = new THREE.Matrix4()
    const flips = this.flip.map((f) => clamp(f.x, 0, 1))
    for (const it of this.items) {
      const i = it.i
      const p = clamp((o - STAGGER * i) / (1 - STAGGER * (N - 1)), 0, 1.06)
      zs[i] = zz[i] * p
      const off = this.pull[i].x
      it.rest.makeTranslation(0, 0, zz[i] * p).premultiply(M) // where it sits in the stack
      it.pullW = off * s // (how far right of it now, in the world)
      // how far it can come out and stay on the stage (all the way, beside the names; on a phone's,
      // where the stack fills it, a little)
      let right = -Infinity
      for (const [x, y] of CORNERS) right = Math.max(right, pos.set(x, y, 0).applyMatrix4(it.rest).project(this.camera).x)
      it.room = clamp((((1 - right) / 2) * this.size.w - 12) * (this.unit / s), 0.06, OUT)
      L.makeTranslation(dx * off, dy * off, zz[i] * p)
      L.premultiply(M).decompose(pos, quat, scl)
      const k = flips[i]
      if (k > 0) {
        const F = this.frontOf(i)
        pos.lerp(F.pos, k)
        quat.slerp(F.q, k)
        scl.lerp(F.scale, k)
      }
      it.obj.position.copy(pos)
      it.obj.quaternion.copy(quat)
      it.obj.scale.copy(scl)
      it.hitRest.position.set(-dx * off, -dy * off, it.hit.position.z)
      // it shows once it's out from under the print (and its picture's made); one out on its own hides the rest
      let a = (i === 0 ? 1 : smooth(0, 0.14, Math.max(p, k))) * (i === 0 ? 1 : this.shown[i].x) * this.seen[i].x
      a = clamp(a, 0, 1)
      it.obj.visible = a > 0.003
      it.alpha = a
      // a level on its way out of sight hides nothing (else, all but gone, it would still cut into one
      // passing behind it); the relief keeps hiding itself until it's mostly gone
      if (it.sheet) {
        it.sheet.uniforms.uOpacity.value = a
        if (!it.film) it.sheet.depthWrite = a > 0.995
        if (it.side) {
          it.side.opacity = a
          it.side.depthWrite = a > 0.995
        }
      } else {
        it.ground.uniforms.uOpacity.value = a
        it.ground.depthWrite = it.surface.depthWrite = a > 0.5
        uZ = clamp(Math.max(p, k), 0, 1.06)
        it.ground.uniforms.uZ.value = uZ
      }
    }
    const out = Math.max(...flips)
    this.drawing.layout({
      pos: at,
      quat: q,
      scale: s,
      zs,
      o,
      out,
      alphas: this.items.map((it) => it.alpha),
      uZ,
      focus: this.look.map((k) => clamp(k.x, 0, 1)),
      inspect: clamp(this.inspect.x, 0, 1),
    })
    this.shade.material.opacity = (1 - smooth(0, 0.2, o)) * (1 - out)
    this.shade.visible = this.shade.material.opacity > 0.003
    this.scene.updateMatrixWorld()
  }

  // the names beside the levels (each at its level's middle, in a column just right of the stack,
  // placed by where the levels sit in it), each name's words out to the right as far as its level is;
  // a leader from a name to the nearest point of its level's edge; and the drawing's sizes, set flat
  annotate() {
    const els = this.hooks.names()
    if (!els) return
    const { w, h } = this.size
    const v = new THREE.Vector3()
    const px = (p) => {
      v.copy(p).project(this.camera)
      return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]
    }
    const faceZ = (it) => (it.key === 'ground' ? it.hit.position.z : 0)
    const quads = this.items.map((it) => CORNERS.map(([x, y]) => px(new THREE.Vector3(x, y, faceZ(it)).applyMatrix4(it.obj.matrixWorld))))
    const rest = this.items.map((it) => CORNERS.map(([x, y]) => px(new THREE.Vector3(x, y, faceZ(it)).applyMatrix4(it.rest))))
    const right = Math.max(...rest.flat().map((p) => p[0]))
    const mids = this.items.map((it) => new THREE.Vector3(0, 0, faceZ(it)).applyMatrix4(it.rest))
    const ys = mids.map((m) => px(m)[1])
    // how far right each level's come out (screen px): its name's words come as far
    const outs = this.items.map((it, i) => px(mids[i].clone().setX(mids[i].x + it.pullW))[0] - px(mids[i])[0])
    // at least 16 px between one name's words and the next (seen nearly edge on, the levels crowd
    // together: the names part round where they'd be, as a group, rather than touching)
    const GAP_PX = 16
    const PAD_Y = 6 // (the button's own padding, top and bottom: not words)
    const tall = els.map((el) => (el ? Math.max(0, el.offsetHeight - 2 * PAD_Y) : 0))
    const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0])
    // names that would crowd go together as a run, spaced out and centred on their levels' middles;
    // runs that then meet merge (the usual way to part labels, so none is pushed further than it must)
    const place = (r) => {
      // each name's offset from the run's first, and the run set so its middle is where they'd be
      const offs = [0]
      for (let k = 1; k < r.items.length; k++) offs.push(offs[k - 1] + (tall[r.items[k - 1]] + tall[r.items[k]]) / 2 + GAP_PX)
      const mean = r.want.reduce((t, v) => t + v, 0) / r.want.length
      const mid = offs.reduce((t, v) => t + v, 0) / offs.length
      r.ys = offs.map((o) => mean - mid + o)
    }
    const runs = []
    for (const [y, i] of order) {
      runs.push({ items: [i], want: [y] })
      for (;;) {
        const n = runs.length
        if (n < 2) break
        const a = runs[n - 2]
        const b = runs[n - 1]
        place(a)
        place(b)
        const last = a.items[a.items.length - 1]
        if (b.ys[0] - a.ys[a.ys.length - 1] >= (tall[last] + tall[b.items[0]]) / 2 + GAP_PX) break
        runs.splice(n - 2, 2, { items: [...a.items, ...b.items], want: [...a.want, ...b.want] })
      }
    }
    order.length = 0
    for (const r of runs) {
      place(r)
      r.items.forEach((i, k) => order.push([r.ys[k], i]))
    }
    // (kept on the stage)
    if (order.length) {
      const first = order[0]
      const lastO = order[order.length - 1]
      const lo = 12 - (first[0] - tall[first[1]] / 2)
      const hi = h - 12 - (lastO[0] + tall[lastO[1]] / 2)
      const shift = lo > 0 ? lo : hi < 0 ? hi : 0
      for (const o of order) o[0] += shift
    }
    const x = Math.min(right + 44, w - 170)
    const stack = this.narrow ? 0 : smooth(0.72, 1, this.open.x)
    // each name goes with its level (and quickly: the names go before one coming out reaches them),
    // and one on its own takes its name with it until it turns to you
    const shows = this.items.map((it) => stack * smooth(0.5, 1, this.seen[it.i].x) * (1 - smooth(0, 0.3, this.flip[it.i].x)))
    const at = []
    for (const [y, i] of order) {
      at[i] = y
      const el = els[i]
      if (!el) continue
      el.style.transform = `translate(${this.px(x)}px, ${this.px(y)}px) translateY(-50%)`
      el.style.opacity = String(shows[i])
      el.style.visibility = shows[i] > 0.01 ? 'visible' : 'hidden'
      const words = el.firstElementChild
      if (words) words.style.transform = `translateX(${outs[i].toFixed(2)}px)`
    }
    this.placeData()
    const ink = this.hooks.ink()
    if (!ink) return
    const ctx = ink.getContext('2d')
    const d = this.inkDpr || 1
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, ink.width, ink.height)
    ctx.setTransform(d, 0, 0, d, 0, 0)
    const T = THEMES[this.theme] || THEMES.dark
    const ink4 = (a) => `rgba(${T.rgb}, ${a})`
    ctx.lineWidth = 0.75
    ctx.lineJoin = 'round'
    for (let i = 0; i < N; i++) {
      const y = at[i]
      const a = shows[i] * this.items[i].alpha * clamp(this.look[i].x, 0, 1) * 0.8
      if (y == null || a < 0.005) continue
      const lx = x + outs[i]
      const [qx, qy] = nearest(lx - 24, y, quads[i])
      ctx.strokeStyle = ink4(a)
      ctx.beginPath()
      ctx.moveTo(qx, qy)
      ctx.lineTo(lx - 24, y)
      ctx.lineTo(lx - 12, y)
      ctx.stroke()
      ctx.fillStyle = ink4(Math.min(1, a * 1.9))
      ctx.beginPath()
      ctx.arc(qx, qy, 2, 0, Math.PI * 2)
      ctx.fill()
    }
    // the sizes: each just out from its line (away from its level's middle), the ruler's beside its top
    ctx.font = `400 ${this.sizePx || 10.5}px "IBM Plex Mono", ui-monospace, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const L of this.drawing.labels(this.items)) {
      const [ax, ay] = px(L.world)
      const [cx, cy] = px(L.centre)
      let dx = ax - cx
      let dy = ay - cy
      const l = Math.hypot(dx, dy) || 1
      dx /= l
      dy /= l
      const tw = ctx.measureText(L.text).width
      if (L.side) {
        // beside it, on the side away from its level
        dx = Math.sign(dx) || -1
        dy = 0
      }
      const off = 8 + (Math.abs(dx) * tw) / 2 + Math.abs(dy) * 6
      ctx.fillStyle = ink4(0.66 * L.a)
      ctx.fillText(L.text, this.px(ax + dx * off), this.px(ay + dy * off))
    }
  }

  // what a level on its own is made from, in a column beside it: by where it rests in front of you (not
  // where a drag has turned it, so the column holds still), coming in as it turns to you. Where
  // there's no room beside it (a phone's stage), the caption under it takes the rows instead
  placeData() {
    const el = this.hooks.data()
    const root = this.hooks.root()
    if (!el || !root || !this.region) return
    let i = 0
    for (let j = 1; j < N; j++) if (this.flip[j].x > this.flip[i].x) i = j
    const room = !this.tight
    root.classList.toggle('lv-tight', !room)
    const a = room ? smooth(0.55, 1, clamp(this.flip[i].x, 0, 1)) * clamp(this.seen[i].x, 0, 1) : 0
    const x = this.colX
    const y = (this.region.t + this.region.b) / 2
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translateY(-50%) translateX(${((1 - a) * 8).toFixed(2)}px)`
    el.style.opacity = String(a)
    el.style.visibility = a > 0.01 ? 'visible' : 'hidden'
  }

  tick = (now) => {
    this.raf = 0
    const dt = clamp((now - this.last) / 1000, 0, 1 / 20)
    this.last = now
    const levels = [...this.pull, ...this.flip, ...this.seen, ...this.look, ...this.shown]
    for (const s of [this.open, this.pitch, this.inspect, ...levels]) s.step(dt)
    if (this.spin) {
      this.yaw += this.spin * dt
      this.spin *= Math.exp(-2.6 * dt)
      if (Math.abs(this.spin) < 0.03) this.spin = 0
    }
    // close enough to the page: lay it down
    if (!this.want.open && this.open.x !== 0 && Math.abs(this.open.x) < 0.003 && Math.abs(this.open.v) < 0.06) this.open.snap(0)
    this.retarget()
    this.layout()
    this.renderer.render(this.scene, this.camera)
    this.annotate()
    const moving = this.open.moving || this.pitch.moving || this.inspect.moving || this.spin || levels.some((s) => s.moving)
    if (moving) this.raf = requestAnimationFrame(this.tick)
    else if (!this.want.open && this.open.x === 0 && !this.landed) {
      this.landed = true
      this.hooks.onLanded()
    }
  }
  kick() {
    if (this.raf || !this.s0) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }
  /** draw now (the first frame, flat over the print, before the print on the page is hidden) */
  drawNow() {
    this.layout()
    this.renderer.render(this.scene, this.camera)
  }

  // --- the pointer: drag turns it (sideways round, up and down how high it's seen from); a click
  // brings a level out on its own, or puts it back ---
  pick(e) {
    const r = this.canvas.getBoundingClientRect()
    const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(p, this.camera)
    const solo = this.want.solo
    const live = this.items.filter((it) => it.obj.visible && it.alpha > 0.5)
    // one on its own where it is; in the stack, where each sits in it (so one coming out from under the
    // pointer is still the one pointed at, and never flickers in and out), and the one pointed at where
    // it is now too (following it out keeps it)
    const faces = solo != null ? live.filter((it) => it.i === solo).map((it) => it.hit) : live.map((it) => it.hitRest)
    const h = this.want.hover
    if (solo == null && h != null && this.items[h].obj.visible) faces.push(this.items[h].hit)
    const hits = this.ray.intersectObjects(faces, false)
    return hits.length ? hits[0].object.userData.level : null
  }
  handlers = {
    pointerdown: (e) => {
      if (!this.want.open || e.button > 0) return
      const solo = this.want.solo
      this.drag = { x: e.clientX, y: e.clientY, moved: false, yaw: solo == null ? this.yaw : this.front[solo].yaw, pitch: solo == null ? this.pitch.x : this.front[solo].pitch, v: 0, t: performance.now(), last: solo == null ? this.yaw : 0 }
      this.spin = 0
      this.canvas.setPointerCapture(e.pointerId)
    },
    pointermove: (e) => {
      const d = this.drag
      if (!d) {
        if (!this.want.open) return
        // (with one on its own, nothing in the stack is pointed at: back, it's as the pointer left it)
        const i = this.want.solo == null ? this.pick(e) : null
        this.canvas.classList.toggle('over', i != null)
        if (i !== this.want.hover) {
          this.setHover(i)
          this.hooks.onHover(i)
        }
        return
      }
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      if (!d.moved && Math.hypot(dx, dy) < 4) return
      if (!d.moved) {
        d.moved = true
        this.canvas.classList.add('dragging')
        this.hooks.onTurned()
        if (this.want.hover != null) {
          this.setHover(null)
          this.hooks.onHover(null)
        }
      }
      const solo = this.want.solo
      const now = performance.now()
      if (solo == null) {
        this.yaw = d.yaw + dx * 0.0085
        this.pitch.snap(clamp(d.pitch + dy * 0.2, 10, 74))
        const dt = Math.max(1, now - d.t) / 1000
        d.v = lerp(d.v, (this.yaw - d.last) / dt, 0.4)
        d.last = this.yaw
      } else {
        this.front[solo] = { yaw: d.yaw + dx * 0.0085, pitch: clamp(d.pitch + dy * 0.2, 18, 90) }
      }
      d.t = now
      this.kick()
    },
    pointerup: (e) => {
      const d = this.drag
      this.drag = null
      this.canvas.classList.remove('dragging')
      if (!d) return
      if (d.moved) {
        // a throw keeps it turning, slowing as it goes
        if (this.want.solo == null && performance.now() - d.t < 70) this.spin = clamp(d.v, -9, 9)
        this.kick()
        return
      }
      const i = this.pick(e)
      if (this.want.solo == null) {
        if (i != null) this.hooks.onSolo(i)
      } else if (i !== this.want.solo) this.hooks.onSolo(null)
    },
    pointercancel: () => {
      this.drag = null
      this.canvas.classList.remove('dragging')
    },
    pointerleave: () => {
      if (this.drag) return
      this.canvas.classList.remove('over')
      if (this.want.hover != null) {
        this.setHover(null)
        this.hooks.onHover(null)
      }
    },
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    for (const [k, f] of Object.entries(this.handlers)) this.canvas.removeEventListener(k, f)
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      for (const m of [].concat(o.material || [])) {
        if (m.uniforms && m.uniforms.map && m.uniforms.map.value) m.uniforms.map.value.dispose()
        if (m.uniforms && m.uniforms.uHt && m.uniforms.uHt.value) m.uniforms.uHt.value.dispose()
        if (m.map) m.map.dispose()
        m.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}

/** what a level is made from: [what, value] rows, the last (where it's from) under a rule */
function Rows({ rows }) {
  return (
    <dl className="lv-rows">
      {rows.map(([k, v], n) => (
        <div key={k + n} className={n === rows.length - 1 ? 'from' : undefined}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The view over the stage. open: shown (false: fold back into the print, then onLanded). solo: the
 * level on its own, or null. measure(): the print's box on the stage (css px), so it starts and ends
 * exactly on it. onCover(true) once it's drawn over the print (the page's own print can hide).
 */
export default function Levels({ design, open, solo, theme, measure, onSolo, onCover, onLanded }) {
  const box = useRef(null)
  const canvasRef = useRef(null)
  const names = useRef([])
  const view = useRef(null)
  const started = useRef(false) // its first picture is drawn (over the print on the page)
  const hooks = useRef({})
  const [art, setArt] = useState(null)
  const [hover, setHover] = useState(null)
  const [turned, setTurned] = useState(false)
  const [rect, setRect] = useState(null)
  const inked = usePrint(design, 360, 256) // the stage's word ink (the same print it measures)
  const inkRef = useRef(null)
  const dataRef = useRef(null)
  const [touch] = useState(() => window.matchMedia('(hover: none)').matches)
  hooks.current = { onSolo, onLanded, onHover: setHover, onTurned: () => setTurned(true), names: () => names.current, ink: () => inkRef.current, data: () => dataRef.current, root: () => box.current }

  // the view (on a canvas of its own each time: a canvas keeps the context it was first given, lost
  // or not), and the stage's size (and the print's box on it) as it changes
  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', `The levels of the print, from the top: ${LEVELS.map((l) => l.name.toLowerCase()).join(', ')}. Drag to turn them.`)
    canvasRef.current.appendChild(canvas)
    const v = new View(canvas, {
      onSolo: (i) => hooks.current.onSolo(i),
      onLanded: () => hooks.current.onLanded(),
      onHover: (i) => hooks.current.onHover(i),
      onTurned: () => hooks.current.onTurned(),
      names: () => hooks.current.names(),
      data: () => hooks.current.data(),
      root: () => hooks.current.root(),
      ink: () => hooks.current.ink(),
    })
    view.current = v
    const el = box.current
    const resize = () => {
      const r = measure()
      if (r) setRect((old) => (old && old.w === r.w && old.h === r.h && old.x === r.x && old.y === r.y ? old : r))
      v.setSize(el.clientWidth, el.clientHeight, r)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()
    return () => {
      ro.disconnect()
      v.dispose()
      canvas.remove()
      view.current = null
      started.current = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the levels of what's shown (a hover over a colour shows its levels too), the last kept until the next is made
  const ready = inked && (inked.fills || inked.failed || inked.ink)
  useEffect(() => {
    if (!rect || !design || !ready) return undefined
    let alive = true
    const t = setTimeout(() => {
      levelsOf(design, rect, theme, inked && inked.fills ? inked : null)
        .then((a) => alive && setArt(a))
        .catch(() => {})
    }, art ? 70 : 0)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [design, rect, theme, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  // the first picture: drawn flat over the print, then the print on the page can hide and it opens
  useEffect(() => {
    const v = view.current
    if (!v || !art) return
    v.setArt(art)
    if (!started.current) {
      started.current = true
      v.drawNow()
      onCover(true)
    }
    v.setOpen(open)
  }, [art]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const v = view.current
    if (!v || !started.current) return undefined
    if (open) {
      v.setOpen(true)
      return undefined
    }
    // it ends where the print is now; with less motion asked for, it fades (the print on the page
    // already back under it) rather than turning
    const r = measure()
    if (r) v.setRect(r)
    if (!v.reduce) {
      v.setOpen(false)
      return undefined
    }
    const t = setTimeout(() => v.setOpen(false), 200)
    return () => clearTimeout(t)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (view.current) view.current.setSolo(solo)
  }, [solo])
  // (the caption's height, for a level on its own to sit above it where its rows run under it)
  const captionRef = useRef(null)
  useLayoutEffect(() => {
    const el = captionRef.current
    if (view.current && el && solo != null) view.current.setCaption(el.offsetHeight)
  })
  useEffect(() => {
    if (view.current) view.current.setTheme(theme)
  }, [theme])

  const words = art && art.words
  const here = solo != null ? LEVELS[solo] : null
  return (
    <div className={open ? 'lv on' : 'lv'} ref={box}>
      <div className="lv-gl" ref={canvasRef} />
      <canvas className="lv-ink" ref={inkRef} aria-hidden="true" />
      <div className={hover != null ? 'lv-names some' : 'lv-names'}>
        {LEVELS.map((L, i) => (
          <button
            key={L.key}
            type="button"
            ref={(el) => (names.current[i] = el)}
            className={hover === i ? 'lv-name on' : 'lv-name'}
            onClick={() => onSolo(i)}
            onPointerEnter={() => {
              setHover(i)
              view.current && view.current.setHover(i)
            }}
            onPointerLeave={() => {
              setHover(null)
              view.current && view.current.setHover(null)
            }}
            tabIndex={open && solo == null ? 0 : -1}
          >
            <span className="lv-words">
              <b>{L.name}</b>
              <span>{words ? words[L.key].short : ' '}</span>
            </span>
          </button>
        ))}
      </div>
      <p className={open && solo == null && !turned ? 'lv-hint on' : 'lv-hint'}>Drag to turn it. {touch ? 'Tap' : 'Click'} a level to see it on its own.</p>
      <div className={open && here ? 'lv-caption on' : 'lv-caption'} aria-live="polite" ref={captionRef}>
        {here ? (
          <>
            <div className="lv-step">
              <button type="button" onClick={() => onSolo(solo - 1)} disabled={solo <= 0} aria-label="The level over it">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <h2>{here.name}</h2>
              <button type="button" onClick={() => onSolo(solo + 1)} disabled={solo >= N - 1} aria-label="The level under it">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <p>{words ? words[here.key].long : ''}</p>
            {words && words[here.key].data ? <Rows rows={words[here.key].data} /> : null}
          </>
        ) : null}
      </div>
      <div className="lv-data" ref={dataRef} aria-hidden={here ? undefined : 'true'}>
        {here && words && words[here.key].data ? <Rows rows={words[here.key].data} /> : null}
      </div>
    </div>
  )
}
