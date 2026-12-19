// The Gallery's Looks: a photograph drawn grain by grain by the Look Lab's renderer
// (render/Particles.js), as the Pattern Rig draws its plate in that look (patterns/view.js drawLook),
// made into a PNG on the page's one WebGL context (render/Engine.js; never shown, each picture is
// read back).
//
//   await lookUrl(photo, key, 'small' | 'big')   → an object URL of its PNG (key: 'inks', 'silver'…,
//                                                  patterns/look.js RIG_LOOKS)
//
// The grains: a photograph taken since photographs kept them has grains.bin (every grain's x and y,
// and its plates' shares, so every grain lies on its own plate, as it did). An older one's are
// rebuilt from its mask in a worker (print/grains.js): all on one plate, so Silver by plate shows one
// shade there, and their heights are read against an even sprinkle of one plate's share, as each of
// its plates' were. A picture is drawn at the photograph's size (2048 px) and full-bleed, its plate
// square as the photograph's, on its dark table; the grid's is that, made small (as the photograph's
// own small copies are), so the dots are the same in both.
//
// One picture at a time: the big ones first, newest first (flicking through drops the ones passed
// by), then the small ones in order.
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { Field } from '../render/Field.js'
import { Grains } from '../render/Grains.js'
import { Particles } from '../render/Particles.js'
import { SandShade } from '../render/SandShade.js'
import { lookOf } from '../looks/design.js'
import { lookDesign } from '../patterns/look.js'
import { photoUrl } from '../lab/files.js'
import { rebuiltGrains } from './printer.js'

const GROUND = '#0b0b0c' // the photographs' table (patterns/photo.js)
const FINE = 2048 // the photograph's splat atlas (photo.js), so the piles' heights are read as it read them
const SIZE = 1024 // the rig's grains, 1024² (a rebuilt photograph's)
const GRAIN_MM = 0.15 // the rig's grain (Grains DEFAULTS)
const BEVEL_MM = 0.55 // the plate's chamfer (SandShade DEFAULTS), for the photograph's fit
const SMALL = 640
const BIG_KEPT = 6 // a big one is a few MB
const GRAINS_KEPT = 12 // a photograph's grains, kept as Uint16 pairs: 4 MB each

const done = new Map() // `${id}:${key}:${size}` → Promise<url>
const bigOrder = []
const pending = { big: [], small: [] } // { id, look, p, wants: Map<size, { ok, fail }> }
let running = false
let scene = null
const grainsKept = new Map() // photo id → Promise<{ size, plates, q, meanScale, splat }>
let xyScratch = null // the grains as floats, for Grains.load

/** The photograph's plate square over its frame: a hair over 1, its face edge to edge (photo.js). */
export const fitOf = (plateMm) => 1 / Math.max(0.9, 1 - (2 * (BEVEL_MM + 0.25)) / plateMm)

export function lookUrl(p, key, size = 'small') {
  const k = `${p.id}:${key}:${size}`
  if (done.has(k)) return done.get(k)
  let ok
  let fail
  const promise = new Promise((a, b) => {
    ok = a
    fail = b
  })
  done.set(k, promise)
  promise.catch(() => done.get(k) === promise && done.delete(k)) // a failed one can be tried again
  if (size === 'big') promise.then(() => keepBig(k), () => {})
  // one drawing makes both sizes: join a job for this photograph and look that hasn't started
  let job = [...pending.big, ...pending.small].find((j) => j.id === p.id && j.look === key)
  if (!job) {
    job = { id: p.id, look: key, p, wants: new Map() }
    ;(size === 'big' ? pending.big : pending.small).push(job)
  } else if (size === 'big' && pending.small.includes(job)) {
    pending.small.splice(pending.small.indexOf(job), 1)
    pending.big.push(job)
  }
  job.wants.set(size, { ok, fail, key: k })
  if (size === 'big') {
    // the photographs passed by while flicking through don't need their big ones any more
    for (const old of pending.big.filter((j) => j.id !== p.id)) {
      const w = old.wants.get('big')
      old.wants.delete('big')
      if (w) {
        done.delete(w.key)
        w.fail(new Error('passed by'))
      }
      pending.big.splice(pending.big.indexOf(old), 1)
      if (old.wants.size) pending.small.unshift(old)
    }
  }
  run()
  return promise
}

async function run() {
  if (running) return
  running = true
  try {
    for (;;) {
      const job = pending.big.shift() || pending.small.shift()
      if (!job) return
      try {
        const big = job.wants.has('big')
        const img = await draw(job.p, job.look, big ? 'big' : 'small')
        for (const [size, w] of job.wants) {
          try {
            w.ok(URL.createObjectURL(await pngOf(img, size === 'big' ? 0 : SMALL)))
          } catch (e) {
            w.fail(e)
          }
        }
      } catch (e) {
        for (const w of job.wants.values()) w.fail(e)
      }
    }
  } finally {
    running = false
  }
}

