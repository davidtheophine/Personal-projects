// The library's thumbnails, rendered on the GPU: an offscreen surface made from the studio's own
// WebGL surface (so it shares its context — no switching between two), drawn with the renderer's
// `thumb`, read back as a PNG for an <img>. One at a time, a frame apart, so the studio stays
// live while a grid fills in; each is cached by exactly what it shows.

import { DIRECTIONS, resolve } from '@app/src/look/direction.js'
import { resolveEnvelope } from '@app/src/look/envelope.js'
import { envelopeColourways, paperColourways, stampColourways } from '@app/src/look/colourways.js'

export const TILE = {
  envelope: { w: 150, h: 72 },
  stamp: { w: 64, h: 74 },
  letter: { w: 150, h: 92 },
  set: { w: 150, h: 104 },
  setLarge: { w: 300, h: 200 },
}

// What each part's thumbnail depends on (a direction's values for that part, and the light).
export function partKey(kind, dir) {
  const d = resolve(dir)
  const e = resolveEnvelope(dir)
  const { enabled, peek, ...env } = e
  void enabled
  void peek
  if (kind === 'envelope') return JSON.stringify(['envelope', env, d.light, d.paper, d.type.face])
  if (kind === 'stamp') return JSON.stringify(['stamp', d.stamp, d.light, d.type.face])
  if (kind === 'letter') return JSON.stringify(['letter', d.paper, d.finish, d.type, d.light])
  return JSON.stringify([kind, env, d.stamp, d.paper, d.finish, d.type, d.light, d.layout])
}

const WAYS = { envelope: envelopeColourways, letter: paperColourways, stamp: stampColourways }

// Letters the library doesn't offer: their look rests on an effect that doesn't read as real yet
// — foil or blind-embossed type, a pearlescent coat, a monogram seal at the head. (Their envelopes
// and stamps are still offered; a saved set that uses one keeps it.)
export function letterOffered(dir) {
  const d = resolve(dir)
  return d.type.style !== 'foil' && d.type.style !== 'emboss' && d.finish.kind !== 'pearl' && d.type.letterhead !== 'monogram'
}

// Envelopes the library doesn't offer: too many variants (his call). Their letters and stamps are
// still offered, and a saved set that uses one keeps it.
const ENVELOPES_HIDDEN = new Set(['copper', 'shimmer', 'linen', 'gold', 'watercolour'])

/** The library's catalogue: each part of each named direction, once (identical parts merge),
 *  with its five colourways (colourways.js). */
export function catalogue() {
  const out = { envelope: [], stamp: [], letter: [] }
  for (const kind of Object.keys(out)) {
    const seen = new Set()
    for (const [key, dir] of Object.entries(DIRECTIONS)) {
      if (kind === 'letter' && !letterOffered(dir)) continue
      if (kind === 'envelope' && ENVELOPES_HIDDEN.has(key)) continue
      const k = partKey(kind, dir)
      if (seen.has(k)) continue
      seen.add(k)
      out[kind].push({ key, name: dir.name, dir, ways: WAYS[kind](dir) })
    }
  }
  return out
}

export function makeThumbnailer(env, renderer, getSurface, mainBusy = () => false) {
  const { CK } = env
  const urls = new Map() // key → object URL
  const listeners = new Map() // key → callbacks waiting for it
  let off = null
  let offFor = null
  const queue = []
  let busy = false

  function surface() {
    const main = getSurface()
    if (!main) return null
    if (off && offFor === main) return off
    off?.delete?.()
    off = main.makeSurface({ width: 640, height: 420, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Premul, colorSpace: CK.ColorSpace.SRGB })
    offFor = main
    return off
  }

  function render(job) {
    const s = surface()
    if (!s) return null
    const dpr = 2
    const { w, h } = TILE[job.kind]
    const ck = s.getCanvas()
    ck.clear(CK.TRANSPARENT)
    const c = env.wrapCanvas(ck)
    c.save()
    c.scale(dpr, dpr)
    renderer.thumb(job.kind, c, job.dir, { w, h, dpr, images: job.images })
    c.restore()
    s.flush()
    renderer.endFrame()
    const img = s.makeImageSnapshot([0, 0, Math.round(w * dpr), Math.round(h * dpr)])
    const bytes = img.encodeToBytes()
    img.delete()
    if (!bytes) return null
    return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
  }

  // One thumbnail a frame, and only while the studio's own picture has nothing left to draw: it
  // comes first. A thumbnail that couldn't be drawn (no surface yet, a lost context) goes back
  // in the queue and is tried again, so no tile is ever left empty.
  const tries = new Map()
  function pump() {
    if (busy || !queue.length) return
    busy = true
    const later = (ms) =>
      setTimeout(() => {
        busy = false
        pump()
      }, ms)
    if (mainBusy() || !getSurface()) return later(120)
    requestAnimationFrame(() => {
      const job = queue.shift()
      if (!job) return later(0)
      let ok = urls.has(job.id)
      if (!ok) {
        try {
          const url = render(job)
          if (url) {
            urls.set(job.id, url)
            ok = true
          }
        } catch (e) {
          console.warn('[studio] thumbnail failed, trying again', job.kind, e)
        }
      }
      if (ok) {
        for (const fn of listeners.get(job.id) || []) fn(urls.get(job.id))
        listeners.delete(job.id)
      } else if ((tries.get(job.id) || 0) < 5) {
        tries.set(job.id, (tries.get(job.id) || 0) + 1)
        queue.push(job)
      }
      later(ok ? 0 : 250)
    })
  }

  /** Ask for a thumbnail: its url now if it's drawn, else `done(url)` once it is. Returns a
   *  function that stops listening (a tile that goes away). */
  function request(kind, dir, images, imagesKey, done) {
    const id = `${partKey(kind, dir)}|${imagesKey}`
    if (urls.has(id)) {
      done(urls.get(id))
      return () => {}
    }
    if (!listeners.has(id)) listeners.set(id, new Set())
    listeners.get(id).add(done)
    if (!queue.some((j) => j.id === id)) queue.push({ id, kind, dir, images })
    pump()
    return () => listeners.get(id)?.delete(done)
  }

  return { request }
}
