// Bake a TTF into three's typeface JSON, for the glyphs a bar name could need.
//
// The bar name on the label has to be rendered at runtime, on a phone, with no DOM. That
// rules out canvas text and it rules out a glyph bitmap atlas (on native we only ever get
// a file:// URI for a PNG, never its pixels, so we could never blit from one). What does
// work is text as real geometry: outlines in, triangles out, pure arithmetic the whole way,
// and crisp at any size because there are no texels involved.
//
// three's FontLoader parses exactly this format, so the runtime side is
// `font.generateShapes(name, size)` and nothing more.
//
//   node scripts/make-font.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import opentype from 'opentype.js'

const OUT = resolve(import.meta.dirname, '../../beer-compass-native/src/fonts/label-serif.json')

// A didone in small caps is the engraved-brewery look — Stella, Modelo, half the Belgian
// abbeys. Small caps also means a bar name reads evenly whatever case OSM gave us.
const SOURCE = '/System/Library/Fonts/Supplemental/Bodoni 72 Smallcaps Book.ttf'

// Printable ASCII covers almost every OSM pub name; the accents cover the rest.
const CHARS =
  Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') +
  'àáâäçèéêëíîïñóôöøùúüÀÁÂÄÇÈÉÊËÍÎÏÑÓÔÖØÙÚÜßœŒ' +
  '’‘“”–—'

// loadSync is deprecated in opentype 2.x
const font = opentype.parse(readFileSync(SOURCE).buffer)
const resolution = font.unitsPerEm

/**
 * opentype gives control points before the endpoint; typeface wants the endpoint first.
 * Getting that backwards produces glyphs that look melted, so it's worth being explicit.
 */
function toOutline(path) {
  const out = []
  for (const c of path.commands) {
    switch (c.type) {
      case 'M':
        out.push('m', c.x, c.y)
        break
      case 'L':
        out.push('l', c.x, c.y)
        break
      case 'Q':
        out.push('q', c.x, c.y, c.x1, c.y1)
        break
      case 'C':
        out.push('b', c.x, c.y, c.x1, c.y1, c.x2, c.y2)
        break
      // Z needs nothing: ShapePath closes each subpath when it triangulates.
    }
  }
  return out.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' ')
}

const glyphs = {}
let missing = []
for (const ch of CHARS) {
  const glyph = font.charToGlyph(ch)
  if (!glyph || glyph.index === 0) {
    missing.push(ch)
    continue
  }
  const path = glyph.getPath(0, 0, resolution)
  // getPath flips y for screen space; we want font space, so build it from the glyph path
  const raw = glyph.path
  glyphs[ch] = {
    ha: Math.round(glyph.advanceWidth),
    x_min: Math.round(glyph.xMin ?? 0),
    x_max: Math.round(glyph.xMax ?? 0),
    o: toOutline(raw),
  }
  void path
}

const data = {
  glyphs,
  familyName: font.names.fontFamily?.en ?? 'label-serif',
  ascender: Math.round(font.ascender),
  descender: Math.round(font.descender),
  underlinePosition: -100,
  underlineThickness: 50,
  boundingBox: {
    xMin: font.tables.head.xMin,
    xMax: font.tables.head.xMax,
    yMin: font.tables.head.yMin,
    yMax: font.tables.head.yMax,
  },
  resolution,
  original_font_information: { full_font_name: font.names.fullName?.en },
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(data))
const kb = (readFileSync(OUT).length / 1024).toFixed(0)
console.log(`wrote ${OUT}`)
console.log(`  ${Object.keys(glyphs).length} glyphs, ${kb} KB, resolution ${resolution}`)
if (missing.length) console.log(`  no glyph for: ${missing.join('')}`)
