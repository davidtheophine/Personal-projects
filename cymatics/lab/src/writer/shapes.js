// Shapes for the Writer's machined parts (from the v6 device): a rounded rectangle extruded into a
// prism, every edge of its face cut at 45° (a bright line when it catches the light), an optional
// window into its face. World cm.
//
//   prism({ cx, cy, w, h, r, z0, z1, cf, cb, hole, n }) → BufferGeometry
//     groups: 0 the face, 1 its cut edge, 2 the walls, 3 the back's cut edge, 4 the back, 5 the
//     window's cut edge, 6 its walls
import * as THREE from 'three'

// ---- geometry ------------------------------------------------------------------------------------
// a rounded rectangle's loop, counterclockwise: [x, y, nx, ny] (the outward normal), n + 1 points a
// corner. Loops of one shape inset by d (w − 2d, h − 2d, r − d) match point for point.
function loop(cx, cy, w, h, r, n = 10) {
  const out = []
  const corners = [
    [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cy - h / 2 + r, Math.PI],
  ]
  for (const [ox, oy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2)
      out.push([ox + r * Math.cos(a), oy + r * Math.sin(a), Math.cos(a), Math.sin(a)])
    }
  }
  return out
}

// collects triangles by group, each turned to face its vertices' normal
class Builder {
  constructor(groups) {
    this.g = Array.from({ length: groups }, () => [])
  }

  tri(group, a, b, c) {
    // a, b, c: [x, y, z, nx, ny, nz, u, v]
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const len = Math.hypot(...f)
    if (len < 1e-10) return // a degenerate one (a straight edge of no length)
    const n = [a[3] + b[3] + c[3], a[4] + b[4] + c[4], a[5] + b[5] + c[5]]
    const out = f[0] * n[0] + f[1] * n[1] + f[2] * n[2] >= 0 ? [a, b, c] : [a, c, b]
    this.g[group].push(...out)
  }

  quad(group, a, b, c, d) {
    this.tri(group, a, b, c)
    this.tri(group, a, c, d)
  }

  geometry() {
    const all = this.g.flat()
    const pos = new Float32Array(all.length * 3)
    const nor = new Float32Array(all.length * 3)
    const uv = new Float32Array(all.length * 2)
    all.forEach((v, i) => {
      pos.set(v.slice(0, 3), i * 3)
      const l = Math.hypot(v[3], v[4], v[5]) || 1
      nor.set([v[3] / l, v[4] / l, v[5] / l], i * 3)
      uv.set(v.slice(6, 8), i * 2)
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    let start = 0
    this.g.forEach((list, m) => {
      geo.addGroup(start, list.length, m)
      start += list.length
    })
    return geo
  }
}

// the arc length along a loop at each of its points
function arcs(L) {
  const s = [0]
  for (let i = 1; i <= L.length; i++) s.push(s[i - 1] + Math.hypot(L[i % L.length][0] - L[i - 1][0], L[i % L.length][1] - L[i - 1][1]))
  return s
}

// a strip between two matching loops: A at zA, B at zB, normals from the loop's (sx, sy) and nz
function strip(B, group, A, zA, Bl, zB, sx, nz, arc) {
  const n = A.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const v = (L, k, z, u) => [L[k][0], L[k][1], z, sx * L[k][2], sx * L[k][3], nz, u, z]
    B.quad(group, v(A, i, zA, arc[i]), v(A, j, zA, arc[i + 1]), v(Bl, j, zB, arc[i + 1]), v(Bl, i, zB, arc[i]))
  }
}

// a flat face at z, inside `outer` and outside `inner` (or none), facing nz
function face(B, group, outer, inner, z, nz) {
  const pts = (L) => {
    const out = []
    for (const p of L) {
      const q = out[out.length - 1]
      if (!q || Math.hypot(p[0] - q.x, p[1] - q.y) > 1e-7) out.push(new THREE.Vector2(p[0], p[1]))
    }
    if (out.length > 2 && out[0].distanceTo(out[out.length - 1]) < 1e-7) out.pop()
    return out
  }
  const contour = pts(outer)
  const holes = inner ? [pts(inner).reverse()] : []
  const all = [...contour, ...holes.flat()]
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
    const v = (p) => [p.x, p.y, z, 0, 0, nz, p.x, p.y]
    B.tri(group, v(all[a]), v(all[b]), v(all[c]))
  }
}

// A prism: a rounded rectangle (w × h, corners r, round (cx, cy)) from z0 (its back) to z1 (its face),
// its face's edges cut at 45° by cf and its back's by cb; optionally a window into its face (`hole`:
// a rounded rectangle, its walls `depth` deep, its edge cut by cf). Groups: 0 the face, 1 its cut
// edge, 2 the walls, 3 the back's cut edge, 4 the back, 5 the window's cut edge, 6 its walls.
export function prism({ cx, cy, w, h, r, z0, z1, cf, cb, hole, n = 10 }) {
  const B = new Builder(7)
  const O = loop(cx, cy, w, h, r, n)
  const Of = loop(cx, cy, w - 2 * cf, h - 2 * cf, r - cf, n)
  const Ob = loop(cx, cy, w - 2 * cb, h - 2 * cb, r - cb, n)
  const arc = arcs(O)
  let H = null
  let Hf = null
  if (hole) {
    H = loop(hole.cx, hole.cy, hole.w, hole.h, hole.r, n)
    Hf = loop(hole.cx, hole.cy, hole.w + 2 * cf, hole.h + 2 * cf, hole.r + cf, n)
  }
  face(B, 0, Of, Hf, z1, 1)
  strip(B, 1, Of, z1, O, z1 - cf, 1, 1, arc)
  strip(B, 2, O, z1 - cf, O, z0 + cb, 1, 0, arc)
  strip(B, 3, O, z0 + cb, Ob, z0, 1, -1, arc)
  face(B, 4, Ob, null, z0, -1)
  if (hole) {
    const ha = arcs(H)
    strip(B, 5, Hf, z1, H, z1 - cf, -1, 1, ha)
    strip(B, 6, H, z1 - cf, H, z1 - hole.depth, -1, 0, ha)
  }
  return B.geometry()
}

