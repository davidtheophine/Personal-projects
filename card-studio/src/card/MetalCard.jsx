import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { easing } from 'maath'
import { cardBodyGeometry, cardFaceGeometry } from './geometry.js'
import { makeCardMaps } from './proceduralMaps.js'
import { CARD, FINISHES } from './cardConfig'

// The portable card: a beveled rounded body + a front face and a back face,
// each textured by a 2D-composited CanvasTexture passed in as a prop. `tilt` is
// a ref mutated each frame by the scene shell, so motion never re-renders React.
export default function MetalCard({
  tilt,
  flipped = false,
  frontTexture = null,
  backTexture = null,
  finish = 'matte',
  parallax = 0.32,
  flipDamp = 0.16,
  scale = 1,
}) {
  const group = useRef()

  const geoBody = useMemo(
    () => cardBodyGeometry(CARD.width, CARD.height, CARD.radius, CARD.depth),
    [],
  )
  const geoFace = useMemo(
    () =>
      cardFaceGeometry(
        CARD.width - CARD.inset,
        CARD.height - CARD.inset,
        CARD.radius - CARD.inset * 0.5,
      ),
    [],
  )
  const bodyMaps = useMemo(() => makeCardMaps(), [])

  const bodyMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eceae4'),
      metalness: 0.25,
      roughness: 0.5,
      normalMap: bodyMaps.normalMap,
      roughnessMap: bodyMaps.roughnessMap,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    })
    m.normalScale.set(0.5, 0.5)
    return m
  }, [bodyMaps])

  const frontMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, side: THREE.FrontSide }),
    [],
  )
  const backMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, side: THREE.FrontSide }),
    [],
  )

  useFrame((_, dt) => {
    const fin = FINISHES[finish] || FINISHES.matte
    const pairs = [
      [frontMat, frontTexture],
      [backMat, backTexture],
    ]
    for (const [mat, tex] of pairs) {
      if (mat.map !== (tex || null)) {
        mat.map = tex || null
        mat.needsUpdate = true
      }
      mat.metalness = fin.metalness
      mat.roughness = fin.roughness
      mat.clearcoat = fin.clearcoat
      mat.clearcoatRoughness = fin.clearcoatRoughness
      mat.envMapIntensity = fin.envMapIntensity
    }

    const g = group.current
    if (!g) return
    const tc = tilt && tilt.current ? tilt.current : { x: 0, y: 0 }
    const targetY = CARD.homeTiltY + (flipped ? Math.PI : 0) + tc.x * parallax
    const targetX = CARD.homeTiltX + tc.y * parallax
    easing.damp(g.rotation, 'y', targetY, flipDamp, dt)
    easing.damp(g.rotation, 'x', targetX, flipDamp, dt)
  })

  const eps = CARD.depth / 2 + 0.002
  return (
    <group ref={group} scale={scale}>
      <mesh geometry={geoBody} material={bodyMat} />
      <mesh geometry={geoFace} material={frontMat} position={[0, 0, eps]} />
      <mesh
        geometry={geoFace}
        material={backMat}
        position={[0, 0, -eps]}
        rotation={[0, Math.PI, 0]}
      />
    </group>
  )
}
