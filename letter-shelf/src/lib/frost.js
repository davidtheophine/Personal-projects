// Translucent paper diffuses whatever lies behind it: light coming through the sheet is scattered
// by its fibres, so a letter inside a glassine envelope reads as soft grey lines and its headline
// as a shape, never as print you could read. (How much comes through, and how unevenly, is the
// paper's own: look/material.js.)
//
// The envelope's back is drawn layer by layer, each layer baked on its own (render/art.js), so its
// frost can't be baked in: there's nothing under a layer when it's baked. It's done where the
// layers meet instead, as each see-through one is laid (render/scene.js): what's already drawn
// under its outline is blurred first, then the paper goes over it. Anything outside the outline (a
// letter's top, out of the pocket) stays sharp, as it should.
//
// Outlines are sampled once, on the JS thread (samplePath), and put on screen each frame through
// the piece's own matrix (planeOutline), or, for a flap bent in strips, each point through the
// strip that holds it (stripOutline). The rest are worklets that take `Skia` (the app's, or
// CanvasKit's in a test), each declared above whatever calls it.

import { ClipOp, TileMode } from '../look/enums.js'
import { mapPoint } from './homography.js'
import { stripAt } from './flapBend.js'

/** A path's outline, a point every `step` pt along it: one flat [u0, v0, u1, v1, …] per contour. */
export function samplePath(Skia, path, step) {
  const out = []
  const it = Skia.ContourMeasureIter(path, true, 1)
  for (let m = it.next(); m; m = it.next()) {
    const len = m.length()
    const n = Math.max(3, Math.ceil(len / step))
    const pts = new Array(2 * n)
    for (let i = 0; i < n; i++) {
      const [p] = m.getPosTan((len * i) / n)
      pts[2 * i] = p.x
      pts[2 * i + 1] = p.y
    }
    out.push(pts)
  }
  return out
}

// a path through screen points, one closed polygon per contour
function polygons(Skia, contours, place) {
  'worklet'
  const pb = Skia.PathBuilder.Make()
  for (let k = 0; k < contours.length; k++) {
    const pts = contours[k]
    for (let i = 0; i < pts.length; i += 2) {
      const q = place(pts[i], pts[i + 1])
      if (i === 0) pb.moveTo(q.x, q.y)
      else pb.lineTo(q.x, q.y)
    }
    pb.close()
  }
  return pb.build()
}

/** A flat piece's outline on screen: every point through the piece's matrix `m`. */
export function planeOutline(Skia, contours, m) {
  'worklet'
  return polygons(Skia, contours, (u, v) => mapPoint(m, u, v))
}

/** A flap's outline on screen, the flap bent in strips (lib/flapBend.js flapStrips, `len` long):
 *  each point (u, s) through the matrix of the strip that holds it (`mats[i]`). */
export function stripOutline(Skia, contours, mats, len) {
  'worklet'
  return polygons(Skia, contours, (u, s) => mapPoint(mats[stripAt(s, len)], u, s))
}

/** The bounds of screen points (a quad's corners), drawn `inset` pt in. */
export function boundsOf(Skia, pts, inset) {
  'worklet'
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let k = 0; k < pts.length; k++) {
    x0 = Math.min(x0, pts[k].x)
    y0 = Math.min(y0, pts[k].y)
    x1 = Math.max(x1, pts[k].x)
    y1 = Math.max(y1, pts[k].y)
  }
  return Skia.XYWHRect(x0 + inset, y0 + inset, Math.max(0, x1 - x0 - 2 * inset), Math.max(0, y1 - y0 - 2 * inset))
}

/**
 * Frost what's already drawn under `path` (in the canvas's current space): blur it sx × sy there,
 * in place. `crop` (optional; native only) keeps the blur from reaching past it for what it
 * blurs, so the ground round an envelope never seeps in at its edges.
 */
export function frostUnder(Skia, c, path, sx, sy, crop) {
  'worklet'
  if (sx < 0.05 && sy < 0.05) return
  c.save()
  c.clipPath(path, ClipOp.Intersect, true)
  c.saveLayer(undefined, null, Skia.ImageFilter.MakeBlur(Math.max(0, sx), Math.max(0, sy), TileMode.Clamp, null, crop || null))
  c.restore()
  c.restore()
}
