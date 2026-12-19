import { describe, expect, it } from 'vitest'
import { createSlosh, stepSlosh } from '@lib/slosh.js'

const UP = { x: 0, y: 1, z: 0 }

function settle(s, opts, seconds = 4, dt = 1 / 60) {
  let out
  for (let t = 0; t < seconds; t += dt) out = stepSlosh(s, { dt, ...opts })
  return out
}

function len(v) {
  return Math.hypot(v.x, v.y, v.z)
}

describe('stepSlosh', () => {
  it('rests flat against gravity when nothing is moving', () => {
    const s = createSlosh()
    const out = settle(s, { gravityUp: UP, angle: 0 })
    expect(out.upWorld.x).toBeCloseTo(0, 3)
    expect(out.upWorld.y).toBeCloseTo(1, 3)
    expect(out.ripple).toBeCloseTo(0, 2)
  })

  it('always returns a unit surface normal', () => {
    const s = createSlosh()
    let angle = 0
    for (let i = 0; i < 200; i++) {
      angle += 0.3 * Math.sin(i * 0.2)
      const out = stepSlosh(s, { dt: 1 / 60, gravityUp: UP, angle })
      expect(len(out.upWorld)).toBeCloseTo(1, 6)
    }
  })

  it('tips the surface when the bottle is swung, and lags behind it', () => {
    const s = createSlosh()
    // a hard swing over a few frames
    let out
    for (let i = 0; i < 6; i++) {
      out = stepSlosh(s, { dt: 1 / 60, gravityUp: UP, angle: i * 0.25 })
    }
    expect(Math.abs(out.upWorld.x)).toBeGreaterThan(0.02)
    expect(out.ripple).toBeGreaterThan(0.05)
  })

  it('settles back to level after the swing stops', () => {
    const s = createSlosh()
    for (let i = 0; i < 6; i++) stepSlosh(s, { dt: 1 / 60, gravityUp: UP, angle: i * 0.25 })
    const out = settle(s, { gravityUp: UP, angle: 1.25 }, 6)
    expect(Math.abs(out.upWorld.x)).toBeLessThan(0.01)
    expect(out.ripple).toBeLessThan(0.05)
  })

  it('follows the phone when gravity moves, so tilting sloshes it too', () => {
    const s = createSlosh()
    const tilted = { x: 0.5, y: 0.866, z: 0 }
    const out = settle(s, { gravityUp: tilted, angle: 0 })
    expect(out.upWorld.x).toBeCloseTo(0.5, 2)
    expect(out.upWorld.y).toBeCloseTo(0.866, 2)
  })

  it('falls back to straight up when gravity is unavailable', () => {
    const s = createSlosh()
    const out = settle(s, { gravityUp: null, angle: 0 })
    expect(out.upWorld.y).toBeCloseTo(1, 3)
  })

  it('clamps the tilt so the beer can never tip out of the neck', () => {
    const s = createSlosh()
    let out
    // absurd, sustained angular acceleration
    let angle = 0
    for (let i = 0; i < 120; i++) {
      angle += (i % 2 ? 1 : -1) * 3
      out = stepSlosh(s, { dt: 1 / 60, gravityUp: UP, angle })
      expect(Math.abs(out.tilt.x)).toBeLessThanOrEqual(0.5000001)
      expect(Math.abs(out.tilt.z)).toBeLessThanOrEqual(0.5000001)
    }
  })

  it('keeps ripple within 0..1', () => {
    const s = createSlosh()
    let angle = 0
    for (let i = 0; i < 300; i++) {
      angle += (i % 3) * 1.5
      const out = stepSlosh(s, { dt: 1 / 60, gravityUp: UP, angle })
      expect(out.ripple).toBeGreaterThanOrEqual(0)
      expect(out.ripple).toBeLessThanOrEqual(1)
    }
  })

  it('ignores a zero-length gravity reading rather than producing NaN', () => {
    const s = createSlosh()
    const out = stepSlosh(s, { dt: 1 / 60, gravityUp: { x: 0, y: 0, z: 0 }, angle: 0 })
    expect(Number.isFinite(out.upWorld.x)).toBe(true)
    expect(len(out.upWorld)).toBeCloseTo(1, 6)
  })

  it('survives a zero dt without blowing up', () => {
    const s = createSlosh()
    const out = stepSlosh(s, { dt: 0, gravityUp: UP, angle: 0 })
    expect(Number.isFinite(out.ripple)).toBe(true)
    expect(len(out.upWorld)).toBeCloseTo(1, 6)
  })
})
