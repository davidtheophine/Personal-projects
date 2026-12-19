// The phone's compass, as the heading the needle is drawn against: where the screen's top edge
// points once the screen is laid flat, in degrees clockwise from north (heading.js says why).
//
// Two kinds of source, combined (heading.js createHeadingFusion):
//   - the gyro's turn (useMotion's pose.turn): instant and exact, but it knows nothing of north.
//     It carries the heading through every turn of the phone, on the spot or in your hand.
//   - the compass, for north, best first:
//       1. CoreLocation, through expo-location's watchHeadingAsync: trueHeading when it is >= 0
//          (it is -1 until CoreLocation knows where you are), else magHeading + the declination.
//       2. CoreMotion's attitude (DeviceMotion, magnetic north + the declination), for as long as
//          1 isn't there: location not answered yet, denied, or the heading stream restarting.
//     It corrects the gyro gently while the phone is still, and hardly at all mid-turn (it lags
//     turns). Without the gyro it is used alone, low-passed (tau 0.12 s), as before.
//
// Rates. The GL loop calls sample() once per frame: { heading, turn }, exact at that instant, no
// re-render; `turn` is the gyro turn that heading is built on, which the needle is carried by
// (format.js turnCarry). read() is the heading alone. ref.current and subscribe(fn) refresh
// ~30 Hz; React state follows at most 30 times a second and only when the heading moves 0.2°.
//
// Gravity and the gyro come from `motion` (useMotion's ref) or, if that isn't passed, from
// whichever useMotion is mounted (sharedPose.js). Without any, the compass is used as reported.
import { declination } from './declination'
import { sharedPlace } from './sharedPlace'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'
import * as Location from 'expo-location'
import { createHeadingFusion, screenAzimuth } from './heading.js'
import { requestLocationPermission } from './locationPermission.js'
import { sharedPose } from './sharedPose.js'

const TICK_MS = 33
const STATE_EVERY_S = 1 / 30
const STATE_STEP_DEG = 0.2
// CoreLocation reports a heading failure under strong magnetic interference "and keeps trying"
// (Apple), but expo-location ends the stream on any error: start a new one after this, doubling
// up to RETRY_MAX_MS while it keeps failing. A phone with no compass (the Simulator) fails the
// same way, with the same words, before it ever gives a reading: after RETRY_BLIND tries without
// one, stop.
const RETRY_MS = 1000
const RETRY_MAX_MS = 8000
const RETRY_BLIND = 4
const NONE = Object.freeze({ heading: null, accuracy: null, source: 'none' })
const UNSHOWN = Object.freeze({ t: -Infinity, heading: null, source: 'none', accuracy: null })
const NO_SAMPLE = Object.freeze({ heading: null, turn: null })
// expo-location on Android reports SensorManager.getOrientation's azimuth: the top edge
// projected flat. iOS reports CLHeading, already the top edge laid flat (heading.js, 'swing').
const LOCATION_MODEL = Platform.OS === 'android' ? 'projection' : 'swing'

const clock = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000
const wrap180 = (d) => {
  const a = ((d % 360) + 360) % 360
  return a > 180 ? a - 360 : a
}
const SOURCE_WORDS = {
  true: 'true north (CoreLocation)',
  magnetic: 'magnetic north, no declination yet',
  'magnetic+declination': 'magnetic north + the declination',
  none: 'none',
}

/**
 * @returns {{
 *   heading: number | null,   // the screen's top edge laid flat, deg clockwise from north (true when source is 'true')
 *   accuracy: number | null,  // expo-location's calibration level: 3 good (<= 20°), 2, 1, 0 bad (> 50°)
 *   source: 'true' | 'magnetic' | 'magnetic+declination' | 'none',
 *   ref: { current: null | { heading, turn, raw, accuracy, source, from: 'location' | 'motion', t } },
 *   read: (tSeconds?) => number | null,   // the heading now; call it per frame
 *   sample: (tSeconds?) => { heading: number | null, turn: number | null },  // the heading and the gyro turn it's built on
 *   subscribe: (fn) => () => void,
 * }}
 */
