// The envelope: real layers of paper, drawn with the same paper shader as the letters.
//
// A diamond envelope is one die-cut sheet: the front panel (the address side) with four flaps
// hanging off its edges. The two side flaps fold onto the back, the bottom flap is glued over
// them — together the pocket — and the top flap closes it. So an open top flap lies in the
// front panel's plane, behind the letter, and a letter slides out between the inside of the
// front panel and the pocket.
//
// Each piece is its own piece of the envelope's stock. A translucent stock (glassine, vellum)
// frosts whatever lies under it — a letter behind one layer is soft, behind two softer — and
// its overlaps are denser; opaque stocks get the soft shadow a flap's edge casts. Every cut
// edge catches a hairline of light.
//
// The pieces draw on their own (drawEnvelopeInner, Pocket, Flap, FlapInside) because the app
// animates them: the flap swings open on its fold, the letter slides out of the pocket.
// drawEnvelopeBack composes them for a still.
//
// What's printed or pressed on the back: a blind emboss or deboss (the sender's monogram or
// name) as its own relief layer, softened like a die's edge; a band printed inside the flap's
// cut edge; and rubber backstamps struck across the flap's point, so part of each one goes
// with the flap when it opens.

import { BlendMode, ClipOp, PaintStyle, PathOp, TextAlign, TileMode } from './enums.js'
import { textStyle } from './fonts.js'
import { FINISHES, PAPERS, hexRGB, materialValues, resolve } from './direction.js'
import { postmark } from './stamps.js'

export const ENVELOPE = { w: 360, h: 172 }

export const FLAPS = { euro: 'Pointed', rounded: 'Rounded', straight: 'Commercial', square: 'Wallet' }
export const MONOGRAMS = { none: 'None', initials: 'Initials', name: 'Sender’s name' }
export const RELIEFS = { deboss: 'Debossed', emboss: 'Embossed', print: 'Printed', foil: 'Foil' }

export const ENVELOPE_DEFAULT = {
  enabled: false,
  stock: 'colour',
  color: '#D6EBD6',
  opacity: 1,
  haze: 1, // how much a translucent stock softens what's under it
  formation: 0.1,
  tooth: 0.08,
  crinkle: 0,
  foxing: 0,
  flap: 'euro',
  trim: '#C8342B',
  trimWidth: 0,
  gum: 0.3,
  lined: false,
  liner: '#E9E4DA',
  monogram: 'initials',
  relief: 'emboss',
  depth: 0.9,
  backPrint: false,
  postmarks: false,
  // its own treatment: finish ('auto' is the stock's own: calendered glassine and vellum
  // gloss softly, the rest are uncoated), how its address is printed, its ink, its age
  finish: 'auto',
  sheen: 0.1,
  metal: '#C9A54A',
  print: 'print',
  ink: '',
  foil: '',
  age: 0,
}

export function resolveEnvelope(direction) {
  return { ...ENVELOPE_DEFAULT, ...(direction?.envelope || {}) }
}

// a colour moved the way `sample` sits relative to `base` (a recipe's fibre against its paper),
// so a recoloured stock keeps its own fibres and specks in its new colour
const relativeHex = (target, base, sample) => {
  const t = hexRGB(target)
  const b = hexRGB(base)
  const s = hexRGB(sample)
  return '#' + t.map((c, i) => Math.round(Math.min(1, Math.max(0, c * (b[i] > 0.02 ? s[i] / b[i] : 1))) * 255).toString(16).padStart(2, '0')).join('')
}

const scaleHex = (hex, k) =>
  '#' +
  hexRGB(hex)
    .map((c) => Math.round(Math.min(1, Math.max(0, c * k)) * 255).toString(16).padStart(2, '0'))
    .join('')

/** Envelope print processes for its address (the letter's own ink styles). */
export const ENVELOPE_FINISHES = { auto: 'The stock’s own', matte: 'Uncoated', silk: 'Silk coated', gloss: 'Gloss coated', metallic: 'Metallic (mica)', pearl: 'Pearlescent' }

/**
 * The envelope's stock as material values: the direction with its paper, finish and ink
 * swapped for the envelope's own. part: 'face' (the address side), 'back' (the flaps: their
 * bands and backstamps are flat prints, a foil monogram is foil) or 'liner' (the tissue
 * glued inside the flap).
 */
