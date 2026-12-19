// Tilting the phone moves the virtual camera a little, so glints and the wet sheen slide the way
// they would on a real beach. Smoothed (raw gyro jitter makes glints flicker) and slowly
// re-centred, so wherever you hold the phone becomes neutral.
import { useEffect } from 'react'
import { Platform } from 'react-native'
import { DeviceMotion } from 'expo-sensors'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export function useTilt(engineRef) {
  useEffect(() => {
    if (Platform.OS === 'web') return undefined
    let base = null
    let sx = 0
    let sy = 0
    let sub = null
    try {
      DeviceMotion.setUpdateInterval(33)
      sub = DeviceMotion.addListener((m) => {
        const r = m && m.rotation
        if (!r || r.beta == null || r.gamma == null) return
        if (!base) base = { b: r.beta, g: r.gamma }
        base.b += (r.beta - base.b) * 0.004
        base.g += (r.gamma - base.g) * 0.004
        const tx = clamp((r.gamma - base.g) / 0.6, -1, 1)
        const ty = clamp((r.beta - base.b) / 0.6, -1, 1)
        sx += (tx - sx) * 0.15
        sy += (ty - sy) * 0.15
        if (engineRef.current) engineRef.current.setTilt(sx * 0.5, sy * 0.5)
      })
    } catch {
      // no motion sensors (simulator): the camera just drifts on its own
    }
    return () => {
      if (sub) sub.remove()
    }
  }, [engineRef])
}