// ---- drawing -----------------------------------------------------------------------------------------

function sceneFor(size) {
  if (scene?.size === size) return scene
  scene?.dispose()
  const field = new Field({ F: 64, plates: 4 })
  const grains = new Grains({ field, size, splat: FINE, seed: 1 })
  const sand = new SandShade({ grains })
  const particles = new Particles({ grains, sand })
  const s = {
    size,
    field,
    grains,
    sand,
    particles,
    meanScale: 1,
    dispose() {
      particles.dispose()
      sand.dispose()
      grains.dispose()
      field.dispose?.()
    },
  }
  // the heights of rebuilt grains (all on one plate) are read as if each plate had its own share
  const own = sand.meanHeights.bind(sand)
  sand.meanHeights = (out) => {
    own(out)
    if (s.meanScale !== 1) out.multiplyScalar(s.meanScale)
    return out
  }
  return (scene = s)
}

function grainsFor(p, priority) {
  if (grainsKept.has(p.id)) {
    const g = grainsKept.get(p.id)
    grainsKept.delete(p.id) // (the newest last)
    grainsKept.set(p.id, g)
    return g
  }
  const g = loadGrains(p, priority)
  grainsKept.set(p.id, g)
  g.catch(() => grainsKept.get(p.id) === g && grainsKept.delete(p.id))
  while (grainsKept.size > GRAINS_KEPT) grainsKept.delete(grainsKept.keys().next().value)
  return g
}

async function loadGrains(p, priority) {
  const d = p.design || {}
  const kept = p.grains
  if (kept?.file && kept.size > 0 && kept.plates?.length) {
    const r = await fetch(photoUrl(p.id, kept.file), { cache: 'no-store' })
    if (r.ok) {
      const q = new Uint16Array(await r.arrayBuffer())
      if (q.length === 2 * kept.size * kept.size) return { size: kept.size, plates: kept.plates, q, meanScale: 1, splat: FINE }
    }
  }
  // an older photograph: its grains from its mask
  const n = Math.max(1, Math.min(4, d.plates ?? 1))
  const plateMm = (d.sizeCm ?? 30) * 10
  const fit = fitOf(plateMm)
  const grainPx = (GRAIN_MM / plateMm) * (p.w || FINE) * fit
  const q = await rebuiltGrains(p, { count: SIZE * SIZE, fit, grainPx }, priority)
  // read on a tile as fine as each of its plates' was (the photograph's atlas, split between them)
  return { size: SIZE, plates: [{ share: 1, powder: 0 }], q, meanScale: 1 / n, splat: n > 1 ? FINE / 2 : FINE }
}

const groundOf = () => {
  const c = new THREE.Color().setStyle(GROUND, THREE.SRGBColorSpace)
  return [c.r, c.g, c.b]
}

async function draw(p, key, priority) {
  const design = lookDesign(key)
  if (!design) throw new Error(`no look called ${key}`)
  const G = await grainsFor(p, priority)
  const s = sceneFor(G.size)
  const g = s.grains
  const d = p.design || {}
  const plateMm = (d.sizeCm ?? 30) * 10
  g.setPlateMeters(plateMm / 1000)
  const shape = d.shape === 'circle' ? 'circle' : 'square'
  for (let q = 0; q < 4; q++) g.setPlateShape(q, shape)
  g.splatMax = G.splat
  g.setPlates(G.plates)
  if (xyScratch?.length !== G.q.length) xyScratch = new Float32Array(G.q.length)
  for (let i = 0; i < G.q.length; i++) xyScratch[i] = G.q[i] / 65535 - 0.5
  g.load(xyScratch)
  s.meanScale = G.meanScale
  s.sand.prepare()
  // the rig's Brightness adds to the look's own (view.js drawLook)
  const look = lookOf({ ...design, ev: design.ev + (d.ev || 0) })
  look.ground = groundOf()
  const fit = fitOf(plateMm)
  const W = p.w || FINE
  const H = p.h || FINE
  const plates = G.plates.length
  return Engine.snapshot((target) => s.particles.render({ look, target, fit, time: 0, plates }), { width: W, height: H, as: 'imageData' })
}

// an ImageData as a PNG, at its own size or scaled so its long side is `long` px (as photo.js does)
async function pngOf(img, long = 0) {
  const k = long ? Math.min(1, long / Math.max(img.width, img.height)) : 1
  const w = Math.round(img.width * k)
  const h = Math.round(img.height * k)
  const c = new OffscreenCanvas(w, h)
  const ctx = c.getContext('2d')
  if (k === 1) ctx.putImageData(img, 0, 0)
  else {
    const bmp = await createImageBitmap(img)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close()
  }
  return c.convertToBlob({ type: 'image/png' })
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
