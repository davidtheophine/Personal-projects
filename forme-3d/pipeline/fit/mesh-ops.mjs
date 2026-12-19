// Mesh operations on an indexed render mesh { position, uv, index }.
// Render meshes duplicate vertices along UV seams, so every topological
// operation (smoothing, normals, push-out) runs on "welded" ids: vertices that
// share a position share an id. Positions stay identical across a seam, so
// nothing cracks.

// `tol` also merges near-coincident vertices: free garments often have tiny
// gaps along modelled seams (the jeans' inseam), which would otherwise count
// as openings and leave the scan showing through along them.
export function weld(mesh, tol = 0.0015) {
  const n = mesh.position.length / 3
  const P = mesh.position
  const grid = new Map()
  const rep = [] // representative position per weld id
  const id = new Int32Array(n)
  let count = 0
  const cell = (x) => Math.floor(x / tol)
  for (let i = 0; i < n; i++) {
    const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]
    const cx = cell(x), cy = cell(y), cz = cell(z)
    let found = -1
    for (let dx = -1; dx <= 1 && found < 0; dx++) for (let dy = -1; dy <= 1 && found < 0; dy++) for (let dz = -1; dz <= 1 && found < 0; dz++) {
      const list = grid.get(`${cx + dx},${cy + dy},${cz + dz}`)
      if (!list) continue
      for (const w of list) {
        const ddx = rep[3 * w] - x, ddy = rep[3 * w + 1] - y, ddz = rep[3 * w + 2] - z
        if (ddx * ddx + ddy * ddy + ddz * ddz <= tol * tol) { found = w; break }
      }
    }
    if (found < 0) {
      found = count++
      rep.push(x, y, z)
      const k = `${cx},${cy},${cz}`
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(found)
    }
    id[i] = found
  }
  const members = Array.from({ length: count }, () => [])
  for (let i = 0; i < n; i++) members[id[i]].push(i)
  // Neighbours and boundary detection on welded topology.
  const nb = Array.from({ length: count }, () => new Set())
  const edgeUse = new Map()
  const I = mesh.index
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = id[I[t + e]], b = id[I[t + ((e + 1) % 3)]]
      nb[a].add(b); nb[b].add(a)
      const key = a < b ? `${a}_${b}` : `${b}_${a}`
      edgeUse.set(key, (edgeUse.get(key) ?? 0) + 1)
    }
  }
  const boundary = new Uint8Array(count)
  for (const [key, uses] of edgeUse) if (uses === 1) { const [a, b] = key.split('_').map(Number); boundary[a] = boundary[b] = 1 }
  return { id, count, members, nb: nb.map((s) => [...s]), boundary }
}

