import { describe, expect, it } from 'vitest'
import {
  bearing,
  distanceMetres,
  formatDistance,
  shortestDelta,
  walkMinutes,
  wrap180,
} from '@lib/geo.js'

// Real coordinates, so the numbers can be checked against a map.
const CN_TOWER = { lat: 43.6426, lon: -79.3871 }
const BLACK_BULL = { lat: 43.6496014, lon: -79.3932608 }
const UNION = { lat: 43.6453, lon: -79.3806 }

describe('distanceMetres', () => {
  it('is zero for a point against itself', () => {
    expect(distanceMetres(CN_TOWER, CN_TOWER)).toBe(0)
  })

  it('matches a known short hop (CN Tower to Union, ~600m)', () => {
    expect(distanceMetres(CN_TOWER, UNION)).toBeGreaterThan(500)
    expect(distanceMetres(CN_TOWER, UNION)).toBeLessThan(700)
  })

  it('is symmetric', () => {
    expect(distanceMetres(CN_TOWER, BLACK_BULL)).toBeCloseTo(
      distanceMetres(BLACK_BULL, CN_TOWER),
      6,
    )
  })

  it('gets a degree of latitude about right (111km)', () => {
    const d = distanceMetres({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })
    expect(d).toBeGreaterThan(110000)
    expect(d).toBeLessThan(112000)
  })
})

describe('bearing', () => {
  it('is 0 for due north', () => {
    expect(bearing({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(0, 4)
  })

  it('is 90 for due east', () => {
    expect(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(90, 4)
  })

  it('is 180 for due south', () => {
    expect(bearing({ lat: 1, lon: 0 }, { lat: 0, lon: 0 })).toBeCloseTo(180, 4)
  })

  it('is 270 for due west', () => {
    expect(bearing({ lat: 0, lon: 0 }, { lat: 0, lon: -1 })).toBeCloseTo(270, 4)
  })

  it('always returns 0..360', () => {
    for (const target of [BLACK_BULL, UNION, { lat: -33, lon: 151 }, { lat: 64, lon: -21 }]) {
      const b = bearing(CN_TOWER, target)
      expect(b).toBeGreaterThanOrEqual(0)
      expect(b).toBeLessThan(360)
    }
  })

  it('points north-west from the CN Tower to the Black Bull', () => {
    // the pub is north and west of the tower
    const b = bearing(CN_TOWER, BLACK_BULL)
    expect(b).toBeGreaterThan(280)
    expect(b).toBeLessThan(360)
  })
})

describe('wrap180', () => {
  it('leaves values already in range alone', () => {
    expect(wrap180(0)).toBe(0)
    expect(wrap180(90)).toBe(90)
    expect(wrap180(-90)).toBe(-90)
  })

  it('folds values past a half turn', () => {
    expect(wrap180(190)).toBeCloseTo(-170, 10)
    expect(wrap180(-190)).toBeCloseTo(170, 10)
    expect(wrap180(360)).toBeCloseTo(0, 10)
    expect(wrap180(540)).toBeCloseTo(180, 10)
  })

  it('handles many turns', () => {
    expect(wrap180(720 + 45)).toBeCloseTo(45, 10)
    expect(wrap180(-720 - 45)).toBeCloseTo(-45, 10)
  })
})

describe('shortestDelta', () => {
  it('takes the short way round, never the long way', () => {
    expect(shortestDelta(350, 10)).toBeCloseTo(20, 10)
    expect(shortestDelta(10, 350)).toBeCloseTo(-20, 10)
  })

  it('is zero for no change', () => {
    expect(shortestDelta(123, 123)).toBe(0)
  })

  it('never exceeds a half turn', () => {
    for (let from = 0; from < 360; from += 17) {
      for (let to = 0; to < 360; to += 23) {
        expect(Math.abs(shortestDelta(from, to))).toBeLessThanOrEqual(180.0000001)
      }
    }
  })
})

describe('walkMinutes', () => {
  it('is about 12 minutes for a kilometre', () => {
    expect(walkMinutes(1000)).toBe(12)
  })

  it('never rounds down to zero for a real distance', () => {
    expect(walkMinutes(5)).toBe(1)
  })
})

describe('formatDistance', () => {
  it('uses metres under a kilometre', () => {
    expect(formatDistance(120)).toBe('120 m')
    expect(formatDistance(940)).toBe('940 m')
  })

  it('rounds metres to a readable step', () => {
    expect(formatDistance(126)).toBe('130 m')
  })

  it('never says "1000 m"', () => {
    expect(formatDistance(999)).toBe('1.0 km')
  })

  it('switches to kilometres above one', () => {
    expect(formatDistance(1000)).toBe('1.0 km')
    expect(formatDistance(2350)).toBe('2.4 km')
  })
})
