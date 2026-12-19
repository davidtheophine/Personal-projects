import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REGIONS, DIAL } from './regions.generated.js'
import { CATALOGUE } from './catalogue.generated.js'
import { COLS, ROWS, ROW_STEP, cellCentre, wrapNear } from '../lib/board.js'

const H = ROWS * ROW_STEP
const dist = (a, b) => Math.hypot(wrapNear(a.x - b.x, COLS), wrapNear(a.y - b.y, H))
const cell = (album) => cellCentre(album % COLS, Math.floor(album / COLS), 1)

test('the map has a dozen or so named regions, each named once', () => {
  assert.ok(REGIONS.length >= 10, `${REGIONS.length} regions`)
  assert.equal(new Set(REGIONS.map((r) => r.name)).size, REGIONS.length)
})

test('no two region names sit on top of each other', () => {
  for (const a of REGIONS) for (const b of REGIONS) if (a !== b) assert.ok(dist(a, b) >= 2.5, `${a.name} and ${b.name}`)
})

test('each name sits over its own patch of genres', () => {
  for (const r of REGIONS) {
    assert.ok(r.cells.length >= 4)
    const near = r.cells.filter((album) => dist(r, cell(album)) < 2.5)
    assert.ok(near.length >= 2, `${r.name} is ${near.length ? 'thinly' : 'not'} over its patch`)
    for (const album of r.cells) assert.ok(album >= 0 && album < CATALOGUE.length)
  }
})

test("each region's home is a cover of its own, near its name", () => {
  for (const r of REGIONS) {
    assert.ok(r.cells.includes(r.home), `${r.name}'s home isn't in its patch`)
    assert.ok(dist(r, cell(r.home)) < 1.6, `${r.name}'s home is ${dist(r, cell(r.home)).toFixed(2)} tiles from its name`)
  }
})

test('the dial has every region once, round a loop that goes once round the globe west to east', () => {
  assert.deepEqual([...DIAL].sort((a, b) => a - b), REGIONS.map((_, i) => i))
  let east = 0
  DIAL.forEach((i, k) => {
    const a = REGIONS[i]
    const b = REGIONS[DIAL[(k + 1) % DIAL.length]]
    east += wrapNear(b.x - a.x, COLS)
    assert.ok(dist(a, b) < 5, `${a.name} → ${b.name} is a long way round`)
  })
  assert.ok(Math.abs(east - COLS) < 1e-6, `the loop goes ${east.toFixed(2)} tiles east`)
})
