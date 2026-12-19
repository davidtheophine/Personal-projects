// The bottle as a compass needle.
//
// Owns three things that have to agree frame to frame: the spin that points the neck at the
// target, the slosh that the spin causes, and the camera dolly. Shared with the lab so the
// motion can be watched on a real screen.
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import Bottle from './Bottle.jsx'
import { BOTTLE, LIQUID, NEEDLE } from './config.js'

// Widest point of the bottle: the body plus its glass wall and the label sitting on top.
const BOTTLE_WIDTH = 2 * (BOTTLE.bodyRadius + BOTTLE.wall) + 0.01
import { createSlosh, stepSlosh } from '../lib/slosh.js'
import { fitDistanceForAngle, zoomDistance } from './rig.js'
import { shortestDelta } from '../lib/geo.js'

/**
 * @param getTargetAngle  () => degrees the neck should point, measured clockwise from
 *                        screen up. Usually bearing-to-bar minus device heading.
 * @param getUp           () => world-space "away from gravity", or null
 * @param getZoom         () => 0..1 dive progress
 * @param bar             the bar being pointed at, for the label
 * @param textures        the loaded label textures
 */
export default function Needle({ getTargetAngle, getUp, getZoom, bar, textures }) {
  const spin = useRef()
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const slosh = useMemo(() => createSlosh(), [])
  // `angle` is kept continuous (never wrapped) so the slosh model sees real angular
  // velocity rather than a 360-degree jump every time the heading crosses north.
  const motion = useRef({ angle: 0, vel: 0, started: false })
  const state = useMemo(
    () => ({ upWorld: { x: 0, y: 1, z: 0 }, fill: LIQUID.fill, ripple: 0.2, time: 0 }),
    [],
  )

  useFrame((_, rawDt) => {
    // A long frame (a stall, or coming back from the background) must not be integrated as
    // one step or the spring explodes.
    const dt = Math.min(rawDt, 1 / 20)

    const targetDeg = getTargetAngle()
    const m = motion.current
    if (!m.started && Number.isFinite(targetDeg)) {
      // snap on the first real reading instead of unwinding from zero
      m.angle = targetDeg
      m.started = true
    }

    if (Number.isFinite(targetDeg)) {
      // chase the target by the SHORT way round, in a continuous angle
      const err = shortestDelta(m.angle, targetDeg)
      const { stiffness, damping, mass } = NEEDLE.spin
      const accel = (stiffness * err - damping * m.vel) / mass
      m.vel += accel * dt
      m.angle += m.vel * dt
    }

    // Rotating about Z by -angle sends the bottle's local +Y (its neck) to
    // (sin a, cos a) — i.e. `angle` degrees clockwise from screen up, which is exactly the
    // compass convention. The out-of-plane pitch lives on the inner group.
    if (spin.current) spin.current.rotation.z = -((m.angle * Math.PI) / 180)

    stepSlosh(slosh, { dt, gravityUp: getUp(), angle: (m.angle * Math.PI) / 180 })
    state.upWorld = slosh.upWorld
    state.ripple = slosh.ripple
    state.time += dt

    // camera dolly
    const aspect = size.width / size.height
    const fitted = fitDistanceForAngle(
      (m.angle * Math.PI) / 180,
      BOTTLE.height,
      BOTTLE_WIDTH,
      camera.fov,
      aspect,
    )
    camera.position.z = zoomDistance(getZoom(), fitted)
    camera.updateProjectionMatrix()
  })

  return (
    <group ref={spin}>
      <group rotation={[(NEEDLE.pitch * Math.PI) / 180, 0, 0]}>
        <Bottle state={state} bar={bar} textures={textures} />
      </group>
    </group>
  )
}
