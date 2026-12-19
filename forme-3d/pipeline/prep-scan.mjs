// Turn Ten24's scan into a web-ready GLB.
//
//   node pipeline/prep-scan.mjs [--level 3] [--head 4096] [--limb 2048] [--body 2048] [--out spike/public/assets/scan]
//
// The scan has one 16K colour map. Shipping that whole is impossible on a
// phone and wasteful anywhere, but downscaling it evenly blurs the face. The
// UVs fall into four islands (body, head+neck, left arm, right arm), so each
// island becomes its own mesh part with its own crop of the map at the
// resolution that part deserves: the head gets the most, the scanned sweater
// and jeans (always hidden under our garments) the least. The scanned shoes are
// split off as a fifth part so the app can hide them under our sneakers.
//
// Inputs come from pipeline/fetch-ten24.mjs. Crops use macOS's built-in `sips`,
// so nothing extra is installed.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { readObj } from './lib/obj-quads.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const RAW = join(ROOT, 'pipeline', 'raw', 'ten24')
const DERIVED = join(RAW, 'derived')

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
)
const LEVEL = Number(args.level ?? 3)
const SIZE = { head: Number(args.head ?? 4096), limb: Number(args.limb ?? 2048), body: Number(args.body ?? 2048) }
const OUT = join(ROOT, args.out ?? 'spike/public/assets/scan')
const SHOE_TOP_Y = 0.105 // metres; the scanned shoes end around here, jeans hems start above

mkdirSync(DERIVED, { recursive: true })
mkdirSync(OUT, { recursive: true })

// ---------------------------------------------------------------- geometry
const obj = readObj(join(RAW, `Ten24_Sample_OBJ_SubD_Level${LEVEL}.OBJ`))
const { pos: P, uv: U, corners: C, faceStart: S, faceCount: F } = obj
console.log(`level ${LEVEL}: ${P.length / 3} verts, ${F} faces`)

// UV islands: faces are joined when they share an edge whose UVs match on both
// sides. ZBrush writes a unique vt per corner, so indices can't be compared.
const parent = Int32Array.from({ length: F }, (_, i) => i)
const find = (a) => {
  while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a] }
  return a
}
{
  const uvKey = (t) => `${Math.round(U[2 * t] * 1e5)}:${Math.round(U[2 * t + 1] * 1e5)}`
  const edges = new Map()
  for (let f = 0; f < F; f++) {
    const s = S[f], k = S[f + 1] - s
    for (let c = 0; c < k; c++) {
      const a = s + c, b = s + ((c + 1) % k)
      const va = C[2 * a], vb = C[2 * b]
      const key = va < vb ? `${va}_${vb}` : `${vb}_${va}`
      const sig = va < vb ? `${uvKey(C[2 * a + 1])}|${uvKey(C[2 * b + 1])}` : `${uvKey(C[2 * b + 1])}|${uvKey(C[2 * a + 1])}`
      const prev = edges.get(key)
      if (!prev) edges.set(key, { f, sig })
      else if (prev.sig === sig) { const ra = find(prev.f), rb = find(f); if (ra !== rb) parent[ra] = rb }
    }
  }
}
const islands = new Map()
for (let f = 0; f < F; f++) {
  const r = find(f)
  let o = islands.get(r)
  if (!o) islands.set(r, (o = { faces: [], y1: -Infinity, xSum: 0, n: 0 }))
  o.faces.push(f)
  for (let c = S[f]; c < S[f + 1]; c++) {
    const v = C[2 * c]
    o.y1 = Math.max(o.y1, P[3 * v + 1]); o.xSum += P[3 * v]; o.n++
  }
}
const list = [...islands.values()].sort((a, b) => b.faces.length - a.faces.length)
if (list.length !== 4) console.warn(`expected 4 UV islands, found ${list.length}; check the classification`)
const head = list.reduce((a, b) => (b.y1 > a.y1 ? b : a))
const rest = list.filter((o) => o !== head)
const body = rest.reduce((a, b) => (b.faces.length > a.faces.length ? b : a))
const arms = rest.filter((o) => o !== body)
const armL = arms.reduce((a, b) => (b.xSum / b.n > a.xSum / a.n ? b : a)) // the scan's left arm is +x
const armR = arms.find((o) => o !== armL)

