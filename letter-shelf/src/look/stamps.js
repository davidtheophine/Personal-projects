// Stamps, with the sender's face on them. A stamp is its own small piece of paper: its design
// (frames, portrait, lettering) is recorded on its own and printed into the stamp's own stock
// by the paper shader (layers.js stampShader), with its own finish, print and age, then stuck
// onto the card over a soft shadow. Where it has one, the postmark goes onto the card's ink
// canvas, so the cancellation is printed over both the stamp and the card, as a rubber stamp
// would be. The wax seal isn't paper: it's drawn as wax, straight onto the decal canvas.

import { BlendMode, BlurStyle, ClipOp, FilterMode, MipmapMode, PaintStyle, TileMode, TextAlign } from './enums.js'
import { textStyle } from './fonts.js'
import { hexRGB } from './direction.js'
import { PORTRAIT_MODES, packPortrait } from './portrait.js'
import { drawPoster, posterFor, posterSize } from './posters.js'
import { ringText, wavyLines } from './posterKit.js'

/** The stamp's footprint for a design, at size 1 (pt). A poster's is its format's (`poster`, its
 *  design: posters.js posterFor). */
export function stampSize(design, size = 1, poster = null) {
  if (design === 'poster' && poster) {
    const p = posterSize(poster)
    return { w: p.w * size, h: p.h * size }
  }
  const s = { classic: [46, 54], postmarked: [46, 54], engraved: [48, 56], duotone: [50, 50], polaroid: [46, 57], airmail: [74, 40], wax: [54, 54], postage: [46, 56], poster: [50, 62] }[design] || [46, 54]
  return { w: s[0] * size, h: s[1] * size }
}

/** `mail`'s stamp's footprint, as it's printed for direction `d`. */
export function stampSizeFor(mail, s, size) {
  return stampSize(s.design, size, s.design === 'poster' ? posterFor(mail, s.poster) : null)
}

const paint = (Skia, color, alpha = 1) => {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  if (alpha < 1) p.setAlphaf(alpha)
  return p
}

const rgba = (hex, a) => {
  const [r, g, b] = hexRGB(hex)
  return [r, g, b, a]
}

function shadow(Skia, c, r, radius = 0, alpha = 0.22, blur = 1.1, dy = 0.8) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color([0, 0, 0, alpha]))
  p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true))
  const rr = Skia.XYWHRect(r.x, r.y + dy, r.width, r.height)
  if (radius > 0) c.drawRRect(Skia.RRectXY(rr, radius, radius), p)
  else c.drawRect(rr, p)
}

// The stamp paper's outline: a rectangle, a circle or an oval, filling r.
function outlinePath(Skia, r, outline) {
  const b = Skia.PathBuilder.Make()
  if (outline === 'circle' || outline === 'oval') b.addOval(r)
  else b.addRect(r)
  return b.build()
}

// Points round the outline, about `pitch` apart, with the outward normal at each: [x, y, nx, ny].
// A rectangle's start at its corners (as a perforating comb leaves them); a curve's are spaced
// evenly along it.
function alongOutline(r, outline, pitch) {
  if (outline !== 'circle' && outline !== 'oval') {
    const out = []
    const side = (x0, y0, x1, y1, nx, ny) => {
      const len = Math.hypot(x1 - x0, y1 - y0)
      const n = Math.max(2, Math.round(len / pitch))
      for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, nx, ny])
    }
    side(r.x, r.y, r.x + r.width, r.y, 0, -1)
    side(r.x + r.width, r.y, r.x + r.width, r.y + r.height, 1, 0)
    side(r.x + r.width, r.y + r.height, r.x, r.y + r.height, 0, 1)
    side(r.x, r.y + r.height, r.x, r.y, -1, 0)
    return out
  }
  const cx = r.x + r.width / 2
  const cy = r.y + r.height / 2
  const rx = r.width / 2
  const ry = r.height / 2
  const N = 720
  const pts = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2
    pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t), t])
  }
  const acc = [0]
  for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = acc[N]
  const n = Math.max(8, Math.round(total / pitch))
  const out = []
  let j = 0
  for (let k = 0; k < n; k++) {
    const at = (total * k) / n
    while (j < N && acc[j + 1] < at) j++
    const [x, y, t] = pts[j]
    const nx = Math.cos(t) / rx
    const ny = Math.sin(t) / ry
    const nl = Math.hypot(nx, ny)
    out.push([x, y, nx / nl, ny / nl])
  }
  return out
}

