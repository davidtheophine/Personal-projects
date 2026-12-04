import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closePose, closeTimes, cycle, cyclePhases, cyclePose, envelopeLayout, envelopeTop, isInPocket, letterCentre, openPose, openTimes, spring } from './envelopeMotion.js'
import { TUNING } from '../config.js'

const KEYS = ['turn', 'flap', 'drop', 'rise', 'o1', 'o2', 'recede']
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} ≉ ${b}`)
// the iPhone 17 Pro the studio previews on (App.js lays the shelf out the same way)
const LAY = envelopeLayout({ cy: 465, h: 874, P: 1500 })
const open = (t) => openPose(t, TUNING)
const close = (t) => closePose(t, TUNING)
const OPEN_END = openTimes(TUNING).total
const CLOSE_END = closeTimes(TUNING).total
const when = (pose, test, until) => {
  for (let t = 0; t <= until; t++) if (test(pose(t))) return t
  return Infinity
}
const some = (pose, test, until) => when(pose, test, until) < Infinity
const every = (pose, test, until) => !some(pose, (p) => !test(p), until)
const letterBottom = (p) => letterCentre(LAY, p) + LAY.letterH / 2

test('open starts on the shelf and ends open; close starts open and ends back on the shelf', () => {
  for (const k of KEYS) near(open(0)[k], 0, 1e-9, `open at 0: ${k}`)
  for (const k of KEYS) near(open(OPEN_END + 500)[k], 1, 0.01, `open at the end: ${k}`)
  for (const k of KEYS) near(close(0)[k], 1, 1e-9, `close at 0: ${k}`)
  for (const k of KEYS) near(close(CLOSE_END)[k], 0, 5e-4, `close at the end: ${k}`)
})

test('both are quick: under a second each, for something done many times a day', () => {
  assert.ok(OPEN_END <= 950, `open takes ${OPEN_END} ms`)
  assert.ok(CLOSE_END <= 950, `close takes ${CLOSE_END} ms`)
})

test('open: the flap opens as the envelope turns over, not after', () => {
  // its back comes round half way over; the flap is moving before it's all the way round
  assert.ok(some(open, (p) => p.turn > 0.5 && p.turn < 0.95 && p.flap > 0.3, OPEN_END), 'flap opening mid-turn')
  // and it's (nearly) open as the envelope lands
  const landed = when(open, (p) => p.turn >= 0.99, OPEN_END)
  assert.ok(open(landed).flap > 0.85, `flap at ${open(landed).flap.toFixed(2)} as it lands`)
})

test('open: the envelope drops as the letter unfolds, in one movement', () => {
  // the envelope sets off as the turn lands
  const drops = when(open, (p) => p.drop > 0.001, OPEN_END)
  assert.ok(open(drops).turn > 0.9, 'turned (nearly) over before it drops')
  // the letter unfolds while the envelope is still on its way down
  assert.ok(some(open, (p) => p.o1 > 0.2 && p.o1 < 0.8 && p.drop > 0.2 && p.drop < 0.95, OPEN_END), 'unfolding while it falls')
  // but only once the folded letter is clear of the pocket's mouth: it never unfolds inside it
  assert.ok(
    every(open, (p) => (p.o1 < 0.02 && p.o2 < 0.02) || letterBottom(p) < envelopeTop(LAY, p) - 1, OPEN_END),
    'unfolds only once out of the pocket',
  )
})

test('close: the letter folds as the envelope rises, and they meet folded', () => {
  assert.ok(some(close, (p) => p.o2 > 0.1 && p.o2 < 0.9 && p.drop < 0.95, CLOSE_END), 'folding while it rises')
  // it reaches the pocket's mouth all but folded, and is folded once half of it is in
  assert.ok(
    every(close, (p) => letterBottom(p) <= envelopeTop(LAY, p) + 0.5 || (p.o1 < 0.12 && p.o2 < 0.12), CLOSE_END),
    'all but folded by the time the envelope takes it',
  )
  assert.ok(
    every(close, (p) => letterBottom(p) <= envelopeTop(LAY, p) + LAY.letterH / 2 || (p.o1 < 0.03 && p.o2 < 0.03), CLOSE_END),
    'folded once half of it is in',
  )
  // and the two arrive at about the same time
  const letterIn = when(close, (p) => p.rise <= 0.01, CLOSE_END)
  const envelopeBack = when(close, (p) => p.drop <= 0.01, CLOSE_END)
  assert.ok(Math.abs(letterIn - envelopeBack) <= 160, `letter in at ${letterIn} ms, envelope back at ${envelopeBack} ms`)
})

test('close: the flap shuts as the envelope turns back, shut before its back turns away', () => {
  const turns = when(close, (p) => p.turn < 0.999, CLOSE_END)
  assert.ok(isInPocket(LAY, close(turns)), 'the letter is in before it turns back')
  assert.ok(close(turns).flap > 0.6, 'the flap is still open as the turn begins: they move together')
  const edgeOn = when(close, (p) => p.turn <= 0.5, CLOSE_END)
  assert.ok(close(edgeOn).flap < 0.08, `flap at ${close(edgeOn).flap.toFixed(3)} as its back turns away`)
})

test('the letter is folded whenever the envelope is turning, so it turns with it as one packet', () => {
  for (const [pose, total] of [
    [open, OPEN_END],
    [close, CLOSE_END],
  ])
    assert.ok(every(pose, (p) => p.turn > 0.999 || p.turn < 0.001 || (p.o1 < 0.02 && p.o2 < 0.02 && isInPocket(LAY, p)), total), 'folded in the pocket while turning')
})

test('nothing jumps, and nothing passes through the paper on the way back', () => {
  for (const [pose, total] of [
    [open, OPEN_END + 500],
    [close, CLOSE_END],
  ]) {
    let prev = pose(0)
    for (let t = 1; t <= total; t++) {
      const cur = pose(t)
      for (const k of KEYS) assert.ok(Math.abs(cur[k] - prev[k]) < 0.04, `${k} jumps at ${t} ms`)
      prev = cur
    }
  }
  for (let t = 0; t <= CLOSE_END; t += 2) {
    const c = close(t)
    for (const k of ['flap', 'o1', 'o2']) assert.ok(c[k] >= -1e-9, `${k} below shut at ${t} ms`)
  }
})

test('the loop is continuous at its seams, and its moments are in order', () => {
  const C = cycle(TUNING)
  for (const at of [0, C.open + C.holdOpen, C.total]) {
    const a = cyclePose(at - 0.5, TUNING)
    const b = cyclePose(at + 0.5, TUNING)
    for (const k of KEYS) near(a[k], b[k], 0.02, `seam at ${at}: ${k}`)
  }
  const phases = cyclePhases(TUNING)
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i].at >= phases[i - 1].at, `${phases[i].key} after ${phases[i - 1].key}`)
  assert.ok(phases.at(-1).at <= C.total)
})

test('the spring settles within 1% by its time, and overshoots only below a ratio of 1', () => {
  for (const z of [0.6, 0.8, 1]) {
    for (let t = 400; t <= 1200; t += 10) near(spring(t, 400, z), 1, 0.0101, `zeta ${z} at ${t}`)
    const peak = Math.max(...Array.from({ length: 400 }, (_, i) => spring(i, 400, z)))
    if (z < 1) assert.ok(peak > 1, `zeta ${z} overshoots`)
    else assert.ok(peak <= 1, 'critically damped never overshoots')
  }
})
