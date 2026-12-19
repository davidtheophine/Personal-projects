// The pure half of useMotion: one DeviceMotion sample -> the app's pose, whatever produced it.
// No React, no Expo (motion.test.mjs). Sources for every sign below are in README.md, "Motion".
//
// Output, in the device frame of AGENTS.md (x right, y to the top of the phone, z out of the
// screen):
//   gravity       the gravity vector itself, m/s²: upright ≈ [0, -9.81, 0], face-up ≈ [0, 0, -9.81]
//   userAccel     the phone's own acceleration, m/s²: push it to the right and x goes positive.
//                 The beer feels gravity − userAccel (apparentGravity below), as the engine's
//                 slosh.js computes it.
//   rotationRate  rad/s about x, y, z, right-handed (counter-clockwise looking down the axis)
//   t             seconds: `now` if given (the hooks pass the JS clock), else the sensor's own
//   ts            seconds on the sensor's own clock (for the gyro), or null
//   magHeading    iOS only: CLHeading-style magnetic heading from CoreMotion's attitude, or null
//
// What the four sources send (expo-sensors 58.0.5, WebKit main, the W3C spec):
//
//                                 acceleration   accelerationIncludingGravity   rotationRate a/b/g
//   'ios'      expo, CoreMotion   −a             g − a  (face-up z ≈ −9.81)     z / y / x  (deg/s)
//   'android'  expo, SensorMgr    +a             g + a  (expo flips gravity)    x / y / z  (deg/s)
//   'web-ios'  Safari (WebKit)    −a             g − a  (CoreMotion passed on)  x / y / z  (deg/s)
//   'web'      W3C (Chrome etc.)  +a             a − g  (face-up z ≈ +9.81)     z / x / y  (deg/s)
//
// where a is the phone's acceleration and g the gravity vector. No platform sends `gravity`
// itself (v1's useDeviceUp read data.gravity, which never exists, so its tilt never worked);
// it is recovered as the difference of the two acceleration fields.
import { gravityFromAttitude, magHeadingFromAttitude } from './heading.js'

export const STANDARD_G = 9.80665
const D2R = Math.PI / 180
const COS_20 = Math.cos(20 * D2R)

function vec3(o) {
  if (!o) return null
  const { x, y, z } = o
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) ? [x, y, z] : null
}

function rates(r, platform) {
  if (!r) return [0, 0, 0]
  const { alpha, beta, gamma } = r
  if (!Number.isFinite(alpha) || !Number.isFinite(beta) || !Number.isFinite(gamma)) return [0, 0, 0]
  switch (platform) {
    case 'ios': // DeviceMotionModule.swift: alpha = rate.z, beta = rate.y, gamma = rate.x
      return [gamma * D2R, beta * D2R, alpha * D2R]
    case 'android': // DeviceMotionModule.kt: gyroscope values[0..2] in order
    case 'web-ios': // WebCoreMotionManager.mm -> RotationRate::create(x, y, z) as (alpha, beta, gamma)
      return [alpha * D2R, beta * D2R, gamma * D2R]
    default: // W3C: alpha about z, beta about x, gamma about y
      return [beta * D2R, gamma * D2R, alpha * D2R]
  }
}

const firstFinite = (...xs) => xs.find(Number.isFinite) ?? null

/**
 * One sample -> { gravity, userAccel, rotationRate, t, magHeading }, or null when it carries no
 * usable acceleration (desktop browsers fire devicemotion with nulls).
 *
 * `sample` is expo-sensors' DeviceMotionMeasurement, or the same fields read off a browser
 * DeviceMotionEvent. `platform`: 'ios' | 'android' | 'web' | 'web-ios'.
 */
export function fromDeviceMotion(sample, platform = 'ios', now) {
  if (!sample) return null
  const aig = vec3(sample.accelerationIncludingGravity)
  if (!aig) return null
  // Without `acceleration` (no gyro) the split is unknown: all of it is treated as gravity.
  const acc = vec3(sample.acceleration) ?? [0, 0, 0]
  const coreMotion = platform === 'ios' || platform === 'web-ios'

  const gravity =
    platform === 'web'
      ? [acc[0] - aig[0], acc[1] - aig[1], acc[2] - aig[2]]
      : [aig[0] - acc[0], aig[1] - acc[1], aig[2] - acc[2]]
  if (!(Math.hypot(gravity[0], gravity[1], gravity[2]) > 0.5)) return null
  const userAccel = coreMotion ? [0 - acc[0], 0 - acc[1], 0 - acc[2]] : [acc[0], acc[1], acc[2]]

  let magHeading = null
  const rot = sample.rotation
  if (platform === 'ios' && rot) {
    // expo-sensors iOS: alpha/beta/gamma = CMAttitude yaw/pitch/roll, radians, X-magnetic-north frame
    const att = { yaw: rot.alpha, pitch: rot.beta, roll: rot.gamma }
    const h = magHeadingFromAttitude(att)
    if (h != null) {
      // Guard the Euler convention: the attitude must predict the gravity we measured.
      const p = gravityFromAttitude(att)
      const gn = Math.hypot(gravity[0], gravity[1], gravity[2])
      const cos = (p[0] * gravity[0] + p[1] * gravity[1] + p[2] * gravity[2]) / gn
      if (cos > COS_20) magHeading = h
    }
  }

  return {
    gravity,
    userAccel,
    rotationRate: rates(sample.rotationRate, platform),
    t: Number.isFinite(now)
      ? now
      : firstFinite(sample.timestamp, sample.accelerationIncludingGravity?.timestamp, sample.acceleration?.timestamp),
    // the sensor's own clock (seconds), for integrating the gyro: samples reach JS bunched up
    // behind a GL frame, so the JS clock between two of them says little. expo-sensors puts it on
    // each part (iOS: CoreMotion's timestamp; Android: the event's, in seconds); null if absent.
    ts: firstFinite(sample.rotationRate?.timestamp, sample.acceleration?.timestamp, sample.accelerationIncludingGravity?.timestamp, sample.timestamp),
    magHeading,
  }
}

/** What the beer feels in the phone: gravity minus the phone's own acceleration (m/s²). */
export function apparentGravity({ gravity, userAccel }) {
  return [gravity[0] - userAccel[0], gravity[1] - userAccel[1], gravity[2] - userAccel[2]]
}

/**
 * Which web convention a browser follows: 'web-ios' for WebKit on iPhone/iPad (every iOS
 * browser is WebKit; iPadOS reports a Mac user agent with touch points), else 'web' (W3C).
 */
export function webMotionPlatform(nav = {}, DeviceMotionEventCtor) {
  const ua = nav.userAgent || ''
  const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1)
  const gated = typeof DeviceMotionEventCtor?.requestPermission === 'function' && /Mobile/.test(ua)
  return iOS || gated ? 'web-ios' : 'web'
}
