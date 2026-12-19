import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GRID, TUNING } from '../config.js'
import { cellCentre } from './board.js'
import { zoomShape } from './globe.js'
import { tileStyle, makeView, PARKED } from './tileStyle.js'

const BASE = GRID.base
const view = makeView(402, 874)
const at = cellCentre(0, 0, 1) // pan is in tiles
const style = (col, row, t = TUNING, hide = 0) => tileStyle(col, row, at.x, at.y, 1.35, hide, view, t, zoomShape(1, t))
const size = (s) => s.transform[5].scale * BASE // drawn diameter in points
const centreX = (s) => s.transform[0].translateX + BASE / 2

test('the cover in focus sits dead centre, on top, at the focus size', () => {
  const s = style(0, 0)
  assert.equal(centreX(s), 201)
  assert.equal(s.transform[1].translateY + BASE / 2, 437)
  assert.ok(Math.abs(size(s) - TUNING.focus) < 1e-9)
  assert.equal(s.zIndex, 1)
})

test('a bigger focus size makes the centre cover bigger', () => {
  assert.ok(size(style(0, 0, { ...TUNING, focus: 220 })) > size(style(0, 0)))
})

test('covers get smaller ring by ring away from the centre', () => {
  assert.ok(size(style(1, 0)) < size(style(0, 0)))
  assert.ok(size(style(2, 0)) < size(style(1, 0)))
  // the rows above and below are about as big as the same ring sideways
  assert.ok(Math.abs(size(style(0, 1)) - size(style(1, 0))) < 0.05 * TUNING.focus)
})

test('more spacing pushes the first ring out without changing any cover size', () => {
  // corners off: the corner shrink depends on screen position, which spacing does change
  const tight = { ...TUNING, spacing: 4, corners: 0 }
  const roomy = { ...TUNING, spacing: 40, corners: 0 }
  assert.ok(centreX(style(1, 0, roomy)) > centreX(style(1, 0, tight)))
  assert.equal(size(style(0, 0, roomy)), size(style(0, 0, tight)))
  assert.equal(size(style(1, 0, roomy)), size(style(1, 0, tight)))
})

test('"smallest" shrinks the outer covers without crowding them in', () => {
  // two rows down: on screen at both settings
  const big = { ...TUNING, smallest: 0.6 }
  const small = { ...TUNING, smallest: 0.2 }
  const centreY = (s) => s.transform[1].translateY + BASE / 2
  assert.ok(size(style(0, 2, small)) < size(style(0, 2, big)))
  // spacing stops shrinking at its floor, so smaller covers don't get pulled in past it
  const floor = { ...TUNING, smallest: 0.4 }
  assert.equal(centreY(style(0, 2, small)), centreY(style(0, 2, floor)))
  assert.ok(centreY(style(0, 2, small)) <= centreY(style(0, 2, big)))
})

test('a far-away cover keeps the very same parked style, so Reanimated skips its update', () => {
  const zs = zoomShape(1, TUNING)
  const a = tileStyle(6, 12, at.x, at.y, 1.35, 0, view, TUNING, zs)
  const b = tileStyle(6, 12, at.x + 0.01, at.y + 0.02, 1.35, 0, view, TUNING, zs)
  assert.equal(a, PARKED)
  assert.equal(a, b)
})

test('opening the player hides the centre cover (the player cover flies out of its spot)', () => {
  assert.equal(style(0, 0, TUNING, 1).opacity, 0)
  assert.ok(style(1, 0, TUNING, 1).opacity > 0)
})
