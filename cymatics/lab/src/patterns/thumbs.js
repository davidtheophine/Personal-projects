// Thumbnails for the Pattern Rig: each pattern's settled figure on the same moment of the clip
// (the session's moment: the clip's most telling moment, or wherever you last scrubbed to), from
// the CPU twin (engine/twin.js). Rendered one at a time between frames, cached per pattern and
// moment, and kept on screen until the next moment's image is ready.
import { useEffect, useReducer } from 'react'
import { twinMoment } from '../engine/twin.js'
import { ladderFor } from './design.js'
import { platesFor, platesReady, session } from './session.js'

const PX = 192 // the image (shown at about 90 CSS px)
const G = 96 // the twin's grid
const cache = new Map() // key → data URL
const latest = new Map() // figure key (without the moment) → the newest URL
const queue = []
const waiting = new Map() // key → Set of listeners
let busy = false
const stats = { done: 0, failed: 0, dropped: 0, parked: 0, lastError: '' }
if (typeof window !== 'undefined') window.__thumbs = { stats, cache, queue, waiting, busy: () => busy }

// what changes the figure (not the camera, which only changes how it's shown)
const FIGURE = ['detail', 'medium', 'gainDb', 'tiltDb', 'gateDb', 'levelMode', 'level', 'target', 'pitch', 'window', 'outside', 'pick', 'foldLo', 'foldHi', 'notesLo', 'notesHi', 'split', 'plates', 'xoverLo', 'xoverHi', 'xoverMid', 'model', 'shape', 'material', 'sizeCm', 'thicknessMm', 'q', 'drive', 'driver', 'threshold', 'powder']
const figureKey = (d) => JSON.stringify(FIGURE.map((k) => d[k]))

export function useThumb(design) {
  const [, force] = useReducer((x) => x + 1, 0)
  const fk = figureKey(design)
  const key = `${fk}@${session.momentVersion}`
  useEffect(() => {
    let last = session.momentVersion
    return session.subscribe(() => {
      if (session.momentVersion !== last) {
        last = session.momentVersion
        force()
      }
    })
  }, [])
  useEffect(() => {
    if (cache.has(key)) return undefined
    let set = waiting.get(key)
    const fresh = !set
    if (fresh) waiting.set(key, (set = new Set()))
    set.add(force)
    if (fresh) {
      queue.push({ key, fk, design, version: session.momentVersion })
      pump()
    }
    return () => set.delete(force)
  }, [key])
  return cache.get(key) ?? latest.get(fk) ?? null
}

function pump() {
  if (busy || !queue.length) return
  busy = true
  // newest moment first; a job for an old moment is dropped
  const job = queue.shift()
  if (job.version !== session.momentVersion || !waiting.get(job.key)?.size) {
    stats.dropped++
    waiting.delete(job.key)
    busy = false
    pump()
    return
  }
  // its plate is still being worked out (a disc takes seconds): carry on with the others, and come
  // back to this one when the plate is ready
  if (!platesReady(job.design)) {
    stats.parked++
    platesFor(job.design).then(
      () => {
        queue.push(job)
        pump()
      },
      () => {
        stats.failed++
        waiting.get(job.key)?.forEach((fn) => fn())
        waiting.delete(job.key)
      },
    )
    busy = false
    pump()
    return
  }
  const idle = window.requestIdleCallback ? (fn) => window.requestIdleCallback(fn, { timeout: 120 }) : (fn) => setTimeout(fn, 16)
  idle(async () => {
    try {
      const m = session.moment
      const L = await platesFor(job.design)
      const tw = m ? twinMoment(job.design, L.plates, L.res, m, { G, ladder: ladderFor(job.design, L.plates[0], L.res) }) : null
      const url = draw(tw, job.design)
      cache.set(job.key, url)
      latest.set(job.fk, url)
      if (cache.size > 400) cache.delete(cache.keys().next().value)
      stats.done++
    } catch (e) {
      stats.failed++
      stats.lastError = String(e?.stack || e).slice(0, 500)
      console.warn('thumbnail', e)
    }
    const set = waiting.get(job.key)
    waiting.delete(job.key)
    set?.forEach((fn) => fn())
    busy = false
    pump()
  })
}

// a small photograph: salt on a dark steel plate (a disc for a circle), the settled sand only
let canvas = null
function draw(tw, d) {
  canvas ??= document.createElement('canvas')
  canvas.width = PX
  canvas.height = PX
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(PX, PX)
  const px = img.data
  const margin = 0.06 * PX
  const size = PX - 2 * margin
  const disc = d.shape === 'circle' && d.model !== 'textbook'
  const plate = [22, 23, 25]
  const salt = [236, 234, 228]
  for (let j = 0; j < PX; j++) {
    for (let i = 0; i < PX; i++) {
      const o = (j * PX + i) * 4
      const u = (i + 0.5 - margin) / size
      const v = 1 - (j + 0.5 - margin) / size
      const inside = u >= 0 && u < 1 && v >= 0 && v < 1 && (!disc || (u - 0.5) ** 2 + (v - 0.5) ** 2 <= 0.25)
      if (!inside) {
        px[o + 3] = 0
        continue
      }
      let dens = 1
      if (tw) {
        // bilinear in the grid
        const gx = Math.min(tw.G - 1.001, Math.max(0, u * tw.G - 0.5))
        const gy = Math.min(tw.G - 1.001, Math.max(0, v * tw.G - 0.5))
        const x0 = Math.floor(gx)
        const y0 = Math.floor(gy)
        const fx = gx - x0
        const fy = gy - y0
        const s = tw.sand
        const at = (x, y) => s[y * tw.G + x]
        dens = (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy
      }
      // grains: a seeded speckle, so an even sprinkle reads as salt and not as grey
      const h = hash(i * 7919 + j * 104729)
      const cover = 1 - Math.exp(-dens * (0.35 + 1.1 * h))
      for (let c = 0; c < 3; c++) px[o + c] = plate[c] + (salt[c] - plate[c]) * Math.min(1, cover)
      px[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

function hash(n) {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
