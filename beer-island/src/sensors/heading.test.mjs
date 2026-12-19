import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  createHeadingFilter,
  createHeadingFusion,
  createTurnTracker,
  flatTop,
  gravityFromAttitude,
  HEADING_TAU,
  magHeadingFromAttitude,
  screenAzimuth,
  upFromGravity,
} from './heading.js'
import { needleTarget } from '../phone/format.js'
import {
  D2R,
  R2D,
  wrap360,
  wrap180,
  Rx,
  Ry,
  Rz,
  mul,
  apply,
  T,
  pose,
  gravityOf,
  azimuthOf,
  iosHeading,
  androidHeading,
  backAzimuth,
  dot,
  layFlat,
  needleWorld,
  omegaBetween,
} from './poses.testkit.mjs'

const nearDeg = (actual, expected, tol = 1e-6, msg = '') =>
  assert.ok(
    actual != null && Math.abs(wrap180(actual - expected)) <= tol,
    `${msg} expected ${expected}°, got ${actual}° (tol ${tol})`,
  )

// drive a turn tracker along a path of attitudes sampled at 60 Hz; returns the turn it read and
// the true change of the laid-flat top edge's azimuth (unwrapped) at every sample
function trackPath(path, seconds, { hz = 60 } = {}) {
  const tr = createTurnTracker()
  const dt = 1 / hz
  let prev = path(0)
  tr.push([0, 0, 0], gravityOf(prev), dt)
  let truth = 0
  let lastAz = iosHeading(prev)
  const out = []
  for (let i = 1; i <= seconds * hz; i++) {
    const R = path(i * dt)
    const turn = tr.push(omegaBetween(prev, R, dt), gravityOf(R), dt)
    const az = iosHeading(R)
    truth += wrap180(az - lastAz)
    lastAz = az
    out.push({ t: i * dt, turn, truth, R })
    prev = R
  }
  return out
}

describe('upFromGravity', () => {
  it('is the unit vector opposite gravity, null without a usable reading', () => {
    assert.deepEqual(upFromGravity([0, -9.81, 0]), [-0, 1, -0])
    assert.deepEqual(upFromGravity([0, 0, -2]), [-0, -0, 1])
    assert.equal(upFromGravity(null), null)
    assert.equal(upFromGravity([0, 0, 0.1]), null)
  })
})

