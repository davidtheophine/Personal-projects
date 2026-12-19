import { useEffect, useRef } from 'react'
import { withSpring } from 'react-native-reanimated'
import { needleTarget, walkLine } from './format'
import { arrivedAt, freezeOrder, pagesFrom } from './pages'
import { ARRIVE_EXIT_METERS, ARRIVE_METERS, COMPACT_TURN_SPRING, FALLBACK_BAR, MAX_PAGES } from './config'

// The beer activity's link to the sensors (src/sensors/) and the bar data (src/data/), which
// other people own. Each hook is required in a try, so a module that isn't there yet (or fails
// to load) falls back to a fixed Toronto bar north-east of you and no compass. Metro treats a
// require inside try/catch as optional, so a missing file doesn't break the bundle.
//
// Renders nothing. It re-renders at sensor rate, so it lives on its own, writing into refs the
// GL loop reads every frame and into the compact glyph's shared value; React state upstream
// changes only when the words on the island would.

const hook = (mod, name) => {
  if (!mod) return null
  if (typeof mod[name] === 'function') return mod[name]
  if (mod.default && typeof mod.default === 'function' && mod.default.name === name) return mod.default
  if (mod.default && typeof mod.default[name] === 'function') return mod.default[name]
  return null
}

let useHeadingImpl = null
let useMotionImpl = null
let useNearbyBarsImpl = null
// No file extensions: Metro then picks useMotion.web.js on the web.
try {
  const m = require('../sensors')
  useHeadingImpl = hook(m, 'useHeading')
  useMotionImpl = hook(m, 'useMotion')
} catch {}
try {
  useNearbyBarsImpl = hook(require('../data'), 'useNearbyBars')
} catch {}

export const SOURCES = {
  heading: !!useHeadingImpl,
  motion: !!useMotionImpl,
  bars: !!useNearbyBarsImpl,
}
if (__DEV__) console.log('[beer] sources', JSON.stringify(SOURCES))

const NO_HEADING = { heading: null, accuracy: null, source: 'none' }
const useNoHeading = () => NO_HEADING
const NO_MOTION = { current: null }
const useNoMotion = () => NO_MOTION
const FALLBACK_STATE = { status: 'fallback', reason: 'offline', origin: null, bars: [FALLBACK_BAR], target: FALLBACK_BAR, arrived: false }
const useFallbackBars = () => FALLBACK_STATE

const useHeadingSafe = useHeadingImpl ?? useNoHeading
const useMotionSafe = useMotionImpl ?? useNoMotion
const useBarsSafe = useNearbyBarsImpl ?? useFallbackBars

// nav: { bearing, heading, sampleHeading, sim, dir, arrived, frame() } — read by the GL loop every
// frame (sampleHeading is useHeading's per-frame sample(): the heading and the gyro turn it's built
// on, exact, no re-render). nav.frame() also turns the circle's compass card, in step with the
// bottle (Phone.jsx).
// pose: { motion } — useMotion's ref, read through pose.current (see Phone.jsx).
// page: which of the nearby bars the island shows (0 the nearest; Phone's pager). The page order
// is frozen when the target locks, so the pages don't reshuffle as you walk.
export default function ActivityBridge({ enabled, demo, nav, pose, turn, reduced, page = 0, onInfo }) {
  // useMotion publishes its pose (sharedPose.js), which is where useHeading reads gravity from
  const motion = useMotionSafe({ enabled })
  const heading = useHeadingSafe({ enabled })
  const bars = useBarsSafe({ enabled, demo })

  pose.motion = motion

  const locked = bars && bars.target
  // the pages: frozen at the first list this activation gets (nearest first, the target first)
  const order = useRef(null)
  if (!enabled) order.current = null
  const list = bars && bars.bars && bars.bars.length ? bars.bars : locked ? [locked] : []
  if (!order.current && locked && list.length) order.current = freezeOrder(list, MAX_PAGES)
  const pages = order.current ? pagesFrom(order.current, list) : []
  const target = pages.length ? pages[Math.min(Math.max(0, page), pages.length - 1)] : locked

  const h = heading && Number.isFinite(heading.heading) ? heading.heading : null
  const n = nav.current
  n.heading = h
  n.sampleHeading = heading && typeof heading.sample === 'function' ? heading.sample : null
  if (target && Number.isFinite(target.bearing)) n.bearing = target.bearing
  // arrival at the picked bar, with hysteresis (in at 25 m, out past 40 m); a new page starts out
  const arrival = useRef({ id: null, arrived: false })
  const was = arrival.current.id === (target && target.id) ? arrival.current.arrived : false
  const arrived = !!(target && arrivedAt(was, target.distance, ARRIVE_METERS, ARRIVE_EXIT_METERS))
  arrival.current = { id: target ? target.id : null, arrived }

  // the compact glyph: turn the short way, and only when it moved a visible amount
  const lastTurn = useRef(null)
  const angle = needleTarget(n.dir ?? n.bearing, n.dir != null ? 0 : (h ?? n.sim))
  useEffect(() => {
    if (lastTurn.current != null && Math.abs(angle - lastTurn.current) < 0.012) return
    lastTurn.current = angle
    const cur = turn.get()
    const d = ((((angle - cur) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI
    turn.set(reduced ? cur + d : withSpring(cur + d, COMPACT_TURN_SPRING))
  }, [angle, reduced, turn])

  // the words: only when they'd change
  const name = target ? target.name : null
  const distance = target && Number.isFinite(target.distance) ? Math.round(target.distance) : null
  // status: 'idle' | 'locating' | 'loading' | 'ready' | 'fallback' (+ reason: why it fell back)
  const status = bars ? bars.status : 'fallback'
  const reason = bars ? bars.reason ?? null : null
  // which bars these are, in Metro: live from OpenStreetMap, or the bundled Toronto ones
  useEffect(() => {
    if (!__DEV__ || status === 'idle' || status === 'locating' || status === 'loading') return
    const what = status === 'ready' ? 'live, from OpenStreetMap' : `the bundled Toronto bars (${reason ?? 'no data'})`
    console.log(`[beer] bars: ${what}${name ? `; pointing at ${name}, ${distance} m` : ''}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per answer, not per step walked
  }, [status, reason, name])
  // every page's words, so the island can lay out the next one before it slides in
  // (as a string, so the effect only fires when a word changes)
  const words = JSON.stringify(pages.map((b) => [b.name, walkLine(b.distance)]))
  useEffect(() => {
    const all = JSON.parse(words).map(([title, subtitle]) => ({ title, subtitle }))
    onInfo({ name, distance, arrived, status, reason, pages: all })
  }, [name, distance, arrived, status, reason, words, onInfo])

  return null
}