// Split the scanned shoes off the body island so they can be hidden.
const faceMaxY = (f) => {
  let y = -Infinity
  for (let c = S[f]; c < S[f + 1]; c++) y = Math.max(y, P[3 * C[2 * c] + 1])
  return y
}
const shoeFaces = body.faces.filter((f) => faceMaxY(f) < SHOE_TOP_Y)
const bodyFaces = body.faces.filter((f) => faceMaxY(f) >= SHOE_TOP_Y)

// Smooth normals per *position*, so UV seams and part boundaries stay seamless.
const N = new Float32Array(P.length)
for (let f = 0; f < F; f++) {
  const s = S[f], k = S[f + 1] - s
  const v0 = C[2 * s]
  for (let c = 1; c < k - 1; c++) {
    const v1 = C[2 * (s + c)], v2 = C[2 * (s + c + 1)]
    const ax = P[3 * v1] - P[3 * v0], ay = P[3 * v1 + 1] - P[3 * v0 + 1], az = P[3 * v1 + 2] - P[3 * v0 + 2]
    const bx = P[3 * v2] - P[3 * v0], by = P[3 * v2 + 1] - P[3 * v0 + 1], bz = P[3 * v2 + 2] - P[3 * v0 + 2]
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx // area-weighted
    for (const v of [v0, v1, v2]) { N[3 * v] += nx; N[3 * v + 1] += ny; N[3 * v + 2] += nz }
  }
}
for (let v = 0; v < N.length / 3; v++) {
  const l = Math.hypot(N[3 * v], N[3 * v + 1], N[3 * v + 2]) || 1
  N[3 * v] /= l; N[3 * v + 1] /= l; N[3 * v + 2] /= l
}

function uvBox(faces, pad) {
  let u0 = 1, u1 = 0, v0 = 1, v1 = 0
  for (const f of faces) for (let c = S[f]; c < S[f + 1]; c++) {
    const t = C[2 * c + 1]
    u0 = Math.min(u0, U[2 * t]); u1 = Math.max(u1, U[2 * t]); v0 = Math.min(v0, U[2 * t + 1]); v1 = Math.max(v1, U[2 * t + 1])
  }
  return { u0: Math.max(0, u0 - pad), u1: Math.min(1, u1 + pad), v0: Math.max(0, v0 - pad), v1: Math.min(1, v1 + pad) }
}

// One part: triangulated, (v, vt) pairs de-duplicated, UVs remapped into the
// part's crop and flipped to glTF's top-left origin.
function buildPart(faces, box) {
  const remap = new Map()
  const pos = [], nrm = [], uv = [], idx = [], src = []
  // ZBrush writes a fresh vt for every corner even when the UV is identical,
  // so de-duplicate on the UV *value*, or nothing merges and the GLB is 4x.
  const vertex = (c) => {
    const v = C[2 * c], t = C[2 * c + 1]
    const key = v * 1e10 + Math.round(U[2 * t] * 99999) * 1e5 + Math.round(U[2 * t + 1] * 99999)
    let i = remap.get(key)
    if (i === undefined) {
      i = pos.length / 3
      remap.set(key, i)
      pos.push(P[3 * v], P[3 * v + 1], P[3 * v + 2])
      nrm.push(N[3 * v], N[3 * v + 1], N[3 * v + 2])
      const u = (U[2 * t] - box.u0) / (box.u1 - box.u0)
      const w = (U[2 * t + 1] - box.v0) / (box.v1 - box.v0)
      uv.push(u, 1 - w)
      src.push(v)
    }
    return i
  }
  for (const f of faces) {
    const s = S[f], k = S[f + 1] - s
    for (let c = 1; c < k - 1; c++) idx.push(vertex(s), vertex(s + c), vertex(s + c + 1))
  }
  return {
    position: Float32Array.from(pos),
    normal: Float32Array.from(nrm),
    uv: Float32Array.from(uv),
    index: Uint32Array.from(idx),
    sourceVertex: Uint32Array.from(src), // original scan vertex per output vertex, for masks/fitting later
  }
}

