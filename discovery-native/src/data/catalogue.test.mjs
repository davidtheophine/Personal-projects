import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATALOGUE } from './catalogue.generated.js'
import { CURATED, START_ARTIST } from './curated.js'
import { COLS, ROWS } from '../lib/board.js'

test('one album per board cell', () => {
  assert.equal(CATALOGUE.length, COLS * ROWS)
})

test('no album appears twice', () => {
  const keys = CATALOGUE.map((a) => `${a.artist} — ${a.song}`.toLowerCase())
  assert.equal(new Set(keys).size, keys.length)
})

test('every curated album is on the board, including the one the grid opens on', () => {
  for (const c of CURATED) {
    assert.ok(CATALOGUE.some((a) => a.artist === c.artist && a.song === c.song), `${c.artist} — ${c.song} is missing`)
  }
  assert.ok(CATALOGUE.some((a) => a.artist === START_ARTIST))
})

test('every album has what the grid and player need', () => {
  for (const a of CATALOGUE) {
    for (const k of ['genre', 'artist', 'song', 'cover']) assert.ok(a[k], `${JSON.stringify(a)} has no ${k}`)
    assert.ok(a.x >= 0 && a.x <= 1 && a.y >= 0 && a.y <= 1, `${a.genre} is off the map`)
    assert.match(a.color, /^#[0-9a-f]{6}$/)
  }
})

test('the board is laid out by genre map position: rows run top to bottom, cells left to right', () => {
  let prevRowY = -Infinity
  for (let r = 0; r < ROWS; r++) {
    const row = CATALOGUE.slice(r * COLS, (r + 1) * COLS)
    for (let c = 1; c < COLS; c++) assert.ok(row[c].x >= row[c - 1].x, `row ${r} isn't sorted left to right`)
    const meanY = row.reduce((s, a) => s + a.y, 0) / COLS
    assert.ok(meanY >= prevRowY, `row ${r} sits above the row before it`)
    prevRowY = meanY
  }
})
