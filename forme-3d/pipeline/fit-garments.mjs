// Fit free MakeHuman garments onto the Ten24 scan. No Blender: plain JS.
//
//   node pipeline/fit-garments.mjs [--only sweater,jeans] [--debug]
//
// The garments are authored against MakeHuman's body, not the scan's, so an
// invisible MakeHuman body (the "cage") is brought onto the scan and the
// garments ride along on it:
//   1. Rest: MakeHuman's default young man; each garment is fitted to it with
//      its own .mhclo, which is exactly what the garment was authored for.
//   2. Pose: swing the arms to the scan's angle with MakeHuman's own rig
//      weights. Garments get the body's weights through their .mhclo refs.
//   3. Align: scale and move the cage onto the scan by landmarks.
//   4. Wrap: pull the cage onto the scan's surface (closest point + smoothing).
//      Garments follow through the same refs.
//   5. Push-out: any garment vertex left inside the scan is pushed outside it.
//
// Output: spike/public/assets/garments/<id>.glb (+ debug cage GLBs with --debug).

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { shoeMatrix, SHOE_FEET, SNEAKER } from '../spike/src/placement.js'
import { readObj } from './lib/obj-quads.mjs'
import { loadBase, applyTarget, joint, centroid, chainWeights, rotateWeighted, rotatePoint, rotationBetween, ARM_CHAIN, FOREARM_CHAIN } from './fit/mh.mjs'
import { readMhclo, fitMhclo, carryScalar, carryVec3 } from './fit/mhclo.mjs'
import { writeGlb, vertexNormals } from './fit/glb.mjs'
import { weld, subdivide, taubin, pushOutside, weldedPositions, scatterPositions, weldedNormals, closeSeams, fillSmallHoles } from './fit/mesh-ops.mjs'

const SUBDIVISIONS = 2
const COVER_REACH = 0.08 // a scan vertex within this of a garment (away from its openings) is hidden under it

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const MH = join(ROOT, 'pipeline', 'raw', 'makehuman')
const OUT = join(ROOT, 'spike', 'public', 'assets', 'garments')
const TEX = join(ROOT, 'pipeline', 'raw', 'derived-garments')
const argv = process.argv.slice(2)
const DEBUG = argv.includes('--debug')
const ONLY = (argv[argv.indexOf('--only') + 1] ?? '').split(',').filter((s) => argv.includes('--only') && s)
mkdirSync(OUT, { recursive: true })
mkdirSync(TEX, { recursive: true })

export const GARMENTS = {
  sweater: { slot: 'top', mhclo: 'clothes/mindfront_knitted_sweater_01/mindfront_knitted_sweater_01.mhclo', margin: 0.007, layer: 2 },
  fisherman: { slot: 'top', mhclo: 'clothes/toigo_fisherman_sweater/toigo_fisherman_sweater.mhclo', margin: 0.007, layer: 2 },
  // This free model ships with its inseams open (up to ~2 cm): close them.
  jeans: { slot: 'bottom', mhclo: 'clothes/punkduck_male_classic_jeans/punkduck_male_classic_jeans.mhclo', margin: 0.005, layer: 1, seamGap: 0.025 },
  trousers: { slot: 'bottom', mhclo: 'clothes/mindfront_male_trousers_2/mindfront_male_trousers_2.mhclo', margin: 0.005, layer: 1 },
  beanie: { slot: 'hat', mhclo: 'clothes/mindfront_knitted_hat_01/mindfront_knitted_hat_01.mhclo', margin: 0.006, layer: 3 },
}

// ---------------------------------------------------------------- scan
const scanManifest = JSON.parse(readFileSync(join(ROOT, 'spike', 'public', 'assets', 'scan', 'scan.json'), 'utf8'))
const LM = scanManifest.landmarks
const scanObj = readObj(join(ROOT, 'pipeline', 'raw', 'ten24', 'Ten24_Sample_OBJ_SubD_Level3.OBJ'))
function triangulate(o) {
  const idx = []
  for (let f = 0; f < o.faceCount; f++) {
    const s = o.faceStart[f], k = o.faceStart[f + 1] - s
    for (let c = 1; c < k - 1; c++) idx.push(o.corners[2 * s], o.corners[2 * (s + c)], o.corners[2 * (s + c + 1)])
  }
  return Uint32Array.from(idx)
}
const scanGeo = new THREE.BufferGeometry()
scanGeo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(scanObj.pos), 3))
scanGeo.setIndex(new THREE.BufferAttribute(triangulate(scanObj), 1))
const scanBVH = new MeshBVH(scanGeo)
const scanIndex = scanGeo.index.array
const scanPos = scanGeo.attributes.position.array
// Region per scan vertex from prep-scan (0 body, 1 head+neck, 2/3 arms, 4 shoes).
const scanPart = new Uint8Array(readFileSync(join(ROOT, 'spike', 'public', 'assets', 'scan', 'scan-parts.bin')))
const HAND_REACH = 0.17 // metres from the fingertip: the hand itself
const isHand = (v) => (scanPart[v] === 2 || scanPart[v] === 3) && [LM.armL.tip, LM.armR.tip].some((t) =>
  Math.hypot(scanPos[3 * v] - t[0], scanPos[3 * v + 1] - t[1], scanPos[3 * v + 2] - t[2]) < HAND_REACH)
