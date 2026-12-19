// The Plates view's technical drawing (David, 2026-12-16: "those technical guidelines and everything,
// and some more technical information on each layer"), after Placeprint's levels drawing
// (ushuaia/placeprint/lab/app/levels-drawing.js): posts down through the stack's corners, each plate's
// edges run on past its corners (trim marks), its size as a dimension line with a slash at each end, the
// drive point on every plate (a centre mark: a ring and a cross) with a plumb line down through them, a
// ruler up one post marked at each plate with the crossovers between them, and leaders from the words to
// the plates. What a plate hides is still drawn, fainter and dashed, as a technical drawing draws hidden
// edges. It's drawn only while you inspect (the pointer on the stack, or a plate on its own): at rest
// the stack is there to be looked at.
//
// Hairlines are instanced quads, a segment each, in world space (GLSL ES 3.00, highp). They test against
// the depth the slabs' silhouettes write (a fading slab writes none), so a slab hides what's behind it;
// a second draw shows the hidden part dashed and faint; leaders draw over everything. Each segment is cut
// into short pieces, and a piece over a slab (whose black is always there) takes the slab's light ink,
// one over the page the page's ink.
import * as THREE from 'three'

const MAX = 4096

const VS = /* glsl */ `
precision highp float;
precision highp int;
in vec3 position;          // x: which end (0, 1); y: which side (-1, 1)
in vec3 aA;
in vec3 aB;
in vec4 aStyle;            // alpha, dash, gap (world units; dash 0: solid), the run's length at A
in vec4 aInk;              // rgb (display), width in device px (negative: drawn over everything)
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec2 uRes;
uniform int uPass;         // 0 seen, 1 hidden, 2 over
out float vSide;
out float vHalf;
out float vDist;
out vec4 vStyle;
out vec3 vInk;
void main() {
  bool over = aInk.w < 0.0;
  if ((uPass == 2) != over) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec4 a = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 sa = a.xy / a.w * 0.5 * uRes;
  vec2 sb = b.xy / b.w * 0.5 * uRes;
  vec2 dir = sb - sa;
  float len = length(dir);
  dir = len > 1e-5 ? dir / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float half_ = abs(aInk.w) * 0.5;
  float reach = half_ + 1.0;
  vec4 c = position.x < 0.5 ? a : b;
  c.xy += nrm * position.y * reach / (0.5 * uRes) * c.w;
  gl_Position = c;
  vSide = position.y * reach;
  vHalf = half_;
  vDist = aStyle.w + (position.x < 0.5 ? 0.0 : distance(aA, aB));
  vStyle = aStyle;
  vInk = aInk.rgb;
}`

const FS = /* glsl */ `
precision highp float;
precision highp int;
uniform int uPass;
uniform float uHidden;     // a hidden line's share of its seen strength
in float vSide;
in float vHalf;
in float vDist;
in vec4 vStyle;
in vec3 vInk;
out vec4 outColor;
void main() {
  // (a line under a pixel wide: full coverage across it, fainter by its width)
  float w = max(vHalf * 2.0, 1.0);
  float a = clamp(w * 0.5 + 0.5 - abs(vSide), 0.0, 1.0) * min(1.0, vHalf * 2.0);
  float dash = vStyle.y;
  float gap = vStyle.z;
  if (uPass == 1) {
    a *= uHidden;
    if (dash <= 0.0) {
      dash = 0.006;
      gap = 0.009;
    } else {
      dash *= 0.6;
      gap *= 1.3;
    }
  }
  if (dash > 0.0) {
    float p = mod(vDist, dash + gap);
    float fw = max(fwidth(vDist), 1e-6);
    a *= clamp(min(p, dash - p) / fw + 0.5, 0.0, 1.0);
  }
  a *= vStyle.x;
  if (a < 0.002) discard;
  outColor = vec4(vInk, a);
}`

