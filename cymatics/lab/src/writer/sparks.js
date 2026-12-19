// Sparks: each time a figure is burned into the strand, the laser's spot throws a burst of crisp white
// points (David, 2026-12-14: "some sort of spark every time something gets written"). Each is a short
// hairline along its path, a few px wide, flying off the record's face and falling, gone within half a
// second.
// Added light, never a glow; white with a cool hint, never orange. Seeded, like every draw here.
//
//   const S = new Sparks()
//   S.mesh                         add it to the scene
//   S.burst(at, now, { count, seed, normal, along, face, avoid })   at: world cm; normal: the record's face
//                                  there (a unit Vector3: they fly out of it in a wide cone); along: the
//                                  way the strand runs there (they lean that way); face: a face they stay
//                                  close to (they fly along it, hardly out of it); avoid: a box under the
//                                  spot they never fly into (the head, THREE.Box3): launched down at it
//                                  they glance up off its top, and one that would still reach it ends
//                                  there, fading as it lands
//   S.at(j, a, out)                where spark j is a seconds after its birth (the shader's path)
//   S.update(now, width, height)   once a frame (the canvas in device px)
import * as THREE from 'three'

const N = 512
const UP = new THREE.Vector3(0, 1, 0)
const SIDE = new THREE.Vector3(1, 0, 0)
const GRAVITY = -90 // cm/s²
const DRAG = 3.2 // 1/s
const AVOID_RATE = 960 // steps a second along a spark's path, looking for where it would reach the box

function pcg(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (Math.imul(s, 747796405) + 2891336453) >>> 0
    let w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0
    w = (w >>> 22) ^ w
    return (w >>> 0) / 4294967296
  }
}

