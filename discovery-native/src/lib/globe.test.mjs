import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GRID, TUNING, TUNING_CONTROLS, ZOOM } from '../config.js'
import { COLS, ROWS, ROW_STEP, cellCentre, wrapNear } from './board.js'
import { fishRadius, spacingMin } from './fisheye.js'
import { zoomShape, unproject, stretchZoom, unstretchZoom, settleZoom, RHO, FADE_TO } from './globe.js'
import { tileStyle, makeView, PARKED } from './tileStyle.js'

const BASE = GRID.base
const view = makeView(402, 874)
const at = cellCentre(0, 0, 1)
const P = TUNING.focus + TUNING.spacing
const style = (col, row, Z) => tileStyle(col, row, at.x, at.y, 1.35, 0, view, TUNING, zoomShape(Z, TUNING))
const scale = (s) => s.transform[5].scale
const offset = (s) => [s.transform[0].translateX + BASE / 2 - view.cx, s.transform[1].translateY + BASE / 2 - view.cy]
const shown = (Z) => {
  let n = 0
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (style(c, r, Z) !== PARKED) n++
  return n
}

test('at 1× the grid is the flat fisheye: no curve, no change', () => {
  const zs = zoomShape(1, TUNING)
  assert.equal(zs.g, 0)
  assert.equal(zs.k, 1)
  const s = style(0, 2, 1) // two rows down, √3 tiles out
  const expected = fishRadius(2 * ROW_STEP, TUNING.falloff, spacingMin(TUNING.smallest)) * P
  assert.ok(Math.abs(offset(s)[1] - expected) < 1e-9)
})

test('zooming in makes covers bigger and pushes them out; fewer fit on screen', () => {
  assert.ok(Math.abs(scale(style(0, 0, 2)) - 2 * scale(style(0, 0, 1))) < 1e-9)
  const [x1, y1] = offset(style(0, 1, 1))
  const [x2, y2] = offset(style(0, 1, 2))
  assert.ok(Math.abs(x2 - 2 * x1) < 1e-9 && Math.abs(y2 - 2 * y1) < 1e-9)
  assert.ok(shown(ZOOM.max) < shown(1))
})

test('zooming out brings more covers into view', () => {
  assert.ok(shown(0.5) > shown(1))
  assert.ok(shown(ZOOM.min) > shown(1))
})

test('fully zoomed out it is a globe: even sizes, round outline, squashed and shaded toward the horizon', () => {
  const zs = zoomShape(ZOOM.min, TUNING)
  assert.equal(zs.g, 1)
  assert.equal(zs.min, 1) // the fisheye has relaxed: every cover is the same size on the sphere
  const radius = RHO * zs.k * P // the globe's outline on screen
  let rim = null
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const s = style(c, r, ZOOM.min)
      if (s === PARKED) continue
      const [x, y] = offset(s)
      assert.ok(Math.hypot(x, y) <= radius + 1e-6, `cover ${c},${r} is outside the globe`)
      if (!rim || Math.hypot(x, y) > Math.hypot(...offset(rim))) rim = s
    }
  }
  const centre = style(0, 0, ZOOM.min)
  assert.ok(rim.transform[3].scaleX < 0.6, 'covers near the horizon are seen edge-on')
  assert.ok(rim.opacity < centre.opacity, 'and are darker')
})

test('the board never shows its wrap seam, at any zoom', () => {
  // a cover jumps to the far side of the board when the pan carries it across the seam, so
  // every cover within half a tile of the seam must be hidden, wherever the pan is
  const HALF_X = COLS / 2
  const HALF_Y = (ROWS * ROW_STEP) / 2
  for (let i = 0; i <= 40; i++) {
    const Z = Math.exp(Math.log(ZOOM.min) + (Math.log(ZOOM.max) - Math.log(ZOOM.min)) * (i / 40))
    const zs = zoomShape(Z, TUNING)
    for (const [ox, oy] of [[0, 0], [0.25, 0.1], [0.5, 0.43], [0.8, 0.7]]) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = cellCentre(c, r, 1)
          const dx = Math.abs(wrapNear(p.x - at.x - ox, COLS))
          const dy = Math.abs(wrapNear(p.y - at.y - oy, ROWS * ROW_STEP))
          if (dx < HALF_X - 0.5 && dy < HALF_Y - 0.5) continue
          const s = tileStyle(c, r, at.x + ox, at.y + oy, 1.35, 0, view, TUNING, zs)
          assert.ok(s === PARKED || s.opacity < 0.01, `cover ${c},${r} is visible by the seam at ${Z.toFixed(2)}×`)
        }
      }
    }
  }
})

test('a tap where a cover is drawn finds that cover, at any zoom', () => {
  for (const Z of [ZOOM.max, 1, 0.5, ZOOM.min]) {
    const zs = zoomShape(Z, TUNING)
    for (const [c, r] of [[1, 0], [0, 2], [2, 3], [3, 1]]) {
      const s = style(c, r, Z)
      if (s === PARKED) continue
      const [x, y] = offset(s)
      const [fx, fy] = unproject(x, y, TUNING, zs)
      const p = cellCentre(c, r, 1)
      assert.ok(Math.hypot(fx - (p.x - at.x), fy - (p.y - at.y)) < 1e-4, `tap on ${c},${r} at ${Z}× missed`)
    }
  }
})

