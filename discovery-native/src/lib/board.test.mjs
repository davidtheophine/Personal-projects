import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GENRE_POINTS } from '../data/genres.js'
import {
  COLS,
  ROWS,
  ROW_STEP,
  shuffleTarget,
  wrap,
  wrapNear,
  albumForCell,
  cellCentre,
  nearestCell,
  startCell,
  throwTarget,
  glideSpring,
  nearestCellShowing,
  focusStep,
} from './board.js'

const P = 128

test('wrap maps any integer into [0, n)', () => {
  assert.equal(wrap(-1, 12), 11)
  assert.equal(wrap(12, 12), 0)
  assert.equal(wrap(-25, 12), 11)
})

test('wrapNear gives the shortest offset around the torus', () => {
  assert.equal(wrapNear(10, 100), 10)
  assert.equal(wrapNear(90, 100), -10)
  assert.equal(wrapNear(-60, 100), 40)
})

test('the board has an even number of rows, so the honeycomb lines up across the wrap', () => {
  assert.equal(ROWS % 2, 0)
})

test('odd rows sit half a tile to the right', () => {
  assert.deepEqual(cellCentre(0, 0, P), { x: 0, y: 0 })
  assert.deepEqual(cellCentre(0, 1, P), { x: P / 2, y: ROW_STEP * P })
  assert.deepEqual(cellCentre(2, -1, P), { x: 2.5 * P, y: -ROW_STEP * P })
})

test('no two neighbouring cells show the same album, including across the wrap seams', () => {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = albumForCell(c, r)
        const b = albumForCell(c + dc, r + dr)
        assert.notEqual(a, b, `cell ${c},${r} and its neighbour ${dc},${dr} both show album ${a}`)
      }
    }
  }
})

test('every album appears somewhere on the board', () => {
  const seen = new Set()
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) seen.add(albumForCell(c, r))
  assert.equal(seen.size, GENRE_POINTS.length)
})

test('nearestCell finds the honeycomb cell whose centre is closest', () => {
  // brute force over a window of cells for a spread of points
  for (let i = 0; i < 400; i++) {
    const x = Math.sin(i * 12.9898) * 700
    const y = Math.cos(i * 78.233) * 900
    let best = null
    let bestD = Infinity
    for (let r = -12; r <= 12; r++) {
      for (let c = -9; c <= 9; c++) {
        const p = cellCentre(c, r, P)
        const d = (p.x - x) ** 2 + (p.y - y) ** 2
        if (d < bestD) {
          bestD = d
          best = { col: c, row: r }
        }
      }
    }
    assert.deepEqual(nearestCell(x, y, P), best, `point ${x.toFixed(1)},${y.toFixed(1)}`)
  }
})

test('a cell centre is its own nearest cell', () => {
  const p = cellCentre(3, 7, P)
  assert.deepEqual(nearestCell(p.x, p.y, P), { col: 3, row: 7 })
})

test('startCell finds a cell showing the album, nearest the middle of the board', () => {
  const frank = GENRE_POINTS.findIndex((g) => g.artist === 'Frank Ocean')
  const { col, row } = startCell(frank)
  assert.equal(albumForCell(col, row), frank)
  const mid = cellCentre(COLS / 2, ROWS / 2, P)
  const dist = (c, r) => {
    const p = cellCentre(c, r, P)
    return (p.x - mid.x) ** 2 + (p.y - mid.y) ** 2
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) if (albumForCell(c, r) === frank) assert.ok(dist(col, row) <= dist(c, r))
  }
})

test('throwTarget lands on the cell nearest where the throw coasts to', () => {
  const at = cellCentre(0, 0, P)
  assert.deepEqual(throwTarget(at.x, at.y, 0, 0, P, 0.2), at)
  // 2000 pt/s to the right for 0.2 s coasts 400 pt ≈ 3.1 tiles → three cells along the row
  assert.deepEqual(throwTarget(at.x, at.y, 2000, 0, P, 0.2), cellCentre(3, 0, P))
  // straight down 2 rows' worth lands on row 2, same column
  const down = 2 * ROW_STEP * P / 0.2
  assert.deepEqual(throwTarget(at.x, at.y, 0, down, P, 0.2), cellCentre(0, 2, P))
})

