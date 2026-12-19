import test from 'node:test'
import assert from 'node:assert/strict'
import { createGestureRouter } from './gestures.js'

const make = (hitStick = null) => createGestureRouter({ bandTop: 60, bandBottom: 150, holdMs: 70, twoFingerDistance: 60, hitStick })
// what a touch did (touchDown/touchRelease only aim a held stick, so most tests skip them)
const types = (r) => r.drain().map((a) => a.type).filter((t) => t !== 'touchDown' && t !== 'touchRelease')
const all = (r) => r.drain().map((a) => a.type)
// the stick lies across y 700..720
const onStick = (x, y) => y > 700 && y < 720

test('a touch in the sea band pulls the water', () => {
  const r = make()
  r.down(1, 100, 100, 0)
  r.move(1, 100, 200, 0.1)
  r.up(1, 0.2)
  assert.deepEqual(types(r), ['pullStart', 'pullMove', 'pullEnd'])
})

test('a drawing touch is held back for the hold time, then flushed in order', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.move(1, 110, 400, 0.03)
  assert.deepEqual(types(r), [])
  r.move(1, 120, 400, 0.08)
  const out = r.drain()
  assert.deepEqual(out.map((a) => a.type), ['strokeBegin', 'strokeMove', 'strokeMove'])
  assert.equal(out[0].x, 100)
  r.up(1, 0.2)
  assert.deepEqual(types(r), ['strokeEnd'])
})

test('tick commits a resting finger so a press still digs', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.tick(0.05)
  assert.deepEqual(types(r), [])
  r.tick(0.08)
  assert.deepEqual(types(r), ['strokeBegin'])
})

test('a quick tap presses a dimple', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.up(1, 0.04)
  assert.deepEqual(types(r), ['strokeBegin', 'strokeEnd'])
})

test('a second finger inside the hold makes it a two-finger gesture with no mark', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.move(1, 100, 405, 0.02)
  r.down(2, 200, 400, 0.04)
  r.move(1, 100, 440, 0.1)
  r.move(2, 200, 440, 0.1)
  assert.deepEqual(types(r), [])
  r.move(1, 100, 470, 0.15)
  r.move(2, 200, 470, 0.15)
  const out = r.drain()
  assert.deepEqual(out.map((a) => a.type), ['wave'])
  assert.ok(out[0].vy > 0)
  r.move(1, 100, 600, 0.3)
  r.move(2, 200, 600, 0.3)
  assert.deepEqual(types(r), [], 'only one wave per gesture')
  r.up(1, 0.4)
  r.up(2, 0.4)
  assert.equal(r.mode, 'idle')
})

test('two fingers moving up or sideways do nothing', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.down(2, 200, 400, 0.01)
  r.move(1, 300, 300, 0.2)
  r.move(2, 400, 300, 0.2)
  r.up(1, 0.3)
  r.up(2, 0.3)
  assert.deepEqual(types(r), [])
})

test('once drawing, a second finger is ignored', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.tick(0.1)
  r.drain()
  r.down(2, 200, 400, 0.2)
  r.move(2, 200, 600, 0.3)
  r.move(1, 120, 400, 0.3)
  assert.deepEqual(types(r), ['strokeMove'])
})

test('cancel ends the stroke or the pull', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  r.tick(0.1)
  r.drain()
  r.cancel(1, 0.2)
  assert.deepEqual(types(r), ['strokeEnd'])
  r.down(3, 100, 100, 1)
  r.cancel(3, 1.1)
  const out = r.drain()
  assert.deepEqual(out.map((a) => a.type), ['pullStart', 'pullEnd'])
  assert.equal(out[1].vy, 0)
})

test('a drawing touch says so at once, so a held stick can fly to the finger during the hold', () => {
  const r = make()
  r.down(1, 100, 400, 0)
  const out = r.drain()
  assert.deepEqual(out.map((a) => a.type), ['touchDown'])
  assert.equal(out[0].x, 100)
  r.down(2, 200, 400, 0.03)
  assert.deepEqual(all(r), ['touchRelease'], 'and lets go of it when it turns into a two-finger wash')
})

test('a tap on the stick lying on the sand picks it up, and leaves no mark', () => {
  const r = make(onStick)
  r.down(1, 200, 710, 0)
  r.move(1, 203, 712, 0.05)
  r.tick(0.2)
  assert.deepEqual(all(r), [])
  r.up(1, 0.25)
  assert.deepEqual(all(r), ['stickTap'])
  assert.equal(r.mode, 'idle')
})

test('dragging the stick slides it instead of drawing', () => {
  const r = make(onStick)
  r.down(1, 200, 710, 0)
  r.move(1, 230, 690, 0.1)
  const out = r.drain()
  assert.deepEqual(out.map((a) => a.type), ['stickDragStart', 'stickDragMove'])
  assert.deepEqual([out[0].x, out[0].y], [200, 710], 'grabbed where the finger landed')
  r.move(1, 260, 650, 0.2)
  r.up(1, 0.3)
  assert.deepEqual(all(r), ['stickDragMove', 'stickDragEnd'])
})

test('a touch beside the stick draws as usual, and two fingers that start on it still wash', () => {
  const r = make(onStick)
  r.down(1, 200, 760, 0)
  r.tick(0.1)
  assert.deepEqual(types(r), ['strokeBegin'])
  r.up(1, 0.2)
  r.drain()
  r.down(1, 150, 710, 1)
  r.down(2, 250, 712, 1.02)
  r.move(1, 150, 790, 1.2)
  r.move(2, 250, 792, 1.2)
  assert.deepEqual(all(r), ['wave'])
})

