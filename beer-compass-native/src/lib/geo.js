// Great-circle geometry for the compass. Pure functions, no three, no React — this is the
// part that has to be exactly right, so it's the part that gets unit tests.

const R_EARTH = 6371008.8 // mean radius, metres (IUGG)
const WALK_KMH = 5 // a relaxed walking pace

const toRad = (deg) => (deg * Math.PI) / 180
const toDeg = (rad) => (rad * 180) / Math.PI

/** @typedef {{ lat: number, lon: number }} Point */

/** Great-circle distance in metres. */
export function distanceMetres(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const la1 = toRad(a.lat)
  const la2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * Initial great-circle bearing from `a` to `b`, in degrees clockwise from true north,
 * always in [0, 360).
 */
export function bearing(a, b) {
  const la1 = toRad(a.lat)
  const la2 = toRad(b.lat)
  const dLon = toRad(b.lon - a.lon)
  const y = Math.sin(dLon) * Math.cos(la2)
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** Fold an angle in degrees into (-180, 180]. */
export function wrap180(deg) {
  const a = ((deg % 360) + 360) % 360
  return a > 180 ? a - 360 : a
}

/**
 * Signed shortest turn from one heading to another, in degrees.
 * This is what stops the bottle swinging 350 degrees the wrong way round.
 */
export function shortestDelta(from, to) {
  return wrap180(to - from)
}

/** Walking time in whole minutes, never less than 1. */
export function walkMinutes(metres) {
  return Math.max(1, Math.round((metres / (WALK_KMH * 1000)) * 60))
}

/**
 * Human-readable distance. Metres are rounded to 10 (nobody needs the last metre), and
 * anything that rounds up to a full kilometre is shown as km rather than "1000 m".
 */
export function formatDistance(metres) {
  const rounded = Math.round(metres / 10) * 10
  if (rounded < 1000) return `${rounded} m`
  return `${(metres / 1000).toFixed(1)} km`
}
