// The bar's name, as geometry on the label.
//
// It has to be generated at runtime — the name changes whenever you pick a different bar —
// and it has to work on a phone with no DOM. That rules out canvas text, and it rules out a
// glyph bitmap atlas too: on native a bundled PNG only ever gives us a file:// URI, never
// its pixels, so there'd be nothing to blit from. Outlines are the way. three's FontLoader
// parses the baked typeface JSON (see beer-compass/scripts/make-font.mjs) and the rest is
// arithmetic, so it's crisp at any size and identical on both platforms.
import * as THREE from 'three'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import FONT_DATA from '../fonts/label-serif.json'

let font = null

function getFont() {
  if (!font) font = new FontLoader().parse(FONT_DATA)
  return font
}

/** Width of a string at a given size, straight from the glyph advances. */
export function measure(text, size) {
  const data = getFont().data
  const scale = size / data.resolution
  let w = 0
  for (const ch of text) {
    const glyph = data.glyphs[ch] || data.glyphs['?']
    if (glyph) w += glyph.ha * scale
  }
  return w
}

/**
 * Break a name over at most `maxLines` lines so each fits `maxWidth`, then report the size
 * to draw it at. Long pub names are the norm ("Town Crier Pub The Halfway Beer House"), so
 * shrinking is the fallback once wrapping runs out of lines.
 */
export function layoutName(name, { maxWidth, maxLines = 2, size, minSize }) {
  const words = name.trim().split(/\s+/)

  for (let attempt = 0; attempt < 12; attempt++) {
    const trySize = size * Math.pow(0.92, attempt)
    const lines = []
    let current = ''

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (measure(candidate, trySize) <= maxWidth || !current) {
        current = candidate
      } else {
        lines.push(current)
        current = word
      }
    }
    if (current) lines.push(current)

    const fits =
      lines.length <= maxLines && lines.every((l) => measure(l, trySize) <= maxWidth)
    if (fits) return { lines, size: trySize }
    if (trySize <= minSize) {
      // Out of room. Keep the first maxLines and let the last one be clipped rather than
      // shrinking the name into illegibility.
      return { lines: lines.slice(0, maxLines), size: trySize }
    }
  }
  return { lines: [name], size: minSize }
}

/**
 * Text geometry bent around the bottle.
 *
 * Built flat, then every vertex is wrapped onto the cylinder: x becomes arc length, so
 * `theta = x / radius`. Normals are set radially rather than recomputed — a ShapeGeometry
 * is a zero-thickness sheet and computeVertexNormals has nothing to work with.
 *
 * @param lines      already wrapped
 * @param size       em size in scene units
 * @param radius     cylinder radius to wrap onto
 * @param centreY    local y of the block's middle
 * @param lineHeight multiple of `size`
 */
export function makeCurvedTextGeometry(lines, { size, radius, centreY, lineHeight = 1.32 }) {
  if (!lines.length) return null
  const f = getFont()

  const geometries = []
  const step = size * lineHeight
  const top = ((lines.length - 1) * step) / 2

  lines.forEach((line, i) => {
    if (!line) return
    const shapes = f.generateShapes(line, size)
    const indexed = new THREE.ShapeGeometry(shapes, 6)
    indexed.computeBoundingBox()
    const bb = indexed.boundingBox
    // centre each line horizontally, and sit it on its own baseline
    indexed.translate(-(bb.min.x + bb.max.x) / 2, top - i * step, 0)
    // ShapeGeometry is INDEXED. Concatenating raw position arrays without carrying the
    // index over builds triangles from consecutive vertices instead of the actual
    // triangulation, and the glyphs come out as a handful of stray slivers.
    const geo = indexed.toNonIndexed()
    indexed.dispose()
    geometries.push(geo)
  })

  if (!geometries.length) return null

  // merge by hand — BufferGeometryUtils is an addon we don't otherwise need
  let count = 0
  for (const g of geometries) count += g.attributes.position.count
  const position = new Float32Array(count * 3)
  const normal = new Float32Array(count * 3)
  let o = 0

  for (const g of geometries) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      const theta = x / radius
      const sin = Math.sin(theta)
      const cos = Math.cos(theta)
      position[o] = radius * sin
      position[o + 1] = centreY + y
      position[o + 2] = radius * cos
      normal[o] = sin
      normal[o + 1] = 0
      normal[o + 2] = cos
      o += 3
    }
    g.dispose()
  }

  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(position, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  return out
}
