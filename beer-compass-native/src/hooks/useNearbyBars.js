// Where you are, and what you can drink nearby.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as Location from 'expo-location'
import { fetchNearbyBars, fixtureBars } from '../data/overpass.js'
import { FIXTURE_ORIGIN } from '../data/fixtures.js'

/**
 * @param forceFixtures  skip GPS and the network entirely (simulator / demo mode)
 * @returns { origin, originRef, bars, source, status, refresh }
 *   `source` is 'overpass' | 'fixtures', so the HUD can be honest about which it's showing.
 */
export function useNearbyBars(forceFixtures = false) {
  const [origin, setOrigin] = useState(null)
  const [bars, setBars] = useState([])
  const [source, setSource] = useState(null)
  const [status, setStatus] = useState('pending')
  // the render loop reads position every frame; state is for the UI
  const originRef = useRef(null)

  const load = useCallback(
    async (signal) => {
      let point = FIXTURE_ORIGIN
      let located = false

      if (!forceFixtures) {
        try {
          const { status: perm } = await Location.requestForegroundPermissionsAsync()
          if (perm === 'granted') {
            const pos = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            })
            point = { lat: pos.coords.latitude, lon: pos.coords.longitude }
            located = true
          }
        } catch (err) {
          console.warn('[useNearbyBars] position:', err?.message)
        }
      }

      if (signal?.aborted) return
      originRef.current = point
      setOrigin(point)
      setStatus(located ? 'located' : 'fallback')

      if (forceFixtures) {
        setBars(fixtureBars(point))
        setSource('fixtures')
        return
      }

      const { bars: found, source: src } = await fetchNearbyBars(point, { signal })
      if (signal?.aborted) return
      setBars(found)
      setSource(src)
    },
    [forceFixtures],
  )

  useEffect(() => {
    const ctrl = new AbortController()
    load(ctrl.signal)
    return () => ctrl.abort()
  }, [load])

  // Keep following the user so the bearing stays honest as they walk.
  useEffect(() => {
    if (forceFixtures) return
    let sub
    let cancelled = false
    ;(async () => {
      try {
        const { status: perm } = await Location.getForegroundPermissionsAsync()
        if (perm !== 'granted' || cancelled) return
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
          (pos) => {
            originRef.current = { lat: pos.coords.latitude, lon: pos.coords.longitude }
          },
        )
      } catch {
        // a stationary origin is fine; the compass still works
      }
    })()
    return () => {
      cancelled = true
      sub?.remove()
    }
  }, [forceFixtures])

  const refresh = useCallback(() => load(), [load])

  return { origin, originRef, bars, source, status, refresh }
}
