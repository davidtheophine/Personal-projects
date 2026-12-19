// The shader lab.
//
// Deliberately drives the SAME components the phone does — Needle, Submerged, BarLabel —
// so a still from here predicts the device. Anything the lab has to special-case is a sign
// the scene has drifted into something expo-gl can't do.
import { useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import Needle from '@scene/Needle.jsx'
import Submerged from '@scene/Submerged.jsx'
import { CAMERA } from '@scene/config.js'
import { FIXTURE_BARS } from '@data/fixtures.js'
import { useBottleTextures } from './useBottleTextures.js'
import Dials from './Dials.jsx'

// `?bar=3` picks a fixture by index, `?bare` hides the printed chrome — both so a
// screenshot can target an exact state.
const params = new URLSearchParams(location.search)

function Scene({ controls, bar, orbit }) {
  const loaded = useBottleTextures()
  // ?bare drops the printed chrome so the name geometry can be looked at on its own
  const textures = params.has('bare') ? { neck: null } : loaded
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[-3, 5, 3]} intensity={2.3} />
      <directionalLight position={[4, 1, -2]} intensity={0.65} color="#ffd9a0" />
      <Needle
        getTargetAngle={() => controls.current.angle}
        getUp={() => controls.current.up}
        getZoom={() => controls.current.zoom}
        bar={bar}
        textures={textures}
      />
      <Submerged progress={() => controls.current.zoom} />
      {orbit ? <OrbitControls enableDamping={false} /> : null}
    </>
  )
}

export default function Lab() {
  // A plain mutable object, exactly like the phone's refs — no React state in the render
  // loop's path.
  const controls = useRef({ angle: 0, zoom: 0, up: { x: 0, y: 1, z: 0 } })
  const [orbit, setOrbit] = useState(false)
  const [barIndex, setBarIndex] = useState(Number(params.get('bar') ?? 0))
  const bar = FIXTURE_BARS[Math.abs(barIndex) % FIXTURE_BARS.length]

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
      <Canvas
        camera={{ fov: CAMERA.fov, position: [0, 0, 8] }}
        gl={{ antialias: true }}
        onCreated={({ gl }) => gl.setClearColor('#000000')}
      >
        <Scene controls={controls} bar={bar} orbit={orbit} />
      </Canvas>
      <Dials
        controls={controls}
        orbit={orbit}
        setOrbit={setOrbit}
        bar={bar}
        barIndex={barIndex}
        setBarIndex={setBarIndex}
        barCount={FIXTURE_BARS.length}
      />
    </div>
  )
}
