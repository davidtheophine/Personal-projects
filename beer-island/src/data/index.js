// The data layer's public API (for the app; Node and the lab import the pure modules directly).
export { useNearbyBars } from './useNearbyBars'
export { fetchNearbyBars, parseOverpass } from './overpass.js'
export { FIXTURE_BARS, FIXTURE_ORIGIN } from './fixtures.js'
export { ARRIVE_ENTER_M, ARRIVE_EXIT_M, fixtureBars } from './nearby.js'
export { bearing, distanceMetres, formatDistance, shortestDelta, walkMinutes, wrap180, wrap360 } from './geo.js'
