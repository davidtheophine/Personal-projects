import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { easing } from 'maath'
import * as THREE from 'three'
import { deformPaper, makePaperGeometry, poseFromProgress } from './foldSurface.js'
import { useFoldController } from './useFoldController.js'
import { CAMERA, FLEX, MIRROR_BACK, PROGRESS_MAX, SHEET, SPRING } from '../guideConfig.js'
import { BACK_FACES, FRONT_FACES } from '../content/guide.js'
import { makeAtlas } from '../content/faceTexture.js'
import { makePaperNormal } from '../paper/paperMaps.js'

// The whole guide is ONE continuous paper mesh, CPU-deformed each frame. Two
// meshes share the geometry: a front-facing one carrying the front atlas and a
// back-facing one carrying the back atlas, so each side shows its own content.
// The frame loop springs the fold progress, deforms the sheet, applies the flip,
// and reframes the camera on the live bounds.
export default function PaperSheet() {
  const { camera } = useThree()
  const ctl = useFoldController()
  const totalW = SHEET.panels * SHEET.panelW

  const geometry = useMemo(() => makePaperGeometry(), [])
  const frontAtlas = useMemo(() => makeAtlas(FRONT_FACES), [])
  const backAtlas = useMemo(() => makeAtlas(BACK_FACES, { mirror: MIRROR_BACK }), [])
  const paperNormal = useMemo(() => makePaperNormal(), [])

  const flipRef = useRef()
  const frontRef = useRef()
  const backRef = useRef()
  const prevP = useRef(0)

  const box = useMemo(() => new THREE.Box3(), [])
  const center = useMemo(() => new THREE.Vector3(), [])
  const sizeV = useMemo(() => new THREE.Vector3(), [])
  const dirV = useMemo(() => new THREE.Vector3(), [])
  const desired = useMemo(() => new THREE.Vector3(), [])
  const lookAt = useMemo(() => new THREE.Vector3(), [])
  const inited = useRef(false)

  useFrame((_, dt) => {
    // 1) advance progress: under-damped spring toward the target unless dragging
    if (!ctl.dragging.current) {
      const d = Math.min(dt, SPRING.maxStep)
      const x = ctl.progress.current - ctl.target.current
      ctl.vel.current += (-SPRING.stiffness * x - SPRING.damping * ctl.vel.current) * d
      ctl.progress.current += ctl.vel.current * d
    }
    const P = ctl.progress.current
    const frameVel = dt > 0 ? (P - prevP.current) / dt : 0
    prevP.current = P

    // 2) deform — bow pumped by fold velocity + a page curl during the flip
    const { phiFlip } = poseFromProgress(P)
    const bow = FLEX.bow + FLEX.velBow * Math.min(1, Math.abs(frameVel) / 4) + FLEX.curl * Math.sin(phiFlip)
    deformPaper(geometry, P, bow)

    // 3) flip. Only the side currently facing the camera is drawn — during
    //    front states the back atlas (and vice-versa) would otherwise peek
    //    around folded edges / z-fight with the front. Swap at the flip midpoint,
    //    where the sheet is edge-on and the change is invisible.
    if (flipRef.current) flipRef.current.rotation.y = phiFlip
    const showingBack = phiFlip > Math.PI / 2
    if (frontRef.current) frontRef.current.visible = !showingBack
    if (backRef.current) backRef.current.visible = showingBack

    // 4) frame the live bounds (refresh matrices first)
    if (!flipRef.current) return
    flipRef.current.updateWorldMatrix(true, true)
    box.setFromObject(flipRef.current)
    box.getCenter(center)
    box.getSize(sizeV)
    const fov = (camera.fov * Math.PI) / 180
    const tan = Math.tan(fov / 2)
    const halfW = 0.5 * Math.max(sizeV.x, sizeV.z)
    const halfH = 0.5 * sizeV.y
    const dist = Math.max(halfH / tan, halfW / (tan * camera.aspect)) * CAMERA.margin
    // Look head-on when closed (so the eye can't see past the cover's edges to
    // the stacked layers behind), swinging to the 3/4 angle as it opens.
    const openAmt = Math.min(1, Math.min(P, PROGRESS_MAX - P))
    dirV.set(CAMERA.dir[0] * openAmt, CAMERA.dir[1] * openAmt, 1).normalize()
    desired.copy(center).addScaledVector(dirV, dist)
    if (!inited.current) {
      camera.position.copy(desired)
      lookAt.copy(center)
      inited.current = true
    } else {
      easing.damp3(camera.position, desired, CAMERA.smooth, dt)
      easing.damp3(lookAt, center, CAMERA.smooth, dt)
    }
    camera.lookAt(lookAt)
  })

  return (
    <group ref={flipRef} position={[totalW / 2, 0, 0]}>
      <group position={[-totalW / 2, 0, 0]}>
        <mesh ref={frontRef} geometry={geometry} castShadow receiveShadow frustumCulled={false} onPointerDown={ctl.onPointerDown}>
          <meshStandardMaterial
            map={frontAtlas}
            side={THREE.FrontSide}
            shadowSide={THREE.DoubleSide}
            roughness={0.9}
            metalness={0}
            normalMap={paperNormal}
            normalScale={[0.1, 0.1]}
            envMapIntensity={0.5}
          />
        </mesh>
        <mesh ref={backRef} geometry={geometry} castShadow receiveShadow frustumCulled={false} onPointerDown={ctl.onPointerDown}>
          <meshStandardMaterial
            map={backAtlas}
            side={THREE.BackSide}
            shadowSide={THREE.DoubleSide}
            roughness={0.9}
            metalness={0}
            normalMap={paperNormal}
            normalScale={[0.1, 0.1]}
            envMapIntensity={0.5}
          />
        </mesh>
      </group>
    </group>
  )
}