// ---------------------------------------------------------------- textures
const COLOUR = join(RAW, 'Colour_16k.jpg')
const NORMAL_PSD = join(RAW, `Level_0${LEVEL}_Normal.PSD`)
const NORMAL_PNG = join(DERIVED, `normal_level${LEVEL}_8k.png`)
if (!existsSync(NORMAL_PNG)) execFileSync('sips', ['-s', 'format', 'png', NORMAL_PSD, '--out', NORMAL_PNG], { stdio: 'ignore' })

function cropTo(src, srcSize, box, maxDim, out, quality) {
  const x = Math.floor(box.u0 * srcSize)
  const y = Math.floor((1 - box.v1) * srcSize) // image rows run top-down, v runs bottom-up
  const w = Math.ceil((box.u1 - box.u0) * srcSize)
  const h = Math.ceil((box.v1 - box.v0) * srcSize)
  const tmp = out + '.crop.png'
  execFileSync('sips', ['-c', String(h), String(w), '--cropOffset', String(y), String(x), src, '--out', tmp], { stdio: 'ignore' })
  execFileSync('sips', ['-Z', String(maxDim), '-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), tmp, '--out', out], { stdio: 'ignore' })
  execFileSync('rm', ['-f', tmp])
  return out
}

// ---------------------------------------------------------------- write GLB
const doc = new Document()
const buffer = doc.createBuffer()
const scene = doc.createScene('scan')
const root = doc.createNode('Ten24Scan')
scene.addChild(root)

const PARTS = [
  { name: 'head', faces: head.faces, size: SIZE.head, roughness: 0.52 },
  { name: 'armL', faces: armL.faces, size: SIZE.limb, roughness: 0.55 },
  { name: 'armR', faces: armR.faces, size: SIZE.limb, roughness: 0.55 },
  { name: 'body', faces: bodyFaces, size: SIZE.body, roughness: 0.8, sharesBodyCrop: true },
  { name: 'shoes', faces: shoeFaces, size: SIZE.body, roughness: 0.6, sharesBodyCrop: true },
]

const bodyBox = uvBox(body.faces, 0.004)
const textureCache = new Map()
const manifest = { level: LEVEL, units: 'metres', up: '+y', forward: '+z', scanVertices: P.length / 3, parts: {} }

for (const part of PARTS) {
  const box = part.sharesBodyCrop ? bodyBox : uvBox(part.faces, 0.004)
  const cacheKey = part.sharesBodyCrop ? 'body' : part.name
  let tex = textureCache.get(cacheKey)
  if (!tex) {
    const colourJpg = cropTo(COLOUR, 16384, box, part.size, join(DERIVED, `${cacheKey}_colour.jpg`), 90)
    const normalJpg = cropTo(NORMAL_PNG, 8192, box, part.size, join(DERIVED, `${cacheKey}_normal.jpg`), 94)
    const colour = doc.createTexture(`${cacheKey}_colour`).setImage(readFileSync(colourJpg)).setMimeType('image/jpeg')
    const normal = doc.createTexture(`${cacheKey}_normal`).setImage(readFileSync(normalJpg)).setMimeType('image/jpeg')
    tex = { colour, normal }
    textureCache.set(cacheKey, tex)
  }

  const g = buildPart(part.faces, box)
  const mat = doc.createMaterial(part.name)
    .setBaseColorTexture(tex.colour)
    .setNormalTexture(tex.normal)
    .setMetallicFactor(0)
    .setRoughnessFactor(part.roughness)
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(g.position).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(g.normal).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(g.uv).setBuffer(buffer))
    // Original scan vertex per render vertex: lets the app look up per-scan-
    // vertex data (garment coverage masks) written by fit-garments.mjs.
    .setAttribute('_SOURCE', doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(g.sourceVertex)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(g.index).setBuffer(buffer))
    .setMaterial(mat)
  const mesh = doc.createMesh(part.name).addPrimitive(prim)
  root.addChild(doc.createNode(part.name).setMesh(mesh))

  manifest.parts[part.name] = { triangles: g.index.length / 3, vertices: g.position.length / 3, textureSize: part.size }
  console.log(`${part.name.padEnd(6)} ${String(g.index.length / 3).padStart(7)} tris  ${String(g.position.length / 3).padStart(7)} verts`)
}

// ---------------------------------------------------------------- landmarks
// Rough body landmarks for camera shots and for aligning the fitting cage.
// Everything is measured straight off the scan in metres.
function band(y0, y1, filter = () => true) {
  let n = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, sx = 0, sz = 0
  for (let v = 0; v < P.length / 3; v++) {
    const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2]
    if (y < y0 || y > y1 || !filter(x, y, z)) continue
    n++; sx += x; sz += z
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z)
  }
  return { n, center: [sx / n, (y0 + y1) / 2, sz / n], min: [x0, y0, z0], max: [x1, y1, z1] }
}
let crown = [0, -Infinity, 0], nose = [0, 0, -Infinity]
for (let v = 0; v < P.length / 3; v++) {
  const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2]
  if (y > crown[1]) crown = [x, y, z]
  if (y > 1.6 && y < 1.75 && z > nose[2]) nose = [x, y, z]
}
const headVerts = new Set()
for (const f of head.faces) for (let c = S[f]; c < S[f + 1]; c++) headVerts.add(C[2 * c])
let neckY = Infinity
for (const v of headVerts) neckY = Math.min(neckY, P[3 * v + 1])

