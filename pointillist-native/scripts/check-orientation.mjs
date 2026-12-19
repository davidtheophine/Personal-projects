// Does the live picture behave like a normal camera? Run: node scripts/check-orientation.mjs
//
// A model of the whole path, using the app's own `cameraTransform`, so a wrong
// orientation can be caught at a desk instead of on a phone:
//
//   world --(phone held at angle θ)--> camera image --(expo-gl)--> texture
//         --(cameraTransform, in the shader)--> screen --(phone at θ)--> what you see
//
// The texture model is from expo-gl's source: EXGLCameraObject.mm sets
// AVCaptureVideoOrientationPortrait and videoMirrored = YES on its connection
// for every frame, so the texture is the portrait camera image, mirrored left
// to right, first row at the top (t = 0). The screen is locked to portrait, so
// it turns with the phone.
//
// A normal back camera is a window: what you see is the world, upright and the
// right way round, at every angle. The check reports, for each angle, how the
// picture you see relates to the world. Then the same for a still from the
// camera roll, as shown and as saved.

import { cameraTransform, fitScale, pictureRect } from '../src/lib/camera-transform.js'
import { cropFrame, rotateFrame } from '../src/lib/frames.js'

const rotate = ([x, y], deg) => {
  const r = (deg * Math.PI) / 180
  const c = Math.round(Math.cos(r))
  const s = Math.round(Math.sin(r))
  return [c * x - s * y, s * x + c * y]
}

// Which world direction appears at screen direction q (both relative to the
// centre, y up), with the phone turned θ anticlockwise as you look at it.
function seen(q, theta, transform) {
  const [m00, m10, m01, m11] = transform.xform // column-major mat2
  // Shader: texture uv offset = xform * (screen uv offset).
  const s = m00 * q[0] + m01 * q[1]
  const t = m10 * q[0] + m11 * q[1]
  // Texture → camera image: mirrored left-right, t runs downwards.
  const device = [-s, -t]
  // Camera image is in the phone's frame; the phone is turned θ in the world.
  return rotate(device, theta)
}

// What you see, judged the way you see it: in the world's frame, not the
// phone's. For the world's "right" and "up", find the spot on screen sitting
// there (the screen is turned θ with the phone) and ask what that spot shows.
// A window shows exactly what is behind it.
function describe(transform, theta) {
  const showsAt = (worldDir) => seen(rotate(worldDir, -theta), theta, transform).map(Math.round)
  const [rx, ry] = showsAt([1, 0])
  const [ux, uy] = showsAt([0, 1])
  if (rx === 1 && uy === 1) return 'right way round, upright'
  if (rx === -1 && uy === -1) return 'UPSIDE DOWN'
  if (rx === -1 && uy === 1) return 'MIRRORED (text reads backwards)'
  if (rx === 1 && uy === -1) return 'FLIPPED top to bottom'
  return `SIDEWAYS (right shows ${rx},${ry}; up shows ${ux},${uy})`
}

// Cover scale is irrelevant to orientation; equal aspects make it identity.
const run = (label, mirror) => {
  const transform = cameraTransform({ rot: 0, flipY: true, mirror, viewAspect: 1, texAspect: 1 })
  console.log(label)
  for (const theta of [0, 90, -90, 180]) {
    const held = { 0: 'upright', 90: 'turned left (anticlockwise)', '-90': 'turned right (clockwise)', 180: 'upside down' }[theta]
    console.log(`  phone ${held.padEnd(29)} → ${describe(transform, theta)}`)
  }
}

// The app sets mirror per camera with mirrorFor() in App.js: on iOS (texture
// mirrored) the back camera is mirrored back and the front camera is not —
// leaving the front as a mirror view, which, like a real mirror, stays upright
// however it is turned (the same rigid-body argument as the window).
run('Back camera before 2026-11-26 (mirror = false):', false)
run('Back camera now (mirror = true, undoing expo-gl\'s mirror):', true)

// A still from the camera roll: the texture is the upright photo — not
// mirrored, top row first (stb_image, after loadStill straightens it). The app
// turns it with the phone so it stays upright to the viewer: rot = turn, where
// turn is how the phone is held, clockwise positive (turnFromGravity).
function seenStill(q, transform) {
  const [m00, m10, m01, m11] = transform.xform
  const s = m00 * q[0] + m01 * q[1]
  const t = m10 * q[0] + m11 * q[1]
  return [s, -t] // photo direction: x right, y up (t runs downwards)
}

