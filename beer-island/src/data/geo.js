// Great-circle geometry for the compass. Pure functions, no React, no Expo: this is the part
// that has to be exactly right, so it's the part with the most tests (geo.test.mjs).
//
// Conventions: points are { lat, lon } in degrees (WGS84); distances in metres; bearings and
// headings in degrees clockwise from TRUE north.

const R_EARTH = 6371008.8 // mean radius, metres (IUGG)
export const WALK_KMH = 5 // a relaxed walking pace

export const toRad = (deg) => (deg * Math.PI) / 180
export const toDeg = (rad) => (rad * 180) / Math.PI

/** @typedef {{ lat: number, lon: number }} Point */

/** Great-circle (haversine) distance in metres. */
export function distanceMetres(a, b) {
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const la1 = toRad(a.lat)
  const la2 = toRad(b.lat)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2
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
  return wrap360(toDeg(Math.atan2(y, x)))
}

/** Fold an angle in degrees into (-180, 180]. */
export function wrap180(deg) {
  const a = ((deg % 360) + 360) % 360
  return a > 180 ? a - 360 : a
}

/** Fold an angle in degrees into [0, 360). */
export function wrap360(deg) {
  const a = ((deg % 360) + 360) % 360
  return a === 360 ? 0 : a // -1e-15 % 360 + 360 rounds to 360
}

/**
 * Signed shortest turn from one heading to another, in degrees.
 * This is what stops the bottle swinging 350 degrees the wrong way round.
 * The needle's angle is shortestDelta(facing, target.bearing): 0 = straight ahead, + = right.
 */
export function shortestDelta(from, to) {
  return wrap180(to - from)
}

/**
 * The point `metres` away from `a` along an initial `bearingDeg` (great circle).
 * Used to build synthetic walks in tests and dev tools.
 */
export function destination(a, bearingDeg, metres) {
  const d = metres / R_EARTH
  const th = toRad(bearingDeg)
  const la1 = toRad(a.lat)
  const lo1 = toRad(a.lon)
  const la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(th))
  const lo2 =
    lo1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2))
  return { lat: toDeg(la2), lon: wrap180(toDeg(lo2)) }
}

/** Walking time in whole minutes at WALK_KMH, never less than 1. */
export function walkMinutes(metres) {
  return Math.max(1, Math.round((metres / (WALK_KMH * 1000)) * 60))
}

/**
 * Human-readable distance: "260 m" below a kilometre, "1.2 km" from there on.
 * Metres are rounded to 10 (nobody needs the last metre), and anything that rounds up to a
 * full kilometre is shown as km rather than "1000 m".
 */
export function formatDistance(metres) {
  const rounded = Math.round(metres / 10) * 10
  if (rounded < 1000) return `${rounded} m`
  return `${(metres / 1000).toFixed(1)} km`
}
