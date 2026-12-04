import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categoryAt, categoryRuns, runAt, switchTarget } from './categories.js'
import { CATEGORIES } from '../config.js'
import { CATEGORY_OF, MAIL, SHELF_ORDER } from '../data/mail.js'

const COUNT = CATEGORIES.length

test('every email is in one of the categories, and the shelf goes round them in order, each one run', () => {
  const keys = CATEGORIES.map((c) => c.key)
  assert.deepEqual(keys, ['primary', 'social', 'updates', 'promotions'])
  for (const m of MAIL) assert.ok(keys.includes(m.category), `${m.id}: ${m.category}`)
  assert.equal(SHELF_ORDER.length, MAIL.length)
  assert.equal(new Set(SHELF_ORDER).size, MAIL.length)
  // grouped, in CATEGORIES's order, and newest first within each (as MAIL lists them)
  const cats = SHELF_ORDER.map((id) => CATEGORY_OF[id])
  for (let i = 1; i < cats.length; i++) assert.ok(cats[i] >= cats[i - 1], `${SHELF_ORDER[i]} after ${SHELF_ORDER[i - 1]}`)
  for (const c of CATEGORIES) {
    const ids = SHELF_ORDER.filter((id) => MAIL.find((m) => m.id === id).category === c.key)
    assert.ok(ids.length >= 3, `${c.label} has a few (${ids.length})`)
    const inMail = MAIL.filter((m) => m.category === c.key).map((m) => m.id)
    assert.deepEqual(ids, inMail, `${c.label} newest first`)
  }
  // people are Primary; organisations never are
  for (const m of MAIL) assert.equal(m.category === 'primary', !m.org, `${m.id}`)
})

test('the runs: where each category starts on the shelf, and how many it has', () => {
  const runs = categoryRuns(SHELF_ORDER, CATEGORY_OF, COUNT)
  assert.equal(runs.reduce((t, r) => t + r.n, 0), SHELF_ORDER.length)
  assert.equal(runs[0].start, 0)
  for (let k = 1; k < COUNT; k++) assert.equal(runs[k].start, runs[k - 1].start + runs[k - 1].n)
  // a category with all its mail deleted has none
  const noSocial = SHELF_ORDER.filter((id) => CATEGORY_OF[id] !== 1)
  assert.deepEqual(categoryRuns(noSocial, CATEGORY_OF, COUNT)[1], { start: -1, n: 0 })
  assert.equal(categoryAt(SHELF_ORDER, 0, CATEGORY_OF), 0)
  assert.equal(categoryAt(SHELF_ORDER, 99, CATEGORY_OF), -1)
})

test('a turn goes to the next (or the previous) category’s first envelope, the way it was asked, never more than once round', () => {
  const ids = SHELF_ORDER
  const n = ids.length
  const runs = categoryRuns(ids, CATEGORY_OF, COUNT)
  const start = (k) => runs[k].start
  // from the first of Primary: on to Social's first, or back across the seam to Promotions'
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, 0, 1, true), start(1))
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, 0, -1, true), start(3) - n)
  // from the middle of Social: back to Primary's first, on to Updates' first
  const mid = start(1) + 1
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, mid, -1, true), start(0))
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, mid, 1, true), start(2))
  // from Promotions, on round to Primary: the next lap, a few places on, not all the way back
  const promo = start(3) + 1
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, promo, 1, true), n)
  // a lap round: the same, a lap on
  assert.equal(switchTarget(ids, CATEGORY_OF, COUNT, mid + n, 1, true), start(2) + n)
  // it goes the way it was asked, and no further than a lap
  for (let from = -n; from < 2 * n; from++) {
    for (const dir of [1, -1]) {
      const t = switchTarget(ids, CATEGORY_OF, COUNT, from, dir, true)
      assert.ok(t !== null)
      assert.ok(dir > 0 ? t > from : t < from, `${from} ${dir} → ${t}`)
      assert.ok(Math.abs(t - from) < n, `${from} ${dir} → ${t}`)
      const k = CATEGORY_OF[ids[((t % n) + n) % n]]
      const here = CATEGORY_OF[ids[((from % n) + n) % n]]
      assert.equal(k, (here + dir + COUNT) % COUNT, `${from} ${dir}: the next category`)
      assert.equal(((t % n) + n) % n, start(k), 'its first')
    }
  }
  // all of Social deleted: Primary's next is Updates
  const noSocial = ids.filter((id) => CATEGORY_OF[id] !== 1)
  assert.equal(CATEGORY_OF[noSocial[switchTarget(noSocial, CATEGORY_OF, COUNT, 0, 1, true)]], 2)
  // one category left: nowhere to go
  const onlyPrimary = ids.filter((id) => CATEGORY_OF[id] === 0)
  assert.equal(switchTarget(onlyPrimary, CATEGORY_OF, COUNT, 2, 1, true), null)
  // a shelf that doesn't loop: on to a later run, back to an earlier one, never round
  const short = [ids[0], ids[start(1)], ids[start(2)], ids[start(3)]]
  assert.equal(switchTarget(short, CATEGORY_OF, COUNT, 0, 1, false), 1)
  assert.equal(switchTarget(short, CATEGORY_OF, COUNT, 0, -1, false), null)
  assert.equal(switchTarget(short, CATEGORY_OF, COUNT, 3, 1, false), null)
  assert.equal(switchTarget([], CATEGORY_OF, COUNT, 0, 1, true), null)
})

test('the run a card is in, on its own lap', () => {
  const ids = SHELF_ORDER
  const n = ids.length
  const runs = categoryRuns(ids, CATEGORY_OF, COUNT)
  const mid = runs[2].start + 2
  assert.deepEqual(runAt(ids, CATEGORY_OF, COUNT, mid, true), { cat: 2, start: runs[2].start, n: runs[2].n })
  assert.deepEqual(runAt(ids, CATEGORY_OF, COUNT, mid + n, true), { cat: 2, start: runs[2].start + n, n: runs[2].n })
  assert.deepEqual(runAt(ids, CATEGORY_OF, COUNT, -1, true), { cat: 3, start: runs[3].start - n, n: runs[3].n })
  assert.equal(runAt([], CATEGORY_OF, COUNT, 0, true), null)
})
