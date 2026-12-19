import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeBoard, nearestCell } from './lattice.js'
import { LOOK, itemLayout, settleZoom, stretchZoom, unprojectTap, unstretchZoom } from './layout.js'

const board = makeBoard(16, 18)
const view = { cx: 201, cy: 437 } // iPhone 17 Pro in points
const DONE = 1.35 // the intro finished

test('the item in focus sits dead centre, on top, at the focus size, with its shadow', () => {
  const g = itemLayout(5, 4, 5, 4 * Math.sqrt(3) / 2, board, view, LOOK, 1, DONE)
  assert.ok(Math.abs(g.x - view.cx) < 1e-9 && Math.abs(g.y - view.cy) < 1e-9)
  assert.ok(Math.abs(g.size - LOOK.focus) < 1e-9)
  assert.equal(g.focus, true)
  assert.ok(Math.abs(g.shadow - 1) < 1e-9)
})

test('items get smaller ring by ring away from the centre', () => {
  const sizes = [0, 1, 2, 3].map((c) => itemLayout(c, 0, 0, 0, board, view, LOOK, 1, DONE)).filter(Boolean).map((g) => g.size)
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] < sizes[i - 1], JSON.stringify(sizes))
})

test('items off screen are not drawn, and toward the corners they shrink and fade', () => {
  assert.equal(itemLayout(8, 9, 0, 0, board, view, LOOK, 1, DONE), null)
  const side = itemLayout(0, 4, 0, 0, board, view, LOOK, 1, DONE) // straight down
  const corner = itemLayout(2, 4, 0, 0, board, view, LOOK, 1, DONE) // down and out
  if (corner) assert.ok(corner.opacity < side.opacity)
})

test('a tap where an item is drawn finds that item, at any zoom', () => {
  for (const zoom of [0.6, 1, 1.8]) {
    for (let row = -4; row <= 4; row++) {
      for (let col = -3; col <= 3; col++) {
        const g = itemLayout(col, row, 0.3, 0.2, board, view, LOOK, zoom, DONE)
        if (!g || g.size < 20) continue
        const [dx, dy] = unprojectTap(g.x - view.cx, g.y - view.cy, LOOK, zoom)
        const c = nearestCell(0.3 + dx, 0.2 + dy)
        assert.deepEqual(c, { col, row }, `zoom ${zoom}, cell ${col},${row}`)
      }
    }
  }
})

test('before the intro nothing shows; it reveals from the centre outward', () => {
  assert.equal(itemLayout(0, 0, 0, 0, board, view, LOOK, 1, 0), null)
  const centre = itemLayout(0, 0, 0, 0, board, view, LOOK, 1, 0.3)
  const out = itemLayout(0, 4, 0, 0, board, view, LOOK, 1, 0.3)
  assert.ok(centre && centre.opacity > 0)
  assert.ok(!out || out.opacity < centre.opacity)
})

test('a pinch stretches with resistance past either end, picks up mid-spring, and settles on 1× near it', () => {
  const [min, max, over] = [0.6, 2, 0.35]
  assert.equal(stretchZoom(1.4, min, max, over), 1.4)
  const past = stretchZoom(3, min, max, over)
  assert.ok(past > max && past < 3)
  assert.ok(Math.abs(unstretchZoom(past, min, max, over) - 3) < 1e-9)
  assert.equal(settleZoom(1.05, min, max, 0.1), 1)
  assert.equal(settleZoom(2.5, min, max, 0.1), max)
})
