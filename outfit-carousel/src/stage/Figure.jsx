import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANCHORS, FIGURE, RAILS, WORN_ORDER, STAGE, springFor } from '../config.js'
import { figureTexture } from '../art/figureArt.js'
import { garmentTexture } from '../art/garmentArt.js'
import { createSpring, stepSpring, setTarget } from '../motion/spring.js'

// This component owns WHERE THE BODY IS. Rails know nothing about anatomy --
// they only report "slot X is now item Y". Swapping in a real 3D mannequin
// (threejs.org/examples/models/gltf/Michelle.glb is CC0 and rigged) means
// rewriting this file and nothing else.

const RAIL_DIR = Object.fromEntries(
  RAILS.map((r) => {
    const rad = (r.angle * Math.PI) / 180
    // Garments arrive from the direction of their own rail and leave the same
    // way. Symmetric enter/exit is what keeps the whole thing feeling like one space.
    return [r.id, [Math.cos(rad), Math.sin(rad)]]
  }),
)

function WornLayer({ slot, item, z }) {
  const mesh = useRef()
  const fade = useRef(createSpring({ value: 0, ...springFor('garment') }))
  const shown = useRef(null)
  const tex = useMemo(() => (item ? garmentTexture(item) : null), [item])
  const anchor = ANCHORS[slot]
  const dir = RAIL_DIR[slot]

  useFrame((_, dt) => {
    const m = mesh.current
    if (!m) return
    // cross-fade out, swap art at zero, fade back in
    const want = item?.id ?? null
    if (want !== shown.current && fade.current.target !== 0) setTarget(fade.current, 0)
    if (fade.current.value < 0.02 && want !== shown.current) {
      shown.current = want
      m.material.map = tex
      m.material.needsUpdate = true
    }
    if (want === shown.current) setTarget(fade.current, item ? 1 : 0)
    stepSpring(fade.current, dt)

    const f = fade.current.value
    const off = (1 - f) * STAGE.leanAmount * 2.2
    m.position.set(dir[0] * off, anchor.y + dir[1] * off, z)
    m.material.opacity = Math.max(0, Math.min(1, f))
    m.scale.setScalar(anchor.scale * (0.94 + 0.06 * f))
  })

  return (
    <mesh ref={mesh} position={[0, anchor.y, z]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} opacity={0} />
    </mesh>
  )
}

function softShadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(150,138,120,0.62)')
  g.addColorStop(0.45, 'rgba(150,138,120,0.26)')
  g.addColorStop(1, 'rgba(150,138,120,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export default function Figure({ worn }) {
  const tex = useMemo(() => figureTexture('#b9ab97'), [])
  const shadowTex = useMemo(softShadowTexture, [])

  return (
    <group position={[0, FIGURE.y, 0]}>
      {/* A thin ring, not a filled disc: the sketch draws a circle, and a solid
          fill swallows the figure. The ring states the boundary and gets out of the way. */}
      <mesh position={[0, -FIGURE.y, -0.72]}>
        <ringGeometry args={[STAGE.radius - 0.008, STAGE.radius, 128]} />
        <meshBasicMaterial color="#cfc5b4" transparent opacity={0.85} toneMapped={false} />
      </mesh>
      <mesh position={[0, -FIGURE.y, -0.73]}>
        <circleGeometry args={[STAGE.radius, 96]} />
        <meshBasicMaterial color="#eae4d9" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {/* Soft contact shadow -- a radial falloff, so it has no visible edge. */}
      <mesh position={[0, -1.28, -0.7]} scale={[1.55, 0.24, 1]}>
        <planeGeometry args={[2, 2]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.5]} scale={[FIGURE.width, FIGURE.height, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {WORN_ORDER.map((slot, i) => (
        <WornLayer key={slot} slot={slot} item={worn[slot]} z={-0.45 + i * 0.02} />
      ))}
    </group>
  )
}
