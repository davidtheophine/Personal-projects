import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGE_LOOKS, arrivedAt, freezeOrder, pageDrag, pageLook, pagesFrom, settlePage } from './pages.js'
import { MAX_PAGES, PAGER } from './config.js'
import { DEFAULT_LOOK, TEMPLATES } from '../engine/look.js'
import { OPEN } from './islandGeometry.js'

const W = OPEN.width

test('every page has its own bottle, the nearest in the base design', () => {
  assert.equal(PAGE_LOOKS.length, MAX_PAGES)
  const kinds = PAGE_LOOKS.map((l) => l.kind)
  assert.equal(new Set(kinds).size, kinds.length, `repeated designs: ${kinds}`)
  assert.equal(kinds[0], 'longneck')
  assert.equal(PAGE_LOOKS[0].glass, 'flint')
  assert.equal(PAGE_LOOKS[0].cap, DEFAULT_LOOK.cap)
  assert.deepEqual(kinds, TEMPLATES.slice(0, MAX_PAGES).map((t) => t.design.kind))
  // complete looks: nothing carries over from the bottle before (a Belgian after the heritage
  // ale must not keep its diamond band)
  for (const l of PAGE_LOOKS) for (const k of Object.keys(DEFAULT_LOOK)) assert.ok(k in l, `${l.kind} lacks ${k}`)
  // the base bottle is smooth; every other page wears a texture of its own
  assert.equal(pageLook(0).emboss, 'none')
  const textures = PAGE_LOOKS.slice(1).map((l) => l.emboss)
  assert.ok(textures.every((e) => e !== 'none'), `${textures}`)
  assert.equal(new Set(textures).size, textures.length, `repeated textures: ${textures}`)
  assert.ok(PAGE_LOOKS.every((l) => l.fill >= 0.83), 'every bottle filled to its shoulder')
  assert.equal(pageLook(MAX_PAGES).kind, pageLook(0).kind) // wraps, never throws
})

test('the page order is frozen nearest first; walking re-measures but never reshuffles', () => {
  const bars = [
    { id: 'a', name: 'A', distance: 100 },
    { id: 'b', name: 'B', distance: 200 },
    { id: 'c', name: 'C', distance: 300 },
  ]
  const order = freezeOrder(bars, 2)
  assert.deepEqual(order, ['a', 'b'])
  // later, C is nearest and B has dropped behind A: the pages keep their places
  const later = [
    { id: 'c', name: 'C', distance: 50 },
    { id: 'a', name: 'A', distance: 120 },
    { id: 'b', name: 'B', distance: 90 },
  ]
  const pages = pagesFrom(order, later)
  assert.deepEqual(pages.map((b) => b.id), ['a', 'b'])
  assert.equal(pages[1].distance, 90)
  assert.deepEqual(pagesFrom(order, []), [])
  assert.deepEqual(freezeOrder(null, 3), [])
})

test('arrival at the picked bar has hysteresis', () => {
  assert.equal(arrivedAt(false, 30, 25, 40), false)
  assert.equal(arrivedAt(false, 24, 25, 40), true)
  assert.equal(arrivedAt(true, 39, 25, 40), true)
  assert.equal(arrivedAt(true, 41, 25, 40), false)
  assert.equal(arrivedAt(true, NaN, 25, 40), true)
})

test('a drag follows the finger, with resistance past the first and last page', () => {
  assert.equal(pageDrag(-60, 0, 8, W), -60) // toward the next page: 1:1
  assert.equal(pageDrag(60, 3, 8, W), 60)
  const pastFirst = pageDrag(120, 0, 8, W)
  assert.ok(pastFirst > 0 && pastFirst < 120 * 0.6, `${pastFirst}`)
  const pastLast = pageDrag(-120, 7, 8, W)
  assert.ok(pastLast < 0 && pastLast > -120 * 0.6, `${pastLast}`)
  // a lone page only stretches
  assert.ok(Math.abs(pageDrag(-80, 0, 1, W)) < 80 * 0.6)
})

test('a release turns the page by distance or by flick, and never past the ends', () => {
  const far = -W * (PAGER.commit + 0.05)
  assert.equal(settlePage(0, 8, far, 0, W), 1)
  assert.equal(settlePage(2, 8, -far, 0, W), 1)
  assert.equal(settlePage(0, 8, -W * 0.2, 0, W), 0) // too short: springs back
  assert.equal(settlePage(0, 8, -24, -900, W), 1) // a flick
  assert.equal(settlePage(4, 8, 24, 900, W), 3)
  assert.equal(settlePage(0, 8, 40, 900, W), 0) // nothing before the first
  assert.equal(settlePage(7, 8, -W, -900, W), 7) // or after the last
  assert.equal(settlePage(0, 1, -W, -900, W), 0)
})
