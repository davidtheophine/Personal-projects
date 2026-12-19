import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fishInverse, fishRadius, fishScale, spacingMin } from './fisheye.js'

const F = 0.75
const M = 0.19

test('the centre is undistorted: full size, no pull', () => {
  assert.equal(fishScale(0, F, M), 1)
  const e = 1e-6
  assert.ok(Math.abs(fishRadius(e, F, M) / e - 1) < 1e-6)
})

test('items shrink steadily with distance toward the floor, never below it', () => {
  let prev = 1
  for (let d = 0.1; d < 30; d += 0.1) {
    const s = fishScale(d, F, M)
    assert.ok(s < prev && s > M)
    prev = s
  }
})

test('positions are the integral of the sizes, so items stay evenly packed', () => {
  for (let d = 0; d < 8; d += 0.25) {
    const h = 1e-5
    const slope = (fishRadius(d + h, F, M) - fishRadius(d - h > 0 ? d - h : 0, F, M)) / (d - h > 0 ? 2 * h : h)
    assert.ok(Math.abs(slope - fishScale(d, F, M)) < 1e-3, `at ${d}: ${slope} vs ${fishScale(d, F, M)}`)
  }
})

test('fishInverse undoes fishRadius', () => {
  for (let d = 0; d < 12; d += 0.37) assert.ok(Math.abs(fishInverse(fishRadius(d, F, M), F, M) - d) < 1e-9)
})

test('the spacing floor holds however small the outer items get', () => {
  assert.equal(spacingMin(0.19, 0.4), 0.4)
  assert.equal(spacingMin(0.6, 0.4), 0.6)
})