// A die-cut serpentine edge (a self-adhesive stamp's): the outline waved in and out.
function serpentinePath(Skia, r, outline, amp, pitch) {
  const pts = alongOutline(r, outline, pitch / 6)
  const b = Skia.PathBuilder.Make()
  pts.forEach(([x, y, nx, ny], i) => {
    const o = amp * Math.sin((i / 6) * Math.PI * 2) - amp
    if (i) b.lineTo(x + nx * o, y + ny * o)
    else b.moveTo(x + nx * o, y + ny * o)
  })
  b.close()
  return b.build()
}

// A sheet of stamp paper with perforated edges: punched out of a layer, so the card shows
// through the holes. `inner` prints onto it before it's punched (a design printed to its edges).
// o.outline: rect (the default), circle or oval; o.edge: perf (holes), serpentine (die-cut) or
// imperf (cut straight).
function perforated(Skia, c, r, color, hole = 1.5, pitch = 4.4, shadows = true, inner = null, o = {}) {
  const outline = o.outline || 'rect'
  const edge = o.edge || 'perf'
  const shape = edge === 'serpentine' ? serpentinePath(Skia, r, outline, hole * 0.55, pitch * 1.25) : outlinePath(Skia, r, outline)
  if (shadows) {
    if (outline === 'rect' && edge !== 'serpentine') shadow(Skia, c, r)
    else {
      const sh = Skia.Paint()
      sh.setAntiAlias(true)
      sh.setColor(Skia.Color([0, 0, 0, 0.22]))
      sh.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1.1, true))
      c.save()
      c.translate(0, 0.8)
      c.drawPath(shape, sh)
      c.restore()
    }
  }
  c.saveLayer()
  c.drawPath(shape, paint(Skia, color))
  if (inner) {
    c.save()
    c.clipPath(shape, ClipOp.Intersect, true)
    inner(c)
    c.restore()
  }
  if (edge === 'perf') {
    // the holes, as a sheet's are torn apart along them: each a little off round and off its
    // place, its rim rough with fibres (seeded by where it is, so a stamp always tears alike)
    const punch = Skia.Paint()
    punch.setAntiAlias(true)
    punch.setBlendMode(BlendMode.Clear)
    const torn = o.torn ?? 1
    alongOutline(r, outline, pitch).forEach(([x, y], i) => {
      if (torn <= 0) {
        c.drawCircle(x, y, hole, punch)
        return
      }
      const j = (k) => {
        const t = Math.sin((x * 12.9898 + y * 78.233 + i * 3.17 + k * 41.3) * 1.7) * 43758.5453
        return t - Math.floor(t) - 0.5
      }
      const b = Skia.PathBuilder.Make()
      const cx = x + j(1) * hole * 0.12 * torn
      const cy = y + j(2) * hole * 0.12 * torn
      const n = 18
      for (let q = 0; q <= n; q++) {
        const a = (q / n) * Math.PI * 2
        const rr = hole * (1 + (0.05 * j(3 + q) + 0.035 * Math.sin(a * 3 + j(4) * 6)) * torn)
        const px = cx + Math.cos(a) * rr
        const py = cy + Math.sin(a) * rr
        if (q) b.lineTo(px, py)
        else b.moveTo(px, py)
      }
      b.close()
      c.drawPath(b.build(), punch)
    })
  }
  c.restore()
}

/** Where a poster stamp's panel sits in it (pt, from the stamp's top-left): inside its white
 *  margin, or all of it. */
export function posterPanel(mail, s) {
  const P = posterFor(mail, s.poster)
  const { w, h } = stampSizeFor(mail, s, s.size)
  const k = Math.min(w, h) / 50
  if (P.margin === 'none') return { x: 0, y: 0, w, h, P }
  const m = ((P.perf && P.perf.marginSize) || 3.5) * k
  return { x: m, y: m, w: w - 2 * m, h: h - 2 * m, P }
}

