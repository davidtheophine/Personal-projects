import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PULL_FULL,
  SHEET_END,
  SHEET_INSET,
  SHEET_TOP,
  pullTime,
  reducedPose,
  sheetCloseTimes,
  sheetClosePose,
  sheetCycle,
  sheetCyclePose,
  sheetInPocket,
  sheetLayout,
  sheetOpens,
  sheetOpenTimes,
  sheetOpenPose,
  sheetPose,
  shelfPose,
} from './sheetMotion.js'
import { PANEL, layoutSheetView } from './sheetFold.js'

const SCREEN = { w: 402, h: 874, cy: 465, P: 1500 }
const ENV = { w: 360, h: 172, tip: 0.64 * 172 }
const W = 350
const lay = sheetLayout(SCREEN, ENV, W, 2400)
const seen = (y, z) => SCREEN.cy + ((y - SCREEN.cy) * SCREEN.P) / (SCREEN.P - z)
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps
const KEYS = ['turn', 'flap', 'envTop', 'envZ', 'letterY', 'letterZ', 'fold', 'u', 'recede']
const each = (from, to, fn) => {
  for (let t = from; t <= to; t += 1) fn(t)
}

test('the sheet fills the screen: the paper’s width but for its edges, its top just under the status bar', () => {
  const s = SCREEN.P / (SCREEN.P - lay.lift)
  assert.ok(near(W * s, SCREEN.w - 2 * SHEET_INSET, 1e-6))
  assert.ok(near(seen(lay.top, lay.lift), SHEET_TOP, 1e-6))
  // five panels of a long letter run past the foot of the screen, and folded, the packet's in
  // the middle, in its envelope
  assert.ok(seen(lay.top + 5 * PANEL, lay.lift) > SCREEN.h)
  assert.ok(Math.abs(lay.inTop + PANEL / 2 - SCREEN.cy) < 10)
})

test('the sheet stays attached to the foot of the screen: scrolled all the way, its last line clears the home bar and the paper runs on past', () => {
  for (const [L, end] of [[2400, 2330], [2400, 2200], [1760, 1650], [960, 880], [800, 400]]) {
    const l = sheetLayout(SCREEN, ENV, W, L, end)
    // the paper's own foot, scrolled as far as it goes: never above the foot of the screen
    const foot = seen(l.top + L - l.range, l.lift)
    assert.ok(foot >= SCREEN.h, `${L}: the paper ends at ${foot.toFixed(0)}, above the foot`)
    // and its last line rests SHEET_END above it, or the letter doesn't need scrolling at all
    const last = seen(l.top + end - l.range, l.lift)
    if (l.range > 0) assert.ok(Math.abs(last - (SCREEN.h - SHEET_END)) < 1 || foot - SCREEN.h < 3, `${L}/${end}: its last line at ${last.toFixed(0)}`)
    else assert.ok(last <= SCREEN.h - SHEET_END + 1, `${L}/${end}: fits without scrolling, its last line at ${last.toFixed(0)}`)
  }
})

test('a short email is a shorter sheet, still coming up from the foot of the screen: the whole of it in view, the paper running on past the foot, and it never scrolls', () => {
  for (const [L, end] of [[320, 250], [480, 410], [640, 560]]) {
    const l = sheetLayout(SCREEN, ENV, W, L, end)
    const top = seen(l.top, l.lift)
    const last = seen(l.top + end, l.lift)
    const foot = seen(l.top + L, l.lift)
    assert.ok(l.short && l.range === 0, `${L}: short, no scrolling`)
    // its last line rests SHEET_END above the foot of the screen, the paper running on past it
    assert.ok(Math.abs(last - (SCREEN.h - SHEET_END)) < 1, `${L}: its last line at ${last.toFixed(0)}`)
    assert.ok(foot >= SCREEN.h - 1e-6, `${L}: the paper ends at ${foot.toFixed(0)}, above the foot`)
    // and its top lower than a long sheet's
    assert.ok(top > SHEET_TOP + 1, `${L}: its top at ${top.toFixed(0)}`)
  }
  assert.ok(!sheetLayout(SCREEN, ENV, W, 2400, 2330).short)
})

