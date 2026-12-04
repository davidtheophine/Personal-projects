// Poster stamps: each a small poster printed in a few flat, bright inks — a sun going down over
// the sea, Mount Fuji, concentric rings, a field of cherry blossom, modernist blocks, a patterned
// oval, a snowflake on an engraved field, a swallow (and more in posterMotifs.js, the sender's
// own city among them) — with big type: a denomination, the city the letter came from, and a
// line or two of small print. Their words and their pictures tell one story: a stamp of a
// particular place or thing is named for it (MOUNT FUJI), the sender's city only in its small
// print. Drawn from paths and type only (no photos), inside a thin white margin on perforated
// stamp paper (stamps.js `poster`).
//
// Every mail has its own (BY_MAIL), so the shelf is never two of a kind in a row.
//
// A poster is a design (the Stamp Lab in the studio edits them): { motif, palette (inks by role:
// ground, a, b, type), value + unit (the denomination), city + caption (its words; the mail's own
// by default), font + weight (its big type), params (the motif's own dials, POSTER_PARAMS), format
// (its shape), margin (a white margin, or printed to the perforations), perf (the perforation's
// holes), texture (how it's printed: grain, the ink breaking up, a halftone screen) }. Stamps saved in
// the lab and put in the app (stampDesigns.js) override the defaults here, mail by mail.

import { BlendMode } from './enums.js'
import SENT from './stampDesigns.js'
import { MORE_MOTIFS } from './posterMotifs.js'
import { hash, fill, stroke, rect, poly, rnd, capHeight, type, fitSize, sideways, upsideDown, caps, handle, blossoms, cubicPoints, xAtY, cloudBand, sakuraPath } from './posterKit.js'

/** The inks: flat print colours, each strong on its own. */
export const POSTER_INKS = {
  cobalt: '#1D4FB8',
  vermilion: '#EC5A28',
  teal: '#0F8F82',
  scarlet: '#D62631',
  sunflower: '#F4B71E',
  cream: '#F3EAD7',
  lavender: '#A9A3E6',
  violet: '#4B3FB8',
  ink: '#17171A',
  white: '#FFFFFF',
}

/** Stamp shapes: [w, h] pt at size 1. */
export const POSTER_FORMATS = { portrait: [50, 62], tall: [44, 64], square: [54, 54], landscape: [66, 48] }
/** Faces for the big type. */
export const POSTER_FONTS = ['inter', 'spacegrotesk', 'oswald', 'instrumentserif', 'dmserifdisplay', 'fraunces', 'librecaslontext', 'ibmplexmono']

/** The motifs, and the inks each is printed in (by role: ground, a, b, type). */
export const POSTER_MOTIFS = {
  sun: {
    label: 'Sun over the sea',
    palettes: [
      { ground: 'cream', a: 'vermilion', b: 'cobalt', type: 'ink' },
      { ground: 'sunflower', a: 'scarlet', b: 'teal', type: 'ink' },
      { ground: 'lavender', a: 'scarlet', b: 'cobalt', type: 'ink' },
    ],
  },
  peak: {
    label: 'Mount Fuji',
    palettes: [
      { ground: 'sunflower', a: 'cobalt', b: 'scarlet', type: 'ink' },
      { ground: 'teal', a: 'ink', b: 'vermilion', type: 'white' },
      { ground: 'cream', a: 'cobalt', b: 'vermilion', type: 'ink' },
    ],
  },
  rings: {
    label: 'Concentric',
    palettes: [
      { ground: 'vermilion', a: 'ink', b: 'cream', type: 'ink', shape: 'hex' },
      { ground: 'cobalt', a: 'sunflower', b: 'scarlet', type: 'white', shape: 'circle' },
      { ground: 'sunflower', a: 'ink', b: 'scarlet', type: 'ink', shape: 'hex' },
    ],
  },
  blossom: {
    label: 'Blossom field',
    palettes: [
      { ground: 'cream', a: 'scarlet', b: 'white', type: 'ink' },
      { ground: 'white', a: 'cobalt', b: 'white', type: 'ink' },
      { ground: 'cream', a: 'teal', b: 'white', type: 'ink' },
    ],
  },
  blocks: {
    label: 'Modernist blocks',
    palettes: [
      { ground: 'white', a: 'cobalt', b: 'scarlet', type: 'ink' },
      { ground: 'cream', a: 'teal', b: 'vermilion', type: 'ink' },
      { ground: 'sunflower', a: 'ink', b: 'scarlet', type: 'ink' },
    ],
  },
  oval: {
    label: 'Patterned oval',
    palettes: [
      { ground: 'white', a: 'lavender', b: 'violet', type: 'ink' },
      { ground: 'cream', a: 'scarlet', b: 'white', type: 'ink' },
      { ground: 'white', a: 'sunflower', b: 'vermilion', type: 'ink' },
    ],
  },
  snow: {
    label: 'Snowflake',
    palettes: [
      { ground: 'cobalt', a: 'white', b: 'white', type: 'white' },
      { ground: 'teal', a: 'white', b: 'white', type: 'white' },
    ],
  },
  swallow: {
    label: 'Swallow',
    palettes: [
      { ground: 'vermilion', a: 'ink', b: 'cream', type: 'ink' },
      { ground: 'teal', a: 'ink', b: 'sunflower', type: 'ink' },
      { ground: 'sunflower', a: 'cobalt', b: 'scarlet', type: 'cobalt' },
    ],
  },
}

// who gets which: [motif, palette, denomination, its unit (small, beside it)]
const BY_MAIL = {
  amara: ['blossom', 0, '25c'],
  kettle: ['peak', 0, '48'],
  larkspur: ['rings', 0, '40', 'GR'],
  juniper: ['blocks', 0, '1984'],
  theo: ['oval', 0, '2026'],
  jules: ['swallow', 0, '22'],
  loop: ['rings', 1, '33', 'RPM'],
  hana: ['snow', 0, '1958'],
  northline: ['sun', 0, '35c'],
  marco: ['peak', 1, '60'],
  halden: ['blocks', 1, '1979'],
  commonroom: ['oval', 1, '1988'],
  nadia: ['blossom', 1, '14c'],
  fieldnote: ['sun', 1, '03'],
  mum: ['swallow', 2, '50c'],
  northgrid: ['rings', 2, '64', 'KW'],
  felix: ['blossom', 2, '12c'],
  paperline: ['blocks', 2, '2025'],
  ines: ['sun', 2, '98c'],
  parcelpoint: ['swallow', 1, '99c'],
  harbourview: ['snow', 1, '1972'],
  studiomono: ['peak', 2, '07'],
}
const ORDER = Object.keys(POSTER_MOTIFS)

