// The shelf, played by hand on the studio's phone, with the app's own motion (src/lib/spring.js,
// MailShelf.jsx): one continuous position `s` in cards; a drag moves it 1:1 (perCard pt of finger
// a card); let go, a flick coasts for throwSec and lands on a card at most throwMax from where the
// drag began (a finger that rested pauseMs before lifting threw nothing); a critically damped
// spring carries it there in about settleSec. A tap on a shelved card brings it to the middle.
// pt and ms throughout, except where the app's own units are kept (cards a second).

import { CAPTION_DEFAULTS } from './render.js'
import { SHELF, TUNING } from '@app/src/config.js'
import { stepCritical, throwTarget } from '@app/src/lib/spring.js'

/** Everything the playground's dials turn, at the app's values. */
export const SHELF_TUNE = {
  // how it looks
  angle: TUNING.angle,
  depth: TUNING.depth,
  gap: TUNING.gap,
  perspective: TUNING.perspective,
  space: TUNING.space,
  visible: TUNING.visible,
  captions: true,
  captionGap: CAPTION_DEFAULTS.gap,
  // how it moves
  perCard: SHELF.dragPerCard,
  throwSec: SHELF.throwSec,
  throwMax: SHELF.throwMax,
  settleSec: SHELF.settleSec,
  pauseMs: SHELF.pauseMs,
}

const STORE = 'letter-shelf:shelf-tune'
export function loadTune() {
  try {
    return { ...SHELF_TUNE, ...JSON.parse(localStorage.getItem(STORE) || '{}') }
  } catch {
    return { ...SHELF_TUNE }
  }
}
export function saveTune(t) {
  try {
    localStorage.setItem(STORE, JSON.stringify(t))
  } catch {
    // private mode: the dials just don't outlive the page
  }
}

/** The tuning as the app's config takes it (src/config.js SHELF and TUNING, and the captions). */
export function forExpo(t) {
  return {
    SHELF: { dragPerCard: t.perCard, throwSec: t.throwSec, throwMax: t.throwMax, settleSec: t.settleSec, pauseMs: t.pauseMs },
    TUNING: { angle: t.angle, depth: t.depth, gap: t.gap, perspective: t.perspective, space: t.space, visible: t.visible, captionGap: t.captionGap },
  }
}

const TAP_SLOP = SHELF.tapSlop // pt
const SAMPLE_MS = 100

export function makeShelfPlay(n) {
  return {
    n,
    s: 0, // where the shelf is, in cards (the one in the middle: round(s))
    v: 0, // cards a second
    target: 0,
    moving: false,
    dragging: false,
    tapped: false,
    y0: 0,
    yLast: 0,
    s0: 0,
    t: 0,
    lastMove: 0,
    travel: 0,
    samples: [],
    /** A finger down (y in screen px, t in ms): it catches the shelf wherever it is. */
    down(y, t) {
      this.dragging = true
      this.moving = false
      this.v = 0
      this.y0 = y
      this.yLast = y
      this.s0 = this.s
      this.travel = 0
      this.lastMove = t
      this.samples = [[t, this.s]]
    },
    /** k: screen px per pt. */
    move(y, t, k, tune) {
      if (!this.dragging) return
      const dy = (y - this.y0) / k
      if (Math.abs(y - this.yLast) / k > 0.5) {
        this.lastMove = t
        this.yLast = y
      }
      this.travel = Math.max(Math.abs(dy), this.travel)
      this.s = this.s0 - dy / tune.perCard
      this.samples.push([t, this.s])
      while (this.samples.length > 2 && t - this.samples[0][0] > SAMPLE_MS) this.samples.shift()
    },
    /** The finger lifts: a tap (it hardly moved) or a throw. Returns true for a tap. */
    up(t, now, tune) {
      if (!this.dragging) return false
      this.dragging = false
      if (this.travel < TAP_SLOP) {
        this.settleTo(Math.round(this.s), 0, now)
        return true
      }
      const s = this.samples
      const [t0, a] = s[0]
      const [t1, b] = s[s.length - 1]
      const still = t - this.lastMove > tune.pauseMs
      const v = !still && t1 > t0 ? ((b - a) / (t1 - t0)) * 1000 : 0
      this.settleTo(throwTarget(this.s, this.s0, v, tune.throwSec, tune.throwMax), v, now)
      return false
    },
    settleTo(target, v, now) {
      this.target = target
      this.v = v
      this.moving = true
      this.t = now
    },
    /** A trackpad's scroll: it moves the shelf, and settles on a card once the scroll stops. */
    wheel(dy, k, tune, now) {
      this.moving = false
      this.s += dy / k / tune.perCard
      clearTimeout(this.wheelTimer)
      this.wheelTimer = setTimeout(() => this.settleTo(Math.round(this.s), 0, performance.now()), 140)
      this.t = now
    },
    /** One frame of the settle. True while it's still moving. */
    step(now, tune) {
      if (!this.moving || this.dragging) return false
      let dt = Math.min(0.05, Math.max(0, (now - this.t) / 1000))
      this.t = now
      const w = (2 * Math.PI) / tune.settleSec
      while (dt > 0) {
        const h = Math.min(1 / 240, dt)
        dt -= h
        const r = stepCritical(this.s, this.v, this.target, w, h)
        this.s = r.x
        this.v = r.v
      }
      if (Math.abs(this.s - this.target) < 2e-4 && Math.abs(this.v) < 2e-3) {
        this.s = this.target
        this.v = 0
        this.moving = false
      }
      return this.moving
    },
    /** The card in the middle, as an index into the inbox. */
    focus() {
      return ((Math.round(this.s) % this.n) + this.n) % this.n
    },
  }
}
