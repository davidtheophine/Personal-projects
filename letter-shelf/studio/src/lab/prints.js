// The field's prints: each stamp (or stamp on its envelope) printed once through the paper shader,
// at the size it's seen nearest, then halved and halved again on a 2D canvas, so a small one is the
// big one averaged down (its screens become their tone, as the eye takes them).
//
// A print is a synchronous GPU draw of 30–150 ms, so prints are made only while the field is at
// rest (setPaused), one per turn of the event loop, the one nearest the middle first: the field
// says what it wants every frame (want), and nothing it no longer wants is printed.
import { artReady, boardReady, fontsIn, fontsOf, loadArt, onArt, onFont, onSkia, printedEnvelopeCanvas, printedStampCanvas, skiaReady } from './render.js'

const LIMIT = 420 * 1048576 // bytes of prints kept (least recently drawn go first)
const cache = new Map() // key → { levels, k, bytes, kind }
let bytes = 0
const wanted = new Map() // key → { job, priority }
const listeners = new Set()
let paused = false
let pumping = false
let printedCount = 0
let lastMs = 0

/** A print by key, marked as just drawn (null if it isn't made yet). */
export function getPrint(key) {
  const p = cache.get(key)
  if (!p) return null
  cache.delete(key)
  cache.set(key, p)
  return p
}
export const hasPrint = (key) => cache.has(key)

/** Ask for a print: `job` { kind: 'stamp'|'envelope', mail, design, k }; lower priority first. */
export function want(key, job, priority) {
  if (cache.has(key)) return
  const w = wanted.get(key)
  if (w) {
    if (priority < w.priority) w.priority = priority
    return
  }
  wanted.set(key, { job, priority })
  pump()
}
/** Forget what was asked for (the field asks afresh each frame it draws). */
export function unwantAll() {
  wanted.clear()
}
export function setPaused(p) {
  paused = !!p
  if (!paused) pump()
}
export function onPrinted(f) {
  listeners.add(f)
  return () => listeners.delete(f)
}
export const printStats = () => ({ printed: printedCount, kept: cache.size, MB: bytes / 1048576, waiting: wanted.size, lastMs })

// each level half the one before, down to a few px
function halvings(cv) {
  const levels = [cv]
  let c = cv
  while (c.width > 24 && c.height > 24 && levels.length < 6) {
    const n = document.createElement('canvas')
    n.width = Math.max(1, Math.round(c.width / 2))
    n.height = Math.max(1, Math.round(c.height / 2))
    const g = n.getContext('2d')
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    g.drawImage(c, 0, 0, n.width, n.height)
    levels.push(n)
    c = n
  }
  return levels
}

// an artwork's image and the design's faces must be in before it prints (else it prints as its
// mosaic, or in the fallback face, and that print is kept)
const ready = (job) => {
  if (!skiaReady()) return false
  // an envelope is set in the type its direction picked, so it waits for every face
  if (!fontsIn(job.kind === 'envelope' ? 'all' : fontsOf(job.design))) return false
  const art = artOf(job)
  if (!art) return true
  return job.kind === 'envelope' ? artReady(art) : boardReady(art)
}
const artOf = (job) => (job.design && job.design.motif === 'artwork' ? job.design.art : null)
// How many pictures are fetched at a time. They share the line, so asking for all of them at once
// means they all land at the end and nothing prints until then; a few at a time, nearest the
// middle first, the stamps come in one after another from much sooner.
const FETCH_AT_ONCE = 3
const fetchFor = (job) => {
  const art = artOf(job)
  if (art) loadArt(art, job.kind === 'envelope' ? 'sm' : 'md')
}
onArt(() => pump())
onFont(() => pump())
onSkia(() => pump())

function pump() {
  if (pumping || paused || !wanted.size) return
  pumping = true
  setTimeout(step, 0)
}
function step() {
  pumping = false
  if (paused || !wanted.size) return
  // in order, nearest the middle first: the first whose picture and faces are in prints, and the
  // first few that are still waiting have their pictures fetched
  const order = [...wanted.entries()].sort((a, b) => a[1].priority - b[1].priority)
  let best = null
  let bestKey = null
  let fetching = 0
  for (const [key, w] of order) {
    if (ready(w.job)) {
      if (!best) {
        best = w
        bestKey = key
      }
    } else if (fetching < FETCH_AT_ONCE) {
      fetchFor(w.job)
      fetching++
    } else if (best) break
  }
  if (!best) return // (waiting on pictures: onArt pumps again)
  wanted.delete(bestKey)
  const { job } = best
  const t = performance.now()
  let cv = null
  try {
    cv = job.kind === 'envelope' ? printedEnvelopeCanvas(job.mail, job.design, job.k) : printedStampCanvas(job.mail, job.design, job.k)
  } catch (e) {
    console.error('[field] print failed', bestKey, e)
  }
  lastMs = performance.now() - t
  if (cv) {
    const levels = halvings(cv)
    const size = levels.reduce((s, c) => s + c.width * c.height * 4, 0)
    cache.set(bestKey, { levels, k: job.k, bytes: size, kind: job.kind })
    bytes += size
    printedCount++
    // the least recently drawn go, over the limit
    for (const [k, p] of cache) {
      if (bytes <= LIMIT) break
      if (k === bestKey) continue
      cache.delete(k)
      bytes -= p.bytes
    }
    for (const f of listeners) f(bestKey)
  }
  pump()
}
