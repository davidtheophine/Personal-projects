// The shelf as a cylinder, for the moment it turns from one category to the next. At rest the shelf
// is exactly as lib/shelf.js lays it. Turning to another category, every envelope, the one in focus
// too, tips into the stack the shelves already are (each hinged at its top, its face turned down,
// like files in a cabinet). The view eases out a little, the stack's spine bends round a gentle
// drum so its top and foot curve away, and the whole stack turns to the next category's envelopes
// (each category is one run of them, in its own colour) before the one arriving tips back up into
// focus. (David: not the flat drum: "they all become like the stacks at the top and the bottom.
// The focus one also turns … inwards … a stack of envelopes … that rotates", only "a little bit
// zoomed out".) Pure worklets: render/scene.js draws with them, and Node tests them.

function smooth01(x) {
  'worklet'
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** How far a zoom of z (0 … 1) is toward the stack: eased, so it leaves the shelf and lands softly. */
export function drumBlend(z) {
  'worklet'
  return smooth01(z)
}

/** The view's scale at a zoom of z: 1 at rest, `smallest` all the way out. */
export function drumScale(z, smallest) {
  'worklet'
  return 1 - (1 - smallest) * smooth01(z)
}

/**
 * A card d places from the middle of the stack (fractional while it turns) as a piece for
 * homography.js: hinged at its top edge (y0, z0), turned back by the shelf's own angle so its face
 * looks down, as every shelved card's does. The stack is the shelves closed up round the middle, a
 * card every `stack.gap` pt on screen, pushed `p.depth` into the page; its spine is then bent round
 * a drum `stack.radius` behind the screen, so the stack's top and foot curve away from you. Each
 * card is seen from the shelves' eyes, eased from the top shelf's to the bottom one's across the
 * middle, so a card turning through it never jumps. frame, p: lib/shelf.js phoneShelf's.
 */
export function stackPose(d, extent, frame, p, stack) {
  'worklet'
  const P = p.perspective
  const rad = (p.angle * Math.PI) / 180
  const top = frame.centre - frame.reach
  const foot = frame.centre + frame.reach + p.roomBottom * (p.eyeDrop ?? 1)
  const eyeY = top + (foot - top) * smooth01((d + 1.2) / 2.4)
  // its top edge on screen: a gap a place, the stack centred on the middle of the screen
  const bodySeen = extent * Math.cos(rad) * (P / (P + p.depth + extent * Math.sin(rad)))
  const seen = d * stack.gap - bodySeen / 2
  const push = p.depth
  const hingeY = eyeY + ((frame.centre + seen - eyeY) * (P + push)) / P
  // the spine round the drum
  const R = stack.radius
  const r = R - push
  const a = (hingeY - frame.centre) / R
  return {
    y0: frame.centre + r * Math.sin(a),
    z0: r * Math.cos(a) - R,
    theta: -rad,
    eyeY,
    place: Math.abs(d),
    side: d < 0 ? -1 : d > 0 ? 1 : 0,
    opacity: 1 - smooth01((Math.abs(d) - stack.visible) / 1.2),
  }
}

/** How many places from the middle the stack shows a card at all. */
export function stackReach(stack) {
  'worklet'
  return stack.visible + 1.2
}

/**
 * The shelf's pose `a` and the stack's `b` for the same card, blended by w (0: a exactly, 1: b
 * exactly) about the card's middle, so it turns about its own centre on the way (the one in focus
 * tipping back into the stack, the shelved ones closing up).
 */
export function blendPose(a, b, w, extent) {
  'worklet'
  if (w <= 0) return a
  if (w >= 1) return b
  const h = extent / 2
  const ay = a.y0 + h * Math.cos(a.theta)
  const az = a.z0 + h * Math.sin(a.theta)
  const by = b.y0 + h * Math.cos(b.theta)
  const bz = b.z0 + h * Math.sin(b.theta)
  const th = a.theta + (b.theta - a.theta) * w
  const my = ay + (by - ay) * w
  const mz = az + (bz - az) * w
  return {
    y0: my - h * Math.cos(th),
    z0: mz - h * Math.sin(th),
    theta: th,
    eyeY: a.eyeY + (b.eyeY - a.eyeY) * w,
    place: a.place + (b.place - a.place) * w,
    side: w < 0.5 ? a.side : b.side,
    opacity: a.opacity + (b.opacity - a.opacity) * w,
  }
}

/**
 * An envelope curling in the air as it moves: its pose `pose` (hinged at its top edge, v = 0) cut
 * into n strips along its length h, each turned a little further than the last toward its free end
 * (`amp` of the way to `bend` radians there, growing as the 1.6th power of the way along), held
 * between `lo` and `hi` so no part of it turns its back. Returns the strips, each a piece for
 * homography.js { va, vb, y0, z0, theta }, and its free end, { y, z, theta }.
 */
export function curledStrips(pose, h, amp, bend, n, lo, hi) {
  'worklet'
  const strips = new Array(n)
  let y = pose.y0
  let z = pose.z0
  let th = pose.theta
  for (let i = 0; i < n; i++) {
    const va = (i * h) / n
    const vb = ((i + 1) * h) / n
    th = Math.min(hi, Math.max(lo, pose.theta + amp * bend * Math.pow((va + vb) / 2 / h, 1.6)))
    strips[i] = { va, vb, y0: y, z0: z, theta: th }
    y += (vb - va) * Math.cos(th)
    z += (vb - va) * Math.sin(th)
  }
  return { strips, tip: { y, z, theta: th } }
}

/** How long a turn of the drum across `cards` envelopes takes, ms (config.js CYLINDER). */
export function turnMs(cards, cyl) {
  'worklet'
  return Math.min(cyl.msMax, Math.max(cyl.msMin, cyl.msBase + cyl.msPerCard * Math.abs(cards)))
}
