// Ported from v1 (beer-compass/test/geo.test.js, Vitest) to node:test, plus new cases below.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  bearing,
  destination,
  distanceMetres,
  formatDistance,
  shortestDelta,
  walkMinutes,
  wrap180,
  wrap360,
} from './geo.js'

// Vitest's toBeCloseTo(expected, digits): |a - b| < 10^-digits / 2
const close = (actual, expected, digits = 2) =>
  assert.ok(
    Math.abs(actual - expected) < 10 ** -digits / 2,
    `expected ${actual} to be close to ${expected} (${digits} digits)`,
  )

// Real coordinates, so the numbers can be checked against a map.
const CN_TOWER = { lat: 43.6426, lon: -79.3871 }
const BLACK_BULL = { lat: 43.6496014, lon: -79.3932608 }
const UNION = { lat: 43.6453, lon: -79.3806 }

describe('distanceMetres', () => {
  it('is zero for a point against itself', () => {
    assert.equal(distanceMetres(CN_TOWER, CN_TOWER), 0)
  })

  it('matches a known short hop (CN Tower to Union, ~600m)', () => {
    assert.ok(distanceMetres(CN_TOWER, UNION) > 500)
    assert.ok(distanceMetres(CN_TOWER, UNION) < 700)
  })

  it('is symmetric', () => {
    close(distanceMetres(CN_TOWER, BLACK_BULL), distanceMetres(BLACK_BULL, CN_TOWER), 6)
  })

  it('gets a degree of latitude about right (111km)', () => {
    const d = distanceMetres({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })
    assert.ok(d > 110000)
    assert.ok(d < 112000)
  })
})

describe('bearing', () => {
  it('is 0 for due north', () => {
    close(bearing({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }), 0, 4)
  })

  it('is 90 for due east', () => {
    close(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }), 90, 4)
  })

  it('is 180 for due south', () => {
    close(bearing({ lat: 1, lon: 0 }, { lat: 0, lon: 0 }), 180, 4)
  })

  it('is 270 for due west', () => {
    close(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: -1 }), 270, 4)
  })

  it('always returns 0..360', () => {
    for (const target of [BLACK_BULL, UNION, { lat: -33, lon: 151 }, { lat: 64, lon: -21 }]) {
      const b = bearing(CN_TOWER, target)
      assert.ok(b >= 0)
      assert.ok(b < 360)
    }
  })

  it('points north-west from the CN Tower to the Black Bull', () => {
    // the pub is north and west of the tower
    const b = bearing(CN_TOWER, BLACK_BULL)
    assert.ok(b > 280)
    assert.ok(b < 360)
  })
})

describe('wrap180', () => {
  it('leaves values already in range alone', () => {
    assert.equal(wrap180(0), 0)
    assert.equal(wrap180(90), 90)
    assert.equal(wrap180(-90), -90)
  })

  it('folds values past a half turn', () => {
    close(wrap180(190), -170, 10)
    close(wrap180(-190), 170, 10)
    close(wrap180(360), 0, 10)
    close(wrap180(540), 180, 10)
  })

  it('handles many turns', () => {
    close(wrap180(720 + 45), 45, 10)
    close(wrap180(-720 - 45), -45, 10)
  })
})

describe('shortestDelta', () => {
  it('takes the short way round, never the long way', () => {
    close(shortestDelta(350, 10), 20, 10)
    close(shortestDelta(10, 350), -20, 10)
  })

  it('is zero for no change', () => {
    assert.equal(shortestDelta(123, 123), 0)
  })

  it('never exceeds a half turn', () => {
    for (let from = 0; from < 360; from += 17) {
      for (let to = 0; to < 360; to += 23) {
        assert.ok(Math.abs(shortestDelta(from, to)) <= 180.0000001)
      }
    }
  })
})

describe('walkMinutes', () => {
  it('is about 12 minutes for a kilometre', () => {
    assert.equal(walkMinutes(1000), 12)
  })

  it('never rounds down to zero for a real distance', () => {
    assert.equal(walkMinutes(5), 1)
  })
})

describe('formatDistance', () => {
  it('uses metres under a kilometre', () => {
    assert.equal(formatDistance(120), '120 m')
    assert.equal(formatDistance(940), '940 m')
  })

  it('rounds metres to a readable step', () => {
    assert.equal(formatDistance(126), '130 m')
  })

  it('never says "1000 m"', () => {
    assert.equal(formatDistance(999), '1.0 km')
  })

  it('switches to kilometres above one', () => {
    assert.equal(formatDistance(1000), '1.0 km')
    assert.equal(formatDistance(2350), '2.4 km')
  })
})

// ---------------------------------------------------------------------------------------------
// New in v2
// ---------------------------------------------------------------------------------------------

describe('walkMinutes and formatDistance (v2 spec)', () => {
  it('walks at 5 km/h: 260 m is 3 minutes, 1.2 km is 14', () => {
    assert.equal(walkMinutes(260), 3)
    assert.equal(walkMinutes(1200), 14)
    assert.equal(walkMinutes(5000), 60)
  })

  it('reads "260 m" below a kilometre and "1.2 km" above', () => {
    assert.equal(formatDistance(260), '260 m')
    assert.equal(formatDistance(1200), '1.2 km')
    assert.equal(formatDistance(0), '0 m')
    assert.equal(formatDistance(994), '990 m')
  })
})

describe('wrap360', () => {
  it('folds into [0, 360) and never returns 360', () => {
    assert.equal(wrap360(0), 0)
    assert.equal(wrap360(360), 0)
    close(wrap360(-90), 270, 10)
    close(wrap360(725), 5, 10)
    const tiny = wrap360(-1e-15)
    assert.ok(tiny >= 0 && tiny < 360, `got ${tiny}`)
  })
})

describe('destination', () => {
  it('lands where distance and bearing say it should', () => {
    for (const [brg, m] of [[0, 120], [90, 260], [200, 1500], [315, 25]]) {
      const p = destination(CN_TOWER, brg, m)
      close(distanceMetres(CN_TOWER, p), m, 6)
      close(wrap180(bearing(CN_TOWER, p) - brg), 0, 6)
    }
  })
})
