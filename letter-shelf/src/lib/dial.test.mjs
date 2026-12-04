import { test } from 'node:test'
import assert from 'node:assert/strict'
import { angleAt, angleOf, categoryStep, geometryFor, inBox, rimTicks, rulerTicks, slotOffset, turnBetween } from './dial.js'
import { CATEGORIES, DIAL } from '../config.js'
import { CATEGORY_OF, SHELF_ORDER } from '../data/mail.js'

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b}`)
const DEG = Math.PI / 180
const view = { w: 402, h: 874 }
const ARC = geometryFor(0, view, DIAL)
const CORNER = geometryFor(1, view, DIAL)
const at = (G, o, r) => ({ x: G.cx + Math.cos(angleOf(o, G)) * r, y: G.cy + Math.sin(angleOf(o, G)) * r })

test('the arc along the foot: shallow and low, the current category at its top, the next to its right, the names with room', () => {
  const G = ARC
  close(G.p, -90 * DEG, 1e-12)
  assert.equal(G.f, 1)
  const rl = G.R + G.labelGap
  const cur = at(G, slotOffset(0, 0, G), rl)
  const next = at(G, slotOffset(1, 0, G), rl)
  const prev = at(G, slotOffset(-1, 0, G), rl)
  close(cur.x, view.w / 2, 1e-9, 'centred')
  assert.ok(next.x > cur.x && prev.x < cur.x, 'the next to the right, the one before to the left')
  assert.ok(cur.y < view.h - 60 && next.y < view.h - 40, 'clear of the home indicator')
  // the names have room: neighbours' middles further apart than the two longest halves and a gap
  const longest = 'Promotions'.length * DIAL.font * 0.56 * 1.1
  const other = 'Primary'.length * DIAL.font * 0.56
  assert.ok(Math.hypot(next.x - cur.x, next.y - cur.y) - (longest + other) / 2 > 30, 'room between names')
  // shallow
  const sag = G.R - Math.sqrt(G.R ** 2 - DIAL.arc.span ** 2)
  assert.ok(sag > 10 && sag < 40, `${sag.toFixed(1)} pt of curve`)
  assert.ok(DIAL.footer >= DIAL.arc.crest + DIAL.arc.labelGap + DIAL.font && DIAL.footer < 120)
  // a whole number of lines to a category, so a longer one falls on each
  close(G.step / G.every, G.perSlot, 1e-9)
})

test('the corner: tucked into the bottom-right, the current one up and to the left of it, the next below it (a thumb sweeping up goes on)', () => {
  const G = CORNER
  close(G.p, -135 * DEG, 1e-12)
  assert.equal(G.f, -1)
  const rl = G.R + G.labelGap
  const cur = at(G, slotOffset(0, 0, G), rl)
  const next = at(G, slotOffset(1, 0, G), rl)
  const prev = at(G, slotOffset(-1, 0, G), rl)
  assert.ok(cur.x < view.w && cur.y < view.h, 'on screen')
  assert.ok(next.y > cur.y && next.x < cur.x, 'the next below and left')
  assert.ok(prev.y < cur.y && prev.x > cur.x, 'the one before above and right')
  // a thumb sweeping up the arc (clockwise) turns it on: the dial's marks follow the finger, so the
  // change in c for a turn d is −f·d/step
  const d = 10 * DEG
  assert.ok((-G.f * d) / G.step > 0, 'clockwise is on')
  // and it's small: its reach within the corner, the shelf's room above it the same as the arc's
  assert.ok(G.touch.w <= 190 && G.touch.x + G.touch.w === view.w && G.touch.y + G.touch.h === view.h)
  assert.ok(rl < view.h - (view.h - DIAL.footer) + 60, 'its names near the corner')
})

test('angles the short way round, and categories the short way round the dial', () => {
  close(turnBetween(170 * DEG, -170 * DEG), 20 * DEG, 1e-12)
  close(turnBetween(-170 * DEG, 170 * DEG), -20 * DEG, 1e-12)
  close(angleAt(100, 0, 100, 100), -90 * DEG, 1e-12)
  assert.equal(categoryStep(0, 1, 4, 1), 1)
  assert.equal(categoryStep(0, 3, 4, 1), -1)
  assert.equal(categoryStep(3, 0, 4, 1), 1)
  assert.equal(categoryStep(0, 2, 4, -1), -2)
})

test('the lines at rest turn with the dial, a longer one on each category', () => {
  for (const G of [ARC, CORNER]) {
    const ticks = rimTicks(0, G)
    for (const t of ticks) assert.ok(Math.abs(t.o) <= G.reach + 1e-9)
    // one at the focus, a major
    assert.ok(ticks.some((t) => t.major && Math.abs(t.o) < 1e-9))
    // turned on by a third of a slot, every line has gone a third of a slot the previous way
    const turned = rimTicks(1 / 3, G)
    for (const t of turned) assert.ok(ticks.some((u) => Math.abs(u.o - G.step / 3 - t.o) < 1e-9) || Math.abs(t.o + G.step / 3) > G.reach - 1e-9)
  }
})

test('held, the ruler: one continuous run of every envelope, the lines spreading apart, a short one between each two', () => {
  const ids = SHELF_ORDER
  const n = ids.length
  const G = ARC
  for (const U of [0, 3, 3.4, n - 1, n + 2]) {
    const ticks = rulerTicks(U, G.per, ids, CATEGORY_OF, G.reach, true)
    const mails = ticks.filter((t) => t.kind === 'mail')
    // evenly spaced, no gaps between categories
    for (const t of mails) close(t.o, (t.k - U) * G.per, 1e-12)
    for (let i = 1; i < mails.length; i++) close(mails[i].o - mails[i - 1].o, G.per, 1e-9)
    const top = mails.find((t) => Math.abs(t.o) < G.per / 2)
    assert.equal(top.k, Math.round(U))
    // a short one halfway between each two
    for (const t of ticks.filter((x) => x.kind === 'minor')) close(t.o, (t.k - U) * G.per, 1e-12)
    // each category's first marked
    for (const t of mails) {
      const i = ((t.k % n) + n) % n
      assert.equal(t.start, CATEGORY_OF[ids[i]] !== CATEGORY_OF[ids[(i - 1 + n) % n]], `${ids[i]}`)
    }
  }
  // the zoom: the envelopes' lines `zoom` times as far apart as the lines at rest, so as it opens the
  // lines already there spread apart and the short ones grow into the room between
  close(G.per, G.every * DIAL.zoom, 1e-12)
  // round the loop: past the last, the first again; a shelf that doesn't loop stops at its ends
  const seam = rulerTicks(n - 0.5, G.per, ids, CATEGORY_OF, 3 * G.per, true).filter((t) => t.kind === 'mail').map((t) => ((t.k % n) + n) % n)
  assert.ok(seam.includes(0) && seam.includes(n - 1))
  assert.ok(rulerTicks(0, G.per, ids, CATEGORY_OF, G.reach, false).every((t) => t.k >= 0))
  assert.equal(CATEGORIES.length, 4)
})

test('a finger is on the dial in its patch of the screen', () => {
  assert.ok(inBox(200, view.h - 30, ARC.touch, 0))
  assert.ok(!inBox(200, view.h - DIAL.footer - 40, ARC.touch, 0))
  assert.ok(inBox(view.w - 30, view.h - 30, CORNER.touch, 0))
  assert.ok(!inBox(100, view.h - 30, CORNER.touch, 0))
})
