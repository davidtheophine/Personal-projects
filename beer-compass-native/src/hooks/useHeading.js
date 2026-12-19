// The phone's compass.
//
// Heading arrives many times a second and drives a three.js render loop on the JS thread,
// so it lands in a ref, NOT in React state — re-rendering the tree at 30Hz would cost more
// than the whole 3D scene. State is only for the things that change rarely and are shown.
import { useEffect, useRef, useState } from 'react'
import * as Location from 'expo-location'

/**
 * @returns { headingRef, status, accuracy }
 *   headingRef.current  degrees clockwise from north, or null before the first reading
 *   status              'pending' | 'ok' | 'unavailable'
 *   accuracy            expo-location's 0-3 calibration level, or null
 */
export function useHeading() {
  const headingRef = useRef(null)
  const [status, setStatus] = useState('pending')
  const [accuracy, setAccuracy] = useState(null)

  useEffect(() => {
    let sub
    let cancelled = false
    let lastAccuracy = null

    ;(async () => {
      try {
        // Start watching immediately and do NOT ask for permission here.
        //
        // `magHeading` needs no permission at all — only `trueHeading` does — and asking
        // here raced the request in useNearbyBars: two concurrent
        // requestForegroundPermissionsAsync() calls, and whichever lost came back
        // not-granted, so the watcher never started. The needle sat still while the bar
        // list loaded perfectly. One request, in the hook that actually needs position.
        sub = await Location.watchHeadingAsync((h) => {
          if (cancelled) return
          // trueHeading is -1 until location permission lands; magnetic north until then
          const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading
          if (typeof deg === 'number' && deg >= 0) headingRef.current = deg
          // only re-render when the calibration bucket actually changes
          if (h.accuracy !== lastAccuracy) {
            lastAccuracy = h.accuracy
            setAccuracy(h.accuracy)
          }
        })
        if (cancelled) {
          sub?.remove()
          return
        }
        setStatus('ok')
      } catch (err) {
        console.warn('[useHeading] watchHeadingAsync failed:', err?.message)
        if (!cancelled) setStatus('unavailable')
      }
    })()

    return () => {
      cancelled = true
      sub?.remove()
    }
  }, [])

  return { headingRef, status, accuracy }
}