const BROW_Y = LM.noseTip[1] + 0.045 // hats may hide hair above this, never the face
const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
const _p = new THREE.Vector3()
function closestOnScan(x, y, z) {
  _p.set(x, y, z)
  scanBVH.closestPointToPoint(_p, hit)
  const f = hit.faceIndex * 3
  const a = scanIndex[f], b = scanIndex[f + 1], c = scanIndex[f + 2]
  const ux = scanPos[3 * b] - scanPos[3 * a], uy = scanPos[3 * b + 1] - scanPos[3 * a + 1], uz = scanPos[3 * b + 2] - scanPos[3 * a + 2]
  const vx = scanPos[3 * c] - scanPos[3 * a], vy = scanPos[3 * c + 1] - scanPos[3 * a + 1], vz = scanPos[3 * c + 2] - scanPos[3 * a + 2]
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
  const l = Math.hypot(nx, ny, nz) || 1
  return { q: [hit.point.x, hit.point.y, hit.point.z], n: [nx / l, ny / l, nz / l], d: hit.distance }
}

// ---------------------------------------------------------------- 1. rest cage
const base = loadBase(join(MH, 'mpfb'))
for (const t of ['caucasian', 'african', 'asian']) applyTarget(base, join(MH, 'mpfb', 'targets', 'macrodetails', `${t}-male-young.target`), 1 / 3)
const bodyVerts = [...base.groups.get('body')]
const bodyFaces = base.groupFaces.get('body')
const isBody = new Uint8Array(base.count)
for (const v of bodyVerts) isBody[v] = 1

const weights = JSON.parse(readFileSync(join(MH, 'mpfb', 'rigs', 'standard', 'weights.mixamo.json'), 'utf8'))
const chainL = chainWeights(weights, base.count, ARM_CHAIN('l'))
const chainR = chainWeights(weights, base.count, ARM_CHAIN('r'))

const garments = Object.entries(GARMENTS)
  .filter(([id]) => !ONLY.length || ONLY.includes(id))
  .map(([id, g]) => {
    const m = readMhclo(join(MH, g.mhclo))
    const pos = fitMhclo(m, base.pos)
    return { id, ...g, m, pos, restGroups: coincident(pos, 0.001), wL: carryScalar(m, chainL), wR: carryScalar(m, chainR) }
  })

// Garment vertices that coincide on MakeHuman's own body are one point split
// for UVs or panels (the jeans' inseam). Each rides on different body vertices,
// so fitting drifts them apart into a visible crack; they are re-joined after
// fitting.
function coincident(pos, tol) {
  const grid = new Map()
  const groupOf = new Int32Array(pos.length / 3).fill(-1)
  const groups = []
  for (let i = 0; i < pos.length / 3; i++) {
    const k = `${Math.round(pos[3 * i] / tol)},${Math.round(pos[3 * i + 1] / tol)},${Math.round(pos[3 * i + 2] / tol)}`
    if (grid.has(k)) { const gi = grid.get(k); groups[gi].push(i); groupOf[i] = gi } else { grid.set(k, groups.length); groupOf[i] = groups.length; groups.push([i]) }
  }
  return groups.filter((g) => g.length > 1)
}
function rejoin(g) {
  for (const group of g.restGroups) {
    const c = [0, 0, 0]
    for (const i of group) for (let k = 0; k < 3; k++) c[k] += g.pos[3 * i + k]
    for (const i of group) for (let k = 0; k < 3; k++) g.pos[3 * i + k] = c[k] / group.length
  }
}

