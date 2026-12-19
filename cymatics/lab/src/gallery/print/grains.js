// A photograph's grains, rebuilt from its mask, for the Gallery's Looks (lookPrint.js) on a
// photograph taken before photographs kept their grains (grains.bin, patterns/photo.js). Plain JS:
// it runs in the Gallery's workers and in Node.
//
//   grainsOf(mask, { count, fit, grainPx, seed }) → Float32Array: x and y per grain, plate units (y up),
//                                                   in no order (shuffled, as a sprinkle's are)
//   count     how many (the rig's: 1024², 1 << 20)
//   fit       the photograph's plate square over its frame (photo.js: a hair over 1, the face edge to edge)
//   grainPx   a grain's size in the mask's px
//
// Where the salt lies thin, its coverage says how many grains lie there: the mask's R is a grain per
// grain-sized cell, present with 1 − e^−a (a = grains per cell), and past a = 1 the salt under the top
// grains shows too (SandShade's gCover: 1 − e^(1.5 − 2.5a)), so it inverts exactly until it saturates.
// Inside a line it saturates, so the rest of the million lie there as deep as the line's pile (its
// distance in from the edge at the angle of repose, fields.pile()). The salt's plates aren't in the
// mask: every grain is rebuilt on one plate.
import { blur, fieldsOf } from './fields.js'

const SATURATED = 0.98 // coverage past this says nothing more

export function grainsOf(mask, { count = 1 << 20, fit = 1, grainPx = 1.1, seed = 1 } = {}) {
  const F = fieldsOf(mask)
  const { W, H, n } = F
  const c = blur(F.cover, W, H, 1)
  const foot = F.foot()
  const pile = F.pile()
  const cell = Math.max(0.05, grainPx * grainPx)
  const knee = 1 - Math.exp(-1)
  // grains per px: what the coverage says, then the rest of them in the piles
  const w = new Float32Array(n)
  let seen = 0
  let deep = 0
  for (let i = 0; i < n; i++) {
    const g = Math.min(SATURATED, c[i])
    const a = g <= knee ? -Math.log(1 - g) : (1.5 - Math.log(1 - g)) / 2.5
    w[i] = a / cell
    seen += w[i]
    if (foot[i]) deep += pile[i]
  }
  const k = deep > 0 ? Math.max(0, count - seen) / deep : 0
  let total = seen
  if (k > 0) {
    for (let i = 0; i < n; i++) if (foot[i]) w[i] += k * pile[i]
    total = count
  }
  const xy = new Float32Array(2 * count)
  if (!(total > 0)) return xy // no salt: every grain in the middle (none is drawn there by a look)
  // systematic resampling: count grains, evenly spaced along the weights (each px gets its share,
  // to within one grain), each at a random place in its px
  const rnd = rng(seed)
  const step = total / count
  let u = rnd() * step
  let acc = 0
  let j = 0
  for (let i = 0; i < n && j < count; i++) {
    acc += w[i]
    if (u >= acc) continue
    const x = i % W
    const y = (i - x) / W
    while (u < acc && j < count) {
      xy[2 * j] = ((x + rnd()) / W - 0.5) / fit
      xy[2 * j + 1] = (0.5 - (y + rnd()) / H) / fit
      j++
      u += step
    }
  }
  // (rounding: any left over go where the last went)
  for (; j < count; j++) {
    xy[2 * j] = xy[2 * j - 2]
    xy[2 * j + 1] = xy[2 * j - 1]
  }
  // shuffled, so one grain in so many (a look's stride) or a grain's hash never follows the rows
  for (let i = count - 1; i > 0; i--) {
    const r = Math.floor(rnd() * (i + 1))
    const ax = xy[2 * i]
    const ay = xy[2 * i + 1]
    xy[2 * i] = xy[2 * r]
    xy[2 * i + 1] = xy[2 * r + 1]
    xy[2 * r] = ax
    xy[2 * r + 1] = ay
  }
  return xy
}

// a seeded uniform 0–1 stream (xoshiro128+, its state from a splitmix-style hash of the seed)
function rng(seed) {
  let s = seed >>> 0
  const mix = () => {
    s = (s + 0x9e3779b9) >>> 0
    let z = s
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0
    return (z ^ (z >>> 16)) >>> 0
  }
  let a = mix() || 1
  let b = mix() || 2
  let c = mix() || 3
  let d = mix() || 4
  return () => {
    const r = (a + d) >>> 0
    const t = b << 9
    c ^= a
    d ^= b
    b ^= c
    a ^= d
    c ^= t
    d = (d << 11) | (d >>> 21)
    return r / 4294967296
  }
}
