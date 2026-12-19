// How the beer moves.
//
// Not a fluid sim: the surface is a plane, and the plane's normal is chased by two damped
// springs. That's enough to get the two things that actually read as liquid — the beer
// LAGGING when you swing the bottle, then overshooting and settling — for a handful of
// arithmetic per frame.
//
// Pure: plain {x,y,z} objects in and out, no three, no React. Unit-tested.
import { SLOSH } from '../scene/config.js'

const WORLD_UP = { x: 0, y: 1, z: 0 }

export function createSlosh() {
  return {
    tiltX: 0, // extra tilt of the surface normal, along world X
    tiltZ: 0, // ...and along world Z
    velX: 0,
    velZ: 0,
    angVel: 0, // smoothed angular velocity of the bottle's spin
    prevAngle: null,
    prevGrav: null,
    ripple: 0,
    upWorld: { x: 0, y: 1, z: 0 },
    tilt: { x: 0, z: 0 },
  }
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

/**
 * Advance one frame.
 *
 * @param state       from createSlosh(), mutated in place
 * @param dt          seconds
 * @param gravityUp   world-space direction pointing AWAY from gravity (i.e. minus the
 *                    device's gravity vector), or null/zero if unavailable
 * @param angle       the bottle's current spin angle in radians. Must be continuous — pass
 *                    the rendered (spring-smoothed) angle, not a wrapped bearing, or every
 *                    wrap looks like an infinite acceleration.
 * @returns { upWorld, ripple, tilt } — upWorld is a unit vector
 */
export function stepSlosh(state, { dt, gravityUp, angle }) {
  // ---- resting surface normal: straight up, as the phone sees it ----
  let g = gravityUp
  let gl = g ? Math.hypot(g.x, g.y, g.z) : 0
  if (!g || !(gl > 1e-6)) {
    g = WORLD_UP
    gl = 1
  }
  const gx = g.x / gl
  const gy = g.y / gl
  const gz = g.z / gl

  if (dt > 0) {
    // ---- how hard the bottle is being swung ----
    if (state.prevAngle === null) state.prevAngle = angle
    const rawVel = (angle - state.prevAngle) / dt
    state.prevAngle = angle

    // Low-pass the velocity: a single long frame otherwise reads as a huge acceleration
    // and kicks the springs into orbit.
    const prevVel = state.angVel
    state.angVel += (rawVel - state.angVel) * Math.min(1, dt * 18)
    const angAccel = (state.angVel - prevVel) / dt

    // ---- and how fast the apparent "up" is moving (i.e. the phone being tilted) ----
    let gravRateX = 0
    let gravRateZ = 0
    if (state.prevGrav) {
      gravRateX = (gx - state.prevGrav.x) / dt
      gravRateZ = (gz - state.prevGrav.z) / dt
    }
    state.prevGrav = { x: gx, y: gy, z: gz }

    // ---- two damped springs ----
    // The bottle spins about the screen normal, so its angular acceleration tips the
    // surface within the screen plane: that's the X spring. The Z spring is what makes
    // tilting the phone toward you slosh the beer as well.
    const driveX = -angAccel * SLOSH.drive - gravRateX * SLOSH.gravityDrive
    const driveZ = -gravRateZ * SLOSH.gravityDrive

    state.velX += (-SLOSH.stiffness * state.tiltX - SLOSH.damping * state.velX + driveX) * dt
    state.velZ += (-SLOSH.stiffness * state.tiltZ - SLOSH.damping * state.velZ + driveZ) * dt
    state.tiltX += state.velX * dt
    state.tiltZ += state.velZ * dt

    // Hard clamp, so no amount of shaking can tip the surface past the neck and turn the
    // whole bottle into headspace.
    const m = SLOSH.maxTilt
    if (Math.abs(state.tiltX) > m) {
      state.tiltX = clamp(state.tiltX, -m, m)
      state.velX = 0
    }
    if (Math.abs(state.tiltZ) > m) {
      state.tiltZ = clamp(state.tiltZ, -m, m)
      state.velZ = 0
    }

    // ---- surface agitation, for the wave amplitude ----
    const excite = Math.min(
      1,
      Math.abs(state.angVel) * SLOSH.rippleDrive * 0.7 + Math.abs(state.velX) * 1.2,
    )
    state.ripple += (excite - state.ripple) * Math.min(1, dt * SLOSH.rippleDecay * 3)
    state.ripple = clamp(state.ripple, 0, 1)
  }

  // ---- assemble the normal ----
  const ux = gx + state.tiltX
  const uy = gy
  const uz = gz + state.tiltZ
  const ul = Math.hypot(ux, uy, uz) || 1
  state.upWorld.x = ux / ul
  state.upWorld.y = uy / ul
  state.upWorld.z = uz / ul
  state.tilt.x = state.tiltX
  state.tilt.z = state.tiltZ

  return state
}
