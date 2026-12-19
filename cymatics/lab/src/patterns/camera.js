// The rig's camera on the Sand view: live, a still per beat, or a long exposure. Only what a real
// camera does: the sand itself is untouched. The view renders into a target, which is shown.
//
//   camera.render({ shutter, exposureS, beat, dt }, draw, rect)
//     draw(target, rect) renders the view (rect in the target's px); rect: where it goes on the
//     canvas (CSS px, origin bottom-left, as Engine.rectOf gives)
//   camera.reset()   start the exposure again (a new clip, a fresh sprinkle)
//
// A long exposure averages linear light: each frame is decoded from sRGB, mixed in with weight
// max(1 − e^(−dt/τ), 1/frames) (a true average until τ has passed, then a moving one), and encoded
// again to show.
import * as THREE from 'three'
import { Pass, devicePixels, makeTarget } from '../render/Engine.js'
import { FS_HEADER } from '../render/shaders/common.glsl.js'

const SRGB = /* glsl */ `
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`

const ACC_FS = /* glsl */ `${FS_HEADER}
${SRGB}
uniform sampler2D uFrame;
uniform sampler2D uAcc;
uniform float uW;
out vec4 outColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 f = toLinear(texelFetch(uFrame, p, 0).rgb);
  vec3 a = texelFetch(uAcc, p, 0).rgb;
  outColor = vec4(mix(a, f, uW), 1.0);
}
`

const SHOW_FS = /* glsl */ `${FS_HEADER}
${SRGB}
uniform sampler2D uTex;
uniform vec4 uRect; // where it goes, device px
uniform int uLinear;
out vec4 outColor;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy - uRect.xy);
  p = clamp(p, ivec2(0), ivec2(uRect.zw) - 1);
  vec3 c = texelFetch(uTex, p, 0).rgb;
  outColor = vec4(uLinear == 1 ? toSrgb(c) : c, 1.0);
}
`

export class Camera {
  constructor() {
    this.size = [0, 0]
    this.frame = null
    this.held = null
    this.acc = null
    this.frames = 0
    this.hasHeld = false
    this.mode = 'live'
    this.accPass = new Pass({ fragmentShader: ACC_FS, uniforms: { uFrame: { value: null }, uAcc: { value: null }, uW: { value: 1 } } })
    this.showPass = new Pass({ fragmentShader: SHOW_FS, uniforms: { uTex: { value: null }, uRect: { value: new THREE.Vector4() }, uLinear: { value: 0 } } })
  }

  ensure(w, h) {
    if (this.size[0] === w && this.size[1] === h && this.frame) return
    this.dispose()
    this.size = [w, h]
    this.frame = makeTarget(w, h, { type: THREE.UnsignedByteType })
    this.held = makeTarget(w, h, { type: THREE.UnsignedByteType })
    this.acc = [makeTarget(w, h, { type: THREE.HalfFloatType }), makeTarget(w, h, { type: THREE.HalfFloatType })]
    this.accCur = 0
    this.reset()
  }

  reset() {
    this.frames = 0
    this.hasHeld = false
  }

  render({ shutter = 'live', exposureS = 8, beat = false, dt = 1 / 60 }, draw, rect) {
    if (shutter !== this.mode) {
      this.mode = shutter
      this.reset()
    }
    if (shutter === 'live') {
      draw(null, rect)
      return
    }
    const dp = devicePixels(null, rect)
    if (dp.width < 2 || dp.height < 2) return
    this.ensure(dp.width, dp.height)
    const full = { x: 0, y: 0, width: dp.width, height: dp.height }
    let show
    let linear = 0
    if (shutter === 'beat') {
      if (beat || !this.hasHeld) {
        draw(this.held, full)
        this.hasHeld = true
      }
      show = this.held
    } else {
      draw(this.frame, full)
      const w = Math.max(1 - Math.exp(-dt / Math.max(0.1, exposureS)), 1 / (this.frames + 1))
      const src = this.acc[this.accCur]
      const dst = this.acc[1 - this.accCur]
      this.accPass.uniforms.uFrame.value = this.frame.texture
      this.accPass.uniforms.uAcc.value = src.texture
      this.accPass.uniforms.uW.value = w
      this.accPass.render(dst, full)
      this.accCur = 1 - this.accCur
      this.frames++
      show = dst
      linear = 1
    }
    this.showPass.uniforms.uTex.value = show.texture
    this.showPass.uniforms.uRect.value.set(dp.x, dp.y, dp.width, dp.height)
    this.showPass.uniforms.uLinear.value = linear
    this.showPass.render(null, rect)
  }

  dispose() {
    this.frame?.dispose()
    this.held?.dispose()
    this.acc?.forEach((t) => t.dispose())
    this.frame = this.held = this.acc = null
  }
}