// a dial: [default, min, max, step, label]
const d = (def, min, max, step, label) => ({ default: def, min, max, step, label })
/** Each motif's own dials (fractions of the stamp unless said). */
export const POSTER_PARAMS = {
  sun: { horizon: d(0.6, 0.3, 0.8, 0.01, 'Horizon'), sunX: d(0.6, 0.15, 0.85, 0.01, 'Sun across'), sunR: d(0.3, 0.1, 0.5, 0.01, 'Sun size'), bars: d(4, 0, 7, 1, 'Reflection bars') },
  peak: { summitX: d(0.415, 0.2, 0.8, 0.01, 'Summit across'), summitY: d(0.31, 0.15, 0.55, 0.01, 'Summit height'), spread: d(1, 0.6, 1.4, 0.01, 'Width'), snow: d(0.32, 0, 0.6, 0.01, 'Snow'), sunX: d(0.74, 0.1, 0.9, 0.01, 'Sun across'), sunY: d(0.27, 0.1, 0.5, 0.01, 'Sun height'), sunR: d(0.14, 0, 0.3, 0.01, 'Sun size') },
  rings: { count: d(7, 2, 14, 1, 'Rings'), size: d(0.36, 0.2, 0.5, 0.01, 'Size'), cx: d(0.47, 0.25, 0.75, 0.01, 'Across'), cy: d(0.56, 0.35, 0.75, 0.01, 'Down'), slab: d(1, 0, 2, 0.05, 'Slab depth'), line: d(1, 0.4, 2, 0.05, 'Line weight') },
  blossom: { split: d(0.55, 0.3, 0.8, 0.01, 'Field starts'), pitch: d(0.105, 0.05, 0.2, 0.005, 'Spacing'), petal: d(0.026, 0.01, 0.05, 0.001, 'Flower size') },
  blocks: { slabW: d(0.23, 0.08, 0.45, 0.01, 'Slab width'), slabTop: d(0.19, 0.08, 0.5, 0.01, 'Slab top'), barY: d(0.8, 0.6, 0.9, 0.01, 'Bar'), dots: d(1, 0, 1, 1, 'Dots') },
  oval: { ovalW: d(0.84, 0.4, 0.95, 0.01, 'Oval width'), ovalH: d(0.5, 0.25, 0.7, 0.01, 'Oval height'), pitch: d(0.085, 0.04, 0.16, 0.005, 'Spacing'), petal: d(0.02, 0.008, 0.04, 0.001, 'Flower size') },
  snow: { size: d(0.31, 0.15, 0.45, 0.01, 'Size'), cx: d(0.4, 0.2, 0.7, 0.01, 'Across'), cy: d(0.38, 0.2, 0.6, 0.01, 'Down'), lines: d(1.05, 0.5, 3, 0.05, 'Line spacing (pt)'), arm: d(1, 0.5, 2, 0.05, 'Line weight') },
  swallow: { size: d(0.45, 0.25, 0.7, 0.01, 'Size'), x: d(0.5, 0.25, 0.75, 0.01, 'Across'), y: d(0.44, 0.25, 0.65, 0.01, 'Down'), angle: d(-0.26, -1, 1, 0.01, 'Angle'), sunX: d(0.7, 0.1, 0.9, 0.01, 'Sun across'), sunY: d(0.3, 0.1, 0.6, 0.01, 'Sun height'), sunR: d(0.17, 0, 0.35, 0.01, 'Sun size') },
}
/** The texture every motif can be printed with. */
export const POSTER_TEXTURE = {
  grain: d(0, 0, 1, 0.01, 'Grain'),
  breakup: d(0, 0, 1, 0.01, 'Ink breaking up'),
  breakupScale: d(1, 0.3, 3, 0.05, 'Breakup size'),
  screen: d(0, 0, 1, 0.01, 'Halftone screen'),
  screenSize: d(1.2, 0.5, 3, 0.05, 'Screen pitch (pt)'),
}
/** The perforation and margin. */
export const POSTER_FRAME = {
  hole: d(1.5, 0.8, 4, 0.05, 'Hole size'),
  pitch: d(4.2, 2.5, 10, 0.1, 'Hole spacing'),
  marginSize: d(3.5, 1.5, 7, 0.1, 'Margin'),
}

// a motif's dial: the design's own, or its default
function prm(P, key) {
  const v = P.params ? P.params[key] : undefined
  if (v !== undefined && v !== null) return v
  const def = POSTER_PARAMS[P.motif] && POSTER_PARAMS[P.motif][key]
  return def ? def.default : 0
}
const tex = (P, key) => (P.texture && P.texture[key] !== undefined ? P.texture[key] : POSTER_TEXTURE[key].default)
const frm = (P, key) => (P.perf && P.perf[key] !== undefined ? P.perf[key] : POSTER_FRAME[key].default)

