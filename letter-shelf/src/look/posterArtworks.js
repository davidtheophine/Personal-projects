// The artwork motif: a stamp printed from an artwork David picked (art/library.js, picks.json) —
// a detail of it framed by hand (zoom, across, down), printed one of the ways real stamps are
// (artPrint.js: gravure, offset, engraving, one ink, duotone, screenprint, riso), toned (colour,
// contrast, paper white, warmth, fade, tint), in one of the layouts real art stamps use:
//   Gallery  the picture inset in the stamp's paper, a band under it: the place it was posted
//            from and the value; the sender and the work's imprint under them
//   Full     the picture to the margin, the value in a corner, the place and the sender at its foot
//   Band     a band of deep ink under it with the place set big
//   Place    the picture to the margin, the place set big on it, the sender under it
//   Clean    the picture, its value and its place (small), and its imprint
// and, over it, a cancellation (wavy lines, a round date stamp, or a SPECIMEN overprint) and age.
// Its words are the sender's — the place they posted it from, their name, their country's postage
// (art/places.js) — and the work's credit as a tiny imprint (as real art stamps print the painter's
// name): never the work's own title. What it says is the design's (`text`): the place and the
// name, the place, the country (as its stamps print it: NIPPON, SVERIGE), the value, or nothing.
// They sit inside the stamp's safe area, clear of its perforations, printed straight on the picture
// in the ink that reads there; where that isn't enough, the picture under them is softened — a
// little blurred, its tone eased toward the paper or the ink, feathered out so no edge shows — as
// the design's `backing` asks ('soft', the default; 'clear', nothing; 'band', a strip of the
// stamp's paper). A round or oval stamp sets its words centred, where the curve leaves them room.
//
// artLayout() is where the picture sits; the lab's crop uses it too, so dragging the picture and
// the stamp's own crop agree to the point.
//
// Registered into posters.js (MORE_MOTIFS): hidden (the lab lists artworks, not motifs), its own
// screen (the poster screen can't screen a picture), offset only (the paper's relief would emboss
// every edge in it — an engraving's raised lines are the paper shader's, from its print).
//
// The image is lib.art[id] (an SkImage: any size, the crop is in fractions of it) and the effect
// lib.artEffect (compileArtPrint); lib.pxPerPt is how many device pixels a pt is where it'll be
// drawn. Without the image or the effect (tests, CPU tools) it prints a mosaic of the work's own
// colours in its place.

import { BlendMode, BlurStyle, ClipOp, FilterMode, MipmapMode, TileMode } from './enums.js'
import { capHeight, caps, fill, fitSize, hash, rect, ringText, rnd, stroke, type, wavyLines } from './posterKit.js'
import { artwork, creditLine } from './art/library.js'
import { clampCrop, fromOklab, oklab, rgbOf, wholeCrop } from './art/analyse.js'
import { ART_PROCESSES, packArtPrint, prepColour } from './artPrint.js'
import { countryOf, issuerOf, rateOf } from './art/places.js'

const d = (def, min, max, step, label, options) => (options ? { default: def, min, max, step, label, options } : { default: def, min, max, step, label })

export const FRAMES = ['gallery', 'full', 'band', 'place', 'clean']
export const CANCELS = ['none', 'wavy', 'round', 'specimen']
export const CANCEL_INKS = ['#1F1F22', '#A8242C', '#4B3F8F']
/** The processes by index (what a design stores), and the order the lab lists them in. */
export const PROCESS_LABELS = ['Gravure', 'Offset', 'Screen', 'Riso', 'Duotone', 'Engraved', 'One ink']
export const PROCESS_ORDER = [0, 1, 5, 6, 4, 2, 3]

/** The motif's dials. Process, Frame, Plates, Line, Cancel and its ink are choices (their index). */
export const ARTWORK_PARAMS = {
  process: d(0, 0, 6, 1, 'Printed as', PROCESS_LABELS),
  // (on the picture by default: the gallery and band frames put the words on paper, as options)
  frame: d(1, 0, 4, 1, 'Frame', ['Gallery', 'Full', 'Band', 'Place', 'Clean']),
  zoom: d(1, 1, 4, 0.01, 'Zoom'),
  cx: d(0.5, 0, 1, 0.005, 'Across'),
  cy: d(0.5, 0, 1, 0.005, 'Down'),
  sat: d(1.05, 0.4, 1.8, 0.01, 'Colour'),
  contrast: d(1.04, 0.6, 1.6, 0.01, 'Contrast'),
  whiten: d(0.6, 0, 1, 0.01, 'Paper white'),
  warm: d(0, -1, 1, 0.01, 'Warmth'),
  fade: d(0, 0, 1, 0.01, 'Fade'),
  tint: d(0, 0, 1, 0.01, 'Tint'),
  plates: d(0, 0, 1, 1, 'Plates in', ['Its own colours', 'The inks']),
  // a modern stamp's screen: about 160 lines to the inch (an engraving's lines a little wider)
  cell: d(0.45, 0.25, 2, 0.01, 'Screen (pt)'),
  shift: d(0.18, 0, 1, 0.01, 'Out of register (pt)'),
  angle: d(0.5, -1.6, 1.6, 0.05, 'Line angle'),
  under: d(0, 0, 1, 0.01, 'Colour under the lines'),
  line: d(0, 0, 1, 1, 'Frame line', ['None', 'Hairline']),
  age: d(0, 0, 1, 0.01, 'Age'),
  cancel: d(0, 0, 3, 1, 'Cancelled', ['None', 'Wavy lines', 'Date stamp', 'Specimen']),
  cancelInk: d(0, 0, 2, 1, 'Cancel ink', ['Black', 'Red', 'Violet']),
}
// what keeps a stamp the same work (suggestions vary the rest)
export const ART_CROP = ['zoom', 'cx', 'cy']

const val = (P, k, a) => {
  const v = P.params ? P.params[k] : undefined
  if (v !== undefined && v !== null) return v
  if (k === 'whiten' && a && typeof a.whiten === 'number') return a.whiten
  if (k === 'cell' && Math.round((P.params && P.params.process) || 0) === 5) return 0.5
  return ARTWORK_PARAMS[k].default
}
const choice = (P, k, a) => Math.round(val(P, k, a))

