import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coverMorph, glassAmount, glassGoneAt } from './morph.js'

const START = 160 // the grid cover in focus
const END = 354 // the player art
const CORNER = 8
const drawnRadius = (m) => m.radius * m.scale
const drawnSize = (m) => m.scale * END

test('the morph starts as the exact grid circle and ends as the square art', () => {
  const a = coverMorph(0, START, END, CORNER, 0.5)
  assert.ok(Math.abs(drawnSize(a) - START) < 1e-9)
  assert.ok(Math.abs(drawnRadius(a) - START / 2) < 1e-9)
  assert.ok(Math.abs(a.round - 1) < 1e-9)
  const b = coverMorph(1, START, END, CORNER, 0.5)
  assert.equal(b.scale, 1)
  assert.ok(Math.abs(drawnRadius(b) - CORNER) < 1e-9)
  assert.ok(Math.abs(b.round - (2 * CORNER) / END) < 1e-9)
})

test('the cover grows steadily through the morph', () => {
  let prev = 0
  for (let t = 0; t <= 1; t += 0.05) {
    const s = drawnSize(coverMorph(t, START, END, CORNER, 0.5))
    assert.ok(s > prev)
    prev = s
  }
})

test('the corners square off across the whole grow, never in a burst (no 5% step carries an eighth of it)', () => {
  for (const squaring of [0.3, 0.55, 0.8]) {
    let prev = 1
    for (let t = 0.05; t <= 1.0001; t += 0.05) {
      const round = coverMorph(t, START, END, CORNER, squaring).round
      assert.ok(round <= prev + 1e-12, 'only ever squarer as it grows')
      assert.ok(prev - round < 0.125, `squaring ${squaring}: ${(prev - round).toFixed(3)} of the shape in one 5% step at t ${t.toFixed(2)}`)
      prev = round
    }
  }
})

test('a higher squaring keeps it round for longer', () => {
  const round = (squaring) => coverMorph(0.3, START, END, CORNER, squaring).round
  assert.ok(round(1) > round(0.55) && round(0.55) > round(0), `${round(0)}, ${round(0.55)}, ${round(1)}`)
})

test('from a square tile it starts as that tile, and ends as the same art', () => {
  const a = coverMorph(0, START, END, CORNER, 0.5, 0.42)
  assert.ok(Math.abs(drawnSize(a) - START) < 1e-9)
  assert.ok(Math.abs(a.round - 0.42) < 1e-9, 'the tile\'s own corners')
  const b = coverMorph(1, START, END, CORNER, 0.5, 0.42)
  assert.ok(Math.abs(drawnRadius(b) - CORNER) < 1e-9)
  let prev = a.round
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const r = coverMorph(t, START, END, CORNER, 0.5, 0.42).round
    assert.ok(r <= prev + 1e-12, 'only ever squarer as it grows')
    prev = r
  }
})

test('a spring overshoot past 1 keeps the square corners', () => {
  const m = coverMorph(1.04, START, END, CORNER, 0.5)
  assert.ok(m.scale > 1)
  assert.ok(Math.abs(drawnRadius(m) - CORNER) < 1e-9)
})

test('the cover is the full glass ball where it leaves the grid, and plain art well before full size', () => {
  for (const squaring of [0, 0.3, 0.55, 1]) {
    assert.equal(glassAmount(0, squaring), 1)
    let prev = 1
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const a = glassAmount(t, squaring)
      assert.ok(a <= prev + 1e-12, 'the glass only ever thins as the cover grows')
      prev = a
      if (t >= glassGoneAt(squaring)) assert.equal(a, 0)
    }
    assert.ok(glassGoneAt(squaring) <= 0.8)
  }
})

test('most of the glass sits on a cover that is still nearly round', () => {
  for (const squaring of [0.3, 0.55, 1]) {
    for (let t = 0; t <= 1.0001; t += 0.01) {
      if (glassAmount(t, squaring) < 0.6) continue
      const round = coverMorph(t, 182, 354, 8, squaring).round
      assert.ok(round > 0.85, `squaring ${squaring}, t ${t.toFixed(2)}: glass on a cover only ${round.toFixed(2)} round`)
    }
  }
})
