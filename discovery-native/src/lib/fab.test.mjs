import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FAB } from '../config.js'
import { fabRect } from './fab.js'

test('the FAB is one fixed size, centred above the home indicator', () => {
  const r = fabRect(402, 874, 34)
  assert.equal(r.width, FAB.width)
  assert.equal(r.height, FAB.height)
  assert.equal(r.x + r.width / 2, 201)
  assert.equal(r.y + r.height, 874 - 34 - FAB.bottomGap)
})

test('on a narrow phone it keeps its side margins instead', () => {
  const r = fabRect(320, 568, 0)
  assert.equal(r.width, 320 - 2 * FAB.sideMargin)
  assert.equal(r.x, FAB.sideMargin)
})