// ---------------------------------------------------------------- 2. pose arms
// Two segments, like a real arm: first the whole arm turns about the shoulder
// so the upper arm points where his does, then the forearm turns about the
// elbow so it points at his fingertips. His elbow is found on the scanned
// arm's centreline at the same fraction of arm length as MakeHuman's.
const sub = (a, b) => a.map((x, i) => x - b[i])
const dist = (a, b) => Math.hypot(...sub(a, b))
function armTip(chain, shoulder) {
  let best = -1, tip = null
  for (let v = 0; v < base.count; v++) {
    if (!isBody[v] || chain[v] < 0.98) continue
    const d = Math.hypot(base.pos[3 * v] - shoulder[0], base.pos[3 * v + 1] - shoulder[1])
    if (d > best) { best = d; tip = [base.pos[3 * v], base.pos[3 * v + 1], base.pos[3 * v + 2]] }
  }
  return tip
}
function alongCentreline(cl, fraction) {
  const seg = cl.slice(1).map((p, i) => dist(p, cl[i]))
  const total = seg.reduce((a, b) => a + b, 0)
  let want = fraction * total
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i]) return cl[i].map((x, k) => x + (cl[i + 1][k] - x) * (want / seg[i]))
    want -= seg[i]
  }
  return cl[cl.length - 1]
}
const forearmL = chainWeights(weights, base.count, FOREARM_CHAIN('l'))
const forearmR = chainWeights(weights, base.count, FOREARM_CHAIN('r'))
for (const g of garments) { g.fL = carryScalar(g.m, forearmL); g.fR = carryScalar(g.m, forearmR) }

for (const [side, arm, forearm, scanArm] of [['l', chainL, forearmL, LM.armL], ['r', chainR, forearmR, LM.armR]]) {
  const S = joint(base, `joint-${side}-shoulder`)
  let E = joint(base, `joint-${side}-elbow`)
  let T = armTip(arm, S)
  const fraction = dist(S, E) / (dist(S, E) + dist(E, T))
  const cl = scanArm.centreline
  const Es = alongCentreline(cl, fraction), Ss = cl[0], Ts = scanArm.tip
  const garmentArm = (g) => (side === 'l' ? g.wL : g.wR)
  const garmentForearm = (g) => (side === 'l' ? g.fL : g.fR)

  const r1 = rotationBetween(sub(E, S), sub(Es, Ss))
  rotateWeighted(base.pos, arm, S, r1.axis, r1.angle)
  for (const g of garments) rotateWeighted(g.pos, garmentArm(g), S, r1.axis, r1.angle)
  E = rotatePoint(E, S, r1.axis, r1.angle)
  T = rotatePoint(T, S, r1.axis, r1.angle)

  const r2 = rotationBetween(sub(T, E), sub(Ts, Es))
  rotateWeighted(base.pos, forearm, E, r2.axis, r2.angle)
  for (const g of garments) rotateWeighted(g.pos, garmentForearm(g), E, r2.axis, r2.angle)
  console.log(`arm ${side}: upper arm turned ${(r1.angle * 57.3).toFixed(1)}°, forearm ${(r2.angle * 57.3).toFixed(1)}° (elbow at ${(fraction * 100).toFixed(0)}% of arm length)`)
}

// ---------------------------------------------------------------- 3. align
function applySimilarity(pos, s, t) {
  for (let i = 0; i < pos.length; i += 3) { pos[i] = pos[i] * s + t[0]; pos[i + 1] = pos[i + 1] * s + t[1]; pos[i + 2] = pos[i + 2] * s + t[2] }
}
{
  const mhShoulder = [joint(base, 'joint-l-shoulder'), joint(base, 'joint-r-shoulder')]
  const mhAnkle = [joint(base, 'joint-l-ankle'), joint(base, 'joint-r-ankle')]
  const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2)
  const mhS = mid(...mhShoulder), mhA = mid(...mhAnkle)
  const scS = mid(LM.armL.shoulder, LM.armR.shoulder), scA = mid(LM.ankleL, LM.ankleR)
  // The scan's "shoulder" is the top of the arm island, a few cm above the
  // joint, and its "ankle" is the shoe top: compare like with like by height.
  const s = (scS[1] - 0.03 - (scA[1] - 0.03)) / (mhS[1] - mhA[1])
  const t = [scS[0] - mhS[0] * s, scA[1] - 0.03 - mhA[1] * s, (scS[2] + scA[2]) / 2 - ((mhS[2] + mhA[2]) / 2) * s]
  console.log(`align: scale ${s.toFixed(3)}, translate ${t.map((x) => x.toFixed(3))}`)
  applySimilarity(base.pos, s, t)
  for (const g of garments) applySimilarity(g.pos, s, t)
}

// ---------------------------------------------------------------- body graph
const neighbours = Array.from({ length: base.count }, () => new Set())
const bodyTris = []
for (const f of bodyFaces) {
  for (let i = 0; i < f.length; i++) { neighbours[f[i]].add(f[(i + 1) % f.length]); neighbours[f[(i + 1) % f.length]].add(f[i]) }
  for (let c = 1; c < f.length - 1; c++) bodyTris.push(f[0], f[c], f[c + 1])
}
const nb = neighbours.map((s) => [...s])

