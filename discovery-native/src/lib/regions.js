import { COLS, ROWS, ROW_STEP, cellCentre, wrapNear } from './board.js'

// Which region (index into `regions`) each cover belongs to on the map: the one whose patch
// it's in, or else the one whose label is nearest. The FAB names it on the globe.
export function regionIndex(regions, count = COLS * ROWS) {
  const H = ROWS * ROW_STEP
  const of = new Array(count).fill(-1)
  regions.forEach((r, i) => r.cells.forEach((album) => (of[album] = i)))
  for (let album = 0; album < count; album++) {
    if (of[album] !== -1 || regions.length === 0) continue
    const p = cellCentre(album % COLS, Math.floor(album / COLS), 1)
    let best = Infinity
    regions.forEach((r, i) => {
      const d = Math.hypot(wrapNear(p.x - r.x, COLS), wrapNear(p.y - r.y, H))
      if (d < best) {
        best = d
        of[album] = i
      }
    })
  }
  return of
}
