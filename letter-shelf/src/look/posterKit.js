// The poster stamps' drawing kit (posters.js and posterMotifs.js): flat paint, shapes, a
// repeatable random, and type set on its cap height — measured, fitted, turned on its side.

import { PaintStyle, TextAlign } from './enums.js'
import { textStyle } from './fonts.js'

// a stable small hash of a string
export function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function fill(Skia, color) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  return p
}

export function stroke(Skia, color, width) {
  const p = fill(Skia, color)
  p.setStyle(PaintStyle.Stroke)
  p.setStrokeWidth(width)
  return p
}

export const rect = (Skia, x, y, w, h) => Skia.XYWHRect(x, y, w, h)

// a closed polygon through points [[x, y], …]
export function poly(Skia, pts) {
  const b = Skia.PathBuilder.Make()
  pts.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)))
  b.close()
  return b.build()
}

// a repeatable random in [0, 1) for point i, draw k
export function rnd(seed, i, k) {
  const x = Math.sin(seed * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453
  return x - Math.floor(x)
}

// the height of a capital in `font` at `size` (the poster's type sits on cap heights, not line
// boxes). Measured once per face at 100 pt and scaled: Skia rounds a glyph's bounds to whole
// points, which at a stamp's sizes (3–6 pt) is off by a quarter.
const CAP_RATIO = new WeakMap()
export function capHeight(Skia, lib, font, size) {
  const tf = lib.kit.typeface(font, 700)
  if (!tf) return size * 0.72
  let ratios = CAP_RATIO.get(lib.kit)
  if (!ratios) CAP_RATIO.set(lib.kit, (ratios = new Map()))
  let k = ratios.get(font)
  if (k === undefined) {
    const r = Skia.Font(tf, 100).measureText('H')
    k = r && r.height > 0 ? r.height / 100 : 0.72
    ratios.set(font, k)
  }
  return size * k
}

// One line of type with its cap top at capTop, from x (align 'left'), to x ('right') or about x
// ('center'). With no canvas, it only measures. Returns { w (its inked width), cap }.
export function type(Skia, lib, c, str, x, capTop, o) {
  const p = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Left, maxLines: 1 }, lib.kit.provider)
    .pushStyle(textStyle(Skia, o.font, { size: o.size, weight: o.weight, color: o.color, tracking: o.tracking, italic: o.italic }))
    .addText(str)
    .pop()
    .build()
  p.layout(10000)
  // the last letter's tracking is space after it, not ink
  const w = p.getLongestLine() - (o.tracking || 0) * o.size
  if (c) {
    const lm = p.getLineMetrics()
    const base = lm && lm.length ? lm[0].baseline : o.size * 0.93
    const cap = capHeight(Skia, lib, o.font, o.size)
    const px = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x
    p.paint(c, px, capTop - (base - cap))
  }
  return { w, cap: capHeight(Skia, lib, o.font, o.size) }
}

// the size `str` sets at to be `maxW` wide, no bigger than o.size
export function fitSize(Skia, lib, str, o, maxW) {
  const m = type(Skia, lib, null, str, 0, 0, { ...o, size: 10 })
  return Math.min(o.size, (10 * maxW) / Math.max(0.001, m.w))
}

// a line of type turned on its side: dir 1 reads down (its tops to the right of x), −1 reads up
export function sideways(Skia, lib, c, str, x, y, o, dir) {
  c.save()
  c.translate(x, y)
  c.rotate(dir > 0 ? 90 : -90, 0, 0)
  const m = type(Skia, lib, c, str, 0, 0, o)
  c.restore()
  return m
}

// set upside down, its cap top at y and its inked right end at x (so it reads from the right)
export function upsideDown(Skia, lib, c, str, x, y, o) {
  c.save()
  c.translate(x, y)
  c.rotate(180, 0, 0)
  const m = type(Skia, lib, c, str, 0, 0, o)
  c.restore()
  return m
}

export const caps = (s) => String(s || '').toUpperCase()
export const handle = (mail) => {
  const [local, domain] = String(mail.address || '').split('@')
  const name = (domain || '').split('.')[0]
  return `@${/^(mail|post)$/.test(name) ? local.split('.')[0] : name}`.toUpperCase()
}

// a field of small blossoms (five round petals about a centre), jittered on a grid
export function blossoms(Skia, c, x0, y0, w, h, pitch, r, color, seed) {
  const b = Skia.PathBuilder.Make()
  const cols = Math.ceil(w / pitch) + 1
  const rows = Math.ceil(h / (pitch * 0.86)) + 1
  let i = 0
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      i++
      const cx = x0 + (col + (row % 2) * 0.5) * pitch + (rnd(seed, i, 1) - 0.5) * pitch * 0.5
      const cy = y0 + row * pitch * 0.86 + (rnd(seed, i, 2) - 0.5) * pitch * 0.5
      const k = 0.75 + 0.45 * rnd(seed, i, 3)
      const turn = rnd(seed, i, 4) * Math.PI * 2
      for (let j = 0; j < 5; j++) {
        const a = turn + (j * 2 * Math.PI) / 5
        b.addCircle(cx + Math.cos(a) * r * k * 0.95, cy + Math.sin(a) * r * k * 0.95, r * k * 0.62)
      }
    }
  }
  c.drawPath(b.build(), fill(Skia, color))
}


