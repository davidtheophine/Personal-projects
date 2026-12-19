// The feel of sand under the finger (iPhone): a soft press as it touches down, then the light
// fizz as it drags (irregular crisp ticks, about one every 7 pt of travel; the stick's hard tip
// is finer and denser, one every 4.5 pt, and taps rather than presses on touch-down), and a
// slow soft pulse while a resting finger keeps sinking in. Pure: `player` is haptics.js's.
import { createFizz } from './fizz.js'

const SPACING = { finger: 7, stick: 4.5 } // mean pt of travel between ticks

export function createDrawHaptics(player, random = Math.random) {
  const fizz = createFizz(player, random)
  let last = null
  let lastSink = 0
  let tool = 'finger'
  return {
    begin(x, y, t, on, withStick = false) {
      last = [x, y]
      lastSink = 0
      tool = withStick ? 'stick' : 'finger'
      if (!on) return
      player.impact(withStick ? 'light' : 'soft')
      fizz.hold(t)
    },
    move(x, y, t, on) {
      if (!last) return
      const d = Math.hypot(x - last[0], y - last[1])
      last = [x, y]
      if (d > 0.5) lastSink = 0 // moving restarts the sinking
      if (on) fizz.maybe(t, d / SPACING[tool])
    },
    end() {
      last = null
    },
    // a pulse each time a resting finger has sunk another couple of pt
    sink(depth, on) {
      if (!on || depth <= 0) return
      if (lastSink === 0) lastSink = depth
      if (depth - lastSink > 2.2) {
        player.impact(tool === 'stick' ? 'light' : 'soft')
        lastSink = depth
      }
    },
  }
}
