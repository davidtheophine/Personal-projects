import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TAP } from '../config.js'
import { isMoving, tapSelects, settlesAfterTouch, dragPan } from './touch.js'

test("a touch in a spring's invisible tail counts as the grid resting", () => {
  assert.equal(isMoving(100.8, 50, 100, 50, TAP.restPx), false) // 0.8pt left to go
  assert.equal(isMoving(100, 51.9, 100, 50, TAP.restPx), false)
  assert.equal(isMoving(112, 50, 100, 50, TAP.restPx), true)
})

test('a tap while a tapped tile is still sliding in selects the newly tapped tile', () => {
  assert.equal(tapSelects(true, true), true)
})

test('a tap that stops a throw only stops it', () => {
  assert.equal(tapSelects(true, false), false)
})

test('a tap on a resting grid selects', () => {
  assert.equal(tapSelects(false, false), true)
})

test('a touch that stopped a glide lands it on a tile, unless a tap already chose one', () => {
  assert.equal(settlesAfterTouch(false, true, false), true)
  assert.equal(settlesAfterTouch(false, true, true), false)
  assert.equal(settlesAfterTouch(true, true, false), false) // a drag lands itself on release
  assert.equal(settlesAfterTouch(false, false, false), false)
})

test('the first drag sample moves the content with the finger', () => {
  // RNGH zeroes the translation when the pan activates, so the first update's
  // translation is real finger movement, not slop
  assert.equal(dragPan(100, 6, 0, 1), 94)
})

test('a pinch mid-drag leaves the content under a still finger', () => {
  assert.equal(dragPan(5, 40, 40, 99), 5) // the zoom (P) changed, the finger didn't move
  assert.equal(dragPan(5, 50, 40, 10), 4) // finger movement is read at the current zoom
})
