// Decisions for one touch on the grid, pure so they can be tested (see the README's gesture
// recipe for where each is called).

// Is the grid still visibly moving toward where it will land? A gap under `rest` (tiles; 2 pt
// worth) is a spring's invisible tail, so a touch there counts as touching a resting grid.
export function isMoving(panX, panY, targetX, targetY, rest) {
  'worklet'
  return Math.max(Math.abs(panX - targetX), Math.abs(panY - targetY)) > rest
}

// A quick tap selects on a resting grid, or while a tapped item is still sliding in (the newer
// tap wins). A tap that stops a throw only stops it, like a scroll view.
export function tapSelects(wasMoving, wasSliding) {
  'worklet'
  return !wasMoving || wasSliding
}

// After a touch that never became a drag, land a stopped glide on the nearest item, unless a tap
// already chose where to go.
export function settlesAfterTouch(activated, wasMoving, tapped) {
  'worklet'
  return !activated && wasMoving && !tapped
}

// One drag sample: the content follows the finger's movement since the previous sample, at the
// current pt per tile `pitch`. Stepping (rather than start − total translation / pitch) keeps the
// content under a still finger while a pinch changes the zoom mid-drag. RNGH zeroes the
// translation when the pan activates, so start `last` at 0.
export function dragPan(pan, translation, last, pitch) {
  'worklet'
  return pan - (translation - last) / pitch
}