test(`open: from the shelf to the sheet in under a second, the envelope gone below the screen`, () => {
  const T = sheetOpenTimes()
  assert.ok(T.total < 1000)
  const a = sheetOpenPose(0, lay)
  const rest = shelfPose(lay)
  for (const k of KEYS) assert.ok(near(a[k], rest[k], 1e-6), `starts at rest: ${k}`)
  const b = sheetOpenPose(T.total + 1, lay)
  const open = sheetPose(lay, 0)
  for (const k of KEYS) assert.ok(near(b[k], open[k], 1e-3), `ends open: ${k}`)
  assert.ok(b.fold < 1e-9 && near(b.letterY, lay.anchor) && near(b.letterZ, lay.lift))
  assert.ok(seen(b.envTop, b.envZ) > SCREEN.h + 10, 'no peek: the whole envelope below the screen')
})

test(`the letter leaves only through an open flap, never through the bottom of its pocket`, () => {
  const T = sheetOpenTimes()
  each(0, T.total, (t) => {
    const p = sheetOpenPose(t, lay)
    const out = p.envTop + lay.pocketY - p.letterY // how far it has slid up out of the pocket
    assert.ok(out >= -1e-6, `${t} ms: through the bottom`)
    if (p.turn < 0.5) assert.ok(out < 0.5, `${t} ms: out while the front's toward you`)
    if (out > 8) assert.ok(p.flap > 0.7, `${t} ms: out past a flap only ${p.flap.toFixed(2)} open`)
  })
})

test(`in the pocket, the letter is never wider than its envelope, as seen`, () => {
  const check = (p, at) => {
    if (!sheetInPocket(lay, p)) return
    const letter = (W * SCREEN.P) / (SCREEN.P - p.letterZ)
    const env = (ENV.w * SCREEN.P) / (SCREEN.P - p.envZ)
    assert.ok(letter < env - 4, `${at}: letter ${letter.toFixed(1)} vs envelope ${env.toFixed(1)}`)
  }
  each(0, sheetOpenTimes().total, (t) => check(sheetOpenPose(t, lay), `open ${t} ms`))
  each(0, sheetCloseTimes().total, (t) => check(sheetClosePose(t, lay), `close ${t} ms`))
})

test(`the open overlaps: it opens out before the envelope is gone, and comes toward you as it drops`, () => {
  const T = sheetOpenTimes()
  assert.ok(T.unfold.at < T.drop.at + T.drop.ms, 'opening out while the envelope still falls away')
  assert.ok(T.lift.at < T.drop.at + T.drop.ms)
  assert.ok(T.drop.at < T.turn.at + T.turn.ms, 'dropping as it finishes turning')
  assert.ok(T.flap.at < T.turn.at + T.turn.ms, 'the flap opens as it turns')
  // and the letter's out of the pocket before it comes toward you much
  each(0, T.total, (t) => {
    const p = sheetOpenPose(t, lay)
    if (sheetInPocket(lay, p)) assert.ok(p.letterZ - p.envZ < 25, `${t} ms`)
  })
})

test(`close: from the open sheet back to the shelf in under a second; folded before it goes in`, () => {
  const T = sheetCloseTimes()
  assert.ok(T.total < 1000)
  const a = sheetClosePose(0, lay)
  const open = sheetPose(lay, 0)
  for (const k of KEYS) assert.ok(near(a[k], open[k], 1e-3) || (k === 'envTop' && a.envTop >= lay.offTop - 1e-6) || k === 'envZ', `starts open: ${k} ${a[k]} vs ${open[k]}`)
  const b = sheetClosePose(T.total + 1, lay)
  const rest = shelfPose(lay)
  for (const k of KEYS) assert.ok(near(b[k], rest[k], k === 'flap' ? 5e-3 : 1e-3), `ends on the shelf: ${k} ${b[k]} vs ${rest[k]}`)
  // folded by the time the envelope's pocket reaches it, and in the pocket from then on, in the
  // middle of the screen
  each(0, T.total, (t) => {
    const p = sheetClosePose(t, lay)
    if (sheetInPocket(lay, p)) assert.ok(p.fold > 0.95, `${t} ms: in the pocket only ${p.fold.toFixed(2)} folded`)
  })
  each(T.take.at + T.take.ms, T.total, (t) => {
    const p = sheetClosePose(t, lay)
    assert.ok(sheetInPocket(lay, p) && near(p.envTop, lay.restTop, 1e-6), `${t} ms`)
  })
  // the flap's shut before the envelope's back turns away
  each(0, T.total, (t) => {
    const p = sheetClosePose(t, lay)
    if (p.turn < 0.5) assert.ok(p.flap < 0.06, `${t} ms: flap ${p.flap.toFixed(2)}`)
    assert.ok(p.flap <= 1 + 1e-9 && p.flap >= -1e-9, 'no flap pressed past the pocket')
  })
})

