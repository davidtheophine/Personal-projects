// Meshes in bottle space (millimetres, y up the axis from the base). Built straight from the
// profile in profile.js so the rasterized silhouette and the shader's tracer agree.
import * as THREE from 'three'
import { profileOf } from './profile.js'

// Points along the outer silhouette from the centre of the base to the top of the glass,
// spaced evenly by arc length so the heel and the lip (tight curves) get as many as they need.
export function outerSilhouette(kind, count = 230) {
  const p = profileOf(kind)
  const fine = []
  // the flat base: from the centre out to where the heel starts
  const baseR = p.outer(0)
  for (let i = 0; i <= 20; i++) fine.push([(baseR * i) / 20, 0])
  for (let y = 0.05; y <= p.glassTop + 1e-6; y += 0.05) fine.push([p.outer(y), y])
  const len = [0]
  for (let i = 1; i < fine.length; i++) {
    const dx = fine[i][0] - fine[i - 1][0]
    const dy = fine[i][1] - fine[i - 1][1]
    len.push(len[i - 1] + Math.hypot(dx, dy))
  }
  const total = len[len.length - 1]
  const out = []
  let j = 0
  for (let k = 0; k < count; k++) {
    const s = (total * k) / (count - 1)
    while (j < len.length - 2 && len[j + 1] < s) j++
    const t = (s - len[j]) / Math.max(1e-9, len[j + 1] - len[j])
    out.push([fine[j][0] + (fine[j + 1][0] - fine[j][0]) * t, fine[j][1] + (fine[j + 1][1] - fine[j][1]) * t])
  }
  return out
}