/** A paint that prints the sender's photo into `r` with a portrait treatment. */
export function portraitPaint(Skia, lib, mail, r, mode, colA, colB, extra = {}) {
  const image = lib.images?.[mail.id]
  if (!image || !lib.portraitEffect) return null
  // cover-fit the photo into r, a little zoomed onto the face
  const iw = image.width()
  const ih = image.height()
  const k = Math.max(r.width / iw, r.height / ih) * (extra.zoom ?? 1.08)
  const m = Skia.Matrix()
  m.translate(r.x + r.width / 2, r.y + r.height / 2 + (extra.lift ?? 0))
  m.scale(k, k)
  m.translate(-iw / 2, -ih / 2)
  const photo = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.Linear, m)
  const u = packPortrait({
    mode: Math.max(0, PORTRAIT_MODES.indexOf(mode)),
    colA: hexRGB(colA),
    colB: hexRGB(colB),
    contrast: extra.contrast ?? 1.25,
    dotSize: extra.dot ?? Math.max(1.1, r.width / 26),
    angle: extra.angle ?? 0.785,
    shift: extra.shift ?? [0.45, -0.3],
  })
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(lib.portraitEffect.makeShaderWithChildren(u, [photo]))
  return p
}

// When there's no photo yet: the sender's initials on the stamp colour.
function initials(Skia, lib, c, mail, r, colA, colB, fontId) {
  c.drawRect(r, paint(Skia, colA))
  const t = (mail.from.split(/[\s-]+/).map((w) => (w.match(/\p{L}/u) || [''])[0]).join('').slice(0, 2) || '?')
  const para = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, lib.kit.provider)
    .pushStyle(textStyle(Skia, fontId, { size: r.height * 0.36, weight: 600, color: colB }))
    .addText(t)
    .pop()
    .build()
  para.layout(r.width)
  para.paint(c, r.x, r.y + (r.height - para.getHeight()) / 2)
}

// No photo (an organisation), printed as a halftone: a field of the sender's colour, screened
// like the photos are, deepening across the stamp, with their initials knocked out of it.
function halftoneField(Skia, lib, c, mail, r, mode, colA, colB, fontId) {
  const [cr, cg, cb] = hexRGB(colA)
  const field = Skia.Shader.MakeLinearGradient({ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y + r.height }, [Skia.Color([cr + (1 - cr) * 0.55, cg + (1 - cg) * 0.55, cb + (1 - cb) * 0.55, 1]), Skia.Color([cr * 0.85, cg * 0.85, cb * 0.85, 1])], [0, 1], TileMode.Clamp)
  const u = packPortrait({ mode: Math.max(0, PORTRAIT_MODES.indexOf(mode)), colA: hexRGB(colA), colB: hexRGB(colB), contrast: 1.1, dotSize: Math.max(0.95, r.width / 34), angle: 0.785, shift: [0.45, -0.3] })
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(lib.portraitEffect.makeShaderWithChildren(u, [field]))
  c.drawRect(r, p)
  const t = (mail.from.split(/[\s-]+/).filter((w) => !/^(the|and|&|of)$/i.test(w)).map((w) => (w.match(/\p{L}/u) || [''])[0]).join('').slice(0, 2) || '?').toUpperCase()
  const para = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, lib.kit.provider)
    .pushStyle(textStyle(Skia, fontId, { size: r.height * 0.34, weight: 650, color: '#FFFFFF', tracking: 0.02 }))
    .addText(t)
    .pop()
    .build()
  para.layout(r.width)
  para.paint(c, r.x, r.y + (r.height - para.getHeight()) / 2)
}

function photo(Skia, lib, c, mail, r, mode, colA, colB, fontId, extra) {
  // a colour halftone's dots a little finer than the one-ink screens', so a face reads in them
  const x = mode === 'cmyk' ? { dot: Math.max(0.95, r.width / 34), contrast: 1.15, ...(extra || {}) } : extra
  const p = portraitPaint(Skia, lib, mail, r, mode, colA, colB, x)
  if (p) c.drawRect(r, p)
  else if ((mode === 'cmyk' || mode === 'halftone' || mode === 'riso') && lib.portraitEffect) halftoneField(Skia, lib, c, mail, r, mode, colA, colB, fontId)
  else initials(Skia, lib, c, mail, r, colA, colB, fontId)
}

