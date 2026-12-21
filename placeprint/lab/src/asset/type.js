// The faces, and fitting type to its room: every line is measured (canvas) and shrunk or wrapped
// at a word break, so no word is ever cut off or runs off the print.
export const FACES = {
  glyphic: { family: 'Faculty Glyphic', weight: 400, label: 'Glyphic', upper: false },
  didone: { family: 'DM Serif Display', weight: 400, label: 'Didone', upper: false },
  grotesk: { family: 'Instrument Sans', weight: 600, label: 'Grotesk', upper: false },
  condensed: { family: 'Oswald', weight: 500, label: 'Condensed', upper: true },
  typewriter: { family: 'Courier Prime', weight: 400, label: 'Typewriter', upper: false },
  mono: { family: 'IBM Plex Mono', weight: 500, label: 'Mono', upper: true },
}
export const SMALL = { family: 'Instrument Sans', weight: 500 }
export const SMALL_BOLD = { family: 'Instrument Sans', weight: 650 }
export const NUM = { family: 'IBM Plex Mono', weight: 400 }
// the one line of weather under the name
export const GEIST = { family: 'Geist', weight: 400 }
export const GEIST_LIGHT = { family: 'Geist', weight: 250 } // the big numbers
export const FONTS = [...Object.values(FACES), SMALL, SMALL_BOLD, NUM, GEIST, GEIST_LIGHT]
export const faceOf = (key) => FACES[key] || FACES.glyphic

const ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
// the canvas spaces letters as SVG does (after every letter, the last one too), where it can
const SPACES = !!ctx && 'letterSpacing' in ctx
function set(f, size, ls) {
  ctx.font = `${f.weight} ${size}px "${f.family}"`
  if (SPACES) ctx.letterSpacing = `${ls * size}px`
}
/** a line's advance, as SVG sets it (its letter-spacing after every letter, the last one too) */
export function widthOf(text, f, size, ls = 0) {
  const t = String(text)
  if (!ctx) return t.length * size * (0.55 + ls)
  set(f, size, ls)
  return ctx.measureText(t).width + (SPACES ? 0 : ls * size * [...t].length)
}
/** where a line's ink is, from its start point (y up from the baseline): { w, left, right, ascent, descent } */
export function inkOf(text, f, size, ls = 0) {
  const t = String(text)
  if (!ctx) return { w: t.length * size * 0.55, left: 0, right: t.length * size * 0.55, ascent: size * 0.75, descent: size * 0.2 }
  set(f, size, ls)
  const m = ctx.measureText(t)
  const w = m.width + (SPACES ? 0 : ls * size * [...t].length)
  return { w, left: -m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent }
}
// each face's cap height and figure height (from the top of an H, and of the figures), per unit of
// size: the cap line goes on the margin, whatever the face (Oswald's caps are 0.81, Courier's 0.58)
const CAPS = new Map()
const ready = (f) => typeof document === 'undefined' || !document.fonts || document.fonts.check(`${f.weight} 40px "${f.family}"`)
function heights(f) {
  const key = `${f.family}|${f.weight}`
  if (CAPS.has(key)) return CAPS.get(key)
  if (!ctx) return { cap: 0.74, fig: 0.74 }
  set(f, 1000, 0)
  const h = { cap: ctx.measureText('H').actualBoundingBoxAscent / 1000, fig: ctx.measureText('0123456789').actualBoundingBoxAscent / 1000 }
  if (ready(f)) CAPS.set(key, h) // (measured in a stand-in face while the font loads: not kept)
  return h
}
export const capOf = (f) => heights(f).cap
export const figOf = (f) => heights(f).fig
/** the biggest size (≤ max) at which the text fits maxW, never below min (then it shrinks past min) */
export function fit(text, f, maxW, max, min, ls = 0) {
  let s = max
  while (s > min && widthOf(text, f, s, ls) > maxW) s -= 0.25
  while (s > 2 && widthOf(text, f, s, ls) > maxW) s -= 0.25
  return s
}
/** one line if it fits at a good size, else two balanced at a word break; → { lines, size } */
export function wrap(text, f, maxW, max, min, ls = 0) {
  // lines broken where the text says (the film's line set in a name's place), as big as its longest fits
  if (String(text).includes('\n')) {
    const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean)
    const longest = lines.reduce((a, b) => (widthOf(a, f, 100, ls) >= widthOf(b, f, 100, ls) ? a : b))
    return { lines, size: fit(longest, f, maxW, max, 2, ls) }
  }
  // break at a space, or after a hyphen (Saint-Pierre-et-Miquelon)
  const words = String(text).trim().split(/(?<=-)|(?<=\s)/).filter((w) => w.trim())
  const join = (ws) => ws.join('').trim()
  for (let s = max; s >= min; s -= 0.5) {
    if (widthOf(text, f, s, ls) <= maxW) return { lines: [text], size: s }
    if (words.length > 1 && s <= max * 0.8) {
      let best = null
      for (let i = 1; i < words.length; i++) {
        const a = join(words.slice(0, i))
        const b = join(words.slice(i))
        const w = Math.max(widthOf(a, f, s, ls), widthOf(b, f, s, ls))
        if (!best || w < best.w) best = { lines: [a, b], w }
      }
      if (best.w <= maxW) return { lines: best.lines, size: s }
    }
  }
  // a single very long word (Llanfairpwllgwyngyll…): one line, shrunk until it fits
  if (words.length < 2) return { lines: [text], size: fit(text, f, maxW, min, 2, ls) }
  const half = Math.ceil(words.length / 2)
  const lines = [join(words.slice(0, half)), join(words.slice(half))]
  const longest = lines.reduce((a, b) => (widthOf(a, f, min, ls) > widthOf(b, f, min, ls) ? a : b))
  return { lines, size: fit(longest, f, maxW, min, 2, ls) }
}
const pieces = (text) => String(text).trim().split(/(?<=-)|(?<=\s)/).filter((w) => w.trim())
/** text at one size in as few lines as fit maxW (up to most), balanced; past most, the most lines
 * (wider than maxW: the page's check then makes it smaller) */
export function linesAt(text, f, maxW, size, ls = 0, most = 4) {
  const words = pieces(text)
  const join = (ws) => ws.join('').trim()
  let best = null
  for (let n = 1; n <= Math.min(most, words.length); n++) {
    // the breaks that make the longest line shortest (a few words: try them all)
    let top = null
    const go = (from, left, acc) => {
      if (left === 1) {
        const lines = [...acc, join(words.slice(from))]
        const w = Math.max(...lines.map((l) => widthOf(l, f, size, ls)))
        if (!top || w < top.w) top = { lines, w }
        return
      }
      for (let i = from + 1; i <= words.length - left + 1; i++) go(i, left - 1, [...acc, join(words.slice(from, i))])
    }
    go(0, n, [])
    if (top && top.w <= maxW) return top.lines
    best = top
  }
  return best ? best.lines : [String(text)]
}
/** a paragraph at one size, ragged right: as many lines as it takes */
export function flowAt(text, f, maxW, size, ls = 0) {
  const lines = []
  let line = ''
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${w}` : w
    if (!line || widthOf(next, f, size, ls) <= maxW) line = next
    else {
      lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  return lines
}
