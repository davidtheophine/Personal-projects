// Small GLB writer on top of glTF-Transform: one node per mesh part.
import { readFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'

export async function writeGlb(path, parts) {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  const textures = new Map()
  const tex = (file) => {
    if (!file) return null
    if (!textures.has(file)) {
      const mime = file.endsWith('.png') ? 'image/png' : 'image/jpeg'
      textures.set(file, doc.createTexture(file.split('/').pop()).setImage(readFileSync(file)).setMimeType(mime))
    }
    return textures.get(file)
  }
  for (const p of parts) {
    const mat = doc.createMaterial(p.name)
      .setMetallicFactor(0)
      .setRoughnessFactor(p.roughness ?? 0.85)
      .setDoubleSided(p.doubleSided ?? false)
    if (p.color) mat.setBaseColorFactor(p.color)
    if (p.map) mat.setBaseColorTexture(tex(p.map))
    if (p.normalMap) mat.setNormalTexture(tex(p.normalMap))
    if (p.alphaMode) mat.setAlphaMode(p.alphaMode)
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(p.position)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(p.index)).setBuffer(buffer))
      .setMaterial(mat)
    if (p.normal) prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(Float32Array.from(p.normal)).setBuffer(buffer))
    if (p.uv) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(Float32Array.from(p.uv)).setBuffer(buffer))
    const mesh = doc.createMesh(p.name).addPrimitive(prim)
    const node = doc.createNode(p.name).setMesh(mesh)
    if (p.extras) node.setExtras(p.extras)
    scene.addChild(node)
  }
  await new NodeIO().write(path, doc)
}

// Area-weighted smooth normals for an indexed triangle soup.
export function vertexNormals(position, index) {
  const n = new Float64Array(position.length)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2]
    const ax = position[3 * b] - position[3 * a], ay = position[3 * b + 1] - position[3 * a + 1], az = position[3 * b + 2] - position[3 * a + 2]
    const bx = position[3 * c] - position[3 * a], by = position[3 * c + 1] - position[3 * a + 1], bz = position[3 * c + 2] - position[3 * a + 2]
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
    for (const v of [a, b, c]) { n[3 * v] += nx; n[3 * v + 1] += ny; n[3 * v + 2] += nz }
  }
  for (let v = 0; v < n.length / 3; v++) {
    const l = Math.hypot(n[3 * v], n[3 * v + 1], n[3 * v + 2]) || 1
    n[3 * v] /= l; n[3 * v + 1] /= l; n[3 * v + 2] /= l
  }
  return n
}