test('nearestCellShowing finds the closest cell with that album, measured around the torus', () => {
  const from = cellCentre(1, 1, P)
  for (const album of [0, 3, 17, 47]) {
    const p = nearestCellShowing(album, from.x, from.y, P)
    const cell = nearestCell(p.x, p.y, P)
    assert.equal(albumForCell(cell.col, cell.row), album)
    const d = Math.hypot(p.x - from.x, p.y - from.y)
    // no cell showing it is closer, going either way around
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (albumForCell(c, r) !== album) continue
        const q = cellCentre(c, r, P)
        const dx = wrapNear(q.x - from.x, COLS * P)
        const dy = wrapNear(q.y - from.y, ROWS * ROW_STEP * P)
        assert.ok(d <= Math.hypot(dx, dy) + 1e-6)
      }
    }
  }
})

test('glideSpring is critically damped and settles over the throw time', () => {
  const s = glideSpring(0.2)
  assert.equal(s.mass, 1)
  assert.equal(s.stiffness, 100) // ω = 2 / throw = 10 rad/s
  assert.equal(s.damping, 20) // 2ω → damping ratio exactly 1, no overshoot
})

test('focusStep tells the FAB which way the focus moved, the short way round the board', () => {
  assert.equal(focusStep({ col: 3, row: 5 }, { col: 3, row: 4 }), -1) // up a row
  assert.equal(focusStep({ col: 3, row: 5 }, { col: 4, row: 6 }), 1) // down a row, diagonally
  assert.equal(focusStep({ col: 3, row: 5 }, { col: 2, row: 5 }), -1) // left along the row
  assert.equal(focusStep({ col: 3, row: 5 }, { col: 4, row: 5 }), 1) // right along the row
  assert.equal(focusStep({ col: 3, row: 0 }, { col: 3, row: ROWS - 1 }), -1) // up across the wrap
  assert.equal(focusStep({ col: COLS - 1, row: 2 }, { col: 0, row: 2 }), 1) // right across the wrap
  assert.equal(focusStep({ col: 40, row: -37 }, { col: 40, row: -38 }), -1) // unwrapped cells
})

test('a swipe on the FAB sends the grid that way, as if it were flicked: the pan goes the other way', () => {
  const from = cellCentre(5, 6, 1)
  const half = () => 0.5 // dead on the swipe's way
  const go = (swipe) => {
    const p = shuffleTarget(from.x, from.y, swipe, 5, Math.PI / 9, half)
    return { dx: p.x - from.x, dy: p.y - from.y }
  }
  const up = go({ x: 0, y: -1 }) // the board moves up: you land on what was below
  assert.ok(up.dy > 4 && Math.abs(up.dx) < 1, `up: ${JSON.stringify(up)}`)
  const left = go({ x: -1, y: 0 })
  assert.ok(left.dx > 4 && Math.abs(left.dy) < 1, `left: ${JSON.stringify(left)}`)
  const down = go({ x: 0, y: 3 })
  assert.ok(down.dy < -4, `down: ${JSON.stringify(down)}`)
  const right = go({ x: 2, y: 0 })
  assert.ok(right.dx < -4, `right: ${JSON.stringify(right)}`)
})

test('a shuffle lands on a cell, the distance asked for, and a tap goes any way', () => {
  const from = cellCentre(5, 6, 1)
  let n = 0
  const seq = () => [0.1, 0.35, 0.6, 0.85][n++ % 4]
  const ways = new Set()
  for (let i = 0; i < 4; i++) {
    const p = shuffleTarget(from.x, from.y, null, 4, Math.PI / 9, seq)
    const c = nearestCell(p.x, p.y, 1)
    const exact = cellCentre(c.col, c.row, 1)
    assert.ok(Math.abs(exact.x - p.x) < 1e-9 && Math.abs(exact.y - p.y) < 1e-9)
    const d = Math.hypot(p.x - from.x, p.y - from.y)
    assert.ok(d > 3.3 && d < 4.7, `distance ${d}`)
    ways.add(Math.round(Math.atan2(p.y - from.y, p.x - from.x) * 2 / Math.PI))
  }
  assert.ok(ways.size >= 3, 'taps should scatter round the compass')
})
