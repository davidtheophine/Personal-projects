// The board: a honeycomb (every other row shifted half a tile) on a torus of `board.cols` ×
// `board.rows` cells, so panning never hits an edge. Everything is in tiles: 1 = the
// centre-to-centre spacing of two neighbours at the centre of the screen. The pan (x, y) is the
// flat point that sits under the screen centre; it is never wrapped, so it grows without bound as
// you swipe, and every offset from it is taken the short way round (wrapNear).
//
// The 'worklet' lines let Reanimated run these on the UI thread; in plain JS they do nothing.

export const ROW_STEP = Math.sqrt(3) / 2 // row spacing, in tiles (hexagonal packing)

// `rows` must be even, so the half-tile offset of odd rows lines up across the wrap.
export function makeBoard(cols, rows) {
  if (rows % 2 !== 0) throw new Error(`a honeycomb torus needs an even number of rows, got ${rows}`)
  return { cols, rows, width: cols, height: rows * ROW_STEP }
}

export function wrap(n, m) {
  'worklet'
  return ((n % m) + m) % m
}

// The shortest offset around a loop of length m, in [-m/2, m/2).
export function wrapNear(d, m) {
  'worklet'
  return wrap(d + m / 2, m) - m / 2
}

// Flat centre of cell (col, row); odd rows sit half a tile to the right. Unwrapped: a cell
// index outside the board is the same cell a lap away.
export function cellCentre(col, row) {
  'worklet'
  return { x: col + wrap(row, 2) * 0.5, y: row * ROW_STEP }
}

// The cell whose centre is nearest the flat point (x, y). Only the two rows either side of the
// point can hold it. Unwrapped, like the pan.
export function nearestCell(x, y) {
  'worklet'
  const r0 = Math.floor(y / ROW_STEP)
  let col = 0
  let row = r0
  let best = Infinity
  for (let r = r0; r <= r0 + 1; r++) {
    const c = Math.round(x - wrap(r, 2) * 0.5)
    const dx = c + wrap(r, 2) * 0.5 - x
    const dy = r * ROW_STEP - y
    const d = dx * dx + dy * dy
    if (d < best) {
      best = d
      col = c + 0 // Math.round can return -0
      row = r
    }
  }
  return { col, row }
}

// Which cell of the board an (unwrapped) cell is: row-major, 0 … cols × rows − 1. Map that to
// an item however you like (one item per cell, or repeats spread apart; see the README).
export function cellIndex(col, row, board) {
  'worklet'
  return wrap(row, board.rows) * board.cols + wrap(col, board.cols)
}

// Which way the focus moved from cell `a` to cell `b`, for the label: -1 = up the board (a
// swipe down; the new label drops in from above), +1 = down. A move along a row counts in
// reading order: left = up, right = down. Measured the short way round the torus.
export function focusStep(a, b, board) {
  'worklet'
  const dy = wrapNear(b.row - a.row, board.rows)
  if (dy !== 0) return dy < 0 ? -1 : 1
  return wrapNear(b.col - a.col, board.cols) < 0 ? -1 : 1
}

// Where a throw lands: coast `throwSec` at the release velocity (tiles per second), then the
// nearest cell centre.
export function throwTarget(panX, panY, vx, vy, throwSec) {
  'worklet'
  const c = nearestCell(panX + vx * throwSec, panY + vy * throwSec)
  return cellCentre(c.col, c.row)
}

// A critically damped spring with ω = 2 / throwSec (mass/stiffness/damping, for Reanimated's
// withSpring). Started at the release velocity toward throwTarget, a flick only ever slows down
// into its cell: no bounce, and it never speeds up after the finger lets go.
export function glideSpring(throwSec) {
  'worklet'
  const w = 2 / throwSec
  return { mass: 1, stiffness: w * w, damping: 2 * w }
}

// The pan that centres the nearest cell holding `item` (by `itemAt(index)`), measured the short
// way round the torus from the pan (fromX, fromY), so the board moves as little as possible.
// Null if no cell holds it. Plain JS (it scans the board).
export function panToItem(item, fromX, fromY, board, itemAt) {
  let best = null
  let bestD = Infinity
  for (let row = 0; row < board.rows; row++) {
    for (let col = 0; col < board.cols; col++) {
      if (itemAt(cellIndex(col, row, board)) !== item) continue
      const p = cellCentre(col, row)
      const dx = wrapNear(p.x - fromX, board.width)
      const dy = wrapNear(p.y - fromY, board.height)
      const d = dx * dx + dy * dy
      if (d < bestD) {
        bestD = d
        best = { x: fromX + dx, y: fromY + dy }
      }
    }
  }
  return best
}

// The closest any item comes to a copy of itself on the board, in tiles, the short way round:
// with repeats, keep this above what the screen can show at once (see the README).
export function minRepeatDistance(board, itemAt) {
  let best = Infinity
  const cells = []
  for (let row = 0; row < board.rows; row++) for (let col = 0; col < board.cols; col++) cells.push({ col, row, item: itemAt(cellIndex(col, row, board)) })
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      if (cells[i].item !== cells[j].item) continue
      const a = cellCentre(cells[i].col, cells[i].row)
      const b = cellCentre(cells[j].col, cells[j].row)
      best = Math.min(best, Math.hypot(wrapNear(a.x - b.x, board.width), wrapNear(a.y - b.y, board.height)))
    }
  }
  return best
}