describe('screenAzimuth: the needle points from the top edge laid flat', () => {
  it('iosHeading (the quaternion twist) is the top edge laid flat: the helpers agree', () => {
    let seed = 3
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 500; i++) {
      const R = pose(rnd() * 360, rnd() * 125, (rnd() - 0.5) * 300)
      nearDeg(iosHeading(R), azimuthOf(layFlat(R, [0, 1, 0])), 1e-6)
    }
  })

  it('iOS: CLHeading is already that, for every pose held top-up or not, so it passes through', () => {
    let seed = 5
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 2000; i++) {
      const R = pose(rnd() * 360, rnd() * 125, (rnd() - 0.5) * 360)
      nearDeg(screenAzimuth({ heading: iosHeading(R), gravity: gravityOf(R) }), iosHeading(R), 1e-9)
    }
  })

  // David, 2026-12-16: "sometimes I rotate it enough and it doesn't adjust to point in the direction
  // of the beer". The old reference was "the way you're facing", which ignores a turn of the phone
  // in your hand: tilted 60° and turned 30°, the bottle was 15° off; upright, off by the whole turn.
  it('the bottle keeps pointing at the bar when you turn the phone in your hand, at any tilt', () => {
    for (const bar of [0, 75, 200]) {
      for (const theta of [0, 30, 45, 60, 75, 90, 110]) {
        for (const rho of [-90, -60, -30, 0, 30, 60, 90]) {
          const R = pose(20, theta, rho)
          const h = screenAzimuth({ heading: iosHeading(R), gravity: gravityOf(R) })
          nearDeg(needleWorld(R, needleTarget(bar, h)), bar, 1e-6, `bar ${bar}° tilt ${theta}° turned ${rho}°:`)
        }
      }
    }
  })

  it('...and when you turn round with it, whatever the tilt', () => {
    for (const theta of [0, 40, 70, 90]) {
      for (const psi of [0, 90, 180, 270]) {
        const R = pose(psi, theta, 0)
        const h = screenAzimuth({ heading: iosHeading(R), gravity: gravityOf(R) })
        nearDeg(needleWorld(R, needleTarget(123, h)), 123, 1e-6, `tilt ${theta}° facing ${psi}°:`)
      }
    }
  })

  it('upright: straight ahead is up the screen, as before', () => {
    for (const psi of [0, 90, 213]) {
      const R = pose(psi, 90, 0)
      nearDeg(screenAzimuth({ heading: iosHeading(R), gravity: gravityOf(R) }), backAzimuth(R))
    }
  })

  it('iOS: holds (null) once the screen faces well down, where iOS flips its reference', () => {
    const R = pose(10, 140, 0) // screen 50° below the horizon, camera 50° up
    assert.equal(screenAzimuth({ heading: iosHeading(R), gravity: gravityOf(R) }), null)
  })

  it('without gravity, passes the heading through; without a heading, null', () => {
    assert.equal(screenAzimuth({ heading: 370 }), 10)
    assert.equal(screenAzimuth({ heading: 42, gravity: null }), 42)
    assert.equal(screenAzimuth({ heading: null, gravity: [0, -9.81, 0] }), null)
  })

  it('Android: turns the projected top edge into the one laid flat', () => {
    for (const [theta, rho] of [[0, 0], [0, 30], [45, 0], [40, -25], [60, 10], [70, 50]]) {
      const R = pose(75, theta, rho)
      const h = screenAzimuth({ heading: androidHeading(R), gravity: gravityOf(R), model: 'projection' })
      nearDeg(h, iosHeading(R), 1e-6, `θ=${theta} ρ=${rho}:`)
    }
  })

  it('Android: holds near upright, where the projected top edge is noise', () => {
    const R = pose(75, 88, 0)
    assert.equal(screenAzimuth({ heading: androidHeading(R), gravity: gravityOf(R), model: 'projection' }), null)
  })
})

describe('flatTop', () => {
  it('is the top edge laid flat, as a horizontal unit vector in the device frame', () => {
    let seed = 9
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 500; i++) {
      const R = pose(rnd() * 360, rnd() * 150, (rnd() - 0.5) * 360)
      const u = upFromGravity(gravityOf(R))
      const h = flatTop(u)
      assert.ok(Math.abs(Math.hypot(...h) - 1) < 1e-9, 'unit')
      assert.ok(Math.abs(dot(h, u)) < 1e-9, 'horizontal')
      nearDeg(azimuthOf(apply(R, h)), iosHeading(R), 1e-6)
    }
  })
})