// its type's size: the design's own scale, 1 as designed (the sizes are already in its shorter side)
const typeK = (P) => Math.min(1.5, Math.max(0.6, P.typeScale ?? 1))
const hex = (c) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
const L = (h) => oklab(...rgbOf(h))[0]
const chroma = (h) => {
  const [, a, b] = oklab(...rgbOf(h))
  return Math.hypot(a, b)
}
// its hue, degrees (OKLab)
const hue = (h) => {
  const [, a, b] = oklab(...rgbOf(h))
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
}
/** Whether a colour is an orange (or a brown of one): the lab keeps them out of its inks. */
export const isOrange = (h) => chroma(h) > 0.06 && hue(h) > 35 && hue(h) < 80
// warm: the hues that come out yellow or orange in a tone ink
const isWarmHue = (deg) => deg > 35 && deg < 115
const same = (x, y) => String(x || '').toLowerCase() === String(y || '').toLowerCase()
export function contrastRatio(x, y) {
  const lin = (h) => rgbOf(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const Y = (h) => {
    const [r, g, b] = lin(h)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const a = Y(x)
  const b = Y(y)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

// --- inks ---------------------------------------------------------------------------------------
/** A stamp's paper: white, a breath warm. */
export const PAPER = '#FBFAF6'
/** Its black: a warm, deep printing black. */
export const INK_BLACK = '#1D1C1B'
/** Deep inks: an engraving's, a one-ink stamp's, a duotone's shadows. */
export const DEEP_INKS = [
  { name: 'Black', hex: '#1D1C1B' },
  { name: 'Prussian blue', hex: '#1E3A5A' },
  { name: 'Navy', hex: '#1B2A4A' },
  { name: 'Bottle green', hex: '#1E4636' },
  { name: 'Slate', hex: '#2F3B47' },
  { name: 'Burgundy', hex: '#5E1C2A' },
  { name: 'Aubergine', hex: '#3A2440' },
  { name: 'Carmine', hex: '#7A1E2C' },
]
/** A duotone's tone inks: muted, and never yellow. */
export const TONE_INKS = [
  { name: 'Slate', hex: '#7D8794' },
  { name: 'Blue grey', hex: '#6F86A0' },
  { name: 'Sage', hex: '#8A9A82' },
  { name: 'Rose', hex: '#A88A8E' },
  { name: 'Mauve', hex: '#95849C' },
  { name: 'Teal grey', hex: '#6F9693' },
  { name: 'Stone', hex: '#8F8A84' },
]
/** Riso's own spot inks (no oranges, no yellow), and its black. */
export const RISO_INKS = [
  { name: 'Blue', hex: '#0078BF' },
  { name: 'Teal', hex: '#00838A' },
  { name: 'Green', hex: '#00A95C' },
  { name: 'Bright red', hex: '#F15060' },
  { name: 'Fluorescent pink', hex: '#FF48B0' },
  { name: 'Burgundy', hex: '#914E72' },
  { name: 'Federal blue', hex: '#3D5588' },
  { name: 'Purple', hex: '#765BA7' },
]
export const RISO_BLACK = '#2A2A2D'
/** Riso pairs: [the drawing's ink, the colour's]. */
export const RISO_PAIRS = RISO_INKS.map((i) => [RISO_BLACK, i.hex])

// the work's own colour for an ink: its most vivid colour (by how much of it there is) that isn't
// warm — an orange, ochre or olive can't make a good ink here, so a sea's blue wins over a sky's
// ochre — as OKLab (L, chroma, hue°)
function workColour(a) {
  const pal = (a && a.palette) || []
  let best = null
  let score = -1
  for (const p of pal) {
    const [l, x, y] = oklab(...rgbOf(p.hex))
    const c = Math.hypot(x, y)
    const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
    if (c < 0.025 || isWarmHue(h)) continue
    const s = c * Math.sqrt(p.weight + 0.02)
    if (s > score) {
      score = s
      best = { l, c, h }
    }
  }
  return best || { l: 0.5, c: 0, h: 250 }
}
const fromLCh = (l, c, h) => hex(fromOklab(l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)))

// a red that would deepen into brown, turned toward crimson (the reds a printer's ink comes in)
const inkHue = (h) => (h >= 18 && h <= 35 ? 10 : h)
const isRedHue = (h) => h >= 330 || h <= 35

/** A deep ink in the work's own hue: a blue, a green, a violet, a crimson — black where it would
 *  come out brown or olive. */
export function deepInkOf(a) {
  const w = workColour(a)
  if (w.c < 0.03 || isWarmHue(w.h)) return INK_BLACK
  return fromLCh(0.31, Math.min(0.085, Math.max(0.05, w.c * 0.6)), inkHue(w.h))
}
/** A duotone's tone ink from the work: its hue, muted (a rose grey for a red) — a cool slate where
 *  it would go yellow or brown. */
export function toneInkOf(a) {
  const w = workColour(a)
  if (w.c < 0.03 || isWarmHue(w.h)) return '#7D8794'
  if (isRedHue(w.h)) return fromLCh(0.66, 0.035, 355)
  return fromLCh(0.64, Math.min(0.05, Math.max(0.03, w.c * 0.4)), w.h)
}
/** Riso's spot ink nearest the work's own colour (federal blue for a warm work). */
export function risoInkOf(a) {
  const w = workColour(a)
  if (w.c < 0.03 || isWarmHue(w.h)) return '#3D5588'
  let best = RISO_INKS[0].hex
  let bd = Infinity
  for (const i of RISO_INKS) {
    const dh = Math.abs((((hue(i.hex) - w.h) % 360) + 540) % 360 - 180)
    if (dh < bd) {
      bd = dh
      best = i.hex
    }
  }
  return best
}

/** The inks a work starts with: the stamp's paper, a deep ink and a tone from the work, black type. */
export function ownPalette(a) {
  return { ground: PAPER, a: deepInkOf(a), b: toneInkOf(a), type: INK_BLACK }
}

/** Inks that suit a process: what's there already where it fits, the work's own where it doesn't. */
export function inksFor(process, a, pal = {}) {
  const ground = pal.ground || PAPER
  const type = pal.type && L(pal.type) < 0.5 ? pal.type : INK_BLACK
  const deep = (h) => !!h && L(h) < 0.42 && !isOrange(h)
  const toneOk = (h) => !!h && L(h) > 0.45 && L(h) < 0.82 && chroma(h) < 0.11 && !isWarmHue(hue(h))
  if (process === 3) return { ground, type, a: deep(pal.a) ? pal.a : RISO_BLACK, b: RISO_INKS.some((i) => same(i.hex, pal.b)) ? pal.b : risoInkOf(a) }
  if (process === 4) return { ground, type, a: deep(pal.a) && L(pal.a) < 0.34 ? pal.a : INK_BLACK, b: toneOk(pal.b) ? pal.b : toneInkOf(a) }
  return { ground, type, a: deep(pal.a) ? pal.a : deepInkOf(a), b: pal.b && !isOrange(pal.b) ? pal.b : toneInkOf(a) }
}

// --- where things go ----------------------------------------------------------------------------
const FORMATS = { portrait: [50, 62], tall: [44, 64], square: [54, 54], landscape: [66, 48] }

/**
 * Where the picture sits in the poster's panel (0,0)–(u,v), pt: { frame, r: { x, y, w, h },
 * bandTop, edge (how far words keep from perforations printed into), s (its shorter side) }.
 */
export function artLayout(P, u, v) {
  const a = artwork(P.art)
  const round = P.outline === 'circle' || P.outline === 'oval'
  let frame = round ? 'medallion' : FRAMES[choice(P, 'frame', a)] || 'gallery'
  // a stamp that says nothing has no band to say it in
  if (P.text === 'none' && (frame === 'gallery' || frame === 'band')) frame = 'clean'
  const s = Math.min(u, v)
  const hole = (P.perf && P.perf.hole) || 1.5
  const edge = P.margin === 'none' ? hole * (s / 50) * 1.15 + s * 0.02 : 0
  let r
  let bandTop = v
  if (frame === 'gallery') {
    const m = s * 0.06 + edge
    const bh = v * 0.2
    bandTop = v - bh - edge
    r = { x: m, y: m, w: u - 2 * m, h: bandTop - m }
  } else if (frame === 'band') {
    bandTop = v * 0.78
    r = { x: 0, y: 0, w: u, h: bandTop }
  } else r = { x: 0, y: 0, w: u, h: v }
  return { frame, r, bandTop, edge, s }
}

/** The stamp's poster panel for a design, pt: where in its stamp (w × h) the artwork motif draws. */
export function artPanel(P, w, h) {
  const k = Math.min(w, h) / 50
  const m = P.margin === 'none' ? 0 : ((P.perf && P.perf.marginSize) || 3.5) * k
  return { x: m, y: m, w: w - 2 * m, h: h - 2 * m }
}

/** The picture's aspect (w/h) on a design's stamp: the shape its crop is cut to. */
export function artPictureAspect(P, size = 1.08) {
  const f = P.outline === 'circle' ? FORMATS.square : FORMATS[P.format] || FORMATS.portrait
  const panel = artPanel(P, f[0] * size, f[1] * size)
  const { r } = artLayout(P, panel.w, panel.h)
  return r.w / r.h
}

/** The crop that shows all of work `a` (inside its margins) on design P's picture. */
export function wholeOf(a, P) {
  const design = typeof P === 'string' ? { format: P } : P || {}
  return wholeCrop(a, artPictureAspect(design))
}

/** How the work's image (iw × ih px) sits in the picture `r`: its scale and its top-left. */
export function artPlacement(iw, ih, r, P, a) {
  const zoom = Math.max(1, val(P, 'zoom', a))
  const [cx, cy] = clampCrop(val(P, 'cx', a), val(P, 'cy', a), iw / ih, r.w / r.h, zoom)
  const k = Math.max(r.w / iw, r.h / ih) * zoom
  return { k, cx, cy, tx: r.x + r.w / 2 - cx * iw * k, ty: r.y + r.h / 2 - cy * ih * k }
}

/** How an art stamp's own paper prints it (the stamp's material: direction.js stampValues): on a
 *  smooth chalk-surfaced stamp paper (as photogravure and offset stamps are), its ink laid evenly
 *  (few pinholes), the paper the design's own; an engraving's lines raised, as recess ink is. */
export function artStampPaper(design) {
  const process = Math.round((design && design.params && design.params.process) || 0)
  const out = { stock: (design && design.stock) || 'chalk', inkBleed: 0.06, paperColor: (design && design.palette && design.palette.ground) || PAPER }
  out.print = process === 5 ? 'engraved' : 'offset'
  return out
}

/** The design an artwork starts as: all of it, by gravure, its words on the picture. */
export function artTemplate(a) {
  const format = a.format || 'portrait'
  const base = { motif: 'artwork', art: a.id, params: { process: 0, frame: 1, whiten: typeof a.whiten === 'number' ? a.whiten : 0.6 }, palette: ownPalette(a), format, margin: 'white', print: 'offset' }
  return { ...base, params: { ...base.params, ...wholeOf(a, base) } }
}

/** What a stamp can say (the design's `text`): the place and the name, the place, the country, the
 *  value, or nothing at all. */
export const TEXT_MODES = ['sender', 'place', 'country', 'value', 'none']
export const TEXT_LABELS = ['Place & name', 'Place', 'Country', 'Value', 'Nothing']
/** Ways to set words where the picture alone won't carry them (the design's `backing`). */
export const BACKINGS = ['soft', 'clear', 'band']
export const BACKING_LABELS = ['Soft', 'Nothing', 'Band']

/** Its words: the place the sender posted it from (or their country), their name, the postage
 *  there, the work's imprint — as much as its `text` says. */
export function stampWords(P, mail, a) {
  const mode = TEXT_MODES.includes(P.text) ? P.text : 'sender'
  if (mode === 'none') return { place: '', sender: '', value: '', imprint: '' }
  const given = (k) => P[k] !== undefined && P[k] !== null && P[k] !== ''
  const city = given('city') ? P.city : (mail && mail.city) || ''
  const country = countryOf(city) || countryOf(mail && mail.city)
  const place = mode === 'value' ? '' : given('title') ? P.title : mode === 'country' ? issuerOf(country) : city
  return {
    place: caps(place),
    sender: mode === 'sender' ? (given('sender') ? P.sender : (mail && mail.from) || '') : '',
    value: given('value') ? String(P.value) : rateOf(country),
    imprint: P.imprint === false ? '' : given('caption') ? P.caption : a ? creditLine(a) : '',
  }
}

// the work's lightness under a point of the stamp (0 dark … 1 light), from its grid; with
// `which` 'tex', its fine texture there instead
function lightUnder(a, P, r, x, y, which = 'lum') {
  if (!a || !a.grid) return which === 'tex' ? 0 : 0.5
  const ia = a.aspect || 1
  const zoom = Math.max(1, val(P, 'zoom', a))
  const [cx, cy] = clampCrop(val(P, 'cx', a), val(P, 'cy', a), ia, r.width / r.height, zoom)
  const ww = Math.min(1, r.width / r.height / ia) / zoom
  const wh = Math.min(1, ia / (r.width / r.height)) / zoom
  const fx = cx + ((x - r.x) / r.width - 0.5) * ww
  const fy = cy + ((y - r.y) / r.height - 0.5) * wh
  const g = a.grid
  const col = Math.min(g.cols - 1, Math.max(0, Math.floor(fx * g.cols)))
  const row = Math.min(g.rows - 1, Math.max(0, Math.floor(fy * g.rows)))
  const list = which === 'tex' ? g.tex || [] : g.lum
  return list[row * g.cols + col] ?? (which === 'tex' ? 0 : 0.5)
}
// … over a box of it: its mean and spread (between its parts, and within them: fine texture)
function underBox(a, P, r, x, y, w, h) {
  const ls = []
  const ts = []
  for (let i = 0; i <= 3; i++) {
    for (let j = 0; j <= 3; j++) {
      ls.push(lightUnder(a, P, r, x + (w * i) / 3, y + (h * j) / 3))
      ts.push(lightUnder(a, P, r, x + (w * i) / 3, y + (h * j) / 3, 'tex'))
    }
  }
  const m = ls.reduce((s, v) => s + v, 0) / ls.length
  const between = Math.sqrt(ls.reduce((s, v) => s + (v - m) * (v - m), 0) / ls.length)
  const within = ts.reduce((s, v) => s + v, 0) / ts.length
  return { mean: m, spread: Math.hypot(between, within), within }
}

// what the picture will print as there, roughly: a tint, duotone or single ink darkens its lights
function printedLight(P, a, l) {
  const process = choice(P, 'process', a)
  const tint = val(P, 'tint', a)
  if (process >= 3) return Math.min(l, 0.55 + l * 0.4)
  return l * (1 - tint * 0.35)
}

const grey = (l) => {
  const g = Math.round(Math.min(1, Math.max(0, l)) * 255).toString(16).padStart(2, '0')
  return `#${g}${g}${g}`
}

// how far the picture under some words must ease — toward the paper under dark words, toward the
// ink under light ones — for them to read at 4.5 once it's softened (its blur halves what varies
// there): 0 … 0.4 (as little as does)
function easeFor(P, a, box, ink, light, dark) {
  const spread = box.spread * 0.5
  const darkWords = L(ink) < 0.5
  const from = printedLight(P, a, darkWords ? Math.max(0, box.mean - 1.4 * spread) : Math.min(1, box.mean + 1.4 * spread))
  const to = L(darkWords ? light : dark)
  for (let e = 0; e <= 0.4001; e += 0.02) if (contrastRatio(ink, grey(from + (to - from) * e)) >= 4.5) return e
  return 0.4
}

// of some inks, the one that reads best over a passage of the picture (its lightness, give or take
// its spread): { ink, contrast } — its worst contrast there
function readable(P, a, box, inks) {
  const lo = printedLight(P, a, Math.max(0, box.mean - 1.4 * box.spread))
  const hi = printedLight(P, a, Math.min(1, box.mean + 1.4 * box.spread))
  let best = { ink: inks[inks.length - 1], contrast: 0 }
  for (const ink of inks) {
    if (!ink || isOrange(ink)) continue
    const worst = Math.min(contrastRatio(ink, grey(lo)), contrastRatio(ink, grey(hi)))
    if (worst > best.contrast) best = { ink, contrast: worst }
  }
  return best
}

/** A paint that prints work `a` into `r` (a Skia rect; null without its image or the effect). */
export function artPaint(Skia, lib, a, r, P) {
  const image = a && lib.art ? lib.art[a.id] : null
  if (!image || !lib.artEffect) return null
  const pl = artPlacement(image.width(), image.height(), { x: r.x, y: r.y, w: r.width, h: r.height }, P, a)
  const m = Skia.Matrix()
  m.translate(pl.tx, pl.ty)
  m.scale(pl.k, pl.k)
  const shader = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.Linear, m)
  const pal = P.palette
  const keys = (a.palette || []).map((p) => rgbOf(p.hex))
  while (keys.length < 5) keys.push(keys[keys.length - 1] || [1, 1, 1])
  const tone = { src: rgbOf(a.paper || '#FFFFFF'), whiten: val(P, 'whiten', a), sat: val(P, 'sat', a), contrast: val(P, 'contrast', a), warm: val(P, 'warm', a), fade: val(P, 'fade', a), tint: val(P, 'tint', a) }
  let inks
  if (choice(P, 'plates', a) === 1) {
    // the stamp's inks instead of its own: by lightness, lightest the paper, darkest the type
    const order = keys.map((k, i) => [0.299 * k[0] + 0.587 * k[1] + 0.114 * k[2], i]).sort((x, y) => y[0] - x[0])
    const roles = [pal.ground, pal.b, pal.a, pal.type, pal.type]
    inks = new Array(5)
    order.forEach(([, i], rank) => {
      inks[i] = rgbOf(roles[rank])
    })
  } else {
    // its own colours, as screen inks are: pure pigment, a little stronger than the scan's
    const ink = { ...tone, sat: tone.sat * 1.18, contrast: tone.contrast * 1.04, inkA: rgbOf(pal.a) }
    inks = keys.map((k) => prepColour(k, ink))
  }
  const s = val(P, 'shift', a)
  const u = packArtPrint({
    mode: Math.max(0, Math.min(ART_PROCESSES.length - 1, choice(P, 'process', a))),
    paper: rgbOf(pal.ground || PAPER),
    ...tone,
    cell: val(P, 'cell', a),
    shift: [s, -s * 0.6],
    inkA: rgbOf(pal.a),
    inkB: rgbOf(pal.b),
    under: val(P, 'under', a),
    angle: val(P, 'angle', a),
    pxpt: lib.pxPerPt || 4,
    seed: (hash(String(a.id)) % 997) / 13,
    key0: keys[0],
    key1: keys[1],
    key2: keys[2],
    key3: keys[3],
    key4: keys[4],
    ink0: inks[0],
    ink1: inks[1],
    ink2: inks[2],
    ink3: inks[3],
    ink4: inks[4],
  })
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(lib.artEffect.makeShaderWithChildren(u, [shader]))
  return p
}

// no image yet (or no effect): the work's own colours as a mosaic, so a stamp still reads
function mosaic(Skia, c, a, r, P, seed) {
  const cols = (a && a.palette ? a.palette : [{ hex: P.palette.a, weight: 0.5 }, { hex: P.palette.b, weight: 0.5 }]).map((p) => hex(prepColour(rgbOf(p.hex), { sat: 1.2 })))
  const n = 6
  const cw = r.width / n
  const ch = r.height / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const k = (hash(`${seed}:${i}:${j}`) >>> 3) % cols.length
      c.drawRect(rect(Skia, r.x + i * cw - 0.02, r.y + j * ch - 0.02, cw + 0.04, ch + 0.04), fill(Skia, cols[k]))
    }
  }
}

