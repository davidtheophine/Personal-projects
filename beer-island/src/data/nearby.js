// The pure half of useNearbyBars: ranking, the locked target, re-measuring as you walk, and
// arrival with hysteresis. No React, no Expo (nearby.test.mjs).
//
// A bar, everywhere in the app:
//   { id, name, lat, lon, distance /* m */, bearing /* deg clockwise from true north */, kind }
// `kind` ('bar' | 'pub' | 'biergarten' | 'brewery') is an extra; the first six are guaranteed.
import { bearing, distanceMetres } from './geo.js'
import { FIXTURE_BARS, FIXTURE_ORIGIN } from './fixtures.js'

export const LIMIT = 12

// Arrival: inside 25 m you're there; you only "leave" again past 40 m. The 15 m gap is wider
// than a typical GPS wobble, so standing at the door doesn't flicker arrive/depart.
export const ARRIVE_ENTER_M = 25
export const ARRIVE_EXIT_M = 40

// The fixtures are real bars around Queen & Spadina. A real position this close to them is
// used as-is in fallback mode (so David downtown still gets true distances when Overpass is
// down); anywhere further away, fallback pretends you're standing at FIXTURE_ORIGIN.
export const FIXTURE_AREA_M = 5000

/** The place with its distance and bearing from `origin` filled in. */
export function measure(place, origin) {
  return { ...place, distance: distanceMetres(origin, place), bearing: bearing(origin, place) }
}

/** Measure every place from `origin`, nearest first (ties by name), at most `limit`. */
export function rankBars(places, origin, limit = LIMIT) {
  return places
    .map((p) => measure(p, origin))
    .sort((a, b) => a.distance - b.distance || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, limit)
}

/** The nearest bar of a measured list (sorted or not), or null. */
export function nearestBar(bars) {
  if (!bars || bars.length === 0) return null
  let best = bars[0]
  for (const b of bars) if (b.distance < best.distance) best = b
  return best
}

/** Arrival with hysteresis: enter at <= 25 m, stay until > 40 m. */
export function nextArrived(wasArrived, distance, { enter = ARRIVE_ENTER_M, exit = ARRIVE_EXIT_M } = {}) {
  if (!Number.isFinite(distance)) return Boolean(wasArrived)
  return wasArrived ? distance <= exit : distance <= enter
}

/** Where to stand when showing the fixtures: the real position if it's downtown, else FIXTURE_ORIGIN. */
export function fixtureOrigin(position, { area = FIXTURE_AREA_M } = {}) {
  if (position && Number.isFinite(position.lat) && Number.isFinite(position.lon)) {
    if (distanceMetres(position, FIXTURE_ORIGIN) <= area) return { lat: position.lat, lon: position.lon }
  }
  return FIXTURE_ORIGIN
}

/** The bundled Toronto bars, ranked from `origin`. */
export function fixtureBars(origin = FIXTURE_ORIGIN, limit = LIMIT) {
  return rankBars(FIXTURE_BARS, origin, limit)
}

/**
 * A fresh session state from a bar list: the nearest bar becomes the target, and stays the
 * target (see `follow`) until the session ends.
 */
export function lockTarget(bars, origin, limit = LIMIT) {
  const ranked = rankBars(bars, origin, limit)
  const target = nearestBar(ranked)
  return {
    origin,
    bars: ranked,
    target,
    arrived: target ? nextArrived(false, target.distance) : false,
  }
}

/**
 * The user moved: re-measure the list and the SAME target from `origin` (never re-pick it
 * mid-walk), and update arrival with hysteresis.
 */
export function follow(state, origin) {
  const target = state.target ? measure(state.target, origin) : null
  return {
    origin,
    bars: rankBars(state.bars, origin, state.bars.length),
    target,
    arrived: target ? nextArrived(state.arrived, target.distance) : false,
  }
}
