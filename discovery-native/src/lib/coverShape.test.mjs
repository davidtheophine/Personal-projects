import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, coverShape, paintCorners } from './coverShape.js'
import { GLASS } from '../config.js'

test('circles are balls and squares are tiles, at any zoom', () => {
  for (const g of [0, 0.5, 1]) {
    assert.deepEqual(coverShape('circle', g), { paint: 0, level: -1, corner: 1, fit: 1 })
    const sq = coverShape('square', g)
    assert.equal(sq.corner, GLASS.tileCorner)
    assert.equal(sq.fit, GLASS.tileFit)
  }
})

test('by zoom: balls close up, tiles on the globe, squarer all the way out', () => {
  const near = coverShape('zoom', 0)
  assert.equal(near.corner, 1)
  assert.equal(near.level, -1)
  assert.equal(near.fit, 1)
  const far = coverShape('zoom', 1)
  assert.ok(Math.abs(far.corner - GLASS.tileCorner) < 1e-9)
  assert.ok(Math.abs(far.fit - GLASS.tileFit) < 1e-9)
  let prev = near
  for (let g = 0.05; g <= 1.0001; g += 0.05) {
    const s = coverShape('zoom', g)
    assert.ok(s.corner <= prev.corner + 1e-12 && s.fit <= prev.fit + 1e-12, `squarer as it zooms out (g ${g.toFixed(2)})`)
    prev = s
  }
})

test('every shape draws with a paint built for it, at its own corner', () => {
  for (const shape of ['circle', 'square', 'zoom']) {
    const corners = paintCorners(shape)
    for (let g = 0; g <= 1.0001; g += 0.01) {
      const s = coverShape(shape, g)
      assert.ok(s.paint >= 0 && s.paint < corners.length, `${shape}: paint ${s.paint} of ${corners.length}`)
      assert.ok(Math.abs(corners[s.paint] - s.corner) < 1e-9, `${shape}: the paint's glass matches the outline`)
    }
  }
  assert.equal(paintCorners('zoom').length, LEVELS)
})
