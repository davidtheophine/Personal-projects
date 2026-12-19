// Web: the browser's own devicemotion event, read directly.
//
// expo-sensors 58 can't be used here: its web DeviceMotion module is a plain object with no
// addListener, and DeviceSensor.addListener calls nativeModule.addListener, so subscribing
// throws. On the Mac no event ever carries data, so ref.current stays null and the app simulates
// the pose. On a phone browser, real samples fill it in (iOS Safari only after
// requestMotionPermission() is called from a tap, and only over HTTPS).
//
// Same API and output as useMotion.js.
import { useEffect, useRef } from 'react'
import { claimSharedPose, sharedPose } from './sharedPose.js'
import { fromDeviceMotion, webMotionPlatform } from './motion.js'

const clock = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000

export function useMotion({ enabled = true } = {}) {
  const ref = useRef(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof window.DeviceMotionEvent === 'undefined') {
      return undefined
    }
    const platform = webMotionPlatform(window.navigator, window.DeviceMotionEvent)
    const onMotion = (e) => {
      const pose = fromDeviceMotion(
        {
          acceleration: e.acceleration,
          accelerationIncludingGravity: e.accelerationIncludingGravity,
          rotationRate: e.rotationRate,
          timestamp: e.timeStamp / 1000,
        },
        platform,
        clock(),
      )
      if (pose) ref.current = sharedPose.current = pose
    }
    window.addEventListener('devicemotion', onMotion)
    const release = claimSharedPose()
    return () => {
      window.removeEventListener('devicemotion', onMotion)
      release()
      ref.current = null
    }
  }, [enabled])

  return ref
}

/** iOS Safari (13+) gates motion behind a prompt that only a tap can open. Call it from one. */
export async function requestMotionPermission() {
  const DME = typeof window !== 'undefined' ? window.DeviceMotionEvent : undefined
  if (typeof DME?.requestPermission !== 'function') return typeof DME !== 'undefined'
  try {
    return (await DME.requestPermission()) === 'granted'
  } catch {
    return false // NotAllowedError when not called from a user gesture
  }
}
