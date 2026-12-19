import { test } from 'node:test'
import assert from 'node:assert/strict'
import { regionIndex } from './regions.js'
import { REGIONS } from '../data/regions.generated.js'

test('every cover belongs to a region on the map, its own patch first', () => {
  const of = regionIndex(REGIONS)
  assert.ok(of.every((i) => i >= 0 && i < REGIONS.length))
  REGIONS.forEach((r, i) => r.cells.forEach((album) => assert.equal(of[album], i)))
})
