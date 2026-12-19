// Soft solids for the upright Writer (v8): every part is a flat outline pushed into depth with its edges
// rounded over, as a cast or machined part's are (David, 2026-12-14: the flat machine looked "poor and
// blocky, and obviously computer-generated"). A sharp edge never catches light the way a real one does;
// a rounded one carries a line of highlight round the part and lets it sit in the light.
//
//   roundedRect(w, h, r, n?)     a rounded rectangle round (0, 0), counter-clockwise: [{ x, y, nx, ny }]
//                                (the outward normal at each point)
//   stadium(w, h, n?)            a rounded rectangle whose short ends are half-circles
//   arched(w, y0, cy, r0, n?)    a panel w wide from y0 up to an arch: a half-circle of radius w/2
//                                round (0, cy); its two bottom corners rounded r0
//   softSlab(outline, depth, { front, back, arcs, uv })   the outline pushed from z = 0 to z = depth,
//                                both faces' edges rounded over (radius front / back; the outline must
//                                curve no tighter than that). uv in cm (uv × the scale). Groups: 0 the
//                                front face, 1 its rounded edge, 2 the wall, 3 the back's rounded edge,
//                                4 the back face
//   profileArc(cx, cy, r, a0, a1, n)   points along an arc, for a lathe's profile
//   holedSlab(outline, holes, depth, { edge, segs })   an outline with windows cut through it, pushed
//                                from z = 0 to z = depth, every edge (outside and the windows')
//                                rounded over by `edge`: the faces keep the outlines, the walls stand
//                                `edge` outside the outline and inside each window. uv in cm
//   smoothNormals(geometry, crease?)   normals shared across edges gentler than the crease (radians)
import * as THREE from 'three'

export function roundedRect(w, h, r, n = 12) {
  const out = []
  r = Math.min(r, w / 2, h / 2)
  const corners = [
    [w / 2 - r, -h / 2 + r, -Math.PI / 2],
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
  ]
  for (const [ox, oy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2)
      out.push({ x: ox + r * Math.cos(a), y: oy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
    }
  }
  return out
}

export function stadium(w, h, n = 16) {
  return roundedRect(w, h, Math.min(w, h) / 2, n)
}

export function arched(w, y0, cy, r0, n = 96) {
  const R = w / 2
  const out = []
  // the bottom right corner, up the right side, over the arch, down the left side, the bottom left corner
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2)
    out.push({ x: R - r0 + r0 * Math.cos(a), y: y0 + r0 + r0 * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI
    out.push({ x: R * Math.cos(a), y: cy + R * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
  }
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * (Math.PI / 2)
    out.push({ x: -R + r0 + r0 * Math.cos(a), y: y0 + r0 + r0 * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) })
  }
  return out
}

/** A flat outline as a plane (z = 0, facing +z), uv 0…1 across its box: for a picture with rounded
 * corners. */
export function outlinePlane(outline) {
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (const p of outline) {
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    y0 = Math.min(y0, p.y)
    y1 = Math.max(y1, p.y)
  }
  const n = outline.length
  const pos = [0, 0, 0]
  const uvs = [(0 - x0) / (x1 - x0), (0 - y0) / (y1 - y0)]
  for (const p of outline) {
    pos.push(p.x, p.y, 0)
    uvs.push((p.x - x0) / (x1 - x0), (p.y - y0) / (y1 - y0))
  }
  const index = []
  for (let j = 0; j < n; j++) index.push(0, 1 + j, 1 + ((j + 1) % n))
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n + 1 }, () => [0, 0, 1]).flat(), 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(index)
  return geo
}

export function profileArc(cx, cy, r, a0, a1, n = 8) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return new THREE.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a))
  })
}