/** Words set to fit `maxW` on at most `maxLines` lines, as big as `o.size` allows: broken between
 *  words (never inside one), smaller only when they must be. Returns { lines, size }. */
export function fitLines(Skia, lib, text, o, maxW, maxLines = 2) {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  if (!words.length) return { lines: [], size: o.size }
  const width = (str, size) => type(Skia, lib, null, str, 0, 0, { ...o, size }).w
  let best = null
  const tryBreaks = (n) => {
    if (n === 1) return [[words.join(' ')]]
    const out = []
    const rec = (start, left, acc) => {
      if (left === 1) {
        out.push([...acc, words.slice(start).join(' ')])
        return
      }
      for (let i = start + 1; i <= words.length - left + 1; i++) rec(i, left - 1, [...acc, words.slice(start, i).join(' ')])
    }
    rec(0, n, [])
    return out
  }
  for (let n = 1; n <= Math.min(maxLines, words.length); n++) {
    for (const lines of tryBreaks(n)) {
      const w = Math.max(...lines.map((l) => width(l, 10)))
      const size = Math.min(o.size, (10 * maxW) / Math.max(0.001, w))
      if (!best || size > best.size * 1.08) best = { lines, size }
    }
  }
  return best
}

// --- what's printed over it -------------------------------------------------------------------
function cancellation(Skia, lib, c, u, v, P, a, mail, edge) {
  const kind = CANCELS[choice(P, 'cancel', a)] || 'none'
  if (kind === 'none') return
  const ink = CANCEL_INKS[choice(P, 'cancelInk', a)] || CANCEL_INKS[0]
  const s = Math.min(u, v)
  const seed = (hash(`${mail?.id || ''}|${P.art}`) % 997) / 31
  c.saveLayer()
  if (kind === 'wavy') {
    c.save()
    c.rotate(-7 + 6 * (rnd(seed, 1, 1) - 0.5), u / 2, v / 2)
    wavyLines(Skia, c, u * 0.18, u * 1.15, v * (0.42 + 0.2 * rnd(seed, 2, 1)), 5, s * 0.07, s * 0.018, ink, s * 0.011)
    c.restore()
  } else if (kind === 'round') {
    // a date stamp ties the stamp to its envelope: struck across its edge, half on it
    const cx = u * (0.86 + 0.1 * rnd(seed, 3, 1))
    const cy = v * (0.7 + 0.18 * rnd(seed, 4, 1))
    const R = s * 0.3
    c.drawCircle(cx, cy, R, stroke(Skia, ink, s * 0.013))
    c.drawCircle(cx, cy, R * 0.68, stroke(Skia, ink, s * 0.008))
    ringText(Skia, lib, c, caps(mail?.city || 'POST'), cx, cy, R * 0.8, 0, 'inter', R * 0.2, ink)
    type(Skia, lib, c, caps(mail?.date || '1 JAN'), cx, cy - R * 0.08, { font: 'inter', size: R * 0.19, weight: 700, color: ink, tracking: 0.04, align: 'center' })
  } else if (kind === 'specimen') {
    c.save()
    c.rotate((-Math.atan2(v, u) * 180) / Math.PI, u / 2, v / 2)
    const o = { font: 'inter', size: s * 0.14, weight: 800, color: ink, tracking: 0.12 }
    o.size = Math.min(o.size, fitSize(Skia, lib, 'SPECIMEN', o, Math.hypot(u, v) * 0.72 - 2 * edge))
    const ch = capHeight(Skia, lib, 'inter', o.size)
    type(Skia, lib, c, 'SPECIMEN', u / 2, v / 2 - ch / 2, { ...o, align: 'center' })
    c.restore()
  }
  // as ink over the picture: a little light where it didn't take
  const take = Skia.Paint()
  take.setColor(Skia.Color([1, 1, 1, 0.32]))
  take.setBlendMode(BlendMode.DstOut)
  c.drawRect(rect(Skia, 0, 0, u, v), take)
  c.restore()
}

