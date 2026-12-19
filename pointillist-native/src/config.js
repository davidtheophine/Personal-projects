import { PixelRatio, Platform } from 'react-native'

export { MIN_DOT_PX } from './lib/constants'

/**
 * Sliders. `value` is the starting position; the dot size is in points and gets
 * multiplied by the screen's pixel ratio before it reaches the shader.
 */
export const CONTROLS = {
  dotSize: { label: 'Size', min: 2, max: 40, value: 20, step: 0.5 },
  // 0.05 rather than 0.01: the picker is detented, and 200 stops would be a
  // ruler you could never land on a number with.
  colour: { label: 'Colour', min: 0, max: 2, value: 2, step: 0.05 },
  palette: { label: 'Palette', min: 2, max: 17, value: 17, step: 1 },
}

/**
 * The mode strip under the shutter. It shows `visible` modes at a time in
 * equal slots, each as wide as the longest label plus `slotPadding` either
 * side, so the track is one fixed size that holds exactly that many — and it
 * stops at the ends rather than leaving an empty slot beside the first or last
 * mode (the selection capsule moves to the end slot instead).
 */
export const STRIP = { visible: 3, slotPadding: 12 }

/**
 * The parameter sheet's ruler, after the stock camera's Exposure dial.
 * `tickSpacing` is points per detent — 20 matches the stock dial, and since the
 * ruler follows the finger 1:1, it is also how far a finger travels per step.
 * Lower it to cross the 77 size detents in less travel. `slots` is how many
 * ticks are drawn (recycled as the ruler moves), so it sets the visible span.
 */
export const PICKER = { tickSpacing: 20, slots: 11 }

/** Longest edge a picked still is resized to before it becomes a texture. */
export const MAX_PHOTO_PX = 1600

/**
 * Clip recording. Expo Go cannot write a video at all — `expo-gl` only offers
 * `takeSnapshotAsync`, and `expo-camera`'s `recordAsync` records the raw camera
 * feed, bypassing the shader — so a clip is an animated GIF encoded on device.
 * See `src/lib/gif.js`.
 *
 * `width` sets both the per-frame `readPixels` cost and the file size; the
 * height follows the GL surface's aspect so a clip frames exactly like the
 * preview. 12.5fps is 80ms a frame, which GIF stores exactly: its delays are in
 * centiseconds, so a nominal 12fps would round to this anyway.
 */
export const CLIP = {
  width: 220,
  fps: 12.5,
  seconds: 2.4,
  colours: 256,
}

/** Frames in one clip, and therefore how many raw RGBA buffers are held. */
export const CLIP_FRAMES = Math.round(CLIP.fps * CLIP.seconds)

/** Fixed parts of the look. Tune these to change the house style. */
export const LOOK = {
  fill: 1.02, // dot diameter as a fraction of its cell; > 1 lets dabs overlap
  stagger: 0, // 0 = square grid like the reference, 0.5 = brickwork
  jitter: 0.1, // per-dot size wobble, so the grid reads as hand-placed
  lumaSize: 0.22, // darker tones swell slightly, the way loaded paint does
  paperTint: 0.0, // bleed of dot colour into the gaps
}

// First entry is what the app opens with.
// Black and white. The paper is the ground the colour sits on, so two is
// enough: everything else was a tint of one of these.
export const PAPERS = [
  { name: 'Ink', colour: '#0A0A0B' },
  { name: 'Snow', colour: '#FFFFFF' },
]

/**
 * The mark each dab makes. `value` is what the shader's `uShape` switches on;
 * first entry is what the app opens with. The shapes are area-matched in the
 * shader, so switching shape changes the mark and not how much ink lands.
 */
export const SHAPES = [
  { name: 'Dot', glyph: '●', value: 0 },
  { name: 'Square', glyph: '■', value: 1 },
  { name: 'Triangle', glyph: '▲', value: 2 },
]

/**
 * The mode strip, in order. SIZE sits in the middle and is where the app
 * opens, so the strip starts full — a neighbour either side — instead of at one
 * end. The mark controls (shape, size) sit together, as do the colour ones.
 * `ruler` modes open the detented dial; `options` modes open a row of choices.
 */
export const MODES = [
  {
    id: 'paper',
    label: 'Paper',
    kind: 'options',
    options: PAPERS.map((p) => ({ label: p.name, swatch: p.colour })),
  },
  {
    id: 'shape',
    label: 'Shape',
    kind: 'options',
    options: SHAPES.map((s) => ({ label: s.name, glyph: s.glyph })),
  },
  { id: 'dotSize', kind: 'ruler', ...CONTROLS.dotSize },
  { id: 'colour', kind: 'ruler', ...CONTROLS.colour },
  { id: 'palette', kind: 'ruler', ...CONTROLS.palette },
]

export const DEFAULT_MODE = MODES.findIndex((m) => m.id === 'dotSize')

/**
 * Camera texture orientation. Index into `ORIENTATIONS` in
 * `lib/camera-transform.js`. These are the best starting guesses; if the
 * preview comes up rotated or mirrored, long-press the paper chip to open the
 * dev panel, cycle until it looks right, and paste the index it prints here.
 */
export const DEFAULT_ORIENTATION = Platform.select({ ios: 1, android: 1, default: 1 })

/**
 * Orientation for a still picked from the camera roll, which is not a camera
 * texture and needs none of the compensation above.
 *
 * `expo-gl` decodes the file itself with stb_image, which returns rows top-down
 * and ignores EXIF; `expo-image-picker` has already baked orientation into the
 * bitmap (`UIImage+fixOrientation`, called on every non-GIF path) before writing
 * the JPEG. Uploaded without `UNPACK_FLIP_Y_WEBGL` that puts the image's top row
 * at v = 0 — the same layout `shader-lab/` uploads from a DOM image, where this
 * exact pair is known to render upright.
 */
export const PHOTO_ORIENTATION = { rot: 0, flipY: true }

/**
 * Whether the camera texture arrives mirrored left to right.
 *
 * On iOS it does, for both cameras: expo-gl's EXGLCameraObject.mm sets
 * `videoMirrored = YES` on its connection for every frame. So the back camera
 * has to be mirrored back to read the right way round, and the front camera is
 * left mirrored, as a selfie view should be (like the stock camera's).
 *
 * Getting this wrong is what made the picture misbehave when the phone turned.
 * A mirror image looks fine held upright — only text gives it away — but in a
 * mirror rotation runs backwards: turn the phone a quarter turn and the
 * picture turns half a turn, upside down. `scripts/check-orientation.mjs`
 * models the whole path with the real transform and shows both cases.
 *
 * Android is unverified; its texture comes through a SurfaceTexture, not this
 * code path, and is assumed un-mirrored.
 */
export const CAMERA_TEXTURE_MIRRORED = Platform.select({ ios: true, default: false })

/** Camera texture aspect (width / height) in its own orientation. */
export const CAMERA_TEXTURE_ASPECT = 3 / 4

/** `takeSnapshotAsync` reads a y-up GL framebuffer; flip if saves come out upside down. */
export const SNAPSHOT_FLIP = false

export const toDevicePx = (points) => points * PixelRatio.get()