export function useHeading({ enabled = true, motion } = {}) {
  const [state, setState] = useState(NONE)
  const ref = useRef(null)
  const core = useRef(null)
  if (!core.current) {
    core.current = {
      fusion: createHeadingFusion(),
      listeners: new Set(),
      raw: null, // the last CoreLocation reading
      motion: null,
      active: false,
      shown: UNSHOWN,
      loggedSource: null,
      loggedApartAt: -Infinity,
    }
  }

  // The freshest compass reading, gyro turn and gravity -> the heading at time t.
  const compute = useCallback((t, notify) => {
    const c = core.current
    if (!c.active) return null
    const pose = (c.motion ?? sharedPose).current
    let raw = null
    let source = 'none'
    let accuracy = null
    let from = null
    let model = 'swing'
    if (c.raw) {
      ;({ value: raw, source, accuracy } = c.raw)
      from = 'location'
      model = LOCATION_MODEL
    } else if (Number.isFinite(pose?.magHeading)) {
      raw = pose.magHeading
      source = 'magnetic'
      from = 'motion'
    }
    // magnetic -> true: bar bearings are true, and iOS rarely gives trueHeading here (it needs
    // location updates on the heading's own CLLocationManager; expo-location's has none)
    if (raw != null && source === 'magnetic') {
      const place = sharedPlace.current
      if (place) {
        const key = `${place.lat.toFixed(1)},${place.lon.toFixed(1)}`
        if (c.declKey !== key) {
          c.declKey = key
          c.decl = declination(place.lat, place.lon)
        }
        raw = raw + c.decl
        source = 'magnetic+declination'
      }
    }
    // null: this pose can't be trusted (screen facing well down): the gyro carries on alone
    const absolute = raw == null ? null : screenAzimuth({ heading: raw, gravity: pose?.gravity, model })
    const r = pose?.rotationRate
    const spin = r ? Math.hypot(r[0], r[1], r[2]) : 0
    const turn = Number.isFinite(pose?.turn) ? pose.turn : null
    const heading = c.fusion.update({ t, turn, absolute, spin })
    if (heading == null) return null
    const snap = { heading, turn: c.fusion.turn, raw, accuracy, source, from, t }
    ref.current = snap
    if (notify) {
      if (__DEV__) {
        // what the needle is going on, in Metro: the source when it changes, and the compass and
        // the gyro disagreeing while the phone is still (interference, or a compass catching up)
        if (source !== c.loggedSource) {
          c.loggedSource = source
          console.log(`[beer] heading: ${SOURCE_WORDS[source] ?? source}${c.fusion.turn != null ? ', turns from the gyro' : ', no gyro'}`)
        }
        const apart = absolute == null ? 0 : Math.abs(wrap180(absolute - heading))
        if (apart > 15 && spin < 0.1 && t - c.loggedApartAt > 3) {
          c.loggedApartAt = t
          console.log(`[beer] heading: the compass is ${Math.round(apart)}° from the gyro's heading; easing over (accuracy ${accuracy ?? 'n/a'})`)
        }
      }
      for (const fn of c.listeners) fn(snap)
    }
    return heading
  }, [])

  const publish = useCallback(() => {
    const c = core.current
    const snap = ref.current
    if (!snap) return
    const shown = c.shown
    const meta = snap.source !== shown.source || snap.accuracy !== shown.accuracy
    const moved = shown.heading == null || Math.abs(wrap180(snap.heading - shown.heading)) >= STATE_STEP_DEG
    if (meta || (moved && snap.t - shown.t >= STATE_EVERY_S)) {
      c.shown = { t: snap.t, heading: snap.heading, source: snap.source, accuracy: snap.accuracy }
      setState({ heading: Math.round(snap.heading * 10) / 10, accuracy: snap.accuracy, source: snap.source })
    }
  }, [])

  useEffect(() => {
    const c = core.current
    c.motion = motion ?? null
    // The web has no compass here (expo-location's watchDeviceHeading only warns) and no
    // attitude either: the app simulates the heading there.
    if (!enabled || Platform.OS === 'web') return undefined
    c.active = true
    let alive = true
    let sub = null
    let retry = 0
    let wait = RETRY_MS
    let heard = false // a reading has come in since the activity started
    let blind = 0 // streams that ended without one
    const step = () => {
      if (!alive) return
      compute(clock(), true)
      publish()
    }
    const timer = setInterval(step, TICK_MS)

    const onHeading = (h) => {
      if (!alive) return
      const isTrue = typeof h?.trueHeading === 'number' && h.trueHeading >= 0
      const value = isTrue ? h.trueHeading : h?.magHeading
      if (!(typeof value === 'number' && value >= 0)) return
      c.raw = { value, source: isTrue ? 'true' : 'magnetic', accuracy: Number.isFinite(h.accuracy) ? h.accuracy : null }
      if (__DEV__ && heard && wait > RETRY_MS) console.log('[beer] heading: CoreLocation is back')
      heard = true
      wait = RETRY_MS // it works again
      step()
    }
    const watch = async () => {
      if (!alive) return
      let s = null
      let ended = false
      const onEnded = (reason) => {
        // the stream died (CoreLocation's heading failure, usually magnetic interference):
        // CoreMotion's heading carries on, and a new stream starts shortly
        c.raw = null
        if (ended) return
        ended = true
        if (s) s.remove() // stops the dead manager's heading updates
        if (sub === s) sub = null
        if (!alive) return
        if (!heard && ++blind >= RETRY_BLIND) {
          if (__DEV__) console.log(`[beer] heading: no compass here (${reason}); CoreMotion only`)
          return
        }
        if (__DEV__ && wait === RETRY_MS) console.log(`[beer] heading: CoreLocation's stream ended (${reason}); CoreMotion meanwhile, retrying`)
        retry = setTimeout(watch, wait)
        wait = Math.min(RETRY_MAX_MS, wait * 2)
      }
      try {
        s = await Location.watchHeadingAsync(onHeading, onEnded)
      } catch {
        return // no compass (the Simulator): CoreMotion, if there is any, carries on
      }
      if (!alive || ended) s.remove()
      else sub = s
    }

    ;(async () => {
      // SDK 57/58's watchDeviceHeading throws without foreground permission, so wait for it;
      // the request is shared with useNearbyBars (locationPermission.js), so there's no race.
      const granted = await requestLocationPermission()
      if (!alive || !granted) return // CoreMotion's magnetic heading carries on
      await watch()
    })()

    return () => {
      alive = false
      c.active = false
      clearInterval(timer)
      clearTimeout(retry)
      sub?.remove()
      c.raw = null
      c.fusion.reset()
      c.shown = UNSHOWN
      c.loggedSource = null
      ref.current = null
      setState(NONE)
    }
  }, [enabled, motion, compute, publish])

  const read = useCallback((t) => compute(Number.isFinite(t) ? t : clock(), false), [compute])
  const sample = useCallback(
    (t) => {
      const heading = compute(Number.isFinite(t) ? t : clock(), false)
      return heading == null ? NO_SAMPLE : { heading, turn: core.current.fusion.turn }
    },
    [compute],
  )
  const subscribe = useCallback((fn) => {
    const c = core.current
    c.listeners.add(fn)
    return () => c.listeners.delete(fn)
  }, [])

  return { ...state, ref, read, sample, subscribe }
}
