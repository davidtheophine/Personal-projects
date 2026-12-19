import test from 'node:test'
import assert from 'node:assert/strict'
import { Sea, SEA_COLS, PHASE, WAVE_TIMING, restoring } from './wave.js'
import { PARAMS } from '../config.js'

const SEA_Y = 124
const H = 874
const W = 402
const P = { ...PARAMS } // David's tune: waveSpeed 1.64, reach 1.4, idleLaps 0.68, lapReach 0.6
const CALM = { ...P, idleLaps: 0 }

// a small seeded PRNG so sequences are repeatable
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const make = (seed) => new Sea({ seaY: SEA_Y, height: H, width: W, random: rng(seed) })
// run, recording every point's position and speed per frame
function run(sea, seconds, p = P, each = null) {
  const frames = []
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    sea.update(1 / 60, p)
    const f = { y: Array.from(sea.y), v: Array.from(sea.v), mean: { ...sea.mean }, t: sea.clock }
    frames.push(f)
    if (each) each(sea, i)
  }
  return frames
}
// the largest change of speed of any point from one frame to the next (pt/s)
function maxSpeedChange(frames) {
  let m = 0
  for (let i = 1; i < frames.length; i++) {
    for (let c = 0; c < SEA_COLS; c++) m = Math.max(m, Math.abs(frames[i].v[c] - frames[i - 1].v[c]))
  }
  return m
}

test('the water is pulled back down the beach, braked running into the sea, and refills slowly', () => {
  const k = 1
  assert.ok(restoring(100, 0, k) < -100, 'up the beach it is pulled back')
  assert.ok(restoring(-100, 0, k) > 0 && restoring(-100, 0, k) < 80, 'drawn back past the line, the sea refills gently')
  assert.ok(restoring(-80, -500, k) > 1500, 'water running back into the sea is braked hard')
  assert.ok(Math.abs(restoring(-80, 200, k)) < 200, 'the sea flowing back in is barely braked')
  // no step in the force anywhere (so speeds never jump)
  for (let y = -200; y < 300; y += 0.5) {
    for (const v of [-400, 0, 400]) assert.ok(Math.abs(restoring(y + 0.5, v, k) - restoring(y, v, k)) < 40, `step at y ${y}`)
  }
})

test('idle, there is one edge moving forward and back slowly, never snapping', () => {
  const sea = make(1)
  const frames = run(sea, 120)
  // slow: the edge never races (a gentle lap tops out around 100 pt/s)
  let vmax = 0
  for (const f of frames) for (const v of f.v) vmax = Math.max(vmax, Math.abs(v))
  assert.ok(vmax < 160, `top speed ${vmax.toFixed(0)} pt/s`)
  // smooth: no point ever changes speed by more than a few pt/s from one frame to the next
  assert.ok(maxSpeedChange(frames) < 8, `speed change per frame ${maxSpeedChange(frames).toFixed(2)}`)
  // it does keep moving forward and back
  let turns = 0
  let dir = 0
  for (const f of frames) {
    const d = Math.sign(Math.round(f.mean.v / 3))
    if (d !== 0 && d !== dir) {
      if (dir !== 0) turns++
      dir = d
    }
  }
  assert.ok(turns >= 20, `only ${turns} reversals in 2 minutes`)
  // and the whole shore is one waterline: neighbouring points stay close
  for (const f of frames) {
    for (let c = 1; c < SEA_COLS; c++) assert.ok(Math.abs(f.y[c] - f.y[c - 1]) < 40)
  }
})

test('idle waves come at irregular intervals and sizes', () => {
  const sea = make(2)
  const at = []
  const sizes = []
  let n = 0
  run(sea, 240, P, (s) => {
    if (s.surges !== n) {
      n = s.surges
      at.push(s.clock)
      sizes.push(s.lastSurge)
    }
  })
  assert.ok(at.length > 25, `${at.length} waves in 4 minutes`)
  const gaps = at.slice(1).map((t, i) => t - at[i])
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length)
  assert.ok(sd / mean > 0.3, `gaps too regular: ${mean.toFixed(2)} ± ${sd.toFixed(2)} s`)
  assert.ok(Math.min(...gaps) > 1.2 && mean > 2.5, 'unhurried')
  assert.ok(Math.max(...sizes) > 3 * Math.min(...sizes), 'some waves clearly bigger than others')
})

test('a full wash flows over the bottom, swings back past the line and off the top, then slowly washes back in', () => {
  const sea = make(3)
  run(sea, 1, CALM)
  sea.trigger()
  assert.equal(sea.washes, 1)
  const frames = run(sea, 16, CALM)
  const ys = frames.map((f) => f.mean.y)
  const beach = H - SEA_Y
  const iMax = ys.indexOf(Math.max(...ys))
  const iMin = ys.indexOf(Math.min(...ys))
  assert.ok(ys[iMax] > beach, `flows past the bottom of the screen (${ys[iMax].toFixed(0)} > ${beach})`)
  assert.ok(iMax / 60 < 1.6, `in about a second (${(iMax / 60).toFixed(2)} s)`)
  assert.ok(ys[iMin] < -SEA_Y, `its momentum carries it back off the top of the screen (${ys[iMin].toFixed(0)})`)
  assert.ok(iMin > iMax)
  // then it washes back in slowly: from its furthest back to the resting line takes a while
  let back = iMin
  while (back < ys.length && ys[back] < 0) back++
  assert.ok((back - iMin) / 60 > 1.5, `comes back in over ${((back - iMin) / 60).toFixed(2)} s`)
  // ...and runs a little way up the beach again before settling (washing in and out)
  const after = ys.slice(back)
  assert.ok(Math.max(...after) > 20, 'washes back in onto the sand')
  assert.ok(Math.abs(ys[ys.length - 1]) < 25, `settles (${ys[ys.length - 1].toFixed(1)})`)
  // and none of it jumps: speed changes smoothly even at the launch (it gets up to speed over
  // a third of a second, which is a hard but steady acceleration)
  assert.ok(maxSpeedChange(frames) < 260, `speed change per frame ${maxSpeedChange(frames).toFixed(0)}`)
})

