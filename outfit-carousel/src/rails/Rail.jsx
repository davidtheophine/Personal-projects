import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RAIL, STAGE, MOTION, A11Y } from '../config.js'
import { garmentTexture } from '../art/garmentArt.js'

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// One axis of the star. Positions are written straight onto the meshes in
// useFrame -- React never re-renders while the rail is moving.
export default function Rail({ rail, items, controller, index }) {
  const group = useRef()
  const refs = useRef([])

  const textures = useMemo(() => items.map(garmentTexture), [items])

  useFrame(() => {
    const r = controller.rails[index]
    const pos = controller.display(r)
    const [dx, dy] = r.dir
    // Dimming is relative: with nothing hovered, every rail reads at full
    // strength. Only once a rail is chosen do the others recede.
    const focus = controller.active >= 0 ? r.glow.value : 1
    const glow = r.glow.value
    const vel = Math.abs(r.pos.velocity)

    for (let i = 0; i < items.length; i++) {
      const m = refs.current[i]
      if (!m) continue
      const d = (i - pos) * RAIL.spacing
      const ad = Math.abs(d)

      // weight: 0 at the stage edge, 1 well outside it
      const w = smoothstep(STAGE.radius, STAGE.radius + STAGE.fadeWidth, ad)
      // and a separate inner cull, so the SELECTED item (sitting at the origin)
      // vanishes entirely rather than smudging the figure it just became.
      const inner = smoothstep(STAGE.radius * 0.25, STAGE.radius * 0.85, ad)

      if (inner <= 0.002) { m.visible = false; continue }
      m.visible = true

      // Hint in the direction of the gesture: as an item nears the stage it
      // leans toward the body and grows, telegraphing that it's about to be worn.
      const near = 1 - w
      const lean = near * STAGE.leanAmount * Math.sign(d)
      m.position.set(dx * (d - lean), dy * (d - lean), rail.z)

      // Speed stretch along the axis -- encodes velocity better than a hard streak.
      const stretch = A11Y.reduced ? 1 : 1 + Math.min(vel * MOTION.stretchK, 0.5)
      const grow = 1 + near * STAGE.growAmount
      const dim = THREE.MathUtils.lerp(RAIL.dimScale, 1, focus)
      const s = grow * dim
      m.scale.set(
        RAIL.cardWidth * s * (1 + (stretch - 1) * Math.abs(dx)),
        RAIL.cardHeight * s * (1 + (stretch - 1) * Math.abs(dy)),
        1,
      )

      const base = THREE.MathUtils.lerp(RAIL.dimOpacity, 1, focus)
      m.material.opacity =
        base * inner * (STAGE.ghostOpacity + (1 - STAGE.ghostOpacity) * w)
    }
  })

  return (
    <group ref={group}>
      {items.map((item, i) => (
        <mesh key={item.id} ref={(el) => (refs.current[i] = el)}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={textures[i]}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}