export function envelopeValues(direction, w = ENVELOPE.w, h = ENVELOPE.h, part = 'face') {
  const d = resolve(direction)
  const e = resolveEnvelope(direction)
  const { label, ...recipe } = PAPERS[e.stock] || PAPERS.colour
  void label
  const paper =
    part === 'liner'
      ? { ...PAPERS.bond, kind: 'liner', color: e.liner, fibre: scaleHex(e.liner, 0.94), fleck: scaleHex(e.liner, 0.7), opacity: 1, formation: 0.34, tooth: 0.05, grain: 0.16, fibres: 0.14, fibreLength: 2.2, flecks: 0.02, foxing: e.foxing * 0.4 }
      : { ...recipe, kind: e.stock, color: e.color, fibre: relativeHex(e.color, recipe.color, recipe.fibre), fleck: relativeHex(e.color, recipe.color, recipe.fleck), opacity: e.opacity, formation: e.formation, tooth: e.tooth, crinkle: e.crinkle, foxing: e.foxing, age: e.age ?? 0 }
  // its address is printed its own way; the back's bands and backstamps are flat prints, and
  // a foil monogram is foil. The address is what's read on the shelf: it never bleeds much.
  const style = part === 'face' ? e.print || 'print' : e.relief === 'foil' ? 'foil' : 'print'
  const type = { ...d.type, style, bleed: part === 'face' ? Math.min(0.3, d.type.bleed) : Math.max(0.3, d.type.bleed), foil: e.foil || d.type.foil }
  const own = e.finish && e.finish !== 'auto' && FINISHES[e.finish]
  const finish = own ? { kind: e.finish, ...FINISHES[e.finish], sheen: e.sheen ?? FINISHES[e.finish].sheen, metal: e.metal || d.finish.metal } : { kind: 'matte', ...FINISHES.matte, metal: d.finish.metal }
  const v = materialValues({ ...d, paper, type, finish }, w, h)
  // 'auto': glassine and vellum are calendered smooth, a soft gloss; the rest uncoated
  const glossy = !own && part !== 'liner' && recipe.sheen !== undefined
  return {
    ...v,
    deckle: 0,
    sheen: glossy ? Math.max(v.sheen, recipe.sheen) : v.sheen,
    rough: glossy ? Math.min(v.rough, recipe.roughness) : v.rough,
    finish: glossy && v.finish === 0 ? 1 : v.finish,
    reliefDepth: part === 'liner' ? 0 : e.relief === 'deboss' ? -e.depth : e.relief === 'emboss' ? e.depth : 0,
    reliefDie: 1,
    // round its letter: its edges roll over where the paper turns (the liner lies flat inside)
    pillow: part === 'liner' ? 0 : 3.2,
  }
}

// --- geometry -------------------------------------------------------------------------------

// A piece's outline, corners rounded by `round` (a fraction of each edge). Every piece lists its
// fold first (pts[0] → pts[1]); `closed` false gives only its cut edges, pts[1] round to pts[0].
function outline(Skia, pts, round, closed, into = null) {
  const b = into || Skia.PathBuilder.Make()
  const n = pts.length
  const lerp = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]
  const seq = []
  if (closed) for (let i = 0; i < n; i++) seq.push(i)
  else {
    for (let i = 1; i < n; i++) seq.push(i)
    seq.push(0)
  }
  for (let j = 0; j < seq.length; j++) {
    const i = seq[j]
    const cur = pts[i]
    const r = round[i] || 0
    const end = !closed && (j === 0 || j === seq.length - 1)
    if (r > 0 && !end) {
      const a = lerp(cur, pts[(i + n - 1) % n], r)
      const c = lerp(cur, pts[(i + 1) % n], r)
      if (j === 0) b.moveTo(a[0], a[1])
      else b.lineTo(a[0], a[1])
      b.quadTo(cur[0], cur[1], c[0], c[1])
    } else if (j === 0) b.moveTo(cur[0], cur[1])
    else b.lineTo(cur[0], cur[1])
  }
  if (closed) b.close()
  return into ? null : b.build()
}

/** How far a flap of this style reaches from its fold (pt): open, how far it stands up. */
export function flapTip(style, h) {
  return flapPoints(style, 1, h).tip
}

