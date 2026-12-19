// Engraving: the figure cut in lines with a burin and printed in ink on cotton paper. Lines only,
// never dots: a line swells where the picture is dark and thins to a hairline where it's light.
//
//   Banknote  the whole sheet cut in rings round the plate's middle, about 4 px apart on a 2048 print,
//             as a banknote's portrait is: each ring swells where the salt lies and thins to a hairline
//             away from it, and rides over the piles as if the rings were cut over the figure in relief
//             (the rings crowd on a pile's inner slope and spread on its outer one).
//   Hatched   the salt in straight hatching at 30°, as wide as the salt is deep, modelled by a light from
//             the top left; cross-hatched at −30° in the deep piles and on their shaded sides, and a third
//             set upright in the heaviest; bare paper where there's no salt.
//
// A small print (the grid's) is cut at twice its size and shrunk (twice), with its lines no closer than
// `MIN` px: the big print's spacing would be closer than a small print's px can show, and would beat.
import { blur, makeImage, smooth, twice } from './fields.js'
import { DEEP, PAPER, paperOf, rake } from './ink.js'

const RING = 4.2 // Banknote: px between rings on a 2048 print
const LIFT = 0.55 // how far a ring rides out over the pile, px per px of pile
const HATCH = 4.6 // Hatched: px between lines
const MIN = 3 // px between lines at the least, on a small print
const COS30 = Math.sqrt(3) / 2

// ink coverage of a px whose middle is `d` px from the middle of a line `half` px wide each side (the
// line's overlap with the px, across it: a line of no width covers nothing)
const lineCover = (d, half) => {
  const a = Math.min(d + 0.5, half) - Math.max(d - 0.5, -half)
  return a <= 0 ? 0 : a >= 1 ? 1 : a
}
// px from the nearest line, for a phase φ (lines at whole φ) whose gradient is g lines per px
const fromLine = (phi, g) => (Math.abs(phi - Math.round(phi)) / Math.max(g, 1e-3))

function paperTone(F, fibre, i) {
  return 1 + (fibre[i] - 0.5) * 0.025
}

export const banknote = (F, opts = {}) => cut(F, banknoteAt, RING, opts.min ?? MIN)
export const hatched = (F, opts = {}) => cut(F, hatchedAt, HATCH, opts.min ?? MIN)

function cut(F, at, spacing, min) {
  if (F.px >= 0.8) return at(F, spacing * F.px)
  return twice(F, (G) => at(G, Math.max(spacing * G.px, 2 * min)))
}

function banknoteAt(F, pitch) {
  const { W, H, px, cover, powder } = F
  const pile = F.pile()
  const { fibre } = paperOf(F)
  const salt = blur(cover, W, H, Math.max(1, Math.round(1.2 * px)))
  const rel = blur(pile, W, H, Math.max(1, Math.round(3 * px)))
  const cx = W / 2
  const cy = H / 2
  const img = makeImage(W, H)
  const o = img.data
  for (let y = 0, i = 0; y < H; y++) {
    const dy = y + 0.5 - cy
    for (let x = 0; x < W; x++, i++) {
      const dx = x + 0.5 - cx
      const r = Math.hypot(dx, dy) || 1e-3
      // the rings' phase and how many rings a px crosses (its gradient), over the relief
      const xl = x > 0 ? i - 1 : i
      const xr = x < W - 1 ? i + 1 : i
      const yu = y > 0 ? i - W : i
      const yd = y < H - 1 ? i + W : i
      const gx = dx / r + (LIFT * (rel[xr] - rel[xl])) / (xr - xl || 1)
      const gy = dy / r + (LIFT * (rel[yd] - rel[yu])) / ((yd - yu) / W || 1)
      const phi = (r + LIFT * rel[i]) / pitch
      const d = fromLine(phi, Math.hypot(gx, gy) / pitch)
      // the tone: a hairline on bare paper, swelling to almost solid in the salt
      const s = smooth(0.04, 0.7, salt[i] + 0.4 * powder[i])
      const tone = Math.min(0.96, 0.17 + 0.74 * s + 0.05 * smooth(2 * px, 16 * px, pile[i]))
      const a = lineCover(d, 0.5 * tone * pitch)
      const p = paperTone(F, fibre, i)
      const j = i * 4
      for (let c = 0; c < 3; c++) o[j + c] = PAPER[c] * p * (1 - a) + DEEP[c] * a
      o[j + 3] = 255
    }
  }
  return img
}

function hatchedAt(F, pitch) {
  const { W, H, px, cover, powder } = F
  const pile = F.pile()
  const { fibre } = paperOf(F)
  const salt = blur(cover, W, H, Math.max(1, Math.round(1.2 * px)))
  const rel = blur(pile, W, H, Math.max(1, Math.round(2 * px)))
  const img = makeImage(W, H)
  const o = img.data
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const s = smooth(0.05, 0.6, salt[i] + 0.4 * powder[i])
      // an engraver's modelling: darker on the side of a pile away from the light, and the deeper the pile
      const lit = rake(rel, W, H, i, x, y, 0.55 / px)
      const tone = s * (0.42 + 0.2 * (1 - lit) + 0.38 * smooth(1.5 * px, 14 * px, pile[i]))
      // the first set at 30° (full width at half the tone), across it at −30°, then upright
      const p1 = (-0.5 * x + COS30 * y) / pitch
      const p2 = (0.5 * x + COS30 * y) / pitch
      const p3 = (x + 0.5 * pitch) / pitch
      const a1 = lineCover(fromLine(p1, 1 / pitch), 0.5 * pitch * Math.min(0.9, 1.8 * tone))
      const a2 = lineCover(fromLine(p2, 1 / pitch), 0.5 * pitch * 0.8 * smooth(0.42, 0.92, tone))
      const a3 = lineCover(fromLine(p3, 1 / pitch), 0.5 * pitch * 0.6 * smooth(0.78, 1.05, tone))
      const a = 1 - (1 - a1) * (1 - a2) * (1 - a3)
      const p = paperTone(F, fibre, i)
      const j = i * 4
      for (let c = 0; c < 3; c++) o[j + c] = PAPER[c] * p * (1 - a) + DEEP[c] * a
      o[j + 3] = 255
    }
  }
  return img
}
