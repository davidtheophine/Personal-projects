// MakeHuman base mesh: read with vertex order intact, shaped by targets, posed
// by its own rig weights. Units are converted to metres on load (MakeHuman uses
// decimetres). .mhclo offsets stay valid regardless, because each garment
// rescales its offsets by distances measured on whatever body it is fitted to.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export function loadBase(dir) {
  const text = readFileSync(join(dir, '3dobjs', 'base.obj'), 'utf8').split('\n')
  const pos = []
  const groups = new Map() // name -> Set(vertex)
  const groupFaces = new Map() // name -> [[v...], ...]
  let g = null
  for (const l of text) {
    if (l.startsWith('v ')) {
      const p = l.split(/\s+/)
      pos.push(+p[1] * 0.1, +p[2] * 0.1, +p[3] * 0.1)
    } else if (l.startsWith('g ')) g = l.slice(2).trim()
    else if (l.startsWith('f ') && g) {
      const vs = l.trim().split(/\s+/).slice(1).map((c) => +c.split('/')[0] - 1)
      if (!groups.has(g)) { groups.set(g, new Set()); groupFaces.set(g, []) }
      for (const v of vs) groups.get(g).add(v)
      groupFaces.get(g).push(vs)
    }
  }
  return { pos: Float64Array.from(pos), groups, groupFaces, count: pos.length / 3 }
}

// A .target is "index dx dy dz" per line (decimetres). Weight 1/3 each of the
// three ethnic male-young targets gives MakeHuman's default young man.
export function applyTarget(base, file, weight) {
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line || line[0] === '#') continue
    const [i, dx, dy, dz] = line.trim().split(/\s+/).map(Number)
    base.pos[3 * i] += dx * 0.1 * weight
    base.pos[3 * i + 1] += dy * 0.1 * weight
    base.pos[3 * i + 2] += dz * 0.1 * weight
  }
}

export function centroid(pos, verts) {
  const c = [0, 0, 0]
  let n = 0
  for (const v of verts) { c[0] += pos[3 * v]; c[1] += pos[3 * v + 1]; c[2] += pos[3 * v + 2]; n++ }
  return c.map((x) => x / n)
}

export function joint(base, name) {
  const g = base.groups.get(name)
  if (!g) throw new Error(`no joint group ${name}`)
  return centroid(base.pos, g)
}

// Rig weights: bone -> [[vertex, weight], ...]. Returns a per-vertex weight for
// the union of the given bones (e.g. a whole arm chain), normalised against
// each vertex's total weight so partial influence at the shoulder blends.
export function chainWeights(weightsJson, count, bones) {
  const total = new Float64Array(count)
  const chain = new Float64Array(count)
  const want = new Set(bones)
  for (const [bone, list] of Object.entries(weightsJson.weights)) {
    for (const [v, w] of list) {
      total[v] += w
      if (want.has(bone)) chain[v] += w
    }
  }
  for (let v = 0; v < count; v++) chain[v] = total[v] > 0 ? chain[v] / total[v] : 0
  return chain
}

// Linear blend skinning of one rigid transform (rotation about a pivot) with
// per-vertex weights: v' = v + w * (R(v - p) + p - v).
export function rotateWeighted(pos, weights, pivot, axis, angle) {
  const [ax, ay, az] = axis
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c
  const R = [
    t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c,
  ]
  for (let v = 0; v < weights.length; v++) {
    const w = weights[v]
    if (!w) continue
    const x = pos[3 * v] - pivot[0], y = pos[3 * v + 1] - pivot[1], z = pos[3 * v + 2] - pivot[2]
    const rx = R[0] * x + R[1] * y + R[2] * z, ry = R[3] * x + R[4] * y + R[5] * z, rz = R[6] * x + R[7] * y + R[8] * z
    pos[3 * v] += w * (rx - x); pos[3 * v + 1] += w * (ry - y); pos[3 * v + 2] += w * (rz - z)
  }
}

export const ARM_CHAIN = (side) => {
  const S = side === 'l' ? 'Left' : 'Right'
  const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].flatMap((f) => [1, 2, 3].map((i) => `mixamorig:${S}Hand${f}${i}`))
  return [`mixamorig:${S}Arm`, `mixamorig:${S}ForeArm`, `mixamorig:${S}Hand`, ...fingers]
}

export const FOREARM_CHAIN = (side) => ARM_CHAIN(side).slice(1) // ForeArm, Hand, fingers

// Axis-angle rotation taking direction a onto direction b.
export function rotationBetween(a, b) {
  const la = Math.hypot(...a), lb = Math.hypot(...b)
  const ua = a.map((x) => x / la), ub = b.map((x) => x / lb)
  const axis = [ua[1] * ub[2] - ua[2] * ub[1], ua[2] * ub[0] - ua[0] * ub[2], ua[0] * ub[1] - ua[1] * ub[0]]
  const s = Math.hypot(...axis)
  const c = ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2]
  if (s < 1e-9) return { axis: [0, 0, 1], angle: 0 }
  return { axis: axis.map((x) => x / s), angle: Math.atan2(s, c) }
}

// Rotate a single point rigidly (for tracking joints through a pose step).
export function rotatePoint(p, pivot, axis, angle) {
  const out = Float64Array.from(p)
  rotateWeighted(out, [1], pivot, axis, angle)
  return [...out]
}
