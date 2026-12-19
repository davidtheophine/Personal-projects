// The pure half of the compass: smoothing on the circle, the needle's reference (the screen's top
// edge laid flat) from a heading plus gravity, the gyro's turn of that edge, the heading fused
// from gyro and compass, and a magnetic heading from CoreMotion's attitude. No React, no Expo
// (heading.test.mjs, pointing.test.mjs). The reasoning is in README.md, "Heading".
//
// Conventions: headings/azimuths are degrees clockwise from north, [0, 360). Vectors are in the
// device frame of AGENTS.md (x right, y to the top of the phone, z out of the screen) and
// `gravity` is the gravity vector itself (phone upright ≈ [0, -9.81, 0]).

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

const wrap360 = (deg) => {
  const a = ((deg % 360) + 360) % 360
  return a === 360 ? 0 : a
}

// ---------------------------------------------------------------------------------------------
// Smoothing on the circle
// ---------------------------------------------------------------------------------------------

export const HEADING_TAU = 0.12 // seconds

/**
 * A first-order low-pass on the unit circle: the (sin, cos) vector of the heading is smoothed,
 * not the angle, so 359° -> 1° turns 2° the short way instead of 358° the long way.
 *
 * Exact for a piecewise-constant input: between samples the output keeps relaxing toward the
 * last sample (1 - e^(-dt/tau) per dt), so the result at time t is the same whether you read it
 * every frame or once a second, and it never freezes short of the last reading when the
 * samples stop (CoreLocation only reports when the heading moves by a degree).
 *
 *   push(deg, t)  a new reading at time t (seconds); returns the smoothed heading at t
 *   value(t)      the smoothed heading at time t (null before the first push)
 *   reset()
 */
export function createHeadingFilter({ tau = HEADING_TAU } = {}) {
  let sx = 0 // smoothed vector (east, north)
  let sy = 0
  let tx = 0 // the latest reading
  let ty = 0
  let t0 = 0
  let ready = false

  const advance = (t) => {
    const dt = t - t0
    if (!(dt > 0)) return // time never runs backwards here
    const k = tau > 0 ? 1 - Math.exp(-dt / tau) : 1
    sx += (tx - sx) * k
    sy += (ty - sy) * k
    t0 = t
  }
  // An exact half-turn reversal passes through the origin: answer with the reading itself.
  const out = () =>
    sx * sx + sy * sy < 1e-12 ? wrap360(Math.atan2(tx, ty) * R2D) : wrap360(Math.atan2(sx, sy) * R2D)

  return {
    push(deg, t) {
      if (!Number.isFinite(deg) || !Number.isFinite(t)) return this.value(t)
      const r = deg * D2R
      if (!ready) {
        sx = tx = Math.sin(r)
        sy = ty = Math.cos(r)
        t0 = t
        ready = true
        return out()
      }
      advance(t) // the old reading held until now...
      tx = Math.sin(r) // ...then the new one takes over
      ty = Math.cos(r)
      return out()
    },
    value(t) {
      if (!ready) return null
      if (Number.isFinite(t)) advance(t)
      return out()
    },
    reset() {
      ready = false
      sx = sy = tx = ty = 0
      t0 = 0
    },
    get ready() {
      return ready
    },
  }
}

// ---------------------------------------------------------------------------------------------
// The needle's reference: the screen's top edge, laid flat
// ---------------------------------------------------------------------------------------------
//
// The bottle is drawn on the screen, at an angle from the screen's top edge, so the heading it
// needs is where that top edge points: on a tilted or upright phone, where it points once the
// screen is laid flat by the smallest rotation (the "swing"). That is exactly what iOS reports
// (README.md, "Heading"), and it carries a turn of the phone in your hand with it, as it must:
// turn the phone 30° in your hand and the bottle has to turn 30° back across the screen to keep
// pointing at the bar. (Until 2026-12-16 this used "the way you're facing", the back of an upright
// phone, which ignores that turn: tilted 60° and turned 30° in the hand, the bottle was 15° off;
// upright, off by the whole turn. David: "sometimes I rotate it enough and it doesn't adjust".)