/** `mail`'s poster as designed here, before any design from the lab. */
export function posterBase(mail) {
  const id = String(mail?.id || '')
  const pick = BY_MAIL[id] || (() => {
    const h = hash(id)
    const motif = ORDER[h % ORDER.length]
    return [motif, (h >>> 8) % POSTER_MOTIFS[motif].palettes.length, String(10 + ((h >>> 12) % 90))]
  })()
  const [motif, pi, value, unit] = pick
  const m = POSTER_MOTIFS[motif] || POSTER_MOTIFS.sun
  const pal = m.palettes[pi % m.palettes.length]
  // an ink by name, or any colour as hex
  const ink = (k) => POSTER_INKS[k] || (/^#[0-9a-f]{6}$/i.test(String(k)) ? k : POSTER_INKS.ink)
  return { motif, palette: { ground: ink(pal.ground), a: ink(pal.a), b: ink(pal.b), type: ink(pal.type) }, shape: pal.shape || 'hex', value: value || '25', unit: unit || '', format: 'portrait', margin: 'white' }
}

/** A design over another: its own fields win, its palette, params, texture and perf field by field. */
export function mergePoster(base, over) {
  if (!over) return base
  const out = { ...base, ...over }
  for (const k of ['palette', 'params', 'texture', 'perf']) out[k] = { ...(base[k] || {}), ...(over[k] || {}) }
  // a motif changed: its dials start from its own defaults
  if (over.motif && over.motif !== base.motif && !over.params) out.params = {}
  return out
}

/** `mail`'s poster: its own, any design sent from the lab over it, and `design` over that. */
export function posterFor(mail, design) {
  const id = String(mail?.id || '')
  // (an art stamp's design is whole on its own — the one given, or the one put in from the lab
  // (stampDesigns.js): no poster's fields seep into it, and its value is its own or its country's
  // postage, not a poster's)
  const sent = SENT && SENT[id]
  const isArt = (d) => !!(d && d.motif === 'artwork')
  if (isArt(design) || (isArt(sent) && !(design && design.motif))) {
    const { value, unit, ...base } = posterBase(mail)
    void value
    void unit
    return mergePoster(base, isArt(design) ? design : mergePoster(sent, design))
  }
  return mergePoster(mergePoster(posterBase(mail), sent), design)
}

/** The stamp's footprint for a poster, at size 1 (pt). */
export function posterSize(P) {
  // a round stamp is as wide as it's tall
  const f = P && P.outline === 'circle' ? POSTER_FORMATS.square : POSTER_FORMATS[P && P.format] || POSTER_FORMATS.portrait
  return { w: f[0], h: f[1] }
}

// the design's words and faces: its own, or the mail's
const cityOf = (P, mail) => (P.city !== undefined && P.city !== null ? P.city : mail.city || '')
const captionOf = (P, mail) => (P.caption !== undefined && P.caption !== null ? P.caption : mail.from || '')
const face = (P, def) => P.font || def
const heavy = (P, def) => (P.weight !== undefined ? P.weight : def)

// a colour mixed toward another (hex, 0 … 1)
function mixHex(x, y, t) {
  const A = [1, 3, 5].map((o) => parseInt(String(x).slice(o, o + 2), 16))
  const B = [1, 3, 5].map((o) => parseInt(String(y).slice(o, o + 2), 16))
  return `#${A.map((q, i) => Math.round(Math.min(255, Math.max(0, q + (B[i] - q) * t))).toString(16).padStart(2, '0')).join('')}`
}

function sunMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  const horizon = v * prm(P, 'horizon')
  const shore = Math.min(v * 0.93, horizon + v * 0.2)
  const sx = u * prm(P, 'sunX')
  const R = u * prm(P, 'sunR') * P.su
  // the sun, half down behind the sea, its lower half sliced into bands that thin to nothing
  c.save()
  c.clipRect(rect(Skia, 0, 0, u, horizon), 1, true)
  const sun = Skia.PathBuilder.Make()
  sun.addCircle(sx, horizon + u * 0.02, R)
  const disc = sun.build()
  c.drawPath(disc, fill(Skia, a))
  c.clipPath(disc, 1, true)
  const cuts = Skia.PathBuilder.Make()
  for (let j = 0; j < 4; j++) {
    const hh = R * (0.085 - j * 0.017)
    cuts.addRect(rect(Skia, sx - R - 1, horizon - R * (0.1 + j * 0.15) - hh, 2 * R + 2, hh))
  }
  c.drawPath(cuts.build(), fill(Skia, ground))
  c.restore()
  // a boat far out, and two gulls
  const bx = sx > u * 0.5 ? u * 0.2 : u * 0.8
  const bs = u * 0.05 * P.su
  const boat = Skia.PathBuilder.Make()
  boat.moveTo(bx - bs * 0.7, horizon - bs * 0.06)
  boat.lineTo(bx + bs * 0.7, horizon - bs * 0.06)
  boat.lineTo(bx + bs * 0.45, horizon + bs * 0.12)
  boat.lineTo(bx - bs * 0.5, horizon + bs * 0.12)
  boat.close()
  boat.moveTo(bx - bs * 0.05, horizon - bs * 0.12)
  boat.lineTo(bx - bs * 0.05, horizon - bs * 1.5)
  boat.lineTo(bx + bs * 0.62, horizon - bs * 0.16)
  boat.close()
  boat.moveTo(bx - bs * 0.14, horizon - bs * 0.16)
  boat.lineTo(bx - bs * 0.14, horizon - bs * 1.1)
  boat.lineTo(bx - bs * 0.62, horizon - bs * 0.16)
  boat.close()
  c.drawPath(boat.build(), fill(Skia, ty))
  const gulls = Skia.PathBuilder.Make()
  for (const [gx, gy, gw] of [[0.22, 0.28, 0.05], [0.3, 0.33, 0.035]]) {
    const x = u * (sx > u * 0.5 ? gx : 1 - gx)
    const y = horizon * gy + v * 0.12
    const w = u * gw * P.su
    gulls.moveTo(x - w, y - w * 0.15)
    gulls.quadTo(x - w * 0.5, y - w * 0.62, x, y)
    gulls.quadTo(x + w * 0.5, y - w * 0.62, x + w, y - w * 0.15)
  }
  c.drawPath(gulls.build(), stroke(Skia, ty, Math.max(0.3, u * 0.012)))
  // the sea: its swell in fine lines, closer together toward the horizon; the sun's path on it
  c.drawRect(rect(Skia, 0, horizon, u, shore - horizon), fill(Skia, b))
  const swell = Skia.PathBuilder.Make()
  let y = horizon + (shore - horizon) * 0.08
  let gap = (shore - horizon) * 0.1
  let row = 0
  while (y < shore - gap * 0.3) {
    const amp = gap * 0.18
    const wl = u * (0.06 + row * 0.012)
    swell.moveTo(-wl, y)
    for (let x = -wl; x < u + wl; x += wl) swell.quadTo(x + wl * 0.25, y - amp, x + wl * 0.5, y)
    y += gap
    gap *= 1.22
    row++
  }
  c.drawPath(swell.build(), stroke(Skia, mixHex(b, ground, 0.35), Math.max(0.25, (shore - horizon) * 0.016)))
  const n = Math.round(prm(P, 'bars'))
  const band = (shore - horizon) / (n + 1)
  for (let i = 0; i < n; i++) {
    const bw = u * (0.5 - i * (0.44 / n)) * (prm(P, 'sunR') / 0.3) * P.su
    c.drawRect(rect(Skia, sx - bw / 2, horizon + band * (0.45 + i * 1.15), bw, band * 0.5), fill(Skia, a))
  }
  // the denomination, and the city along the shore
  const big = { font: face(P, 'inter'), size: u * 0.27 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.05 }
  type(Skia, lib, c, P.value, u * 0.075, v * 0.065, big)
  const city = caps(cityOf(P, mail))
  const o = { font: face(P, 'inter'), size: u * 0.17 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.03 }
  o.size = fitSize(Skia, lib, city, o, u * 0.72)
  const capY = shore + (v - shore - capHeight(Skia, lib, o.font, o.size)) / 2
  const m = type(Skia, lib, c, city, u * 0.075, capY, o)
  if (city) c.drawCircle(Math.min(u * 0.9, u * 0.075 + m.w + u * 0.08), capY + m.cap / 2, u * 0.04, fill(Skia, a))
}