test('no idle waves start while a wash is running; they resume once the sea is back', () => {
  const sea = make(4)
  run(sea, 10)
  sea.trigger()
  const n = sea.surges
  let firstAt = null
  let backAt = null
  run(sea, 20, P, (s) => {
    if (backAt === null && !s.washing) backAt = s.clock
    if (firstAt === null && s.surges > n) firstAt = s.clock
  })
  assert.ok(backAt !== null && firstAt !== null)
  assert.ok(firstAt > backAt, 'only after the wash has washed back in')
})

test('a finger holding the sea: the water follows it, bulges under it, and keeps moving', () => {
  const sea = make(5)
  run(sea, 1, CALM)
  sea.pullStart(100, 150)
  for (let i = 1; i <= 30; i++) {
    sea.pullMove(100, 150 + i * 7)
    sea.update(1 / 60, CALM)
  }
  // hold still for two seconds
  const frames = run(sea, 2, CALM)
  const last = frames[frames.length - 1]
  const under = Math.round((100 / W) * (SEA_COLS - 1))
  const far = SEA_COLS - 1
  assert.ok(Math.abs(last.y[under] - sea.pull.D) < 0.15 * sea.pull.D, 'under the finger the water is where it is pulled to')
  assert.ok(last.y[far] < last.y[under] * 0.85, 'and less far from it: a bulge')
  // it's never static while held: some of the edge is always moving
  for (const f of frames.slice(20)) assert.ok(Math.max(...f.v.map(Math.abs)) > 2, 'the held water keeps sloshing')
  // sideways, the bulge follows the finger
  for (let i = 0; i < 60; i++) {
    sea.pullMove(300, 360)
    sea.update(1 / 60, CALM)
  }
  const right = Math.round((300 / W) * (SEA_COLS - 1))
  assert.ok(sea.y[right] > sea.y[under], 'the bulge moved with the finger')
})

test('let go past the commit point it flows over; let go early it just washes back', () => {
  const commit = make(6)
  run(commit, 1, CALM)
  commit.pullStart(200, 150)
  for (let i = 1; i <= 40; i++) {
    commit.pullMove(200, 150 + i * 10)
    commit.update(1 / 60, CALM)
  }
  run(commit, 0.4, CALM)
  const held = commit.mean.y
  commit.pullEnd(0)
  assert.equal(commit.washes, 1)
  const after = run(commit, 3, CALM)
  assert.ok(Math.max(...after.map((f) => f.mean.y)) > H - SEA_Y, 'it flows over the bottom')
  assert.ok(Math.abs(after[0].mean.y - held) < 30, 'carrying on from where it was held')
  assert.ok(maxSpeedChange(after) < 260, 'without a lurch')

  const early = make(7)
  run(early, 1, CALM)
  early.pullStart(200, 150)
  for (let i = 1; i <= 20; i++) {
    early.pullMove(200, 150 + i * 5)
    early.update(1 / 60, CALM)
  }
  run(early, 0.4, CALM)
  early.pullEnd(0)
  assert.equal(early.washes, 0)
  const back = run(early, 6, CALM)
  assert.ok(Math.min(...back.map((f) => f.mean.y)) < 0, 'it runs back past the line')
  assert.ok(Math.abs(back[back.length - 1].mean.y) < 20, 'and settles')
  assert.ok(maxSpeedChange(back) < 40)
})

test('a strong flick commits too, and a wash already running up cannot be grabbed', () => {
  const s = make(8)
  run(s, 1, CALM)
  s.pullStart(200, 150)
  s.pullMove(200, 190)
  run(s, 0.2, CALM)
  s.pullEnd(WAVE_TIMING.FLICK_SPEED + 100)
  assert.equal(s.washes, 1)
  run(s, 0.2, CALM)
  assert.equal(s.phase, PHASE.UPRUSH)
  s.pullStart(200, 150)
  assert.equal(s.pull, null)
})

test('Lap reach scales how far the idle waves come up the beach', () => {
  const reach = (lapReach) => {
    const sea = make(9)
    const p = { ...P, lapReach }
    let top = 0
    run(sea, 120, p, (s) => (top = Math.max(top, s.mean.y)))
    return top
  }
  const full = reach(1)
  const less = reach(0.5)
  assert.ok(less < full * 0.7 && less > full * 0.3, `${less.toFixed(1)} vs ${full.toFixed(1)}`)
})

test('freezeAt is deterministic and holds still', () => {
  const a = make(10)
  const b = make(10)
  const sa = a.freezeAt(0.3, P)
  const sb = b.freezeAt(0.3, P)
  assert.deepEqual(Array.from(sa.shore), Array.from(sb.shore))
  const before = Array.from(a.y)
  run(a, 1)
  assert.deepEqual(Array.from(a.y), before)
})