// iOS switches its heading to a back-of-device reference once the screen faces more than 45°
// below the horizon (camera pointing > 45° up): a 180° jump. Below -sin(40°) we stop trusting
// the reading (the 5° margin keeps us out of the switch band); the gyro carries on.
export const SCREEN_DOWN_LIMIT = -Math.sin(40 * D2R) // on u_z, the up vector's z component

/** World "up" as a unit vector in the device frame, from the gravity vector; null if unusable. */
export function upFromGravity(gravity) {
  if (!gravity || gravity.length !== 3) return null
  const [gx, gy, gz] = gravity
  const n = Math.hypot(gx, gy, gz)
  if (!(n > 0.5)) return null // no gravity reading (or free fall): no pose
  return [-gx / n, -gy / n, -gz / n]
}

/**
 * The top edge laid flat, as a horizontal unit vector in the device frame, from world up `u`
 * (a unit vector in the device frame): ŷ carried by the smallest rotation that takes ẑ to u
 * (Rodrigues with w = ẑ × u, cos = u_z). Undefined face down (u_z = −1): keep u_z well above it.
 */
export function flatTop(u) {
  const [ux, uy, uz] = u
  const k = 1 / (1 + uz)
  return [-ux * uy * k, 1 - uy * uy * k, -uy]
}

// the clockwise angle (seen from above, i.e. about −u) from horizontal a to horizontal b, radians
const clockwise = (a, b, u) => {
  const cx = b[1] * a[2] - b[2] * a[1] // (b × a)·u
  const cy = b[2] * a[0] - b[0] * a[2]
  const cz = b[0] * a[1] - b[1] * a[0]
  return Math.atan2(cx * u[0] + cy * u[1] + cz * u[2], a[0] * b[0] + a[1] * b[1] + a[2] * b[2])
}

/**
 * The azimuth of the screen's top edge laid flat (degrees clockwise from north): what the needle
 * is drawn against, from a compass heading and the gravity vector.
 *
 * `model` says what the incoming heading measures:
 *   'swing'       iOS CLHeading (also webkitCompassHeading, and magHeadingFromAttitude): already
 *                 the top edge laid flat, so it passes through.
 *   'projection'  expo-location on Android (SensorManager.getOrientation): the top edge projected
 *                 onto the horizontal, turned here into the one laid flat. Meaningless near
 *                 upright, so null there.
 *
 * Returns null when the reading can't be trusted for this pose (the gyro carries on): screen
 * facing well down ('swing', where iOS flips), phone near upright ('projection'). With no gravity
 * it returns the heading as is.
 */
export function screenAzimuth({ heading, gravity, model = 'swing' } = {}) {
  if (!Number.isFinite(heading)) return null
  const u = upFromGravity(gravity)
  if (!u) return wrap360(heading)
  const [ux, uy, uz] = u
  if (model !== 'projection') return uz < SCREEN_DOWN_LIMIT ? null : wrap360(heading)
  // the projected top edge ŷ − (ŷ·u)u, then the turn from it to the one laid flat
  const p = [-uy * ux, 1 - uy * uy, -uy * uz]
  if (p[0] * p[0] + p[1] * p[1] + p[2] * p[2] < 0.0625) return null // within ~15° of upright
  if (uz < -0.9) return null // face down: no top edge laid flat to speak of
  return wrap360(heading + clockwise(p, flatTop(u), u) * R2D)
}

// ---------------------------------------------------------------------------------------------
// The gyro's turn, and the heading from gyro + compass
// ---------------------------------------------------------------------------------------------

// Face down within ~25°, the top edge laid flat swings wildly with every tremor: the turn holds.
export const TURN_FACE_DOWN = -0.9 // on u_z
// A gap between samples longer than this (the app was in the background) isn't integrated.
const TURN_MAX_DT = 0.25

