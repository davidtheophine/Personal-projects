import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ROW_STEP, cellCentre, cellIndex, focusStep, glideSpring, makeBoard, minRepeatDistance, nearestCell, panToItem, throwTarget, wrap, wrapNear } from './lattice.js'

const board = makeBoard(10, 14)

test('wrap maps any integer into [0, n), and wrapNear gives the short way round', () => {
  assert.equal(wrap(-1, 10), 9)
  assert.equal(wrap(23, 10), 3)
  assert.equal(wrapNear(9, 10), -1)
  assert.equal(wrapNear(-6, 10), 4)
})

test('the board needs an even number of rows, so the honeycomb lines up across the wrap', () => {
  assert.throws(() => makeBoard(10, 13))
  assert.equal(board.height, 14 * ROW_STEP)
})

test('odd rows sit half a tile to the right', () => {
  assert.equal(cellCentre(3, 0).x, 3)
  assert.equal(cellCentre(3, 1).x, 3.5)
  assert.equal(cellCentre(0, 2).y, 2 * ROW_STEP)
})

test('nearestCell finds the honeycomb cell whose centre is closest, and a centre is its own', () => {
  for (let i = 0; i < 500; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 20
    const y = (Math.sin(i * 78.233) * 12345.678) % 20
    const got = nearestCell(x, y)
    const p = cellCentre(got.col, got.row)
    const dGot = Math.hypot(p.x - x, p.y - y)
    for (let r = Math.floor(y / ROW_STEP) - 2; r <= Math.floor(y / ROW_STEP) + 3; r++) {
      for (let c = Math.floor(x) - 2; c <= Math.floor(x) + 2; c++) {
        const q = cellCentre(c, r)
        assert.ok(dGot <= Math.hypot(q.x - x, q.y - y) + 1e-9, `(${x}, ${y})`)
      }
    }
  }
  assert.deepEqual(nearestCell(cellCentre(-4, 7).x, cellCentre(-4, 7).y), { col: -4, row: 7 })
})

test('cellIndex wraps unwrapped cells onto the board', () => {
  assert.equal(cellIndex(0, 0, board), 0)
  assert.equal(cellIndex(-1, 0, board), 9)
  assert.equal(cellIndex(0, 14, board), 0)
  assert.equal(cellIndex(3, -1, board), 13 * 10 + 3)
})

test('a throw lands on the cell nearest where it coasts to', () => {
  const t = throwTarget(2, 3, 5, -1, 0.2)
  const c = nearestCell(2 + 5 * 0.2, 3 - 1 * 0.2)
  assert.deepEqual(t, cellCentre(c.col, c.row))
})

test('the glide spring is critically damped', () => {
  const s = glideSpring(0.2)
  assert.ok(Math.abs(s.damping * s.damping - 4 * s.stiffness * s.mass) < 1e-9)
})

test('focusStep: up the board is -1, down is +1, along a row in reading order, the short way round', () => {
  assert.equal(focusStep({ col: 2, row: 5 }, { col: 2, row: 4 }, board), -1)
  assert.equal(focusStep({ col: 2, row: 5 }, { col: 2, row: 6 }, board), 1)
  assert.equal(focusStep({ col: 2, row: 5 }, { col: 1, row: 5 }, board), -1)
  assert.equal(focusStep({ col: 0, row: 0 }, { col: 0, row: 13 }, board), -1) // across the wrap
})

test('panToItem centres the nearest copy, the short way round the torus', () => {
  const itemAt = (i) => i // one item per cell
  const p = panToItem(9, 0.5, 0, board, itemAt) // cell (9, 0) is one tile to the left, round the wrap
  assert.ok(Math.abs(p.x - -1) < 1e-9 && Math.abs(p.y) < 1e-9, JSON.stringify(p))
  assert.equal(panToItem(999, 0, 0, board, itemAt), null)
})

test('minRepeatDistance: no repeats is Infinity, and repeats report how close copies come', () => {
  assert.equal(minRepeatDistance(board, (i) => i), Infinity)
  const near = minRepeatDistance(board, (i) => i % 20) // a copy every 2 rows
  assert.ok(Math.abs(near - 2 * ROW_STEP) < 1e-9, `${near}`)
})
