// A critically damped spring you step yourself, for a renderer whose frame loop runs on the JS
// thread (react-three-fiber's useFrame), where Reanimated's withSpring doesn't reach. With
// omega = 2 / throwSec it is the same curve as glideSpring: started at the release velocity, it
// only ever slows into its target. Exact for any frame time, so dropped frames don't change it.
//
//   const s = { x: pan, v: releaseVelocity }   // tiles, tiles/s
//   stepSpring(s, target, omega, dt)           // each frame, dt in seconds
export function stepSpring(s, target, omega, dt) {
  const x0 = s.x - target
  const c = s.v + omega * x0
  const e = Math.exp(-omega * dt)
  s.x = target + (x0 + c * dt) * e
  s.v = (c - omega * (x0 + c * dt)) * e
  return s
}

// The omega that settles a move within `seconds` (to about 0.5% of the distance), for tap-to-
// centre and the like, where Reanimated would take { duration, dampingRatio: 1 }.
export function omegaFor(seconds) {
  return 7.4 / seconds
}

// Close enough to stop: within `rest` (tiles) and nearly still.
export function springAtRest(s, target, rest) {
  return Math.abs(s.x - target) < rest && Math.abs(s.v) < rest * 10
}