/**
 * How far the screen's top edge laid flat has turned about the vertical, from the gyro and
 * gravity alone: degrees clockwise seen from above, cumulative (not wrapped). Exact for any hand
 * motion (a turn on the spot, a turn in your hand, a tilt, all at once), instant, and free of the
 * compass's lag, 1° steps and magnetic trouble; it knows nothing of north (createHeadingFusion
 * adds that). Feed it every motion sample:
 *
 *   push(rotationRate, gravity, dt) -> the cumulative turn, or null while it can't be measured
 *     rotationRate  rad/s about the device axes, right-handed (CoreMotion's, as motion.js reads it)
 *     gravity       the gravity vector, device frame (motion.js)
 *     dt            seconds since the previous sample (the sensor's own clock)
 *   value           the last turn (null while held)
 */
export function createTurnTracker() {
  let ref = null // a direction fixed in the world, horizontal, in the device frame: the gyro turns it back
  let last = null // the top edge laid flat's angle from ref, degrees
  let turn = 0
  return {
    push(rate, gravity, dt) {
      const u = upFromGravity(gravity)
      if (!u || u[2] < TURN_FACE_DOWN) {
        ref = null
        last = null
        return null
      }
      const h = flatTop(u)
      if (ref && !(dt > 0 && dt < TURN_MAX_DT)) {
        ref = null // a gap: start again from here rather than guess what happened in it
        last = null
      }
      if (ref && rate) {
        // world directions turn against the phone: by −ω·dt about ω
        const w = Math.hypot(rate[0], rate[1], rate[2])
        if (w > 1e-12) {
          const a = -w * dt
          const k = [rate[0] / w, rate[1] / w, rate[2] / w]
          const c = Math.cos(a)
          const s = Math.sin(a)
          const kd = (k[0] * ref[0] + k[1] * ref[1] + k[2] * ref[2]) * (1 - c)
          ref = [
            ref[0] * c + (k[1] * ref[2] - k[2] * ref[1]) * s + k[0] * kd,
            ref[1] * c + (k[2] * ref[0] - k[0] * ref[2]) * s + k[1] * kd,
            ref[2] * c + (k[0] * ref[1] - k[1] * ref[0]) * s + k[2] * kd,
          ]
        }
      }
      if (ref) {
        // keep it horizontal: gravity and the gyro never agree to the last digit
        const d = ref[0] * u[0] + ref[1] * u[1] + ref[2] * u[2]
        const r = [ref[0] - d * u[0], ref[1] - d * u[1], ref[2] - d * u[2]]
        const n = Math.hypot(r[0], r[1], r[2])
        ref = n > 0.5 ? [r[0] / n, r[1] / n, r[2] / n] : null
        if (!ref) last = null
      }
      if (!ref) ref = h
      const a = clockwise(ref, h, u) * R2D
      if (last != null) turn += wrap180(a - last)
      last = a
      return turn
    },
    get value() {
      return last == null ? null : turn
    },
    reset() {
      ref = null
      last = null
      turn = 0
    },
  }
}

// The compass corrects the gyro this fast while the phone is still...
export const FUSE_TAU_STILL = 0.6 // seconds
// ...and hardly at all while it turns: the compass lags any turn, so mid-turn it would drag the
// needle back. τ grows as (1 + (spin/FUSE_MOVING)⁴): ×2 at 0.35 rad/s (20°/s), ×400 at 90°/s.
export const FUSE_MOVING = 0.35 // rad/s
export const FUSE_MEMORY = 0.5 // seconds: how long it stays cautious after a turn (the compass catching up)

const wrap180 = (deg) => {
  const a = wrap360(deg)
  return a > 180 ? a - 360 : a
}

/**
 * The needle's heading from both sensors: heading = turn + offset, where `turn` is the gyro's
 * (createTurnTracker: instant and exact, but relative) and the offset is learned from the compass
 * (absolute, but late and in 1° steps). The compass pulls the offset with τ = FUSE_TAU_STILL
 * while the phone is still, and barely mid-turn. Without the gyro it is the compass low-passed
 * (createHeadingFilter), as before. Switching between the two never jumps.
 *
 *   update({ t, turn, absolute, spin }) -> the heading (degrees clockwise from north) or null
 *     t         seconds
 *     turn      the gyro's cumulative turn (degrees), or null
 *     absolute  the compass's screenAzimuth (degrees), or null (none yet, or not trusted here)
 *     spin      |rotation rate| (rad/s): how much the phone is moving
 *   turn        the gyro turn the last heading was built on (null when it wasn't): the part of the
 *               heading's change the needle can simply be carried by
 */
