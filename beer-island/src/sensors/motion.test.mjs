import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { apparentGravity, fromDeviceMotion, STANDARD_G as G, webMotionPlatform } from './motion.js'
import { magHeadingFromAttitude } from './heading.js'

const D2R = Math.PI / 180
const vecClose = (actual, expected, tol = 1e-9, msg = '') => {
  assert.equal(actual.length, 3, msg)
  for (let k = 0; k < 3; k++) {
    assert.ok(Math.abs(actual[k] - expected[k]) <= tol, `${msg} [${actual}] vs [${expected}]`)
  }
}
const xyz = (v) => ({ x: v[0], y: v[1], z: v[2] })
const neg = (v) => v.map((c) => -c)
const add = (a, b) => a.map((c, i) => c + b[i])
const sub = (a, b) => a.map((c, i) => c - b[i])

// One physical state -> what each source would send (the table at the top of motion.js).
// a: the phone's own acceleration (m/s²); g: the gravity vector (m/s²); w: deg/s about x, y, z.
function encode(platform, { a = [0, 0, 0], g = [0, 0, -G], w = [0, 0, 0] }) {
  switch (platform) {
    case 'ios':
      return {
        acceleration: xyz(neg(a)),
        accelerationIncludingGravity: xyz(sub(g, a)),
        rotationRate: { alpha: w[2], beta: w[1], gamma: w[0] },
      }
    case 'android':
      return {
        acceleration: xyz(a),
        accelerationIncludingGravity: xyz(add(g, a)),
        rotationRate: { alpha: w[0], beta: w[1], gamma: w[2] },
      }
    case 'web-ios':
      return {
        acceleration: xyz(neg(a)),
        accelerationIncludingGravity: xyz(sub(g, a)),
        rotationRate: { alpha: w[0], beta: w[1], gamma: w[2] },
      }
    case 'web':
      return {
        acceleration: xyz(a),
        accelerationIncludingGravity: xyz(sub(a, g)),
        rotationRate: { alpha: w[2], beta: w[0], gamma: w[1] },
      }
  }
  throw new Error(platform)
}
const PLATFORMS = ['ios', 'android', 'web-ios', 'web']

describe('fromDeviceMotion: literal samples from the sources', () => {
  it('iOS, flat face-up at rest: CoreMotion gravity (0,0,-1) g, as AGENTS.md wants it', () => {
    const p = fromDeviceMotion({
      acceleration: { x: 0, y: 0, z: 0, timestamp: 12.5 },
      accelerationIncludingGravity: { x: 0, y: 0, z: -G, timestamp: 12.5 },
      rotationRate: { alpha: 0, beta: 0, gamma: 0, timestamp: 12.5 },
      rotation: { alpha: 0, beta: 0, gamma: 0, timestamp: 12.5 },
    }, 'ios')
    vecClose(p.gravity, [0, 0, -G])
    vecClose(p.userAccel, [0, 0, 0])
    assert.equal(p.t, 12.5)
  })

  it('iOS, upright at rest: gravity [0, -9.81, 0]', () => {
    const p = fromDeviceMotion({ acceleration: xyz([0, 0, 0]), accelerationIncludingGravity: xyz([0, -G, 0]) }, 'ios')
    vecClose(p.gravity, [0, -G, 0])
  })

  it('W3C spec, flat face-up at rest: accelerationIncludingGravity z = +9.8 is gravity -9.8', () => {
    const p = fromDeviceMotion({ acceleration: xyz([0, 0, 0]), accelerationIncludingGravity: xyz([0, 0, 9.8]) }, 'web')
    vecClose(p.gravity, [0, 0, -9.8])
  })

  it('free fall, every source: the accelerometer reads 0 and the beer floats', () => {
    // W3C spec example: acceleration (0, 0, -9.8), accelerationIncludingGravity 0.
    const w3c = fromDeviceMotion({ acceleration: xyz([0, 0, -9.8]), accelerationIncludingGravity: xyz([0, 0, 0]) }, 'web')
    vecClose(w3c.gravity, [0, 0, -9.8])
    vecClose(apparentGravity(w3c), [0, 0, 0])
    // CoreMotion: total 0 = gravity (0,0,-1) + userAcceleration (0,0,+1), times g.
    const ios = fromDeviceMotion({ acceleration: xyz([0, 0, G]), accelerationIncludingGravity: xyz([0, 0, 0]) }, 'ios')
    vecClose(ios.gravity, [0, 0, -G])
    vecClose(ios.userAccel, [0, 0, -G], 1e-9, 'falling = accelerating down:')
    vecClose(apparentGravity(ios), [0, 0, 0])
  })
})

