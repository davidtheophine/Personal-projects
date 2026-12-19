// Ink: the figure printed in ink on white cotton paper, in four ways.
//
//   Etching   an intaglio pull. The salt bit the plate: the thicker the pile, the deeper the bite and
//             the more ink it holds, so the heavy lines print a velvet blue-black and every loose grain
//             is its own crisp dot. The thick ink stands a hair proud of the paper and catches a raking
//             light from the top left on its edge.
//   Letterpress  the footprint pressed into thick cotton by an inked plate, lit low from the top left,
//             the ink a little salty where the impression was heavy.
//   Marbled   suminagashi: ink floated out from every line on water, ring after ring, bent by its drift,
//             most rings faint and a few dark, lifted onto paper.
//   Stipple   the first Ink print (2026-12-07), as it was: every grain a dot of blue-black ink, spread a
//             hair by the paper. Kept to compare.
import { blur, makeImage, smooth, vnoise } from './fields.js'

// colours in sRGB 0–255
export const PAPER = [244, 243, 239] // white cotton rag (Engraving prints on it too)
const INK = [26, 30, 40] // the Stipple print's blue-black
export const DEEP = [12, 15, 26] // Etching: a deep bite, velvet blue-black
const MIDINK = [34, 40, 56] // and a shallow one: the same ink, a little thinner
const SUMI = [20, 22, 27] // Marbled: sumi, a cool black

// the paper: a fine tooth (a height, lit from the top left) and its fibres, a slow mottle
export function paperOf(F) {
  const { W, H, px } = F
  const tooth = new Float32Array(W * H)
  const fibre = new Float32Array(W * H)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      tooth[i] = vnoise(x / (1.7 * px), y / (1.7 * px), 31) * 0.65 + vnoise(x / (5 * px), y / (5 * px), 32) * 0.35
      fibre[i] = vnoise(x / (3 * px), y / (9 * px), 3) * 0.6 + vnoise(x / (60 * px), y / (60 * px), 4) * 0.4
    }
  }
  return { tooth, fibre }
}

// a light from the top left on a height field: +1 on the slopes that face it, −1 on the far ones
export function rake(h, W, H, i, x, y, k) {
  const xl = x > 0 ? i - 1 : i
  const xr = x < W - 1 ? i + 1 : i
  const yu = y > 0 ? i - W : i
  const yd = y < H - 1 ? i + W : i
  const gx = h[xr] - h[xl]
  const gy = h[yd] - h[yu]
  const s = -(gx + gy) * k
  return s > 1 ? 1 : s < -1 ? -1 : s
}

export function etching(F) {
  const { W, H, px, cover, powder } = F
  const pile = F.pile()
  const out = makeImage(W, H)
  const o = out.data
  // each grain's dot spread a hair; the line's bite from its pile
  const dot = blur(cover, W, H, Math.max(0, Math.round(0.55 * px)))
  const bite = new Float32Array(W * H)
  for (let i = 0; i < bite.length; i++) bite[i] = 1 - Math.exp(-pile[i] / (2.2 * px))
  // the ink's own relief, as thick as it is deep, standing on the paper
  const relief = new Float32Array(W * H)
  for (let i = 0; i < relief.length; i++) relief[i] = Math.min(1, dot[i] + 0.4 * powder[i]) * bite[i]
  const rel = blur(relief, W, H, Math.max(1, Math.round(1.6 * px)))
  const { tooth, fibre } = paperOf(F)
  const rk = 2.6 * Math.max(1, px)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const mottle = vnoise(x / (300 * px), y / (300 * px), 43)
      const t = rake(tooth, W, H, i, x, y, 1.4)
      const paper = (1 + (fibre[i] - 0.5) * 0.02 + t * 0.01) * (1 - 0.012 - 0.008 * mottle)
      const a = Math.min(1, (1 - (1 - 0.985 * dot[i]) * (1 - 0.45 * powder[i])) * (0.95 + 0.05 * tooth[i]))
      const b = bite[i]
      const sh = rake(rel, W, H, i, x, y, rk)
      for (let k = 0; k < 3; k++) {
        const ink = MIDINK[k] + (DEEP[k] - MIDINK[k]) * smooth(0, 0.7, b)
        let c = PAPER[k] * paper * (1 - a) + ink * a
        c += (196 - c) * 0.16 * Math.max(0, sh) * b * a // thick ink's sheen on its lit edge
        c *= 1 - 0.05 * Math.max(0, -sh)
        o[i * 4 + k] = c
      }
      o[i * 4 + 3] = 255
    }
  }
  return out
}

