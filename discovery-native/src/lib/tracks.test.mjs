import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GENRE_POINTS, INITIAL_ALBUM } from '../data/genres.js'
import { COVER_COLORS } from '../data/coverColors.generated.js'
import { COLS } from './board.js'
import { stepAlong, durationFor, formatTime } from './tracks.js'

test('skip and back move to the neighbouring genre along the same board row, wrapping around it', () => {
  const a = INITIAL_ALBUM
  const row = Math.floor(a / COLS)
  let b = a
  const seen = new Set()
  for (let i = 0; i < COLS; i++) {
    b = stepAlong(b, 1)
    assert.equal(Math.floor(b / COLS), row)
    seen.add(b)
  }
  assert.equal(b, a) // a full row of skips comes back round
  assert.equal(seen.size, COLS)
  assert.equal(stepAlong(stepAlong(a, 1), -1), a)
})

test('the grid opens on Frank Ocean · White Ferrari', () => {
  assert.equal(GENRE_POINTS[INITIAL_ALBUM].artist, 'Frank Ocean')
  assert.equal(GENRE_POINTS[INITIAL_ALBUM].song, 'White Ferrari')
})

test('each track gets a stable, plausible song length', () => {
  for (let i = 0; i < GENRE_POINTS.length; i++) {
    const d = durationFor(i)
    assert.equal(d, durationFor(i))
    assert.ok(d >= 20 && d < 1800, `track ${i} is ${d}s`)
  }
})

test('times read like a player: m:ss', () => {
  assert.equal(formatTime(0), '0:00')
  assert.equal(formatTime(15.9), '0:15')
  assert.equal(formatTime(156), '2:36')
  assert.equal(formatTime(600), '10:00')
})

test('every album has a background colour for the player', () => {
  assert.equal(COVER_COLORS.length, GENRE_POINTS.length)
  for (const c of COVER_COLORS) assert.match(c, /^#[0-9a-f]{6}$/i)
})