// Midpoint subdivision: each triangle becomes four. UVs are averaged too.
export function subdivide(mesh) {
  const P = Array.from(mesh.position), U = Array.from(mesh.uv), I = mesh.index
  const mid = new Map()
  const midpoint = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`
    let m = mid.get(key)
    if (m === undefined) {
      m = P.length / 3
      P.push((P[3 * a] + P[3 * b]) / 2, (P[3 * a + 1] + P[3 * b + 1]) / 2, (P[3 * a + 2] + P[3 * b + 2]) / 2)
      U.push((U[2 * a] + U[2 * b]) / 2, (U[2 * a + 1] + U[2 * b + 1]) / 2)
      mid.set(key, m)
    }
    return m
  }
  const out = []
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]
    const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a)
    out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
  }
  return { position: Float64Array.from(P), uv: Float64Array.from(U), index: Uint32Array.from(out) }
}

// Read and write positions per welded id.
export function weldedPositions(mesh, W) {
  const p = new Float64Array(W.count * 3)
  for (let w = 0; w < W.count; w++) { const i = W.members[w][0]; p[3 * w] = mesh.position[3 * i]; p[3 * w + 1] = mesh.position[3 * i + 1]; p[3 * w + 2] = mesh.position[3 * i + 2] }
  return p
}
export function scatterPositions(mesh, W, p) {
  for (let w = 0; w < W.count; w++) for (const i of W.members[w]) { mesh.position[3 * i] = p[3 * w]; mesh.position[3 * i + 1] = p[3 * w + 1]; mesh.position[3 * i + 2] = p[3 * w + 2] }
}

// Taubin smoothing (lambda/mu): removes faceting without the shrinkage plain
// Laplacian smoothing causes. Boundary vertices (hems, cuffs, collars) are
// smoothed only along the boundary so openings keep their shape.
export function taubin(p, W, iterations = 6, lambda = 0.5, mu = -0.53) {
  for (let it = 0; it < iterations; it++) {
    for (const f of [lambda, mu]) {
      const next = Float64Array.from(p)
      for (let w = 0; w < W.count; w++) {
        const ns = W.boundary[w] ? W.nb[w].filter((u) => W.boundary[u]) : W.nb[w]
        if (!ns.length) continue
        let sx = 0, sy = 0, sz = 0
        for (const u of ns) { sx += p[3 * u]; sy += p[3 * u + 1]; sz += p[3 * u + 2] }
        next[3 * w] += f * (sx / ns.length - p[3 * w])
        next[3 * w + 1] += f * (sy / ns.length - p[3 * w + 1])
        next[3 * w + 2] += f * (sz / ns.length - p[3 * w + 2])
      }
      p.set(next)
    }
  }
  return p
}

// Push welded vertices outside a surface by `margin`, then spread each push to
// unpushed neighbours so the cloth bulges instead of spiking.
//   closest(x,y,z) -> { q, n, d } with n the surface's outward normal.
//   filter(x,y,z) -> whether this vertex may be pushed (e.g. a waist band).
export function pushOutside(p, W, closest, { margin, reach = 0.06, passes = 3, spread = 4, filter = () => true }) {
  let total = 0
  for (let pass = 0; pass < passes; pass++) {
    const push = new Float64Array(p.length)
    const pushed = new Uint8Array(W.count)
    let count = 0
    for (let w = 0; w < W.count; w++) {
      const x = p[3 * w], y = p[3 * w + 1], z = p[3 * w + 2]
      if (!filter(x, y, z)) continue
      const { q, n, d } = closest(x, y, z)
      if (d > reach) continue
      const s = (x - q[0]) * n[0] + (y - q[1]) * n[1] + (z - q[2]) * n[2]
      if (s >= margin) continue
      pushed[w] = 1; count++
      push[3 * w] = q[0] + n[0] * margin - x
      push[3 * w + 1] = q[1] + n[1] * margin - y
      push[3 * w + 2] = q[2] + n[2] * margin - z
    }
    let P = push
    for (let k = 0; k < spread; k++) {
      const next = Float64Array.from(P)
      for (let w = 0; w < W.count; w++) {
        if (pushed[w]) continue
        let sx = 0, sy = 0, sz = 0
        for (const u of W.nb[w]) { sx += P[3 * u]; sy += P[3 * u + 1]; sz += P[3 * u + 2] }
        const n = W.nb[w].length || 1
        next[3 * w] = 0.6 * sx / n; next[3 * w + 1] = 0.6 * sy / n; next[3 * w + 2] = 0.6 * sz / n
      }
      P = next
    }
    for (let i = 0; i < p.length; i++) p[i] += P[i]
    total = count
    if (!count) break
  }
  return total // vertices still violating on the last pass
}

// Smooth normals on welded topology, written back to every duplicate.
export function weldedNormals(mesh, W) {
  const n = new Float64Array(W.count * 3)
  const P = mesh.position, I = mesh.index
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]
    const ax = P[3 * b] - P[3 * a], ay = P[3 * b + 1] - P[3 * a + 1], az = P[3 * b + 2] - P[3 * a + 2]
    const bx = P[3 * c] - P[3 * a], by = P[3 * c + 1] - P[3 * a + 1], bz = P[3 * c + 2] - P[3 * a + 2]
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
    for (const v of [a, b, c]) { const w = W.id[v]; n[3 * w] += nx; n[3 * w + 1] += ny; n[3 * w + 2] += nz }
  }
  const out = new Float64Array(P.length)
  for (let w = 0; w < W.count; w++) {
    const l = Math.hypot(n[3 * w], n[3 * w + 1], n[3 * w + 2]) || 1
    for (const i of W.members[w]) { out[3 * i] = n[3 * w] / l; out[3 * i + 1] = n[3 * w + 1] / l; out[3 * i + 2] = n[3 * w + 2] / l }
  }
  return out
}

// Close modelled seams that were left open: a boundary vertex with another,
// non-adjacent boundary vertex within `maxGap` is half of a slit (the jeans'
// inseams), not an opening like a hem. Both sides snap to their midpoint, so
// a later weld merges them and the slit stops counting as an edge.
export function closeSeams(mesh, maxGap = 0.008) {
  const W = weld(mesh, 0.0015)
  const P = mesh.position
  const bnd = []
  for (let w = 0; w < W.count; w++) if (W.boundary[w]) bnd.push(w)
  const pos = (w) => { const i = W.members[w][0]; return [P[3 * i], P[3 * i + 1], P[3 * i + 2]] }
  const parent = new Map(bnd.map((w) => [w, w]))
  const find = (a) => { while (parent.get(a) !== a) { parent.set(a, parent.get(parent.get(a))); a = parent.get(a) } return a }
  let pairs = 0
  for (let i = 0; i < bnd.length; i++) {
    const a = bnd[i], pa = pos(a), adj = new Set(W.nb[a])
    for (let j = i + 1; j < bnd.length; j++) {
      const b = bnd[j]
      if (adj.has(b)) continue
      const pb = pos(b)
      const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2])
      if (d < maxGap) { parent.set(find(a), find(b)); pairs++ }
    }
  }
  const groups = new Map()
  for (const w of bnd) { const r = find(w); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(w) }
  let snapped = 0
  for (const g of groups.values()) {
    if (g.length < 2) continue
    const c = [0, 0, 0]
    for (const w of g) { const p = pos(w); c[0] += p[0]; c[1] += p[1]; c[2] += p[2] }
    for (let k = 0; k < 3; k++) c[k] /= g.length
    for (const w of g) for (const i of W.members[w]) { P[3 * i] = c[0]; P[3 * i + 1] = c[1]; P[3 * i + 2] = c[2]; snapped++ }
  }
  return pairs
}

// Fill small holes (a free model's leftovers, like a gap in an inseam that was
// too wide to snap shut): boundary loops of at most `maxVerts` vertices and
// `maxSize` across get a centre vertex and a fan of triangles. Triangles are
// wound against the boundary half-edges so the patch faces the same way as
// its neighbours. Returns a new mesh.
export function fillSmallHoles(mesh, { maxVerts = 10, maxSize = 0.05 } = {}) {
  const W = weld(mesh, 0.0015)
  const I = mesh.index
  const half = new Map() // welded "a_b" -> render (a, b)
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = I[t + e], b = I[t + ((e + 1) % 3)]
    half.set(`${W.id[a]}_${W.id[b]}`, [a, b])
  }
  // Boundary half-edges are those whose twin is missing.
  const next = new Map()
  for (const [key, [a, b]] of half) {
    const [wa, wb] = key.split('_').map(Number)
    if (!half.has(`${wb}_${wa}`)) next.set(wa, { wb, a, b })
  }
  const P = Array.from(mesh.position), U = Array.from(mesh.uv), out = Array.from(I)
  const used = new Set()
  let filled = 0
  for (const start of next.keys()) {
    if (used.has(start)) continue
    const loop = []
    let w = start
    while (next.has(w) && !used.has(w) && loop.length <= maxVerts + 1) { used.add(w); loop.push(next.get(w)); w = next.get(w).wb }
    if (w !== start || loop.length < 3 || loop.length > maxVerts) continue
    const pts = loop.map(({ a }) => [P[3 * a], P[3 * a + 1], P[3 * a + 2]])
    let size = 0
    for (const p of pts) for (const q of pts) size = Math.max(size, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))
    if (size > maxSize) continue
    const c = P.length / 3
    P.push(...[0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length))
    U.push(loop.reduce((s, { a }) => s + U[2 * a], 0) / loop.length, loop.reduce((s, { a }) => s + U[2 * a + 1], 0) / loop.length)
    for (const { a, b } of loop) out.push(b, a, c)
    filled++
  }
  return { mesh: { position: Float64Array.from(P), uv: Float64Array.from(U), index: Uint32Array.from(out) }, filled }
}