// letterpress: the salt's footprint pressed into thick cotton by an inked plate, under a low light
// from the top left: the walls of the impression catch it on the far side and fall in shadow on the
// near one; inside, the paper's tooth is flattened and the ink lies a little salty, as a heavy
// impression's does
export function letterpress(F) {
  const { W, H, px, cover, powder } = F
  const out = makeImage(W, H)
  const o = out.data
  const soft = blur(cover, W, H, Math.max(1, Math.round(1.2 * px)))
  const imp0 = new Float32Array(W * H)
  for (let i = 0; i < imp0.length; i++) imp0[i] = smooth(0.18, 0.55, soft[i] + 0.4 * powder[i])
  const imp = blur(imp0, W, H, Math.max(1, Math.round(2.2 * px)))
  const dot = blur(cover, W, H, Math.max(0, Math.round(0.5 * px)))
  const { tooth, fibre } = paperOf(F)
  const rk = 3.2 * Math.max(1, px)
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const sh = rake(imp, W, H, i, x, y, -rk) // pressed in: the slopes face the other way
      const d = imp[i]
      const t = rake(tooth, W, H, i, x, y, 1.6) * (1 - 0.85 * d)
      const paper = (1 + (fibre[i] - 0.5) * 0.026 * (1 - 0.7 * d) + t * 0.016) * (1 - 0.02 * d)
      const salty = 0.86 + 0.14 * smooth(0.2, 0.8, tooth[i] + 0.25 * (1 - d))
      const a = Math.min(1, Math.max(0.985 * dot[i], 0.97 * smooth(0.45, 0.85, imp0[i])) * salty)
      for (let k = 0; k < 3; k++) {
        let c = PAPER[k] * paper * (1 - a) + DEEP[k] * a
        c *= 1 + 0.12 * Math.max(0, sh) * (1 - 0.6 * a) - 0.16 * Math.max(0, -sh)
        o[i * 4 + k] = c
      }
      o[i * 4 + 3] = 255
    }
  }
  return out
}

// marbled (suminagashi): ink floated on water round every line of the figure, ring after ring, the
// water's slow drift bending them, each ring its own drop of ink (some darker), thinning as they
// spread, then taken up on paper
export function marbled(F) {
  const { W, H, px, cover, powder } = F
  const out = makeImage(W, H)
  const o = out.data
  const dist = blur(F.outside(), W, H, Math.max(1, Math.round(2 * px)))
  const core = blur(cover, W, H, Math.max(0, Math.round(0.6 * px)))
  const dense = blur(cover, W, H, Math.max(1, Math.round(3 * px))) // inside a line: no rings round its gaps
  const { tooth, fibre } = paperOf(F)
  const SP0 = 5.5 * px // ring to ring at the line; they spread apart as they float out
  const GROW = 0.07
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const d0 = dist[i]
      // the water's slow drift: a wide swell and a finer ripple, growing with the distance floated
      const drift = (vnoise(x / (90 * px), y / (90 * px), 63) - 0.5) * 16 * px + (vnoise(x / (38 * px), y / (38 * px), 61) - 0.5) * 7 * px + (vnoise(x / (12 * px), y / (12 * px), 62) - 0.5) * 1.5 * px
      const d = Math.max(0, d0 + drift * Math.min(1, d0 / (14 * px)))
      const r = Math.log(1 + (GROW * d) / SP0) / GROW
      const ring = Math.floor(r)
      const f = r - ring
      // each ring its own drop: most faint, a few dark
      const u = hashRing(ring)
      const drop = 0.12 + 0.88 * u * u * u
      const band = smooth(0.06, 0.16, f) * (1 - smooth(0.3, 0.42, f))
      const thin = Math.exp(-d0 / (60 * px)) * (0.8 + 0.2 * tooth[i])
      const ringInk = band * drop * thin * (1 - smooth(0.3, 0.55, dense[i]))
      const a = 1 - (1 - 0.97 * Math.min(1, core[i] + 0.4 * powder[i])) * (1 - ringInk)
      const paper = 1 + (fibre[i] - 0.5) * 0.026
      for (let k = 0; k < 3; k++) o[i * 4 + k] = PAPER[k] * paper * (1 - a) + SUMI[k] * a
      o[i * 4 + 3] = 255
    }
  }
  return out
}
const hashRing = (n) => {
  let h = Math.imul(n + 7919, 0x9e3779b1) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

// the first Ink print, unchanged: the dots, spread a hair; the plate mark (the plate's edge, pressed in
// and lit from the top left; a full-bleed photograph has none showing) and the paper's fibres
export function stipple(F) {
  const { W, H, px, cover, plate, powder } = F
  const out = makeImage(W, H)
  const o = out.data
  const c = blur(cover, W, H, Math.max(0, Math.round(0.8 * px)))
  const mark = blur(plate, W, H, Math.max(1, Math.round(3 * px)))
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const fibre = vnoise(x / (3 * px), y / (9 * px), 3) * 0.6 + vnoise(x / (60 * px), y / (60 * px), 4) * 0.4
      const xl = Math.max(0, x - 1)
      const xr = Math.min(W - 1, x + 1)
      const yu = Math.max(0, y - 1)
      const yd = Math.min(H - 1, y + 1)
      const gx = mark[y * W + xr] - mark[y * W + xl]
      const gy = mark[yd * W + x] - mark[yu * W + x]
      const lit = (-gx - gy) * 0.5 * Math.max(1, 3 * px)
      const pressed = mark[i]
      const paper = (1 + (fibre - 0.5) * 0.03 * (1 - 0.6 * pressed)) * (1 - 0.012 * pressed) * (1 + 0.1 * lit)
      const d = 1 - (1 - 0.96 * c[i]) * (1 - 0.4 * powder[i])
      const ink = d * (0.9 + 0.1 * fibre)
      for (let k = 0; k < 3; k++) o[i * 4 + k] = PAPER[k] * paper + (INK[k] - PAPER[k] * paper) * ink
      o[i * 4 + 3] = 255
    }
  }
  return out
}
