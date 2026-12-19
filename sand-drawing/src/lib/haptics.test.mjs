import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaterHaptics } from './waterHaptics.js'
import { createDrawHaptics } from './drawHaptics.js'
import { Sea, WAVE_TIMING } from '../engine/wave.js'
import { PARAMS } from '../config.js'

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
// a fake Taptic Engine that writes down what it was asked to play, and when
function recorder() {
  const log = []
  let now = 0
  return {
    log,
    at: (t) => (now = t),
    tick: () => log.push({ t: now, k: 'tick' }),
    impact: (style) => log.push({ t: now, k: style }),
  }
}
const P = { ...PARAMS, idleLaps: 0 }
const count = (log, k, from = -Infinity, to = Infinity) => log.filter((e) => e.k === k && e.t >= from && e.t < to).length
const any = (log, from, to) => log.filter((e) => e.t >= from && e.t < to).length
const makeSea = (seed) => new Sea({ seaY: 124, height: 874, width: 402, random: rng(seed) })

test('a full wash: a thump, a rush that thins out, a beat at the turn, then the fizz of the backwash', () => {
  const rec = recorder()
  const feel = createWaterHaptics(rec, { random: rng(1) })
  const sea = makeSea(2)
  let t = 0
  const trace = []
  const step = () => {
    t += 1 / 60
    rec.at(t)
    sea.update(1 / 60, P)
    feel.update(t, sea)
    trace.push({ t, y: sea.mean.y, v: sea.mean.v })
  }
  for (let i = 0; i < 30; i++) step()
  assert.equal(rec.log.length, 0, 'a calm sea with no waves is still')
  sea.trigger()
  const t0 = t
  for (let i = 0; i < 16 * 60; i++) step()
  const log = rec.log
  assert.equal(count(log, 'heavy'), 1, 'one thump as it lets go')
  assert.ok(Math.abs(log.find((e) => e.k === 'heavy').t - t0) < 0.05)
  // the run-up: from the launch to the top
  const top = trace.reduce((m, f) => (f.y > m.y ? f : m), trace[0])
  const tTop = top.t
  const early = any(log, t0 + 0.05, t0 + (tTop - t0) / 2)
  const late = any(log, t0 + (tTop - t0) * 0.75, tTop)
  assert.ok(early > 2 * Math.max(1, late), `the rush thins out as it slows (${early} early, ${late} late)`)
  assert.ok(count(log, 'light', t0, tTop) > 3, 'the rush has some weight')
  assert.ok(count(log, 'soft', tTop - 0.1, tTop + 0.2) >= 1, 'a beat at the turn')
  const drain = count(log, 'tick', tTop + 0.2, tTop + 1.5)
  assert.ok(drain > 15, `the backwash fizzes (${drain} ticks)`)
  // never two taps closer than the fizz allows
  for (let i = 1; i < log.length; i++) {
    if (log[i].k === 'tick' && log[i - 1].k === 'tick') assert.ok(log[i].t - log[i - 1].t >= 0.018 - 1e-9)
  }
})

test('pulling the sea ratchets as it extends, and clicks once at the point of no return', () => {
  const rec = recorder()
  const feel = createWaterHaptics(rec, { random: rng(3) })
  const sea = makeSea(4)
  sea.update(1 / 60, P)
  feel.update(0, sea)
  let t = 0
  sea.pullStart(200, 150)
  for (let i = 0; i < 90; i++) {
    t += 1 / 60
    rec.at(t)
    sea.pullMove(200, 150 + i * 6)
    sea.update(1 / 60, P)
    feel.update(t, sea)
  }
  const pulled = sea.pull.D
  const ticks = count(rec.log, 'tick')
  assert.ok(Math.abs(ticks - Math.floor(pulled / 26)) <= 2, `${ticks} notches for ${pulled.toFixed(0)} pt`)
  assert.equal(count(rec.log, 'rigid'), 1, 'one click when it commits')
  sea.pullEnd(0)
  t += 1 / 60
  rec.at(t)
  sea.update(1 / 60, P)
  feel.update(t, sea)
  assert.equal(count(rec.log, 'heavy'), 1, 'letting go sends the wash')
})

test('the water reaching the line you are drawing is a crisp tap; leaving it, a soft one', () => {
  const rec = recorder()
  const feel = createWaterHaptics(rec, { random: rng(5) })
  const sea = makeSea(6)
  sea.update(1 / 60, P)
  feel.update(0, sea, 400)
  sea.trigger()
  let t = 0
  let reached = null
  let left = null
  for (let i = 0; i < 7 * 60; i++) {
    t += 1 / 60
    rec.at(t)
    const before = sea.front
    sea.update(1 / 60, P)
    feel.update(t, sea, 400)
    if (reached === null && before <= 400 && sea.front > 400) reached = t
    if (reached !== null && left === null && before > 400 && sea.front <= 400) left = t
  }
  assert.ok(rec.log.some((e) => e.k === 'rigid' && Math.abs(e.t - reached) < 1e-9))
  assert.ok(rec.log.some((e) => e.k === 'soft' && Math.abs(e.t - left) < 1e-9))
})

test('muted, or frozen for a screenshot, the water plays nothing', () => {
  const rec = recorder()
  const feel = createWaterHaptics(rec, { random: rng(7) })
  const sea = makeSea(8)
  sea.update(1 / 60, P)
  sea.trigger()
  for (let i = 0; i < 120; i++) {
    sea.update(1 / 60, P)
    feel.update(i / 60, sea, null, false)
  }
  const frozen = makeSea(9)
  frozen.freezeAt(0.2, P)
  for (let i = 0; i < 60; i++) feel.update(2 + i / 60, frozen)
  assert.equal(rec.log.length, 0)
})

test('drawing fizzes with travel: denser with the stick, nothing while the finger rests', () => {
  const trace = (withStick) => {
    const rec = recorder()
    const h = createDrawHaptics(rec, rng(10))
    rec.at(0)
    h.begin(100, 400, 0, true, withStick)
    for (let i = 1; i <= 240; i++) {
      const t = i / 120
      rec.at(t)
      h.move(100 + i * 2.5, 400, t, true) // 300 pt/s for 2 s
    }
    for (let i = 1; i <= 120; i++) {
      const t = 2 + i / 120
      rec.at(t)
      h.move(700, 400, t, true)
    }
    return rec.log
  }
  const finger = trace(false)
  const stick = trace(true)
  assert.equal(finger[0].k, 'soft', 'a finger presses in')
  assert.equal(stick[0].k, 'light', 'the stick taps in')
  const f = count(finger, 'tick', 0, 2)
  const s = count(stick, 'tick', 0, 2)
  // ~22 a second at 300 pt/s: a fizz, not a buzz (the 18 ms gap caps it)
  assert.ok(f > 30 && f < 110, `finger: ${f} ticks over 600 pt`)
  assert.ok(s > f, `stick: ${s} ticks, finer than the finger's ${f}`)
  assert.equal(any(finger, 2.001, Infinity), 0, 'still finger, no fizz')
  const gaps = finger.slice(1).map((e, i) => e.t - finger[i].t)
  assert.ok(Math.min(...gaps) >= 0.018 - 1e-9)
  assert.ok(new Set(gaps.map((g) => g.toFixed(3))).size > 5, 'irregular, not a metronome')
})
