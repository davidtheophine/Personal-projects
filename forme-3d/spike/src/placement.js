// Where rigid pieces go on the scan. Shared by the viewer and by
// pipeline/fit-garments.mjs (which must know where the shoes are to drape the
// trouser hems over them), so the two can never disagree.
import * as THREE from 'three'

// modelBox: the shoe model's own bounding box (toe along +x), as loaded.
// footprint: { centre: [x, z], dir: [dx, dz], length } from prep-scan.
// Returns the matrix taking model space to scan space.
export function shoeMatrix(modelBox, footprint, { mirror, lengthScale = 1 }) {
  const size = new THREE.Vector3(), centre = new THREE.Vector3()
  modelBox.getSize(size)
  modelBox.getCenter(centre)
  const s = (footprint.length * lengthScale) / size.x
  const toOrigin = new THREE.Matrix4().makeTranslation(-centre.x, -modelBox.min.y, -centre.z)
  const scale = new THREE.Matrix4().makeScale(s, s, mirror ? -s : s) // mirror across its width = the other foot
  const turn = new THREE.Matrix4().makeRotationY(Math.atan2(-footprint.dir[1], footprint.dir[0])) // toe +x -> foot direction
  const place = new THREE.Matrix4().makeTranslation(footprint.centre[0], 0, footprint.centre[1])
  return place.multiply(turn).multiply(scale).multiply(toOrigin)
}

export const SNEAKER = { file: 'sneaker.glb', lengthScale: 1.0 }

export const SHOE_FEET = [
  { key: 'footL', mirror: true },
  { key: 'footR', mirror: false },
]
