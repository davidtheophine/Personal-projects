// The phone's real pose for the beer: gravity, the phone's own acceleration and rotation rate,
// at ~60 Hz from expo-sensors' DeviceMotion. (Web: useMotion.web.js.)
//
// Returns a REF, never React state: 60 samples a second must not re-render anything. The GL loop
// reads ref.current each frame and passes it to engine.setPose(). ref.current is null until the
// first sample, on disable, and for good in the Simulator (no device motion there): the app then
// simulates the pose.
//
//   ref.current = { gravity: [x,y,z], userAccel: [x,y,z], rotationRate: [x,y,z], t, ts, magHeading, turn }
//   (m/s², m/s², rad/s, seconds on the JS clock; see motion.js for frames and signs)
//   turn: how far the screen's top edge laid flat has turned, degrees clockwise, cumulative, from
//   the gyro (heading.js createTurnTracker), or null while it can't be measured. Every sample is
//   integrated here, so none is missed between frames; useHeading builds the needle's heading on it.
import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { DeviceMotion } from 'expo-sensors'
import { claimSharedPose, sharedPose } from './sharedPose.js'
import { fromDeviceMotion } from './motion.js'
import { createTurnTracker } from './heading.js'

const clock = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000

/**
 * @param enabled        listen while true (default true)
 * @param askPermission  ask for expo-sensors' "motion" permission first (default false). On iOS
 *   that permission is Motion & Fitness (MotionPermissionRequester.swift asks via CMPedometer)
 *   and on Android it is ACTIVITY_RECOGNITION; DeviceMotion streams without either
 *   (DeviceMotionModule starts CoreMotion without checking), so asking only adds a system
 *   prompt. The option is here in case that ever changes; the request is wrapped like v1's.
 */
export function useMotion({ enabled = true, askPermission = false } = {}) {
  const ref = useRef(null)

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    let sub = null
    let release = null

    ;(async () => {
      let available = false
      try {
        available = await DeviceMotion.isAvailableAsync()
      } catch {
        // treat as unavailable
      }
      if (!alive || !available) return
      if (askPermission) {
        try {
          await DeviceMotion.requestPermissionsAsync()
        } catch {
          // a refusal just means we carry on and see whether samples arrive
        }
        if (!alive) return
      }
      try {
        DeviceMotion.setUpdateInterval(16) // ~60 Hz
        const tracker = createTurnTracker()
        let last = null
        sub = DeviceMotion.addListener((sample) => {
          const pose = fromDeviceMotion(sample, Platform.OS, clock())
          if (!pose) return
          // the time between samples on the sensor's clock, else the JS clock's
          const sensorDt = last && Number.isFinite(pose.ts) && Number.isFinite(last.ts) ? pose.ts - last.ts : NaN
          const dt = sensorDt > 0 && sensorDt < 0.25 ? sensorDt : last ? pose.t - last.t : 0
          pose.turn = tracker.push(pose.rotationRate, pose.gravity, dt)
          last = pose
          ref.current = sharedPose.current = pose
        })
        release = claimSharedPose()
      } catch {
        // no listener, no pose: the app simulates it
      }
    })()

    return () => {
      alive = false
      sub?.remove()
      release?.()
      ref.current = null
    }
  }, [enabled, askPermission])

  return ref
}

/** For a "let the beer move" button. Native needs no permission for this; see above. */
export async function requestMotionPermission() {
  try {
    const res = await DeviceMotion.requestPermissionsAsync()
    return res?.status === 'granted'
  } catch {
    return false
  }
}
