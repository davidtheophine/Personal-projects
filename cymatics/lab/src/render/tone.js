// The shaders' tone curve on the CPU (shaders/common.glsl.js agx), and its inverse: which scene
// colour prints as a given display colour. SandShade uses it so the table under the plate prints as
// exactly the lab's ground, whatever the light and the exposure, and the canvas around the view
// (cleared to that ground) meets it without an edge.
//
//   agx([r, g, b])               linear scene colour → linear display colour, as the shader does
//   sceneFor([r, g, b])          the linear scene colour agx maps to that linear display colour

// GLSL's mat3(a, b, c) takes columns
const col = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]]
const SRGB_TO_REC2020 = [
  [0.6274, 0.0691, 0.0164],
  [0.3293, 0.9195, 0.088],
  [0.0433, 0.0113, 0.8956],
]
const REC2020_TO_SRGB = [
  [1.6605, -0.1246, -0.0182],
  [-0.5876, 1.1329, -0.1006],
  [-0.0728, -0.0083, 1.1187],
]
const INSET = [
  [0.856627153315983, 0.137318972929847, 0.11189821299995],
  [0.0951212405381588, 0.761241990602591, 0.0767994186031903],
  [0.0482516061458583, 0.101439036467562, 0.811302368396859],
]
const OUTSET = [
  [1.1271005818144368, -0.1413297634984383, -0.14132976349843826],
  [-0.11060664309660323, 1.157823702216272, -0.11060664309660294],
  [-0.016493938717834573, -0.016493938717834257, 1.2519364065950405],
]
const MIN_EV = -12.47393
const MAX_EV = 4.026069
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const contrast = (x) => {
  const x2 = x * x
  const x4 = x2 * x2
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232
}

export function agx(c) {
  let v = col(INSET, col(SRGB_TO_REC2020, c))
  v = v.map((x) => contrast(clamp01((Math.log2(Math.max(x, 1e-10)) - MIN_EV) / (MAX_EV - MIN_EV))))
  v = col(OUTSET, v).map((x) => Math.max(0, x) ** 2.2)
  return col(REC2020_TO_SRGB, v).map(clamp01)
}

// Gauss–Seidel on log2 of each channel, bisecting one at a time (the curve rises in each channel and
// barely mixes them), to well under a 255th
export function sceneFor(target) {
  const lg = [-4, -4, -4]
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let ch = 0; ch < 3; ch++) {
      let lo = -24
      let hi = 8
      for (let i = 0; i < 36; i++) {
        lg[ch] = (lo + hi) / 2
        const out = agx(lg.map((l) => 2 ** l))[ch]
        if (out < target[ch]) lo = lg[ch]
        else hi = lg[ch]
      }
    }
  }
  return lg.map((l) => 2 ** l)
}
