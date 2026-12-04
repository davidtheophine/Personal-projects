// More poster motifs, registered into posters.js (addMotifs): { key: { label, palettes (inks by
// role, POSTER_INKS names or hex), params ({ key: { default, min, max, step, label, options? } }),
// draw (Skia, lib, c, u, v, mail, P) } }. Drawn with posterKit.js; P is the design (posters.js).
//
//   plant       a lobed plant, screenprinted in two plates (red under black, out of register)
//   shadow      a shadow study: soft leaf shadows or shapes in one ink over another, grainy
//   dotgrid     a grid of dots over a blurred field, or dots that each show a piece of one
//   city        the sender's own city: its landmark and skyline, its name (posterCities.js)
//   halftone    a lemon, an orange or the moon, cropped, in halftone dots (or a pixel mosaic),
//               its own name under it
//   silhouette  one bold silhouette (a cup, a flower, the moon, a leaf) under its name
//   papercut    a folk papercut in one ink: a sprig, rosettes, vines, a band of triangles and waves
//   artwork     a work from a museum's public domain, printed as an art stamp (posterArtworks.js)
//
// A dial with `options` is a choice: its value is the option's index. These motifs size their
// shapes from the stamp's shorter side, which fits a wide or square stamp as P.su does for the
// others; their type sizes take the design's own type size, P.ts relative to P.su (1 by default).

import { BlendMode, BlurStyle, PathOp } from './enums.js'
import { capHeight, caps, fill, fitSize, hash, rect, rnd, stroke, type } from './posterKit.js'
import { CITY_MOTIF } from './posterCities.js'
import { ARTWORK_MOTIF } from './posterArtworks.js'

const d = (def, min, max, step, label, options) => (options ? { default: def, min, max, step, label, options } : { default: def, min, max, step, label })

// the design's words and faces: its own, or the mail's
const cityOf = (P, mail) => (P.city !== undefined && P.city !== null ? P.city : mail.city || '')
const captionOf = (P, mail) => (P.caption !== undefined && P.caption !== null ? P.caption : mail.from || '')
const face = (P, def) => P.font || def
const heavy = (P, def) => (P.weight !== undefined ? P.weight : def)
const typeK = (P) => (P.ts && P.su ? P.ts / P.su : 1)
const seedOf = (mail, extra) => ((hash(String(mail?.id || '')) % 997) / 31 + (extra || 0) * 7.13) % 97

// --- printing: a plate's ink not taking (screenprint), and film grain ------------------------
// mode 0: where a plate's ink is missing — a mottle with a fine tooth (erase with DstOut);
// mode 1: grain, light and dark specks about grey (lay over with Overlay).
const FX = `
uniform float mode;
uniform float amount;
uniform float scale;
uniform float seed;
float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 w = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}
float fbm(float2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.07 + float2(13.0, 7.0);
    a *= 0.5;
  }
  return s;
}
half4 main(float2 p) {
  if (mode < 0.5) {
    // a mottle (fbm, spread to about 0…1) with a fine tooth through it
    float m = clamp((fbm(p * 0.75 / scale + seed) - 0.22) / 0.56, 0.0, 1.0);
    float t = hash(floor(p * 3.6) + seed * 1.7);
    float n = 0.7 * m + 0.3 * t;
    float th = 1.0 - 0.72 * amount;
    return half4(0.0, 0.0, 0.0, half(smoothstep(th, th + 0.04, n)));
  }
  float g = hash(floor(p * 4.2 / scale) + seed);
  return half4(half3(g * amount), half(amount));
}
`

function motifFx(Skia, lib) {
  if (lib.motifFx !== undefined) return lib.motifFx
  let fx = null
  try {
    fx = Skia.RuntimeEffect.Make(FX)
  } catch {
    fx = null
  }
  lib.motifFx = fx
  return fx
}

function fxRect(Skia, lib, c, u, v, mode, amount, scale, seed, blend) {
  const fx = motifFx(Skia, lib)
  if (!fx || amount <= 0) return
  const p = Skia.Paint()
  p.setShader(fx.makeShader([mode, amount, scale, seed]))
  p.setBlendMode(blend)
  c.drawRect(rect(Skia, 0, 0, u, v), p)
}

// a plate: what `draw` prints, in its own layer, its ink breaking up where it didn't take
function plate(Skia, lib, c, u, v, breakup, scale, seed, draw) {
  c.saveLayer()
  draw()
  fxRect(Skia, lib, c, u, v, 0, breakup, scale, seed, BlendMode.DstOut)
  c.restore()
}

const grain = (Skia, lib, c, u, v, amount, seed) => fxRect(Skia, lib, c, u, v, 1, amount * 0.6, 1, seed, BlendMode.Overlay)

// paint with a soft edge: a blur `sigma` pt
function soft(Skia, color, sigma) {
  const p = fill(Skia, color)
  if (sigma > 0.01) p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true))
  return p
}

// points about (ox, oy), turned by t (rad)
const turnAbout = (ox, oy, t) => {
  const cs = Math.cos(t)
  const sn = Math.sin(t)
  return (x, y) => [ox + x * cs - y * sn, oy + x * sn + y * cs]
}

// A paddle leaf from its base at (ox, oy) out along angle t (rad, 0 = right): narrow where it
// joins, widening to a round tip, its length bending `bend` (pt at its tip, + to its left side).
// len × wid pt.
function paddle(Skia, ox, oy, t, len, wid, bend) {
  const cs = Math.cos(t)
  const sn = Math.sin(t)
  const k = (bend || 0) / Math.max(1e-3, len * len)
  const P = (x, y) => {
    const yy = y - k * x * x
    return [ox + x * cs - yy * sn, oy + x * sn + yy * cs]
  }
  const w0 = wid * 0.36
  const b = Skia.PathBuilder.Make()
  b.moveTo(...P(-wid * 0.15, -w0 / 2))
  b.cubicTo(...P(len * 0.22, -w0 / 2), ...P(len * 0.36, -wid / 2), ...P(len * 0.58, -wid / 2))
  b.cubicTo(...P(len * 0.86, -wid / 2), ...P(len, -wid * 0.3), ...P(len, 0))
  b.cubicTo(...P(len, wid * 0.3), ...P(len * 0.86, wid / 2), ...P(len * 0.58, wid / 2))
  b.cubicTo(...P(len * 0.36, wid / 2), ...P(len * 0.22, w0 / 2), ...P(-wid * 0.15, w0 / 2))
  b.close()
  return b.build()
}