function caps(Skia, lib, c, text, x, y, w, o) {
  const para = Skia.ParagraphBuilder.Make({ textAlign: o.align ?? TextAlign.Center, maxLines: 1 }, lib.kit.provider)
    .pushStyle(textStyle(Skia, o.font, { size: o.size, weight: o.weight ?? 600, color: o.color, tracking: o.tracking ?? 0.12 }))
    .addText(text.toUpperCase())
    .pop()
    .build()
  para.layout(w)
  para.paint(c, x, y)
  return para.getHeight()
}

/** The rubber-stamp postmark, centred on (cx, cy), with its cancellation lines to the left. */
export function postmark(Skia, lib, c, mail, cx, cy, ink, fontId, lines = true) {
  const p = paint(Skia, ink)
  p.setStyle(PaintStyle.Stroke)
  p.setStrokeWidth(0.9)
  c.drawCircle(cx, cy, 17, p)
  p.setStrokeWidth(0.55)
  c.drawCircle(cx, cy, 11.6, p)
  ringText(Skia, lib, c, (mail.city || 'POST').toUpperCase(), cx, cy, 13.4, 0, fontId, 4.6, ink)
  const date = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center, maxLines: 1 }, lib.kit.provider)
    .pushStyle(textStyle(Skia, fontId, { size: 5.4, weight: 600, color: ink, tracking: 0.06 }))
    .addText((mail.date || '').toUpperCase())
    .pop()
    .build()
  date.layout(22)
  date.paint(c, cx - 11, cy - date.getHeight() / 2)
  if (lines) wavyLines(Skia, c, cx - 78, cx - 19, cy, 4, 3.6, 1.1, ink, 0.6)
}

