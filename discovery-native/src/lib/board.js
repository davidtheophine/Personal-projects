// The explore grid's lattice: a honeycomb (every other row shifted half a tile) on a torus
// of COLS × ROWS cells, so panning never hits an edge. `P` is the flat centre-to-centre
// spacing in points, and `pan` is the flat point that sits under the screen centre.
// The worklets run on the UI thread inside gestures and animated styles.

// Nearly square in tiles (16 × 15.6), so zoomed all the way out the board wraps evenly
// round the globe both ways (see globe.js).
export const COLS = 16
export const ROWS = 18 // even, so the half-tile row offset lines up across the wrap
export const ROW_STEP = Math.sqrt(3) / 2 // row spacing as a fraction of P (hexagonal packing)

export function wrap(n, m) {
  'worklet'
  return ((n % m) + m) % m
}

// The shortest offset around a loop of length m, in [-m/2, m/2).
export function wrapNear(d, m) {
  'worklet'
  return wrap(d + m / 2, m) - m / 2
}

// Which way the focus moved from cell `a` to cell `b`, for the FAB label: -1 = up the board
// (a swipe down; the new label drops in from above), +1 = down (a swipe up; it rises from
// below). A move along a row counts in reading order: left = up, right = down. Measured the
// short way round the torus; the cells may be unwrapped (the pan wraps forever).
export function focusStep(a, b) {
  'worklet'
  const dy = wrapNear(b.row - a.row, ROWS)
  if (dy !== 0) return dy < 0 ? -1 : 1
  return wrapNear(b.col - a.col, COLS) < 0 ? -1 : 1
}

// Which album (GENRE_POINTS index) a cell shows. The catalogue is built in board order, one
// album per cell, laid out by genre map position (see scripts/build-catalogue.mjs), so
// neighbouring cells hold neighbouring genres and no album repeats.
export function albumForCell(col, row) {
  'worklet'
  return wrap(row, ROWS) * COLS + wrap(col, COLS)
}

// Flat centre of cell (col, row); odd rows sit half a tile to the right.
export function cellCentre(col, row, P) {
  'worklet'
  return { x: (col + wrap(row, 2) * 0.5) * P, y: row * ROW_STEP * P }
}

// The cell whose centre is nearest the flat point (x, y). Only the two rows either side
// of the point can hold it.
export function nearestCell(x, y, P) {
  'worklet'
  const r0 = Math.floor(y / (ROW_STEP * P))
  let col = 0
  let row = r0
  let best = Infinity
  for (let r = r0; r <= r0 + 1; r++) {
    const c = Math.round(x / P - wrap(r, 2) * 0.5)
    const dx = (c + wrap(r, 2) * 0.5) * P - x
    const dy = r * ROW_STEP * P - y
    const d = dx * dx + dy * dy
    if (d < best) {
      best = d
      col = c + 0 // Math.round can return -0
      row = r
    }
  }
  return { col, row }
}

// The cell showing `album` nearest the middle of the board — where the grid opens.
export function startCell(album) {
  const mid = cellCentre(COLS / 2, ROWS / 2, 1)
  let best = { col: Math.floor(COLS / 2), row: Math.floor(ROWS / 2) }
  let bestD = Infinity
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (albumForCell(col, row) !== album) continue
      const p = cellCentre(col, row, 1)
      const d = (p.x - mid.x) ** 2 + (p.y - mid.y) ** 2
      if (d < bestD) {
        bestD = d
        best = { col, row }
      }
    }
  }
  return best
}

// Where a throw lands: coast `throwSec` at the release velocity (points per second),
// then the nearest cell centre.
export function throwTarget(panX, panY, vx, vy, P, throwSec) {
  'worklet'
  const c = nearestCell(panX + vx * throwSec, panY + vy * throwSec, P)
  return cellCentre(c.col, c.row, P)
}

// Critically damped spring with ω = 2 / throwSec. Started at the release velocity toward
// throwTarget, a flick only ever slows down into its cell.
export function glideSpring(throwSec) {
  'worklet'
  const w = 2 / throwSec
  return { mass: 1, stiffness: w * w, damping: 2 * w }
}

// The pan that centres the cell showing `album` nearest the flat point `from`, measured
// the short way around the torus, so the grid moves as little as possible.
export function nearestCellShowing(album, fromX, fromY, P) {
  const W = COLS * P
  const H = ROWS * ROW_STEP * P
  let best = { x: fromX, y: fromY }
  let bestD = Infinity
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (albumForCell(col, row) !== album) continue
      const p = cellCentre(col, row, P)
      const dx = wrapNear(p.x - fromX, W)
      const dy = wrapNear(p.y - fromY, H)
      const d = dx * dx + dy * dy
      if (d < bestD) {
        bestD = d
        best = { x: fromX + dx, y: fromY + dy }
      }
    }
  }
  return best
}

// Where a shuffle lands (the FAB, close up), from the pan (x, y) it starts at: `distance` tiles
// off, the way `swipe` ({ x, y }, screen pt) went, give or take `spread` (radians), as if the
// grid were flicked that way, so the board moves the way the finger did and the pan the other;
// with no swipe (a tap), any way at all. `random()` gives 0..1. Lands on a cell's centre.
export function shuffleTarget(x, y, swipe, distance, spread, random) {
  const a = swipe ? Math.atan2(-swipe.y, -swipe.x) + (random() - 0.5) * spread : random() * 2 * Math.PI
  const c = nearestCell(x + distance * Math.cos(a), y + distance * Math.sin(a), 1)
  return cellCentre(c.col, c.row, 1)
}
