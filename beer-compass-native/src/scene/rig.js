// Camera framing. The bottle lies on its side, so on a portrait phone it's the WIDTH that
// constrains the shot — and portrait width is narrow, so a naive distance crops the neck.
// Both apps therefore derive the distance from the viewport rather than hardcoding it.
import { CAMERA } from './config.js'

/** Distance at which `span` world units fit across the narrower axis of the frame. */
export function fitDistance(span, fovDeg, aspect) {
  const halfFov = (fovDeg * Math.PI) / 360
  const vertical = span / (2 * Math.tan(halfFov))
  // in portrait the horizontal field is the vertical field times the aspect
  return aspect < 1 ? vertical / aspect : vertical
}

/**
 * Distance that fits the bottle at a given spin angle.
 *
 * Fitting to the width alone (so it can never clip when the needle swings east) leaves the
 * bottle less than half the height of a portrait screen when it points north. Fitting its
 * actual footprint keeps it filling the frame at every angle. The camera does ease in and
 * out as the needle swings, but headings change slowly enough that it reads as intentional.
 *
 * The bottle is a rectangle, not a line: at 45 degrees its own diameter adds as much to the
 * on-screen width as a good chunk of its length does, so both terms have to be in the
 * projection or the base clips off the edge diagonally.
 *
 * @param angleRad  spin angle, 0 = neck pointing up the screen
 */
export function fitDistanceForAngle(angleRad, length, width, fovDeg, aspect, margin = 1.07) {
  const halfFov = Math.tan((fovDeg * Math.PI) / 360)
  const sin = Math.abs(Math.sin(angleRad))
  const cos = Math.abs(Math.cos(angleRad))
  // screen-space bounding box of a rotated rectangle
  const needX = (length * sin + width * cos) * margin
  const needY = (length * cos + width * sin) * margin
  return Math.max(needY / (2 * halfFov), needX / (2 * halfFov * aspect))
}

/**
 * Distance for a given dive progress: the fitted framing at 0, right up against the glass
 * at 1. Eased so the plunge accelerates rather than creeping in linearly.
 */
export function zoomDistance(zoom, fitted) {
  const t = zoom * zoom * (3 - 2 * zoom)
  return fitted + (CAMERA.insideDistance - fitted) * t
}