// An almond leaf (two arcs meeting at points), from (ox, oy) out along t: len long, wid wide.
function almond(Skia, ox, oy, t, len, wid) {
  const P = turnAbout(ox, oy, t)
  const b = Skia.PathBuilder.Make()
  b.moveTo(...P(0, 0))
  b.cubicTo(...P(len * 0.25, -wid * 0.62), ...P(len * 0.7, -wid * 0.62), ...P(len, 0))
  b.cubicTo(...P(len * 0.7, wid * 0.62), ...P(len * 0.25, wid * 0.62), ...P(0, 0))
  b.close()
  return b.build()
}

// --- plant -----------------------------------------------------------------------------------

const PLANT = {
  pairs: d(4, 3, 7, 1, 'Leaf pairs'),
  length: d(0.34, 0.2, 0.5, 0.01, 'Leaf length'),
  width: d(0.115, 0.05, 0.18, 0.002, 'Leaf width'),
  bend: d(0.3, -1, 1.5, 0.05, 'Leaves curl up'),
  stem: d(0.6, 0.35, 0.85, 0.01, 'Height'),
  lean: d(0, -0.35, 0.35, 0.01, 'Lean'),
  misregister: d(1.1, 0, 3, 0.05, 'Out of register (pt)'),
  inkBreakup: d(0.55, 0, 1, 0.01, 'Ink texture'),
  caption: d(0, 0, 1, 1, 'Caption', ['Off', 'On']),
}

function plantMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : PLANT[k].default)
  const { ground, a, b, type: ty } = P.palette
  const seed = seedOf(mail)
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  grain(Skia, lib, c, u, v, 0.4, seed + 3)
  // the plant: a stem rising from the foot, paired paddle leaves up it, one at its tip — sized to
  // the stamp's height, so it stands the same in a wide stamp as a tall one
  const S = Math.min(u, v * 0.84)
  const n = Math.round(p('pairs'))
  const cx = u * 0.5
  const top = v * (1 - p('stem'))
  const lean = p('lean') * S * 0.35
  const L = S * p('length')
  const W = S * p('width')
  const at = (t) => {
    // a point t up the stem (0 at the foot … 1 at its tip), and the stem's heading there
    const x = cx + lean * t * t
    const y = v + 2 - (v + 2 - top) * t
    return [x, y, Math.atan2(-(v + 2 - top), 2 * lean * t)]
  }
  const shapes = []
  // the stem, tapering
  const stem = Skia.PathBuilder.Make()
  const steps = 16
  const side = (sgn) => {
    const pts = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const [x, y] = at(t)
      const w = (W * (0.5 - 0.22 * t)) / 2
      pts.push([x + sgn * w, y])
    }
    return pts
  }
  const left = side(-1)
  const right = side(1).reverse()
  left.forEach(([x, y], i) => (i ? stem.lineTo(x, y) : stem.moveTo(x, y)))
  right.forEach(([x, y]) => stem.lineTo(x, y))
  stem.close()
  shapes.push(stem.build())
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5
    // the lower leaves reach out wider and longer, the upper ones rise and shorten
    const k = 1 - 0.38 * f
    const rise = (70 - 34 * f) * (Math.PI / 180)
    for (const sgn of [-1, 1]) {
      const j = i * 2 + (sgn > 0 ? 1 : 0)
      const t = 0.1 + 0.7 * f + (sgn > 0 ? 0.05 : 0)
      const [x, y] = at(Math.min(0.94, t))
      const ang = -Math.PI / 2 + sgn * rise + (rnd(seed, j, 1) - 0.5) * 0.1
      const len = L * k * (0.93 + 0.14 * rnd(seed, j, 2)) * (i === 0 ? 0.8 : 1)
      // curling up at their tips: toward the sky, whichever side they're on
      shapes.push(paddle(Skia, x, y, ang, len, W * (0.9 + 0.12 * k), sgn * p('bend') * W))
    }
  }
  const [tx, ty0] = at(1)
  shapes.push(paddle(Skia, tx, ty0 + W * 0.4, -Math.PI / 2 + p('lean') * 0.25, L * 0.58, W))
  // two plates: the red, out of register, under the near-black — each breaking up on its own
  const mis = p('misregister')
  const tex = p('inkBreakup')
  plate(Skia, lib, c, u, v, tex * 0.4, 0.8, seed + 11, () => {
    c.save()
    c.translate(mis, -mis * 0.55)
    for (const s of shapes) c.drawPath(s, fill(Skia, b))
    c.restore()
  })
  plate(Skia, lib, c, u, v, tex, 0.7, seed + 29, () => {
    for (const s of shapes) c.drawPath(s, fill(Skia, a))
  })
  if (p('caption') > 0.5) {
    const o = { font: 'inter', size: u * 0.05 * typeK(P), weight: 600, color: ty, tracking: 0.08 }
    type(Skia, lib, c, caps(cityOf(P, mail)), u * 0.075, v * 0.06, o)
  }
}

// --- shadow ----------------------------------------------------------------------------------

const SHADOW = {
  style: d(0, 0, 1, 1, 'Shadows of', ['Leaves', 'Shapes']),
  blur: d(1, 0.3, 2.5, 0.05, 'Softness'),
  count: d(1, 0.4, 2, 0.05, 'How many'),
  scale: d(1, 0.5, 1.8, 0.05, 'Scale'),
  seed: d(0, 0, 40, 1, 'Variation'),
  grain: d(0.55, 0, 1, 0.01, 'Grain'),
}

function shadowMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : SHADOW[k].default)
  const { ground, a } = P.palette
  const seed = seedOf(mail, p('seed'))
  const m = Math.min(u, v)
  const sc = p('scale')
  const blur = p('blur')
  const leaves = Math.round(p('style')) === 0
  // the caption's corner, kept clear of the shapes so its words read
  const inCorner = (x, y) => x > u * 0.52 && y < v * 0.3
  if (leaves) {
    // dappled light through leaves: the canopy's shadow over most of it, the light coming through
    // its gaps in soft spots, and a broad patch of sun where it thins
    c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, a))
    const sunX = u * (0.25 + 0.5 * rnd(seed, 1, 30))
    const sunY = v * (0.6 + 0.3 * rnd(seed, 2, 30))
    c.save()
    c.translate(sunX, sunY)
    c.rotate(-20 + 40 * rnd(seed, 3, 30), 0, 0)
    const sun = Skia.PathBuilder.Make()
    sun.addOval(rect(Skia, -m * 0.55 * sc, -m * 0.26 * sc, m * 1.1 * sc, m * 0.52 * sc))
    c.drawPath(sun.build(), soft(Skia, ground, m * 0.08 * blur))
    c.restore()
    for (let layer = 0; layer < 2; layer++) {
      const sigma = m * (layer === 0 ? 0.045 : 0.022) * blur
      const paint = soft(Skia, ground, sigma)
      const per = Math.round((layer === 0 ? 16 : 26) * p('count'))
      const gaps = Skia.PathBuilder.Make()
      for (let i = 0; i < per; i++) {
        const k = layer * 101 + i
        const x = u * rnd(seed, k, 31)
        const y = v * rnd(seed, k, 32)
        if (inCorner(x, y)) continue
        const r = m * sc * (layer === 0 ? 0.07 + 0.08 * rnd(seed, k, 33) : 0.03 + 0.045 * rnd(seed, k, 33))
        // nearer the patch of sun, the gaps open wider
        const near = 1 + 0.8 * Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / (m * 0.8))
        gaps.addOval(rect(Skia, x - r * near, y - r * near * 0.6, 2 * r * near, 1.2 * r * near))
      }
      c.drawPath(gaps.build(), paint)
    }
  } else {
    // shapes: a few great soft forms on the light, and a long sweep of shadow across them
    c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
    const n = Math.max(2, Math.round(4 * p('count')))
    let placed = 0
    for (let i = 0; placed < n && i < n * 4; i++) {
      const cx = u * (0.05 + 0.9 * rnd(seed, i, 11))
      const cy = v * (0.1 + 0.85 * rnd(seed, i, 12))
      if (inCorner(cx, cy)) continue
      placed++
      const rx = m * sc * (0.2 + 0.22 * rnd(seed, i, 13))
      const ry = rx * (0.45 + 0.4 * rnd(seed, i, 14))
      c.save()
      c.translate(cx, cy)
      c.rotate(rnd(seed, i, 15) * 180, 0, 0)
      const ob = Skia.PathBuilder.Make()
      ob.addOval(rect(Skia, -rx, -ry, 2 * rx, 2 * ry))
      c.drawPath(ob.build(), soft(Skia, a, m * 0.06 * blur))
      c.restore()
    }
    // the sweep: in from the lower left, out at the right below the corner
    const sw = Skia.PathBuilder.Make()
    sw.moveTo(-u * 0.1, v * (0.55 + 0.25 * rnd(seed, 1, 16)))
    sw.quadTo(u * (0.35 + 0.2 * rnd(seed, 2, 16)), v * (0.35 + 0.15 * rnd(seed, 3, 16)), u * 1.1, v * (0.45 + 0.2 * rnd(seed, 4, 16)))
    sw.lineTo(u * 1.1, v * 1.1)
    sw.lineTo(-u * 0.1, v * 1.1)
    sw.close()
    c.drawPath(sw.build(), soft(Skia, a, m * 0.05 * blur))
    // and a soft bright fold of light through it, as in a curtain
    const fold = Skia.PathBuilder.Make()
    const fx = u * (0.3 + 0.4 * rnd(seed, 5, 16))
    fold.moveTo(fx, v * 1.1)
    fold.quadTo(fx + u * 0.12, v * 0.6, fx + u * 0.42, v * 0.2)
    const lp = stroke(Skia, ground, m * 0.035)
    lp.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, m * 0.025 * blur, true))
    lp.setAlphaf(0.7)
    c.drawPath(fold.build(), lp)
  }
  // the thin bright lines of a window frame, faint
  for (let i = 0; i < 2; i++) {
    const x = u * (0.18 + 0.4 * i + 0.1 * rnd(seed, i, 17))
    const lp = soft(Skia, ground, m * 0.006 * blur)
    lp.setAlphaf(0.3)
    c.drawRect(rect(Skia, x, 0, m * 0.009, v), lp)
  }
  grain(Skia, lib, c, u, v, p('grain'), seed + 5)
  // the caption, small, up in the corner: where, and who — light on the shadow, dark on the light
  const o = { font: face(P, 'inter'), size: m * 0.068 * typeK(P), weight: heavy(P, 600), color: leaves ? ground : a, tracking: -0.01 }
  const l1 = cityOf(P, mail)
  const l2 = captionOf(P, mail)
  o.size = Math.min(o.size, fitSize(Skia, lib, l1, o, u * 0.44), fitSize(Skia, lib, l2, o, u * 0.44))
  const ch = capHeight(Skia, lib, o.font, o.size)
  type(Skia, lib, c, l1, u - m * 0.07, m * 0.08, { ...o, align: 'right' })
  type(Skia, lib, c, l2, u - m * 0.07, m * 0.08 + ch * 1.45, { ...o, align: 'right' })
}

// --- dotgrid ---------------------------------------------------------------------------------

const DOTGRID = {
  variant: d(0, 0, 1, 1, 'Dots', ['Over a field', 'Pieces of it']),
  cols: d(6, 3, 12, 1, 'Across'),
  rows: d(0, 0, 12, 1, 'Down (0: to fit)'),
  dot: d(0.62, 0.3, 0.95, 0.01, 'Dot size'),
  blur: d(1, 0.3, 2.5, 0.05, 'Softness'),
  seed: d(0, 0, 40, 1, 'Variation'),
}

// a blurred field: the ground, darker soft forms over it (a figure in the half-dark)
function field(Skia, c, x, y, w, h, base, dark, sigma, seed, cover) {
  c.drawRect(rect(Skia, x, y, w, h), fill(Skia, base))
  const m = Math.min(w, h)
  const paint = soft(Skia, dark, sigma)
  for (let i = 0; i < 6; i++) {
    const cx = x + w * (0.05 + 0.9 * rnd(seed, i, 21))
    const cy = y + h * (0.05 + 0.9 * rnd(seed, i, 22))
    const rx = m * (0.18 + 0.3 * rnd(seed, i, 23)) * (cover || 1)
    const ry = rx * (0.4 + 0.6 * rnd(seed, i, 24))
    c.save()
    c.translate(cx, cy)
    c.rotate(rnd(seed, i, 25) * 180, 0, 0)
    const ob = Skia.PathBuilder.Make()
    ob.addOval(rect(Skia, -rx, -ry, 2 * rx, 2 * ry))
    c.drawPath(ob.build(), paint)
    c.restore()
  }
}

function dotgridMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : DOTGRID[k].default)
  const { ground, a, b, type: ty } = P.palette
  const seed = seedOf(mail, p('seed'))
  const m = Math.min(u, v)
  const variant = Math.round(p('variant'))
  const cols = Math.round(p('cols'))
  if (variant === 0) {
    // the field across the whole stamp, and a grid of paper-white dots over it
    field(Skia, c, 0, 0, u, v, ground, a, m * 0.09 * p('blur'), seed)
    const pad = u * 0.07
    const cell = (u - 2 * pad) / cols
    const rows = Math.round(p('rows')) || Math.max(1, Math.round((v - 2 * pad) / cell))
    const oy = (v - rows * cell) / 2
    const dots = Skia.PathBuilder.Make()
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) dots.addCircle(pad + (k + 0.5) * cell, oy + (r + 0.5) * cell, (cell * p('dot')) / 2)
    c.drawPath(dots.build(), fill(Skia, b))
  } else {
    // paper, and on it a grid of dots, each a piece of the one blurred field behind
    c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
    const gw = u * 0.66
    const cell = gw / cols
    const rows = Math.round(p('rows')) || Math.max(1, Math.round((v * 0.5) / cell))
    const gh = rows * cell
    const ox = (u - gw) / 2
    const oy = (v - gh) / 2
    const dots = Skia.PathBuilder.Make()
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) dots.addCircle(ox + (k + 0.5) * cell, oy + (r + 0.5) * cell, (cell * p('dot')) / 2)
    const clip = dots.build()
    c.save()
    c.clipPath(clip, 1, true)
    field(Skia, c, ox - cell, oy - cell, gw + 2 * cell, gh + 2 * cell, b, a, m * 0.07 * p('blur'), seed, 0.7)
    c.restore()
    // the words, small and bold, above and below
    const o = { font: face(P, 'inter'), size: m * 0.062 * typeK(P), weight: heavy(P, 800), color: ty, tracking: -0.02 }
    const top = caps(captionOf(P, mail))
    const foot = `${caps(cityOf(P, mail))}.`
    o.size = Math.min(o.size, fitSize(Skia, lib, top, o, gw), fitSize(Skia, lib, foot, o, gw))
    const ch = capHeight(Skia, lib, o.font, o.size)
    type(Skia, lib, c, top, u / 2, oy - ch - (oy - ch) * 0.42, { ...o, align: 'center' })
    type(Skia, lib, c, foot, u / 2, oy + gh + (v - oy - gh - ch) * 0.42, { ...o, align: 'center' })
  }
  grain(Skia, lib, c, u, v, 0.45, seed + 9)
}

// --- halftone --------------------------------------------------------------------------------

const HALFTONE = {
  object: d(0, 0, 2, 1, 'Object', ['Lemon', 'Orange', 'Moon']),
  screen: d(0, 0, 1, 1, 'Printed as', ['Halftone dots', 'Pixel mosaic']),
  pitch: d(1.25, 0.7, 2.6, 0.05, 'Dot pitch (pt)'),
  size: d(0.86, 0.4, 1.3, 0.01, 'Size'),
  sit: d(0.74, 0.4, 1.1, 0.01, 'Sits down to'),
  light: d(215, 0, 360, 5, 'Light from (°)'),
}

// what each object is called, under it
const OBJECT_NAMES = ['lemon', 'orange', 'moon']

// the object's outline: an upright lemon (its tip at the foot), an orange, the moon
function objectPath(Skia, kind, cx, cy, rx, ry) {
  const b = Skia.PathBuilder.Make()
  b.addOval(rect(Skia, cx - rx, cy - ry, 2 * rx, 2 * ry))
  if (kind !== 0) return b.build()
  // a lemon's tip: a small rounded point at its foot, eased into the rind
  const t = Skia.PathBuilder.Make()
  t.moveTo(cx - rx * 0.3, cy + ry * 0.9)
  t.cubicTo(cx - rx * 0.14, cy + ry * 1.0, cx - rx * 0.09, cy + ry * 1.04, cx - rx * 0.07, cy + ry * 1.1)
  t.cubicTo(cx - rx * 0.05, cy + ry * 1.15, cx + rx * 0.05, cy + ry * 1.15, cx + rx * 0.07, cy + ry * 1.1)
  t.cubicTo(cx + rx * 0.09, cy + ry * 1.04, cx + rx * 0.14, cy + ry * 1.0, cx + rx * 0.3, cy + ry * 0.9)
  t.close()
  return Skia.Path.MakeFromOp(b.build(), t.build(), PathOp.Union) || b.build()
}

const hexRGB = (h) => [1, 3, 5].map((o) => parseInt(String(h).slice(o, o + 2), 16) / 255)

function halftoneMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : HALFTONE[k].default)
  const { ground, a, b, type: ty } = P.palette
  const seed = seedOf(mail)
  const kind = Math.round(p('object'))
  const mosaic = Math.round(p('screen')) === 1
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // big, and cropped by the top edge: its foot sits `sit` of the way down, the label under it
  const rx = (p('size') * 0.5 * Math.min(u, 1.3 * v))
  const ry = kind === 0 ? rx * 1.12 : rx
  const cx = u / 2
  const cy = v * p('sit') - ry * (kind === 0 ? 1.1 : 1)
  const shape = objectPath(Skia, kind, cx, cy, rx, ry)
  // its light: a lit sphere, a soft highlight, for the moon a hard terminator and craters
  const la = (p('light') * Math.PI) / 180
  const Lv = [Math.cos(la) * 0.75, Math.sin(la) * 0.75, 0.66]
  const ln = Math.hypot(...Lv)
  const [Lx, Ly, Lz] = Lv.map((q) => q / ln)
  const hz0 = Lz + 1
  const hl = Math.hypot(Lx, Ly, hz0)
  const craters = kind === 2 ? [[-0.32, 0.18, 0.17], [0.22, -0.18, 0.12], [0.02, 0.45, 0.1], [0.4, 0.3, 0.08], [-0.1, -0.5, 0.09]] : []
  const inside = (x, y) => {
    const nx = (x - cx) / rx
    const ny = (y - cy) / ry
    if (nx * nx + ny * ny <= 1) return true
    // the lemon's tip
    if (kind !== 0 || y < cy + ry * 0.88 || y > cy + ry * 1.14) return false
    return Math.abs(x - cx) < rx * (0.3 - 0.24 * Math.min(1, (y - cy - ry * 0.88) / (ry * 0.24)))
  }
  const darkAt = (x, y) => {
    const nx = Math.max(-1, Math.min(1, (x - cx) / rx))
    const ny = Math.max(-1, Math.min(1, (y - cy) / ry))
    const rr = Math.min(1, nx * nx + ny * ny)
    const nz = Math.sqrt(1 - rr)
    const lam = Math.max(0, nx * Lx + ny * Ly + nz * Lz)
    const spec = Math.pow(Math.max(0, (nx * Lx + ny * Ly + nz * hz0) / hl), 10)
    let dark = kind === 2 ? (lam < 0.1 ? 0.92 : 0.08 + 0.7 * (1 - lam)) : 0.07 + 0.88 * (1 - lam)
    dark -= 0.32 * spec
    for (const [kx, ky, kr] of craters) {
      const dd = Math.hypot(nx - kx, ny - ky)
      if (dd < kr) dark += 0.24 * (1 - (dd / kr) * (dd / kr))
    }
    // the rind's own unevenness
    dark += (rnd(seed, Math.round(x * 3.1) * 977 + Math.round(y * 3.1), 37) - 0.5) * 0.06
    return Math.min(1, Math.max(0, dark))
  }
  const pitch = p('pitch')
  if (!mosaic) {
    // the object's paper, its shading in dots on a 45° screen (each as big as the shade under
    // it), and a fine line round it
    c.drawPath(shape, fill(Skia, b))
    c.save()
    c.clipPath(shape, 1, true)
    const dots = Skia.PathBuilder.Make()
    const e = pitch / Math.SQRT2
    const span = Math.ceil((u + v) / e) + 2
    for (let i = -span; i <= span; i++) {
      for (let j = -span; j <= span; j++) {
        const x = cx + (i - j) * e
        const y = (i + j) * e
        if (x < -pitch || x > u + pitch || y < -pitch || y > v + pitch) continue
        const dk = darkAt(x, y)
        const r = pitch * 0.5 * Math.sqrt(dk) * 1.16
        if (r > pitch * 0.05) dots.addCircle(x, y, Math.min(r, pitch * 0.72))
      }
    }
    c.drawPath(dots.build(), fill(Skia, a))
    c.restore()
    c.drawPath(shape, stroke(Skia, a, Math.min(u, v) * 0.011))
  } else {
    // a pixel mosaic: square cells, each one colour between its light and its shade, the
    // outline stepped where the cells meet the ground
    const cell = pitch * 2.2
    const B = hexRGB(b)
    const A = hexRGB(a)
    for (let y = 0; y < v; y += cell) {
      for (let x = (u / 2) % cell - cell; x < u; x += cell) {
        const mx = x + cell / 2
        const my = y + cell / 2
        if (!inside(mx, my)) continue
        const dk = darkAt(mx, my)
        const j = (rnd(seed, Math.round(x * 7 + y * 131), 31) - 0.5) * 0.1
        const t = Math.min(1, Math.max(0, dk * 0.9 + j))
        const cp = Skia.Paint()
        cp.setColor(Skia.Color([B[0] + (A[0] - B[0]) * t, B[1] + (A[1] - B[1]) * t, B[2] + (A[2] - B[2]) * t, 1].map((q) => Math.min(1, Math.max(0, q)))))
        c.drawRect(rect(Skia, x - 0.02, y - 0.02, cell + 0.04, cell + 0.04), cp)
      }
    }
  }
  // its name, small, in italic, under it (the stamp is about the thing in it, not the place)
  const label = P.caption !== undefined && P.caption !== null ? P.caption : OBJECT_NAMES[kind] || ''
  const o = { font: face(P, 'instrumentserif'), size: Math.min(u, v) * 0.1 * typeK(P), weight: 400, color: ty, tracking: 0, italic: true }
  o.size = Math.min(o.size, fitSize(Skia, lib, label, o, u * 0.7))
  const bottom = Math.min(v, cy + ry * (kind === 0 ? 1.14 : 1))
  const ch = capHeight(Skia, lib, o.font, o.size)
  type(Skia, lib, c, label, u / 2, Math.min(v * 0.93 - ch, bottom + (v - bottom - ch) * 0.48), { ...o, align: 'center' })
}

// --- silhouette ------------------------------------------------------------------------------

const ICONS = ['Cup', 'Flower', 'Moon', 'Leaf']
const SILHOUETTE = {
  icon: d(0, 0, 3, 1, 'Silhouette', ICONS),
  size: d(0.66, 0.35, 0.95, 0.01, 'Size'),
  title: d(1, 0, 1, 1, 'Title', ['Off', 'On']),
}

