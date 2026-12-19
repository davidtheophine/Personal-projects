// Maps a point in screen space to a point in the camera texture.
//
// We cannot query the camera texture's orientation or dimensions from GL, and
// it differs by platform (iOS hands back a CVPixelBuffer-backed 2D texture,
// Android blits an external OES texture through its own SurfaceTexture matrix).
// So orientation is a *setting*: `ORIENTATIONS` enumerates every rotation/flip
// combination and the in-app dev panel cycles them, which takes two taps on
// device and beats guessing.

export const ORIENTATIONS = [
  { rot: 0, flipY: false },
  { rot: 0, flipY: true },
  { rot: 90, flipY: false },
  { rot: 90, flipY: true },
  { rot: 180, flipY: false },
  { rot: 180, flipY: true },
  { rot: 270, flipY: false },
  { rot: 270, flipY: true },
]

const mul = (a, b) => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
]

/**
 * How much of the image each screen axis spans, for a quarter-turn `rot`.
 *
 * `cover` fills the view and crops the overflow (the live camera). `contain`
 * fits the whole image inside the view and leaves the rest empty — a still
 * from the camera roll, shown the way the Photos app shows it. A factor above 1
 * means the view reaches past the image on that axis; the dab pass leaves
 * those places as bare paper.
 */
export function fitScale({ rot, viewAspect, texAspect, fit }) {
  // Aspect of the image as displayed, i.e. after rotation.
  const shown = rot === 90 || rot === 270 ? 1 / texAspect : texAspect
  const pick = fit === 'contain' ? Math.max : Math.min
  return [pick(1, viewAspect / shown), pick(1, shown / viewAspect)]
}

/**
 * The part of a `width` × `height` frame the picture covers, for a fit `scale`
 * from `fitScale` at a quarter turn: centred, `width / sx` by `height / sy`, in
 * whole pixels. Saving a still keeps only this, so the bare paper a `contain`
 * fit leaves round the picture never ends up in the photo.
 */
export function pictureRect([sx, sy], width, height) {
  const w = Math.max(1, Math.min(width, Math.round(width / sx)))
  const h = Math.max(1, Math.min(height, Math.round(height / sy)))
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), width: w, height: h }
}

/**
 * @param rot        0 | 90 | 180 | 270, applied to the camera image
 * @param flipY      flip the image top-to-bottom
 * @param mirror     mirror left-to-right (selfies look wrong without this)
 * @param viewAspect width / height of the GL view
 * @param texAspect  width / height of the camera texture, in its own orientation
 * @param fit        'cover' (default) or 'contain' — see fitScale
 * @param angle      optional continuous rotation in degrees, used instead of
 *                   `rot` while a still turns with the phone
 * @param scale      optional [sx, sy], used instead of the fit while it turns,
 *                   so the size moves smoothly between the two fits
 * @returns `{ xform, centre }` where xform is a column-major mat2 ready for
 *          `uniformMatrix2fv` and camUv = xform * (screenUv - 0.5) + centre.
 */
export function cameraTransform({ rot, flipY, mirror, viewAspect, texAspect, fit, angle, scale }) {
  const [sx, sy] = scale ?? fitScale({ rot, viewAspect, texAspect, fit })
  let m = [sx, 0, 0, sy]

  if (mirror) m = mul([-1, 0, 0, 1], m)
  if (flipY) m = mul([1, 0, 0, -1], m)

  // Quarter turns are rounded so they stay exact; a continuous angle (a still
  // part-way through turning) is used as is.
  const r = ((angle ?? rot) * Math.PI) / 180
  const c = angle === undefined ? Math.round(Math.cos(r)) : Math.cos(r)
  const s = angle === undefined ? Math.round(Math.sin(r)) : Math.sin(r)
  m = mul([c, -s, s, c], m)

  // GLSL mat2 is column-major: [m00, m10, m01, m11].
  return { xform: [m[0], m[2], m[1], m[3]], centre: [0.5, 0.5] }
}
