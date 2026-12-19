// Decisions for one touch on the explore grid, pure so they can be tested.

// Is the grid still visibly moving toward where it will land? A gap under `restPx` is
// a spring's invisible tail, so a touch there counts as touching a resting grid.
export function isMoving(panX, panY, targetX, targetY, restPx) {
  'worklet'
  return Math.max(Math.abs(panX - targetX), Math.abs(panY - targetY)) > restPx
}

// A quick tap selects on a resting grid, or while a tapped tile is still sliding in
// (the newer tap wins). A tap that stops a throw only stops it.
export function tapSelects(wasMoving, wasSliding) {
  'worklet'
  return !wasMoving || wasSliding
}

// After a touch that never became a drag, land a stopped glide on the nearest tile —
// unless a tap already chose where to go. Holds whichever callback runs first.
export function settlesAfterTouch(activated, wasMoving, tapped) {
  'worklet'
  return !activated && wasMoving && !tapped
}

// One drag sample: the content follows the finger's movement since the previous sample, at
// the current points per tile `P`. Stepping, rather than start - total translation / P, keeps
// the content under a still finger while a pinch changes the zoom mid-drag. RNGH zeroes the
// translation when the pan activates, so start `last` at 0: the first sample is all real
// finger movement, not slop.
export function dragPan(pan, translation, last, P) {
  'worklet'
  return pan - (translation - last) / P
}