test(`nothing jumps or jolts: each part speeds up and slows down smoothly, wherever you can see it`, () => {
  // the change in each part's speed, a millisecond to the next (pt or progress per ms²)
  const limit = { envTop: 0.25, letterY: 0.15, letterZ: 0.1, envZ: 0.12, turn: 0.001, fold: 0.001 }
  for (const [name, fn, total] of [
    ['open', sheetOpenPose, sheetOpenTimes().total],
    ['close', sheetClosePose, sheetCloseTimes().total],
  ]) {
    let p0 = fn(0, lay)
    let p1 = fn(1, lay)
    each(2, total + 20, (t) => {
      const p2 = fn(t, lay)
      // the envelope, once it's below the screen, can do as it likes
      const hidden = seen(Math.min(p0.envTop, p2.envTop), p2.envZ) > SCREEN.h
      for (const [k, d] of Object.entries(limit)) {
        if (hidden && (k === 'envTop' || k === 'envZ')) continue
        const jolt = Math.abs(p2[k] - 2 * p1[k] + p0[k])
        assert.ok(jolt <= d, `${name} ${t} ms: ${k} jolts ${jolt.toFixed(4)}`)
      }
      p0 = p1
      p1 = p2
    })
  }
})

test(`the loop ends where it began, scrolls a little while it reads, and Reduce Motion only fades`, () => {
  const C = sheetCycle()
  const a = sheetCyclePose(0, lay)
  const b = sheetCyclePose(C.total - 1, lay)
  for (const k of KEYS) assert.ok(near(a[k], b[k], 1e-6), k)
  const reading = sheetCyclePose(C.open + 1300, lay)
  assert.ok(reading.u > 200, 'scrolled while reading')
  assert.ok(near(sheetCyclePose(C.open + C.read - 1, lay).u, 0, 0.5), 'back at the top to put it away')
  const r = reducedPose(lay, true, 110)
  assert.ok(r.turn === 0 && r.fold === 0 && r.envAlpha > 0 && r.envAlpha < 1 && near(r.letterAlpha, 1 - r.envAlpha))
  assert.ok(near(r.envTop, lay.restTop) && near(r.letterY, lay.anchor))
})

test(`a pull down from the top takes the close most of the way, in step with the pull`, () => {
  assert.equal(pullTime(0), 0)
  let last = 0
  for (let pt = 10; pt <= PULL_FULL * 1.5; pt += 10) {
    const t = pullTime(pt)
    assert.ok(t >= last)
    last = t
  }
  // at a full pull the envelope's come up on screen to meet it, but hasn't taken it
  const full = sheetClosePose(pullTime(PULL_FULL), lay)
  assert.ok(seen(full.envTop - lay.tip * full.flap, full.envZ) < SCREEN.h - 60, 'the envelope (its open flap first) coming up as you pull')
  assert.ok(!sheetInPocket(lay, full), 'it takes the letter only once you let go and it shuts')
  // the fold goes with the pull: a quarter of the pull, a quarter of the way
  const foldAt = (pt) => sheetClosePose(pullTime(pt), lay).fold
  assert.ok(near(foldAt(PULL_FULL / 4), 0.75 / 4, 1e-3) && near(foldAt(PULL_FULL), 0.75, 1e-3))
})

// the lowest the letter reaches on screen, folding (its lower panels hang below it as they swing)
function lowest(p) {
  const L = layoutSheetView(2400, { u: 0, opens: sheetOpens(lay, p.fold), soft: 5 })
  const dy = p.letterY - L.anchor * PANEL
  let low = -1e9
  for (const s of L.strips) {
    if (s.vb > 800 + 1e-6) continue
    const len = (s.vb - s.va) * s.k
    for (const [y, z] of [[s.y0, s.z0], [s.y0 + len * Math.cos(s.theta), s.z0 + len * Math.sin(s.theta)]]) low = Math.max(low, seen(y + dy, z + p.letterZ))
  }
  return low
}

