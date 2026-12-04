// Where the inbox's categories are on the shelf, read from the shelf's own order of ids (which
// changes as mail is deleted and put back). Each category is one run of envelopes, in config.js
// CATEGORIES's order (data/mail.js SHELF_ORDER). `of` is data/mail.js CATEGORY_OF: an id's
// category as an index into CATEGORIES. Pure worklets, so the dial and the shelf ask on the UI thread.

/** The category of the card at index i of `ids` (−1 for none). */
export function categoryAt(ids, i, of) {
  'worklet'
  const id = ids[i]
  if (id === undefined) return -1
  const k = of[id]
  return k === undefined ? -1 : k
}

/** Each category's run in `ids`: { start (its first card's index, −1 if it has none), n }. */
export function categoryRuns(ids, of, count) {
  'worklet'
  const runs = []
  for (let k = 0; k < count; k++) runs.push({ start: -1, n: 0 })
  for (let i = 0; i < ids.length; i++) {
    const k = of[ids[i]]
    if (k === undefined || k < 0 || k >= count) continue
    if (runs[k].start < 0) runs[k].start = i
    runs[k].n++
  }
  return runs
}

// a shelf position as a card index: wrapped round the loop, or held to the ends
function cardIndex(s, n, loop) {
  'worklet'
  const r = Math.round(s)
  return loop ? ((r % n) + n) % n : Math.min(n - 1, Math.max(0, r))
}

/**
 * The run the card at shelf position s is in: its category, the shelf position of its first card
 * (on s's own lap round the loop), and how many there are. Null on an empty shelf.
 */
export function runAt(ids, of, count, s, loop) {
  'worklet'
  const n = ids.length
  if (n === 0) return null
  const i = cardIndex(s, n, loop)
  const k = categoryAt(ids, i, of)
  if (k < 0) return null
  const runs = categoryRuns(ids, of, count)
  return { cat: k, start: Math.round(s) - (i - runs[k].start), n: runs[k].n }
}

/**
 * Where a turn to the next (dir 1) or the previous (dir −1) category goes from shelf position
 * `from`: that category's first card, skipping any with no mail, as a shelf position on the same
 * lap — so the shelf turns the way it was asked, never more than once round. Null when there's
 * nowhere else to go (one category left, or the end of a shelf that doesn't loop).
 */
export function switchTarget(ids, of, count, from, dir, loop) {
  'worklet'
  const n = ids.length
  if (n === 0 || dir === 0) return null
  const i = cardIndex(from, n, loop)
  const here = categoryAt(ids, i, of)
  const runs = categoryRuns(ids, of, count)
  let k = here < 0 ? 0 : here
  let found = false
  for (let step = 0; step < count; step++) {
    k = (((k + dir) % count) + count) % count
    if (runs[k].n > 0) {
      found = true
      break
    }
  }
  if (!found || k === here) return null
  const start = runs[k].start
  if (!loop) {
    if ((dir > 0 && start <= i) || (dir < 0 && start >= i)) return null
    return start
  }
  const r = Math.round(from)
  const ahead = dir > 0 ? (((start - i) % n) + n) % n : -((((i - start) % n) + n) % n)
  return r + ahead
}