// a point a fraction t along the quadratic from p0 through control q to p1
function quadAt(p0, q, p1, t) {
  const s = 1 - t
  return [s * s * p0[0] + 2 * s * t * q[0] + t * t * p1[0], s * s * p0[1] + 2 * s * t * q[1] + t * t * p1[1]]
}

function peakMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  if (prm(P, 'sunR') > 0.005) c.drawCircle(u * prm(P, 'sunX'), v * prm(P, 'sunY'), u * prm(P, 'sunR') * P.su, fill(Skia, b))
  // Mount Fuji as the prints draw it: long hollow flanks sweeping out from a flat crater
  const sx = prm(P, 'summitX')
  const sy = prm(P, 'summitY')
  const k = prm(P, 'spread')
  const foot = v * 0.8
  const tl = [u * (sx - 0.05 * k), v * sy]
  const tr = [u * (sx + 0.05 * k), v * sy]
  const bl = [u * (sx - 0.66 * k), foot]
  const br = [u * (sx + 0.76 * k), foot]
  const hollow = (top, bot) => [[top[0] + (bot[0] - top[0]) * 0.18, top[1] + (bot[1] - top[1]) * 0.42], [top[0] + (bot[0] - top[0]) * 0.5, bot[1]]]
  const [lc1, lc2] = hollow(tl, bl)
  const [rc1, rc2] = hollow(tr, br)
  const left = cubicPoints(tl, lc1, lc2, bl, 40)
  const right = cubicPoints(tr, rc1, rc2, br, 40)
  const mt = Skia.PathBuilder.Make()
  mt.moveTo(Math.min(bl[0], -1), v + 1)
  mt.lineTo(bl[0], bl[1])
  mt.cubicTo(lc2[0], lc2[1], lc1[0], lc1[1], tl[0], tl[1])
  mt.lineTo(tr[0], tr[1])
  mt.cubicTo(rc1[0], rc1[1], rc2[0], rc2[1], br[0], br[1])
  mt.lineTo(Math.max(br[0], u + 1), v + 1)
  mt.close()
  const mountain = mt.build()
  c.drawPath(mountain, fill(Skia, a))
  // the snow: down from the crater, its foot in long fingers following the gullies
  const snow = prm(P, 'snow')
  if (snow > 0.02) {
    const depth = (foot - tl[1]) * snow
    const cap = Skia.PathBuilder.Make()
    cap.moveTo(tl[0], tl[1] - 0.2)
    cap.lineTo(tr[0], tr[1] - 0.2)
    const n = 9
    const yr = tl[1] + depth * 0.55
    cap.lineTo(xAtY(right, Math.min(foot, yr)), Math.min(foot, yr))
    for (let i = 1; i < n; i++) {
      const t = 1 - i / n
      const yy = tl[1] + depth * (i % 2 ? 0.95 + 0.45 * rnd(3, i, 5) : 0.5 + 0.12 * rnd(3, i, 6))
      const y = Math.min(foot - 0.5, yy)
      const lx = xAtY(left, y)
      const rx = xAtY(right, y)
      cap.lineTo(lx + (rx - lx) * t, y)
    }
    const yl = tl[1] + depth * 0.6
    cap.lineTo(xAtY(left, Math.min(foot, yl)), Math.min(foot, yl))
    cap.close()
    c.save()
    c.clipPath(mountain, 1, true)
    c.drawPath(cap.build(), fill(Skia, '#FFFFFF'))
    c.restore()
  }
  // cloud bands drifting across its lower slopes, cut out of the mountain
  c.save()
  c.clipPath(mountain, 1, true)
  const ch = v * 0.045 * P.su
  c.drawPath(cloudBand(Skia, u * (sx - 0.62 * k), foot - v * 0.2, u * 0.5 * k, ch, 3), fill(Skia, ground))
  c.drawPath(cloudBand(Skia, u * (sx + 0.12 * k), foot - v * 0.12, u * 0.56 * k, ch * 0.9, 3), fill(Skia, ground))
  c.restore()
  // the forest at its foot: a dark band, its edge a line of pines
  const deep = mixHex(a, '#000000', 0.45)
  const trees = Skia.PathBuilder.Make()
  const tw = u * 0.032
  trees.moveTo(-1, v + 1)
  trees.lineTo(-1, foot + v * 0.02)
  for (let x = -tw; x < u + tw; x += tw) {
    const th = v * (0.03 + 0.03 * rnd(7, Math.round(x * 10), 8))
    trees.lineTo(x + tw * 0.5, foot + v * 0.02 - th)
    trees.lineTo(x + tw, foot + v * 0.02)
  }
  trees.lineTo(u + 1, v + 1)
  trees.close()
  c.drawPath(trees.build(), fill(Skia, deep))
  // the denomination on the sky; on the forest, the mountain's name, and where the letter was posted
  type(Skia, lib, c, P.value, u * 0.075, v * 0.065, { font: face(P, 'inter'), size: u * 0.25 * P.ts, weight: heavy(P, 900), color: ty === '#FFFFFF' ? ty : POSTER_INKS.ink, tracking: -0.05 })
  const title = 'MOUNT FUJI'
  const o = { font: face(P, 'inter'), size: u * 0.16 * P.ts, weight: heavy(P, 900), color: '#FFFFFF', tracking: -0.02 }
  o.size = fitSize(Skia, lib, title, o, u * 0.84)
  const sm = { font: 'inter', size: u * 0.048 * P.ts, weight: 600, color: '#FFFFFF', tracking: 0.08 }
  const line = P.caption !== undefined && P.caption !== null ? caps(P.caption) : `POSTED IN ${caps(cityOf(P, mail))}`
  sm.size = Math.min(sm.size, fitSize(Skia, lib, line, sm, u * 0.84))
  const smY = v * 0.94 - capHeight(Skia, lib, 'inter', sm.size)
  type(Skia, lib, c, line, u * 0.075, smY, sm)
  type(Skia, lib, c, title, u * 0.075, smY - v * 0.035 - capHeight(Skia, lib, o.font, o.size), o)
}

function hexagon(Skia, cx, cy, r) {
  const pts = []
  for (let i = 0; i < 6; i++) {
    const t = -Math.PI / 2 + (i * Math.PI) / 3 + 0.12
    pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)])
  }
  return poly(Skia, pts)
}

function ringsMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // a fine screen over the ground, as it's printed
  if (P.shape === 'hex') {
    const dots = Skia.PathBuilder.Make()
    const pitch = 1.4
    for (let y = 0.5; y < v; y += pitch) for (let x = (Math.round(y / pitch) % 2) * pitch * 0.5; x < u; x += pitch) dots.addCircle(x, y, 0.26 + 0.16 * (y / v))
    const p = fill(Skia, '#000000')
    p.setAlphaf(0.1)
    c.drawPath(dots.build(), p)
  }
  const cx = u * prm(P, 'cx')
  const cy = v * prm(P, 'cy')
  const R = u * prm(P, 'size') * P.su
  const shape = (r) => (P.shape === 'circle' ? (() => {
    const b2 = Skia.PathBuilder.Make()
    b2.addCircle(cx, cy, r)
    return b2.build()
  })() : hexagon(Skia, cx, cy, r))
  const slab = prm(P, 'slab')
  if (P.shape === 'hex' && slab > 0.01) {
    // a slab: its side, dark, a little below and to the right
    c.save()
    c.translate(u * 0.035 * slab, u * 0.05 * slab)
    c.drawPath(shape(R), fill(Skia, a))
    c.restore()
    c.drawPath(shape(R), fill(Skia, ground))
  }
  const n = Math.round(prm(P, 'count'))
  const lw = prm(P, 'line')
  for (let i = 0; i < n; i++) {
    const r = R * (1 - i / n)
    c.drawPath(shape(r), stroke(Skia, a, (i === 0 ? u * 0.035 : u * 0.022) * P.su * lw * (7 / Math.max(4, n)) ** 0.5))
  }
  c.drawCircle(cx, cy, R / n / 2.2, fill(Skia, b))
  // big numerals and their unit; the city down the right edge; the post, upside down, at the foot
  const big = { font: face(P, 'inter'), size: u * 0.36 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.06 }
  const m = type(Skia, lib, c, P.value, u * 0.06, v * 0.05, big)
  if (P.unit) type(Skia, lib, c, P.unit, u * 0.06 + m.w + u * 0.04, v * 0.05, { font: 'inter', size: u * 0.06 * P.ts, weight: 700, color: ty, tracking: 0.04 })
  const city = caps(cityOf(P, mail))
  const side = { font: face(P, 'inter'), size: u * 0.12 * P.ts, weight: 500, color: ty, tracking: 0.02 }
  side.size = fitSize(Skia, lib, city, side, v * 0.5)
  sideways(Skia, lib, c, city, u * 0.95, v * 0.05, side, 1)
  upsideDown(Skia, lib, c, 'POST', u * 0.94, v * 0.955, { font: face(P, 'inter'), size: u * 0.12 * P.ts, weight: 500, color: ty, tracking: 0.02 })
  sideways(Skia, lib, c, P.caption !== undefined && P.caption !== null ? caps(P.caption) : handle(mail), u * 0.055, v * 0.95, { font: 'inter', size: u * 0.045 * P.ts, weight: 600, color: ty, tracking: 0.04 }, -1)
}

function blossomMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  const split = v * prm(P, 'split')
  // the city as a title, light, and the letter's subject as its small print
  const title = { font: face(P, 'instrumentserif'), size: u * 0.25 * P.ts, weight: heavy(P, 400), color: ty, tracking: -0.02 }
  const cityT = cityOf(P, mail)
  title.size = fitSize(Skia, lib, cityT, title, u * 0.86)
  const t = type(Skia, lib, c, cityT, u * 0.075, v * 0.07, title)
  const small = { font: 'inter', size: u * 0.05 * P.ts, weight: 500, color: ty, tracking: 0.01 }
  const subj = String(P.caption !== undefined && P.caption !== null ? P.caption : mail.subject || '')
  const sub = fitSize(Skia, lib, subj, small, u * 0.86) < u * 0.042 ? subj.split(' ').slice(0, 4).join(' ') + '…' : subj
  type(Skia, lib, c, sub, u * 0.075, v * 0.07 + t.cap + v * 0.045, { ...small, size: Math.max(u * 0.042, fitSize(Skia, lib, sub, small, u * 0.86)) })
  // the denomination, and the sender's initials as a seal
  const val = { font: 'inter', size: u * 0.15 * P.ts, weight: 500, color: ty, tracking: -0.03 }
  type(Skia, lib, c, P.value, u * 0.075, split - v * 0.17, val)
  const ini = String(mail.from || '')
    .split(/[\s-]+/)
    .filter((w) => !/^(the|and|&|of)$/i.test(w))
    .map((w) => (w.match(/\p{L}/u) || [''])[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  type(Skia, lib, c, ini, u * 0.925, split - v * 0.17, { font: 'inter', size: u * 0.15 * P.ts, weight: 900, color: ty, tracking: -0.02, align: 'right' })
  const tiny = { font: 'inter', size: u * 0.036 * P.ts, weight: 600, color: ty, tracking: 0.06 }
  type(Skia, lib, c, `N° ${String(hash(mail.id || '') % 100000).padStart(6, '0')}`, u * 0.075, split - v * 0.06, tiny)
  type(Skia, lib, c, caps(mail.from), u * 0.925, split - v * 0.06, { ...tiny, align: 'right' })
  // the field of blossom: cherry flowers, their petals notched, in two depths, their hearts
  // showing the field's own colour; a few loose petals drifting up out of it
  const seed = (hash(mail.id || '') % 97) + 1
  c.drawRect(rect(Skia, 0, split, u, v - split), fill(Skia, a))
  const pitch = u * prm(P, 'pitch')
  const r = u * prm(P, 'petal') * 1.75
  const layer = (dx, dy, k, color, centre, salt, keep) => {
    const flowers = Skia.PathBuilder.Make()
    const hearts = Skia.PathBuilder.Make()
    const cols = Math.ceil(u / pitch) + 2
    const rows = Math.ceil((v - split) / (pitch * 0.86)) + 2
    let i = 0
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        i++
        if (rnd(seed + salt, i, 5) > keep) continue
        const cx = -pitch + dx + (col + (row % 2) * 0.5) * pitch + (rnd(seed + salt, i, 1) - 0.5) * pitch * 0.55
        const cy = split + dy + row * pitch * 0.86 + (rnd(seed + salt, i, 2) - 0.5) * pitch * 0.55
        const rr = r * k * (0.78 + 0.4 * rnd(seed + salt, i, 3))
        sakuraPath(Skia, flowers, cx, cy, rr, rnd(seed + salt, i, 4) * Math.PI * 2)
        hearts.addCircle(cx, cy, rr * 0.2)
      }
    }
    c.drawPath(flowers.build(), fill(Skia, color))
    if (centre) c.drawPath(hearts.build(), fill(Skia, centre))
  }
  c.save()
  c.clipRect(rect(Skia, 0, split, u, v - split), 1, true)
  layer(pitch * 0.5, pitch * 0.45, 0.66, mixHex(b, a, 0.5), null, 11, 0.55)
  layer(0, 0, 1, b, a, 0, 0.92)
  c.restore()
  const loose = Skia.PathBuilder.Make()
  for (let i = 0; i < 3; i++) {
    const x = u * (0.22 + 0.27 * i + 0.08 * rnd(seed, i, 9))
    const y = split - v * (0.008 + 0.012 * rnd(seed, i, 10))
    const t = rnd(seed, i, 11) * Math.PI * 2
    const pr = r * 0.62
    const cs = Math.cos(t)
    const sn = Math.sin(t)
    const Q = (px, py) => [x + (px * cs - py * sn) * pr, y + (px * sn + py * cs) * pr]
    loose.moveTo(...Q(0, 0))
    loose.cubicTo(...Q(0.2, -0.45), ...Q(0.85, -0.5), ...Q(0.98, -0.16))
    loose.lineTo(...Q(0.84, 0))
    loose.lineTo(...Q(0.98, 0.16))
    loose.cubicTo(...Q(0.85, 0.5), ...Q(0.2, 0.45), ...Q(0, 0))
    loose.close()
  }
  c.drawPath(loose.build(), fill(Skia, a))
}

function blocksMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // a tall slab with its top cut on the slant, and a bar along the foot cut the other way
  const x0 = u * 0.08
  const x1 = x0 + u * prm(P, 'slabW')
  const top = prm(P, 'slabTop')
  const bar = prm(P, 'barY')
  c.drawPath(poly(Skia, [[x0, v * (top + 0.12)], [x1, v * top], [x1, v * bar], [x0, v * bar]]), fill(Skia, a))
  c.drawPath(poly(Skia, [[x0, v * bar], [u * 0.93, v * bar], [u * 0.82, v * (bar + 0.12)], [x0, v * (bar + 0.12)]]), fill(Skia, b))
  // the small print up top: two dots, the year; the sender
  const yo = { font: face(P, 'inter'), size: u * 0.11 * P.ts, weight: heavy(P, 800), color: ty, tracking: -0.02, align: 'right' }
  const yw = type(Skia, lib, c, P.value, u * 0.925, v * 0.075, yo)
  const r = u * 0.03
  const dy = v * 0.075 + yw.cap / 2
  const dx = u * 0.925 - yw.w - u * 0.05 - r
  if (prm(P, 'dots') > 0.5) {
    c.drawCircle(dx, dy, r, fill(Skia, b))
    c.drawCircle(dx - 2.15 * r, dy, r, fill(Skia, a))
  }
  const who = { font: 'inter', size: u * 0.045 * P.ts, weight: 600, color: ty, tracking: 0.06 }
  const cap0 = caps(captionOf(P, mail))
  who.size = Math.min(who.size, fitSize(Skia, lib, cap0, who, dx - 3.15 * r - u * 0.06 - u * 0.08))
  type(Skia, lib, c, cap0, u * 0.08, dy - capHeight(Skia, lib, 'inter', who.size) / 2, who)
  // the city, big, beside the slab and on the bar
  const city = caps(cityOf(P, mail))
  const o = { font: face(P, 'inter'), size: u * 0.22 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.04 }
  o.size = fitSize(Skia, lib, city, o, u * 0.925 - x1 - u * 0.04)
  const ch = capHeight(Skia, lib, o.font, o.size)
  type(Skia, lib, c, city, u * 0.925, v * bar - ch - v * 0.035, { ...o, align: 'right' })
  type(Skia, lib, c, 'INTERNATIONAL POST', u * 0.925, v * bar - ch - v * 0.035 - v * 0.065, { font: 'inter', size: u * 0.042 * P.ts, weight: 600, color: ty, tracking: 0.06, align: 'right' })
}

function ovalMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  const tiny = { font: 'inter', size: u * 0.06 * P.ts, weight: 500, color: ty, tracking: 0.01 }
  type(Skia, lib, c, cityOf(P, mail), u * 0.075, v * 0.045, tiny)
  type(Skia, lib, c, 'Post', u * 0.925, v * 0.045, { ...tiny, align: 'right' })
  // an oval printed full of small flowers
  const ow = prm(P, 'ovalW')
  const oh = prm(P, 'ovalH')
  const ov = rect(Skia, u * (1 - ow) / 2, v * 0.13, u * ow, v * oh)
  const ob = Skia.PathBuilder.Make()
  ob.addOval(ov)
  const oval = ob.build()
  c.drawPath(oval, fill(Skia, a))
  c.save()
  c.clipPath(oval, 1, true)
  blossoms(Skia, c, ov.x - 2, ov.y - 2, ov.width + 4, ov.height + 4, u * prm(P, 'pitch'), u * prm(P, 'petal'), b, (hash(mail.id || '') % 89) + 3)
  c.restore()
  // the year and the city, big; a line of small print; the post, in two weights
  const top = v * (0.13 + oh + 0.06)
  const line1 = `${P.value} ${caps(cityOf(P, mail))}`
  const o = { font: face(P, 'inter'), size: u * 0.15 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.04 }
  o.size = fitSize(Skia, lib, line1, o, u * 0.85)
  const ch = capHeight(Skia, lib, o.font, o.size)
  type(Skia, lib, c, line1, u * 0.075, top, o)
  const sm = { font: 'inter', size: u * 0.042 * P.ts, weight: 500, color: ty, tracking: 0.02 }
  type(Skia, lib, c, caps(captionOf(P, mail)), u * 0.075, top + ch + v * 0.035, sm)
  const l3 = { font: face(P, 'inter'), size: u * 0.13 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.04 }
  const w3 = type(Skia, lib, c, 'LETTER', u * 0.075, top + ch + v * 0.09, l3)
  type(Skia, lib, c, 'Post', u * 0.075 + w3.w + u * 0.03, top + ch + v * 0.09, { ...l3, weight: 500, tracking: -0.02 })
}

function snowMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // an engraved field: fine lines across it
  const lines = Skia.PathBuilder.Make()
  const gap = Math.max(0.3, prm(P, 'lines'))
  for (let y = 0.6; y < v; y += gap) {
    lines.moveTo(0, y)
    lines.lineTo(u, y)
  }
  const lp = stroke(Skia, '#FFFFFF', 0.32)
  lp.setAlphaf(0.22)
  c.drawPath(lines.build(), lp)
  // a snowflake: six arms, each with two pairs of branches, and a hexagon at its heart
  const cx = u * prm(P, 'cx')
  const cy = v * prm(P, 'cy')
  const R = u * prm(P, 'size') * P.su
  const f = Skia.PathBuilder.Make()
  for (let i = 0; i < 6; i++) {
    const t = -Math.PI / 2 + (i * Math.PI) / 3
    const dx = Math.cos(t)
    const dy = Math.sin(t)
    f.moveTo(cx + dx * R * 0.2, cy + dy * R * 0.2)
    f.lineTo(cx + dx * R, cy + dy * R)
    for (const [at, len] of [[0.48, 0.3], [0.74, 0.2]]) {
      const bx = cx + dx * R * at
      const by = cy + dy * R * at
      for (const sg of [-1, 1]) {
        const tb = t + sg * 0.95
        f.moveTo(bx, by)
        f.lineTo(bx + Math.cos(tb) * R * len, by + Math.sin(tb) * R * len)
      }
    }
  }
  const aw = u * 0.022 * prm(P, 'arm') * (R / (u * 0.31))
  c.drawPath(f.build(), stroke(Skia, a, aw))
  c.drawPath(hexagon(Skia, cx, cy, R * 0.2), stroke(Skia, a, aw))
  c.drawCircle(cx, cy, R * 0.06, fill(Skia, a))
  // the city up the right; the year, big, stacked in the corner
  const city = caps(cityOf(P, mail))
  const side = { font: face(P, 'inter'), size: u * 0.11 * P.ts, weight: heavy(P, 800), color: ty, tracking: 0.0 }
  side.size = fitSize(Skia, lib, city, side, v * 0.5)
  sideways(Skia, lib, c, city, u * 0.93, v * 0.05, side, 1)
  const yr = String(P.value)
  const big = { font: face(P, 'inter'), size: u * 0.27 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.05 }
  const ch = capHeight(Skia, lib, big.font, big.size)
  const lg = ch * 0.16
  const hi = yr.length > 2 ? yr.slice(0, 2) : yr
  const lo = yr.length > 2 ? yr.slice(2) : ''
  type(Skia, lib, c, hi, u * 0.93, v * 0.95 - 2 * ch - lg, { ...big, align: 'right' })
  if (lo) type(Skia, lib, c, lo, u * 0.93, v * 0.95 - ch, { ...big, align: 'right' })
  const yw = Math.max(type(Skia, lib, null, hi, 0, 0, big).w, lo ? type(Skia, lib, null, lo, 0, 0, big).w : 0)
  const room = u * 0.93 - yw - u * 0.06 - u * 0.075
  const sm = { font: 'inter', size: u * 0.045 * P.ts, weight: 600, color: ty, tracking: 0.06 }
  const who = caps(captionOf(P, mail)).split(' ')
  const rows = who.length > 1 && fitSize(Skia, lib, who.join(' '), sm, room) < sm.size * 0.85 ? [who.slice(0, Math.ceil(who.length / 2)).join(' '), who.slice(Math.ceil(who.length / 2)).join(' ')] : [who.join(' ')]
  const size = Math.min(sm.size, ...rows.map((l) => fitSize(Skia, lib, l, sm, room)))
  const cap = capHeight(Skia, lib, 'inter', size)
  let y = v * 0.95 - cap
  for (let i = rows.length - 1; i >= 0; i--) {
    type(Skia, lib, c, rows[i], u * 0.075, y, { ...sm, size })
    y -= cap + v * 0.03
  }
  type(Skia, lib, c, 'WINTER POST', u * 0.075, y - v * 0.015, { ...sm, size })
}

// A barn swallow in profile, flying right, both wings raised: its long scythe wings, the tail's
// two streamers, its pale belly and coloured throat. About (cx, cy), s pt to the unit, turned by
// `turn` (rad). Returns { far (the far wing), body (head, back, near wing, tail), belly, throat }.
function swallowShapes(Skia, cx, cy, s, turn) {
  const cs = Math.cos(turn)
  const sn = Math.sin(turn)
  const P = (x, y) => [cx + s * (x * cs - y * sn), cy + s * (x * sn + y * cs)]
  const path = (segs) => {
    const b = Skia.PathBuilder.Make()
    b.moveTo(...P(...segs[0]))
    for (const g of segs.slice(1)) {
      if (g.length === 2) b.lineTo(...P(...g))
      else b.cubicTo(...P(g[0], g[1]), ...P(g[2], g[3]), ...P(g[4], g[5]))
    }
    b.close()
    return b.build()
  }
  const far = path([[0.34, -0.1], [0.32, -0.46, 0.3, -0.72, 0.24, -0.94], [0.2, -0.74, 0.08, -0.4, 0.06, -0.08]])
  const body = path([
    [0.76, -0.02],
    [0.66, -0.06],
    [0.64, -0.13, 0.54, -0.16, 0.46, -0.13],
    // the near wing: up and back from the shoulder to its tip, its trailing edge in feathers
    [0.36, -0.12, 0.14, -0.5, -0.36, -1.0],
    [-0.24, -0.82, -0.12, -0.66, -0.08, -0.5],
    [-0.04, -0.4, 0.0, -0.28, -0.02, -0.08],
    // the back down to the tail, the upper streamer out to its tip and back to the fork
    [-0.16, -0.05, -0.28, -0.02, -0.38, -0.02],
    [-0.62, -0.06, -0.88, -0.1, -1.1, -0.14],
    [-0.86, -0.04, -0.66, 0.02, -0.5, 0.04],
    // the lower streamer, longer, and back along the belly to the chin
    [-0.7, 0.12, -0.92, 0.22, -1.02, 0.3],
    [-0.74, 0.18, -0.52, 0.1, -0.32, 0.08],
    [-0.1, 0.1, 0.2, 0.12, 0.42, 0.08],
    [0.56, 0.06, 0.66, 0.02, 0.76, -0.02],
  ])
  const belly = path([[0.56, 0.03], [0.4, 0.08, 0.14, 0.1, -0.16, 0.08], [0.04, 0.03, 0.3, 0.0, 0.56, 0.03]])
  const throat = path([[0.69, -0.005], [0.66, 0.04, 0.56, 0.06, 0.5, 0.05], [0.53, 0.0, 0.6, -0.02, 0.69, -0.005]])
  return { far, body, belly, throat }
}

