// Prints drawn off screen, for everything that isn't the big interactive stage: the thumbnails
// (sidebar, suggestions, From…), the Sheet and the In use views. One shared WebGL canvas draws them
// one at a time, each as soon as its ground and weather are ready; the results (an image and the
// words laid out over it, in an ink that reads there) are kept by design, so a print is drawn once.
import { useEffect, useState } from 'react'
import { Engine } from '../render/engine.js'
import { paramsFor, rampOf } from '../render/params.js'
import { keyOf } from '../lab/vary.js'
import { sceneFor, withSnap } from './scene.js'
import { blendOf, evenInks, inkOn, strengthOf, wordsLayout } from './words.jsx'

export const aspectOf = () => 1.5 // height / width: every print is 2:3

let engine = null
let canvas = null
const done = new Map() // key → result, the least lately used first
const pending = new Map() // key → job
const ready = [] // jobs whose scene has arrived, to draw
let pumping = false

// A print on screen never loses its picture: the cache forgets the least lately used ones past
// KEEP, but never one a print still shows (its picture's URL would go, and the card show a broken
// image the next time its img is made); a forgotten one's URL goes a moment later, unless a print
// took it up meanwhile, then when the last one lets go
const KEEP = 500
const held = new Map() // key → how many prints on screen show its picture
const gone = new Map() // key → url: forgotten while shown, to let go when the last print does
const hold = (k) => held.set(k, (held.get(k) || 0) + 1)
function release(k) {
  const n = (held.get(k) || 1) - 1
  if (n > 0) return void held.set(k, n)
  held.delete(k)
  const url = gone.get(k)
  if (!url) return
  gone.delete(k)
  setTimeout(() => (held.get(k) ? gone.set(k, url) : URL.revokeObjectURL(url)), 4000)
}
function forget() {
  for (const [k, old] of done) {
    if (done.size <= KEEP) break
    if (held.get(k)) continue
    done.delete(k)
    if (old.url) setTimeout(() => (held.get(k) || done.get(k)?.url === old.url ? gone.set(k, old.url) : URL.revokeObjectURL(old.url)), 4000)
  }
}

/** the words and their ink for a design drawn by an engine (shared with the stage) */
export function wordsFor(eng, design, scene, P) {
  const facts = { ...P.facts, at: scene.snap.at }
  const layout = wordsLayout(design, facts, scene.fields.readings)
  return { facts, layout }
}
// the words are only ever printed in white or black, whichever reads on what's under them
export const WHITE = '#FFFFFF'
export const BLACK = '#0B0B0C'
/** before the print's been read: white or black by its ground (the paper, or the sheet's middle colour) */
export const plainInk = (design) => (isLight(rampOf(design.ramp).stops[2]) ? BLACK : WHITE)
export function pickInk(eng, design, layout) {
  if (!layout || !layout.quiet || !layout.quiet.length || !eng) return { ink: plainInk(design), bg: null, fills: null }
  // each group of lines reads what's under it: its ink, how much it lets through, its halo (by the
  // blend: plus-lighter, or plain ink), then one ink and strength for them all
  const mode = blendOf(design)
  const fills = {}
  for (const q of layout.quiet) fills[q.group] = inkOn(eng.average(q.rect), WHITE, BLACK, null, mode)
  evenInks(fills, strengthOf(design))
  const main = fills.name || Object.values(fills)[0]
  return { ink: main.ink, bg: null, fills }
}
const isLight = (hex) => {
  const n = parseInt(String(hex || '#000').replace('#', '').slice(0, 6), 16)
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150
}

/** draw a design onto an engine at a size: → { P, layout, ink } (the quiet rect and ink in two passes) */
export function drawWithWords(eng, design, scene, opts) {
  const d = withSnap(design, scene)
  const first = eng.draw(d, scene, opts)
  const { layout } = wordsFor(eng, d, scene, first)
  if (layout.quiet && layout.quiet.length) {
    // draw again with the lines eased under the words, then read what's under them for the ink
    const P = eng.draw(d, scene, { ...opts, quiet: layout.quiet })
    return { P, layout, ...pickInk(eng, d, layout) }
  }
  return { P: first, layout, ...pickInk(eng, d, layout) }
}

function pump() {
  if (pumping) return
  pumping = true
  const step = () => {
    const job = ready.shift()
    if (!job) {
      pumping = false
      return
    }
    if (job.wants <= 0) {
      // nobody wants it any more (its row went before it was drawn): forget it, so a row that brings
      // it back (Undo, the same look again) starts a fresh job instead of waiting on this one forever
      pending.delete(job.key)
    } else if (!done.has(job.key)) {
      try {
        render(job)
      } catch (e) {
        pending.delete(job.key)
        job.reject(e)
      }
    }
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

function render(job) {
  if (!canvas) {
    canvas = document.createElement('canvas')
    engine = new Engine(canvas)
  }
  const w = job.w
  const h = Math.round(w * aspectOf(job.design.kind))
  const opts = { width: w, height: h, dpr: job.dpr, view: job.view || { x: 0.5, y: 0.5, zoom: 1 } }
  const { layout, ink, bg, fills } = drawWithWords(engine, job.design, job.scene, opts)
  canvas.toBlob((blob) => {
    const url = blob ? URL.createObjectURL(blob) : null
    const res = { key: job.key, url, layout, ink, bg, fills, w, h }
    done.set(job.key, res)
    forget()
    pending.delete(job.key)
    job.resolve(res)
  })
}

const keyFor = (design, w, n, view) => `${keyOf(design)}|${w}|${n}${view && view.zoom !== 1 ? `|${view.x},${view.y},${view.zoom}` : ''}`

function want(design, w, n, dpr, view) {
  const key = keyFor(design, w, n, view)
  let job = pending.get(key)
  if (!job) {
    let resolve
    let reject
    const promise = new Promise((a, b) => {
      resolve = a
      reject = b
    })
    job = { key, design, w, n, dpr, view, wants: 0, promise, resolve, reject }
    pending.set(key, job)
    sceneFor(design, n)
      .then((scene) => {
        job.scene = scene
        ready.push(job)
        pump()
      })
      .catch((e) => {
        pending.delete(key)
        reject(e)
      })
  }
  job.wants++
  return job
}

/**
 * A print of a design, w device px across: { url, layout, ink, w, h } once it's drawn, else the one
 * it showed before (so a row doesn't flash while it redraws), else null. n: the ground's cells;
 * view: a close-up ({ x, y, zoom }), for a tile that shows a small detail (the mark).
 */
export function usePrint(design, w, n = 256, dpr = 2, view = null) {
  const ok = design && design.place && design.kind
  const key = ok ? keyFor(design, w, n, view) : null
  const [res, setRes] = useState(() => (key && done.get(key)) || null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!key) return undefined
    const hit = done.get(key)
    if (hit) {
      done.delete(key) // (lately used: the last the cache forgets)
      done.set(key, hit)
      setRes(hit)
      return undefined
    }
    let alive = true
    const job = want(design, w, n, dpr, view)
    job.promise.then((r) => alive && setRes(r)).catch(() => alive && setFailed(true))
    return () => {
      alive = false
      job.wants--
    }
  }, [key])
  const shown = (key && done.get(key)) || (failed ? null : res)
  // the picture this print shows is held while it shows it (the one before, while the next draws)
  const showing = shown && shown.url ? shown.key : null
  useEffect(() => {
    if (!showing) return undefined
    hold(showing)
    return () => release(showing)
  }, [showing])
  return shown || (failed ? { failed: true } : null)
}