function flapPoints(style, w, h) {
  if (style === 'square') return { pts: [[0, 0], [w, 0], [w, h * 0.42], [0, h * 0.42]], round: [0, 0, 0.08, 0.08], tip: h * 0.42 }
  if (style === 'straight') return { pts: [[0, 0], [w, 0], [w * 0.86, h * 0.34], [w * 0.14, h * 0.34]], round: [0, 0, 0.2, 0.2], tip: h * 0.34 }
  if (style === 'rounded') return { pts: [[0, 0], [w, 0], [w * 0.62, h * 0.56], [w * 0.38, h * 0.56]], round: [0, 0, 0.55, 0.55], tip: h * 0.56 }
  return { pts: [[0, 0], [w, 0], [w / 2, h * 0.64]], round: [0, 0, 0.16], tip: h * 0.64 }
}

/** pt: the envelope's corners are cut round — paper, not tile (its flaps follow them). */
export const ENVELOPE_CORNER = 4.5

/** The envelope's pieces, in its own points (y down; the pocket opens at the top, y = 0). The
 *  body is a rounded rectangle and every flap is cut to it, so a flap's outer corners are the
 *  envelope's own (open, the top flap's two stand mirrored above the fold, as a die-cut's do). */
export function envelopeShapes(Skia, style, w, h, corner = ENVELOPE_CORNER) {
  const top = flapPoints(style, w, h)
  const left = { pts: [[0, h], [0, 0], [w * 0.53, h * 0.5]], round: [0, 0, 0.12] }
  const right = { pts: [[w, 0], [w, h], [w * 0.47, h * 0.5]], round: [0, 0, 0.12] }
  const bottom = { pts: [[w, h], [0, h], [w / 2, h * 0.4]], round: [0, 0, 0.16] }
  const body = Skia.PathBuilder.Make().addRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), corner, corner)).build()
  const cut = (path) => Skia.Path.MakeFromOp(path, body, PathOp.Intersect) || path
  const pocket = Skia.PathBuilder.Make()
  for (const f of [left, right, bottom]) outline(Skia, f.pts, f.round, true, pocket)
  return {
    top: cut(outline(Skia, top.pts, top.round, true)),
    topEdge: outline(Skia, top.pts, top.round, false),
    left: cut(outline(Skia, left.pts, left.round, true)),
    leftEdge: outline(Skia, left.pts, left.round, false),
    right: cut(outline(Skia, right.pts, right.round, true)),
    rightEdge: outline(Skia, right.pts, right.round, false),
    bottom: cut(outline(Skia, bottom.pts, bottom.round, true)),
    bottomEdge: outline(Skia, bottom.pts, bottom.round, false),
    pocket: cut(pocket.build()), // the three pocket flaps as one region
    body,
    corner,
    tip: top.tip,
  }
}

// --- layers: what's printed or pressed on the back --------------------------------------------

function para(Skia, lib, text, font, o) {
  const b = Skia.ParagraphBuilder.Make({ textAlign: o.align ?? TextAlign.Center, maxLines: o.maxLines ?? 1 }, lib.kit.provider)
  b.pushStyle(textStyle(Skia, font, o))
  b.addText(o.upper ? text.toUpperCase() : text)
  b.pop()
  const p = b.build()
  p.layout(o.width)
  return p
}

const rgba = (hex, a) => hexRGB(hex).concat([a])

// A rubber stamp, struck across the flap's edge: what lands on the flap goes into the flap's
// ink, the rest into the pocket's. A rubber stamp never inks evenly: a noise mask thins it.
function strike(Skia, flapInk, pocketInk, flapShape, bounds, seed, draw) {
  for (const [c, op] of [
    [flapInk, ClipOp.Intersect],
    [pocketInk, ClipOp.Difference],
  ]) {
    c.save()
    c.clipPath(flapShape, op, true)
    c.saveLayer(undefined, bounds)
    draw(c)
    const m = Skia.Paint()
    m.setShader(Skia.Shader.MakeFractalNoise(0.13, 0.13, 3, seed, 0, 0))
    m.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4.4, -1.35]))
    m.setBlendMode(BlendMode.DstIn)
    c.drawRect(bounds, m)
    c.restore()
    c.restore()
  }
}