// The head box uses head-island vertices only: a plain height band at the
// neck would pull in the shoulders.
const headBox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
for (const v of headVerts) for (let a = 0; a < 3; a++) {
  headBox.min[a] = Math.min(headBox.min[a], P[3 * v + a]); headBox.max[a] = Math.max(headBox.max[a], P[3 * v + a])
}
headBox.center = headBox.min.map((m, a) => (m + headBox.max[a]) / 2)

// Limb landmarks for aligning the fitting cage. Shoulders are the top of each
// arm island; tips are the arm-island vertex farthest from its shoulder.
function islandVerts(island) {
  const set = new Set()
  for (const f of island.faces) for (let c = S[f]; c < S[f + 1]; c++) set.add(C[2 * c])
  return [...set]
}
function armLandmarks(island) {
  const vs = islandVerts(island)
  let yMax = -Infinity
  for (const v of vs) yMax = Math.max(yMax, P[3 * v + 1])
  const top = vs.filter((v) => P[3 * v + 1] > yMax - 0.04)
  const shoulder = [0, 1, 2].map((a) => top.reduce((sum, v) => sum + P[3 * v + a], 0) / top.length)
  let tip = null, best = -1
  for (const v of vs) {
    const d = Math.hypot(P[3 * v] - shoulder[0], P[3 * v + 1] - shoulder[1])
    if (d > best) { best = d; tip = [P[3 * v], P[3 * v + 1], P[3 * v + 2]] }
  }
  // Centreline: centroids of 20 slices along shoulder->tip. Its bend is the elbow.
  const axis = tip.map((x, a) => x - shoulder[a])
  const len2 = axis.reduce((s, x) => s + x * x, 0)
  const bins = Array.from({ length: 20 }, () => ({ s: [0, 0, 0], n: 0 }))
  for (const v of vs) {
    const t = ((P[3 * v] - shoulder[0]) * axis[0] + (P[3 * v + 1] - shoulder[1]) * axis[1] + (P[3 * v + 2] - shoulder[2]) * axis[2]) / len2
    const b = bins[Math.min(19, Math.max(0, Math.floor(t * 20)))]
    b.s[0] += P[3 * v]; b.s[1] += P[3 * v + 1]; b.s[2] += P[3 * v + 2]; b.n++
  }
  const centreline = bins.filter((b) => b.n).map((b) => b.s.map((x) => x / b.n))
  return { shoulder, tip, centreline }
}
function legCentre(y0, y1, side, cx) {
  const sel = []
  for (const f of body.faces) for (let c = S[f]; c < S[f + 1]; c++) {
    const v = C[2 * c], x = P[3 * v], y = P[3 * v + 1]
    if (y >= y0 && y <= y1 && (side < 0 ? x < cx : x >= cx)) sel.push(v)
  }
  return [0, 1, 2].map((a) => sel.reduce((sum, v) => sum + P[3 * v + a], 0) / sel.length)
}
const cxBody = (headBox.min[0] + headBox.max[0]) / 2

