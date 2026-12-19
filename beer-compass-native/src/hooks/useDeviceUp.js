// Which way is up, as the phone sees it.
//
// This is what lets you slosh the beer by tilting the phone rather than only by turning.
// Like the heading, it feeds the render loop through a ref.
import { useEffect, useRef } from 'react'
import { DeviceMotion } from 'expo-sensors'

/**
 * @returns a ref holding a unit-ish vector pointing away from gravity in scene space
 *          (screen right = +x, screen up = +y, out of the screen = +z), or null if the
 *          sensor isn't reporting.
 */
export function useDeviceUp() {
  const upRef = useRef(null)

  useEffect(() => {
    let sub
    let cancelled = false

    ;(async () => {
      try {
        await DeviceMotion.requestPermissionsAsync()
      } catch {
        // iOS asks, Android doesn't; either way a refusal just means no slosh-on-tilt
      }
      if (cancelled) return

      DeviceMotion.setUpdateInterval(33) // ~30Hz is plenty for a surface normal
      sub = DeviceMotion.addListener((data) => {
        const g = data?.gravity
        if (!g) return
        // Device axes match the scene's, and "up" is the opposite of gravity.
        const len = Math.hypot(g.x, g.y, g.z)
        if (!(len > 1e-3)) return
        upRef.current = { x: -g.x / len, y: -g.y / len, z: -g.z / len }
      })
    })()

    return () => {
      cancelled = true
      sub?.remove()
    }
  }, [])

  return upRef
}
