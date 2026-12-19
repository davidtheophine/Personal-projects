import { GIFEncoder, applyPalette, quantize } from 'gifenc'

/**
 * Encode RGBA frames into an animated GIF.
 *
 * GIF because Expo Go has no way to write a video: `expo-gl`'s only output is
 * `takeSnapshotAsync`, and `expo-camera`'s `recordAsync` records the raw camera
 * feed rather than anything the shader has touched. Encoding frames ourselves
 * is the only route to a moving image that is actually pointillist, and GIF is
 * the only animated container we can write from JS and still have Photos
 * display as animated.
 *
 * `gifenc` is used rather than the more common `gif.js` because `gif.js` needs
 * Web Workers and a canvas; this has no dependencies and no DOM.
 *
 * @param frames   array of Uint8Array, each width*height*4 RGBA, rows top-down
 * @param width    frame width in px
 * @param height   frame height in px
 * @returns Uint8Array of GIF bytes, ready to write to a file
 */
export function encodeGif(frames, width, height, { fps = 12, colours = 256 } = {}) {
  if (!frames.length) throw new Error('nothing to encode: no frames were captured')

  const palette = buildPalette(frames, width, height, colours)
  const gif = GIFEncoder()
  const delay = Math.round(1000 / fps)

  for (const frame of frames) {
    gif.writeFrame(applyPalette(frame, palette), width, height, { palette, delay })
  }
  gif.finish()
  return gif.bytes()
}

/**
 * One palette for the whole clip, sampled from whole frames spread across it.
 *
 * Two deliberate choices:
 *
 * A single shared palette, rather than one per frame, because per-frame
 * palettes make colours crawl between frames — the quantiser picks slightly
 * different buckets each time and flat areas shimmer — and they cost extra
 * bytes for a colour table on every frame.
 *
 * Whole frames, rather than every Nth pixel. Subsampling looks like the
 * obvious optimisation and is a trap here: the image is a regular grid of
 * dabs, so a stride sharing a factor with the cell size samples the same phase
 * of that grid forever. Pick the gaps and the palette collapses to the paper
 * colour — measured at 2 colours out of a requested 256 while the real frame
 * held hundreds.
 */
function buildPalette(frames, width, height, colours) {
  const bytesPerFrame = width * height * 4
  const picks = [
    ...new Set([
      0,
      Math.floor(frames.length / 3),
      Math.floor((frames.length * 2) / 3),
    ].filter((i) => i < frames.length)),
  ]

  const sample = new Uint8Array(picks.length * bytesPerFrame)
  picks.forEach((frameIndex, slot) => sample.set(frames[frameIndex], slot * bytesPerFrame))
  return quantize(sample, colours)
}
