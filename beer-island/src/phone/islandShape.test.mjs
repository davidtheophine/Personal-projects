import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridgeGeometry, bridgePath, circleAt, neckAt } from './islandShape.js'
import { BEZEL, CIRCLE, COMPACT, DIAL, LOCK, PILL, STAGE, TOP } from './islandGeometry.js'

// on or inside the stadium (the path's numbers are rounded to 0.01 pt)
const inStadium = (p, n, tol = 0.05) => {
  const r = n.radius
  const x = Math.min(Math.max(p[0], n.left + r), n.left + n.width - r)
  return Math.hypot(p[0] - x, p[1] - (n.top + r)) <= r + tol
}

test('the circle hangs from the pill: far smaller than the reference, centred, set into its foot', () => {
  assert.equal(CIRCLE.cx, STAGE.width / 2)
  assert.ok(CIRCLE.d / STAGE.width < 0.5, `${CIRCLE.d} pt is ${Math.round((100 * CIRCLE.d) / STAGE.width)}% of the screen`)
  const foot = TOP + PILL.height
  assert.ok(CIRCLE.top < foot && CIRCLE.top > foot - 8, `its top ${CIRCLE.top} sits a few pt up into the pill's foot (${foot})`)
  assert.ok(Math.abs(CIRCLE.cy - (CIRCLE.top + CIRCLE.r)) < 1e-9)
})

test('the drop grows out of the pill: inside it at rest, the full circle when open, attached all the way', () => {
  const c0 = circleAt(0)
  assert.ok(Math.abs(c0.r - PILL.height / 2) < 1e-9)
  assert.ok(inStadium([c0.cx, c0.cy + c0.r - 0.01], neckAt(0)), 'at rest it is inside the pill')
  const c1 = circleAt(1)
  assert.ok(Math.abs(c1.r - CIRCLE.r) < 1e-9 && Math.abs(c1.cy - CIRCLE.cy) < 1e-9)
  for (let t = 0; t <= 1.08; t += 0.02) {
    const c = circleAt(t)
    assert.ok(c.cy - c.r <= TOP + PILL.height + 1e-6, `detached at t ${t.toFixed(2)}`)
  }
})

test('the necks: valid at every step and width, their arcs tangent to the pill and the circle', () => {
  for (const wide of [0, 0.5, 1]) {
    for (let t = 0.02; t <= 1.08; t += 0.02) {
      const n = neckAt(wide)
      const c = circleAt(t)
      const d = bridgePath(n, c, CIRCLE.neck)
      if (!d) continue
      assert.ok(!/NaN|Infinity/.test(d), `bad path at wide ${wide} t ${t.toFixed(2)}`)
      const g = bridgeGeometry(n, c, CIRCLE.neck)
      // the fillet meets the circle on its edge, and the pill on its outline
      assert.ok(Math.abs(Math.hypot(g.tb[0] - c.cx, g.tb[1] - c.cy) - c.r) < 0.05, `off the circle at t ${t.toFixed(2)}`)
      assert.ok(inStadium(g.te, n) || Math.abs(g.te[1] - (n.top + n.height)) < 0.05, `off the pill at t ${t.toFixed(2)}`)
      // the neck's join sits outside the circle and below the pill's middle (never above its top)
      assert.ok(g.te[1] >= n.top + n.radius - 0.05 && g.tb[1] >= n.top)
    }
  }
  // fully open from the hardware pill, both fillets are there and mirror each other
  const g = bridgeGeometry(neckAt(0), circleAt(1), CIRCLE.neck)
  assert.ok(g, 'joined when open')
  const nums = g.d.match(/-?\d+(\.\d+)?/g).map(Number)
  const half = nums.length / 2
  assert.ok(Math.abs(nums[0] + nums[half] - 2 * CIRCLE.cx) < 0.02, 'the right neck mirrors the left')
})

// every line the dial can show: distanceText's widest of each kind, and the arrival
const DIAL_LINES = ['5 m', '150 m', '990 m', '9.9 km', '12 km', 'You’re here']

test('the dial: the bottle never reaches the distance, the distance clears the compass letters', async () => {
  const { fitSize, lineBaseline, lineHalfWidth } = await import('./dialFit.js')
  const capH = (size) => 0.72 * size
  // the line's top is level, and the bottle's sweep (a circle about the centre) at most grazes it
  // (only the cap's tip, pointing straight down: David asked for the line a tad higher)
  assert.ok(DIAL.top - CIRCLE.reach >= -1, `the bottle (${CIRCLE.reach}) runs into the distance (${DIAL.top})`)
  const lettersIn = BEZEL.letterR - capH(BEZEL.letterSize) / 2
  for (const t of DIAL_LINES) {
    const size = fitSize(t, DIAL.distance)
    // a distance or "You're here": no descenders, so it ends at the baseline (S sits under it)
    const bottom = lineBaseline(size) + 0.04 * size
    assert.ok(lettersIn - bottom >= 1.5, `${t} runs into the S (${lettersIn.toFixed(1)} vs ${bottom.toFixed(1)})`)
    // its lower corners stay inside the long ticks
    const corner = Math.hypot(lineHalfWidth(t, size), lineBaseline(size))
    assert.ok(corner <= BEZEL.outer - BEZEL.majorLen - 1, `${t} reaches the ticks (${corner.toFixed(1)})`)
  }
  // the letters stay inside the rim, and N clears the pill's foot when it's at the top
  assert.ok(BEZEL.letterR + capH(BEZEL.letterSize) / 2 <= CIRCLE.r - 2)
  assert.ok(CIRCLE.top + (CIRCLE.r - BEZEL.letterR) - capH(BEZEL.letterSize) / 2 > TOP + PILL.height + 1, 'N touches the pill')
  assert.equal(DIAL.distance.weight, '400') // "less bold"
  // the ticks stay inside the rim and below the pill
  assert.ok(BEZEL.outer < CIRCLE.r && CIRCLE.top + (CIRCLE.r - BEZEL.outer) > TOP + PILL.height)
  // the bottle's framing fits the GL square
  assert.ok(CIRCLE.span < 1 && CIRCLE.gl / 2 >= CIRCLE.reach)
})

test('the dial fits every distance at full size, and the arrival nearly so', async () => {
  const { fitSize } = await import('./dialFit.js')
  for (const t of DIAL_LINES.slice(0, -1)) assert.equal(fitSize(t, DIAL.distance), DIAL.distance.size, t)
  const arrival = fitSize('You’re here', DIAL.distance)
  assert.ok(arrival >= 9.5 && arrival <= DIAL.distance.size, `You’re here at ${arrival}`)
})

test('the lock screen buttons mirror each other at the foot, inside the screen', () => {
  const b = LOCK.button
  assert.ok(b.inset - b.d / 2 > 40 && b.cy + b.d / 2 < STAGE.height - 40)
  assert.ok(b.d >= 50 && b.d <= 58)
  assert.ok(COMPACT.width <= STAGE.width)
})