// each icon in a unit box about (0, 0), ±0.5 across, drawn at s pt to the unit
function drawIcon(Skia, c, kind, x, y, s, ink, ground) {
  const P = (px, py) => [x + px * s, y + py * s]
  if (kind === 0) {
    // a mug: a body a little narrower at its foot, its rim a fine line, a round handle
    const b = Skia.PathBuilder.Make()
    b.moveTo(...P(-0.36, -0.3))
    b.lineTo(...P(0.3, -0.3))
    b.cubicTo(...P(0.3, -0.05), ...P(0.29, 0.18), ...P(0.24, 0.3))
    b.cubicTo(...P(0.21, 0.37), ...P(0.15, 0.38), ...P(0.08, 0.38))
    b.lineTo(...P(-0.14, 0.38))
    b.cubicTo(...P(-0.21, 0.38), ...P(-0.27, 0.37), ...P(-0.3, 0.3))
    b.cubicTo(...P(-0.35, 0.18), ...P(-0.36, -0.05), ...P(-0.36, -0.3))
    b.close()
    c.drawPath(b.build(), fill(Skia, ink))
    const h = Skia.PathBuilder.Make()
    h.addOval(rect(Skia, ...P(0.12, -0.2), 0.36 * s, 0.38 * s))
    const hole = Skia.PathBuilder.Make()
    hole.addOval(rect(Skia, ...P(0.2, -0.11), 0.2 * s, 0.2 * s))
    const handle = Skia.Path.MakeFromOp(h.build(), hole.build(), PathOp.Difference)
    if (handle) c.drawPath(handle, fill(Skia, ink))
    const rim = Skia.PathBuilder.Make()
    rim.addOval(rect(Skia, ...P(-0.33, -0.31), 0.6 * s, 0.075 * s))
    c.drawPath(rim.build(), stroke(Skia, ground, 0.018 * s))
    return
  }
  if (kind === 1) {
    // a flower: six round petals about an eye, a stem, a leaf at its foot
    const cy = -0.17
    const st = Skia.PathBuilder.Make()
    st.moveTo(...P(-0.018, cy))
    st.lineTo(...P(0.018, cy))
    st.lineTo(...P(0.03, 0.5))
    st.lineTo(...P(-0.03, 0.5))
    st.close()
    c.drawPath(st.build(), fill(Skia, ink))
    c.drawPath(almond(Skia, ...P(0.01, 0.4), -0.75, 0.26 * s, 0.13 * s), fill(Skia, ink))
    c.drawPath(almond(Skia, ...P(-0.01, 0.46), Math.PI + 0.6, 0.2 * s, 0.1 * s), fill(Skia, ink))
    const petals = Skia.PathBuilder.Make()
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2 - Math.PI / 2
      petals.addCircle(...P(Math.cos(t) * 0.19, cy + Math.sin(t) * 0.19), 0.135 * s)
    }
    c.drawPath(petals.build(), fill(Skia, ink))
    c.drawCircle(...P(0, cy), 0.085 * s, fill(Skia, ground))
    c.drawCircle(...P(0, cy), 0.04 * s, fill(Skia, ink))
    return
  }
  if (kind === 2) {
    // the moon, a crescent, and a few small stars
    const o = Skia.PathBuilder.Make()
    o.addCircle(...P(-0.06, 0.02), 0.4 * s)
    const bite = Skia.PathBuilder.Make()
    bite.addCircle(...P(0.12, -0.06), 0.35 * s)
    const moon = Skia.Path.MakeFromOp(o.build(), bite.build(), PathOp.Difference)
    if (moon) c.drawPath(moon, fill(Skia, ink))
    for (const [sx, sy, r] of [[0.3, -0.32, 0.075], [0.42, 0.02, 0.05], [0.44, 0.3, 0.035]]) {
      const b = Skia.PathBuilder.Make()
      const [qx, qy] = P(sx, sy)
      const R = r * s
      const k = R * 0.22
      b.moveTo(qx, qy - R)
      b.quadTo(qx + k, qy - k, qx + R, qy)
      b.quadTo(qx + k, qy + k, qx, qy + R)
      b.quadTo(qx - k, qy + k, qx - R, qy)
      b.quadTo(qx - k, qy - k, qx, qy - R)
      b.close()
      c.drawPath(b.build(), fill(Skia, ink))
    }
    return
  }
  // a leaf: an almond on a short stalk, its midrib and veins cut out of it
  const t = -Math.PI / 2 + 0.5
  const [bx, by] = P(-0.2, 0.42)
  const len = 0.92 * s
  c.drawPath(almond(Skia, bx, by, t, len, len * 0.5), fill(Skia, ink))
  const stalk = Skia.PathBuilder.Make()
  stalk.moveTo(bx, by)
  stalk.lineTo(bx - Math.cos(t) * 0.12 * s, by - Math.sin(t) * 0.12 * s)
  c.drawPath(stalk.build(), stroke(Skia, ink, 0.035 * s))
  const vein = Skia.PathBuilder.Make()
  const T = turnAbout(bx, by, t)
  vein.moveTo(...T(len * 0.04, 0))
  vein.lineTo(...T(len * 0.9, 0))
  for (let i = 1; i <= 4; i++) {
    const f = 0.14 + i * 0.16
    for (const sg of [-1, 1]) {
      vein.moveTo(...T(len * f, 0))
      vein.lineTo(...T(len * (f + 0.13), sg * len * 0.17 * (1 - Math.abs(f - 0.45))))
    }
  }
  const vp = stroke(Skia, ground, 0.018 * s)
  vp.setStrokeCap(1)
  c.drawPath(vein.build(), vp)
}

function silhouetteMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : SILHOUETTE[k].default)
  const { ground, a, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  const kind = Math.round(p('icon'))
  const m = Math.min(u, v)
  let top = v * 0.06
  if (p('title') > 0.5) {
    // the title names the silhouette; a place, if the design gives one, goes in the small print
    const title = `THE ${ICONS[kind].toUpperCase()}`
    const o = { font: face(P, 'inter'), size: m * 0.14 * typeK(P), weight: heavy(P, 800), color: ty, tracking: -0.01 }
    o.size = Math.min(o.size, fitSize(Skia, lib, title, o, u * 0.86))
    const t = type(Skia, lib, c, title, u / 2, v * 0.075, { ...o, align: 'center' })
    top = v * 0.075 + t.cap
  }
  // the year, tiny, at the foot; and where it was posted, if the design says
  const yo = { font: 'inter', size: m * 0.055 * typeK(P), weight: 700, color: ty, tracking: 0.02 }
  const ych = capHeight(Skia, lib, 'inter', yo.size)
  const yw = type(Skia, lib, c, String(P.value || ''), u * 0.075, v * 0.93 - ych, yo).w
  const placed = P.caption !== undefined && P.caption !== null ? caps(P.caption) : P.city !== undefined && P.city !== null ? `POSTED IN ${caps(P.city)}` : ''
  if (placed) {
    const po = { ...yo, weight: 600, tracking: 0.06 }
    po.size = Math.min(po.size, fitSize(Skia, lib, placed, po, u * 0.85 - yw - u * 0.06))
    type(Skia, lib, c, placed, u * 0.925, v * 0.93 - capHeight(Skia, lib, 'inter', po.size), { ...po, align: 'right' })
  }
  const room = v * 0.93 - ych - top
  const s = Math.min(u * p('size'), room * 0.92)
  drawIcon(Skia, c, kind, u / 2, top + room / 2 - ych * 0.2, s, a, ground)
}

// --- papercut --------------------------------------------------------------------------------