// Shoe footprints, so replacement shoes can be scaled and turned to match:
// centre and long axis (PCA in the floor plane, pointing at the toe), length,
// width, and the shoe-top height.
function footprint(side) {
  const pts = []
  let top = -Infinity
  for (const f of shoeFaces) for (let c = S[f]; c < S[f + 1]; c++) {
    const v = C[2 * c], x = P[3 * v]
    if (side < 0 ? x >= cxBody : x < cxBody) continue
    pts.push([x, P[3 * v + 2]]); top = Math.max(top, P[3 * v + 1])
  }
  const m = [0, 1].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length)
  let sxx = 0, szz = 0, sxz = 0
  for (const [x, z] of pts) { sxx += (x - m[0]) ** 2; szz += (z - m[1]) ** 2; sxz += (x - m[0]) * (z - m[1]) }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz)
  let dir = [Math.cos(angle), Math.sin(angle)]
  if (dir[1] < 0) dir = [-dir[0], -dir[1]] // toes point +z (he faces +z)
  let lo = Infinity, hi = -Infinity, wlo = Infinity, whi = -Infinity
  for (const [x, z] of pts) {
    const t = (x - m[0]) * dir[0] + (z - m[1]) * dir[1], u = -(x - m[0]) * dir[1] + (z - m[1]) * dir[0]
    lo = Math.min(lo, t); hi = Math.max(hi, t); wlo = Math.min(wlo, u); whi = Math.max(whi, u)
  }
  const centre = [m[0] + dir[0] * (lo + hi) / 2, m[1] + dir[1] * (lo + hi) / 2]
  return { centre, dir, length: hi - lo, width: whi - wlo, top }
}

manifest.landmarks = {
  footL: footprint(+1),
  footR: footprint(-1),
  armL: armLandmarks(armL),
  armR: armLandmarks(armR),
  ankleL: legCentre(0.105, 0.14, +1, cxBody),
  ankleR: legCentre(0.105, 0.14, -1, cxBody),
  kneeL: legCentre(0.47, 0.53, +1, cxBody),
  kneeR: legCentre(0.47, 0.53, -1, cxBody),
  hip: band(0.92, 0.98, (x) => Math.abs(x - cxBody) < 0.25).center,
  crown,
  noseTip: nose,
  neckBase: [crown[0], neckY, 0],
  head: headBox,
  torso: band(1.0, neckY, (x) => Math.abs(x) < 0.22),
  legs: band(SHOE_TOP_Y, 1.0, (x) => Math.abs(x) < 0.25),
  feet: band(0, SHOE_TOP_Y + 0.02),
  height: crown[1],
}
// Which region each scan vertex belongs to (0 body, 1 head+neck, 2 left arm,
// 3 right arm, 4 shoes), so later steps can tell skin from scanned clothes.
const partOf = new Uint8Array(P.length / 3)
const mark = (faces, id) => { for (const f of faces) for (let c = S[f]; c < S[f + 1]; c++) partOf[C[2 * c]] = id }
mark(body.faces, 0); mark(shoeFaces, 4); mark(armL.faces, 2); mark(armR.faces, 3); mark(head.faces, 1)
writeFileSync(join(OUT, 'scan-parts.bin'), partOf)
manifest.partIds = { body: 0, head: 1, armL: 2, armR: 3, shoes: 4 }
writeFileSync(join(OUT, 'scan.json'), JSON.stringify(manifest, null, 2))
await new NodeIO().write(join(OUT, 'scan.glb'), doc)
console.log(`wrote ${join(OUT, 'scan.glb')} + scan.json`)