describe('createTurnTracker (the gyro: how far the top edge laid flat has turned)', () => {
  it('flat on a table, turned a quarter clockwise: +90', () => {
    const tr = createTurnTracker()
    const g = [0, 0, -9.81]
    tr.push([0, 0, 0], g, 1 / 60)
    let turn = 0
    for (let i = 0; i < 60; i++) turn = tr.push([0, 0, -Math.PI / 2], g, 1 / 60) // right-handed about z: clockwise is negative
    assert.ok(Math.abs(turn - 90) < 1e-6, `${turn}`)
  })

  it('turned in your hand while upright: the turn is the turn (the case the old reference missed)', () => {
    const path = (t) => pose(30, 90, 60 * Math.min(1, t / 0.6))
    const end = trackPath(path, 1).at(-1)
    nearDeg(end.truth, -60, 1e-6, 'sanity:')
    assert.ok(Math.abs(end.turn - end.truth) < 1e-6, `read ${end.turn}, truth ${end.truth}`)
  })

  it('tilting toward and away from you is not a turn', () => {
    const path = (t) => pose(140, 45 + 40 * Math.sin(t * 5), 0)
    for (const s of trackPath(path, 2)) assert.ok(Math.abs(s.turn) < 1e-6, `${s.turn} at ${s.t}`)
  })

  it('follows the top edge laid flat through any hand motion (fuzz)', () => {
    let seed = 21
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let k = 0; k < 40; k++) {
      const a = [rnd() * 360, rnd() * 400 - 200, rnd() * 4 + 0.5, rnd() * 50 + 20, rnd() * 40, rnd() * 3 + 0.3, rnd() * 80 - 40, rnd() * 60, rnd() * 5 + 0.5]
      const path = (t) => pose(a[0] + a[1] * t, a[3] + a[4] * Math.sin(a[5] * t), a[6] + a[7] * Math.sin(a[8] * t + a[2]))
      for (const s of trackPath(path, 3)) assert.ok(Math.abs(s.turn - s.truth) < 1e-4, `path ${k}: read ${s.turn}, truth ${s.truth} at ${s.t.toFixed(2)} s`)
    }
  })

  it('face down there is no top edge to speak of: it holds, then picks up again without a jump', () => {
    const tr = createTurnTracker()
    tr.push([0, 0, 0], gravityOf(pose(0, 60, 0)), 1 / 60)
    const before = tr.push([0, 0, 0], gravityOf(pose(0, 60, 0)), 1 / 60)
    assert.equal(tr.push([0, 0, 0], gravityOf(pose(0, 170, 0)), 1 / 60), null)
    assert.equal(tr.value, null)
    const after = tr.push([0, 0, 0], gravityOf(pose(90, 60, 0)), 1 / 60)
    assert.equal(after, before)
  })

  it('no gravity: null; a gap longer than a quarter second starts again rather than guessing', () => {
    const tr = createTurnTracker()
    assert.equal(tr.push([0, 0, 1], null, 1 / 60), null)
    const g = [0, 0, -9.81]
    tr.push([0, 0, 0], g, 1 / 60)
    const t0 = tr.push([0, 0, 0], g, 1 / 60)
    assert.equal(tr.push([0, 0, -3], g, 0.5), t0)
  })
})

