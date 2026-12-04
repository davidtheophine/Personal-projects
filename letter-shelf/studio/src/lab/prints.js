// The field's prints: each stamp (or stamp on its envelope) printed once through the paper shader,
// at the size it's seen nearest, then halved and halved again on a 2D canvas, so a small one is the
// big one averaged down (its screens become their tone, as the eye takes them).
//
// A print is a synchronous GPU draw of 30–150 ms, so prints are made only while the field is at
// rest (setPaused), one per turn of the event loop, the one nearest the middle first: the field
// says what it wants every frame (want), and nothing it no longer wants is printed.
import { artReady, boardReady, loadArt, onArt, printedEnvelopeCanvas, printedStampCanvas } from './render.js'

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

// an artwork's image must be in before it prints (else it prints as its mosaic)
const ready = (job) => {
  const art = job.design && job.design.motif === 'artwork' ? job.design.art : null
  if (!art) return true
  if (job.kind === 'envelope') {
    if (artReady(art)) return true
    loadArt(art, 'sm')
    return false
  }
  if (boardReady(art)) return true
  loadArt(art, 'md')
  return false
}
onArt(() => pump())

function pump() {
  if (pumping || paused || !wanted.size) return
  pumping = true
  setTimeout(step, 0)
}
function step() {
  pumping = false
  if (paused || !wanted.size) return
  // the nearest the middle whose picture is in
  let best = null
  let bestKey = null
  for (const [key, w] of wanted) {
    if (!ready(w.job)) continue
    if (!best || w.priority < best.priority) {
      best = w
      bestKey = key
    }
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
