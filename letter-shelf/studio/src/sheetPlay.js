// The Open & close view played by hand: tap the envelope to open it; drag the sheet to read it
// (the page slides up as a whole, and stops at its end); at the top, pull it down to fold it back
// into the middle — past a third of the way, or with a flick, it goes; short of that it springs
// back to the sheet. The renderer asks for the pose with the layout it's using
// (lib/sheetMotion.js), on the studio's frame clock.

import { EASE_OUT, bezier } from '@app/src/lib/envelopeMotion.js'
import { PULL_FULL, pullTime, reducedPose, sheetCloseTimes, sheetClosePose, sheetOpenTimes, sheetOpenPose, sheetPose, shelfPose } from '@app/src/lib/sheetMotion.js'
import { makeScroller } from './readScroll.js'

const COMMIT = 0.33 // of PULL_FULL: let go past this and it goes
const FLICK = 0.45 // pt/ms down: a flick this fast goes, however short the pull
const STILL_MS = 90

export function makeSheetPlay() {
  const sc = makeScroller()
  const p = {
    mode: 'scrub', // scrub (through the frames, by hand) | try (play it)
    reduce: false,
    phase: 'shelf', // shelf | opening | sheet | closing | back
    t0: 0,
    from: 0, // ms into the close a pull got to
    pull: 0, // pt pulled down from the top, on screen
    pulling: false,
    y: 0,
    downAt: 0,
    travel: 0,
    samples: [],
    scroller: sc,
  }
  p.moving = () => p.phase === 'opening' || p.phase === 'closing' || p.phase === 'back' || sc.moving
  p.reset = () => {
    p.phase = 'shelf'
    p.pull = 0
    p.pulling = false
    sc.jump(0)
  }
  p.pose = (lay, now) => {
    sc.range = lay.range
    sc.dim = 700
    const ms = now - p.t0
    if (p.phase === 'opening') {
      if (ms >= (p.reduce ? 240 : sheetOpenTimes().total)) p.phase = 'sheet'
      else return p.reduce ? reducedPose(lay, true, ms) : sheetOpenPose(ms, lay)
    }
    if (p.phase === 'closing') {
      const t = p.from + ms
      if (t >= (p.reduce ? 240 : sheetCloseTimes().total)) p.phase = 'shelf'
      else return p.reduce ? reducedPose(lay, false, ms) : sheetClosePose(t, lay)
    }
    if (p.phase === 'back') {
      // a short pull, let go: the close runs back to the sheet
      const k = bezier(EASE_OUT, Math.min(1, ms / 220))
      if (k >= 1) {
        p.phase = 'sheet'
        p.pull = 0
      } else return sheetClosePose(p.from * (1 - k), lay)
    }
    if (p.phase === 'sheet') {
      if (p.pull > 0 && !p.reduce) return sheetClosePose(pullTime(p.pull), lay)
      sc.step(now)
      return sheetPose(lay, sc.u)
    }
    return shelfPose(lay)
  }
  // k: screen px per sheet pt (for the scroll); s: screen px per phone pt (for the pull)
  p.down = (y, t) => {
    p.y = y
    p.downAt = t
    p.travel = 0
    p.samples = [[t, 0]]
    if (p.phase === 'sheet') sc.down(y, t)
  }
  p.move = (y, t, k, s) => {
    const dy = y - p.y
    p.y = y
    p.travel += Math.abs(dy)
    if (p.phase !== 'sheet') return
    // at the top, dragging down takes hold of the sheet to put it away
    if (!p.pulling && dy > 0 && sc.u <= 0.5 && sc.raw <= 0.5) {
      p.pulling = true
      sc.dragging = false
      sc.jump(0)
    }
    if (p.pulling) {
      p.pull = Math.max(0, p.pull + dy / s)
      p.samples.push([t, p.pull])
      while (p.samples.length > 2 && t - p.samples[0][0] > 100) p.samples.shift()
      if (p.pull === 0 && dy < 0) {
        // back up past the top: reading again
        p.pulling = false
        sc.down(y, t)
      }
      return
    }
    sc.move(y, t, k)
  }
  p.up = (t, now) => {
    if (p.phase === 'shelf' && p.travel < 6) {
      p.phase = 'opening'
      p.t0 = now
      return
    }
    if (p.phase !== 'sheet') return
    if (!p.pulling) {
      sc.up(t)
      return
    }
    p.pulling = false
    const s = p.samples
    const [t0, a] = s[0]
    const [t1, b] = s[s.length - 1]
    const v = t1 > t0 && t - t1 < STILL_MS ? (b - a) / (t1 - t0) : 0
    p.from = pullTime(p.pull)
    p.t0 = now
    if (p.pull > COMMIT * PULL_FULL || v > FLICK) {
      p.phase = 'closing'
      if (p.reduce) p.from = 0
    } else p.phase = 'back'
    p.pull = 0
  }
  return p
}