test('closing, the envelope peeks up into view by the middle of the fold, its open flap floating clear below the paper — never touching it — until it has shut', () => {
  const T = sheetCloseTimes()
  let shown = null
  each(0, T.total, (t) => {
    const p = sheetClosePose(t, lay)
    // its highest point: the tip of its open flap
    const top = seen(p.envTop - lay.tip * p.flap, p.envZ)
    if (shown === null && top < SCREEN.h) shown = p.fold
    // once it's on screen, below the paper's lowest edge: never behind it, never touching it
    if (top < SCREEN.h && p.fold < 0.995 && !sheetInPocket(lay, p)) assert.ok(top - lowest(p) > 25, `${t} ms: the envelope ${(top - lowest(p)).toFixed(0)} pt from the paper`)
  })
  assert.ok(shown !== null && shown < 0.6, `on screen from ${shown?.toFixed(2)} folded`)
})

test('opening, the letter springs open as soon as it is clear, while the envelope is still falling away', () => {
  const T = sheetOpenTimes()
  let opening = null
  each(0, T.total, (t) => {
    const p = sheetOpenPose(t, lay)
    if (opening === null && p.fold < 0.9) opening = p
    if (p.fold < 0.999 && seen(p.envTop, p.envZ) < SCREEN.h) assert.ok(seen(p.envTop, p.envZ) - lowest(p) > 30, `${t} ms: the envelope over the paper`)
  })
  assert.ok(opening && seen(opening.envTop, opening.envZ) < SCREEN.h + 40, 'unfolding before the envelope is gone')
})

test('turned over, then opened by its flap: every hand-over is seamless, and the flap follows the finger', async () => {
  const { sheetBackPose, sheetOutPose, sheetOutTimes, sheetPose: openPose, flapFor, liftFor, turnOf, TURN_MS, BACK_Z } = await import('./sheetMotion.js')
  const keys = ['turn', 'envTop', 'envZ', 'letterY', 'letterZ', 'fold', 'recede']
  // the shelf → turned over: none of it moves at the start, and it ends turned all the way, nearer
  assert.equal(turnOf(0), 0)
  assert.equal(turnOf(TURN_MS), 1)
  const rest = sheetBackPose(lay, 0, 0)
  assert.equal(rest.envZ, 0)
  assert.equal(rest.recede, 0)
  assert.ok(Math.abs(sheetBackPose(lay, 1, 0).envZ - BACK_Z) < 1e-9)
  for (const f of [0, 0.2, 0.38, 0.7, 1]) {
    // let go: the open picks up exactly where the finger left it …
    const back = sheetBackPose(lay, 1, f)
    const out0 = sheetOutPose(0, lay, f)
    for (const k of keys) assert.ok(Math.abs(back[k] - out0[k]) < 1e-6, `flap ${f}: ${k} ${back[k]} → ${out0[k]}`)
    assert.ok(Math.abs(out0.flap - f) < 1e-6)
    // … and ends where the sheet is read
    const T = sheetOutTimes(f)
    const end = sheetOutPose(T.total, lay, f)
    const read = openPose(lay, 0)
    for (const k of ['letterY', 'letterZ', 'fold', 'recede']) assert.ok(Math.abs(end[k] - read[k]) < 0.02, `flap ${f}: ends ${k} ${end[k]} vs ${read[k]}`)
    // the letter only leaves through an open flap: it's most of the way open before the drop gets going
    const atDrop = sheetOutPose(T.drop.at + 0.3 * T.drop.ms, lay, f)
    assert.ok(atDrop.flap > 0.8, `flap ${f}: ${atDrop.flap.toFixed(2)} open as it drops`)
    // the finger and the flap agree
    assert.ok(Math.abs(flapFor(liftFor(f, 90), 90) - f) < 1e-6)
  }
  // a finger lifted as far as the flap's tip stands it straight up, twice as far opens it flat
  assert.ok(Math.abs(flapFor(90, 90) - 0.5) < 1e-9)
  assert.equal(flapFor(180, 90), 1)
  assert.equal(flapFor(-20, 90), 0)
})
