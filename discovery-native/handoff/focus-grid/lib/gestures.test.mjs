import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragPan, isMoving, settlesAfterTouch, tapSelects } from './gestures.js'

test("a touch in a spring's invisible tail counts as the grid resting", () => {
  assert.equal(isMoving(0, 0, 0.005, 0, 0.01), false)
  assert.equal(isMoving(0, 0, 0.5, 0, 0.01), true)
})

test('taps: select on a resting grid or over a tap-slide; a tap that stops a throw only stops it', () => {
  assert.equal(tapSelects(false, false), true)
  assert.equal(tapSelects(true, true), true)
  assert.equal(tapSelects(true, false), false)
})

test('a touch that stopped a glide lands it on an item, unless a tap already chose one', () => {
  assert.equal(settlesAfterTouch(false, true, false), true)
  assert.equal(settlesAfterTouch(false, true, true), false)
  assert.equal(settlesAfterTouch(true, true, false), false) // it became a drag: the drag's end lands it
})

test('the content follows the finger, and a pinch mid-drag leaves it under a still finger', () => {
  assert.equal(dragPan(5, -100, 0, 200), 5.5) // finger 100 pt left at 200 pt per tile: the pan moves half a tile right
  assert.equal(dragPan(5.5, -100, -100, 400), 5.5) // the finger holds still while the zoom doubles
})
