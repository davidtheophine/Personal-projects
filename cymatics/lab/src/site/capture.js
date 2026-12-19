// Photograph the plate and keep it in this browser.
//
//   capture.take()        photograph the plate now (ignored while one is developing)
//   capture.get()         { developing: 0…1 (0: not), last: the newest photo's entry or null, count,
//                           face: the newest photo's small picture (an object URL) once it has landed
//                           on the Gallery key, error: words when the last one failed,
//                           moment: { seq, phase, picture, scale, error } for PhotoFlash }
//   capture.subscribe(fn)
//   capture.landed(seq)   PhotoFlash: the picture reached the Gallery key (its face becomes it)
//   capture.refresh()     the Gallery deleted or restored one: count, last and face again
//
// What a photograph does (patterns/photo.js photograph, on the site's view and the pattern now):
//   press      the moment starts at once (the preflash), and the plate is developed a beat later, so
//              the flash is already on the screen when the develop holds the page;
//   develop    the plate freezes only for the develop and the shots (salt, sand, the mask and, in a
//              look, As taken drawn in that look from the developed grains);
//   shown      the stage is let go; the developed picture is handed to PhotoFlash;
//   kept       encoded off the page's thread (the mask PNG, the rest JPEG, small copies for the grid)
//              and added to IndexedDB in one transaction, with the song it was taken to.
// About 5 MB a photograph: 2048 px on desktops, 1536 on phones.
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { Particles } from '../render/Particles.js'
import { photograph } from '../patterns/photo.js'
import { lookDesign, rigLook } from '../patterns/look.js'
import { lookOf } from '../looks/design.js'
import { session } from '../patterns/session.js'
import { getSiteView, GROUND, SALT_BLEED } from './siteView.js'
import { sound } from './sound.js'
import { store } from './store.js'
import { encodeAll } from './encode.js'

const SMALL = 640 // the grid's copies, long side
const LIVE_FIT_LOOK = 0.92 // the live screen's plate in a look (RigView fit), against its shorter side
const LIVE_FIT_SALT = SALT_BLEED // and in salt
const TIMEOUT = 20000 // a photograph that takes longer has failed (a lost GPU, a backgrounded tab)
// The develop keeps a grain's new place only where the screen already showed salt (2 × the plate's
// even share, photo.js onlySupported): it completes the figure on the screen and never adds a line the
// screen didn't show (without it, a song's haze gathered into a hairline ring of the instant's shape)
const SUPPORT = 2
const PREFLASH_MS = 110 // the flash shows this long before the develop holds the page

const isPhone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.screen?.width || 9999, window.screen?.height || 9999) < 900)

const subs = new Set()
let state = { developing: 0, last: null, count: 0, face: null, error: '', moment: null }
const set = (patch) => {
  state = { ...state, ...patch }
  for (const fn of subs) fn()
}
let seq = 0
let busy = false
let flashes = 0 // PhotoFlash instances mounted (none: the face updates as soon as it's kept)
let pendingFace = null // { seq, url, entry } waiting for the flight to land
let faceUrl = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
const withTimeout = (p, ms, words) => Promise.race([p, new Promise((_, fail) => setTimeout(() => fail(new Error(words)), ms))])
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

function setFace(url) {
  if (faceUrl && faceUrl !== url) URL.revokeObjectURL(faceUrl)
  faceUrl = url
  return url
}

/** The song the plate heard when the photograph was taken: { title, artist, art, link } | null */
function heardNow() {
  const s = sound.get()
  if (s.state === 'mic') return { heard: 'mic', song: null }
  if ((s.state === 'playing' || s.state === 'loading') && s.song) {
    const { title, artist, album, art, link } = s.song
    return { heard: 'song', song: { title, artist, album: album ?? '', art: art ?? '', link: link ?? '' } }
  }
  return { heard: 'quiet', song: null }
}

// As taken in a look: the developed grains drawn by the look's renderer, on the screen's black, at the
// photograph's size (its own renderer, so the live one's buffers aren't resized)
let photoParticles = null
function takenHook(view, d) {
  const design = lookDesign(d.look)
  if (!design) return null
  return async ({ w, h, fit }) => {
    photoParticles ??= new Particles({ grains: view.grains, sand: view.sand })
    const look = lookOf({ ...design, ev: design.ev + (d.ev || 0) })
    const g = new THREE.Color().setStyle(GROUND, THREE.SRGBColorSpace)
    look.ground = [g.r, g.g, g.b]
    view.sand.prepare()
    const plates = Math.max(1, view.nPlates)
    return Engine.snapshot((target) => photoParticles.render({ look, target, fit, time: 0, plates }), { width: w, height: h, as: 'imageData' })
  }
}

