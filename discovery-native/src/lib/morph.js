// The player cover's shape as it grows out of the grid (t = 0, the cover in focus: a ball, or a
// square tile whose corner radius is `startRound` of half its width) into the full art (t = 1, a
// square with `corner` radius). The size eases straight through, and the
// corners square off across the whole grow rather than in a burst: gently at both ends, where
// a spring spends most of its time, and staying round for longer the higher `squaring` is
// (0 = sooner, 1 = later). Plain circular corners, which ease all the way into a circle
// (iOS's continuous ones snap to a circle near the end, which reads as a jump). Returns the
// transform scale of the full-size view, the corner radius in that view's own units (what you
// set as borderRadius before the scale), and `round`, that radius as a fraction of half the
// cover (1 = a circle), so the glass can take the same shape.

function smoothstep(a, b, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function coverMorph(t, startSize, endSize, corner, squaring, startRound = 1) {
  'worklet'
  const scale = Math.max(0.05, (startSize + (endSize - startSize) * t) / endSize)
  const late = 0.5 * Math.pow(6, squaring) // the curve's bias: 1 = even, higher = round for longer
  const q = smoothstep(0, 1, Math.pow(Math.min(1, Math.max(0, t)), late)) // 0 = the grid's shape, 1 = square
  const drawn = scale * endSize
  const from = (startRound * drawn) / 2
  const drawnRadius = from + (corner - from) * q
  return { scale, radius: drawnRadius / scale, round: drawnRadius / (drawn / 2) }
}

// Where the glass is gone on the way into the player: a little past half way by default,
// later the higher `squaring` is.
export function glassGoneAt(squaring) {
  'worklet'
  return 0.2 + 0.6 * squaring
}

// How much glass the cover has on its way into the player (see glassBall.sksl.js): the full
// ball it starts as at t = 0, thinning as it grows. The glass takes the cover's shape as it
// squares off, so it thins while the corners square without ever showing a seam. Closing runs
// it backwards: the art rounds and the glass swells in as it does, landing as the ball.
export function glassAmount(t, squaring) {
  'worklet'
  return 1 - smoothstep(0, glassGoneAt(squaring), t)
}