export function softSlab(outline, depth, { front = 0.3, back = 0.3, arcs = 8, uv = 1 } = {}) {
  const pts = outline
  const n = pts.length
  // the outline's length so far at each point (the walls' u)
  const run = [0]
  for (let j = 1; j <= n; j++) run.push(run[j - 1] + Math.hypot(pts[j % n].x - pts[j - 1].x, pts[j % n].y - pts[j - 1].y))
  // the profile, from the front face's edge round to the back's: [inset, z, nIn (outline normal share), nz, v]
  const prof = []
  let v = 0
  const push = (inset, z, a, b) => {
    if (prof.length) {
      const p = prof[prof.length - 1]
      v += Math.hypot(inset - p[0], z - p[1])
    }
    prof.push([inset, z, a, b, v])
  }
  for (let i = 0; i <= arcs; i++) {
    const f = (i / arcs) * (Math.PI / 2)
    push(front * (1 - Math.sin(f)), depth - front * (1 - Math.cos(f)), Math.sin(f), Math.cos(f))
  }
  for (let i = 0; i <= arcs; i++) {
    const f = (i / arcs) * (Math.PI / 2)
    push(back * (1 - Math.cos(f)), back * (1 - Math.sin(f)), Math.cos(f), -Math.sin(f))
  }
  const groups = [[], [], [], [], []]
  const vert = (x, y, z, nx, ny, nz, u, w) => [x, y, z, nx, ny, nz, u * uv, w * uv]
  const tri = (g, a, b, c) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    if (Math.hypot(...f) < 1e-12) return
    const m = [a[3] + b[3] + c[3], a[4] + b[4] + c[4], a[5] + b[5] + c[5]]
    groups[g].push(...(f[0] * m[0] + f[1] * m[1] + f[2] * m[2] >= 0 ? [a, b, c] : [a, c, b]))
  }
  const ringAt = (k, j) => {
    const p = pts[j % n]
    const [inset, z, a, b, w] = prof[k]
    return vert(p.x - p.nx * inset, p.y - p.ny * inset, z, p.nx * a, p.ny * a, b, run[j], w)
  }
  // the rounded edges and the wall: front edge (rows 0…arcs), the wall (arcs → arcs+1), the back edge
  for (let k = 0; k < prof.length - 1; k++) {
    const g = k < arcs ? 1 : k === arcs ? 2 : 3
    for (let j = 0; j < n; j++) {
      const a = ringAt(k, j)
      const b = ringAt(k, j + 1)
      const c = ringAt(k + 1, j + 1)
      const d = ringAt(k + 1, j)
      tri(g, a, b, c)
      tri(g, a, c, d)
    }
  }
  // the faces: a fan from the middle of the inset outline (the outlines here are all convex)
  let cx = 0
  let cy = 0
  for (const p of pts) {
    cx += p.x / n
    cy += p.y / n
  }
  for (const [k, z, nz, g] of [
    [0, depth, 1, 0],
    [prof.length - 1, 0, -1, 4],
  ]) {
    const inset = prof[k][0]
    const mid = vert(cx, cy, z, 0, 0, nz, cx, cy)
    for (let j = 0; j < n; j++) {
      const p = pts[j]
      const q = pts[(j + 1) % n]
      const a = vert(p.x - p.nx * inset, p.y - p.ny * inset, z, 0, 0, nz, p.x - p.nx * inset, p.y - p.ny * inset)
      const b = vert(q.x - q.nx * inset, q.y - q.ny * inset, z, 0, 0, nz, q.x - q.nx * inset, q.y - q.ny * inset)
      tri(g, mid, a, b)
    }
  }
  const all = groups.flat()
  const pos = new Float32Array(all.length * 3)
  const nor = new Float32Array(all.length * 3)
  const uvs = new Float32Array(all.length * 2)
  all.forEach((p, i) => {
    pos.set(p.slice(0, 3), i * 3)
    const l = Math.hypot(p[3], p[4], p[5]) || 1
    nor.set([p[3] / l, p[4] / l, p[5] / l], i * 3)
    uvs.set(p.slice(6, 8), i * 2)
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  let start = 0
  groups.forEach((g, i) => {
    geo.addGroup(start, g.length, i)
    start += g.length
  })
  return geo
}

/** An outline with windows cut through it (the column's face), pushed from z = 0 to z = depth, its
 * edges rounded over by `edge` (three's extrude bevel: a quarter ellipse, tangent to the face and the
 * wall). The faces keep the outlines; the walls stand `edge` outside the outline and inside each
 * window. uv in cm. */
export function holedSlab(outline, holes, depth, { edge = 0.3, segs = 5 } = {}) {
  const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, p.y)))
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p.x, p.y)).reverse()))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - 2 * edge),
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: segs,
    curveSegments: 1,
  })
  geo.translate(0, 0, edge)
  return smoothNormals(geo, Math.PI / 4)
}

/** Normals shared by every face meeting at a point whose own normals are within `crease` of each
 * other (extrude's normals are per face, so a rounded edge would show its facets). */
export function smoothNormals(geometry, crease = Math.PI / 4) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const pos = g.getAttribute('position')
  const n = pos.count
  const fn = new Float32Array(n) // a triangle's normal (area-weighted), per triangle
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  for (let t = 0; t < n / 3; t++) {
    a.fromBufferAttribute(pos, 3 * t)
    b.fromBufferAttribute(pos, 3 * t + 1).sub(a)
    c.fromBufferAttribute(pos, 3 * t + 2).sub(a)
    b.cross(c)
    fn[3 * t] = b.x
    fn[3 * t + 1] = b.y
    fn[3 * t + 2] = b.z
  }
  const at = new Map()
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`
    let l = at.get(k)
    if (!l) at.set(k, (l = []))
    l.push(i)
  }
  const out = new Float32Array(n * 3)
  const cos = Math.cos(crease)
  for (const l of at.values()) {
    for (const i of l) {
      const t = (i / 3) | 0
      const nx = fn[3 * t]
      const ny = fn[3 * t + 1]
      const nz = fn[3 * t + 2]
      const nl = Math.hypot(nx, ny, nz) || 1
      let sx = 0
      let sy = 0
      let sz = 0
      for (const j of l) {
        const u = (j / 3) | 0
        const mx = fn[3 * u]
        const my = fn[3 * u + 1]
        const mz = fn[3 * u + 2]
        const ml = Math.hypot(mx, my, mz) || 1
        if ((nx * mx + ny * my + nz * mz) / (nl * ml) >= cos) {
          sx += mx
          sy += my
          sz += mz
        }
      }
      const sl = Math.hypot(sx, sy, sz) || 1
      out[3 * i] = sx / sl
      out[3 * i + 1] = sy / sl
      out[3 * i + 2] = sz / sl
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3))
  return g
}