export function createHeadingFusion({ tauStill = FUSE_TAU_STILL, moving = FUSE_MOVING, memory = FUSE_MEMORY } = {}) {
  const lp = createHeadingFilter()
  let offset = null // heading − turn, degrees
  let heading = null
  let used = null
  let t0 = null
  let motion = 0
  return {
    update({ t, turn = null, absolute = null, spin = 0 } = {}) {
      const dt = t0 == null || !(t > t0) ? 0 : t - t0
      if (t0 == null || t > t0) t0 = t
      motion = Math.max(Number.isFinite(spin) ? Math.abs(spin) : 0, motion * Math.exp(-dt / memory))
      const abs = Number.isFinite(absolute) ? absolute : null
      if (Number.isFinite(turn)) {
        if (offset == null) {
          // the gyro takes over from wherever the heading was (or starts on the compass)
          if (heading != null) offset = wrap180(heading - turn)
          else if (abs != null) offset = wrap180(abs - turn)
        } else if (abs != null && dt > 0) {
          const q = motion / moving
          const tau = tauStill * (1 + q * q * q * q)
          offset = wrap180(offset + (1 - Math.exp(-dt / tau)) * wrap180(abs - turn - offset))
        }
        if (offset != null) {
          heading = wrap360(turn + offset)
          used = turn
        }
        lp.reset()
        return heading
      }
      // no gyro: the compass, low-passed, picking up from wherever the heading was
      offset = null
      used = null
      if (abs != null) {
        if (!lp.ready && heading != null) lp.push(heading, t)
        heading = lp.push(abs, t)
      } else if (lp.ready) heading = lp.value(t)
      return heading
    },
    get heading() {
      return heading
    },
    get turn() {
      return used
    },
    reset() {
      lp.reset()
      offset = null
      heading = null
      used = null
      t0 = null
      motion = 0
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Magnetic heading from CoreMotion's attitude (the fallback when CoreLocation has no heading)
// ---------------------------------------------------------------------------------------------

/**
 * The CLHeading-style ('swing') magnetic heading of the top edge, from expo-sensors'
 * DeviceMotion `rotation` on iOS: { alpha: yaw, beta: pitch, gamma: roll } in RADIANS, in the
 * CMAttitudeReferenceFrameXMagneticNorthZVertical frame expo-sensors asks for (X to magnetic
 * north, Y west, Z up; yaw is 0 when the device's RIGHT edge points north, counter-clockwise
 * positive). The Euler order is Z·X·Y (R = Rz(yaw)·Rx(pitch)·Ry(roll)), as WebKit composes it.
 *
 * The twist about vertical is yaw + 2·atan2(sin(p/2)·sin(r/2), cos(p/2)·cos(r/2)) (the
 * swing–twist split of that quaternion); the top edge then points at 270° − twist.
 * Null when face down (no twist is defined) or for non-finite input.
 */
export function magHeadingFromAttitude({ yaw, pitch, roll } = {}) {
  if (![yaw, pitch, roll].every(Number.isFinite)) return null
  const w = Math.cos(pitch / 2) * Math.cos(roll / 2)
  const z = Math.sin(pitch / 2) * Math.sin(roll / 2)
  if (w * w + z * z < 1e-12) return null
  return wrap360(270 - (yaw + 2 * Math.atan2(z, w)) * R2D)
}

/** Gravity's direction predicted by CoreMotion's pitch and roll (unit, device frame). */
export function gravityFromAttitude({ pitch, roll }) {
  const cp = Math.cos(pitch)
  return [cp * Math.sin(roll), -Math.sin(pitch), -cp * Math.cos(roll)]
}
