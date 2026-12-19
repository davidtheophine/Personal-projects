// The dial's one line of words (DIAL in islandGeometry.js): where its baseline sits for a size,
// and the size that keeps it inside the tick ring. Its top is fixed just below the bottle's
// sweep, so a bigger size reaches further down, where the ring is narrower. Plain JS, shared by
// DialText.jsx and the tests.
import { DIAL } from './islandGeometry.js'

/** The baseline's depth below the circle's centre, for a font size. */
export const lineBaseline = (size) => DIAL.top + DIAL.capH * size

/** Half the line's width, by SF's average advance. */
export const lineHalfWidth = (text, size) => (String(text || '').length * DIAL.em * size) / 2

/** The line's lower corners stay inside the long ticks. */
export const lineFits = (text, size) => {
  const h = lineHalfWidth(text, size)
  const y = lineBaseline(size)
  return h * h + y * y <= DIAL.ringIn * DIAL.ringIn
}

/** Its size: the style's own, or smaller (never under its min) until it fits. */
export function fitSize(text, style) {
  if (!String(text || '').length) return style.size
  for (let s = style.size; s > style.min; s -= 0.25) if (lineFits(text, s)) return s
  return style.min
}