function backstamps(Skia, lib, flapInk, pocketInk, shapes, mail, d, w, h) {
  const font = d.type.body
  // the receiving office's date stamp, over the flap's point
  const cx = w * 0.5 + 42
  const cy = Math.min(h - 26, shapes.tip + 2)
  const violet = [0.43, 0.39, 0.59, 1] // ink tints are opaque (layers.js inkTint)
  strike(Skia, flapInk, pocketInk, shapes.top, Skia.XYWHRect(cx - 24, cy - 24, 48, 48), 3.1 + mail.id.length, (c) => {
    c.save()
    c.rotate(-14, cx, cy)
    postmark(Skia, lib, c, mail, cx, cy, violet, font, false)
    c.restore()
  })
  // a boxed line stamp on the pocket
  const bx = 30
  const by = h - 46
  const red = [0.7, 0.33, 0.31, 1]
  strike(Skia, flapInk, pocketInk, shapes.top, Skia.XYWHRect(bx - 6, by - 10, 104, 44), 7.7 + mail.id.length, (c) => {
    c.save()
    c.rotate(4, bx + 46, by + 12)
    const p = Skia.Paint()
    p.setAntiAlias(true)
    p.setStyle(PaintStyle.Stroke)
    p.setStrokeWidth(1)
    p.setColor(Skia.Color(red))
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(bx, by, 92, 24), 2, 2), p)
    const a = para(Skia, lib, 'Received', font, { size: 8.5, weight: 700, color: red, width: 92, upper: true, tracking: 0.22 })
    a.paint(c, bx, by + 3)
    const b = para(Skia, lib, `${mail.date || ''} · ${mail.time || ''}`, font, { size: 6.4, weight: 600, color: red, width: 92, upper: true, tracking: 0.12 })
    b.paint(c, bx, by + 13.5)
    c.restore()
  })
}

/**
 * The back's layers, w × h, recorded as pictures: `emboss` (the monogram's height, softened
 * like a die), `ink` (on the top flap: a printed monogram, the trim band, its share of the
 * backstamps) and `pocketInk` (the backstamps' share on the pocket).
 */
export function recordEnvelopeBack(Skia, lib, mail, direction, w, h) {
  const d = resolve(direction)
  const e = resolveEnvelope(direction)
  const shapes = envelopeShapes(Skia, e.flap, w, h)
  const start = () => {
    const r = Skia.PictureRecorder()
    return [r, r.beginRecording(Skia.XYWHRect(0, 0, w, h))]
  }
  const [embRec, emb] = start()
  const [inkRec, ink] = start()
  const [pocRec, poc] = start()
  if (e.trimWidth > 0) {
    // a band printed just inside the flap's cut edge (the red "M" of an old French envelope)
    ink.save()
    ink.clipPath(shapes.top, ClipOp.Intersect, true)
    const t = Skia.Paint()
    t.setAntiAlias(true)
    t.setStyle(PaintStyle.Stroke)
    t.setStrokeWidth(e.trimWidth * 2)
    t.setColor(Skia.Color(e.trim))
    ink.drawPath(shapes.topEdge, t)
    ink.restore()
  }
  if (e.monogram !== 'none') {
    const initials = (mail.from.split(/[\s-]+/).map((w) => (w.match(/\p{L}/u) || [''])[0]).join('').slice(0, 2) || '')
    const text = e.monogram === 'initials' ? initials : mail.from
    const size = e.monogram === 'initials' ? 26 : 15
    const pressed = e.relief === 'deboss' || e.relief === 'emboss'
    const p = para(Skia, lib, text, d.type.face, { size, weight: 600, color: pressed ? '#000000' : d.type.ink, width: w, upper: e.monogram === 'name', tracking: e.monogram === 'name' ? 0.14 : 0.02 })
    const y = shapes.tip * 0.5 - p.getHeight() / 2
    if (pressed) {
      // a die's shoulder is rounded, not cut: soften the monogram's edge by a fraction of a point
      // (the shader shapes it into a flat top and a short rounded slope)
      const soft = Skia.Paint()
      soft.setImageFilter(Skia.ImageFilter.MakeBlur(0.45, 0.45, TileMode.Decal, null))
      emb.saveLayer(soft)
      p.paint(emb, 0, y)
      emb.restore()
    } else p.paint(ink, 0, y)
  }
  if (e.backPrint) {
    const p = para(Skia, lib, mail.from, d.type.face, { size: 7, weight: 500, color: d.type.ink, width: w, upper: true, tracking: 0.16 })
    p.paint(ink, 0, shapes.tip * 0.16)
  }
  if (e.postmarks) backstamps(Skia, lib, ink, poc, shapes, mail, d, w, h)
  return { emboss: embRec.finishRecordingAsPicture(), ink: inkRec.finishRecordingAsPicture(), pocketInk: pocRec.finishRecordingAsPicture(), shapes }
}