function describeStill(transform, theta) {
  const showsAt = (worldDir) => seenStill(rotate(worldDir, -theta), transform).map(Math.round)
  const [rx] = showsAt([1, 0])
  const [ux, uy] = showsAt([0, 1])
  if (rx === 1 && uy === 1) return 'upright, right way round'
  if (rx === -1 && uy === -1) return 'UPSIDE DOWN'
  if (ux !== 0) return 'SIDEWAYS'
  return 'MIRRORED'
}

console.log('Still from the camera roll, turned with the phone (rot = turn):')
for (const theta of [0, 90, -90, 180]) {
  const turn = -theta // anticlockwise θ is a clockwise turn of -θ
  const rot = ((turn % 360) + 360) % 360
  const transform = cameraTransform({ rot, flipY: true, mirror: false, viewAspect: 1, texAspect: 1 })
  const held = { 0: 'upright', 90: 'turned left (anticlockwise)', '-90': 'turned right (clockwise)', 180: 'upside down' }[theta]
  console.log(`  phone ${held.padEnd(29)} → ${describeStill(transform, theta)}`)
}

// Saving a still: the frame is cropped to the picture (no bare paper), then
// turned by how the phone was held — `capture` and `finishClip` in App.js, with
// the clip path's own helpers here. Whatever the hold, the file should be the
// upright picture alone. Each screen pixel records the photo point it shows.
function savedStill(texAspect, theta) {
  const W = 80
  const H = 173 // an iPhone's portrait aspect
  const held = -theta
  const rot = ((held % 360) + 360) % 360
  const scale = fitScale({ rot, viewAspect: W / H, texAspect, fit: 'contain' })
  const { xform } = cameraTransform({ rot, flipY: true, mirror: false, viewAspect: W / H, texAspect, fit: 'contain' })
  const [m00, m10, m01, m11] = xform
  const frame = new Uint8Array(W * H * 4)
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const qx = (X + 0.5) / W - 0.5
      const qy = 0.5 - (Y + 0.5) / H // GL's y runs up the screen
      const s = m00 * qx + m01 * qy + 0.5
      const t = m10 * qx + m11 * qy + 0.5 // t = 0 is the photo's top row
      const i = (Y * W + X) * 4
      frame[i] = Math.round(Math.min(1, Math.max(0, s)) * 255)
      frame[i + 1] = Math.round(Math.min(1, Math.max(0, t)) * 255)
      // 0 = bare paper, with DOT_FRAG's own allowance at the picture's edge
      const on = s >= -0.002 && s <= 1.002 && t >= -0.002 && t <= 1.002
      frame[i + 2] = on ? 255 : 0
    }
  }
  const cut = cropFrame(frame, W, H, pictureRect(scale, W, H))
  const out = rotateFrame(cut.data, cut.width, cut.height, held)
  const at = (x, y) => out.data.subarray((y * out.width + x) * 4, (y * out.width + x) * 4 + 3)
  let paper = 0
  for (let p = 0; p < out.width * out.height; p++) if (out.data[p * 4 + 2] === 0) paper++
  const near = (px, s, t) => Math.abs(px[0] - s * 255) <= 10 && Math.abs(px[1] - t * 255) <= 10
  const upright =
    near(at(0, 0), 0, 0) &&
    near(at(out.width - 1, 0), 1, 0) &&
    near(at(0, out.height - 1), 0, 1) &&
    near(at(out.width - 1, out.height - 1), 1, 1)
  const aspect = out.width / out.height
  const shape = Math.abs(aspect / texAspect - 1) < 0.04
  const verdict = upright && shape && paper <= out.width + out.height // at most a rounding sliver
  return `${verdict ? 'upright, picture only' : 'WRONG'} (${out.width}×${out.height}, ${paper} paper px${upright ? '' : ', NOT UPRIGHT'}${shape ? '' : ', WRONG SHAPE'})`
}

for (const [label, texAspect] of [['landscape 3:2', 1.5], ['portrait 3:4', 0.75]]) {
  console.log(`Still saved from the camera roll, ${label} (crop, then turn by the hold):`)
  for (const theta of [0, 90, -90, 180]) {
    const held = { 0: 'upright', 90: 'turned left (anticlockwise)', '-90': 'turned right (clockwise)', 180: 'upside down' }[theta]
    console.log(`  phone ${held.padEnd(29)} → ${savedStill(texAspect, theta)}`)
  }
}
