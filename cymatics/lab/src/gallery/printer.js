// The Gallery's work off the page's thread, in a few workers (printWorker.js): the prints (Ink,
// Cyanotype…) kept as object URLs, and an older photograph's grains rebuilt from its mask for the
// Looks (lookPrint.js, print/grains.js).
//
//   await printUrl(photo, 'ink.etching', 'small' | 'big')        → an object URL of the print's PNG
//   await rebuiltGrains(photo, { count, fit, grainPx }, 'small' | 'big')
//                                                                → Uint16Array, x and y per grain
//                                                                  ((x + ½) × 65535, as grains.bin)
//
// A photograph may bring its own masks (the public site keeps them in the browser, not on the dev
// server): p.masks = { big, small }, each a Blob or a function returning one (or its promise); the
// worker gets the Blob itself. Without them the mask is read from the lab's files, as before.
//   setPrintWorkers(n)   at most n workers (the site: one on phones); the default is as before
//
// Big work (the photograph open, or a download) goes first, newest first: flicking through the
// photographs drops the big jobs of the ones passed by. The small ones (the grid) go in order, top to
// bottom.
import { photoUrl } from '../lab/files.js'

let WORKERS = Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) - 1))
export const setPrintWorkers = (n) => (WORKERS = Math.max(1, Math.round(n) || 1))
const BIG_KEPT = 8 // big prints are a few MB each: keep the latest few
const done = new Map() // key → Promise<url>
const bigOrder = []
const pending = { big: [], small: [] } // jobs not yet in a worker: { key, id, msg, ok, fail }
const pool = [] // { worker, job }

const keyOf = (p, kind, size) => `${p.id}:${kind}:${size}`
const maskOf = (p, size) => new URL(photoUrl(p.id, size === 'big' ? 'mask.png' : 'mask-s.png'), location.href).href

export function printUrl(p, kind, size = 'small') {
  const key = keyOf(p, kind, size)
  if (done.has(key)) return done.get(key)
  const own = p.masks?.[size === 'big' ? 'big' : 'small']
  const promise = own
    ? Promise.resolve(typeof own === 'function' ? own() : own).then((blob) => queue({ key, id: p.id, msg: { blob, kind } }, size))
    : queue({ key, id: p.id, msg: { url: maskOf(p, size), kind } }, size)
  done.set(key, promise)
  if (size === 'big') promise.then(() => keepBig(key), () => {})
  promise.catch(() => done.get(key) === promise && done.delete(key)) // a failed one can be tried again
  return promise
}

/** A photograph's grains rebuilt from its big mask (not kept here: lookPrint.js keeps a few). */
export function rebuiltGrains(p, opts, size = 'small') {
  return queue({ key: `${p.id}:grains:${Math.random().toString(36).slice(2)}`, id: p.id, msg: { url: maskOf(p, 'big'), kind: 'grains', opts } }, size)
}

function queue(job, size) {
  const promise = new Promise((ok, fail) => Object.assign(job, { ok, fail }))
  if (size === 'big') {
    // the photographs passed by while flicking through don't need their big work any more
    for (const old of pending.big.filter((j) => j.id !== job.id)) {
      pending.big.splice(pending.big.indexOf(old), 1)
      if (done.get(old.key)) done.delete(old.key)
      old.fail(new Error('passed by'))
    }
    pending.big.push(job)
  } else pending.small.push(job)
  next()
  return promise
}

function next() {
  for (;;) {
    if (!pending.big.length && !pending.small.length) return
    let slot = pool.find((s) => !s.job)
    if (!slot && pool.length < WORKERS) slot = spawn()
    if (!slot) return
    const job = pending.big.shift() || pending.small.shift()
    slot.job = job
    slot.worker.postMessage({ key: job.key, ...job.msg })
  }
}

function spawn() {
  const slot = { worker: new Worker(new URL('./printWorker.js', import.meta.url), { type: 'module' }), job: null }
  slot.worker.onmessage = ({ data }) => {
    const j = slot.job
    slot.job = null
    if (j && j.key === data.key) {
      if (data.blob) j.ok(URL.createObjectURL(data.blob))
      else if (data.q) j.ok(data.q)
      else j.fail(new Error(data.error || 'print failed'))
    }
    next()
  }
  slot.worker.onerror = (e) => {
    const j = slot.job
    slot.job = null
    j?.fail(new Error(e.message || 'print failed'))
    next()
  }
  pool.push(slot)
  return slot
}

function keepBig(key) {
  bigOrder.push(key)
  while (bigOrder.length > BIG_KEPT) {
    const old = bigOrder.shift()
    const p = done.get(old)
    done.delete(old)
    p?.then((url) => URL.revokeObjectURL(url), () => {})
  }
}