describe('fromDeviceMotion: one motion, four encodings, one answer', () => {
  it('pushed to the right while flat: userAccel +x, and the beer runs left', () => {
    for (const platform of PLATFORMS) {
      const p = fromDeviceMotion(encode(platform, { a: [2, 0, 0] }), platform)
      vecClose(p.gravity, [0, 0, -G], 1e-9, platform)
      vecClose(p.userAccel, [2, 0, 0], 1e-9, platform)
      vecClose(apparentGravity(p), [-2, 0, -G], 1e-9, platform)
    }
  })

  it('upright and jolted toward the top: userAccel +y', () => {
    for (const platform of PLATFORMS) {
      const p = fromDeviceMotion(encode(platform, { a: [0, 3, 0], g: [0, -G, 0] }), platform)
      vecClose(p.gravity, [0, -G, 0], 1e-9, platform)
      vecClose(p.userAccel, [0, 3, 0], 1e-9, platform)
    }
  })

  it('rotation rates land on the right axes, in rad/s', () => {
    for (const platform of PLATFORMS) {
      for (const w of [[20, 0, 0], [0, -35, 0], [0, 0, 90], [5, 6, 7]]) {
        const p = fromDeviceMotion(encode(platform, { w }), platform)
        vecClose(p.rotationRate, w.map((d) => d * D2R), 1e-12, `${platform} ${w}`)
      }
    }
  })
})

describe('fromDeviceMotion: magnetic heading from the iOS attitude', () => {
  const attitudeSample = ({ yaw, pitch, roll }) => {
    const cp = Math.cos(pitch)
    const g = [cp * Math.sin(roll), -Math.sin(pitch), -cp * Math.cos(roll)].map((c) => c * G)
    return { acceleration: xyz([0, 0, 0]), accelerationIncludingGravity: xyz(g), rotation: { alpha: yaw, beta: pitch, gamma: roll } }
  }

  it('reads it when the attitude agrees with gravity', () => {
    const att = { yaw: 0.4, pitch: 70 * D2R, roll: -10 * D2R }
    const p = fromDeviceMotion(attitudeSample(att), 'ios')
    assert.equal(p.magHeading, magHeadingFromAttitude(att))
  })

  it('drops it when they disagree (a wrong Euler convention would show up here)', () => {
    const s = attitudeSample({ yaw: 0.4, pitch: 70 * D2R, roll: 0 })
    s.rotation = { alpha: 0.4, beta: 0, gamma: 0 } // claims flat while gravity says nearly upright
    assert.equal(fromDeviceMotion(s, 'ios').magHeading, null)
  })

  it('is null off iOS (no attitude on the web; Android has its own frame)', () => {
    for (const platform of ['android', 'web', 'web-ios']) {
      const s = { ...encode(platform, {}), rotation: { alpha: 0.1, beta: 0.2, gamma: 0.3 } }
      assert.equal(fromDeviceMotion(s, platform).magHeading, null)
    }
  })
})

describe('fromDeviceMotion: what to ignore', () => {
  it('returns null for nothing, or for the all-null events desktop browsers fire', () => {
    assert.equal(fromDeviceMotion(null, 'web'), null)
    assert.equal(fromDeviceMotion({}, 'web'), null)
    const nulls = { x: null, y: null, z: null }
    assert.equal(fromDeviceMotion({ acceleration: nulls, accelerationIncludingGravity: nulls, rotationRate: null }, 'web'), null)
  })

  it('without `acceleration` (no gyro), treats it all as gravity and reports no rotation', () => {
    const p = fromDeviceMotion({ acceleration: null, accelerationIncludingGravity: xyz([0, 9.8, 0.2]), rotationRate: null }, 'web')
    vecClose(p.gravity, [0, -9.8, -0.2])
    vecClose(p.userAccel, [0, 0, 0])
    vecClose(p.rotationRate, [0, 0, 0])
  })

  it('prefers the caller clock for t', () => {
    const s = { ...encode('ios', {}), timestamp: 3 }
    assert.equal(fromDeviceMotion(s, 'ios', 99.25).t, 99.25)
    assert.equal(fromDeviceMotion(s, 'ios').t, 3)
  })

  it('keeps the sensor clock as ts, for the gyro (samples reach JS bunched up behind a frame)', () => {
    // expo-sensors iOS puts CoreMotion's timestamp on each part, not on the sample
    const s = { ...encode('ios', {}), rotationRate: { alpha: 0, beta: 0, gamma: 0, timestamp: 7.25 } }
    assert.equal(fromDeviceMotion(s, 'ios', 99.25).ts, 7.25)
    assert.equal(fromDeviceMotion({ ...encode('ios', {}), timestamp: 3 }, 'ios', 99.25).ts, 3)
    assert.equal(fromDeviceMotion(encode('ios', {}), 'ios', 99.25).ts, null)
  })
})

describe('webMotionPlatform', () => {
  const DME = { requestPermission: async () => 'granted' }
  it('spots WebKit on iPhone and iPad, else W3C', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'
    const android = 'Mozilla/5.0 (Linux; Android 16; Pixel 9a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36'
    const macChrome = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'
    assert.equal(webMotionPlatform({ userAgent: iphone, maxTouchPoints: 5 }, DME), 'web-ios')
    assert.equal(webMotionPlatform({ userAgent: ipad, maxTouchPoints: 5 }, DME), 'web-ios')
    assert.equal(webMotionPlatform({ userAgent: android, maxTouchPoints: 5 }, {}), 'web')
    assert.equal(webMotionPlatform({ userAgent: macChrome, maxTouchPoints: 0 }, {}), 'web')
    assert.equal(webMotionPlatform(), 'web')
  })
})