describe('createHeadingFusion (the gyro for turns, the compass for north)', () => {
  // a hand turn seen by both sensors: the gyro's turn is exact and instant, the compass reports the
  // same heading 120 ms late, in whole degrees, and only when it has moved a degree
  const turnScenario = ({ from = 100, by = 90, seconds = 1, lag = 0.12, hz = 60, hold = 2 } = {}) => {
    const truth = (t) => from + by * Math.min(1, Math.max(0, t) / seconds)
    const rate = (t) => (t > 0 && t < seconds ? Math.abs(by / seconds) * D2R : 0)
    const f = createHeadingFusion()
    let compass = null
    const out = []
    for (let i = 0; i <= (seconds + hold) * hz; i++) {
      const t = i / hz
      const c = Math.round(truth(t - lag))
      if (compass == null || Math.abs(c - compass) >= 1) compass = c
      const heading = f.update({ t, turn: truth(t) - from + 7, absolute: compass, spin: rate(t) })
      out.push({ t, heading, err: Math.abs(wrap180(heading - truth(t))) })
    }
    return out
  }

  it('starts on the compass', () => {
    const f = createHeadingFusion()
    nearDeg(f.update({ t: 0, turn: 40, absolute: 250, spin: 0 }), 250)
    assert.equal(f.turn, 40)
  })

  it('follows a turn at once, where the compass alone trails it', () => {
    for (const [by, seconds] of [[90, 1], [90, 0.5], [-180, 1.2], [45, 1]]) {
      const run = turnScenario({ by, seconds })
      const worst = Math.max(...run.map((s) => s.err))
      assert.ok(worst < 1.5, `${by}° in ${seconds} s: ${worst.toFixed(2)}° off at worst`)
    }
  })

  it('while you hold still, the compass has the last word, smoothly', () => {
    const f = createHeadingFusion()
    f.update({ t: 0, turn: 0, absolute: 100, spin: 0.02 })
    let last = 100
    let biggestStep = 0
    for (let i = 1; i <= 240; i++) {
      const h = f.update({ t: i / 60, turn: 0, absolute: 110, spin: 0.02 }) // the compass moved, the gyro didn't
      biggestStep = Math.max(biggestStep, Math.abs(wrap180(h - last)))
      last = h
    }
    nearDeg(last, 110, 0.15, 'after 4 s:')
    assert.ok(biggestStep < 0.35, `stepped ${biggestStep}° in one frame`)
  })

  it('mid-turn it barely listens to the compass (which lags turns)', () => {
    const f = createHeadingFusion()
    f.update({ t: 0, turn: 0, absolute: 0, spin: 0 })
    let h = 0
    for (let i = 1; i <= 30; i++) h = f.update({ t: i / 60, turn: i * 1.5, absolute: Math.max(0, i * 1.5 - 20), spin: 1.6 })
    nearDeg(h, 45, 0.5)
  })

  it('without the gyro it is the compass, low-passed as before; switching never jumps', () => {
    const f = createHeadingFusion()
    nearDeg(f.update({ t: 0, absolute: 10 }), 10)
    assert.equal(f.turn, null)
    const lp = createHeadingFilter()
    lp.push(10, 0)
    nearDeg(f.update({ t: 0.1, absolute: 30 }), lp.push(30, 0.1), 1e-9, 'the same low-pass:')
    const before = f.update({ t: 0.2, absolute: 30 })
    const fused = f.update({ t: 0.2, turn: 500, absolute: 30, spin: 0 })
    nearDeg(fused, before, 1e-9, 'gyro arrives:')
    const g2 = f.update({ t: 0.3, turn: 520, absolute: 30, spin: 0 })
    nearDeg(g2, wrap360(fused + 20), 2, 'then follows it:')
    nearDeg(f.update({ t: 0.3, absolute: 30 }), g2, 1e-9, 'gyro gone:')
  })

  it('holds while there is nothing to go on', () => {
    const f = createHeadingFusion()
    assert.equal(f.update({ t: 0, turn: 3, spin: 0 }), null)
    f.update({ t: 1, turn: 3, absolute: 50, spin: 0 })
    nearDeg(f.update({ t: 2, turn: 3, spin: 0 }), 50)
    nearDeg(f.update({ t: 3 }), 50)
  })
})

describe('magHeadingFromAttitude (CoreMotion, X magnetic north, Z vertical)', () => {
  // CoreMotion's reference frame is (north, west, up); ENU components are (−west, north, up).
  const cmToEnu = [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
  const cmPose = (yaw, pitch, roll) => mul(Rz(yaw), mul(Rx(pitch), Ry(roll)))

  it('flat: yaw 0 means the RIGHT edge points north, so the top points west', () => {
    nearDeg(magHeadingFromAttitude({ yaw: 0, pitch: 0, roll: 0 }), 270)
    nearDeg(magHeadingFromAttitude({ yaw: -90 * D2R, pitch: 0, roll: 0 }), 0)
    nearDeg(magHeadingFromAttitude({ yaw: 90 * D2R, pitch: 0, roll: 0 }), 180)
  })

  it('upright (pitch 90°): the direction the back faces', () => {
    const R = mul(cmToEnu, cmPose(30 * D2R, 90 * D2R, 0))
    nearDeg(magHeadingFromAttitude({ yaw: 30 * D2R, pitch: 90 * D2R, roll: 0 }), backAzimuth(R))
  })

  it('equals the swing–twist heading of the full Z·X·Y attitude (fuzz)', () => {
    let seed = 11
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 500; i++) {
      const a = { yaw: (rnd() * 2 - 1) * Math.PI, pitch: (rnd() - 0.5) * Math.PI * 0.98, roll: (rnd() * 2 - 1) * 2.2 }
      const R = mul(cmToEnu, cmPose(a.yaw, a.pitch, a.roll))
      nearDeg(magHeadingFromAttitude(a), iosHeading(R), 1e-6)
    }
  })

  it("predicts the same gravity CoreMotion reports for that attitude", () => {
    for (const a of [{ pitch: 0, roll: 0 }, { pitch: 1.2, roll: -0.4 }, { pitch: -0.3, roll: 2.5 }]) {
      const g = apply(T(cmPose(0.7, a.pitch, a.roll)), [0, 0, -1])
      const p = gravityFromAttitude(a)
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(g[k] - p[k]) < 1e-12)
    }
  })

  it('is the same reference as CLHeading, so the needle can use it as it is: the top edge laid flat', () => {
    const a = { yaw: -1.1, pitch: 80 * D2R, roll: 25 * D2R }
    const R = mul(cmToEnu, cmPose(a.yaw, a.pitch, a.roll))
    const h = screenAzimuth({ heading: magHeadingFromAttitude(a), gravity: gravityOf(R) })
    nearDeg(h, azimuthOf(layFlat(R, [0, 1, 0])), 1e-6)
  })

  it('is null for face down or bad input', () => {
    assert.equal(magHeadingFromAttitude({ yaw: 0, pitch: 0, roll: Math.PI }), null)
    assert.equal(magHeadingFromAttitude({ yaw: NaN, pitch: 0, roll: 0 }), null)
    assert.equal(magHeadingFromAttitude(), null)
  })
})

