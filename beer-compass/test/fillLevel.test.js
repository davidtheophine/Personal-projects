import { describe, expect, it } from 'vitest'
import { cavityVolume, planeOffsetForFill, volumeBelow } from '@lib/fillLevel.js'
import { CAVITY, cavityRadius } from '@scene/bottleGeometry.js'

const AXIS = { s: 0, c: 1 } // plane perpendicular to the bottle's axis (bottle upright)
const SIDE = { s: 1, c: 0 } // plane parallel to the axis (bottle on its side)

describe('cavityVolume', () => {
  it('is positive and sane for a bottle this size', () => {
    const v = cavityVolume()
    expect(v).toBeGreaterThan(0)
    // roughly a cylinder of the body radius over most of the height
    const cylinder = Math.PI * CAVITY.bodyR ** 2 * (CAVITY.y1 - CAVITY.y0)
    expect(v).toBeLessThan(cylinder)
    expect(v).toBeGreaterThan(cylinder * 0.6)
  })
})

describe('volumeBelow', () => {
  it('is zero below the cavity and the whole volume above it', () => {
    expect(volumeBelow(-10, AXIS.s, AXIS.c)).toBe(0)
    expect(volumeBelow(10, AXIS.s, AXIS.c)).toBeCloseTo(cavityVolume(), 6)
    expect(volumeBelow(-10, SIDE.s, SIDE.c)).toBe(0)
    expect(volumeBelow(10, SIDE.s, SIDE.c)).toBeCloseTo(cavityVolume(), 6)
  })

  it('increases monotonically with the plane offset', () => {
    let prev = -1
    for (let h = -0.5; h <= 2.2; h += 0.05) {
      const v = volumeBelow(h, AXIS.s, AXIS.c)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })

  it('splits the bottle in half when laid on its side and cut through the axis', () => {
    // by symmetry, a plane through the axis of a solid of revolution halves it
    expect(volumeBelow(0, SIDE.s, SIDE.c)).toBeCloseTo(cavityVolume() / 2, 4)
  })

  it('matches the analytic cylinder volume in the straight-bodied part', () => {
    // below shoulderStart the cavity is an exact cylinder
    const h = CAVITY.shoulderStart
    const analytic = Math.PI * CAVITY.bodyR ** 2 * (h - CAVITY.y0)
    expect(volumeBelow(h, AXIS.s, AXIS.c)).toBeCloseTo(analytic, 3)
  })
})

describe('planeOffsetForFill', () => {
  it('reproduces the requested fill fraction, upright', () => {
    for (const f of [0.1, 0.35, 0.7, 0.9]) {
      const h = planeOffsetForFill(f, 1)
      expect(volumeBelow(h, 0, 1) / cavityVolume()).toBeCloseTo(f, 3)
    }
  })

  it('reproduces the requested fill fraction on its side', () => {
    for (const f of [0.1, 0.35, 0.7, 0.9]) {
      const h = planeOffsetForFill(f, 0)
      expect(volumeBelow(h, 1, 0) / cavityVolume()).toBeCloseTo(f, 3)
    }
  })

  it('reproduces it at an awkward tilt', () => {
    const ny = Math.cos((37 * Math.PI) / 180)
    const s = Math.sqrt(1 - ny * ny)
    const h = planeOffsetForFill(0.7, ny)
    expect(volumeBelow(h, s, ny) / cavityVolume()).toBeCloseTo(0.7, 3)
  })

  it('halves the bottle at 50% however it is tilted — which the bounding-box guess did not', () => {
    for (const deg of [0, 20, 45, 70, 90, 120, 180]) {
      const ny = Math.cos((deg * Math.PI) / 180)
      const s = Math.sqrt(Math.max(0, 1 - ny * ny))
      const h = planeOffsetForFill(0.5, ny)
      expect(volumeBelow(h, s, ny) / cavityVolume()).toBeCloseTo(0.5, 3)
    }
  })

  it('clamps out-of-range fills instead of diverging', () => {
    expect(Number.isFinite(planeOffsetForFill(-1, 1))).toBe(true)
    expect(Number.isFinite(planeOffsetForFill(2, 1))).toBe(true)
  })

  it('is stable when called repeatedly (the cache returns the same answer)', () => {
    const a = planeOffsetForFill(0.7, 0.4)
    const b = planeOffsetForFill(0.7, 0.4)
    expect(a).toBe(b)
  })
})