async function dumpCage(name) {
  if (!DEBUG) return
  const position = Float32Array.from(base.pos)
  await writeGlb(join(OUT, `debug-${name}.glb`), [{ name, position, index: bodyTris, normal: vertexNormals(position, bodyTris), color: [0.2, 0.6, 1, 1], roughness: 0.6 }])
}
await dumpCage('cage-aligned')

// ---------------------------------------------------------------- 4. wrap
// Closest-point targets, accepted only when the surfaces face the same way
// and are near, then diffused over the body so it moves as a sheet.
{
  const total = new Float64Array(base.count * 3)
  const schedule = [
    { maxDist: 0.10, fidelity: 0.02, smooth: 60, step: 0.6 },
    { maxDist: 0.08, fidelity: 0.05, smooth: 50, step: 0.7 },
    { maxDist: 0.06, fidelity: 0.1, smooth: 40, step: 0.8 },
    { maxDist: 0.05, fidelity: 0.2, smooth: 30, step: 0.9 },
    { maxDist: 0.04, fidelity: 0.4, smooth: 20, step: 1.0 },
    { maxDist: 0.03, fidelity: 0.8, smooth: 12, step: 1.0 },
  ]
  for (const [it, st] of schedule.entries()) {
    const normals = vertexNormals(base.pos, bodyTris)
    const data = new Float64Array(base.count * 3)
    const w = new Float64Array(base.count)
    let accepted = 0
    for (const v of bodyVerts) {
      const x = base.pos[3 * v], y = base.pos[3 * v + 1], z = base.pos[3 * v + 2]
      const { q, n, d } = closestOnScan(x, y, z)
      const facing = normals[3 * v] * n[0] + normals[3 * v + 1] * n[1] + normals[3 * v + 2] * n[2]
      if (d > st.maxDist || facing < 0.3) continue
      w[v] = 1; accepted++
      data[3 * v] = q[0] - x; data[3 * v + 1] = q[1] - y; data[3 * v + 2] = q[2] - z
    }
    // Jacobi iterations of (fidelity*W + L) D = fidelity*W*data.
    let D = Float64Array.from(data)
    for (let k = 0; k < st.smooth; k++) {
      const next = new Float64Array(D.length)
      for (const v of bodyVerts) {
        const ns = nb[v]
        let sx = 0, sy = 0, sz = 0
        for (const u of ns) { sx += D[3 * u]; sy += D[3 * u + 1]; sz += D[3 * u + 2] }
        const a = st.fidelity * w[v]
        const den = a + ns.length
        next[3 * v] = (a * data[3 * v] + sx) / den
        next[3 * v + 1] = (a * data[3 * v + 1] + sy) / den
        next[3 * v + 2] = (a * data[3 * v + 2] + sz) / den
      }
      D = next
    }
    for (const v of bodyVerts) for (let k = 0; k < 3; k++) { base.pos[3 * v + k] += st.step * D[3 * v + k]; total[3 * v + k] += st.step * D[3 * v + k] }
    console.log(`wrap ${it + 1}/${schedule.length}: ${accepted} of ${bodyVerts.length} body verts found the scan`)
  }
  // Helper geometry (tights, skirt, hair) and the garments ride along.
  const nearest = new Int32Array(base.count).fill(-1)
  for (let v = 0; v < base.count; v++) {
    if (isBody[v]) continue
    let best = Infinity
    for (const u of bodyVerts) {
      const dx = base.pos[3 * u] - total[3 * u] - base.pos[3 * v], dy = base.pos[3 * u + 1] - total[3 * u + 1] - base.pos[3 * v + 1], dz = base.pos[3 * u + 2] - total[3 * u + 2] - base.pos[3 * v + 2]
      const d = dx * dx + dy * dy + dz * dz
      if (d < best) { best = d; nearest[v] = u }
    }
  }
  for (let v = 0; v < base.count; v++) if (!isBody[v] && nearest[v] >= 0) for (let k = 0; k < 3; k++) { base.pos[3 * v + k] += total[3 * nearest[v] + k]; total[3 * v + k] = total[3 * nearest[v] + k] }
  for (const g of garments) {
    const d = carryVec3(g.m, total)
    for (let i = 0; i < g.pos.length; i++) g.pos[i] += d[i]
  }
}
await dumpCage('cage-wrapped')

