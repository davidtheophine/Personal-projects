// The Control Center's one progress value, p: 0 closed, 1 open, a little past 1 while it's
// stretched. Both pans (pull down on the home screen, push up on the Control Center) and every
// programmatic open/close go through these worklets, so they all feel the same.
import { withSpring, withTiming } from 'react-native-reanimated'
import { clamp, project, rubberband } from './motion'
import { CC_CLOSE_SPRING, CC_OPEN_SPRING, CC_PULL, CC_REDUCED_MS, CC_REVEAL } from './config'
import { STAGE } from './islandGeometry'

// Finger → progress. Below 0 it stops; past 1 it stretches with rubber-band resistance.
export function pullProgress(raw, reduced) {
  'worklet'
  if (raw <= 0) return 0
  if (raw <= 1) return raw
  if (reduced) return 1
  return 1 + rubberband((raw - 1) * CC_PULL.distance, STAGE.height) / CC_PULL.distance
}

// Release: does the flick's projected rest point carry it open?
export function releaseOpens(p, velocityY) {
  'worklet'
  const projected = p + project(velocityY, CC_PULL.deceleration) / CC_PULL.distance
  return projected > CC_PULL.commit
}

// The settle, carrying the finger's velocity (points/s) into the spring.
export function settle(open, velocityY, reduced) {
  'worklet'
  const target = open ? 1 : 0
  if (reduced) return withTiming(target, { duration: CC_REDUCED_MS })
  const velocity = velocityY / CC_PULL.distance
  if (open) {
    return withSpring(1, {
      duration: CC_OPEN_SPRING.duration,
      dampingRatio: CC_OPEN_SPRING.dampingRatio,
      velocity,
    })
  }
  return withSpring(0, {
    duration: CC_CLOSE_SPRING.duration,
    dampingRatio: CC_CLOSE_SPRING.dampingRatio,
    overshootClamping: CC_CLOSE_SPRING.overshootClamping,
    velocity,
  })
}

// One element's reveal at progress p. `row` is its grid row (-1 for the top strip; fractions are
// fine); `cy` its centre's distance from the top of the screen, for the stretch past p = 1.
// Rows arrive in a waterfall from the top: each starts a little later, falls a little further,
// fades in early (so it is opaque well before the glass may switch on) and scales up into place.
export function reveal(p, row, cy) {
  'worklet'
  const R = CC_REVEAL
  const lag = (row + 1) * R.rowLag
  const span = 1 - 6 * R.rowLag
  const q = clamp((p - lag) / span, 0, 1)
  const inv = 1 - q
  const e = 1 - inv * inv * inv
  const over = Math.max(0, p - 1)
  const fall = R.rise + Math.max(0, row) * R.riseRow
  return {
    opacity: clamp(q / R.fadeSpan, 0, 1),
    transform: [{ translateY: -(1 - e) * fall + over * R.stretch * cy }, { scale: R.scaleFrom + (1 - R.scaleFrom) * e }],
  }
}