// --- drawing ----------------------------------------------------------------------------------

const translucentOf = (e) => e.opacity < 0.97

// Where the light comes from, in the envelope's own plane: a unit vector toward it (the same
// light the paper shader is lit by, direction.js lightDir), and how high it stands. Every shadow
// falls away from it and every edge facing it catches it, so the whole envelope is lit as one.
function lightIn(direction, flipY = false) {
  const l = resolve(direction).light
  const az = (l.angle * Math.PI) / 180
  // an edge catches light as brightly as its stock is light: a dark stock's edge only a little
  const [r, g, b] = hexRGB(resolveEnvelope(direction).color || '#FFFFFF')
  const glow = 0.3 + 0.7 * (0.2126 * r + 0.7152 * g + 0.0722 * b)
  return { x: Math.cos(az), y: (flipY ? 1 : -1) * Math.sin(az), height: l.height, glow }
}

// a shadow's offset: away from the light, longer the lower the light
const awayBy = (L, k) => {
  const long = Math.min(1.6, Math.max(0.6, 1 / Math.tan((Math.max(12, L.height) * Math.PI) / 180)))
  return [-L.x * k * long, -L.y * k * long]
}

function softShadow(Skia, c, path, dx, dy, blur, alpha) {
  if (alpha <= 0) return
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color([0, 0, 0, alpha]))
  p.setImageFilter(Skia.ImageFilter.MakeBlur(blur, blur, TileMode.Decal, null))
  c.save()
  c.translate(dx, dy)
  c.drawPath(path, p)
  c.restore()
}

/** pt a translucent stock blurs what's under one layer of it, at haze 1. Its fibres scatter the
 *  light that comes through, so a letter inside reads as soft grey lines and its headline as a
 *  shape, never as print you could read. */
export const FROST_PT = 2.4

/** How far (pt) a translucent stock blurs what's under one layer of it. The blur is the paper's
 *  scatter, not its opacity: a denser sheet lets less through, but no sharper (`haze` is the
 *  studio's "Blur behind it", a multiple of it). */
export function frostSigma(e) {
  return FROST_PT * (e.haze ?? 1)
}

/** Translucent stock diffuses what's under it: blur what's already drawn inside `path`. */
export function frost(Skia, c, path, e) {
  const sigma = frostSigma(e)
  if (sigma < 0.05) return
  c.save()
  c.clipPath(path, ClipOp.Intersect, true)
  c.saveLayer(undefined, null, Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null))
  c.restore()
  c.restore()
}

// a band just inside a piece, along the edges that face (dx, dy) away: the piece, less itself
// moved by (dx, dy)
function band(Skia, c, shape, dx, dy, rgba, blur = 0) {
  c.save()
  c.clipPath(shape, ClipOp.Intersect, true)
  c.translate(dx, dy)
  c.clipPath(shape, ClipOp.Difference, true)
  c.translate(-dx, -dy)
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(rgba))
  if (blur > 0) p.setImageFilter(Skia.ImageFilter.MakeBlur(blur, blur, TileMode.Decal, null))
  c.drawPath(shape, p)
  c.restore()
}

// A cut edge, lit from one side: the edges facing the light catch a hairline of it, those facing
// away are a shade darker, their own edge in its shadow. (A translucent edge is denser, so it
// reads a little brighter all round.)
function cutEdge(Skia, c, shape, edge, translucent, L) {
  band(Skia, c, shape, -L.x * 0.55, -L.y * 0.55, [1, 1, 1, (translucent ? 0.2 : 0.15) * L.glow])
  band(Skia, c, shape, L.x * 0.7, L.y * 0.7, [0, 0, 0, translucent ? 0.04 : 0.075])
  if (translucent) {
    const p = Skia.Paint()
    p.setAntiAlias(true)
    p.setStyle(PaintStyle.Stroke)
    p.setStrokeWidth(0.6)
    p.setColor(Skia.Color([1, 1, 1, 0.1]))
    c.drawPath(edge, p)
  }
}

