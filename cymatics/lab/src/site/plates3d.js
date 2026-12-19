// The Plates view's 3D stage: the figure lifts off the screen, tilts back and comes apart into its
// plates, stacked in depth (the highest band on top), each drawing only what it hears, live. A port of
// Placeprint's levels view (ushuaia/placeprint/lab/app/Levels.jsx) with live pictures:
//
// - hover slides a plate a little way out of the stack in its own plane (never up it), its name with
//   it; a click pulls it the rest of the way out while the others fade, then turns it to face you;
//   back, it turns back first, then slides in as the others come back;
// - dragging turns the stack (pitch clamped, a throw keeps it turning);
// - closing turns it back face on and lays the plates together over the figure, then hands back to the
//   2D picture with a short crossfade (FADE).
//
// It draws on the site's one canvas while it's open: siteView.frame() calls stage.frame(s, dt) every
// frame instead of painting the 2D picture. Each plate's picture is drawn into its own target on frames
// that have a snapshot (s), the salt with SandShade (as paintScreen draws it, one plate at a time) or a
// look with a Particles of its own (uOnlyPlate: that plate's grains alone). The sheets show them through
// a pass-through shader (they already hold display sRGB) in a 4× multisampled RGBA8 target, which is
// then copied to the canvas. Everything that moves is a spring (spring.js), so any of it can be reversed
// halfway.
//
// The screen itself becomes the stack (David, 2026-12-16: "that entire screen to morph itself… the top
// layer, and you just see the stack in that space"). Laid flat, the top sheet is exactly the screen: its
// rect, its 22 px corners, its black, the whole figure on it. Opening, it tilts back and the others slide
// out from under it, black slabs of the same shape, each carrying its own plate, floating on the page:
// the canvas (opaque: Engine makes it alpha: false) is painted the page's own --body colour, and
// plates.css takes the screen's black, glass shade and lip away while it's lifted.
//
// How a slab is drawn: its silhouette (opaque black, every slab before any picture, so the page never
// shows through one); a glass tint over what's behind it (a far slab's picture shows faintly through
// a near one); its picture laid on by MAX, as the 2D view lightens its plates together (the top slab's
// carries every plate while it lies flat, so it starts and lands as the 2D picture); a hairline rim.
// Under the stack, a soft shadow on the page: each slab projected onto it along the light.
//
// What keeps it clean (Placeprint's lessons, memory three-transition-glitches): hit tests run against
// each plate's rest pose (and the hovered one's current one); a fading sheet stops writing depth; a
// picked plate turns only once the others are under 3%; the names show only while the pointer is on the
// stack (inspecting), never at rest.
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { Pass } from '../render/Engine.js'
import { Particles } from '../render/Particles.js'
import { lookDesign } from '../patterns/look.js'
import { lookOf } from '../looks/design.js'
import { mediumOf } from '../engine/liquid.js'
import { crossovers } from '../engine/crossover.js'
import { session } from '../patterns/session.js'
import { plateSpecs, DRIVE_POINTS } from '../patterns/design.js'
import { MATERIALS } from '../engine/materials.js'
import { Spring } from './spring.js'
import { Hairlines, DRAW, trims, sizeX, sizeY, centreMark } from './platesDrawing.js'

const RAD = Math.PI / 180
const DIST = 10 // the camera's distance (world units; a plate is 1 wide)
const FOV = 26
const PITCH = 30 // the stack seen from this high (degrees above its sheets)
const PITCH_MIN = 12
const PITCH_MAX = 40
const YAW = -28 // and turned this far
const STAGGER = 0.08 // each plate a little after the one over it
const HOVER = 0.075 // out of the stack, in its own plane: a plate under the pointer this far (plate widths)
const OUT = 0.5 // one picked this far, and then it turns to you
const TURN = 0.72 // (once it's this much of the way out)
const HOME = 0.2 // back, it turns until it's this little of the way round, then goes in
const FADE = 0.1 // s: the crossfade from and to the 2D picture (laid flat, the two are the same picture)
const FADE_REDUCED = 0.3 // s: with less motion asked for, the crossfade is all there is
const SALT_BLEED = 1.04 // as siteView's: the salt plate's face a touch wider than the screen's square
const LOOK_FIT = 0.92 // as RigView's fit: a look's plate on the screen's square
const GLASS_A = 0.86 // a slab's tint over what's behind it: a far plate shows through at 14%
const EDGE_A = 0.16 // the hairline round each slab (white)
const RADIUS_PX = 22 // the screen's corners (site.css .screen), scaled with the slab
const SHADOW = { light: 0.11, dark: 0.3 } // each slab's shadow on the page, at its darkest
const LIGHT = { x: 0.04, y: -0.3 } // the shadow's drift on the page per unit of height over it (light from above)
const CORNERS = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [0.5, 0.5],
  [-0.5, 0.5],
]
const X = new THREE.Vector3(1, 0, 0)
const Z = new THREE.Vector3(0, 0, 1)
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
/** sheets seen from `pitch` degrees above them, turned `yaw` (radians) about their own normal */
const tilt = (pitch, yaw, out = new THREE.Quaternion()) => out.setFromAxisAngle(X, -(90 - pitch) * RAD).multiply(new THREE.Quaternion().setFromAxisAngle(Z, yaw))
/** each plate's height in the open stack (plate widths, centred), plate 0 (the lowest band) at the bottom */
const gapOf = (n) => (n <= 1 ? 0 : Math.min(0.34, 0.8 / (n - 1)))
const heights = (n) => Array.from({ length: n }, (_, p) => (p - (n - 1) / 2) * gapOf(n))

// --- what each plate hears, in plain words -------------------------------------------------------
const hz = (f) => {
  if (f >= 1000) return `${(Math.round(f / 100) / 10).toString()} kHz`
  return `${Math.round(f / 10) * 10} Hz`
}
const NAMES = { 1: ['The plate'], 2: ['Low', 'High'], 3: ['Low', 'Middle', 'High'], 4: ['Low', 'Low middle', 'High middle', 'High'] }
/** [{ name, hears, line }] for the plates of design d, lowest band first */
export function platesOf(d, count) {
  const n = Math.max(1, Math.min(4, count || 1))
  const bands = d && d.split === 'band' && d.pitch !== 'notes' && n > 1
  if (!bands) {
    if (n === 1) return [{ name: 'The plate', hears: 'all of the sound', line: 'It hears all of the sound.' }]
    return Array.from({ length: n }, (_, p) => ({ name: `Plate ${p + 1}`, hears: 'a note of its own', line: 'It rings a note of its own, and draws only that.' }))
  }
  const c = crossovers(d)
  return Array.from({ length: n }, (_, p) => {
    const hears = p === 0 ? `below ${hz(c[0])}` : p === n - 1 ? `above ${hz(c[n - 2])}` : `${hz(c[p - 1])} to ${hz(c[p])}`
    return { name: NAMES[n][p], hears, line: `It hears ${hears}, and draws only that.` }
  })
}

