import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dragPose, menuLayout, mixPose, poseFor, shouldCommit } from './layout.js'

const PHONES = {
  'iPhone 17 Pro': { width: 402, height: 874, insets: { top: 62, bottom: 34, left: 0, right: 0 } },
  'iPhone 16': { width: 393, height: 852, insets: { top: 59, bottom: 34, left: 0, right: 0 } },
  'iPhone 17 Pro Max': { width: 440, height: 956, insets: { top: 62, bottom: 34, left: 0, right: 0 } },
  'iPhone 13 mini': { width: 375, height: 812, insets: { top: 50, bottom: 34, left: 0, right: 0 } },
  'iPhone SE': { width: 375, height: 667, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
}

for (const [name, win] of Object.entries(PHONES)) {
  test(`${name}: the card keeps the screen's aspect and everything fits`, () => {
    const L = menuLayout(win)
    assert.ok(Math.abs(L.cardH / L.cardW - win.height / win.width) < 0.01)
    const captionBottom = L.captionTop + 24 + 2 + 20
    assert.ok(captionBottom <= win.height - Math.max(win.insets.bottom, 16), `caption ends at ${captionBottom}`)
    assert.ok(L.cardW <= win.width * 0.76 + 0.5)
    // Neighbours peek in on both sides.
    assert.ok(L.cardLeft - L.gap > 20, `peek ${L.cardLeft - L.gap}`)
  })
}

test('the card pose lays the full window exactly over the card', () => {
  const W = 402
  const H = 874
  const rect = { x: 57, y: 132, w: 288, h: 626 }
  const p = poseFor(rect, W, H)
  // Scaling a full-window view by s about its centre, then translating it,
  // lands its edges on the card's.
  const left = W / 2 + p.x - (W * p.s) / 2
  const topEdge = H / 2 + p.y - (H * p.s) / 2
  assert.ok(Math.abs(left - rect.x) < 1e-9)
  assert.ok(Math.abs(topEdge - rect.y) < 0.5)
  assert.ok(Math.abs(W * p.s - rect.w) < 1e-9)
})

test('mixPose interpolates and the drag pose shrinks with distance', () => {
  const a = { s: 0.7, x: 10, y: 20 }
  const b = { s: 1, x: 0, y: 0 }
  assert.deepEqual(mixPose(a, b, 0), a)
  assert.deepEqual(mixPose(a, b, 1), b)
  assert.equal(dragPose(0, 0, 402).s, 1)
  assert.ok(dragPose(200, 0, 402).s < dragPose(100, 0, 402).s)
  assert.ok(dragPose(400, 0, 402).s >= 0.86 - 1e-9)
  assert.equal(dragPose(-30, 0, 402).x, 0)
})

test('a short slow drag springs home; far or fast commits', () => {
  assert.equal(shouldCommit(60, 100, 402), false)
  assert.equal(shouldCommit(130, 0, 402), true)
  assert.equal(shouldCommit(40, 800, 402), true)
})
