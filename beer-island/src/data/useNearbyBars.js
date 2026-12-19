// Where you are, and the bar the bottle points at.
//
// While `enabled` (the beer activity is running): ask for location, get a quick fix, fetch the
// bars around it, lock the nearest as the target, then follow you as you walk, re-measuring
// that SAME target (it never swaps mid-walk) until `enabled` goes false. Anything that can't
// work falls back to the bundled Toronto fixtures, so the island always has a bar to show.
//
//   status   'idle' | 'locating' | 'loading' | 'ready' | 'fallback'
//   reason   why it's 'fallback': 'demo' | 'denied' | 'no-fix' | 'offline' | 'none-nearby'
//            (null otherwise). 'denied' covers the web without permission, 'no-fix' the
//            Simulator with no location set.
//   origin   { lat, lon } distances are measured from (in fallback: you if you're downtown,
//            else FIXTURE_ORIGIN)
//   bars     nearest first, at most 12: { id, name, lat, lon, distance, bearing, kind }
//   target   one of them, fixed for the session, distance/bearing kept current
//   arrived  within 25 m, and stays true until you're 40 m away again
import { sharedPlace } from '../sensors/sharedPlace'
import { useEffect, useState } from 'react'
import * as Location from 'expo-location'
import { requestLocationPermission } from '../sensors/locationPermission.js'
import { FIXTURE_BARS, FIXTURE_ORIGIN } from './fixtures.js'
import { fixtureOrigin, follow, lockTarget } from './nearby.js'
import { fetchNearbyBars } from './overpass.js'

const FIX_TIMEOUT_MS = 6000
// Once there's a fix this good, worse ones are ignored: a Wi-Fi-grade jump mid-walk shouldn't
// swing the needle or fake an arrival.
const MAX_ACCURACY_M = 100
const IDLE = Object.freeze({ status: 'idle', reason: null, origin: null, bars: [], target: null, arrived: false })

const toPoint = (pos) => {
  const c = pos?.coords
  if (!c || !Number.isFinite(c.latitude) || !Number.isFinite(c.longitude)) return null
  return { lat: c.latitude, lon: c.longitude, accuracy: Number.isFinite(c.accuracy) ? c.accuracy : null }
}
const latLon = (p) => ({ lat: p.lat, lon: p.lon })

export function useNearbyBars({ enabled = false, demo = false } = {}) {
  const [state, setState] = useState(IDLE)

  useEffect(() => {
    if (!enabled) {
      setState(IDLE)
      return undefined
    }
    let alive = true
    const ctrl = new AbortController()
    let watch = null
    let fixTimer = null
    let onFix = null // resolves the wait for the first fix
    let here = null // the newest trusted position
    let session = null // set once a target is locked; after that only follow() changes it

    const publish = (s) => {
      if (!alive) return
      // the heading needs to know where we are for its declination (see sensors/sharedPlace.js)
      const o = s && s.origin
      if (o && Number.isFinite(o.lat) && Number.isFinite(o.lon)) sharedPlace.current = { lat: o.lat, lon: o.lon }
      setState(s)
    }
    const fallback = (reason) => {
      if (!alive || session) return
      const origin = demo ? FIXTURE_ORIGIN : fixtureOrigin(here)
      session = { status: 'fallback', reason, ...lockTarget(FIXTURE_BARS, origin) }
      publish(session)
    }
    const onPosition = (pos) => {
      const p = toPoint(pos)
      if (!p || !alive) return
      if (here && p.accuracy != null && p.accuracy > MAX_ACCURACY_M && (here.accuracy ?? Infinity) <= MAX_ACCURACY_M) return
      here = p
      onFix?.(p)
      if (!session) return
      if (session.status === 'fallback') {
        if (demo) return
        const origin = fixtureOrigin(p)
        if (origin === FIXTURE_ORIGIN) return // nowhere near the fixtures: keep pretending
        session = { ...session, ...follow(session, origin) }
      } else {
        session = { ...session, ...follow(session, latLon(p)) }
      }
      publish(session)
    }

    ;(async () => {
      if (demo) return fallback('demo')
      publish({ ...IDLE, status: 'locating' })
      // Shared with useHeading (one request, no race: sensors/locationPermission.js).
      const granted = await requestLocationPermission()
      if (!alive) return
      if (!granted) return fallback('denied')

      // Follow the user from the moment we're allowed to. v1 checked the permission once at
      // mount, before the prompt had been answered, so on first launch its watcher never started.
      try {
        const sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 3 },
          onPosition,
        )
        if (!alive) return sub.remove()
        watch = sub
      } catch {
        // no watcher: the first fix still works, the bearing just won't follow you
      }

      // The first fix: a quick Balanced one or the watcher's, whichever lands first, within 6 s.
      const first =
        here ??
        (await new Promise((resolve) => {
          onFix = resolve
          fixTimer = setTimeout(() => resolve(null), FIX_TIMEOUT_MS)
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then(onPosition, () => {})
        }))
      clearTimeout(fixTimer)
      onFix = null
      if (!alive) return
      if (!first) return fallback('no-fix')

      const origin = latLon(first)
      publish({ ...IDLE, status: 'loading', origin })
      let bars
      try {
        ;({ bars } = await fetchNearbyBars(origin, { signal: ctrl.signal }))
      } catch (err) {
        if (!alive || err?.name === 'AbortError') return
        return fallback('offline')
      }
      if (!alive) return
      if (!bars.length) return fallback('none-nearby')
      // measured from where you are now: the watcher may have moved you during the fetch
      session = { status: 'ready', reason: null, ...lockTarget(bars, latLon(here ?? first)) }
      publish(session)
    })()

    return () => {
      alive = false
      ctrl.abort()
      clearTimeout(fixTimer)
      watch?.remove()
    }
  }, [enabled, demo])

  return state
}