const PAPERCUT = {
  density: d(1, 0.5, 1.6, 0.05, 'Leaves'),
  flower: d(1, 0.6, 1.5, 0.05, 'Flower size'),
  bands: d(1, 0, 1, 1, 'Bands', ['Off', 'On']),
  credit: d(1, 0, 1, 1, 'Credit line', ['Off', 'On']),
}

// a five-petal rosette with a pierced centre
function rosette(Skia, c, x, y, r, ink, ground) {
  const pet = Skia.PathBuilder.Make()
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2 - Math.PI / 2
    pet.addCircle(x + Math.cos(t) * r * 0.52, y + Math.sin(t) * r * 0.52, r * 0.47)
  }
  c.drawPath(pet.build(), fill(Skia, ink))
  c.drawCircle(x, y, r * 0.3, fill(Skia, ground))
  c.drawCircle(x, y, r * 0.16, fill(Skia, ink))
  const dots = Skia.PathBuilder.Make()
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2
    dots.addCircle(x + Math.cos(t) * r * 0.24, y + Math.sin(t) * r * 0.24, r * 0.035)
  }
  c.drawPath(dots.build(), fill(Skia, ink))
}

function papercutMotif(Skia, lib, c, u, v, mail, P) {
  const p = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : PAPERCUT[k].default)
  const { ground, a, type: ty } = P.palette
  const seed = seedOf(mail)
  const ink = a
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // everything twice, mirrored about the middle
  const both = (draw) => {
    draw()
    c.save()
    c.translate(u, 0)
    c.scale(-1, 1)
    draw()
    c.restore()
  }
  const m = Math.min(u, v)
  const lw = m * 0.018
  // the central V: a band of triangles, stripes and waves, cut inside a pointed shield
  const vt = v * 0.3
  const vb = v * 0.8
  const vx = u * 0.21
  const shield = Skia.PathBuilder.Make()
  shield.moveTo(vx, vt)
  shield.lineTo(u - vx, vt)
  shield.lineTo(u / 2, vb)
  shield.close()
  const sh = shield.build()
  c.drawPath(sh, stroke(Skia, ink, lw * 1.6))
  if (p('bands') > 0.5) {
    c.save()
    c.clipPath(sh, 1, true)
    const H = vb - vt
    // rows of small triangles
    const tri = Skia.PathBuilder.Make()
    const tw = u * 0.06
    for (let row = 0; row < 2; row++) {
      const y = vt + H * (0.05 + row * 0.1)
      for (let x = vx - tw + (row % 2) * tw * 0.5; x < u - vx + tw; x += tw) {
        tri.moveTo(x, y)
        tri.lineTo(x + tw * 0.8, y)
        tri.lineTo(x + tw * 0.4, y + H * 0.075)
        tri.close()
      }
    }
    c.drawPath(tri.build(), fill(Skia, ink))
    // stripes, a wave, and stripes again
    for (const f of [0.27, 0.33]) c.drawRect(rect(Skia, 0, vt + H * f, u, H * 0.03), fill(Skia, ink))
    const wave = Skia.PathBuilder.Make()
    for (const f of [0.45, 0.52]) {
      const y = vt + H * f
      wave.moveTo(0, y)
      for (let x = 0; x <= u; x += u * 0.06) wave.quadTo(x + u * 0.03, y - H * 0.03, x + u * 0.06, y)
    }
    c.drawPath(wave.build(), stroke(Skia, ink, lw))
    for (const f of [0.63, 0.69]) c.drawRect(rect(Skia, 0, vt + H * f, u, H * 0.03), fill(Skia, ink))
    const tip = Skia.PathBuilder.Make()
    for (let x = u / 2 - tw * 1.5; x < u / 2 + tw * 1.5; x += tw) {
      tip.moveTo(x, vt + H * 0.79)
      tip.lineTo(x + tw * 0.8, vt + H * 0.79)
      tip.lineTo(x + tw * 0.4, vt + H * 0.87)
      tip.close()
    }
    c.drawPath(tip.build(), fill(Skia, ink))
    c.restore()
  }
  // the sprig rising from the V's middle
  const sx = u / 2
  const sp = Skia.PathBuilder.Make()
  sp.moveTo(sx, vt + v * 0.02)
  sp.lineTo(sx, v * 0.07)
  c.drawPath(sp.build(), stroke(Skia, ink, lw * 1.2))
  const nLeaves = 3
  for (let i = 0; i < nLeaves; i++) {
    const y = vt - (vt - v * 0.09) * ((i + 0.5) / nLeaves)
    const len = m * (0.13 - i * 0.018)
    both(() => c.drawPath(almond(Skia, sx, y, -Math.PI / 2 - 0.9 + i * 0.12, len, len * 0.42), fill(Skia, ink)))
  }
  c.drawPath(almond(Skia, sx, v * 0.1, -Math.PI / 2, m * 0.1, m * 0.045), fill(Skia, ink))
  // a wreath of leaves along the V's outer edges, pointing out and up
  const ne = Math.max(2, Math.round(5 * p('density')))
  both(() => {
    const ax = vx
    const ay = vt
    const bx = u / 2
    const by = vb
    const ex = bx - ax
    const ey = by - ay
    const el = Math.hypot(ex, ey)
    const out = Math.atan2(ey, ex) + Math.PI / 2 + 0.25
    for (let i = 0; i < ne; i++) {
      const t = 0.12 + (0.7 * i) / Math.max(1, ne - 1)
      const x = ax + ex * t - (ey / el) * lw * 0.6
      const y = ay + ey * t + (ex / el) * lw * 0.6
      const len = m * (0.075 + 0.025 * (1 - t))
      c.drawPath(almond(Skia, x, y, out + (i % 2 ? 0.25 : -0.15) + Math.PI, len, len * 0.46), fill(Skia, ink))
    }
  })
  // vines up each side, leaves along them
  const n = Math.max(3, Math.round(8 * p('density')))
  both(() => {
    const x0 = u * 0.1
    const y0 = v * 0.95
    const x1 = u * 0.08
    const y1 = v * 0.2
    const qx = u * 0.27
    const qy = v * 0.55
    const vine = Skia.PathBuilder.Make()
    vine.moveTo(x0, y0)
    vine.quadTo(qx, qy, x1, y1)
    c.drawPath(vine.build(), stroke(Skia, ink, lw))
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1)
      const s1 = 1 - t
      const x = s1 * s1 * x0 + 2 * s1 * t * qx + t * t * x1
      const y = s1 * s1 * y0 + 2 * s1 * t * qy + t * t * y1
      const dx = 2 * s1 * (qx - x0) + 2 * t * (x1 - qx)
      const dy = 2 * s1 * (qy - y0) + 2 * t * (y1 - qy)
      const h = Math.atan2(dy, dx)
      const sg = i % 2 ? 1 : -1
      const len = m * (0.095 + 0.035 * rnd(seed, i, 41))
      c.drawPath(almond(Skia, x, y, h + sg * 0.75, len, len * 0.46), fill(Skia, ink))
      // every third leaf, a spray of three reaching in toward the middle
      if (i % 3 === 1) {
        const sx2 = x + Math.cos(h - 0.9) * m * 0.07
        const sy2 = y + Math.sin(h - 0.9) * m * 0.07
        const br = Skia.PathBuilder.Make()
        br.moveTo(x, y)
        br.lineTo(sx2, sy2)
        c.drawPath(br.build(), stroke(Skia, ink, lw * 0.7))
        for (const da of [-0.7, 0, 0.7]) c.drawPath(almond(Skia, sx2, sy2, h - 0.9 + da, m * 0.055, m * 0.026), fill(Skia, ink))
      }
    }
  })
  // rosettes in the corners, at the sides, and one at the foot
  const fr = m * 0.085 * p('flower')
  both(() => {
    // two small leaves tucked under the top rosette
    c.drawPath(almond(Skia, u * 0.15, v * 0.09 + fr * 0.8, Math.PI / 2 + 0.6, fr * 1.1, fr * 0.5), fill(Skia, ink))
    c.drawPath(almond(Skia, u * 0.15, v * 0.09 + fr * 0.8, Math.PI / 2 - 0.6, fr * 1.1, fr * 0.5), fill(Skia, ink))
    rosette(Skia, c, u * 0.15, v * 0.09, fr, ink, ground)
    rosette(Skia, c, u * 0.25, v * 0.66, fr * 1.15, ink, ground)
    rosette(Skia, c, u * 0.33, v * 0.9, fr * 0.8, ink, ground)
  })
  rosette(Skia, c, u / 2, v * 0.9, fr * 0.9, ink, ground)
  // scattered seeds, a few
  both(() => {
    const dots = Skia.PathBuilder.Make()
    for (const [x, y] of [[0.34, 0.12], [0.29, 0.22], [0.4, 0.86], [0.18, 0.77], [0.36, 0.5]]) dots.addCircle(u * x, v * y, m * 0.012)
    c.drawPath(dots.build(), fill(Skia, ink))
  })
  if (p('credit') > 0.5) {
    const o = { font: 'librecaslontext', size: m * 0.035 * typeK(P), weight: 600, color: ty, tracking: 0.02 }
    const ch = capHeight(Skia, lib, o.font, o.size)
    type(Skia, lib, c, `Posted at ${cityOf(P, mail)}`, u * 0.04, v - ch - m * 0.025, o)
    type(Skia, lib, c, String(P.value || ''), u * 0.96, v - ch - m * 0.025, { ...o, align: 'right' })
  }
}

