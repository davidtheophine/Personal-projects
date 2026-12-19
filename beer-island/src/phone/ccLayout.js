// The iOS 26 Control Center's layout, measured from David's own phone and scaled to our 402-pt
// stage. Plain JS: no React Native imports.
//
// Every number below that isn't derived is a reference measurement in his 390-pt screen's
// points; `s()` scales it. The grid (cells, gaps, margins) came from a full 3x screenshot; the
// arrangement and everything round it from his screenshot of 2026-12-04 (a mirrored, slightly
// cropped capture at 2.342 px per point: x = 38 + (px - 72) / 2.342, y = 37.3 + (py - 69) /
// 2.342, so the grid's left edge and the + button's centre land where the full screenshot put
// them; the page column then centres on the screen, as it should).

import { STAGE } from './islandGeometry'

export const K = STAGE.width / 390
export const s = (v) => v * K

// The grid: 4 columns of 66.7-pt cells, 15.6-pt gaps, 38-pt side margins; 8 rows from y 145.3
// (one status row now, so the grid sits higher than with two SIMs).
export const GRID = {
  left: s(38),
  top: s(145.3),
  cell: s(66.7),
  gap: s(15.6),
}
GRID.pitch = GRID.cell + GRID.gap

export const cellX = (col) => GRID.left + col * GRID.pitch
export const cellY = (row) => GRID.top + row * GRID.pitch
export const spanOf = (n) => n * GRID.cell + (n - 1) * GRID.gap

// iOS 26 corners are concentric: a 2×2 module's corner hugs its inset 54-pt circles
// (13.7 inset + 27 radius).
export const MODULE_RADIUS = s(40.7)

// The tiles, in reading order. `row` drives the reveal's waterfall. `on`: shown switched on
// (white), as on his phone. Only the beer does anything; the rest answer a press, like glass.
//   kind: circle (1×1) | module (2×2) | slider (1×2) | pill (2×1)
export const TILES = [
  { id: 'connectivity', col: 0, row: 0, cols: 2, rows: 2, kind: 'module' },
  { id: 'messages', col: 2, row: 0, cols: 2, rows: 2, kind: 'module' },
  { id: 'volume', col: 0, row: 2, cols: 1, rows: 2, kind: 'slider' },
  { id: 'brightness', col: 1, row: 2, cols: 1, rows: 2, kind: 'slider' },
  { id: 'focus', col: 2, row: 2, cols: 2, rows: 1, kind: 'pill' },
  { id: 'timerPill', col: 2, row: 3, cols: 2, rows: 1, kind: 'pill' },
  { id: 'lowPower', col: 0, row: 4, cols: 1, rows: 1, kind: 'circle' },
  { id: 'silent', col: 1, row: 4, cols: 1, rows: 1, kind: 'circle', on: true },
  { id: 'rotationLock', col: 2, row: 4, cols: 1, rows: 1, kind: 'circle' },
  { id: 'network', col: 3, row: 4, cols: 1, rows: 1, kind: 'circle' },
  { id: 'record', col: 0, row: 5, cols: 1, rows: 1, kind: 'circle' },
  { id: 'darkMode', col: 1, row: 5, cols: 1, rows: 1, kind: 'circle', on: true },
  { id: 'vehicle', col: 2, row: 5, cols: 1, rows: 1, kind: 'circle' },
  { id: 'timer', col: 3, row: 5, cols: 1, rows: 1, kind: 'circle' },
  { id: 'shazam', col: 0, row: 6, cols: 1, rows: 1, kind: 'circle' },
  { id: 'hotspotOff', col: 1, row: 6, cols: 1, rows: 1, kind: 'circle' },
  { id: 'qr', col: 2, row: 6, cols: 1, rows: 1, kind: 'circle' },
  { id: 'translate', col: 3, row: 6, cols: 1, rows: 1, kind: 'circle' },
  // the beer: right next to the flashlight, on its left (David's spot)
  { id: 'beer', col: 2, row: 7, cols: 1, rows: 1, kind: 'circle' },
  { id: 'flashlight', col: 3, row: 7, cols: 1, rows: 1, kind: 'circle' },
].map((t) => {
  const width = spanOf(t.cols)
  const height = spanOf(t.rows)
  const radius = t.kind === 'module' ? MODULE_RADIUS : Math.min(width, height) / 2
  return { ...t, left: cellX(t.col), top: cellY(t.row), width, height, radius }
})

export const tileById = Object.fromEntries(TILES.map((t) => [t.id, t]))