export class Hairlines {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3))
    this.A = new Float32Array(MAX * 3)
    this.B = new Float32Array(MAX * 3)
    this.S = new Float32Array(MAX * 4)
    this.I = new Float32Array(MAX * 4)
    this.attrs = [
      ['aA', this.A, 3],
      ['aB', this.B, 3],
      ['aStyle', this.S, 4],
      ['aInk', this.I, 4],
    ].map(([k, arr, n]) => {
      const at = new THREE.InstancedBufferAttribute(arr, n)
      at.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(k, at)
      return at
    })
    g.instanceCount = 0
    this.geo = g
    this.res = new THREE.Vector2(1, 1)
    const mat = (pass, extra) =>
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: { uRes: { value: this.res }, uPass: { value: pass }, uHidden: { value: 0.3 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        ...extra,
      })
    this.mats = [mat(0, { depthTest: true, depthFunc: THREE.LessEqualDepth }), mat(1, { depthTest: true, depthFunc: THREE.GreaterDepth }), mat(2, { depthTest: false })]
    this.meshes = this.mats.map((m, k) => {
      const mesh = new THREE.Mesh(g, m)
      mesh.frustumCulled = false
      mesh.renderOrder = 200 + k
      scene.add(mesh)
      return mesh
    })
    this.n = 0
  }

  setSize(W, H) {
    this.res.set(W, H)
  }

  begin() {
    this.n = 0
  }

  /** one piece from a to b (world): alpha, dash and gap (world units), the run so far, ink [r, g, b] (display), width (device px), over */
  piece(a, b, alpha, dash, gap, start, ink, width, over) {
    const k = this.n
    if (k >= MAX || alpha < 0.002) return
    this.n++
    this.A.set([a.x, a.y, a.z], k * 3)
    this.B.set([b.x, b.y, b.z], k * 3)
    this.S.set([alpha, dash, gap, start], k * 4)
    this.I.set([ink[0], ink[1], ink[2], over ? -width : width], k * 4)
  }

  end() {
    for (const at of this.attrs) {
      at.clearUpdateRanges?.()
      at.addUpdateRange?.(0, this.n * at.itemSize)
      at.needsUpdate = true
    }
    // (always drawn, none at rest: so its programs are built as the stack opens, not on the first hover)
    this.geo.instanceCount = this.n
  }

  dispose() {
    for (const m of this.meshes) m.removeFromParent()
    this.geo.dispose()
    for (const m of this.mats) m.dispose()
  }
}

// --- shapes, in a plate's own frame (plate widths, its face at z) ------------------------------------
export const DRAW = {
  OVER: 0.018, // a trim mark starts this far past its corner
  TRIM: 0.062, // and runs this far
  DIM: 0.074, // a size is drawn this far out from its edge (across the trim marks)
  SLASH: 0.011, // the slash at each end of a size
  RING: 0.028, // the centre mark's ring
  CROSS: 0.05, // and its cross's arms
  POST: 0.1, // the posts run on past the top and the bottom
  TICK: 0.03, // the ruler's marks
}

/** [[x, y, z, x, y, z], …] the trim marks round a plate (half width 0.5) */
export function trims(z) {
  const { OVER, TRIM } = DRAW
  const out = []
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = sx * 0.5
      const y = sy * 0.5
      out.push([x + sx * OVER, y, z, x + sx * (OVER + TRIM), y, z])
      out.push([x, y + sy * OVER, z, x, y + sy * (OVER + TRIM), z])
    }
  return out
}

/** a size along x at height y (or along y at x), a slash at each end */
export function sizeX(y, z) {
  const S = DRAW.SLASH
  return [
    [-0.5, y, z, 0.5, y, z],
    [-0.5 - S, y - S, z, -0.5 + S, y + S, z],
    [0.5 - S, y - S, z, 0.5 + S, y + S, z],
  ]
}
export function sizeY(x, z) {
  const S = DRAW.SLASH
  return [
    [x, -0.5, z, x, 0.5, z],
    [x - S, -0.5 - S, z, x + S, -0.5 + S, z],
    [x - S, 0.5 - S, z, x + S, 0.5 + S, z],
  ]
}

/** a centre mark at (cx, cy): a ring and a cross whose arms start past the ring */
export function centreMark(cx, cy, z, n = 28) {
  const { RING, CROSS } = DRAW
  const out = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const b = ((i + 1) / n) * Math.PI * 2
    out.push([cx + Math.cos(a) * RING, cy + Math.sin(a) * RING, z, cx + Math.cos(b) * RING, cy + Math.sin(b) * RING, z])
  }
  const r0 = RING * 0.45
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    out.push([cx + dx * r0, cy + dy * r0, z, cx + dx * CROSS, cy + dy * CROSS, z])
  return out
}