// One stamp design, drawn into `c` with its top-left at (x, y). onCard: drawn straight onto
// the card (with its own shadows and paper colour); otherwise on the stamp's own paper.
function drawDesign(Skia, lib, c, mail, d, x, y, w, h, onCard) {
  const s = d.stamp
  const colA = s.palette === 'sender' ? mail.stamp : s.colorA
  const colB = s.colorB
  const font = d.type.body // the stamp's own printing
  const nameFont = d.type.face // a sender's initials, where there's no portrait
  const r = Skia.XYWHRect(x, y, w, h)
  switch (s.design) {
    case 'engraved': {
      perforated(Skia, c, r, onCard ? colB : '#FFFFFF', 1.5, 4.4, onCard)
      const inner = Skia.XYWHRect(x + 5, y + 5, w - 10, h - 17)
      photo(Skia, lib, c, mail, inner, 'engraving', colA, colB, nameFont, { dot: 1.7, angle: 0.5, contrast: 1.4 })
      const line = paint(Skia, colA)
      line.setStyle(PaintStyle.Stroke)
      line.setStrokeWidth(0.7)
      c.drawRect(Skia.XYWHRect(x + 3.6, y + 3.6, w - 7.2, h - 7.2), line)
      line.setStrokeWidth(0.4)
      c.drawRect(inner, line)
      caps(Skia, lib, c, mail.from.split(' ')[0], x + 4, y + h - 11.5, w - 8, { font, size: 4.8, color: colA, tracking: 0.16 })
      break
    }
    case 'duotone': {
      if (onCard) shadow(Skia, c, r, 2.2)
      c.save()
      c.clipRRect(Skia.RRectXY(r, 2.2, 2.2), 1, true)
      photo(Skia, lib, c, mail, r, s.portrait === 'color' ? 'duotone' : s.portrait, colA, colB, nameFont, { zoom: 1.15 })
      c.restore()
      const initialsText = (mail.from.split(/[\s-]+/).map((w) => (w.match(/\p{L}/u) || [''])[0]).join('').slice(0, 2) || '')
      caps(Skia, lib, c, `N° ${initialsText}`, x + 4.5, y + h - 9.5, w, { font, size: 4.6, color: colB, align: TextAlign.Left, tracking: 0.1 })
      break
    }
    case 'polaroid': {
      if (onCard) shadow(Skia, c, r, 0.6, 0.26, 1.4, 1)
      c.drawRect(r, paint(Skia, onCard ? '#FBFBF8' : '#FFFFFF'))
      const inner = Skia.XYWHRect(x + 3.5, y + 3.5, w - 7, h - 15)
      photo(Skia, lib, c, mail, inner, s.portrait, colA, colB, nameFont, { zoom: 1.05 })
      const name = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center, maxLines: 1 }, lib.kit.provider)
        .pushStyle(textStyle(Skia, nameFont, { size: 8, weight: 500, color: d.type.ink }))
        .addText(mail.from.split(' ')[0])
        .pop()
        .build()
      name.layout(w)
      name.paint(c, x, y + h - 11.5)
      // a strip of tape across the top
      c.save()
      c.rotate(-6, x + w / 2, y)
      // (on its own paper the tape is printed too: a faint grey strip, as tape dulls what's under it)
      c.drawRect(Skia.XYWHRect(x + w / 2 - 11, y - 3.5, 22, 7), paint(Skia, onCard ? '#FFFFFF' : '#ECECEA', onCard ? 0.5 : 1))
      c.restore()
      break
    }
    case 'airmail': {
      if (onCard) shadow(Skia, c, r, 1.2)
      c.save()
      c.clipRRect(Skia.RRectXY(r, 1.2, 1.2), 1, true)
      // the border: alternating diagonal red and blue stripes
      c.drawRect(r, paint(Skia, '#FFFFFF'))
      const sb = Skia.PathBuilder.Make()
      for (let k = -h; k < w + h; k += 9) {
        sb.moveTo(x + k, y)
        sb.lineTo(x + k + 4.5, y)
        sb.lineTo(x + k + 4.5 - h, y + h)
        sb.lineTo(x + k - h, y + h)
        sb.close()
      }
      const stripe = sb.build()
      c.drawPath(stripe, paint(Skia, '#C8102E'))
      c.save()
      c.translate(4.5, 0)
      c.drawPath(stripe, paint(Skia, colA))
      c.restore()
      const inner = Skia.XYWHRect(x + 3.2, y + 3.2, w - 6.4, h - 6.4)
      c.drawRect(inner, paint(Skia, colB))
      c.restore()
      const disc = Skia.XYWHRect(x + 6, y + (h - 24) / 2, 24, 24)
      c.save()
      c.clipRRect(Skia.RRectXY(disc, 12, 12), 1, true)
      photo(Skia, lib, c, mail, disc, s.portrait, colA, colB, nameFont, { zoom: 1.1 })
      c.restore()
      caps(Skia, lib, c, 'Par avion', x + 32, y + h / 2 - 7.6, w - 36, { font, size: 6.2, color: colA, align: TextAlign.Left, tracking: 0.08, weight: 700 })
      caps(Skia, lib, c, 'By air mail', x + 32, y + h / 2 + 0.8, w - 36, { font, size: 4.4, color: colA, align: TextAlign.Left, tracking: 0.12, weight: 500 })
      break
    }
    case 'wax': {
      const cx = x + w / 2
      const cy = y + h / 2
      const rad = Math.min(w, h) / 2
      // an uneven blob of wax
      const bb = Skia.PathBuilder.Make()
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2
        const wob = 1 + 0.045 * Math.sin(a * 5 + 1.3) + 0.03 * Math.sin(a * 11 + 0.4) + 0.02 * Math.sin(a * 17)
        const px = cx + rad * wob * Math.cos(a)
        const py = cy + rad * wob * Math.sin(a)
        if (i === 0) bb.moveTo(px, py)
        else bb.lineTo(px, py)
      }
      bb.close()
      const blob = bb.build()
      const sh = Skia.Paint()
      sh.setAntiAlias(true)
      sh.setColor(Skia.Color([0, 0, 0, 0.3]))
      sh.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1.6, true))
      c.save()
      c.translate(0, 1.2)
      c.drawPath(blob, sh)
      c.restore()
      const [wr, wg, wb] = hexRGB(colA)
      const wax = Skia.Paint()
      wax.setAntiAlias(true)
      wax.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: cx - rad * 0.35, y: cy - rad * 0.4 },
          rad * 1.5,
          [Skia.Color([Math.min(1, wr * 1.45), Math.min(1, wg * 1.45), Math.min(1, wb * 1.45), 1]), Skia.Color([wr, wg, wb, 1]), Skia.Color([wr * 0.55, wg * 0.55, wb * 0.55, 1])],
          [0, 0.45, 1],
          TileMode.Clamp,
        ),
      )
      c.drawPath(blob, wax)
      // the pressed ring and the medallion: the sender's face pressed into the wax
      const ring = paint(Skia, '#000000', 0.25)
      ring.setStyle(PaintStyle.Stroke)
      ring.setStrokeWidth(1.2)
      c.drawCircle(cx, cy + 0.4, rad * 0.7, ring)
      const hi = paint(Skia, '#FFFFFF', 0.22)
      hi.setStyle(PaintStyle.Stroke)
      hi.setStrokeWidth(0.8)
      c.drawCircle(cx, cy - 0.5, rad * 0.7, hi)
      const disc = Skia.XYWHRect(cx - rad * 0.6, cy - rad * 0.6, rad * 1.2, rad * 1.2)
      c.save()
      c.clipRRect(Skia.RRectXY(disc, rad * 0.6, rad * 0.6), 1, true)
      const dark = `#${[wr * 0.45, wg * 0.45, wb * 0.45].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
      const light = `#${[Math.min(1, wr * 1.5), Math.min(1, wg * 1.5), Math.min(1, wb * 1.5)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
      photo(Skia, lib, c, mail, disc, s.portrait === 'color' ? 'duotone' : s.portrait, dark, light, nameFont, { zoom: 1.2, contrast: 1.5 })
      c.restore()
      // a glint
      c.drawCircle(cx - rad * 0.42, cy - rad * 0.5, rad * 0.12, paint(Skia, '#FFFFFF', 0.35))
      break
    }
    case 'postage': {
      // a postage stamp as the old ones were printed: its perforated edge a solid frame of the
      // sender's colour, a cream panel set in it with a fine line round it, the photo printed in
      // two inks, and POSTAGE lettered under it
      perforated(Skia, c, r, colA, 1.55, 4.2, onCard)
      const panel = Skia.XYWHRect(x + 3.6, y + 3.6, w - 7.2, h - 7.2)
      c.drawRect(panel, paint(Skia, colB))
      const line = paint(Skia, colA)
      line.setStyle(PaintStyle.Stroke)
      line.setStrokeWidth(0.55)
      c.drawRect(Skia.XYWHRect(panel.x + 1.6, panel.y + 1.6, panel.width - 3.2, panel.height - 3.2), line)
      const pic = Skia.XYWHRect(panel.x + 3.4, panel.y + 3.4, panel.width - 6.8, panel.height - 15.5)
      photo(Skia, lib, c, mail, pic, s.portrait, colA, colB, nameFont, { dot: Math.max(0.9, pic.width / 30), contrast: 1.25, zoom: 1.1 })
      caps(Skia, lib, c, 'Postage', panel.x, panel.y + panel.height - 10.6, panel.width, { font: 'oswald', size: 6.6, weight: 600, color: colA, tracking: 0.08 })
      break
    }
    case 'poster': {
      // a small poster (posters.js): white stamp paper, perforated, and the poster printed on it
      // in flat bright inks inside a thin white margin — or right out to the perforations
      const P = posterFor(mail, s.poster)
      const k = Math.min(w, h) / 50
      const hole = (P.perf && P.perf.hole) || 1.5
      const pitch = (P.perf && P.perf.pitch) || 4.2
      // its paper's shape (a rectangle, a circle, an oval) and edge (perforated, a die-cut
      // serpentine, or cut straight)
      const o = { outline: P.outline || 'rect', edge: P.edge || 'perf' }
      if (P.margin === 'none') perforated(Skia, c, r, '#FFFFFF', hole * k, pitch * k, onCard, (cc) => drawPoster(Skia, lib, cc, mail, x, y, w, h, P), o)
      else {
        perforated(Skia, c, r, onCard ? '#FBFBF8' : '#FFFFFF', hole * k, pitch * k, onCard, null, o)
        const m = ((P.perf && P.perf.marginSize) || 3.5) * k
        const inner = Skia.XYWHRect(x + m, y + m, w - 2 * m, h - 2 * m)
        // a round stamp's picture is round too
        if (o.outline !== 'rect') {
          c.save()
          c.clipPath(outlinePath(Skia, inner, o.outline), ClipOp.Intersect, true)
        }
        drawPoster(Skia, lib, c, mail, x + m, y + m, w - 2 * m, h - 2 * m, P)
        if (o.outline !== 'rect') c.restore()
      }
      break
    }
    case 'postmarked':
    case 'classic':
    default: {
      perforated(Skia, c, r, onCard ? colB : '#FFFFFF', 1.5, 4.4, onCard)
      const inner = Skia.XYWHRect(x + 4.5, y + 4.5, w - 9, h - 14)
      photo(Skia, lib, c, mail, inner, s.portrait, colA, colB, nameFont)
      const line = paint(Skia, colA)
      line.setStyle(PaintStyle.Stroke)
      line.setStrokeWidth(0.5)
      c.drawRect(inner, line)
      caps(Skia, lib, c, 'Letterpost · 35', x + 3, y + h - 8.6, w - 6, { font, size: 3.9, color: colA, tracking: 0.12 })
      break
    }
  }
}

