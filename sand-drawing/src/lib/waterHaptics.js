// Haptics that follow the water (iPhone). Every frame this reads the sea (wave.js): where its
// edge is and how it's moving, and turns that into touch:
//
//   pulling the sea   a ratchet of ticks as the water extends (one per 26 pt), and one crisp
//                     click the moment you've pulled far enough for it to become a full wash
//                     (a soft one if you ease back under it)
//   a wash lets go    a heavy thump, then the rush: light, then soft impacts that thin out as it
//                     slows
//   the turn          one soft beat as the wash stops and starts back
//   the backwash      the light fizz, quickest as it races back, fading as the sea brakes it
//   waves             a soft tap when a bigger wave arrives, a faint fizz while the water moves
//   your finger       a crisp tap when the water reaches the line you're drawing, fizz while
//                     it's under the moving water, a soft beat when the water leaves it
//
// Pure: `player` is haptics.js's (a fake in the tests); `sea` is the Sea from wave.js.
import { WAVE_TIMING } from '../engine/wave.js'
import { createFizz } from './fizz.js'

const NOTCH = 26 // pt of pulled water per ratchet tick
const RUSH = 1300 // pt/s: a wash at full rush

export function createWaterHaptics(player, { random = Math.random } = {}) {
  const fizz = createFizz(player, random)
  let washes = null
  let surges = null
  let lastT = null
  let lastV = 0
  let notch = 0
  let committed = false
  let fingerWet = false

  const play = (t, style) => {
    player.impact(style)
    fizz.hold(t)
  }

  return {
    // t: seconds; sea: the Sea; fingerY: where the line being drawn is (pt) or null
    update(t, sea, fingerY = null, on = true) {
      const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT))
      lastT = t
      if (washes === null || !on || sea.frozen) {
        // nothing to feel for what happened before we started listening (or while muted)
        washes = sea.washes
        surges = sea.surges
        lastV = sea.vel
        if (!on || sea.frozen) return
      }
      const v = sea.vel

      // pulling the sea down
      if (sea.pull) {
        const pulled = Math.max(0, sea.pull.D)
        const n = Math.floor(pulled / NOTCH)
        if (n > notch) {
          player.tick()
          fizz.hold(t)
        }
        notch = n
        const commit = pulled > WAVE_TIMING.COMMIT_FRACTION * sea.beach
        if (commit !== committed) play(t, commit ? 'rigid' : 'soft')
        committed = commit
      } else {
        notch = 0
        committed = false
      }

      if (sea.washes !== washes) {
        washes = sea.washes
        play(t, 'heavy')
      }
      if (sea.surges !== surges) {
        surges = sea.surges
        if (sea.lastSurge > 30) play(t, 'soft')
      }

      if (sea.washing && !sea.pull) {
        if (v > 0) {
          const u = Math.min(1, v / RUSH)
          fizz.maybe(t, (6 + 44 * u * u) * dt, u > 0.55 ? 'light' : u > 0.25 ? 'soft' : null)
        } else {
          // the turn, out on the beach
          if (lastV > 0 && sea.mean.y > 100) play(t, 'soft')
          fizz.maybe(t, (2 + 30 * Math.min(1, -v / 1100)) * dt)
        }
      } else if (!sea.pull) {
        // the idle sea: a faint fizz while the water runs
        fizz.maybe(t, Math.min(9, Math.abs(v) * 0.07) * dt)
      }
      lastV = v

      if (fingerY !== null && fingerY !== undefined) {
        const wet = sea.front > fingerY
        if (wet !== fingerWet) play(t, wet ? 'rigid' : 'soft')
        fingerWet = wet
        if (wet) fizz.maybe(t, Math.min(35, Math.abs(v) * 0.03) * dt)
      } else fingerWet = false
    },
  }
}