// Glyph ink sizes inside the 1×1 circles (the larger of width/height, reference points), measured
// from the pixels of his screenshot.
export const CIRCLE_GLYPH = {
  lowPower: s(38),
  silent: s(28.6),
  rotationLock: s(35.9),
  network: s(30.3),
  record: s(32),
  darkMode: s(32.9),
  vehicle: s(32),
  timer: s(35),
  shazam: s(33.3),
  hotspotOff: s(37.1),
  qr: s(30.7),
  translate: s(35.4),
  flashlight: s(29.5),
  beer: s(28),
}
// glyph colours on a switched-on (white) control
export const ON_COLOR = { silent: '#EC4F4B' }

// ---------------------------------------------------------------------------------------------
// Inside the 2×2 modules (offsets from the module's top-left)
// ---------------------------------------------------------------------------------------------
export const CONNECTIVITY = {
  big: s(54), // the airplane / AirDrop / Wi-Fi circles
  // left/top of the two columns and rows the big circles sit in
  x: [s(13.7), s(81.3)],
  y: [s(13.2), s(80.5)],
  mini: s(24.3), // the 2×2 of small circles in the bottom-right slot
  miniGap: s(5.4),
  glyph: { airplane: s(23.3), airdrop: s(21), wifi: s(22), mini: s(12.5) },
}

// Messages' audio player: an empty art square (no artwork), the speaker button, the title, and
// back 5 s / play / forward 5 s
export const MESSAGES_LAYOUT = {
  art: { left: s(13.4), top: s(13.8), size: s(49), radius: s(9) },
  speaker: { cx: s(115.4), cy: s(33), size: s(40), glyph: s(20.5) },
  textLeft: s(16.4),
  textRight: s(14),
  titleBaseline: s(93.1),
  textSize: s(13.8),
  controlsY: s(124.7),
  controlsX: [s(33.1), s(75.8), s(116.3)],
  glyph: { skip: s(21.2), play: s(22.6) },
}

// The tall sliders: volume (full, on a speaker; its fill is a light grey) and brightness
export const SLIDER = {
  glyphCy: s(115.7), // glyph centre from the slider's top: the middle of its lower cell
  level: { volume: 1, brightness: 0.746 },
  fill: { volume: 'rgb(200,200,200)', brightness: 'rgb(251,251,251)' },
  glyph: { volume: s(29), brightness: s(29.9) },
  color: { volume: '#2F9BEA', brightness: '#F4C73A' },
}

// The two wide pills: Focus (a moon in its own disc, the label, an up/down chevron) and Timer
export const FOCUS = {
  moon: { cx: s(33.3), size: s(39.3), glyph: s(19) },
  textLeft: s(62.7),
  textSize: s(14.6),
  chevron: { cx: s(109.3), size: s(10.3) },
}
export const TIMER_PILL = { glyph: { cx: s(33.3), size: s(35) }, textLeft: s(62.7) }

// ---------------------------------------------------------------------------------------------
// The top strip and the page column on the right (absolute stage positions)
// ---------------------------------------------------------------------------------------------
export const TOP = {
  plus: { cx: s(51.2), cy: s(37.3), size: s(12.3), disc: s(27.3) },
  power: { cx: s(338.2), cy: s(37.3), size: s(15.6), disc: s(27.3) },
  crumb: { cy: s(71), circle: s(18.8), glyph: s(10.5), textSize: s(15.4), gap: s(10.4), chevron: s(13), chevronGap: s(9) },
  // one status row (his phone has one SIM): cap-height centre, and the text size
  row: s(117.6),
  textSize: s(15.4),
  left: s(43.1), // the signal bars start here
  right: s(348.4), // the battery's nub ends here
  bars: { width: s(3.6), gap: s(1.9), heights: [s(5.4), s(7.8), s(10.1), s(12.4)], lit: 4, below: s(6) },
  wifi: { cx: s(76), size: s(17) },
  battery: { width: s(28.6), height: s(12.8), radius: s(4.2), nub: s(1.4), gap: s(4.7), level: 1 },
  alarm: { cx: s(264.4), size: s(12), gap: s(4.7) },
}

// The page column on the right edge, centred on the screen: Favourites (this page) and
// Connectivity.
export const SIDE = {
  cx: s(370.6),
  items: [
    { id: 'heart', cy: s(396.8), size: s(16), on: true },
    { id: 'antenna', cy: s(447.6), size: s(17) },
  ],
}

// Rows of the reveal for the strip and the column (tiles carry their own `row`).
export const STRIP_ROW = -1
export const sideRow = (cy) => Math.max(0, Math.min(7, (cy - GRID.top) / GRID.pitch))