// ---------------------------------------------------------------- 5. render mesh + push-out
// The free garments are low-poly (3-5 cm triangles): the scan's bunched
// sleeves poke through *between* vertices however hard the vertices are
// pushed. So each garment is subdivided twice (16x triangles) and smoothed
// before the push, which also rounds off the faceted silhouette.
function renderMesh(g) {
  const o = g.m.obj
  const remap = new Map()
  const position = [], uv = [], index = []
  const vtx = (c) => {
    const v = o.corners[2 * c], t = o.corners[2 * c + 1]
    const u0 = t >= 0 ? o.uv[2 * t] : 0, v0 = t >= 0 ? o.uv[2 * t + 1] : 0
    const key = `${v}:${Math.round(u0 * 1e5)}:${Math.round(v0 * 1e5)}`
    let i = remap.get(key)
    if (i === undefined) {
      i = position.length / 3
      remap.set(key, i)
      position.push(g.pos[3 * v], g.pos[3 * v + 1], g.pos[3 * v + 2])
      uv.push(u0, 1 - v0)
    }
    return i
  }
  for (let f = 0; f < o.faceCount; f++) {
    const s = o.faceStart[f], k = o.faceStart[f + 1] - s
    for (let c = 1; c < k - 1; c++) index.push(vtx(s), vtx(s + c), vtx(s + c + 1))
  }
  return { position: Float64Array.from(position), uv: Float64Array.from(uv), index: Uint32Array.from(index) }
}

// Garments only need to clear the scan where the scan stays visible: his
// skin (head, neck, hands). Everything a garment covers is hidden at render
// time by the coverage masks below, so his scanned sweater, jeans and shoes
// can't poke through and nothing needs pushing over them.
const skinClosest = (() => {
  const tri = scanGeo.index.array, P = scanPos
  // Head and neck only: pushing cuffs off the hand (wider than the wrist) leaves
  // flaps; the wrist inside a cuff is hidden by the coverage mask instead.
  const isSkin = (v) => scanPart[v] === 1
  const keep = []
  for (let i = 0; i < tri.length; i += 3) if (isSkin(tri[i]) && isSkin(tri[i + 1]) && isSkin(tri[i + 2])) keep.push(tri[i], tri[i + 1], tri[i + 2])
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3))
  geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(keep), 1))
  const bvh = new MeshBVH(geo)
  const I = geo.index.array
  const h = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
  const v = new THREE.Vector3()
  return (x, y, z) => {
    v.set(x, y, z)
    bvh.closestPointToPoint(v, h)
    const f = h.faceIndex * 3, a = I[f], b = I[f + 1], c = I[f + 2]
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2]
    const wx = P[3 * c] - P[3 * a], wy = P[3 * c + 1] - P[3 * a + 1], wz = P[3 * c + 2] - P[3 * a + 2]
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    const l = Math.hypot(nx, ny, nz) || 1
    return { q: [h.point.x, h.point.y, h.point.z], n: [nx / l, ny / l, nz / l], d: h.distance }
  }
})()

for (const g of garments) {
  rejoin(g)
  let mesh = renderMesh(g)
  const seams = closeSeams(mesh, g.seamGap ?? 0.008)
  const holes = fillSmallHoles(mesh, { maxVerts: 10, maxSize: 0.08 })
  mesh = holes.mesh
  if (seams || holes.filled) console.log(`${g.id}: closed ${seams} open seam pairs, filled ${holes.filled} small holes`)
  for (let i = 0; i < SUBDIVISIONS; i++) mesh = subdivide(mesh)
  const W = weld(mesh)
  const p = weldedPositions(mesh, W)
  taubin(p, W, 6)
  pushOutside(p, W, skinClosest, { margin: 0.004, reach: 0.04, passes: 4 })
  taubin(p, W, 3) // the push leaves little flaps at the cuffs; smooth them away
  g.left = pushOutside(p, W, skinClosest, { margin: 0.003, reach: 0.04, passes: 1, spread: 6 })
  scatterPositions(mesh, W, p)
  Object.assign(g, { mesh, W, p })
}

function bvhClosestFromArrays(position, index, inside) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1))
  const bvh = new MeshBVH(geo)
  const I = geo.index.array, P = position
  const h = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
  const q = new THREE.Vector3()
  return (x, y, z) => {
    q.set(x, y, z)
    bvh.closestPointToPoint(q, h)
    const f = h.faceIndex * 3, a = I[f], b = I[f + 1], c = I[f + 2]
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2]
    const wx = P[3 * c] - P[3 * a], wy = P[3 * c + 1] - P[3 * a + 1], wz = P[3 * c + 2] - P[3 * a + 2]
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    if (nx * (h.point.x - inside[0]) + ny * (h.point.y - inside[1]) + nz * (h.point.z - inside[2]) < 0) { nx = -nx; ny = -ny; nz = -nz }
    return { q: [h.point.x, h.point.y, h.point.z], n: [nx, ny, nz], d: h.distance }
  }
}