// old paper: toned through, and foxed here and there (no vignette: paper yellows all over)
function aged(Skia, c, u, v, amount, seed) {
  if (amount <= 0.001) return
  const tone = Skia.Paint()
  tone.setColor(Skia.Color([0.95, 0.9, 0.8, 0.5 * amount]))
  tone.setBlendMode(BlendMode.Multiply)
  c.drawRect(rect(Skia, 0, 0, u, v), tone)
  const n = Math.round(amount * 30)
  for (let i = 0; i < n; i++) {
    const p = Skia.Paint()
    p.setAntiAlias(true)
    p.setColor(Skia.Color([0.62, 0.48, 0.32, (0.15 + 0.25 * rnd(seed, i, 3)) * amount]))
    p.setBlendMode(BlendMode.Multiply)
    c.drawCircle(rnd(seed, i, 1) * u, rnd(seed, i, 2) * v, 0.15 + 0.6 * rnd(seed, i, 4) ** 2, p)
  }
}

/** The artwork motif: draw(Skia, lib, c, u, v, mail, P) into the panel (0,0)–(u,v), in pt. */
export function artworkMotif(Skia, lib, c, u, v, mail, P) {
  const a = artwork(P.art)
  const pal = P.palette
  const { frame, r: R, bandTop, edge, s } = artLayout(P, u, v)
  const r = rect(Skia, R.x, R.y, R.w, R.h)
  const W = stampWords(P, mail, a)
  const tk = typeK(P)
  const face = P.font || 'inter'
  const weight = P.weight !== undefined ? P.weight : 700
  const dark = pal.type && L(pal.type) < 0.5 ? pal.type : INK_BLACK
  const light = L(pal.ground || PAPER) > 0.85 ? pal.ground || PAPER : PAPER
  const serif = 'instrumentserif'
  const seed = (hash(`${P.art}|${mail?.id || ''}`) % 997) / 31
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, pal.ground || PAPER))
  const paint = artPaint(Skia, lib, a, r, P)
  if (paint) c.drawRect(r, paint)
  else mosaic(Skia, c, a, r, P, `${P.art}|${mail?.id || ''}`)

  // the type, by role: the place in tracked capitals, the sender in italic, the value bold, the
  // imprint tiny
  const placeO = (size, color) => ({ font: face, size, weight: Math.min(weight, 700), color, tracking: 0.12 })
  const senderO = (size, color) => ({ font: serif, size, weight: 400, color, tracking: 0, italic: true })
  const valueO = (size, color) => ({ font: face, size, weight, color, tracking: -0.005 })
  const imprintO = (size, color) => ({ font: face, size, weight: 500, color, tracking: 0.04 })
  // whether type reads on the picture over a box by itself: small type (the place in small
  // capitals, a name in italic) at a strong contrast (4.5, as small type needs) where the picture
  // is calm; big type (the place set big, the value) at 3.2 over a little more going on. (The grid
  // it's judged on is coarse for a close crop, so small type errs toward help.)
  const onPicture = (x, y, w, h, size = 'small') => {
    const box = underBox(a, P, r, x, y, w, h)
    const best = readable(P, a, box, [light, dark])
    const big = size === 'big'
    const plain = best.contrast >= (big ? 3.2 : 4.5) && box.within <= (big ? 0.11 : 0.05) && box.spread <= (big ? 0.18 : 0.09)
    return { ink: best.ink, plain, spread: box.spread }
  }
  const backing = BACKINGS.includes(P.backing) ? P.backing : 'soft'
  // the words are planned first and set last: any softening (or paper) under them goes down before
  // any type, so nothing ever covers a word
  const softs = []
  const sets = []
  const say = (f) => sets.push(f)
  // how a piece of type at (x, y, w × h) is printed: on the picture as it is where it reads; where
  // it wouldn't, on a softened patch of it (or as it is, or on paper — `band` is the caller's to
  // lay), in the ink that needs the least help
  const placeOn = (x, y, w, h, size, unit) => {
    const t = onPicture(x, y, w, h, size)
    if (t.plain) return { ink: t.ink }
    if (backing === 'band') return { ink: dark, band: true }
    const box = underBox(a, P, r, x, y, w, h)
    if (backing === 'clear') return { ink: readable(P, a, box, [light, dark]).ink }
    const eL = easeFor(P, a, box, light, light, dark)
    const eD = easeFor(P, a, box, dark, light, dark)
    const ink = eL + 0.02 < eD ? light : eD + 0.02 < eL ? dark : t.ink
    softs.push({ x, y, w, h, unit, ink, ease: ink === light ? eL : eD })
    return { ink }
  }
  // a softened patch: the picture under the words a little blurred and eased in tone, feathered out
  // so no edge shows — the words read as printed on the picture, not set on a label. (The feathered
  // shape goes into the layer first, as its alpha; the softened picture is drawn into it, SrcIn, and
  // eased, SrcATop — so nothing of it reaches past the feather.)
  const soften = ({ x, y, w, h, unit, ink, ease }) => {
    const blurred = artPaint(Skia, lib, a, r, P)
    if (!blurred) return
    const pad = unit * 0.45
    const fs = unit * 0.5
    const sigma = Math.min(1.1, Math.max(0.25, unit * 0.18))
    blurred.setImageFilter(Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null))
    blurred.setBlendMode(BlendMode.SrcIn)
    const area = rect(Skia, x - pad, y - pad, w + 2 * pad, h + 2 * pad)
    const g = fs * 3 + sigma * 3
    const reach = rect(Skia, x - pad - g, y - pad - g, w + 2 * pad + 2 * g, h + 2 * pad + 2 * g)
    c.save()
    c.clipRect(r, ClipOp.Intersect, true)
    c.clipRect(reach, ClipOp.Intersect, true)
    c.saveLayer()
    const shape = Skia.Paint()
    shape.setAntiAlias(true)
    shape.setColor(Skia.Color([1, 1, 1, 1]))
    shape.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, fs, true))
    c.drawRRect(Skia.RRectXY(area, pad, pad), shape)
    c.drawRect(r, blurred)
    if (ease > 0.004) {
      const tone = Skia.Paint()
      tone.setColor(Skia.Color([...rgbOf(L(ink) < 0.5 ? light : dark), Math.min(0.32, ease)]))
      tone.setBlendMode(BlendMode.SrcATop)
      c.drawRect(reach, tone)
    }
    c.restore()
    c.restore()
  }
  const hairline = () => {
    if (choice(P, 'line', a) !== 1 || frame === 'medallion') return
    // a printed hairline: just outside the inset picture (gallery), or inside the picture's edge
    const o = frame === 'gallery' ? -s * 0.02 : edge + s * 0.035
    c.drawRect(rect(Skia, R.x + o, R.y + o, R.w - 2 * o, R.h - 2 * o), stroke(Skia, frame === 'gallery' ? dark : light, s * 0.0055))
  }
  hairline()
  const hasWords = !!(W.place || W.sender || W.value || W.imprint)

  if (!hasWords) {
    // nothing to say: the picture alone
  } else if (frame === 'gallery' || frame === 'band') {
    // the band under the picture, two rows: the place and the value; the sender and the imprint
    const inBand = frame === 'band'
    const bandInk = inBand ? (pal.a && L(pal.a) < 0.5 && !isOrange(pal.a) ? pal.a : INK_BLACK) : null
    if (inBand) c.drawRect(rect(Skia, 0, bandTop, u, v - bandTop), fill(Skia, bandInk))
    const ink = inBand ? (contrastRatio(light, bandInk) > contrastRatio(dark, bandInk) ? light : dark) : dark
    const m = inBand ? u * 0.07 + edge : s * 0.06 + edge
    const top = bandTop
    const bh = v - edge - top
    // the band's two rows, sized to the design's type scale — and made smaller, all together,
    // where they wouldn't fit the band (no word is ever cut)
    const plan = (k) => {
      const vo = valueO(s * (inBand ? 0.15 : 0.13) * tk * k, ink)
      vo.size = Math.min(vo.size, fitSize(Skia, lib, W.value, vo, (u - 2 * m) * 0.42))
      const vw = W.value ? type(Skia, lib, null, W.value, 0, 0, vo).w : 0
      const vcap = capHeight(Skia, lib, face, vo.size)
      const room = Math.max(4, u - 2 * m - vw - s * 0.06)
      const po = placeO(s * (inBand ? 0.11 : 0.082) * tk * k, ink)
      po.size = Math.min(po.size, fitSize(Skia, lib, W.place, po, room))
      const pcap = capHeight(Skia, lib, face, po.size)
      const so = senderO(s * 0.078 * tk * k, ink)
      if (W.sender) so.size = Math.min(so.size, fitSize(Skia, lib, W.sender, so, room))
      const scap = W.sender ? capHeight(Skia, lib, serif, so.size) : 0
      const gap = W.sender ? s * 0.035 * Math.min(1, k) : 0
      const block = Math.max(W.place ? pcap : 0, W.value ? vcap : 0) + gap + scap
      return { vo, vcap, po, pcap, so, scap, gap, block }
    }
    const limit = bh * 0.84
    let k = 1
    let Q = plan(k)
    for (let i = 0; i < 3 && Q.block > limit; i++) {
      k *= limit / Q.block
      Q = plan(k)
    }
    const { vo, vcap, po, pcap, so, scap, gap, block } = Q
    const y0 = top + (bh - block) / 2
    const row1 = y0 + Math.max(W.place ? pcap : 0, W.value ? vcap : 0)
    if (W.place) type(Skia, lib, c, W.place, m, row1 - pcap, po)
    if (W.value) type(Skia, lib, c, W.value, u - m, row1 - vcap, { ...vo, align: 'right' })
    if (W.sender) type(Skia, lib, c, W.sender, m, row1 + gap, so)
    if (W.imprint) {
      const io = imprintO(s * 0.04 * tk * Math.min(1, k), ink)
      io.size = Math.min(io.size, fitSize(Skia, lib, W.imprint, io, (u - 2 * m) * 0.4))
      type(Skia, lib, c, W.imprint, u - m, row1 + gap + scap - capHeight(Skia, lib, face, io.size), { ...io, align: 'right' })
    }
  } else if (frame === 'medallion') {
    // a round stamp: the value at its top, the place and the sender at its foot, centred where the
    // curve leaves them room
    const chord = (y) => {
      const t = (y - v / 2) / (v / 2)
      return u * Math.sqrt(Math.max(0, 1 - t * t)) * 0.74 - 2 * edge
    }
    const band = (y0, y1) => c.drawRect(rect(Skia, 0, y0, u, y1 - y0), fill(Skia, light))
    if (W.value) {
      const vtop = v * 0.14 + edge
      const vo = valueO(s * 0.12 * tk, dark)
      vo.size = Math.min(vo.size, fitSize(Skia, lib, W.value, vo, chord(vtop + s * 0.07)))
      const vw = type(Skia, lib, null, W.value, 0, 0, vo).w
      const vcap = capHeight(Skia, lib, face, vo.size)
      const pv = placeOn(u / 2 - vw / 2, vtop, vw, vcap, 'big', vcap)
      if (pv.band) band(vtop - s * 0.045, vtop + vcap + s * 0.045)
      say(() => type(Skia, lib, c, W.value, u / 2, vtop, { ...vo, align: 'center', color: pv.ink }))
    }
    if (W.place || W.sender) {
      const py = v * 0.7
      const po = placeO(s * 0.075 * tk, dark)
      if (W.place) po.size = Math.min(po.size, fitSize(Skia, lib, W.place, po, chord(py + s * 0.06)))
      const pcap = W.place ? capHeight(Skia, lib, face, po.size) : 0
      const so = senderO(s * 0.07 * tk, dark)
      const sy = py + (W.place ? pcap + s * 0.035 : 0)
      if (W.sender) so.size = Math.min(so.size, fitSize(Skia, lib, W.sender, so, chord(sy + s * 0.05)))
      const scap = W.sender ? capHeight(Skia, lib, serif, so.size) : 0
      const bw = Math.max(W.place ? type(Skia, lib, null, W.place, 0, 0, po).w : 0, W.sender ? type(Skia, lib, null, W.sender, 0, 0, so).w : 0)
      const bottom = W.sender ? sy + scap : py + pcap
      const pf = placeOn(u / 2 - bw / 2, py, bw, bottom - py, 'small', W.place ? pcap : scap)
      if (pf.band) band(py - s * 0.05, bottom + s * 0.05)
      say(() => {
        if (W.place) type(Skia, lib, c, W.place, u / 2, py, { ...po, align: 'center', color: pf.ink })
        if (W.sender) type(Skia, lib, c, W.sender, u / 2, sy, { ...so, align: 'center', color: pf.ink })
      })
    }
  } else {
    const pad = s * 0.07 + edge
    const maxW = u - 2 * pad
    // the value, in the calmer of the two top corners (Clean and Full), or at the foot (Place)
    const vo = valueO(s * (frame === 'place' ? 0.1 : 0.12) * tk, dark)
    vo.size = Math.min(vo.size, fitSize(Skia, lib, W.value, vo, maxW * 0.45))
    const vw = W.value ? type(Skia, lib, null, W.value, 0, 0, vo).w : 0
    const vcap = W.value ? capHeight(Skia, lib, face, vo.size) : 0
    const io = imprintO(s * 0.04 * tk, dark)
    if (W.imprint) io.size = Math.min(io.size, fitSize(Skia, lib, W.imprint, io, maxW * 0.45))
    const icap = W.imprint ? capHeight(Skia, lib, face, io.size) : 0
    const iw = W.imprint ? Math.min(type(Skia, lib, null, W.imprint, 0, 0, io).w, maxW * 0.45) : 0
    const strip = (y, h) => c.drawRect(rect(Skia, 0, y, u, h), fill(Skia, light))
    const corners = [
      ['tl', pad, pad],
      ['tr', u - pad, pad],
      ['bl', pad, v - pad],
      ['br', u - pad, v - pad],
    ]
    const boxAt = ([k, x, y], w, h) => ({ x: k[1] === 'r' ? x - w : x, y: k[0] === 'b' ? y - h : y, w, h, k })
    const corner = (k) => corners.find((cn) => cn[0] === k)
    // corners by how calm they are, those at the foot (bias < 0) or the top (bias > 0) preferred
    const byCalm = (list, w, h, bias, size = 'small') =>
      list
        .map((cn) => ({ ...boxAt(cn, w, h), size }))
        .map((b) => ({ b, t: onPicture(b.x, b.y, b.w, b.h, b.size) }))
        .sort((x, y) => x.t.spread + (x.b.k[0] === 'b' ? bias : 0) - (y.t.spread + (y.b.k[0] === 'b' ? bias : 0)))
    // the imprint, tiny, in a corner: on the picture, softened if it must be
    const imprintAt = (k) => {
      if (!W.imprint || !k) return
      const ib = boxAt(corner(k), iw, icap)
      const pi = placeOn(ib.x, ib.y, ib.w, ib.h, 'small', icap * 1.3)
      const ink = pi.band ? readable(P, a, underBox(a, P, r, ib.x, ib.y, ib.w, ib.h), [light, dark]).ink : pi.ink
      say(() => type(Skia, lib, c, W.imprint, k[1] === 'r' ? ib.x + ib.w : ib.x, ib.y, { ...io, color: ink, align: k[1] === 'r' ? 'right' : 'left' }))
    }
    const tabFor = (b, w, h) => {
      const px = vo.size * 0.2
      c.drawRect(rect(Skia, b.x - px, b.k[0] === 't' ? 0 : b.y - px, w + 2 * px, b.k[0] === 't' ? b.y + h + px * 1.4 : v - b.y + px), fill(Skia, light))
    }
    if (frame === 'place' && W.place) {
      // the place set big at the calmer end, the name under it; the value and the imprint at the
      // other end
      const to = placeO(s * 0.15 * tk, dark)
      to.tracking = 0.08
      const so = senderO(s * 0.085 * tk, dark)
      const layout = (wmax) => {
        const fit = fitLines(Skia, lib, W.place, to, wmax, 2)
        const tsize = Math.max(fit.size, s * 0.06)
        const tcap = capHeight(Skia, lib, face, tsize)
        const lead = tcap * 1.38
        const sso = { ...so }
        if (W.sender) sso.size = Math.min(so.size, fitSize(Skia, lib, W.sender, so, wmax))
        const scap = W.sender ? capHeight(Skia, lib, serif, sso.size) : 0
        const linesH = tcap + lead * (fit.lines.length - 1)
        const block = linesH + (W.sender ? s * 0.045 + scap : 0)
        const bw = Math.max(...fit.lines.map((l) => type(Skia, lib, null, l, 0, 0, { ...to, size: tsize }).w), W.sender ? type(Skia, lib, null, W.sender, 0, 0, sso).w : 0)
        return { fit, tsize, tcap, lead, sso, scap, linesH, block, bw }
      }
      const setLines = (Lx, x, ty, ink) => Lx.fit.lines.forEach((line, i) => type(Skia, lib, c, line, x, ty + i * Lx.lead, { ...to, size: Lx.tsize, color: ink }))
      const setName = (Lx, x, ty, ink) => W.sender && type(Skia, lib, c, W.sender, x, ty + Lx.linesH + s * 0.045, { ...Lx.sso, color: ink })
      const L0 = layout(maxW)
      const topBox = underBox(a, P, r, pad, pad, maxW, L0.block)
      const footBox = underBox(a, P, r, pad, v - pad - L0.block, maxW, L0.block)
      const atTop = topBox.spread <= footBox.spread * 1.15
      const ty0 = atTop ? pad : v - pad - L0.block
      const fh = Math.max(vcap, icap)
      const fy = atTop ? v - pad - fh : pad
      if (backing === 'band') {
        // as the design asks: on paper where the picture won't carry it (the place big on the
        // picture, its name with the value and imprint on a strip; or everything on one strip)
        const tPlace = onPicture(pad, ty0, maxW, L0.linesH, 'big')
        const sw = W.sender ? type(Skia, lib, null, W.sender, 0, 0, L0.sso).w : 0
        const tName = W.sender ? onPicture(pad, ty0 + L0.linesH + s * 0.045, sw, L0.scap) : { plain: true, ink: tPlace.ink }
        if (tPlace.plain && tName.plain && (!W.sender || tName.ink === tPlace.ink)) {
          say(() => {
            setLines(L0, pad, ty0, tPlace.ink)
            setName(L0, pad, ty0, tPlace.ink)
          })
          const f = onPicture(pad, fy, maxW, fh, 'big')
          if (!f.plain) strip(atTop ? fy - fh * 0.7 : 0, atTop ? v - fy + fh * 0.7 : fy + fh * 1.7)
          const fink = f.plain ? f.ink : dark
          say(() => {
            if (W.value) type(Skia, lib, c, W.value, pad, fy + fh - vcap, { ...vo, color: fink })
            if (W.imprint) type(Skia, lib, c, W.imprint, u - pad, fy + fh - icap, { ...io, color: fink, align: 'right' })
          })
        } else if (tPlace.plain) {
          const ty = atTop ? pad : v - pad - L0.linesH
          say(() => setLines(L0, pad, ty, tPlace.ink))
          const nso = { ...so }
          if (W.sender) nso.size = Math.min(so.size, fitSize(Skia, lib, W.sender, so, Math.max(8, maxW - vw - s * 0.07)))
          const ncap = W.sender ? capHeight(Skia, lib, serif, nso.size) : 0
          const sh = Math.max(vcap, ncap + s * 0.035 + icap)
          const sy = atTop ? v - pad - sh : pad
          const sp = s * 0.05
          strip(atTop ? sy - sp : 0, atTop ? v - sy + sp : sy + sh + sp)
          say(() => {
            if (W.sender) type(Skia, lib, c, W.sender, pad, sy + (sh - ncap) / 2, { ...nso, color: dark })
            if (W.value) type(Skia, lib, c, W.value, u - pad, sy, { ...vo, color: dark, align: 'right' })
            if (W.imprint) type(Skia, lib, c, W.imprint, u - pad, sy + sh - icap, { ...io, color: dark, align: 'right' })
          })
        } else {
          const L1 = layout(Math.max(8, maxW - vw - s * 0.08))
          const sp = s * 0.055
          const ty = v - pad - L1.block
          strip(ty - sp, v - ty + sp)
          say(() => {
            setLines(L1, pad, ty, dark)
            setName(L1, pad, ty, dark)
            if (W.value) type(Skia, lib, c, W.value, u - pad, ty, { ...vo, color: dark, align: 'right' })
            if (W.imprint) type(Skia, lib, c, W.imprint, u - pad, ty + L1.block - icap, { ...io, color: dark, align: 'right' })
          })
        }
      } else {
        // on the picture: the place big, the name small under it (each judged on its own: small
        // type needs calmer ground), then the value and the imprint at the other end
        const pp = placeOn(pad, ty0, L0.bw, L0.linesH, 'big', L0.tcap)
        const nw = W.sender ? type(Skia, lib, null, W.sender, 0, 0, L0.sso).w : 0
        const pn = W.sender ? placeOn(pad, ty0 + L0.linesH + s * 0.045, nw, L0.scap, 'small', L0.scap) : null
        say(() => {
          setLines(L0, pad, ty0, pp.ink)
          if (pn) setName(L0, pad, ty0, pn.ink)
        })
        if (W.value) {
          const pv = placeOn(pad, fy + fh - vcap, vw, vcap, 'big', vcap)
          say(() => type(Skia, lib, c, W.value, pad, fy + fh - vcap, { ...vo, color: pv.ink }))
        }
        if (W.imprint) {
          const pi = placeOn(u - pad - iw, fy + fh - icap, iw, icap, 'small', icap * 1.3)
          say(() => type(Skia, lib, c, W.imprint, u - pad, fy + fh - icap, { ...io, color: pi.ink, align: 'right' }))
        }
      }
    } else if (frame === 'full') {
      // the place and the name in the calmest corner (the foot preferred), the value in the calmest
      // corner left (the top preferred), the imprint in a corner neither took
      const po = placeO(s * 0.08 * tk, dark)
      const so = senderO(s * 0.075 * tk, dark)
      const fitWords = (wmax) => {
        if (W.place) po.size = Math.min(s * 0.08 * tk, fitSize(Skia, lib, W.place, { ...po, size: s * 0.08 * tk }, wmax))
        if (W.sender) so.size = Math.min(s * 0.075 * tk, fitSize(Skia, lib, W.sender, { ...so, size: s * 0.075 * tk }, wmax))
      }
      fitWords(maxW * 0.62)
      const metrics = () => {
        const pcap = W.place ? capHeight(Skia, lib, face, po.size) : 0
        const scap = W.sender ? capHeight(Skia, lib, serif, so.size) : 0
        const gap = W.place && W.sender ? s * 0.035 : 0
        const bw = Math.max(W.place ? type(Skia, lib, null, W.place, 0, 0, po).w : 0, W.sender ? type(Skia, lib, null, W.sender, 0, 0, so).w : 0)
        return { pcap, scap, gap, block: pcap + gap + scap, bw }
      }
      let M = metrics()
      const setWords = (x, y, ink, align) => {
        if (W.place) type(Skia, lib, c, W.place, x, y, { ...po, color: ink, align })
        if (W.sender) type(Skia, lib, c, W.sender, x, y + M.pcap + M.gap, { ...so, color: ink, align })
      }
      const hasLine = !!(W.place || W.sender)
      const wopts = hasLine ? byCalm(corners, M.bw, M.block, -0.02) : []
      const wplain = wopts.find((o) => o.t.plain)
      if (backing === 'band' && hasLine && !wplain) {
        // as the design asks: one strip of paper along the foot holding all the words
        fitWords(Math.max(8, maxW - vw - s * 0.07))
        M = metrics()
        const ty = v - pad - Math.max(M.block, vcap)
        strip(ty - s * 0.05, v - ty + s * 0.05)
        say(() => {
          setWords(pad, ty, dark, 'left')
          if (W.value) type(Skia, lib, c, W.value, u - pad, ty, { ...vo, color: dark, align: 'right' })
          if (W.imprint) type(Skia, lib, c, W.imprint, u - pad, ty + Math.max(M.block, vcap) - icap, { ...io, color: dark, align: 'right' })
        })
      } else {
        const wb = hasLine ? (wplain || wopts[0]).b : null
        if (wb) {
          const pw = placeOn(wb.x, wb.y, wb.w, wb.h, 'small', M.pcap || M.scap)
          const x = wb.k[1] === 'r' ? wb.x + wb.w : wb.x
          say(() => setWords(x, wb.y, pw.ink, wb.k[1] === 'r' ? 'right' : 'left'))
        }
        let vk = ''
        if (W.value) {
          const vb = byCalm(corners.filter((cn) => !wb || cn[0] !== wb.k), vw, vcap, 0.015, 'big')[0]
          vk = vb.b.k
          const pv = placeOn(vb.b.x, vb.b.y, vw, vcap, 'big', vcap)
          if (pv.band) tabFor(vb.b, vw, vcap)
          say(() => type(Skia, lib, c, W.value, vb.b.x, vb.b.y, { ...vo, color: pv.ink }))
        }
        const taken = new Set([wb ? wb.k : '', vk])
        imprintAt(['br', 'bl', 'tr', 'tl'].find((k) => !taken.has(k)))
      }
    } else {
      // Clean (and Place with no place to set): the value and, small under it, the place (a stamp
      // always says where it's from), as one block in the calmest corner; the imprint in a foot
      // corner it didn't take
      const co = placeO(s * 0.055 * tk, dark)
      const hasPlace = !!W.place
      if (hasPlace) co.size = Math.min(co.size, fitSize(Skia, lib, W.place, co, maxW * 0.5))
      const cw = hasPlace ? type(Skia, lib, null, W.place, 0, 0, co).w : 0
      const ccap = hasPlace ? capHeight(Skia, lib, face, co.size) : 0
      const cgap = hasPlace && W.value ? s * 0.055 : 0
      const tw = Math.max(vw, cw)
      const th = vcap + cgap + ccap
      let vk = ''
      if (W.value || hasPlace) {
        const vb = byCalm(corners, tw, th, 0.015)[0]
        vk = vb.b.k
        const pv = placeOn(vb.b.x, vb.b.y, tw, th, W.value ? 'big' : 'small', vcap || ccap)
        if (pv.band) tabFor(vb.b, tw, th)
        const align = vb.b.k[1] === 'r' ? 'right' : 'left'
        const x = align === 'right' ? vb.b.x + tw : vb.b.x
        say(() => {
          if (W.value) type(Skia, lib, c, W.value, x, vb.b.y, { ...vo, color: pv.ink, align })
          if (hasPlace) type(Skia, lib, c, W.place, x, vb.b.y + vcap + cgap, { ...co, color: pv.ink, align })
        })
      }
      imprintAt(vk === 'br' ? 'bl' : 'br')
    }
  }
  // the softening first, then every word over it
  for (const p of softs) soften(p)
  for (const f of sets) f()
  aged(Skia, c, u, v, val(P, 'age', a), seed)
  cancellation(Skia, lib, c, u, v, P, a, mail, edge)
}

export const ARTWORK_MOTIF = {
  label: 'Artwork',
  hidden: true,
  ownScreen: true,
  prints: ['offset'],
  palettes: [
    { ground: PAPER, a: '#1E3A5A', b: '#7D8794', type: INK_BLACK },
    { ground: PAPER, a: '#1E4636', b: '#8A9A82', type: INK_BLACK },
    { ground: PAPER, a: INK_BLACK, b: '#A88A8E', type: INK_BLACK },
  ],
  params: ARTWORK_PARAMS,
  draw: artworkMotif,
}

export { ART_PROCESSES }