// --- the materials (GLSL ES 3.00, highp) ---------------------------------------------------------
const VS = /* glsl */ `
precision highp float;
precision highp int;
in vec3 position;
in vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
// a slab's outline: a rounded rect, p and half in square units (the plate's picture is the unit square)
const ROUND = /* glsl */ `
uniform vec2 uExtent;          // the slab's width and height (square units: 1 open, the screen's own laid flat)
uniform float uRadius;         // its corners
uniform float uAlpha;
in vec2 vUv;
out vec4 outColor;
float roundRect(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// coverage of the slab at this pixel (its edge antialiased), and how many px inside its edge it is
float cover(float sd, out float inside) {
  float w = max(fwidth(sd), 1e-6);
  inside = -sd / w;
  return clamp(0.5 - sd / w, 0.0, 1.0);
}`
const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
`
// its silhouette: opaque, the screen's black
const SILHOUETTE_FS = /* glsl */ `${HEAD}${ROUND}
uniform vec3 uGround;
void main() {
  float d;
  float c = cover(roundRect((vUv - 0.5) * uExtent, uExtent * 0.5, uRadius), d);
  outColor = vec4(uGround, c * uAlpha);
}`
// the glass: a tint over what's behind it, and a hairline round its edge (a pixel or so, whatever the turn)
const GLASS_FS = /* glsl */ `${HEAD}${ROUND}
uniform vec3 uGround;
uniform float uGlassA;
uniform float uEdgeA;
void main() {
  float d;
  float c = cover(roundRect((vUv - 0.5) * uExtent, uExtent * 0.5, uRadius), d);
  float e = (1.0 - smoothstep(0.0, 1.25, d)) * uEdgeA;
  float a = e + uGlassA * (1.0 - e);
  vec3 rgb = (vec3(1.0) * e + uGround * uGlassA * (1.0 - e)) / max(a, 1e-4);
  outColor = vec4(rgb, a * c * uAlpha);
}`
// the picture, exactly as drawn (display sRGB), on the unit square in the slab's middle (the ground round
// it), faded toward black (it's laid on by MAX). uAll: the other plates' pictures too (the top slab, flat)
const PICTURE_FS = /* glsl */ `${HEAD}${ROUND}
uniform sampler2D uMap0;
uniform sampler2D uMap1;
uniform sampler2D uMap2;
uniform sampler2D uMap3;
uniform int uOwn;
uniform int uCount;
uniform float uAll;
uniform vec3 uGround;
void main() {
  vec2 p = (vUv - 0.5) * uExtent;
  float d;
  float c = cover(roundRect(p, uExtent * 0.5, uRadius), d);
  vec2 q = clamp(p + 0.5, 0.0, 1.0);
  vec3 m0 = texture(uMap0, q).rgb;
  vec3 m1 = texture(uMap1, q).rgb;
  vec3 m2 = texture(uMap2, q).rgb;
  vec3 m3 = texture(uMap3, q).rgb;
  vec3 own = uOwn == 0 ? m0 : uOwn == 1 ? m1 : uOwn == 2 ? m2 : m3;
  vec3 rest = vec3(0.0);
  if (uCount > 0 && uOwn != 0) rest = max(rest, m0);
  if (uCount > 1 && uOwn != 1) rest = max(rest, m1);
  if (uCount > 2 && uOwn != 2) rest = max(rest, m2);
  if (uCount > 3 && uOwn != 3) rest = max(rest, m3);
  vec3 col = max(own, rest * uAll);
  vec2 off = abs(p) - 0.5;
  col = max(off.x, off.y) > 0.0 ? uGround : col;
  outColor = vec4(col * c * uAlpha, 1.0);
}`
// a slab's shadow on the page: its outline, softened (uSoft, square units), on a plane padded round it
const SHADOW_FS = /* glsl */ `${HEAD}
uniform vec2 uExtent;
uniform float uPad;
uniform float uRadius;
uniform float uSoft;
uniform float uAlpha;
in vec2 vUv;
out vec4 outColor;
float roundRect(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  vec2 p = (vUv - 0.5) * (uExtent + 2.0 * uPad);
  float sd = roundRect(p, uExtent * 0.5 - uSoft * 0.5, max(uRadius, uSoft));
  float a = 1.0 - smoothstep(-uSoft, uSoft, sd);
  outColor = vec4(0.0, 0.0, 0.0, a * a * uAlpha);
}`
// the scene onto the canvas, pixel for pixel, at uAlpha over what's there (the crossfade)
const BLIT_FS = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uTex;
uniform float uAlpha;
out vec4 outColor;
void main() {
  outColor = vec4(texelFetch(uTex, ivec2(gl_FragCoord.xy), 0).rgb, uAlpha);
}`

/** the nearest point to (x, y) on a quad's edges (screen px): { x, y, k (the edge from corner k), t } */
function nearestOnQuad(x, y, q) {
  let best = null
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = q[k]
    const [bx, by] = q[(k + 1) % 4]
    const dx = bx - ax
    const dy = by - ay
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0, 1)
    const px = ax + dx * t
    const py = ay + dy * t
    const d = (px - x) ** 2 + (py - y) ** 2
    if (!best || d < best.d) best = { x: px, y: py, k, t, d }
  }
  return best
}

/** a display-sRGB colour as three's clear takes it for a render target (it would linearise it) */
const displayClear = (c, out = new THREE.Color()) => {
  const t = {}
  c.getRGB(t, THREE.SRGBColorSpace)
  return out.setRGB(t.r, t.g, t.b, THREE.LinearSRGBColorSpace)
}

export class PlatesStage {
  /**
   * view: the SiteView; host: the element over the screen that takes the pointer;
   * hooks: { onHover(i), onPick(i | null), onTurned(), onLanded(), onInfo(list), names(), root() }
   */
  constructor(view, host, hooks) {
    this.view = view
    this.host = host
    this.hooks = hooks
    this.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    this.camera.position.set(0, 0, DIST)
    this.camera.updateMatrixWorld()
    this.ray = new THREE.Raycaster()
    this.plane = new THREE.PlaneGeometry(1, 1)
    this.open = new Spring(0, 0.95, 0.04)
    this.pitch = new Spring(PITCH, 0.5)
    this.yaw = YAW * RAD
    this.shownYaw = 0
    this.spin = 0
    this.inspect = new Spring(0, 0.3) // the pointer on the stack: the names come
    this.hoverT = -1e9
    this.want = { open: false, solo: null, hover: null }
    this.back = null
    this.items = []
    this.size = { w: 0, h: 0, dpr: 1 }
    this.phase = 'off' // 'in' (crossfading from 2D), 'on', 'out' (crossfading back), 'off'
    this.fade = 0
    this.clearColor = new THREE.Color()
    this.msaa = null
    this.texSize = 0
    this.particles = null
    this.infoKey = ''
    this.blit = new Pass({ fragmentShader: BLIT_FS, uniforms: { uTex: { value: null }, uAlpha: { value: 1 } } })
    this.blit.material.blending = THREE.NormalBlending
    this.blit.material.transparent = true
    this.aniso = Engine.getRenderer().capabilities.getMaxAnisotropy()
    // the page's own colour, painted round the stack (and again when the system turns light or dark)
    this.body = new THREE.Color()
    this.dark = false
    this.readBody()
    this.scheme = window.matchMedia('(prefers-color-scheme: dark)')
    this.onScheme = () => this.readBody()
    this.scheme.addEventListener?.('change', this.onScheme)
    this.lifted = null
    // the technical drawing, only while you inspect (platesDrawing.js), and what each plate is doing
    this.lines = new Hairlines(this.scene)
    this.words = []
    this.specT = -1e9
    this.gS = [0, 0, 0, 0]
    for (const [k, f] of Object.entries(this.handlers)) host.addEventListener(k, f)
  }

  readBody() {
    const css = getComputedStyle(document.documentElement).getPropertyValue('--body').trim() || '#dcdcde'
    this.body.setStyle(css, THREE.SRGBColorSpace)
    const t = {}
    this.body.getRGB(t, THREE.SRGBColorSpace)
    this.dark = 0.2126 * t.r + 0.7152 * t.g + 0.0722 * t.b < 0.5
    // the drawing's inks: the page's on the page, a light one on the slabs (always black)
    const ink = new THREE.Color().setStyle(getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#1d1d1f', THREE.SRGBColorSpace)
    ink.getRGB(t, THREE.SRGBColorSpace)
    this.inkPage = [t.r, t.g, t.b]
    this.inkSlab = [0.93, 0.93, 0.94]
    this.inkCss = `${Math.round(t.r * 255)}, ${Math.round(t.g * 255)}, ${Math.round(t.b * 255)}`
  }

  // --- the plates: a sheet each (glass, then its picture), its target and its springs -------------
  build(n) {
    const first = this.items.length === 0
    for (const it of this.items) this.dropItem(it)
    const S = this.texSize || 512
    this.items = Array.from({ length: n }, (_, p) => {
      const obj = new THREE.Group()
      this.scene.add(obj)
      const target = new THREE.WebGLRenderTarget(S, S, {
        type: THREE.UnsignedByteType,
        format: THREE.RGBAFormat,
        depthBuffer: false,
        stencilBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
      })
      target.texture.anisotropy = this.aniso
      const raw = (fragmentShader, uniforms, extra = {}) =>
        new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader, uniforms, transparent: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, ...extra })
      const shape = () => ({ uExtent: { value: new THREE.Vector2(1, 1) }, uRadius: { value: 0.03 }, uAlpha: { value: 1 }, uGround: { value: new THREE.Vector3() } })
      // (the silhouettes write depth while a slab is solid, so the drawing's lines know what hides them)
      const silhouette = raw(SILHOUETTE_FS, shape(), { depthTest: true, depthWrite: true, depthFunc: THREE.LessEqualDepth })
      const glass = raw(GLASS_FS, { ...shape(), uGlassA: { value: GLASS_A }, uEdgeA: { value: 0 } })
      const picture = raw(
        PICTURE_FS,
        { ...shape(), uMap0: { value: null }, uMap1: { value: null }, uMap2: { value: null }, uMap3: { value: null }, uOwn: { value: p }, uCount: { value: n }, uAll: { value: 0 } },
        { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendEquationAlpha: THREE.MaxEquation },
      )
      const shadowMat = raw(SHADOW_FS, { uExtent: { value: new THREE.Vector2(1, 1) }, uPad: { value: 0.1 }, uRadius: { value: 0.03 }, uSoft: { value: 0.03 }, uAlpha: { value: 0 } })
      const sm = new THREE.Mesh(this.plane, silhouette)
      const gm = new THREE.Mesh(this.plane, glass)
      const pm = new THREE.Mesh(this.plane, picture)
      sm.frustumCulled = gm.frustumCulled = pm.frustumCulled = false
      obj.add(sm, gm, pm)
      // its shadow lies on the page, placed by hand each frame (the slab projected along the light)
      const shadow = new THREE.Mesh(this.plane, shadowMat)
      shadow.frustumCulled = false
      shadow.matrixAutoUpdate = false
      shadow.matrixWorldAutoUpdate = false
      shadow.renderOrder = p
      this.scene.add(shadow)
      // what the pointer finds: the plate where it is now, and where it sits in the stack (held there as
      // it slides out, so it stays the one pointed at)
      const none = new THREE.MeshBasicMaterial({ visible: false })
      const hit = new THREE.Mesh(this.plane, none)
      const hitRest = new THREE.Mesh(this.plane, none)
      hit.userData.plate = p
      hitRest.userData.plate = p
      obj.add(hit, hitRest)
      const shown = new Spring(first ? 1 : 0, 0.4)
      shown.to = 1
      if (this.reduce) shown.snap(1)
      return {
        p,
        obj,
        target,
        silhouette,
        glass,
        picture,
        shadowMat,
        shadow,
        sm,
        gm,
        pm,
        hit,
        hitRest,
        none,
        rest: new THREE.Matrix4(),
        pull: new Spring(0, 0.3),
        flip: new Spring(0, 0.62, 0.04),
        seen: new Spring(1, 0.4),
        look: new Spring(0, 0.3), // its own drawing: under the pointer, or on its own
        z: 0,
        shown,
        alpha: 1,
        pullW: 0,
        room: OUT,
        drawn: false,
      }
    })
    // every picture to every slab (the top one shows them all while it lies flat)
    for (const it of this.items) for (let k = 0; k < 4; k++) it.picture.uniforms[`uMap${k}`].value = this.items[Math.min(k, n - 1)].target.texture
    this.front = this.items.map(() => ({ pitch: 90, yaw: 0 }))
    if (this.want.solo != null && this.want.solo >= n) {
      this.want.solo = null
      this.hooks.onPick(null)
    }
    if (this.want.hover != null && this.want.hover >= n) this.setHover(null)
    this.back = null
    this.fit()
  }

  dropItem(it) {
    this.scene.remove(it.obj)
    this.scene.remove(it.shadow)
    it.target.dispose()
    it.silhouette.dispose()
    it.glass.dispose()
    it.picture.dispose()
    it.shadowMat.dispose()
    it.none.dispose()
  }

  // the canvas's size: the camera, the multisampled target, the pictures' size, the stack's fit
  resize() {
    const { width: w, height: h, dpr } = Engine.size()
    if (w === this.size.w && h === this.size.h && dpr === this.size.dpr) return
    this.size = { w, h, dpr }
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.unit = (2 * DIST * Math.tan((FOV / 2) * RAD)) / h // world units per css px, at the middle
    const W = Math.max(1, Math.round(w * dpr))
    const H = Math.max(1, Math.round(h * dpr))
    if (!this.msaa) {
      this.msaa = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    } else this.msaa.setSize(W, H)
    this.lines.setSize(W, H)
    // a plate's picture as big as it's shown on its own (the screen's square, less the caption), at most 1024
    const S = clamp(Math.round(Math.min(w, h) * dpr * 0.9), 256, 1024)
    if (S !== this.texSize) {
      this.texSize = S
      for (const it of this.items) {
        it.target.setSize(S, S)
        it.drawn = false
      }
    }
    this.fit()
  }

  // where the stack sits open: as big as fits whichever way it's turned, with room for the words over
  // it and, on a wide screen, the names beside it; and where a plate sits on its own
  fit() {
    const { w, h } = this.size
    const u = this.unit
    const n = this.items.length
    if (!w || !n) return
    this.narrow = w < 520
    // (over it the hint; under it Record and Photo, at the room's foot)
    const padT = this.narrow ? 44 : 52
    const padB = this.narrow ? 88 : 96
    // (beside it, the names on the right and the ruler's crossovers on the left)
    const names = this.narrow ? 0 : clamp(w * 0.17, 100, 165)
    const room = { l: 20 + names * 0.3, r: Math.max(100, w - 20 - names * 0.7), t: padT, b: Math.max(padT + 80, h - padB) }
    // as big as fits, measured through the camera (the near plates stand bigger), whichever way it's
    // turned (from the resting pitch, as Placeprint fits it); a few rounds, as the perspective shifts with the size
    const zz = heights(n)
    const zs = [zz[0], zz[n - 1]]
    const qs = []
    for (const pitch of [PITCH]) for (let a = 0; a < 360; a += 15) qs.push(tilt(pitch, a * RAD))
    const M = new THREE.Matrix4()
    const v = new THREE.Vector3()
    const at = new THREE.Vector3()
    const S = new THREE.Vector3()
    const box = (s) => {
      const b = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity }
      const add = (vec) => {
        vec.project(this.camera)
        const px = ((vec.x + 1) / 2) * w
        const py = ((1 - vec.y) / 2) * h
        b.l = Math.min(b.l, px)
        b.r = Math.max(b.r, px)
        b.t = Math.min(b.t, py)
        b.b = Math.max(b.b, py)
      }
      S.set(s, s, s)
      const pts = []
      for (const q of qs) {
        M.compose(at, q, S)
        pts.length = 0
        let z0 = Infinity
        for (const z of zs)
          for (const [x, y] of CORNERS) {
            const Q = new THREE.Vector3(x, y, z).applyMatrix4(M)
            Q.sx = x
            pts.push(Q)
            z0 = Math.min(z0, Q.z)
          }
        z0 -= 0.03 * s
        for (const Q of pts) {
          add(v.copy(Q))
          // and its shadow on the page (just behind the stack, as layout() lays it), with its blur
          const hgt = Q.z - z0
          const soft = (0.03 + 0.06 * (hgt / s)) * s
          add(v.set(Q.x + LIGHT.x * hgt + Math.sign(Q.sx) * soft, Q.y + LIGHT.y * hgt - soft, z0))
        }
      }
      return b
    }
    let s = Math.min(w, h) * 0.5 * u
    for (let k = 0; k < 4; k++) {
      let b = box(s)
      s *= Math.min((room.r - room.l) / Math.max(1, b.r - b.l), (room.b - room.t) / Math.max(1, b.b - b.t))
      b = box(s)
      at.x += ((room.l + room.r) / 2 - (b.l + b.r) / 2) * u
      at.y -= ((room.t + room.b) / 2 - (b.t + b.b) / 2) * u
    }
    this.s1 = s
    this.p1 = { x: at.x, y: at.y }
    // laid flat: the plate exactly over the 2D picture (the screen's square, centred)
    this.s0 = Math.min(w, h) * u
    this.p0 = { x: 0, y: 0 }
    // on its own: face on, under its caption and over Record and Photo, its size drawn over it (and up
    // its left side where there's room), what it's doing in a column beside it
    const cap = this.narrow ? 70 : 80
    const foot = this.narrow ? 100 : 104
    const col = this.narrow ? 128 : 184
    const gapC = this.narrow ? 16 : 30
    // (its size up its left side: the line DIM out, then its words, about 36 px)
    const dimK = this.narrow ? 0 : DRAW.DIM + DRAW.SLASH
    const dimC = this.narrow ? 4 : 52
    const dimT = (side) => side * (DRAW.DIM + DRAW.SLASH) + 18
    let side = Math.min((w - 32 - dimC - gapC - col) / (1 + dimK), (h - cap - foot - 18) / (1 + DRAW.DIM + DRAW.SLASH))
    side = Math.max(60, side)
    const dimL = side * dimK + dimC
    const left = Math.max(16 + dimL, (w - (dimL + side + gapC + col)) / 2 + dimL)
    const top = cap + Math.max(0, (h - foot - cap - dimT(side) - side) / 2) + dimT(side)
    this.solo2d = { x: left, y: top, side, colX: left + side + gapC, colW: col }
    this.frontS = side * u
    this.frontP = new THREE.Vector3((left + side / 2 - w / 2) * u, -(top + side / 2 - h / 2) * u, 0)
    const root = this.hooks.root?.()
    if (root) root.style.setProperty('--front-x', this.narrow ? '0px' : `${Math.round(left + side / 2 - w / 2)}px`)
  }

  /** plate i's place on its own now (turned as a drag has left it) */
  frontOf(i) {
    const f = this.front[i]
    return { pos: this.frontP, q: tilt(f.pitch, f.yaw), scale: new THREE.Vector3(this.frontS, this.frontS, this.frontS) }
  }

  // --- what's wanted ------------------------------------------------------------------------------
  setOpen(open) {
    if (this.want.open === open && (open ? this.phase !== 'off' : true)) return
    this.want.open = open
    const v = this.view
    if (open) {
      if (this.phase === 'off' || this.phase === 'out') {
        if (this.phase === 'off') this.fade = 0
        this.phase = 'in'
      }
      v.stage = this
      this.open.tune(0.95, 0.04).to = 1
      if (this.reduce) this.open.snap(1)
    } else {
      // back the short way round (one out on its own coming back as it goes)
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))
      this.spin = 0
      this.open.tune(0.8, 0).to = 0
      if (this.want.solo != null) this.back = this.want.solo
      this.want.solo = null
      this.want.hover = null
      if (this.reduce) {
        this.open.snap(0)
        for (const it of this.items) {
          it.pull.snap(0)
          it.flip.snap(0)
          it.seen.snap(1)
        }
        this.back = null
      }
    }
    this.retarget()
  }
  setSolo(i) {
    const was = this.want.solo
    if (i === was || !this.want.open) return
    if (i != null && (i < 0 || i >= this.items.length)) return
    this.want.solo = i
    if (i != null) this.front[i] = { pitch: 90, yaw: 0 }
    // the one that was out comes back (or, another picked instead, goes where it is)
    this.back = i == null ? was : null
    this.spin = 0
    this.retarget()
  }
  setHover(i) {
    if (i === this.want.hover) return
    this.want.hover = i
    if (i != null) this.hoverT = performance.now()
    this.hooks.onHover(i)
    this.retarget()
  }

  // where each plate's springs are heading now: run with every change and every frame, as some of it
  // waits on how far a plate has got (one picked turns once it's most of the way out and the rest have
  // gone; one coming back goes in, and the rest come back, once it's turned most of the way back)
  retarget() {
    const s = this.want.solo
    const back = this.back
    const items = this.items
    const home = back == null || !items[back] || items[back].flip.x < HOME
    const hov = this.want.open && s == null && home ? this.want.hover : null
    if (hov != null) this.hoverT = performance.now()
    const hover0 = this.reduce ? 0 : HOVER
    const gone = items.every((it) => it.p === s || it.seen.x < 0.03)
    for (const it of items) {
      const { pull: P, flip: F, seen: A } = it
      const out = this.reduce ? 0 : it.room
      const hover = Math.min(hover0, out)
      if (this.reduce && it.p === s) {
        // (less motion: it fades out of the stack as the rest do, and fades in on its own in front)
        if (F.x < 1 && A.x < 0.02 && gone) {
          F.snap(1)
          P.snap(0)
        }
        A.tune(0.3).to = F.x < 1 ? 0 : 1
      } else if (this.reduce && it.p === back) {
        // (and back: it fades out in front, then into its place as the rest come back)
        if (F.x > 0 && A.x < 0.02) {
          F.snap(0)
          P.snap(0)
        }
        A.tune(0.3).to = F.x > 0 ? 0 : 1
      } else if (it.p === s) {
        // one stepped to from another isn't there to be seen in the stack: it comes up out in front
        if (A.x < 0.01 && F.x < 0.5) {
          P.snap(out)
          F.snap(1)
        }
        P.tune(0.42).to = out
        if (F.x > 0.002 || (P.x >= TURN * out && gone)) F.tune(0.62, 0.04).to = 1
        A.tune(0.42).to = 1
      } else if (it.p === back) {
        F.tune(0.55).to = 0
        if (F.x < HOME || this.reduce) P.tune(0.42).to = it.p === hov ? hover : 0
        A.tune(0.42).to = 1
      } else if (F.x > 0.002) {
        // out in front, no longer wanted there (another stepped to): it goes where it is, then home unseen
        A.tune(0.42).to = 0
        if (A.x < 0.01) {
          P.snap(0)
          F.snap(0)
        }
      } else {
        P.tune(0.3).to = it.p === hov ? hover : 0
        F.to = 0
        const show = s == null && home
        A.tune(show ? 0.42 : 0.3).to = show ? 1 : 0
      }
    }
    // each plate's own drawing: the one under the pointer, or the one on its own once it's turned to you
    for (const it of items) {
      const focus = s != null ? it.p === s && it.flip.x > 0.5 : it.p === hov
      it.look.to = this.want.open && focus ? 1 : 0
    }
    if (back != null && back !== s && items[back] && items[back].flip.x === 0 && !items[back].pull.moving) this.back = null
    // (the names stay a moment after the pointer leaves a plate, so moving onto its name keeps them)
    const looking = this.want.open && s == null && performance.now() - this.hoverT < 350
    this.inspect.to = looking ? 1 : 0
    if (this.reduce) for (const it of items) if (it.p !== s && it.p !== back) for (const S of [it.pull, it.flip]) S.snap(S.to)
  }

  // --- the frame ---------------------------------------------------------------------------------
  frame(s, dt) {
    const v = this.view
    const n = Math.max(1, Math.min(4, v.nPlates || 1))
    this.resize()
    if (n !== this.items.length) this.build(n)
    if (!this.size.w) return
    const d = s ? s.d : session.design
    const info = platesOf(d, n)
    const key = JSON.stringify(info)
    if (key !== this.infoKey) {
      this.infoKey = key
      this.hooks.onInfo(info)
    }
    // the crossfade with the 2D picture, at either end (on a held frame there's no 2D picture to fade
    // with: keep what's on the canvas)
    const fadeS = this.reduce ? FADE_REDUCED : FADE
    if (this.phase === 'in') {
      this.fade = Math.min(1, this.fade + dt / fadeS)
      if (this.fade >= 1) this.phase = 'on'
    } else if (this.phase === 'out') {
      this.fade = Math.max(0, this.fade - dt / fadeS)
    }
    const under = this.fade < 1
    if (under && !s) return
    if (s) this.drawPictures(s.d, n, under, dt)
    // (opening, it holds flat, exactly over the 2D picture, until the crossfade is done: no ghost)
    this.step(this.phase === 'in' ? 0 : dt)
    this.layout()
    this.lines.begin()
    this.drawing(d)
    this.annotate()
    this.lines.end()
    this.draw(under ? s : null, dt)
    this.paintWords()
    this.liveSpecs(d, n, info, dt)
    // lifted: the screen's black, glass and lip go (plates.css), and come back as it lands
    const lifted = this.want.open || this.open.x > 0.12
    if (lifted !== this.lifted) {
      this.lifted = lifted
      this.hooks.root?.()?.toggleAttribute('data-lifted', lifted)
    }
    // laid flat again: crossfade back to the 2D picture, then give the canvas back
    if (!this.want.open && (this.phase === 'on' || this.phase === 'in') && this.open.x === 0) this.phase = 'out'
    if (this.phase === 'out' && this.fade <= 0) {
      this.phase = 'off'
      this.lifted = false
      this.hooks.root?.()?.removeAttribute('data-lifted')
      v.stage = null
      this.hooks.onLanded()
    }
  }

  // each plate's picture, as the 2D view draws it, into its own target
  drawPictures(d, n, under, dt) {
    const v = this.view
    if (!under) v.time += Math.min(dt, 0.1) // (paintScreen moves it on while it's drawn underneath)
    v.clear.setStyle(v.ground, THREE.SRGBColorSpace)
    const look = lookDesign(d.look)
    if (look) {
      this.particles ??= new Particles({ grains: v.grains, sand: v.sand })
      const L = lookOf({ ...look, ev: look.ev + (d.ev || 0) })
      L.ground = [v.clear.r, v.clear.g, v.clear.b]
      v.sand.prepare()
      for (const it of this.items) {
        this.particles.render({ look: L, target: it.target, fit: LOOK_FIT, time: v.time, plates: n, only: it.p })
        it.drawn = true
      }
      return
    }
    const sp = v.sand.params
    sp.groundPrint = [v.clear.r, v.clear.g, v.clear.b]
    sp.exposure = 2 ** (d.ev || 0)
    sp.clarity = d.clarity || 0
    sp.moveLight = d.moveLight ?? 1
    v.sand.setGrain(mediumOf(d.medium).grain)
    for (const it of this.items) {
      v.sand.render({ plate: it.p, target: it.target, fit: SALT_BLEED })
      it.drawn = true
    }
  }

  step(dt) {
    dt = Math.min(dt, 1 / 20)
    for (const S of [this.open, this.pitch, this.inspect]) S.step(dt)
    for (const it of this.items) for (const S of [it.pull, it.flip, it.seen, it.shown, it.look]) S.step(dt)
    if (this.spin) {
      this.yaw += this.spin * dt
      this.spin *= Math.exp(-2.6 * dt)
      if (Math.abs(this.spin) < 0.03) this.spin = 0
    }
    if (!this.want.open && this.open.x !== 0 && Math.abs(this.open.x) < 0.003 && Math.abs(this.open.v) < 0.06) this.open.snap(0)
    this.retarget()
  }

  // the stack's pose from its springs, then each plate in it (or out of it, on its own)
  layout() {
    const o = clamp(this.open.x, 0, 1.06)
    // (the turn comes in only once it has shrunk: near full size, a turned slab would reach the canvas edge)
    const yaw = this.yaw * (o < 1 ? smooth(0.15, 0.85, o) : o)
    const q = tilt(lerp(90, this.pitch.x, o), yaw)
    // it shrinks and moves ahead of the turn and the spread, so no plate leaves the screen on the way
    const e = o < 1 ? 1 - (1 - o) * (1 - o) : 1 + (o - 1) * 0.5
    const s = lerp(this.s0, this.s1, e)
    const at = new THREE.Vector3(lerp(this.p0.x, this.p1.x, e), lerp(this.p0.y, this.p1.y, e), 0)
    const M = new THREE.Matrix4().compose(at, q, new THREE.Vector3(s, s, s))
    this.stackM = M
    this.stackS = s
    // out of the stack: in its plane, the way that's right on the screen
    const dx = Math.cos(yaw)
    const dy = -Math.sin(yaw)
    this.shownYaw = yaw
    const n = this.items.length
    const zz = heights(n)
    const pos = new THREE.Vector3()
    const quat = new THREE.Quaternion()
    const scl = new THREE.Vector3()
    const L = new THREE.Matrix4()
    // the slabs' shape: laid flat, the screen's own rect and corners; open, the plate's square
    const { w, h } = this.size
    const m = Math.min(w, h)
    const ax = lerp(w / m, 1, clamp(e, 0, 1))
    const ay = lerp(h / m, 1, clamp(e, 0, 1))
    const radius = RADIUS_PX / m
    const edgeA = EDGE_A * smooth(0.05, 0.5, o)
    const g = {}
    this.view.clear.setStyle(this.view.ground, THREE.SRGBColorSpace)
    this.view.clear.getRGB(g, THREE.SRGBColorSpace)
    const all = 1 - smooth(0.02, 0.35, o) // the top slab carries every plate while it lies flat
    for (const it of this.items) {
      const rank = n - 1 - it.p // (from the top: the top plate comes apart first)
      const p = clamp((o - STAGGER * rank) / (1 - STAGGER * Math.max(0, n - 1)), 0, 1.06)
      const off = it.pull.x
      it.z = zz[it.p] * p
      it.rest.makeTranslation(0, 0, it.z).premultiply(M)
      it.pullW = off * s
      // how far it can come out and stay on the screen
      let right = -Infinity
      for (const [x, y] of CORNERS) right = Math.max(right, pos.set(x, y, 0).applyMatrix4(it.rest).project(this.camera).x)
      it.room = clamp((((1 - right) / 2) * this.size.w - 14) * (this.unit / s), 0.04, OUT)
      L.makeTranslation(dx * off, dy * off, zz[it.p] * p)
      L.premultiply(M).decompose(pos, quat, scl)
      const k = clamp(it.flip.x, 0, 1)
      if (k > 0) {
        const F = this.frontOf(it.p)
        pos.lerp(F.pos, k)
        quat.slerp(F.q, k)
        scl.lerp(F.scale, k)
      }
      it.obj.position.copy(pos)
      it.obj.quaternion.copy(quat)
      it.obj.scale.copy(scl)
      it.hitRest.position.set(-dx * off, -dy * off, 0)
      for (const mesh of [it.sm, it.gm, it.pm, it.hit, it.hitRest]) mesh.scale.set(ax, ay, 1)
      const a = clamp(it.shown.x * it.seen.x * (it.drawn ? 1 : 0), 0, 1)
      it.alpha = a
      it.obj.visible = a > 0.003
      it.silhouette.depthWrite = a > 0.97 // (a fading slab hides nothing)
      it.ext = [ax, ay]
      for (const mat of [it.silhouette, it.glass, it.picture]) {
        const U = mat.uniforms
        U.uExtent.value.set(ax, ay)
        U.uRadius.value = radius
        U.uAlpha.value = a
        U.uGround.value.set(g.r, g.g, g.b)
      }
      it.glass.uniforms.uEdgeA.value = Math.max(edgeA, EDGE_A * k)
      it.picture.uniforms.uAll.value = it.p === n - 1 ? all : 0
      it.picture.uniforms.uCount.value = n
      // (nothing writes depth: the slabs are drawn far to near, below, so a fading one can't bite into
      // one passing behind it)
    }
    this.scene.updateMatrixWorld()
    // the shadows on the page: each slab projected along the light onto the plane behind the stack,
    // softer the higher over it it is
    // (the page just behind the stack's deepest corner as it's posed now: its far edge almost touches it)
    let z0 = Infinity
    for (const it of this.items) {
      if (!it.obj.visible) continue
      for (const [x, y] of CORNERS) z0 = Math.min(z0, pos.set(x * ax, y * ay, 0).applyMatrix4(it.obj.matrixWorld).z)
    }
    z0 = (Number.isFinite(z0) ? z0 : at.z) - 0.03 * s
    const Sm = new THREE.Matrix4().set(1, 0, LIGHT.x, -LIGHT.x * z0, 0, 1, LIGHT.y, -LIGHT.y * z0, 0, 0, 0, z0, 0, 0, 0, 1)
    const shadowA = SHADOW[this.dark ? 'dark' : 'light']
    for (const it of this.items) {
      const hgt = Math.max(0, it.obj.position.z - z0) / Math.max(1e-6, it.obj.scale.x)
      const soft = 0.03 + 0.06 * hgt
      const pad = 2 * soft + 0.02
      const U = it.shadowMat.uniforms
      U.uExtent.value.set(ax, ay)
      U.uPad.value = pad
      U.uRadius.value = radius
      U.uSoft.value = soft
      U.uAlpha.value = shadowA * it.alpha * Math.max(smooth(0.08, 0.6, o), clamp(it.flip.x, 0, 1))
      it.shadow.visible = U.uAlpha.value > 0.002
      it.shadow.matrixWorld.copy(Sm).multiply(it.obj.matrixWorld).multiply(new THREE.Matrix4().makeScale(ax + 2 * pad, ay + 2 * pad, 1))
    }
    // the shadows, then every silhouette, then far to near each slab's glass and its picture (laid flat
    // they're level: the top slab last)
    const cam = this.camera.position
    const order = this.items
      .map((it) => [it.obj.position.distanceToSquared(cam), it])
      .sort((A, B) => (Math.abs(B[0] - A[0]) > 1e-9 ? B[0] - A[0] : A[1].p - B[1].p))
    order.forEach(([, it], k) => {
      it.sm.renderOrder = 10 + k
      it.gm.renderOrder = 20 + 2 * k
      it.pm.renderOrder = 21 + 2 * k
    })
  }

  // --- the technical drawing (platesDrawing.js): only while you inspect ---------------------------
  /** the pattern's plate, in words (cached by design) */
  plateOf(d) {
    if (d === this.plateD && this.plateW) return this.plateW
    const sp = plateSpecs(d)[0]
    const cm = Math.round(sp.size * 1000) / 10 || 24
    const mm = Math.round(sp.thickness * 1e4) / 10 || 0.8
    const mat = MATERIALS[sp.material]?.label ?? 'Steel'
    const round = sp.shape === 'circle'
    const drive = DRIVE_POINTS[d.drive]
    this.plateD = d
    this.plateW = {
      size: round ? `⌀ ${cm} cm` : `${cm} cm`,
      plate: round ? `${mat} disc, ${cm} cm across, ${mm} mm` : `${mat}, ${cm} cm square, ${mm} mm`,
      short: `${mat}, ${cm} cm`,
      drive: drive ? `${drive.label === 'Centre' ? 'At the centre' : drive.label}` : 'At the centre',
      at: drive ? drive.at : [0, 0],
      medium: mediumOf(d.medium).label,
    }
    return this.plateW
  }

  /** the slabs as the ink test sees them now: each solid one's inverse pose and half size */
  prepInk() {
    this.inkSlabs = this.items
      .filter((it) => it.obj.visible && it.alpha > 0.5)
      .map((it) => ({ inv: it.obj.matrixWorld.clone().invert(), hx: (it.ext?.[0] ?? 1) / 2, hy: (it.ext?.[1] ?? 1) / 2 }))
  }

  /** whether world point P is seen over a slab (in front of it or behind it), so its ink is the slab's */
  overSlab(P) {
    const O = this.camera.position
    const a = this._a || (this._a = new THREE.Vector3())
    const b = this._b || (this._b = new THREE.Vector3())
    for (const S of this.inkSlabs) {
      a.copy(O).applyMatrix4(S.inv)
      b.copy(P).applyMatrix4(S.inv)
      const dz = a.z - b.z
      if (Math.abs(dz) < 1e-9) continue
      const t = a.z / dz
      if (t <= 0) continue
      const x = a.x + (b.x - a.x) * t
      const y = a.y + (b.y - a.y) * t
      if (Math.abs(x) <= S.hx && Math.abs(y) <= S.hy) return true
    }
    return false
  }

  /** a line from P to Q (world), cut into short pieces each inked for what's under it */
  run(P, Q, alpha, { dash = 0, gap = 0, width = 0.75, over = false, start = 0 } = {}) {
    if (alpha < 0.003) return
    const { w, h, dpr } = this.size
    const pa = P.clone().project(this.camera)
    const pb = Q.clone().project(this.camera)
    const len = Math.hypot(((pb.x - pa.x) * w) / 2, ((pb.y - pa.y) * h) / 2)
    const k = clamp(Math.ceil(len / 9), 1, 48)
    const L = P.distanceTo(Q)
    const A = new THREE.Vector3()
    const B = new THREE.Vector3()
    const mid = new THREE.Vector3()
    // (runs of pieces with the same ink go as one, so nothing doubles where they'd meet)
    let from = 0
    let was = null
    for (let i = 0; i <= k; i++) {
      let slab = null
      if (i < k) {
        A.lerpVectors(P, Q, i / k)
        B.lerpVectors(P, Q, (i + 1) / k)
        slab = this.overSlab(mid.lerpVectors(A, B, 0.5))
      }
      if (i > 0 && (i === k || slab !== was)) {
        A.lerpVectors(P, Q, from / k)
        B.lerpVectors(P, Q, i / k)
        this.lines.piece(A, B, alpha, dash, gap, start + (L * from) / k, was ? this.inkSlab : this.inkPage, width * dpr, over)
        from = i
      }
      was = slab
    }
  }

  /** a list of [x, y, z, x, y, z] in a frame M (world) */
  runAll(list, M, alpha, opt) {
    const P = new THREE.Vector3()
    const Q = new THREE.Vector3()
    for (const l of list) this.run(P.set(l[0], l[1], l[2]).applyMatrix4(M), Q.set(l[3], l[4], l[5]).applyMatrix4(M), alpha, opt)
  }

  /** a screen point (css px) at the depth of world point W, back in the world */
  unproject(x, y, W) {
    const z = W.clone().project(this.camera).z
    return new THREE.Vector3((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2, z).unproject(this.camera)
  }

  // The stack, while the pointer is on it: posts down its corners, the plumb line through every plate's
  // drive point (each marked), and a ruler up its leftmost post marked at each plate, with the
  // crossovers between them. A plate under the pointer, or on its own: its trim marks and its size.
  drawing(d) {
    this.words = []
    if (!d || !this.items.length || !this.stackM) return
    const o = clamp(this.open.x, 0, 1)
    const draw = smooth(0.8, 1, o)
    if (draw < 0.003) return
    this.prepInk()
    const items = this.items
    const n = items.length
    const pl = this.plateOf(d)
    const s = this.stackS
    const M = this.stackM
    const F = 0.002 // (a face's lines a hair over it)
    const flipMax = Math.max(0, ...items.map((it) => clamp(it.flip.x, 0, 1)))
    const stackA = draw * clamp(this.inspect.x, 0, 1) * (1 - smooth(0, 0.3, flipMax))
    const v = new THREE.Vector3()
    const [ax, ay] = pl.at
    if (stackA > 0.003) {
      const zs = items.map((it) => it.z)
      const top = Math.max(...zs) + DRAW.POST
      const bot = Math.min(...zs) - DRAW.POST
      // the posts
      for (const [x, y] of CORNERS) this.runAll([[x, y, top, x, y, bot]], M, 0.3 * stackA, { dash: 0.012 * s, gap: 0.01 * s })
      // the plumb line through the drive points, and each plate's drive point
      this.runAll([[ax, ay, top, ax, ay, bot]], M, 0.62 * stackA, { dash: 0.0036 * s, gap: 0.0095 * s, width: 1 })
      for (const it of items) if (it.obj.visible) this.runAll(centreMark(ax, ay, F), it.obj.matrixWorld, 0.5 * stackA * it.alpha)
      // the ruler, up the post furthest left on the screen: a mark at each plate, its cuts between
      const cuts = n > 1 && d.split === 'band' && d.pitch !== 'notes' ? crossovers(d) : null
      let best = null
      for (const [x, y] of CORNERS) {
        const sx = v.set(x, y, 0).applyMatrix4(M).project(this.camera).x
        if (!best || sx < best.sx) best = { x, y, sx }
      }
      const { x: cx, y: cy } = best
      const marks = []
      for (const it of items) marks.push([cx, cy, it.z, cx + Math.sign(cx) * DRAW.TICK, cy, it.z])
      this.runAll(marks, M, 0.46 * stackA, { width: 0.85 })
      if (cuts) {
        const byZ = [...items].sort((A, B) => A.p - B.p)
        for (let k = 0; k < byZ.length - 1 && k < cuts.length; k++) {
          const zm = (byZ[k].z + byZ[k + 1].z) / 2
          this.words.push({ world: new THREE.Vector3(cx, cy, zm).applyMatrix4(M), centre: null, text: hz(cuts[k]), a: stackA, side: -1, ruler: true })
        }
      }
    }
    // a plate's own: its trim marks, its size over it and up its left side
    for (const it of items) {
      const solo = it.p === this.want.solo
      const fa = draw * it.alpha * clamp(it.look.x, 0, 1) * (solo ? smooth(0.6, 1, clamp(it.flip.x, 0, 1)) : 1)
      if (fa < 0.003 || !it.obj.visible) continue
      const W = it.obj.matrixWorld
      this.runAll(trims(F), W, 0.46 * fa, { width: 0.85 })
      const top = 0.5 + DRAW.DIM
      const C = new THREE.Vector3(0, 0, F).applyMatrix4(W)
      // on its own: over it and up its left side (a phone: over it). In the stack: one size, on the edge
      // that faces furthest left on the screen (away from the names, and seldom under the plate over it)
      let edges = solo ? (this.narrow ? ['top'] : ['top', 'left']) : null
      if (!edges) {
        // the edge whose size the other plates cover least (its line and where its words go), not
        // toward the names; in a tie, left, then the front
        const c0 = C.clone().project(this.camera).x
        const V = (x, y) => new THREE.Vector3(x, y, F).applyMatrix4(W)
        const score = (e) => {
          const across = e === 'top' || e === 'bottom'
          const at = e === 'top' || e === 'right' ? top : -top
          let hits = 0
          for (let k = 0; k <= 6; k++) {
            const t = -0.5 + k / 6
            if (this.overSlab(across ? V(t, at, F) : V(at, t, F))) hits++
          }
          if (this.overSlab(across ? V(0, at * 1.2) : V(at * 1.3, 0))) hits += 4
          const nx = (across ? V(0, at) : V(at, 0)).project(this.camera).x - c0
          return hits + (nx > 0.02 ? 100 : 0) // (never toward the names, where there's another way)
        }
        edges = [['left', 'bottom', 'top', 'right'].map((e) => [e, score(e)]).sort((A, B) => A[1] - B[1])[0][0]]
      }
      for (const e of edges) {
        const across = e === 'top' || e === 'bottom'
        const at = e === 'top' || e === 'right' ? top : -top
        this.runAll(across ? sizeX(at, F) : sizeY(at, F), W, 0.46 * fa, { width: 0.85 })
        const P = across ? new THREE.Vector3(0, at, F) : new THREE.Vector3(at, 0, F)
        this.words.push({ world: P.applyMatrix4(W), centre: C, text: pl.size, a: fa, ...(across ? {} : { side: 0 }) })
      }
      if (solo) this.runAll(centreMark(ax, ay, F), W, 0.6 * fa)
    }
  }

  // the drawing's words, set flat on the stage (never leaning or upside down): each just out from its
  // line, away from its plate's middle; the ruler's beside its post, on the outside
  paintWords() {
    const ink = this.hooks.ink?.()
    if (!ink) return
    const { w, h, dpr } = this.size
    const W = Math.round(w * dpr)
    const H = Math.round(h * dpr)
    if (ink.width !== W || ink.height !== H) {
      ink.width = W
      ink.height = H
    }
    const ctx = ink.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, W, H)
    const words = this.words.filter((L) => L.a > 0.01)
    const dots = this.dots || []
    if (!words.length && !dots.length) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = '400 10.5px ui-monospace, "SF Mono", Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const px = (p) => {
      const q = p.clone().project(this.camera)
      return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h]
    }
    for (const L of words) {
      const [ax, ay] = px(L.world)
      let dx
      let dy
      if (L.side != null) {
        const [cx] = L.centre ? px(L.centre) : [ax + 1]
        dx = L.side < 0 ? -1 : Math.sign(ax - cx) || -1
        dy = 0
      } else {
        const [cx, cy] = px(L.centre)
        dx = ax - cx
        dy = ay - cy
        const l = Math.hypot(dx, dy) || 1
        dx /= l
        dy /= l
      }
      const tw = ctx.measureText(L.text).width
      const off = (L.ruler ? 12 : 8) + (Math.abs(dx) * tw) / 2 + Math.abs(dy) * 6
      // (kept whole on the stage, and never across a slab's edge: moved out a little until it's all on
      // the page, or all on one slab)
      const at = (k) => [clamp(ax + dx * (off + 7 * k), tw / 2 + 4, w - tw / 2 - 4), clamp(ay + dy * (off + 7 * k), 8, h - 8)]
      const on = (x, y) => (this.inkSlabs?.length ? [x - tw / 2, x, x + tw / 2].map((u) => this.overSlab(this.unproject(u, y, L.world))) : [false, false, false])
      let x
      let y
      let slab = false
      let fallback = null
      for (let k = 0; k <= 6; k++) {
        const [px1, py1] = at(k)
        const st = on(px1, py1)
        if (st.every((b) => !b)) {
          ;[x, y, slab] = [px1, py1, false]
          break
        }
        if (!fallback && st.every((b) => b)) fallback = [px1, py1, true]
      }
      if (x == null) [x, y, slab] = fallback || [...at(0), on(...at(0))[1]]
      ctx.fillStyle = `rgba(${slab ? '237, 237, 240' : this.inkCss}, ${(0.72 * L.a).toFixed(3)})`
      ctx.fillText(L.text, Math.round(x), Math.round(y))
    }
    // the leaders' ends on the plates
    for (const D of dots) {
      ctx.fillStyle = `rgba(${D.slab ? '237, 237, 240' : this.inkCss}, ${Math.min(1, D.a).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(D.x, D.y, 2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // what each plate is doing, a few times a second (steady words: its numbers held a quarter second,
  // its loudness eased)
  liveSpecs(d, n, info, dt) {
    if (!d) return
    const bowed = session.bow && !session.driven
    for (let p = 0; p < n; p++) {
      const g = bowed ? 0 : session.plateLive[p]?.gamma || 0
      this.gS[p] += (g - this.gS[p]) * (1 - Math.exp(-Math.min(dt, 0.1) / 0.35))
    }
    const now = performance.now()
    if (now - this.specT < 250) return
    this.specT = now
    const pl = this.plateOf(d)
    const L = session.loaded
    const snap = session.lastSnap
    const grains = this.view.grains?.plates
    const list = info.map((x, p) => {
      let f = 0
      let mode = 0
      if (bowed) f = session.bow.f?.[p] ?? session.bow.f?.[0] ?? 0
      else {
        const sp = snap?.plates?.[p]
        const plate = L?.plates?.[p] ?? L?.plates?.[0]
        if (sp && sp.K && plate) {
          let best = 0
          for (let i = 0; i < sp.K; i++) {
            const e = sp.C[i * sp.K + i]
            const m = plate.modes[sp.idx[i]]
            if (!(e > best) || !m || m.rigid) continue
            best = e
            f = m.f
            mode = m.index + 1
          }
        }
      }
      const g = this.gS[p]
      const leg = session.legibilityPlates?.[p]
      const gr = grains?.[p] ? grains[p].end - grains[p].start : 0
      const gWords = bowed ? 'A silent bow' : g < 0.005 ? 'Still' : `${g < 10 ? g.toFixed(2) : g.toFixed(1)} g rms`
      const fWords = f > 0 ? (f < 1000 ? `${Math.round(f)} Hz` : `${(f / 1000).toFixed(2)} kHz`) : '–'
      const legWords = Number.isFinite(leg) ? `${Math.round(clamp(leg, 0, 1) * 100)}%` : '–'
      return {
        hears: x.hears,
        g: gWords,
        level: bowed ? 0 : clamp(Math.log10(Math.max(g, 0.1) / 0.1) / 2, 0, 1), // (0.1 g to 10 g)
        ringing: f > 0 && mode ? `${fWords}, mode ${mode}` : fWords,
        hz: fWords,
        plate: pl.plate,
        plateShort: pl.short,
        drive: pl.drive,
        medium: pl.medium,
        grains: gr ? `${gr.toLocaleString('en-GB')} grains` : '–',
        readable: legWords,
        live: bowed ? `A silent bow, ${fWords}` : `${g < 0.005 ? 'Still' : `${g < 10 ? g.toFixed(2) : g.toFixed(1)} g`}, ${fWords}`,
      }
    })
    this.hooks.onSpecs?.(list)
  }

  draw(underS, dt) {
    const r = Engine.getRenderer()
    const v = this.view
    r.setRenderTarget(this.msaa)
    r.setClearColor(displayClear(this.body, this.clearColor), 1)
    r.clear(true, true, false)
    const sort = r.sortObjects
    r.sortObjects = true
    r.render(this.scene, this.camera)
    r.sortObjects = sort
    r.setRenderTarget(null)
    // under the crossfade, the 2D picture as it would be now
    if (underS) v.paintScreen(underS, dt)
    this.blit.uniforms.uTex.value = this.msaa.texture
    this.blit.uniforms.uAlpha.value = underS ? smooth(0, 1, this.fade) : 1
    this.blit.render(null, null)
  }

  // the names beside the plates, only while the pointer is on the stack: each at its plate's middle as
  // it rests in the stack, in a column just right of it, its words out to the right as far as the plate
  annotate() {
    const els = this.hooks.names()
    if (!els) return
    const { w, h } = this.size
    const v = new THREE.Vector3()
    const px = (m) => {
      v.copy(m).project(this.camera)
      return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]
    }
    const items = this.items
    const rest = items.map((it) => CORNERS.map(([x, y]) => px(new THREE.Vector3(x, y, 0).applyMatrix4(it.rest))))
    const right = Math.max(...rest.flat().map((p) => p[0]))
    const mids = items.map((it) => new THREE.Vector3(0, 0, 0).applyMatrix4(it.rest))
    const ys = mids.map((m) => px(m)[1])
    const outs = items.map((it, i) => {
      const a = px(mids[i])
      // (the slide's direction in the world: the stack's own across, turned with it)
      const q = new THREE.Vector3(Math.cos(this.shownYaw), -Math.sin(this.shownYaw), 0)
      const b = px(new THREE.Vector3(0, 0, 0).addScaledVector(q, it.pull.x).applyMatrix4(it.rest))
      return b[0] - a[0]
    })
    const GAP_PX = 10
    const PAD_Y = 4
    const tall = items.map((_, i) => (els[i] ? Math.max(0, els[i].offsetHeight - 2 * PAD_Y) : 0))
    const order = ys.map((y, i) => [y, i]).sort((A, B) => A[0] - B[0])
    // names that would crowd go together as a run, spaced and centred on their plates' middles
    const place = (run) => {
      const offs = [0]
      for (let k = 1; k < run.items.length; k++) offs.push(offs[k - 1] + (tall[run.items[k - 1]] + tall[run.items[k]]) / 2 + GAP_PX)
      const mean = run.want.reduce((t, x) => t + x, 0) / run.want.length
      const mid = offs.reduce((t, x) => t + x, 0) / offs.length
      run.ys = offs.map((o) => mean - mid + o)
    }
    const runs = []
    for (const [y, i] of order) {
      runs.push({ items: [i], want: [y] })
      for (;;) {
        const m = runs.length
        if (m < 2) break
        const A = runs[m - 2]
        const B = runs[m - 1]
        place(A)
        place(B)
        const last = A.items[A.items.length - 1]
        if (B.ys[0] - A.ys[A.ys.length - 1] >= (tall[last] + tall[B.items[0]]) / 2 + GAP_PX) break
        runs.splice(m - 2, 2, { items: [...A.items, ...B.items], want: [...A.want, ...B.want] })
      }
    }
    const at = []
    for (const run of runs) {
      place(run)
      run.items.forEach((i, k) => (at[i] = run.ys[k]))
    }
    const widest = Math.max(0, ...els.slice(0, items.length).map((el) => (el ? el.offsetWidth : 0)))
    // (kept whole on the screen)
    const x = Math.max(8, Math.min(right + 18, w - widest - 10))
    const stack = this.narrow ? 0 : smooth(0.72, 1, this.open.x)
    const look = clamp(this.inspect.x, 0, 1)
    els.forEach((el, i) => {
      if (!el) return
      const it = items[i]
      const show = it ? stack * look * smooth(0.5, 1, it.seen.x) * (1 - smooth(0, 0.3, it.flip.x)) * clamp(it.shown.x, 0, 1) : 0
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(at[i] ?? 0)}px) translateY(-50%)`
      el.style.opacity = show.toFixed(3)
      el.style.visibility = show > 0.01 ? 'visible' : 'hidden'
      const words = el.firstElementChild
      // (its words slide out with its plate, but never past the stage's edge)
      outs[i] = Math.max(0, Math.min(outs[i] || 0, w - 8 - x - el.offsetWidth + 16))
      if (words) words.style.transform = `translateX(${outs[i].toFixed(2)}px)`
    })
    // a leader from the name of the plate under the pointer to the nearest point of its edge
    this.dots = []
    const W3 = new THREE.Vector3()
    items.forEach((it, i) => {
      const el = els[i]
      if (!el || !it.obj.visible) return
      const show = stack * look * smooth(0.5, 1, it.seen.x) * (1 - smooth(0, 0.3, it.flip.x)) * clamp(it.shown.x, 0, 1)
      const a = show * it.alpha * clamp(it.look.x, 0, 1) * 0.8
      if (a < 0.005 || at[i] == null) return
      const lx = x + (outs[i] || 0)
      const [hx, hy] = it.ext || [1, 1]
      const wc = CORNERS.map(([cx, cy]) => new THREE.Vector3(cx * hx, cy * hy, 0).applyMatrix4(it.obj.matrixWorld))
      const sc = wc.map((q) => px(q))
      const e = nearestOnQuad(lx - 24, at[i], sc)
      const E = W3.lerpVectors(wc[e.k], wc[(e.k + 1) % 4], e.t).clone()
      const K = this.unproject(lx - 24, at[i], E)
      const T = this.unproject(lx - 10, at[i], E)
      this.run(E, K, a, { over: true })
      this.run(K, T, a, { over: true })
      this.dots.push({ x: e.x, y: e.y, a: Math.min(1, a * 1.6) })
    })
    // what the plate on its own is doing: in a column beside it, by where it rests in front of you (not
    // where a drag has turned it, so the column holds still), coming in as it turns to you, a leader
    // from it to the plate's edge
    const specEl = this.hooks.spec?.()
    if (specEl && this.solo2d) {
      let k = -1
      items.forEach((it, i) => {
        if (k < 0 || it.flip.x > items[k].flip.x) k = i
      })
      const it = items[k]
      const a = it ? smooth(0.55, 1, clamp(it.flip.x, 0, 1)) * clamp(it.seen.x, 0, 1) : 0
      const S = this.solo2d
      const y = S.y + S.side / 2
      specEl.style.transform = `translate(${Math.round(S.colX)}px, ${Math.round(y)}px) translateY(-50%) translateX(${((1 - a) * (this.reduce ? 0 : 8)).toFixed(2)}px)`
      specEl.style.width = `${S.colW}px`
      specEl.style.opacity = a.toFixed(3)
      specEl.style.visibility = a > 0.01 ? 'visible' : 'hidden'
      if (a > 0.01 && it.obj.visible) {
        const [hx] = it.ext || [1, 1]
        const E = new THREE.Vector3(0.5 * hx, 0, 0.002).applyMatrix4(it.obj.matrixWorld)
        const T = this.unproject(S.colX - 10, y, E)
        this.run(E, T, 0.6 * a, { over: true })
        const [ex, ey] = px(E)
        this.dots.push({ x: ex, y: ey, a: Math.min(1, a * 0.9) })
      }
    }
  }

  // --- the pointer: drag turns it; a click brings a plate out on its own, or puts it back ----------
  pick(e) {
    const r = this.host.getBoundingClientRect()
    const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    this.ray.setFromCamera(p, this.camera)
    const solo = this.want.solo
    const live = this.items.filter((it) => it.obj.visible && it.alpha > 0.5)
    const faces = solo != null ? live.filter((it) => it.p === solo).map((it) => it.hit) : live.map((it) => it.hitRest)
    const hv = this.want.hover
    if (solo == null && hv != null && this.items[hv] && this.items[hv].obj.visible) faces.push(this.items[hv].hit)
    const hits = this.ray.intersectObjects(faces, false)
    return hits.length ? hits[0].object.userData.plate : null
  }
  handlers = {
    pointerdown: (e) => {
      if (!this.want.open || e.button > 0) return
      const solo = this.want.solo
      this.drag = {
        x: e.clientX,
        y: e.clientY,
        moved: false,
        yaw: solo == null ? this.yaw : this.front[solo].yaw,
        pitch: solo == null ? this.pitch.x : this.front[solo].pitch,
        v: 0,
        t: performance.now(),
        last: solo == null ? this.yaw : 0,
      }
      this.spin = 0
      this.host.setPointerCapture?.(e.pointerId)
    },
    pointermove: (e) => {
      const d = this.drag
      if (!d) {
        if (!this.want.open || e.pointerType === 'touch') return
        const i = this.want.solo == null ? this.pick(e) : null
        this.host.classList.toggle('over', i != null || this.want.solo != null)
        this.setHover(i)
        return
      }
      const dx = e.clientX - d.x
      const dy = e.clientY - d.y
      if (!d.moved && Math.hypot(dx, dy) < 4) return
      if (!d.moved) {
        d.moved = true
        this.host.classList.add('dragging')
        this.hooks.onTurned()
        this.setHover(null)
      }
      const solo = this.want.solo
      const now = performance.now()
      if (solo == null) {
        this.yaw = d.yaw + dx * 0.0085
        this.pitch.snap(clamp(d.pitch + dy * 0.2, PITCH_MIN, PITCH_MAX))
        const t = Math.max(1, now - d.t) / 1000
        d.v = lerp(d.v, (this.yaw - d.last) / t, 0.4)
        d.last = this.yaw
      } else {
        this.front[solo] = { yaw: d.yaw + dx * 0.0085, pitch: clamp(d.pitch + dy * 0.2, 40, 140) }
      }
      d.t = now
    },
    pointerup: (e) => {
      const d = this.drag
      this.drag = null
      this.host.classList.remove('dragging')
      if (!d) return
      if (d.moved) {
        // a throw keeps it turning, slowing as it goes
        if (this.want.solo == null && performance.now() - d.t < 70) this.spin = clamp(d.v, -9, 9)
        return
      }
      const i = this.pick(e)
      if (this.want.solo == null) {
        if (i != null) this.hooks.onPick(i)
      } else if (i !== this.want.solo) this.hooks.onPick(null)
    },
    pointercancel: () => {
      this.drag = null
      this.host.classList.remove('dragging')
    },
    pointerleave: () => {
      if (this.drag) return
      this.host.classList.remove('over')
      this.setHover(null)
    },
  }

  dispose() {
    for (const [k, f] of Object.entries(this.handlers)) this.host.removeEventListener(k, f)
    this.scheme.removeEventListener?.('change', this.onScheme)
    if (this.view.stage === this) this.view.stage = null
    for (const it of this.items) this.dropItem(it)
    this.items = []
    this.plane.dispose()
    this.lines.dispose()
    this.msaa?.dispose()
    this.blit.dispose()
    this.particles?.dispose()
  }
}