test('at the default settings and 1×, the whole screen is covered with no faded edge', () => {
  // the corners of the screen map back inside the fade-free middle of the board
  const zs = zoomShape(1, TUNING)
  const half = Math.min(COLS, ROWS * ROW_STEP) / 2
  for (const [W, H] of [[402, 874], [440, 956]]) {
    for (const [x, y] of [[W / 2, H / 2], [-W / 2, H / 2], [W / 2, -H / 2]]) {
      const d = Math.hypot(...unproject(x, y, TUNING, zs))
      assert.ok(d + 0.5 < half * ZOOM.fadeFrom, `${W}x${H}: the corner reaches ${d.toFixed(2)} tiles out`)
    }
  }
})

test('a tap off the edge of the globe selects nothing', () => {
  const zs = zoomShape(ZOOM.min, TUNING)
  const radius = RHO * zs.k * P
  assert.equal(unproject(radius + 4, 0, TUNING, zs), null)
  assert.equal(unproject(0, -(radius + 4), TUNING, zs), null)
  assert.notEqual(unproject(radius - 4, 0, TUNING, zs), null)
})

test('neighbouring covers never overlap as the grid curves into the globe, at any slider setting', () => {
  // along the two lattice rays through the centre: across the row, and up the 60° diagonal
  const rays = [Array.from({ length: 8 }, (_, i) => [i, 0]), Array.from({ length: 8 }, (_, i) => [Math.floor(i / 2), i])]
  const range = (key) => TUNING_CONTROLS.find((c) => c.key === key)
  const ends = (key) => [range(key).min, range(key).max]
  const settings = [TUNING]
  for (const focus of ends('focus')) for (const spacing of ends('spacing')) for (const falloff of ends('falloff')) {
    for (const smallest of ends('smallest')) settings.push({ ...TUNING, focus, spacing, falloff, smallest, corners: 0 })
  }
  for (const t of settings) {
    for (let i = 0; i <= 16; i++) {
      const Z = Math.exp(Math.log(ZOOM.min) * (i / 16)) // 1× down to the globe
      const zs = zoomShape(Z, t)
      for (const ray of rays) {
        const drawn = ray.map(([c, r]) => tileStyle(c, r, at.x, at.y, 1.35, 0, view, t, zs))
        for (let j = 0; j + 1 < drawn.length; j++) {
          const [a, b] = [drawn[j], drawn[j + 1]]
          if (a === PARKED || b === PARKED) continue
          const gap = Math.hypot(...offset(b)) - Math.hypot(...offset(a))
          // radial extent of each cover: its diameter, squashed edge-on toward the horizon
          const needed = (scale(a) * a.transform[3].scaleX + scale(b) * b.transform[3].scaleX) * (BASE / 2)
          assert.ok(gap >= needed - 1e-6, `${JSON.stringify(t)} at ${Z.toFixed(2)}×: covers ${j} and ${j + 1} overlap`)
        }
      }
    }
  }
})

test('a tap on the black past the faded edge of the board selects nothing', () => {
  const zs = zoomShape(0.35, TUNING) // two-thirds curved: the board's faded edge is on screen
  let found = false
  for (let y = 0; y <= 437; y += 1) {
    const flat = unproject(0, y, TUNING, zs)
    if (!flat) {
      found = true
      break
    }
    assert.ok(Math.hypot(...flat) < FADE_TO)
  }
  assert.ok(found, 'the faded edge should be on screen at 0.35×')
})

test('a pinch stretches with resistance past either end and springs back inside', () => {
  assert.equal(stretchZoom(1.3), 1.3)
  assert.ok(stretchZoom(ZOOM.max * 1.5) > ZOOM.max && stretchZoom(ZOOM.max * 1.5) < ZOOM.max * 1.5)
  assert.ok(stretchZoom(ZOOM.min / 1.5) < ZOOM.min && stretchZoom(ZOOM.min / 1.5) > ZOOM.min / 1.5)
  assert.equal(settleZoom(ZOOM.max * 1.2), ZOOM.max)
  assert.equal(settleZoom(ZOOM.min * 0.8), ZOOM.min)
  assert.equal(settleZoom(0.6), 0.6)
})

test('picking up a zoom mid-spring continues from it without a jump', () => {
  for (const Z of [ZOOM.max * 1.1, ZOOM.min * 0.9, 0.7, 1.9]) assert.ok(Math.abs(stretchZoom(unstretchZoom(Z)) - Z) < 1e-12)
})

test('letting go near 1× settles on exactly the default', () => {
  assert.equal(settleZoom(1.06), 1)
  assert.equal(settleZoom(0.93), 1)
  assert.equal(settleZoom(1.3), 1.3)
})