// ---------------------------------------------------------------- 6. layering
// Garments never see each other while fitting, so enforce the order here:
// every top is pushed outside every bottom around the waist, so any top
// works with any bottom. "Outward" for a bottom is away from the body axis
// (its triangles don't wind consistently).
function bvhClosest(mesh, axis) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(mesh.position), 3))
  geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(mesh.index), 1))
  const bvh = new MeshBVH(geo)
  const I = geo.index.array, P = geo.attributes.position.array
  const h = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
  const v = new THREE.Vector3()
  return (x, y, z) => {
    v.set(x, y, z)
    bvh.closestPointToPoint(v, h)
    const f = h.faceIndex * 3, a = I[f], b = I[f + 1], c = I[f + 2]
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2]
    const wx = P[3 * c] - P[3 * a], wy = P[3 * c + 1] - P[3 * a + 1], wz = P[3 * c + 2] - P[3 * a + 2]
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    if (nx * (h.point.x - axis[0]) + nz * (h.point.z - axis[1]) < 0) { nx = -nx; ny = -ny; nz = -nz }
    return { q: [h.point.x, h.point.y, h.point.z], n: [nx, ny, nz], d: h.distance }
  }
}
{
  // Tuck every bottom's waist in under every top, rather than flaring the top
  // out over it (which stretched the knit texture into streaks).
  const axis = [LM.hip[0], LM.hip[2]]
  const tops = garments.filter((g) => g.slot === 'top')
  const bottoms = garments.filter((g) => g.slot === 'bottom')
  for (const t of tops) {
    let hemY = Infinity
    for (let i = 1; i < t.p.length; i += 3) hemY = Math.min(hemY, t.p[i])
    const closest = bvhClosest(t.mesh, axis)
    for (const b of bottoms) {
      let moved = 0
      for (let w = 0; w < b.W.count; w++) {
        const x = b.p[3 * w], y = b.p[3 * w + 1], z = b.p[3 * w + 2]
        if (y < hemY - 0.01) continue
        const { q, n, d } = closest(x, y, z)
        if (d > 0.08) continue
        const s = (x - q[0]) * n[0] + (y - q[1]) * n[1] + (z - q[2]) * n[2]
        if (s < -0.008) continue
        b.p[3 * w] = q[0] - n[0] * 0.008; b.p[3 * w + 1] = q[1] - n[1] * 0.008; b.p[3 * w + 2] = q[2] - n[2] * 0.008
        moved++
      }
      taubin(b.p, b.W, 2)
      scatterPositions(b.mesh, b.W, b.p)
      console.log(`layer: ${b.id} tucked under ${t.id} above y=${hemY.toFixed(3)}: ${moved} verts moved`)
    }
  }
}

