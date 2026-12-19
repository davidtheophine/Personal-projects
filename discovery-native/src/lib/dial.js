import { wrap, wrapNear } from './board.js'

// The FAB's region dial on the globe: names along a strip that loops round (the regions in DIAL
// order), each centred on its own spot, `gap` pt from the next. Positions along the dial are in
// names: name k of the loop sits at k, halfway between two names is between them, and they run
// on either way past the loop's end, so the dial turns round and round. stripX turns a position
// into points along the strip.

// The strip for names `widths` pt wide (in dial order), `gap` pt apart.
export function dialLayout(widths, gap) {
  const n = widths.length
  const at = [0]
  for (let k = 1; k <= n; k++) at.push(at[k - 1] + (widths[k - 1] + widths[k % n]) / 2 + gap)
  return { n, at, loop: at[n], widths }
}

// Points along the strip at position p.
export function stripX(L, p) {
  'worklet'
  const k = Math.floor(p)
  const lap = Math.floor(k / L.n)
  const j = k - lap * L.n
  return lap * L.loop + L.at[j] + (p - k) * (L.at[j + 1] - L.at[j])
}

// Which name of the loop (index into DIAL) is at position k.
export function nameAt(L, k) {
  'worklet'
  return wrap(Math.round(k), L.n)
}

// The position nearest p that shows name j, so the dial turns the short way to it.
export function nearestPos(L, p, j) {
  'worklet'
  const k = Math.round(p)
  return k + wrapNear(j - wrap(k, L.n), L.n)
}
