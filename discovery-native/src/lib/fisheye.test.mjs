import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FISHEYE, TUNING, TUNING_CONTROLS } from '../config.js'
import { fishScale, fishRadius, fishFactor, fishInverse, spacingMin } from './fisheye.js'

const F = TUNING.falloff
const M = TUNING.smallest
const range = (key) => TUNING_CONTROLS.find((c) => c.key === key)

test('the centre is undistorted: full size, no pull', () => {
  assert.equal(fishScale(0, F, M), 1)
  assert.equal(fishRadius(0, F, M), 0)
  assert.equal(fishFactor(0, F, M), 1)
  assert.ok(Math.abs(fishRadius(0.001, F, M) / 0.001 - 1) < 1e-3)
})

test('covers shrink steadily with distance but never below the floor', () => {
  let prev = fishScale(0, F, M)
  for (let d = 0.5; d <= 40; d += 0.5) {
    const s = fishScale(d, F, M)
    assert.ok(s < prev, `scale should fall at ${d}`)
    assert.ok(s > M)
    prev = s
  }
})

test('positions keep their order (the mapping never folds back)', () => {
  let prev = 0
  for (let d = 0.25; d <= 40; d += 0.25) {
    const r = fishRadius(d, F, M)
    assert.ok(r > prev)
    prev = r
  }
})

test('fishInverse undoes fishRadius', () => {
  for (const [f, m] of [[F, M], [0.5, 0.4], [3, 0.8]]) {
    for (let d = 0; d <= 30; d += 0.37) assert.ok(Math.abs(fishInverse(fishRadius(d, f, m), f, m) - d) < 1e-6)
  }
})

test('spacing never compresses below its floor, however small the outer covers get', () => {
  assert.equal(spacingMin(0.15), FISHEYE.spacingFloor)
  assert.equal(spacingMin(0.7), 0.7)
})

test('neighbouring covers along a ray never overlap, at any slider setting', () => {
  for (const focus of [range('focus').min, range('focus').max]) {
    for (const spacing of [range('spacing').min, range('spacing').max]) {
      for (const falloff of [range('falloff').min, range('falloff').max]) {
        for (const smallest of [range('smallest').min, range('smallest').max]) {
          const P = focus + spacing
          const m = spacingMin(smallest)
          for (let d = 0; d <= 14; d++) {
            const space = P * (fishRadius(d + 1, falloff, m) - fishRadius(d, falloff, m))
            const needed = (focus * (fishScale(d, falloff, smallest) + fishScale(d + 1, falloff, smallest))) / 2
            assert.ok(space >= needed - 1e-9, `focus ${focus} spacing ${spacing} falloff ${falloff} smallest ${smallest}: overlap at ${d}`)
          }
        }
      }
    }
  }
})
