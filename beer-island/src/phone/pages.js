// Pages: swipe the open island sideways for the next nearest bar, each in a bottle of its own.
// The nearest bar gets the base bottle (the clear longneck, or the look in config.LOOK); the
// rest take the Bottle Lab's other templates in the lab's order, so every swipe shows another
// design. Plain JS (pages.test.mjs); the gesture maths are worklets for the UI thread.
import { TEMPLATES, normalizeLook } from '../engine/look.js'
import { LOOK, MAX_PAGES, PAGER } from './config.js'
import { rubberband } from './motion.js'

/** The bottle for page i (0 = the nearest bar): a complete look, so nothing carries over. */
export function pageLook(i) {
  const n = TEMPLATES.length
  const t = TEMPLATES[((i % n) + n) % n]
  return normalizeLook(i === 0 ? { ...t.design, ...(LOOK || {}) } : t.design)
}

export const PAGE_LOOKS = Array.from({ length: MAX_PAGES }, (_, i) => pageLook(i))

/**
 * The page order for an activation: the bars' ids nearest first, frozen when the target locks,
 * so the pages don't reshuffle under the finger as you walk (distances still update).
 */
export function freezeOrder(bars, max) {
  return (bars || []).slice(0, max ?? MAX_PAGES).map((b) => b.id)
}

/** The bars in page order, freshly measured (from the data layer's re-measured list). */
export function pagesFrom(order, bars) {
  const byId = new Map((bars || []).map((b) => [b.id, b]))
  return (order || []).map((id) => byId.get(id)).filter(Boolean)
}

/**
 * Arrival at whichever bar is picked, with the data layer's hysteresis: in at `enter` metres,
 * out again only past `exit`, so standing at the door doesn't flicker.
 */
export function arrivedAt(wasArrived, distance, enter, exit) {
  if (!Number.isFinite(distance)) return !!wasArrived
  return wasArrived ? distance <= exit : distance <= enter
}

// ---- the gesture (worklets) ----------------------------------------------------------------

/** Finger → page offset: 1:1, with rubber-band resistance past the first and the last page. */
export function pageDrag(dx, page, count, width) {
  'worklet'
  const edge = (dx > 0 && page <= 0) || (dx < 0 && page >= count - 1)
  if (!edge) return dx
  return rubberband(dx, width)
}

/**
 * Release → the page it settles on. The release velocity (points/s) is projected forward, so a
 * flick turns the page as surely as a long drag; past the ends it springs back.
 */
export function settlePage(page, count, dx, vx, width) {
  'worklet'
  const projected = dx + vx * PAGER.projectS
  if (projected < -width * PAGER.commit && page < count - 1) return page + 1
  if (projected > width * PAGER.commit && page > 0) return page - 1
  return page
}