export const MORE_MOTIFS = {
  // the sender's own city, drawn: its landmark and skyline, its name (posterCities.js)
  city: CITY_MOTIF,
  // an artwork David picked, printed as an art stamp (posterArtworks.js; hidden: the lab lists
  // the works in their own tab)
  artwork: ARTWORK_MOTIF,
  plant: {
    label: 'Screenprinted plant',
    palettes: [
      { ground: '#3A9C45', a: '#1A1517', b: '#D8253D', type: '#1A1517' },
      { ground: '#F2B9CC', a: '#1D3FA8', b: '#EC5A28', type: '#1D3FA8' },
      { ground: 'sunflower', a: 'ink', b: 'teal', type: 'ink' },
    ],
    params: PLANT,
    draw: plantMotif,
  },
  shadow: {
    label: 'Shadow study',
    palettes: [
      { ground: '#E9B9DF', a: '#3D3BD6', b: '#3D3BD6', type: '#3D3BD6' },
      { ground: '#E1DB4C', a: '#1F5130', b: '#1F5130', type: '#E1DB4C' },
      { ground: '#F3B19B', a: '#B3262E', b: '#B3262E', type: '#B3262E' },
    ],
    params: SHADOW,
    draw: shadowMotif,
  },
  dotgrid: {
    label: 'Dot grid',
    palettes: [
      { ground: '#1F5FE6', a: '#0B1430', b: '#EFEDE6', type: '#0B1430' },
      { ground: '#E7E5E0', a: '#0E1A3C', b: '#2468EE', type: '#151515' },
      { ground: '#F2E8D8', a: '#5B1A10', b: '#EC5A28', type: '#151515' },
    ],
    params: DOTGRID,
    draw: dotgridMotif,
  },
  halftone: {
    label: 'Halftone object',
    palettes: [
      { ground: '#D2AA2C', a: '#1A1A1A', b: '#F3F0E8', type: '#1A1A1A' },
      { ground: '#E4E2DD', a: '#C8681F', b: '#F4C431', type: '#1A1A1A' },
      { ground: '#1D3FA8', a: '#0B1430', b: '#F3EAD7', type: '#F3EAD7' },
    ],
    params: HALFTONE,
    draw: halftoneMotif,
  },
  silhouette: {
    label: 'Silhouette',
    palettes: [
      { ground: '#F1ECDF', a: '#141414', b: '#141414', type: '#141414' },
      { ground: '#FFFFFF', a: '#141414', b: '#141414', type: '#141414' },
      { ground: '#D9D3F2', a: '#1D3FA8', b: '#1D3FA8', type: '#1D3FA8' },
    ],
    params: SILHOUETTE,
    draw: silhouetteMotif,
  },
  papercut: {
    label: 'Papercut',
    palettes: [
      { ground: '#C9332C', a: '#F2E8D5', b: '#F2E8D5', type: '#F2E8D5' },
      { ground: '#1D3FA8', a: '#F3EAD7', b: '#F3EAD7', type: '#F3EAD7' },
      { ground: '#0F7F5C', a: '#F4E9D2', b: '#F4E9D2', type: '#F4E9D2' },
    ],
    params: PAPERCUT,
    draw: papercutMotif,
  },
}
