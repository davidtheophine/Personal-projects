// The fisheye, in tiles (d = an item's flat distance from the screen centre). An item d tiles
// out is drawn at fishScale(d) of the focus size and placed fishRadius(d) out along its ray.
// The radius is the integral of a scale curve, so spacing shrinks smoothly outward with the
// items and they stay evenly packed. `falloff` is how many tiles out items stay big; `min` is the
// far-away scale.

export function fishScale(d, falloff, min) {
  'worklet'
  const t = d / falloff
  return min + (1 - min) / (1 + t * t)
}

export function fishRadius(d, falloff, min) {
  'worklet'
  return min * d + (1 - min) * falloff * Math.atan(d / falloff)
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

// The scale floor for positions: items may shrink to `smallest`, but the spacing between them
// stops shrinking at `floor` (0.4 tuned well), so small outer items get air around them instead
// of crowding in.
export function spacingMin(smallest, floor) {
  'worklet'
  return Math.max(smallest, floor)
}
