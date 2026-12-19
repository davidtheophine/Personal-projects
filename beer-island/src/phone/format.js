// Words and angles for the island. Plain JS (format.test.mjs).
import { WALK_KMH } from './config.js'

/** "260 m" under a kilometre (to the nearest 10 m, 5 m when close), else "1.2 km". */
export function distanceText(metres) {
  if (!Number.isFinite(metres) || metres < 0) return ''
  if (metres < 100) return `${Math.max(5, Math.round(metres / 5) * 5)} m`
  if (metres < 995) return `${Math.round(metres / 10) * 10} m`
  const km = metres / 1000
  return km < 9.95 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`
}

/** Whole minutes on foot at WALK_KMH, at least 1. */
export function walkMinutes(metres) {
  if (!Number.isFinite(metres) || metres < 0) return null
  return Math.max(1, Math.round(metres / ((WALK_KMH * 1000) / 60)))
}

export function walkLine(metres) {
  const d = distanceText(metres)
  const m = walkMinutes(metres)
  return d && m ? `${d} · ${m} min walk` : d
}

/** Radians folded into (-π, π]. */
export function wrapPi(rad) {
  const t = 2 * Math.PI
  const a = (((rad % t) + t) % t)
  return a > Math.PI ? a - t : a
}

/**
 * The needle's target: the bar's bearing relative to the heading (where the screen's top edge
 * points, laid flat: useHeading), radians clockwise from the screen's top edge.
 */
export function needleTarget(bearingDeg, headingDeg) {
  if (!Number.isFinite(bearingDeg)) return 0
  const h = Number.isFinite(headingDeg) ? headingDeg : 0
  return wrapPi(((bearingDeg - h) * Math.PI) / 180)
}

/**
 * How far to carry the needle across the screen (radians clockwise) when the gyro says the phone
 * turned from `prevTurn` to `nextTurn` (degrees clockwise, useHeading's `turn`): the same amount
 * the other way, the short way round, so the bottle holds its direction in the world. 0 when
 * either is unknown (no gyro, or the heading isn't built on it).
 */
export function turnCarry(prevTurn, nextTurn) {
  if (!Number.isFinite(prevTurn) || !Number.isFinite(nextTurn)) return 0
  return -wrapPi(((nextTurn - prevTurn) * Math.PI) / 180)
}
