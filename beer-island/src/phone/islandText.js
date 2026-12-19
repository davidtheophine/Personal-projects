// The bar's name and distance in the open island, fitted to it. One rule for the app
// (DynamicIsland.jsx, which measures laid-out Text) and the lab (lab/src/asset/Stage.jsx, which
// measures with a canvas): the measurement is injected.
//
// Card (the default): the words sit in their own band under the bottle's view, above the page
// dots. Square: the words print on the black at the island's foot, over the lower part of the
// bottle's view (the engine eases the bottle down under them: textBand()).
//
//   1. one line, 15 pt semibold, shrinking to 12.5 pt; the distance at 13 pt under it
//   2. otherwise two lines, broken at the word that balances them, 14 → 11.5 pt; the distance at
//      12 pt (card: set as low as they fit above the dots, never up into the bottle's sweep)
//   3. otherwise one line, as small as it takes
//
// Every line is checked against the island's rounded corners, which narrow it toward its foot.
// Tops are from the island's top. Plain JS (islandText.test.mjs).
import { BOTTLE_SPAN, OPEN } from './islandGeometry.js'

export const NAME = { weight: '600', tracking: -0.2, color: '#fff' }
export const SUB = { weight: '400', tracking: 0, color: 'rgba(235, 235, 245, 0.6)' }
const EDGE = 9 // the least room between a word and the island's curved edge
const FOOT = 8 // card: the least room between the last line's box and the island's foot

/** The island's inner width at height y (from its top), inside its rounded corners. */
export function widthAt(y, open = OPEN) {
  const R = open.radius
  const dy = y < R ? R - y : y > open.height - R ? y - (open.height - R) : 0
  if (dy >= R) return 0
  return open.width - 2 * (R - Math.sqrt(R * R - dy * dy))
}

// the room for a line whose box starts at `top`, `lh` tall, set at `size`: its glyphs run from
// about the cap height to the descenders
function room(open, top, lh, size) {
  const mid = top + lh / 2
  return Math.min(open.width - 28, Math.min(widthAt(mid - 0.36 * size, open), widthAt(mid + 0.42 * size, open)) - 2 * EDGE)
}

function stack(top, names, size, lh, sub, subSize, subLh) {
  const out = []
  let y = top
  for (const text of names) {
    out.push({ role: 'name', text, size, lh, top: y, ...NAME })
    y += lh
  }
  if (sub) out.push({ role: 'sub', text: sub, size: subSize, lh: subLh, top: y + 1, ...SUB })
  return out
}
const blockHeight = (n, lh, sub, subLh) => n * lh + (sub ? 1 + subLh : 0)

/** The candidate line strings for a name: the whole, and both halves of every word break. */
export function candidates(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean)
  const out = [words.join(' ')]
  for (let i = 1; i < words.length; i++) out.push(words.slice(0, i).join(' '), words.slice(i).join(' '))
  return out
}

/**
 * { lines: [{ role, text, size, lh, top, weight, tracking, color }], wrapped, top }
 * measure(text, size, font) → width in points (font: NAME or SUB). top: the first line's top.
 */
export function fitIslandText(name, sub, measure, open = OPEN) {
  name = String(name || '').trim()
  const over = open.text === 'over'
  const fits = (lines) => lines.every((l) => measure(l.text, l.size, l.role === 'name' ? NAME : SUB) <= room(open, l.top, l.lh, l.size) + 0.01)
  const balanced = (words, size) => {
    let best = null
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' ')
      const b = words.slice(i).join(' ')
      const w = Math.max(measure(a, size, NAME), measure(b, size, NAME))
      if (!best || w < best.w) best = { lines: [a, b], w }
    }
    return best.lines
  }
  // square: every block sits on the foot; card: one line starts at the band's top
  const seat = (n, lh, subLh) => (over ? open.height - open.foot - blockHeight(n, lh, sub, subLh) : open.textTop + 2)
  const done = (lines, wrapped) => ({ lines, wrapped, top: lines[0].top })
  // 1. one line, 15 → 12.5 pt
  for (let s = 15; s >= 12.5; s -= 0.5) {
    const lines = stack(seat(1, 20, 17), [name], s, 20, sub, 13, 17)
    if (fits(lines)) return done(lines, false)
  }
  // 2. two balanced lines
  const words = name.split(/\s+/).filter(Boolean)
  if (words.length > 1) {
    for (let s = 14; s >= 11.5; s -= 0.5) {
      const names = balanced(words, s)
      const lh = Math.round(s * 1.15)
      if (over) {
        const lines = stack(seat(2, lh, 14), names, s, lh, sub, 12, 14)
        if (fits(lines)) return done(lines, true)
        continue
      }
      // card: as low as they fit with a little room at the foot, never up into the bottle's sweep
      const sweep = open.glTop + open.gl / 2 + (open.gl * BOTTLE_SPAN) / 2
      const height = blockHeight(2, lh, true, 14)
      const floor = open.textBottom ?? open.height - FOOT
      for (let top = Math.min(open.textTop + 2, floor - height); top >= Math.ceil(sweep) + 1; top--) {
        const lines = stack(top, names, s, lh, sub, 12, 14)
        if (fits(lines)) return done(lines, true)
      }
    }
  }
  // 3. one line, as small as it takes
  for (let s = 12; s >= 7; s -= 0.5) {
    const lines = stack(seat(1, 18, 15), [name], s, 18, sub, 12, 15)
    if (fits(lines)) return done(lines, false)
  }
  return done(stack(seat(1, 18, 14), [name], 7, 18, sub, 11, 14), false)
}

/**
 * How far the words reach up over the bottle's view, in points from the view's bottom edge
 * (0 when they sit below it): engine.setTextBand(points × pixel ratio, …).
 */
export function textBand(fit, open = OPEN) {
  if (!fit || !fit.lines.length) return 0
  return Math.max(0, open.glTop + open.gl - fit.top)
}

/**
 * A measure() from widths laid out once at a reference size. Text scales with its size except
 * for the tracking, which is a fixed amount per character.
 */
export function scaledMeasure(widths, refSize) {
  return (text, size, font) => {
    const w = widths[`${font === SUB ? 's' : 'n'}:${text}`]
    if (!Number.isFinite(w)) return Infinity
    const n = text.length
    const tr = font.tracking * n
    return ((w - tr) * size) / refSize + tr
  }
}
