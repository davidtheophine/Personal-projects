// The tall window's display (v10). David, 2026-12-14: "Maybe the vertical glass thing can have a
// waveform happening vertically, but there are also the patterns going on." So the sound runs up the
// glass as it comes, out of the plate at the window's foot: a hairline a moment, as wide as the sound
// swung then (the PS-F9's own strokes: its strip is ruled across), stacked upward, the newest lowest,
// fading as they rise. While nothing plays it holds still; silence is a dotted spine.
// An image surface (alpha 0: its values pass the output untouched), white with a cool hint.
//
//   SCOPE                          { rows, rate }: hairlines on the glass, and a second
//   const S = new Scope(w, h)      a display w × h cm; S.mesh faces +z, centred on its origin
//   S.feed(samples, sampleRate, dt, live)   the input's newest samples (−1 … 1, the newest last) and the
//                                  seconds since the last feed; live false: it holds still
//   S.rows                         Float32Array(rows × 2): each row's low and high (−1 … 1 of the
//                                  glass's half width, after the gain), the newest first
//   S.shift                        how far the newest row has risen into its place (0 … 1)
import * as THREE from 'three'

export const SCOPE = { rows: 96, rate: 24 } // four seconds of sound on the glass

const VS = /* glsl */ `
precision highp float;
precision highp int;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const FS = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uRows; // ROWS × 1: R low, G high; the newest at x = 0
uniform float uShift;
uniform float uLevel; // how lit the glass is (0 … 1)
in vec2 vUv;
out vec4 fragColor;
const float ROWS = ${SCOPE.rows.toFixed(1)};
void main() {
  // rows from the foot: row k's middle lies at k − 0.5 + uShift (the newest rises in from below)
  float y = vUv.y * ROWS + 0.5 - uShift;
  float k = floor(y);
  float f = y - k - 0.5;
  float fy = fwidth(y);
  float x = vUv.x * 2.0 - 1.0;
  float fx = fwidth(x); // derivatives before the branch: undefined in divergent flow (Apple GPUs)
  float line = 1.0 - smoothstep(0.21 - fy, 0.21 + fy, abs(f));
  vec3 c = vec3(0.0);
  if (k >= 0.0 && k < ROWS) {
    vec2 lh = texelFetch(uRows, ivec2(int(k), 0), 0).rg;
    float lo = min(lh.r, -0.022);
    float hi = max(lh.g, 0.022);
    float along = smoothstep(lo - fx, lo + fx, x) * (1.0 - smoothstep(hi - fx, hi + fx, x));
    float amp = clamp((hi - lo) * 0.5, 0.0, 1.0);
    float age = k / ROWS;
    float fade = (1.0 - age) * (1.0 - age);
    float light = (0.28 + 0.72 * sqrt(amp)) * fade * uLevel;
    c = vec3(0.86, 0.91, 1.0) * line * along * light;
  }
  fragColor = vec4(c, 0.0);
}
`

export class Scope {
  constructor(w, h) {
    const n = SCOPE.rows
    this.rows = new Float32Array(n * 2)
    this.tex = new THREE.DataTexture(new Float32Array(n * 4), n, 1, THREE.RGBAFormat, THREE.FloatType)
    this.tex.magFilter = THREE.NearestFilter
    this.tex.minFilter = THREE.NearestFilter
    this.tex.needsUpdate = true
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: VS,
      fragmentShader: FS,
      uniforms: { uRows: { value: this.tex }, uShift: { value: 0 }, uLevel: { value: 1 } },
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat)
    this.mesh.name = 'scope'
    this.mesh.raycast = () => {}
    this.shift = 0
    this.peak = 0.05
    this.acc = 0
  }

  push(lo, hi) {
    const r = this.rows
    r.copyWithin(2, 0, r.length - 2)
    r[0] = lo
    r[1] = hi
  }

  feed(samples, sampleRate, dt, live) {
    if (!live || !samples || !(dt > 0)) return
    const N = samples.length
    const per = Math.max(1, Math.round(sampleRate / SCOPE.rate))
    this.acc += dt * SCOPE.rate
    const due = Math.min(Math.floor(this.acc), Math.floor(N / per), SCOPE.rows)
    this.acc -= Math.floor(this.acc)
    // the gain: the loudest of the last few seconds fills the glass (a quiet room stays a thin spine)
    let top = 0
    for (let i = Math.max(0, N - per); i < N; i++) top = Math.max(top, Math.abs(samples[i]))
    this.peak = Math.max(top, this.peak * Math.exp(-dt / 3), 0.02)
    const gain = 0.92 / this.peak
    const curve = (v) => Math.sign(v) * Math.min(1, Math.abs(v * gain)) ** 0.8
    for (let j = 0; j < due; j++) {
      // the oldest due row first: its slice of the newest due × per samples
      const end = N - (due - 1 - j) * per
      let lo = 0
      let hi = 0
      for (let i = end - per; i < end; i++) {
        const v = samples[i]
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
      this.push(curve(lo), curve(hi))
    }
    this.shift = this.acc
    const d = this.tex.image.data
    for (let k = 0; k < SCOPE.rows; k++) {
      d[k * 4] = this.rows[k * 2]
      d[k * 4 + 1] = this.rows[k * 2 + 1]
    }
    this.tex.needsUpdate = true
    this.mat.uniforms.uShift.value = this.shift
  }
}
