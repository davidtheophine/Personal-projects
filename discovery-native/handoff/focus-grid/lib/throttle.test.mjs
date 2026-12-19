import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trailingThrottle } from './throttle.js'

test('the first change shows at once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const shown = []
  const show = trailingThrottle((v) => shown.push(v), 120)
  show(1)
  assert.deepEqual(shown, [1])
})

test('rapid changes show at most once per window, and the last one always lands', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  const shown = []
  const show = trailingThrottle((v) => shown.push(v), 120)
  show(1) // t=0 → shown now
  t.mock.timers.tick(30)
  show(2)
  t.mock.timers.tick(30)
  show(3) // t=60, still inside the window
  assert.deepEqual(shown, [1])
  t.mock.timers.tick(60) // t=120 → the latest (3) lands; 2 is skipped
  assert.deepEqual(shown, [1, 3])
  t.mock.timers.tick(10)
  show(4) // t=130, inside the new window
  t.mock.timers.tick(110) // t=240
  assert.deepEqual(shown, [1, 3, 4])
  t.mock.timers.tick(500)
  show(5) // long after: shows at once
  assert.deepEqual(shown, [1, 3, 4, 5])
})