/**
 * Draw `mail`'s stamp at (x, y) for direction `d`. `c` is the decal canvas (the stamp's
 * shadow, or the whole wax seal); `ink` the ink canvas (postmarks). Returns its box and, for a
 * paper stamp, `stamp`: the design in the stamp's own points, where it sits and how it's
 * turned, for layers.js stampShader to print on the stamp's paper.
 */
export function drawStamp(Skia, lib, c, ink, mail, d, x, y) {
  const s = d.stamp
  const { w, h } = stampSizeFor(mail, s, s.size)
  const font = d.type.body
  const rotation = s.rotation || 0
  let stamp = null
  if (s.design === 'wax' || !lib.material) {
    c.save()
    c.rotate(rotation, x + w / 2, y + h / 2)
    drawDesign(Skia, lib, c, mail, d, x, y, w, h, true)
    c.restore()
  } else {
    const rec = Skia.PictureRecorder()
    const pc = rec.beginRecording(Skia.XYWHRect(-6, -6, w + 12, h + 12))
    drawDesign(Skia, lib, pc, mail, d, 0, 0, w, h, false)
    const picture = rec.finishRecordingAsPicture()
    // its shadow is only its shape: an art stamp's is drawn from the same stamp without its
    // artwork (the same outline, perforations and all), not by printing the work again
    let silhouette = picture
    if (s.design === 'poster' && lib.art && posterFor(mail, s.poster).motif === 'artwork') {
      const sRec = Skia.PictureRecorder()
      drawDesign(Skia, { ...lib, art: null, artEffect: null }, sRec.beginRecording(Skia.XYWHRect(-6, -6, w + 12, h + 12)), mail, d, 0, 0, w, h, false)
      silhouette = sRec.finishRecordingAsPicture()
    }
    // its shadow on the card: the stamp's own shape, soft and a touch below
    const sh = Skia.Paint()
    sh.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color([0, 0, 0, s.design === 'polaroid' ? 0.26 : 0.22]), BlendMode.SrcIn))
    sh.setImageFilter(Skia.ImageFilter.MakeBlur(1.1, 1.1, TileMode.Decal, null))
    c.save()
    c.translate(0, 0.8)
    c.rotate(rotation, x + w / 2, y + h / 2)
    c.translate(x, y)
    c.saveLayer(sh)
    c.drawPicture(silhouette)
    c.restore()
    c.restore()
    stamp = { picture, x, y, w, h, rotation, seed: (mail.id.charCodeAt(0) % 17) * 0.37 + 0.2 }
  }
  if ((s.design === 'postmarked' || s.postmark) && s.design !== 'wax') {
    postmark(Skia, lib, ink, mail, x + 2, y + h * 0.62, rgbaHex(d.type.ink, 0.78), font)
  }
  return { x, y, w, h, stamp }
}

// the postmark is ink: an opaque tint (layers.js inkTint)
function rgbaHex(hex, a) {
  const c = rgba(hex, 1)
  return [c[0] * a + 1 - a, c[1] * a + 1 - a, c[2] * a + 1 - a, 1]
}
