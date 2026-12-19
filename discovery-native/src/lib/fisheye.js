import { FISHEYE } from '../config.js'

// The explore grid's fisheye, in tile units (1 = one flat tile from the centre). A cover d
// tiles out is drawn at fishScale(d) and placed at fishRadius(d) along its ray. The radius is
// the integral of a scale curve, so spacing shrinks smoothly outward with the covers.
// `falloff` is how many tiles out covers stay big; `min` is the far-away scale.

export function fishScale(d, falloff, min) {
  'worklet'
  const t = d / falloff
  return min + (1 - min) / (1 + t * t)
}

export function fishRadius(d, falloff, min) {
  'worklet'
  return min * d + (1 - min) * falloff * Math.atan(d / falloff)
}

// fishRadius(d) / d: multiply a flat offset by this to get its on-screen offset.
export function fishFactor(d, falloff, min) {
  'worklet'
  return d > 1e-9 ? fishRadius(d, falloff, min) / d : 1
}

// The d whose fishRadius is r (the radius grows at least `min` per tile, so d <= r / min).
export function fishInverse(r, falloff, min) {
  'worklet'
  let lo = 0
  let hi = r / min
  for (let i = 0; i < 48; i++) {
    const m = (lo + hi) / 2
    if (fishRadius(m, falloff, min) < r) lo = m
    else hi = m
  }
  return (lo + hi) / 2
}

// The scale floor for positions: covers may shrink to `smallest`, but the spacing between
// them stops shrinking at FISHEYE.spacingFloor.
export function spacingMin(smallest) {
  'worklet'
  return Math.max(smallest, FISHEYE.spacingFloor)
}
