// .mhclo: MakeHuman's "this garment rides on that body" format.
// Each garment vertex is w1*V[a] + w2*V[b] + w3*V[c] + offset, where V is the
// body's vertex array and the offset is rescaled per axis by how much a
// reference distance on the body has grown or shrunk.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { readObj } from '../lib/obj-quads.mjs'

export function readMhclo(file) {
  const lines = readFileSync(file, 'utf8').split('\n')
  const out = { file, dir: dirname(file), refs: [], scale: {}, deleteVerts: [], meta: {} }
  let mode = null
  for (const raw of lines) {
    const l = raw.trim()
    if (!l || l.startsWith('#')) continue
    const p = l.split(/\s+/)
    if (/^[a-z_]/.test(l)) {
      mode = null
      const key = p[0]
      if (key === 'verts') mode = 'verts'
      else if (key === 'delete_verts') mode = 'delete'
      else if (key === 'x_scale' || key === 'y_scale' || key === 'z_scale') out.scale[key[0]] = { a: +p[1], b: +p[2], den: +p[3] }
      else out.meta[key] = p.slice(1).join(' ')
      continue
    }
    if (mode === 'verts') {
      if (p.length >= 9) out.refs.push([+p[0], +p[1], +p[2], +p[3], +p[4], +p[5], +p[6], +p[7], +p[8]])
      else out.refs.push([+p[0], +p[0], +p[0], 1, 0, 0, 0, 0, 0]) // single-vertex line: exact copy
    } else if (mode === 'delete') {
      // ranges like "4198 - 4362 4370"
      for (let i = 0; i < p.length; i++) {
        if (p[i + 1] === '-') { for (let v = +p[i]; v <= +p[i + 2]; v++) out.deleteVerts.push(v); i += 2 }
        else out.deleteVerts.push(+p[i])
      }
    }
  }
  out.obj = readObj(join(out.dir, out.meta.obj_file))
  if (out.obj.pos.length / 3 !== out.refs.length) {
    throw new Error(`${file}: ${out.refs.length} vert refs but obj has ${out.obj.pos.length / 3} verts`)
  }
  return out
}

// Garment positions on a body. `pos` is the body vertex array (metres).
export function fitMhclo(m, pos) {
  const axisScale = (axis, k) => {
    const s = m.scale[axis]
    if (!s) return 1
    return Math.abs(pos[3 * s.a + k] - pos[3 * s.b + k]) / s.den
  }
  // .mhclo distances are in decimetres; our body is in metres, so the ratio
  // already carries the 0.1 that turns decimetre offsets into metres.
  const sx = axisScale('x', 0), sy = axisScale('y', 1), sz = axisScale('z', 2)
  const out = new Float64Array(m.refs.length * 3)
  m.refs.forEach(([a, b, c, wa, wb, wc, dx, dy, dz], i) => {
    out[3 * i] = wa * pos[3 * a] + wb * pos[3 * b] + wc * pos[3 * c] + dx * sx
    out[3 * i + 1] = wa * pos[3 * a + 1] + wb * pos[3 * b + 1] + wc * pos[3 * c + 1] + dy * sy
    out[3 * i + 2] = wa * pos[3 * a + 2] + wb * pos[3 * b + 2] + wc * pos[3 * c + 2] + dz * sz
  })
  return out
}

// Carry any per-body-vertex field (weights, displacements) onto the garment
// through the same barycentric references.
export function carryScalar(m, field) {
  return Float64Array.from(m.refs, ([a, b, c, wa, wb, wc]) => wa * field[a] + wb * field[b] + wc * field[c])
}
export function carryVec3(m, field) {
  const out = new Float64Array(m.refs.length * 3)
  m.refs.forEach(([a, b, c, wa, wb, wc], i) => {
    for (let k = 0; k < 3; k++) out[3 * i + k] = wa * field[3 * a + k] + wb * field[3 * b + k] + wc * field[3 * c + k]
  })
  return out
}