// --- added for the figurative motifs (posters.js): flanks, clouds, birds, blossom ---------------

/** The points of a cubic from p0 by c1, c2 to p1, n + 1 of them. */
export function cubicPoints(p0, c1, c2, p1, n) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const s = 1 - t
    out.push([s * s * s * p0[0] + 3 * s * s * t * c1[0] + 3 * s * t * t * c2[0] + t * t * t * p1[0], s * s * s * p0[1] + 3 * s * s * t * c1[1] + 3 * s * t * t * c2[1] + t * t * t * p1[1]])
  }
  return out
}

/** Along a polyline that runs down the page (y rising), x where it reaches height y. */
export function xAtY(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    if ((y >= y0 && y <= y1) || (y <= y0 && y >= y1)) return x0 + (x1 - x0) * ((y - y0) / (y1 - y0 || 1))
  }
  return pts[pts.length - 1][0]
}

/** A cloud band as woodblock prints draw it: a long capsule, its top in round puffs. */
export function cloudBand(Skia, x, y, w, h, puffs) {
  const b = Skia.PathBuilder.Make()
  b.addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), h / 2, h / 2))
  const n = Math.max(2, puffs)
  for (let i = 0; i < n; i++) {
    const cx = x + h * 0.6 + ((w - h * 1.2) * (i + 0.5)) / n
    const r = h * (0.62 + 0.18 * ((i * 7) % 3) / 2)
    b.addCircle(cx, y + h * 0.2, r)
  }
  return b.build()
}

/** A sakura: five notched petals about a centre, r its radius, turned by t (rad). */
export function sakuraPath(Skia, b, cx, cy, r, t) {
  for (let i = 0; i < 5; i++) {
    const a = t + (i * 2 * Math.PI) / 5
    const cs = Math.cos(a)
    const sn = Math.sin(a)
    // in the petal's own frame: x out from the centre, y across
    const P = (x, y) => [cx + (x * cs - y * sn) * r, cy + (x * sn + y * cs) * r]
    b.moveTo(...P(0.12, 0))
    b.cubicTo(...P(0.3, -0.42), ...P(0.86, -0.5), ...P(0.98, -0.16))
    b.lineTo(...P(0.84, 0))
    b.lineTo(...P(0.98, 0.16))
    b.cubicTo(...P(0.86, 0.5), ...P(0.3, 0.42), ...P(0.12, 0))
    b.close()
  }
}

// --- postmarks (stamps.js, and the art stamps' own cancellations) -------------------------------

// Text set round a circle (a postmark's city), glyph by glyph.
export function ringText(Skia, lib, c, text, cx, cy, radius, startDeg, fontId, size, color) {
  const tf = lib.kit.typeface(fontId, 600)
  if (!tf) return
  const font = Skia.Font(tf, size)
  const ids = font.getGlyphIDs(text)
  const widths = font.getGlyphWidths(ids)
  const total = widths.reduce((s, w) => s + w, 0)
  let a = ((startDeg * Math.PI) / 180) - total / radius / 2
  const xf = []
  for (let i = 0; i < ids.length; i++) {
    const mid = a + widths[i] / radius / 2
    const cs = Math.cos(mid)
    const sn = Math.sin(mid)
    // glyph baseline tangent to the circle, its left edge back by half its width
    const x = cx + radius * Math.sin(mid) - (cs * widths[i]) / 2
    const y = cy - radius * Math.cos(mid) - (sn * widths[i]) / 2
    xf.push(Skia.RSXform(cs, sn, x, y))
    a += widths[i] / radius
  }
  const blob = Skia.TextBlob.MakeFromRSXform(text, xf, font)
  c.drawTextBlob(blob, 0, 0, fill(Skia, color))
}

export function wavyLines(Skia, c, x0, x1, y, rows, gap, amp, color, width) {
  const p = stroke(Skia, color, width)
  for (let k = 0; k < rows; k++) {
    const path = Skia.PathBuilder.Make()
    const yy = y + (k - (rows - 1) / 2) * gap
    path.moveTo(x0, yy)
    for (let x = x0; x <= x1; x += 2) path.lineTo(x, yy + amp * Math.sin((x - x0) / 5.2))
    c.drawPath(path.build(), p)
  }
}