// A lathe in bottle space. phi = atan2(x, z) is 0 facing the camera (+z), so the seam sits at
// the back where no one sees it.
function lathe(points, segments, radiusAt) {
  const rings = points.length
  const pos = new Float32Array(rings * (segments + 1) * 3)
  let o = 0
  for (let i = 0; i < rings; i++) {
    for (let s = 0; s <= segments; s++) {
      const phi = -Math.PI + (2 * Math.PI * s) / segments
      const r = radiusAt ? radiusAt(i, phi, points[i]) : points[i][0]
      pos[o++] = r * Math.sin(phi)
      pos[o++] = points[i][1]
      pos[o++] = r * Math.cos(phi)
    }
  }
  const idx = []
  for (let i = 0; i < rings - 1; i++) {
    for (let s = 0; s < segments; s++) {
      const a = i * (segments + 1) + s
      const b = a + segments + 1
      // counter-clockwise seen from outside
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}

export function bottleGeometry(kind) {
  // 64 x 120 is plenty: the shader snaps every pixel onto the exact profile, so the mesh only
  // shapes the outline (the chord error is ~0.13 px at island size), and tiny triangles under
  // 4x MSAA would shade the heavy fragment shader two or three times per pixel
  const g = lathe(outerSilhouette(kind, 120), 64)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// A crown cap: a domed top plate, a rounded shoulder, and a skirt crimped into 21 flutes that
// flare toward a rolled bottom edge. Real caps are pressed tin-plate, 32 mm across.
export function capGeometry(kind) {
  const p = profileOf(kind)
  const y0 = p.capY0
  const y1 = p.capY1
  const R = p.capR - 0.35
  const pts = []
  // top plate, from the centre out (slightly domed)
  for (let i = 0; i <= 12; i++) {
    const r = (R - 1.6) * (i / 12)
    pts.push([r, y1 + 0.25 * (1 - (r / (R - 1.6)) ** 2)])
  }
  // rounded shoulder down to the skirt
  for (let i = 1; i <= 10; i++) {
    const a = (Math.PI / 2) * (i / 10)
    pts.push([R - 1.6 + 1.6 * Math.sin(a), y1 - 1.6 + 1.6 * Math.cos(a)])
  }
  // the skirt, flaring a little toward the bottom
  const skirtTop = y1 - 1.6
  for (let i = 1; i <= 18; i++) {
    const u = i / 18
    pts.push([R + 0.35 * u * u, skirtTop - (skirtTop - y0 - 0.5) * u])
  }
  // the rolled edge, curling in
  for (let i = 1; i <= 5; i++) {
    const a = (Math.PI / 2) * (i / 5)
    pts.push([R + 0.35 - 0.55 * Math.sin(a) * 0.9, y0 + 0.5 - 0.5 * Math.sin(a)])
  }
  const flutes = 21
  const crimp = (phi) => {
    const c = Math.cos(flutes * phi)
    return Math.sign(c) * Math.pow(Math.abs(c), 0.55)
  }
  const shoulderRings = 13 + 10
  const g = lathe(pts, flutes * 8, (i, phi, pt) => {
    if (i < shoulderRings - 2) return pt[0]
    // crimp depth grows from the shoulder to the skirt's edge
    const u = Math.min(1, (i - (shoulderRings - 2)) / 12)
    return pt[0] + (0.15 + 0.5 * u) * crimp(phi) * Math.min(1, u * 3)
  })
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// Overall length (base to cap top), for framing.
export function bottleLength(kind) {
  const p = profileOf(kind)
  return p.closure === 'swing' ? p.capY1 + 3.6 : p.capY1 + 0.3
}

// The swing-top's closure, in bottle space: a porcelain stopper on a red rubber gasket, and the
// wire bail (a collar round the neck, two arms up the neck, an arch over the stopper).
// Returns the parts so the engine can give each its material; `hinge` is where the stopper
// swings open from on arrival.
export function swingClosure(kind) {
  const p = profileOf(kind)
  const y0 = p.capY0
  const y1 = p.capY1
  const R = p.capR
  // gasket: a squashed ring sitting on the lip
  const gasketPts = []
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (i / 10)
    gasketPts.push([R + 0.2 + 0.9 * Math.sin(a), y0 + 1.25 - 1.25 * Math.cos(a)])
  }
  const gasket = lathe(gasketPts.map(([r, y]) => [r, y]), 96)
  gasket.computeVertexNormals()
  // stopper: a short cylinder, a softly domed top
  const sp = []
  sp.push([0.01, y0 + 2.4])
  sp.push([R - 0.6, y0 + 2.4])
  for (let i = 0; i <= 6; i++) sp.push([R - 0.6 + 0.6 * Math.sin((Math.PI / 2) * (i / 6)), y0 + 2.4 + 0.8 * (i / 6)])
  sp.push([R - 0.2, y1 - 5.2])
  for (let i = 1; i <= 14; i++) {
    const a = (Math.PI / 2) * (i / 14)
    sp.push([(R - 0.2) * Math.cos(a) + 0.01, y1 - 5.2 + 5.2 * Math.sin(a)])
  }
  const stopper = lathe(sp, 96)
  stopper.computeVertexNormals()
  // the wire: tubes along curves
  const wire = (pts, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])), closed, 'centripetal')
    return new THREE.TubeGeometry(curve, closed ? 96 : 48, 0.72, 8, closed)
  }
  const cr = p.outer(p.collarY) + 0.9
  const collar = []
  for (let i = 0; i < 24; i++) {
    const a = (2 * Math.PI * i) / 24
    collar.push([cr * Math.sin(a), p.collarY, cr * Math.cos(a)])
  }
  const [hx, hy] = p.hinge
  const armL = wire([[-cr, p.collarY, 0], [-cr - 0.4, p.collarY + 8, 0.3], [-hx - 0.6, hy - 6, 0.4], [-hx, hy, 0]])
  const armR = wire([[cr, p.collarY, 0], [cr + 0.4, p.collarY + 8, 0.3], [hx + 0.6, hy - 6, 0.4], [hx, hy, 0]])
  const arch = wire([[-hx, hy, 0], [-hx + 1.5, y1 + 1.8, 0], [0, y1 + 2.6, 0], [hx - 1.5, y1 + 1.8, 0], [hx, hy, 0]])
  const ring = wire(collar, true)
  return { gasket, stopper, wires: [ring, armL, armR], arch, hinge: [hx, hy] }
}
