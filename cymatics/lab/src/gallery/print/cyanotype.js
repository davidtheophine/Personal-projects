// Cyanotype: a sun print (a photogram). The grains shade the paper, which stays white under them; the
// light turns the rest Prussian blue, a little uneven, as a brushed sensitiser is.
import { blur, makeImage, smooth, vnoise } from './fields.js'

const BLUE = [24, 58, 104]
const DEEP = [15, 40, 80]
const WHITE = [239, 241, 238]

export function cyanotype(F) {
  const { W, H, px, cover, powder } = F
  const out = makeImage(W, H)
  const o = out.data
  const c = blur(cover, W, H, Math.max(0, Math.round(1.2 * px)))
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      // the sensitiser's brush marks: a slow mottle, and a fine grain in the paper
      const m = vnoise(x / (180 * px), y / (180 * px), 7) * 0.65 + vnoise(x / (40 * px), y / (40 * px), 8) * 0.35
      const g = vnoise(x / (2.2 * px), y / (2.2 * px), 9)
      const t = smooth(0.06, 0.8, c[i] + 0.4 * powder[i])
      for (let k = 0; k < 3; k++) {
        const blue = DEEP[k] + (BLUE[k] - DEEP[k]) * (0.35 + 0.65 * m) + (g - 0.5) * 6
        const white = WHITE[k] - (1 - g) * 5
        o[i * 4 + k] = blue + (white - blue) * t
      }
      o[i * 4 + 3] = 255
    }
  }
  return out
}
