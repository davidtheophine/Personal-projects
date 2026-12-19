import { test } from 'node:test'
import assert from 'node:assert/strict'
import { declination } from './declination.js'

// Reference values: NOAA's WMM2025 calculator for early 2026 (rounded); a degree of slack.
const CASES = [
  ['Toronto', 43.65, -79.38, -9.6],
  ['Calgary', 51.05, -114.07, 13.2],
  ['Denver', 39.74, -104.99, 7.5],
  ['London', 51.51, -0.13, 1.0],
  ['San Francisco', 37.77, -122.42, 12.8],
]

for (const [name, lat, lon, want] of CASES) {
  test(`declination at ${name} ≈ ${want}°`, () => {
    const d = declination(lat, lon, { year: 2026.0 })
    assert.ok(Math.abs(d - want) < 1.2, `${name}: ${d.toFixed(2)}° (want about ${want}°)`)
  })
}

test('bad input gives 0', () => {
  assert.equal(declination(NaN, 10), 0)
})