function swallowMotif(Skia, lib, c, u, v, mail, P) {
  const { ground, a, b, type: ty } = P.palette
  c.drawRect(rect(Skia, 0, 0, u, v), fill(Skia, ground))
  // the sun it flies across
  if (prm(P, 'sunR') > 0.005) c.drawCircle(u * prm(P, 'sunX'), v * prm(P, 'sunY'), u * prm(P, 'sunR') * P.su, fill(Skia, b))
  // a second swallow, far off, and the near one
  const bird = (x, y, size, turn, k) => {
    const sh = swallowShapes(Skia, x, y, size, turn)
    c.drawPath(sh.far, fill(Skia, k < 1 ? mixHex(a, ground, 0.35) : mixHex(a, ground, 0.22)))
    c.drawPath(sh.body, fill(Skia, k < 1 ? mixHex(a, ground, 0.25) : a))
    c.drawPath(sh.belly, fill(Skia, mixHex(ground, '#FFFFFF', 0.55)))
    c.drawPath(sh.throat, fill(Skia, b))
  }
  const sz = u * prm(P, 'size') * P.su
  bird(u * 0.8, v * 0.16, sz * 0.34, prm(P, 'angle') - 0.3, 0.5)
  bird(u * prm(P, 'x'), v * prm(P, 'y'), sz * 0.95, prm(P, 'angle'), 1)
  type(Skia, lib, c, P.value, u * 0.075, v * 0.065, { font: face(P, 'inter'), size: u * 0.22 * P.ts, weight: heavy(P, 900), color: ty, tracking: -0.05 })
  // the city, big, along the foot; the sender over it, small
  const city = cityOf(P, mail)
  const o = { font: face(P, 'inter'), size: u * 0.24 * P.ts, weight: heavy(P, 800), color: ty, tracking: -0.05 }
  o.size = fitSize(Skia, lib, city, o, u * 0.86)
  const ch = capHeight(Skia, lib, o.font, o.size)
  type(Skia, lib, c, city, u * 0.07, v * 0.935 - ch, o)
  type(Skia, lib, c, `PAR AVION · ${caps(captionOf(P, mail))}`, u * 0.075, v * 0.935 - ch - v * 0.065, { font: 'inter', size: u * 0.042 * P.ts, weight: 600, color: ty, tracking: 0.06 })
}

const MOTIFS = { sun: sunMotif, peak: peakMotif, rings: ringsMotif, blossom: blossomMotif, blocks: blocksMotif, oval: ovalMotif, snow: snowMotif, swallow: swallowMotif }

/** Add motifs (another module's): { key: { label, palettes, params, draw } }, and optionally
 *  hidden (not a template of its own), ownScreen (it screens itself: the poster screen is skipped),
 *  prints (the only prints it takes) and fresh(r, design) (its own variations, for the lab). */
export function addMotifs(more) {
  for (const [k, m] of Object.entries(more)) {
    const entry = { label: m.label, palettes: m.palettes }
    for (const f of ['hidden', 'ownScreen', 'prints', 'fresh']) if (m[f]) entry[f] = m[f]
    POSTER_MOTIFS[k] = entry
    POSTER_PARAMS[k] = m.params || {}
    MOTIFS[k] = m.draw
  }
}

// --- how it's printed: grain, the ink breaking up where it didn't take, a halftone screen ------
// One small runtime effect, three masks: mode 0 the breakup (where the ink is missing: a mottle,
// broken finer at its edges), 1 a 45° dot screen (as big as the tint), 2 film grain (around grey).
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
    p = p * 2.03 + float2(17.0, 9.0);
    a *= 0.5;
  }
  return s;
}
half4 main(float2 p) {
  if (mode < 0.5) {
    float n = 0.58 * fbm(p * 0.42 / scale + seed) + 0.42 * hash(floor(p * 4.0 / scale) + seed);
    float t = 1.0 - 0.42 * amount;
    return half4(0.0, 0.0, 0.0, half(smoothstep(t, t + 0.05, n)));
  }
  if (mode < 1.5) {
    float2 q = float2(p.x + p.y, p.y - p.x) * 0.70710678 / scale;
    float2 f = fract(q) - 0.5;
    float r = min(0.72, sqrt((1.0 - 0.86 * amount) / 3.14159));
    return half4(0.0, 0.0, 0.0, half(1.0 - smoothstep(r - 0.06, r + 0.06, length(f))));
  }
  float g = hash(floor(p * 4.0 / scale) + seed);
  return half4(half3(g * amount), half(amount));
}
`

function posterFx(Skia, lib) {
  if (lib.posterFx !== undefined) return lib.posterFx
  let fx = null
  try {
    fx = Skia.RuntimeEffect.Make(FX)
  } catch {
    fx = null
  }
  lib.posterFx = fx
  return fx
}

function fxPaint(Skia, fx, mode, amount, scale, seed, blend) {
  const p = Skia.Paint()
  p.setShader(fx.makeShader([mode, amount, scale, seed]))
  p.setBlendMode(blend)
  return p
}

/** Print `mail`'s poster (or `poster`, a design) into the panel at (x, y), w × h, clipped to it. */
export function drawPoster(Skia, lib, c, mail, x, y, w, h, poster) {
  const P0 = poster || posterFor(mail)
  // its type at the design's size — by default, on a shape wider than the portrait, as big as
  // its height allows
  const fit = Math.min(1, (h / w) / (62 / 50))
  const own = P0.typeScale !== undefined && P0.typeScale !== null
  const P = { ...P0, ts: own ? P0.typeScale : Math.max(0.62, fit), su: Math.max(0.62, fit) }
  const draw = MOTIFS[P.motif] || sunMotif
  const grain = tex(P, 'grain')
  const breakup = tex(P, 'breakup')
  // (a motif that screens itself, as a printed picture does, takes no screen over it)
  const screen = POSTER_MOTIFS[P.motif] && POSTER_MOTIFS[P.motif].ownScreen ? 0 : tex(P, 'screen')
  const fx = grain > 0 || breakup > 0 || screen > 0 ? posterFx(Skia, lib) : null
  const seed = (hash(String(mail?.id || '')) % 1000) / 37
  const all = rect(Skia, 0, 0, w, h)
  c.save()
  c.translate(x, y)
  c.clipRect(all, 1, true)
  if (fx && (breakup > 0 || screen > 0)) {
    // the ground, then the inks over it in a layer of their own: screened into dots, and breaking
    // up where they didn't take, the ground showing through
    c.drawRect(all, fill(Skia, P.palette.ground))
    c.saveLayer()
    draw(Skia, lib, c, w, h, mail, P)
    if (screen > 0) c.drawRect(all, fxPaint(Skia, fx, 1, screen, tex(P, 'screenSize'), seed, BlendMode.DstIn))
    if (breakup > 0) c.drawRect(all, fxPaint(Skia, fx, 0, breakup, tex(P, 'breakupScale'), seed, BlendMode.DstOut))
    c.restore()
  } else draw(Skia, lib, c, w, h, mail, P)
  if (fx && grain > 0) c.drawRect(all, fxPaint(Skia, fx, 2, grain * 0.6, 1, seed, BlendMode.Overlay))
  c.restore()
}

addMotifs(MORE_MOTIFS)