// a strip of gum where the bottom flap is glued over a side flap: darker, glossier, uneven
function gum(Skia, c, from, to, width, amount) {
  if (amount <= 0) return
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setStyle(PaintStyle.Stroke)
  p.setStrokeWidth(width)
  p.setColor(Skia.Color([0.35, 0.28, 0.18, 0.12 * amount]))
  p.setImageFilter(Skia.ImageFilter.MakeBlur(1.2, 1.2, TileMode.Decal, null))
  const b = Skia.PathBuilder.Make()
  b.moveTo(from[0], from[1])
  b.lineTo(to[0], to[1])
  c.drawPath(b.build(), p)
}

// the envelope's folded outer edges, rounded where the paper turns: the ones toward the light
// catch a soft line of it, the far ones roll away into shade (a translucent fold is two layers,
// so it reads brighter)
function folds(Skia, c, shapes, e, L) {
  const tr = translucentOf(e)
  band(Skia, c, shapes.body, -L.x * 1.1, -L.y * 1.1, [1, 1, 1, (tr ? 0.16 : 0.1) * L.glow], 0.35)
  band(Skia, c, shapes.body, L.x * 1.3, L.y * 1.3, [0, 0, 0, tr ? 0.05 : 0.09], 0.45)
  if (tr) {
    const p = Skia.Paint()
    p.setAntiAlias(true)
    p.setStyle(PaintStyle.Stroke)
    p.setStrokeWidth(1)
    p.setColor(Skia.Color([1, 1, 1, 0.12]))
    c.drawPath(shapes.body, p)
  }
}

/**
 * `o.paper(layer, seed)` returns a paint of the envelope's stock for a layer: 'face' (the
 * address side), 'front' (its inside), 'side', 'bottom', 'top' (the flap's outside), 'inside'
 * (the flap's inside), 'liner'.
 */

/** The inside of the front panel: the back wall of the pocket, behind the letter. */
export function drawEnvelopeInner(Skia, c, shapes, direction, o) {
  const e = resolveEnvelope(direction)
  c.drawPath(shapes.body, o.paper(e.lined && !translucentOf(e) ? 'liner' : 'front', 0.13))
}

/** The pocket: the side flaps and the bottom flap glued over them. */
export function drawEnvelopePocket(Skia, c, shapes, direction, w, h, o) {
  const e = resolveEnvelope(direction)
  const tr = translucentOf(e)
  const sh = tr ? 0.4 : 1
  const L = lightIn(direction)
  // each flap lies on the layer under it and casts a soft shadow on it, away from the light
  const [dx, dy] = awayBy(L, 0.9)
  const pieces = [
    [shapes.left, shapes.leftEdge, 'side', 0.29, 1.4, 0.11],
    [shapes.right, shapes.rightEdge, 'side', 0.47, 1.4, 0.11],
    [shapes.bottom, shapes.bottomEdge, 'bottom', 0.61, 1.6, 0.13],
  ]
  for (const [shape, edge, layer, seed, blur, a] of pieces) {
    softShadow(Skia, c, shape, dx, dy, blur, a * sh)
    if (tr) frost(Skia, c, shape, e)
    c.drawPath(shape, o.paper(layer, seed))
    cutEdge(Skia, c, shape, edge, tr, L)
  }
  gum(Skia, c, [6, h - 4], [w / 2 - 10, h * 0.45], 7, e.gum)
  gum(Skia, c, [w - 6, h - 4], [w / 2 + 10, h * 0.45], 7, e.gum)
}

/** The soft shadow the closed flap's edge casts on the pocket, away from the light. */
export function drawEnvelopeFlapShadow(Skia, c, shapes, direction) {
  const [dx, dy] = awayBy(lightIn(direction), 1.15)
  softShadow(Skia, c, shapes.top, dx, dy, 1.8, translucentOf(resolveEnvelope(direction)) ? 0.06 : 0.16)
}

/**
 * The top flap closed over the pocket, its outside up. The app draws the flap on its own as it
 * swings (o.shadow and o.frost false: it adds those itself, where the flap is).
 */