// ---------------------------------------------------------------- 6b. hems over shoes
// The sneaker is placed at runtime by spike/src/placement.js; the same maths
// here tells us where it will be, so every bottom's hem is draped over it
// instead of disappearing inside the collar.
{
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  const shoeDoc = await io.read(join(MH, 'shoes', 'MaterialsVariantsShoe.glb'))
  const model = [], tris = []
  const v = new THREE.Vector3()
  for (const node of shoeDoc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const wm = new THREE.Matrix4().fromArray(node.getWorldMatrix())
    for (const prim of mesh.listPrimitives()) {
      const acc = prim.getAttribute('POSITION'), base0 = model.length / 3, el = []
      for (let i = 0; i < acc.getCount(); i++) { acc.getElement(i, el); v.set(el[0], el[1], el[2]).applyMatrix4(wm); model.push(v.x, v.y, v.z) }
      const ind = prim.getIndices()
      for (let i = 0; i < ind.getCount(); i++) tris.push(base0 + ind.getScalar(i))
    }
  }
  const box = new THREE.Box3().setFromArray(model)
  const bottoms = garments.filter((g) => g.slot === 'bottom')
  for (const { key, mirror } of SHOE_FEET) {
    const f = LM[key]
    const M = shoeMatrix(box, f, { mirror, lengthScale: SNEAKER.lengthScale })
    const placed = new Float32Array(model.length)
    for (let i = 0; i < model.length; i += 3) { v.set(model[i], model[i + 1], model[i + 2]).applyMatrix4(M); placed[i] = v.x; placed[i + 1] = v.y; placed[i + 2] = v.z }
    // A height map of the shoe's top surface (1 cm cells, dilated by one):
    // anything of a bottom that would sit inside the shoe is lifted onto it,
    // so the hem rests on the collar and tongue the way jeans fall on a
    // sneaker, instead of crumpling round it or vanishing inside.
    const CELL = 0.01
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, shoeTop = -Infinity
    for (let i = 0; i < placed.length; i += 3) { x0 = Math.min(x0, placed[i]); x1 = Math.max(x1, placed[i]); z0 = Math.min(z0, placed[i + 2]); z1 = Math.max(z1, placed[i + 2]); shoeTop = Math.max(shoeTop, placed[i + 1]) }
    const nx = Math.ceil((x1 - x0) / CELL) + 3, nz = Math.ceil((z1 - z0) / CELL) + 3
    const raw = new Float32Array(nx * nz).fill(-Infinity)
    const cellOf = (x, z) => [Math.floor((x - x0) / CELL) + 1, Math.floor((z - z0) / CELL) + 1]
    for (let i = 0; i < placed.length; i += 3) { const [cx, cz] = cellOf(placed[i], placed[i + 2]); raw[cz * nx + cx] = Math.max(raw[cz * nx + cx], placed[i + 1]) }
    const dilated = new Float32Array(nx * nz).fill(-Infinity)
    for (let cz = 1; cz < nz - 1; cz++) for (let cx = 1; cx < nx - 1; cx++) {
      let m = -Infinity
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) m = Math.max(m, raw[(cz + dz) * nx + cx + dx])
      dilated[cz * nx + cx] = m
    }
    // Blur the dilated map (over cells that hit the shoe) so the lifted hem
    // follows a smooth line instead of 1 cm steps.
    const hf = new Float32Array(nx * nz).fill(-Infinity)
    for (let cz = 2; cz < nz - 2; cz++) for (let cx = 2; cx < nx - 2; cx++) {
      if (dilated[cz * nx + cx] === -Infinity) continue
      let sum = 0, n = 0
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const h = dilated[(cz + dz) * nx + cx + dx]; if (h !== -Infinity) { sum += h; n++ } }
      hf[cz * nx + cx] = Math.max(sum / n, raw[cz * nx + cx])
    }
    const MARGIN = 0.005
    for (const b of bottoms) {
      let lifted = 0
      for (let w = 0; w < b.W.count; w++) {
        const x = b.p[3 * w], y = b.p[3 * w + 1], z = b.p[3 * w + 2]
        if (y > shoeTop + MARGIN || x < x0 || x > x1 || z < z0 || z > z1) continue
        const [cx, cz] = cellOf(x, z)
        const top = hf[cz * nx + cx]
        if (top === -Infinity || y >= top + MARGIN) continue
        b.p[3 * w + 1] = top + MARGIN
        lifted++
      }
      taubin(b.p, b.W, 6)
      scatterPositions(b.mesh, b.W, b.p)
      console.log(`layer: ${b.id} hem rests on ${key} sneaker (top y=${shoeTop.toFixed(3)}): ${lifted} verts lifted`)
    }
  }
}

// ---------------------------------------------------------------- 7. coverage masks
// One byte per scan vertex, one bit per garment: "this garment covers me".
// The garment's nearest point must be within COVER_REACH and away from its
// edges, so cuffs, hems and collars never open a see-through gap.
const scanNormals = vertexNormals(scanPos, scanIndex)
const cover = new Uint8Array(scanPos.length / 3)
garments.forEach((g, bit) => {
  g.bit = bit
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(g.mesh.position), 3))
  geo.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.mesh.index), 1))
  const bvh = new MeshBVH(geo)
  const edge = []
  for (let w = 0; w < g.W.count; w++) if (g.W.boundary[w]) edge.push(g.p[3 * w], g.p[3 * w + 1], g.p[3 * w + 2])
  const nearEdge = (pt) => {
    for (let i = 0; i < edge.length; i += 3) {
      const dx = edge[i] - pt.x, dy = edge[i + 1] - pt.y, dz = edge[i + 2] - pt.z
      if (dx * dx + dy * dy + dz * dz < 0.018 * 0.018) return true
    }
    return false
  }
  // Nearest point, not a ray: a scanned bulge that sticks out past the sleeve
  // (his bunched sweater at the elbow) still has its nearest garment point on
  // the sleeve, so it is hidden too. Openings stay open via the edge test.
  const probe = new THREE.Vector3()
  const near = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 }
  let covered = 0
  for (let v = 0; v < cover.length; v++) {
    // Skin is only hidden where a garment sits right on it (the wrist inside a
    // cuff, the neck inside a collar); a hat may also hide hair above the brow.
    const head = scanPart[v] === 1, hand = !head && isHand(v)
    const reach = g.slot === 'hat' ? (head && scanPos[3 * v + 1] < BROW_Y ? 0 : COVER_REACH) : head || hand ? 0.015 : COVER_REACH
    if (!reach) continue
    probe.set(scanPos[3 * v], scanPos[3 * v + 1], scanPos[3 * v + 2])
    bvh.closestPointToPoint(probe, near)
    if (near.distance > reach) continue
    if (nearEdge(near.point)) continue
    cover[v] |= 1 << bit
    covered++
  }
  console.log(`cover: ${g.id} hides ${covered} of ${cover.length} scan verts (bit ${bit})`)
})
writeFileSync(join(OUT, 'scan-cover.bin'), cover)