async function take() {
  if (busy) return
  const view = getSiteView()
  const d = session.design
  if (!d || !session.loaded || !view.host) {
    set({ error: 'The plate is still settling. Try again in a moment.', moment: { seq: ++seq, phase: 'failed', error: 'The plate is still settling. Try again in a moment.' } })
    return
  }
  busy = true
  const my = ++seq
  const takenAt = new Date().toISOString()
  const heard = heardNow()
  const size = isPhone() ? 1536 : 2048
  set({ developing: 0.05, error: '', moment: { seq: my, phase: 'press' } })
  try {
    // let the preflash reach the screen before the develop holds the page
    await frame()
    await sleep(PREFLASH_MS)
    set({ developing: 0.2 })
    const shot = await withTimeout(
      photograph(view, d, { size, encode: false, grains: false, support: SUPPORT, taken: takenHook(view, d) }),
      TIMEOUT,
      'The photograph took too long. Try again.',
    )
    const { images } = shot
    const medium = d.medium === 'sand' ? 'sand' : 'salt'
    const taken = images.taken ? 'taken' : medium
    // the developed picture over the live one: the plate as big as it is on the screen now
    const liveFit = lookDesign(d.look) ? LIVE_FIT_LOOK : LIVE_FIT_SALT
    const picture = await createImageBitmap(images[taken])
    set({ developing: 0.6, moment: { seq: my, phase: 'shown', picture, scale: liveFit / (shot.fit || 1), w: shot.w, h: shot.h } })

    const jobs = [
      { out: 'mask.png', src: 'mask', type: 'image/png' },
      { out: 'mask-s.png', src: 'mask', type: 'image/png', long: SMALL },
      { out: 'salt.jpg', src: 'salt', type: 'image/jpeg', quality: 0.92 },
      { out: 'salt-s.jpg', src: 'salt', type: 'image/jpeg', quality: 0.86, long: SMALL },
      { out: 'sand.jpg', src: 'sand', type: 'image/jpeg', quality: 0.92 },
      { out: 'sand-s.jpg', src: 'sand', type: 'image/jpeg', quality: 0.86, long: SMALL },
    ]
    if (images.taken) jobs.push({ out: 'taken.jpg', src: 'taken', type: 'image/jpeg', quality: 0.92 }, { out: 'taken-s.jpg', src: 'taken', type: 'image/jpeg', quality: 0.86, long: SMALL })
    const files = await encodeAll(images, jobs)
    set({ developing: 0.85 })
    const lookLabel = d.look === 'salt' && d.medium === 'sand' ? 'Sand' : rigLook(d.look).label
    const entry = {
      id: newId(),
      v: 1,
      takenAt,
      w: shot.w,
      h: shot.h,
      look: d.look,
      lookLabel,
      medium,
      taken, // the file As taken shows: 'taken' (drawn in the look) or the salt or sand itself
      plates: Math.max(1, view.nPlates),
      plateView: d.plateView ?? 'one',
      ...heard,
    }
    await store.add(entry, files)
    store.persist()
    const url = URL.createObjectURL(files[`${taken}-s.jpg`])
    const count = state.count + 1
    if (flashes > 0) {
      pendingFace = { seq: my, url }
      set({ developing: 0, last: entry, count, moment: { ...state.moment, phase: 'kept', entry } })
      // if nothing lands it (the tab went to the background), the key's face still changes
      setTimeout(() => pendingFace?.seq === my && capture.landed(my), 6000)
    } else set({ developing: 0, last: entry, count, face: setFace(url), moment: { ...state.moment, phase: 'kept', entry } })
  } catch (e) {
    const error = String(e?.message || e)
    set({ developing: 0, error, moment: { seq: my, phase: 'failed', error } })
  } finally {
    busy = false
  }
}

async function refresh() {
  try {
    await store.purgeHidden(10000)
    const items = await store.list()
    const last = items[0] ?? null
    let face = null
    if (last) {
      const blob = await store.file(last.id, `${last.taken}-s.jpg`)
      face = blob ? URL.createObjectURL(blob) : null
    }
    if (pendingFace) return set({ last, count: items.length }) // a flight is on its way: it brings the face
    set({ last, count: items.length, face: setFace(face) })
  } catch (e) {
    set({ error: String(e?.message || e) })
  }
}

export const capture = {
  take,
  get: () => state,
  subscribe(fn) {
    subs.add(fn)
    return () => subs.delete(fn)
  },
  landed(s) {
    if (!pendingFace || (s != null && pendingFace.seq !== s)) return
    const { url } = pendingFace
    pendingFace = null
    set({ face: setFace(url) })
  },
  refresh,
  /** PhotoFlash registers itself, so a photograph waits for its flight before the key's face changes */
  mountFlash() {
    flashes++
    return () => flashes--
  },
}

if (typeof window !== 'undefined') {
  refresh()
  window.__capture = { take, get: () => state, list: () => store.list(), refresh, store }
}