describe('createHeadingFilter (unit-vector low-pass)', () => {
  it('starts at the first reading, with no ramp from north', () => {
    const f = createHeadingFilter()
    assert.equal(f.value(0), null)
    nearDeg(f.push(123, 0), 123)
  })

  it('covers 63% of a small step after one time constant', () => {
    const f = createHeadingFilter()
    f.push(0, 0)
    f.push(10, 0)
    const k = 1 - Math.exp(-1)
    const expected = Math.atan2(k * Math.sin(10 * D2R), 1 - k + k * Math.cos(10 * D2R)) * R2D
    nearDeg(f.value(HEADING_TAU), expected, 1e-9)
    assert.ok(Math.abs(expected - 6.3) < 0.1)
  })

  it('turns the short way across north', () => {
    const f = createHeadingFilter()
    f.push(350, 0)
    f.push(10, 0.001)
    for (let t = 0.01; t < 1; t += 0.01) {
      const v = f.value(t)
      assert.ok(v >= 350 || v <= 10, `went the long way: ${v} at ${t}`)
    }
    nearDeg(f.value(2), 10, 1e-3)
  })

  it('keeps settling after the readings stop (CoreLocation goes quiet when you stand still)', () => {
    const f = createHeadingFilter()
    f.push(0, 0)
    f.push(90, 0.016)
    nearDeg(f.value(1.5), 90, 1e-3)
  })

  it('reads the same at 60 Hz and at 5 Hz', () => {
    const a = createHeadingFilter()
    const b = createHeadingFilter()
    a.push(20, 0)
    b.push(20, 0)
    a.push(200, 0.05)
    b.push(200, 0.05)
    a.push(170, 0.3)
    b.push(170, 0.3)
    for (let t = 0.3; t <= 0.6; t += 1 / 60) a.value(t)
    for (let t = 0.3; t <= 0.6; t += 0.2) b.value(t)
    nearDeg(a.value(0.6), b.value(0.6), 1e-9)
  })

  it('survives an exact half-turn reversal and ignores time running backwards', () => {
    const f = createHeadingFilter()
    f.push(0, 0)
    f.push(180, 0.01)
    for (let t = 0.02; t < 1; t += 0.01) assert.ok(Number.isFinite(f.value(t)))
    nearDeg(f.value(3), 180, 1e-3)
    const before = f.value(3)
    nearDeg(f.value(1), before, 1e-12) // earlier time: no change
  })

  it('reset forgets everything', () => {
    const f = createHeadingFilter()
    f.push(45, 0)
    f.reset()
    assert.equal(f.ready, false)
    assert.equal(f.value(1), null)
    nearDeg(f.push(300, 2), 300)
  })
})