const VS = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uNow;
uniform vec2 uViewport;
uniform float uWidth;
in vec2 corner;
in vec3 p0;
in vec3 v0;
in vec2 life; // birth time, how long
out float vFade;
out float vSide;
const float G = ${GRAVITY.toFixed(1)};
const float K = ${DRAG.toFixed(2)};
vec3 at(float a) {
  float d = (1.0 - exp(-K * a)) / K;
  vec3 p = p0 + v0 * d;
  p.y += G * (a - d) / K;
  return p;
}
void main() {
  float a = uNow - life.x;
  if (a < 0.0 || a > life.y) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vFade = 0.0;
    vSide = 0.0;
    return;
  }
  vec4 h = projectionMatrix * modelViewMatrix * vec4(at(a), 1.0);
  vec4 t = projectionMatrix * modelViewMatrix * vec4(at(max(0.0, a - 0.022)), 1.0);
  vec2 hs = h.xy / h.w * uViewport;
  vec2 ts = t.xy / t.w * uViewport;
  vec2 d = hs - ts;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  vec4 base = corner.x > 0.5 ? h : t;
  vec2 off = (nrm * corner.y * 0.5 * uWidth + dir * (corner.x - 0.5) * uWidth) / uViewport;
  gl_Position = vec4(base.xy + off * base.w, base.zw);
  float u = a / life.y;
  vFade = (1.0 - u) * (1.0 - u);
  vSide = corner.y;
}
`
const FS = /* glsl */ `
precision highp float;
precision highp int;
in float vFade;
in float vSide;
out vec4 fragColor;
void main() {
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
  fragColor = vec4(vec3(0.92, 0.96, 1.0) * vFade * edge * 1.3, 0.0);
}
`

export class Sparks {
  constructor() {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])
    this.p0 = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)
    this.v0 = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(N * 2).fill(-100), 2)
    for (const a of [this.p0, this.v0, this.life]) a.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('p0', this.p0)
    g.setAttribute('v0', this.v0)
    g.setAttribute('life', this.life)
    g.instanceCount = N
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VS,
      fragmentShader: FS,
      uniforms: { uNow: { value: 0 }, uViewport: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 2.2 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    })
    this.mesh = new THREE.Mesh(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.raycast = () => {}
    this.next = 0
    this.lastBurst = -1e9
  }

  burst(at, now, { count = 26, seed = 1, normal = UP, along = null, face = null, avoid = null } = {}) {
    const rnd = pcg(seed * 2654435761 + 97)
    const p = new THREE.Vector3()
    // the face's own axes: two across it, one out of it
    const n = normal
    const a = Math.abs(n.y) < 0.9 ? UP : SIDE
    const t1 = new THREE.Vector3().crossVectors(a, n).normalize()
    const t2 = new THREE.Vector3().crossVectors(n, t1)
    // a face to keep to: its own axes across it, for where they start
    const f1 = face ? new THREE.Vector3().crossVectors(Math.abs(face.y) < 0.9 ? UP : SIDE, face).normalize() : t1
    const f2 = face ? new THREE.Vector3().crossVectors(face, f1) : t2
    for (let i = 0; i < count; i++) {
      const j = this.next
      this.next = (this.next + 1) % N
      // out of the face in a wide cone, leaning the way the strand runs
      const az = rnd() * Math.PI * 2
      const el = 0.35 + rnd() * 1.0
      const sp = 9 + 30 * rnd() ** 1.6
      const c = Math.cos(az) * Math.cos(el) * sp
      const d = Math.sin(az) * Math.cos(el) * sp
      const o = Math.sin(el) * sp
      let vx = t1.x * c + t2.x * d + n.x * o
      let vy = t1.y * c + t2.y * d + n.y * o
      let vz = t1.z * c + t2.z * d + n.z * o
      if (along) {
        vx += along.x * sp * 0.45
        vy += along.y * sp * 0.45
        vz += along.z * sp * 0.45
      }
      if (face) {
        // kept close to a face (the record's, inside the machine): what flies out of it mostly goes,
        // and nothing flies into it
        const k = vx * face.x + vy * face.y + vz * face.z
        const d = 0.15 * Math.abs(k) - k
        vx += face.x * d
        vy += face.y * d
        vz += face.z * d
      }
      // they start a hair off the face, scattered across it
      const jx = (rnd() - 0.5) * 0.08
      const jy = (rnd() - 0.5) * 0.08
      const off = face ?? n
      this.p0.setXYZ(j, at.x + f1.x * jx + f2.x * jy + off.x * 0.01, at.y + f1.y * jx + f2.y * jy + off.y * 0.01, at.z + f1.z * jx + f2.z * jy + off.z * 0.01)
      this.v0.setXYZ(j, vx, vy, vz)
      this.life.setXY(j, now + rnd() * 0.04, 0.16 + 0.42 * rnd() ** 1.3)
      if (avoid) {
        // the head under the spot: launched down at it, a spark glances up off its top instead; one that
        // would still reach it (falling back onto it, or down the gap behind it) ends where it lands
        p.set(this.p0.getX(j), this.p0.getY(j), this.p0.getZ(j))
        const over = p.y >= avoid.max.y && p.x > avoid.min.x && p.x < avoid.max.x && p.z >= avoid.min.z && p.z <= avoid.max.z
        if (over && vy < 0) this.v0.setY(j, -vy)
        const life = this.life.getY(j)
        for (let i = 1; i / AVOID_RATE <= life; i++) {
          if (!avoid.containsPoint(this.at(j, i / AVOID_RATE, p))) continue
          this.life.setY(j, (i - 1) / AVOID_RATE)
          break
        }
      }
    }
    for (const a of [this.p0, this.v0, this.life]) a.needsUpdate = true
    this.lastBurst = now
  }

  // where spark j is a seconds after its birth: the vertex shader's path
  at(j, a, out = new THREE.Vector3()) {
    const d = (1 - Math.exp(-DRAG * a)) / DRAG
    return out.set(this.p0.getX(j) + this.v0.getX(j) * d, this.p0.getY(j) + this.v0.getY(j) * d + (GRAVITY * (a - d)) / DRAG, this.p0.getZ(j) + this.v0.getZ(j) * d)
  }

  update(now, width, height) {
    this.mat.uniforms.uNow.value = now
    this.mat.uniforms.uViewport.value.set(width / 2, height / 2)
    this.mat.uniforms.uWidth.value = Math.max(1.5, height / 900) * 1.4
  }
}
