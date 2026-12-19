// The light fizz: a train of the lightest taps the Taptic Engine makes (selection ticks), at
// irregular intervals like grains giving way or bubbles popping. It's a Poisson process: each
// call fires with probability 1 - e^-amount, where amount is rate x dt (water) or travel /
// spacing (drawing), and never closer than 18 ms to the last tap, so it stays crisp, not a buzz.
// `player` is { tick(), impact(style) } (see haptics.js); pure, so it's testable.
export function createFizz(player, random = Math.random, minGap = 0.018) {
  let last = -Infinity
  return {
    maybe(t, amount, style = null) {
      if (!(amount > 0) || t - last < minGap) return false
      if (random() >= 1 - Math.exp(-amount)) return false
      last = t
      if (style) player.impact(style)
      else player.tick()
      return true
    },
    // something else just played: keep the gap after it too
    hold(t) {
      last = t
    },
  }
}