export function drawEnvelopeFlap(Skia, c, shapes, direction, o) {
  const e = resolveEnvelope(direction)
  const tr = translucentOf(e)
  if (o.shadow !== false) drawEnvelopeFlapShadow(Skia, c, shapes, direction)
  if (tr && o.frost !== false) frost(Skia, c, shapes.top, e)
  c.drawPath(shapes.top, o.paper('top', 0.83))
  cutEdge(Skia, c, shapes.top, shapes.topEdge, tr, lightIn(direction))
}

/** The top flap's inside, in the flap's own points (y down from its fold). */
export function drawEnvelopeFlapInside(Skia, c, shapes, direction, o) {
  const e = resolveEnvelope(direction)
  c.drawPath(shapes.top, o.paper('inside', 0.71))
  if (e.lined && !translucentOf(e)) {
    // a tissue liner glued inside, stopping a few points short of the flap's cut edge
    c.save()
    c.clipPath(shapes.top, ClipOp.Intersect, true)
    c.drawPath(shapes.top, o.paper('liner', 0.4))
    const rim = o.paper('inside', 0.71)
    rim.setStyle(PaintStyle.Stroke)
    rim.setStrokeWidth(9)
    c.drawPath(shapes.topEdge, rim)
    const line = Skia.Paint()
    line.setAntiAlias(true)
    line.setStyle(PaintStyle.Stroke)
    line.setStrokeWidth(9.6)
    line.setColor(Skia.Color([0, 0, 0, 0.06]))
    line.setImageFilter(Skia.ImageFilter.MakeBlur(0.5, 0.5, TileMode.Decal, null))
    c.saveLayer()
    c.drawPath(shapes.topEdge, line)
    const cut = Skia.Paint()
    cut.setBlendMode(BlendMode.Clear)
    cut.setStyle(PaintStyle.Stroke)
    cut.setStrokeWidth(9)
    c.drawPath(shapes.topEdge, cut)
    c.restore()
    c.restore()
  }
  // the inside is only ever seen with the flap swung up, upside down: the light comes from below
  cutEdge(Skia, c, shapes.top, shapes.topEdge, translucentOf(e), lightIn(direction, true))
}

/**
 * The back, still: `o.letter(c)` draws the letter in the pocket (optional), `o.open` 0 the
 * flap closed … 1 folded up above the pocket, its inside toward you.
 */
export function drawEnvelopeBack(Skia, c, shapes, direction, w, h, o) {
  const e = resolveEnvelope(direction)
  const open = (o.open ?? 0) > 0.5
  if (open) {
    c.save()
    c.scale(1, -1)
    drawEnvelopeFlapInside(Skia, c, shapes, direction, o)
    c.restore()
  }
  drawEnvelopeInner(Skia, c, shapes, direction, o)
  if (o.letter) o.letter(c)
  drawEnvelopePocket(Skia, c, shapes, direction, w, h, o)
  if (!open) drawEnvelopeFlap(Skia, c, shapes, direction, o)
  folds(Skia, c, shapes, e, lightIn(direction))
}

/**
 * The front, the address side. From the front, the flaps and the letter sit behind the front
 * panel: invisible on opaque stock, frosted shapes through translucent stock.
 */
export function drawEnvelopeFront(Skia, c, shapes, direction, w, h, o) {
  const e = resolveEnvelope(direction)
  if (translucentOf(e)) {
    // the flaps, mirrored left to right as seen from the front, then the letter in the pocket
    c.save()
    c.translate(w, 0)
    c.scale(-1, 1)
    c.drawPath(shapes.top, o.paper('top', 0.83))
    c.drawPath(shapes.bottom, o.paper('bottom', 0.61))
    c.drawPath(shapes.left, o.paper('side', 0.29))
    c.drawPath(shapes.right, o.paper('side', 0.47))
    c.restore()
    if (o.letter) o.letter(c)
    frost(Skia, c, shapes.body, e)
  }
  c.drawPath(shapes.body, o.paper('face', 0.13))
  folds(Skia, c, shapes, e, lightIn(direction))
}

/** Where the folded letter sits in the pocket, settled to the bottom. */
export function letterInPocket(w, h, lw, lh) {
  return { x: (w - lw) / 2, y: h - lh - 3 }
}

export { hexRGB }
