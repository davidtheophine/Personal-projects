// The bottle's component graph. Shared verbatim by the Expo app and the web lab, so it may
// only use plain three + R3F — no drei, no render targets (see AGENTS.md).
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { BOTTLE, LABEL } from './config.js'
import BarLabel from './BarLabel.jsx'
import {
  makeCapGeometry,
  makeCavityGeometry,
  makeGlassGeometry,
  makeLabelGeometry,
} from './bottleGeometry.js'
import { makeGlassMaterial } from './glass.js'
import { makeLiquidMaterial, updateLiquid } from './liquid.js'

/**
 * @param state         a mutable object the host updates every frame:
 *                      { upWorld, fill, ripple, time }
 * @param bar           the bar being pointed at; its name goes on the label
 * @param textures      { cerveza, lager, abbey, stout, neck } THREE.Textures or nulls
 *
 * The texture comes in as a prop because loading an image is the one thing that genuinely
 * differs between the two platforms — Vite hands you a URL, Metro hands you an asset
 * module that has to go through expo-asset. Keeping that in the hosts leaves this file
 * platform-free.
 */
export default function Bottle({ state, bar = null, textures = null }) {
  const group = useRef()

  const parts = useMemo(() => {
    const glassGeo = makeGlassGeometry()
    const cavityGeo = makeCavityGeometry()
    return {
      glassGeo,
      cavityGeo,
      neckGeo: makeLabelGeometry(LABEL.neckBottom, LABEL.neckTop, LABEL.lift),
      capGeo: makeCapGeometry(),
      glassFront: makeGlassMaterial(THREE.FrontSide),
      glassBack: makeGlassMaterial(THREE.BackSide),
      liquid: makeLiquidMaterial(),
    }
  }, [])

  useFrame(({ camera }, dt) => {
    state.time += dt
    updateLiquid(parts.liquid, state, group.current, camera)
  })

  return (
    // Geometry is built with the base at y = 0; lift it so the bottle spins about its middle.
    <group ref={group} position={[0, -BOTTLE.height / 2, 0]}>
      {/* liquid first, then glass back faces, then glass front faces */}
      <mesh geometry={parts.cavityGeo} material={parts.liquid} renderOrder={0} />
      <mesh geometry={parts.glassGeo} material={parts.glassBack} renderOrder={1} />
      <mesh geometry={parts.glassGeo} material={parts.glassFront} renderOrder={2} />

      <BarLabel bar={bar} textures={textures} />
      {textures?.neck ? (
        <mesh geometry={parts.neckGeo} renderOrder={1}>
          <meshStandardMaterial
            map={textures.neck}
            transparent
            depthWrite={false}
            roughness={0.5}
            metalness={0}
            side={THREE.DoubleSide}
          />
        </mesh>
      ) : null}
      <mesh geometry={parts.capGeo} renderOrder={1}>
        <meshStandardMaterial color="#0e2a5f" roughness={0.34} metalness={0.55} />
      </mesh>
    </group>
  )
}