// ---------------------------------------------------------------- export
function textureFor(file, size = 1024) {
  if (!file || !existsSync(file)) return null
  const out = join(TEX, file.split('/').slice(-2).join('_').replace(/\.(png|jpg|jpeg)$/i, '') + `_${size}.jpg`)
  if (!existsSync(out)) execFileSync('sips', ['-Z', String(size), '-s', 'format', 'jpeg', '-s', 'formatOptions', '90', file, '--out', out], { stdio: 'ignore' })
  return out
}
function readMhmat(m) {
  const file = join(m.dir, m.meta.material)
  const mat = {}
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    const [k, ...rest] = l.trim().split(/\s+/)
    if (k) mat[k] = rest.join(' ')
  }
  return { map: mat.diffuseTexture && join(m.dir, mat.diffuseTexture), normalMap: mat.normalmapTexture && join(m.dir, mat.normalmapTexture) }
}

// Average colour of the texture over the texels the garment actually uses
// (atlases carry padding in other colours: the sweater's image averages brown,
// its knit is cream). Read via a small BMP from sips, sampled at each vertex UV,
// averaged in linear light. The viewer divides a product colour by this to tint.
function usedAverageColour(jpg, uv) {
  if (!jpg) return [1, 1, 1]
  const bmp = jpg.replace(/\.jpg$/, '_256.bmp')
  if (!existsSync(bmp)) execFileSync('sips', ['-z', '256', '256', '-s', 'format', 'bmp', jpg, '--out', bmp], { stdio: 'ignore' })
  const b = readFileSync(bmp)
  const off = b.readUInt32LE(10), w = b.readInt32LE(18), h = b.readInt32LE(22), bpp = b.readUInt16LE(28) / 8
  const stride = Math.ceil((w * bpp) / 4) * 4
  const lin = (c) => Math.pow(c / 255, 2.2)
  const sum = [0, 0, 0]
  let n = 0
  for (let i = 0; i < uv.length; i += 2) {
    const x = Math.min(w - 1, Math.max(0, Math.floor(uv[i] * w)))
    const H = Math.abs(h)
    const yTop = Math.min(H - 1, Math.max(0, Math.floor(uv[i + 1] * H))) // glTF v runs top-down
    const row = h > 0 ? H - 1 - yTop : yTop // BMP rows run bottom-up when height > 0, top-down when < 0
    const p = off + row * stride + x * bpp
    sum[0] += lin(b[p + 2]); sum[1] += lin(b[p + 1]); sum[2] += lin(b[p]); n++
  }
  return sum.map((v) => +(v / n).toFixed(4))
}

const index = {}
for (const g of garments) {
  const mat = readMhmat(g.m)
  const file = join(OUT, `${g.id}.glb`)
  const { position, uv, index: idx } = g.mesh
  await writeGlb(file, [{
    name: g.id, position, uv, index: idx, normal: weldedNormals(g.mesh, g.W),
    map: textureFor(mat.map), normalMap: textureFor(mat.normalMap), roughness: 0.92, doubleSided: true,
    extras: { slot: g.slot, layer: g.layer, source: g.mhclo },
  }])
  index[g.id] = { slot: g.slot, layer: g.layer, bit: g.bit, file: `/assets/garments/${g.id}.glb`, triangles: idx.length / 3, skinViolations: g.left,
    averageColour: usedAverageColour(textureFor(mat.map), uv) }
  console.log(`${g.id.padEnd(10)} ${String(idx.length / 3).padStart(6)} tris, ${g.left} verts still touching skin`)
}
writeFileSync(join(OUT, 'garments.json'), JSON.stringify(index, null, 2))

// Rigid pieces need no fitting, just a copy into the app's assets: the viewer
// scales and turns them onto the scan's footprints / head at load.
{
  const { copyFileSync } = await import('node:fs')
  mkdirSync(join(ROOT, 'spike', 'public', 'assets', 'shoes'), { recursive: true })
  copyFileSync(join(MH, 'shoes', 'MaterialsVariantsShoe.glb'), join(ROOT, 'spike', 'public', 'assets', 'shoes', 'sneaker.glb'))
}
