// Photograph: the plate's figure, developed, at print size, for the Gallery.
//
// A photograph is taken mid-sound, while the salt is still on its way, so as it lies it's a figure
// half drawn in a haze of grains. Rubbing the haze out (the noise cap) loses most of the figure with
// it. So the photograph develops it first, on a copy of the sand: the plate is let ring what it rings
// now (each plate's shapes, held), loud enough that only a thin band round each nodal line is quiet,
// with the grains' random hop cut and their drift raised. The salt in the air lands, and the loose
// salt slides down the vibration onto the lines it was heading for; what already lies still on a
// line stays. Then the salt that is left between the lines (a little) fades with a light noise cap.
// It's a liberty of the picture, not of the plate (the stage's sand is put back exactly as it was):
// the figure the plate is ringing, given the seconds it needs to finish.
//
// The photograph is the plate's face, edge to edge: the figure fills the picture.
//
//   const shot = await photograph(view, design, opts?)
//     { w, h, files: { salt, sand, mask, 'salt-s', 'sand-s', 'mask-s' }, grains }   PNG blobs
//   salt, sand   the plate photographed with white salt and with sand on it (the same grains)
//   mask         for the Gallery's prints: R the grains' coverage, G the plate, B powder
//   *-s          the same, small (640 px on the long side), for the Gallery's grid
//   grains       { size, plates: [{ share, powder }], blob }: every grain where the develop left it,
//                x and y in plate units as Uint16 pairs ((x + ½) × 65535), in texel order, so the
//                Gallery can draw the photograph in a look grain by grain (gallery/lookPrint.js:
//                setPlates(plates) gives each its plate again); grains: false in opts leaves it out
//   opts         the develop's settings (DEVELOP, below), for the checks; develop: false = as it lies
//                and, for the public site (each off by default, so the rig's photographs are as before):
//                size: n      the picture's long side in px (PHOTO_SIZE)
//                support: k   the develop completes, never invents: a grain keeps its developed place
//                             only where k × its plate's even share of salt lay before (onlySupported)
//                encode: false  no PNGs: `images` { salt, sand, mask } as ImageData instead of `files`,
//                             so the stage is let go at once and the caller encodes after the hold
//                taken: async ({ w, h, fit }) => ImageData | null   called inside the hold with the
//                             developed grains splatted (the stage's look can be drawn from them); its
//                             picture is kept as `taken` (images.taken, or files.taken / 'taken-s')
//                the shot also says `fit`: the plate's face against the picture's shorter side
//
//   await keepPhoto(shot, design)   into the Gallery's files (the dev server's photos route); its
//                                   entry gets v: 2 and grains: { size, plates, file } with them
//   takePhotograph(view, design)    both, once at a time; photoState: '' | 'taking' | 'kept' | 'failed'
//   (subscribe with onPhotoState(fn), for the buttons)
import * as THREE from 'three'
import * as Engine from '../render/Engine.js'
import { addPhoto, putPhoto } from '../lab/files.js'
import { newId } from '../lab/vary.js'
import { nameOf } from './design.js'
import { scaleShapes } from '../engine/bow.js'

export const PHOTO_SIZE = 2048 // one exposure: a square this many px; side by side, the same area
const SMALL = 640
const CLEAN = 0.25 // the photograph's noise cap after the develop, unless the pattern's own is higher
// The develop. quiet: the band round each nodal line where the plate is let be still, as a share of
// the plate's mean V (0.03: about ±4% of the line spacing). hop and drift: the grains' random step
// and their slide down the vibration, × the line spacing (the rig's sand: about 0.09 and 0.1).
// steps: 1/60 s steps ringing, then rest: steps with the plate still (the piles settle to their angle).
// dominant: each plate's strongest shape only (see dominantOnly). pin: salt already in a line stays.
export const DEVELOP = { quiet: 0.01, hop: 0.02, drift: 0.3, steps: 150, tighten: 30, rest: 20, dominant: true, pin: 2.5 }
const FINE = 2048 // the photograph's splat atlas (the stage's is 1024): every plate's tile twice as fine
const GROUND = '#0b0b0c' // always the dark table: the looks start from salt on black
const GRAINS_FILE = 'grains.bin'

/** The photograph's size for a pattern: a square, or a row of squares when the plates sit side by side. */
export function photoSize(d, n, size = PHOTO_SIZE) {
  const side = n > 1 && n < 4 && d.plateView === 'side'
  if (!side) return { w: size, h: size, cols: 1 }
  const h = Math.round(size / Math.sqrt(n))
  return { w: h * n, h, cols: n }
}

export async function photograph(view, d, opts = {}) {
  const n = Math.max(1, view.nPlates)
  const { w, h } = photoSize(d, n, opts.size || PHOTO_SIZE)
  const g = view.grains
  const P = view.sand.params
  const keep = { ...P }
  const ground = new THREE.Color().setStyle(GROUND, THREE.SRGBColorSpace)
  // the plate's face edge to edge: a hair larger than the picture, so its chamfered edge is just out
  const fit = 1 / Math.max(0.9, 1 - (2 * (P.bevelMm + 0.25)) / view.sand.plateMm)
  const dev = opts.develop === false ? null : { ...DEVELOP, ...opts }
  view.hold = true
  g.save()
  try {
    const developed = dev ? await develop(view, dev) : false
    Object.assign(P, { groundPrint: [ground.r, ground.g, ground.b], exposure: 2 ** (d.ev || 0), clarity: Math.max(d.clarity || 0, developed ? CLEAN : 0.5), flight: 0, moveLight: 1 })
    const shoot = () => Engine.snapshot((target, size) => view.drawSand(target, { x: 0, y: 0, width: size.width, height: size.height }, d, fit), { width: w, height: h, as: 'imageData' })
    // the grains splatted finer than on the stage, so the print is as sharp as its pixels
    const [salt, sand, mask, taken] = await g.withSplat(opts.fine ?? Math.min(FINE, 2 * g.splatMax), async () => {
      view.sand.setGrain('salt')
      P.out = 0
      const a = await shoot()
      view.sand.setGrain('sand')
      const b = await shoot()
      P.out = 1
      const m = await shoot()
      P.out = 0
      return [a, b, m, opts.taken ? await opts.taken({ w, h, fit }) : null]
    })
    // every grain where the develop left it (before the stage's sand is put back)
    const grains = opts.grains === false ? null : await grainsOf(g)
    if (opts.encode === false) return { w, h, fit, images: { salt, sand, mask, ...(taken ? { taken } : {}) }, grains }
    const files = {}
    for (const [name, img] of [['salt', salt], ['sand', sand], ['mask', mask], ['taken', taken]]) {
      if (!img) continue
      files[name] = await pngOf(img)
      files[`${name}-s`] = await pngOf(img, SMALL)
    }
    return { w, h, fit, files, grains }
  } finally {
    Object.assign(P, keep)
    undevelop(view)
    view.hold = false
  }
}

/**
 * Develop the figure on the sand (the caller keeps a copy first: grains.save(), and undevelop()
 * puts it back). Each plate rings its shapes as they are now (view.shapes; with `dominant`, only
 * its strongest), lifted so only a band of `quiet` × its mean V round each nodal line is under the
 * salt's threshold, for `steps`; then the plate rests for `rest`. With `pin`, salt that lay in a line
 * (`pin` × its plate's even sprinkle, or more) stays put. Returns false when nothing rings (the sand
 * is photographed as it lies).
 */
export async function develop(view, o = DEVELOP) {
  const n = Math.max(1, view.nPlates)
  const g = view.grains
  const f = view.field
  let shapes = view.shapes.slice(0, n)
  if (!shapes.some(Boolean)) return false
  if (o.dominant) shapes = shapes.map(dominantOnly)
  const P = g.params
  const keep = { ...P }
  const thr = Math.max(0.5, P.threshold || 0)
  // with `support`, where every grain lay before the develop (to keep only the moves that land on
  // salt the screen already showed)
  const before = o.support > 0 ? await g.readPositions() : null
  try {
    // the plates' own scale (their mean V), then each lifted to put its quiet band at `quiet`
    for (let p = 0; p < n; p++) f.setShapes(p, shapes[p])
    f.update()
    const st = await f.readStats()
    for (let p = 0; p < n; p++) {
      const m = st[p]?.meanV
      if (!shapes[p] || !(m > 1e-9)) continue
      f.setShapes(p, scaleShapes(shapes[p], Math.sqrt((thr * thr) / 2 / (o.quiet * m))))
    }
    f.update()
    if (o.pin > 0 && g.kept) g.pin = { map: g.kept.trail.texture, at: [0, 1, 2, 3].map((p) => o.pin * sprinkleOf(g, p)) }
    Object.assign(P, { threshold: thr, hop: o.hop, drift: o.drift, speed: 1, trailRest: 1, trailMoving: 1 })
    for (let i = 0; i < o.steps; i++) {
      g.step(1 / 60)
      if (i % 2 === 1) g.splat()
    }
    // then every loose grain onto the line itself (the threshold off: the band's own salt, which
    // stopped at its edge, slides to the middle), with the faintest hop
    Object.assign(P, { threshold: 0, hop: o.hop * 0.2 })
    for (let i = 0; i < (o.tighten ?? 0); i++) {
      g.step(1 / 60)
      if (i % 2 === 1) g.splat()
    }
    // the plate still: what's in the air lands, and the piles settle to their angle of repose
    for (let p = 0; p < n; p++) f.setShapes(p, null)
    f.update()
    for (let i = 0; i < o.rest; i++) {
      g.step(1 / 60)
      if (i % 2 === 1) g.splat()
    }
    if (before) g.load(onlySupported(g, before, await g.readPositions(), o.support))
    else g.splat()
    return true
  } finally {
    g.pin = { map: null, at: [0, 0, 0, 0] }
    Object.assign(P, keep)
  }
}

/** Put the stage's sand and fields back as they were (grains.save() kept them). */
export function undevelop(view) {
  view.grains.restore()
  for (let p = 0; p < 4; p++) view.field.setShapes(p, view.shapes[p] ?? null)
  view.field.update()
}

// The develop completes, it never invents: a grain keeps its developed place only where salt already
// lay before (a cell of the plate holding `k` × the plate's even share of its grains, or more, its
// neighbours counted in); anywhere else it goes back where it was. The haze between the figures
// stays haze (the noise cap fades it), where without this it gathers onto the nodal lines of what the
// plate rings this instant, a hairline figure the screen never showed.
const SUPPORT_CELLS = 256
function onlySupported(g, before, after, k) {
  const G = SUPPORT_CELLS
  const out = new Float32Array(after)
  const cell = (v) => Math.max(0, Math.min(G - 1, Math.floor((v + 0.5) * G)))
  for (const pl of g.plates) {
    const n = pl.end - pl.start
    if (n < 1) continue
    const count = new Float32Array(G * G)
    for (let i = pl.start; i < pl.end; i++) count[cell(before[2 * i + 1]) * G + cell(before[2 * i])]++
    // 3×3 sum, against 9 cells' even share
    const near = new Float32Array(G * G)
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        let s = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy
            const xx = x + dx
            if (yy >= 0 && yy < G && xx >= 0 && xx < G) s += count[yy * G + xx]
          }
        near[y * G + x] = s
      }
    const enough = (9 * k * n) / (G * G)
    for (let i = pl.start; i < pl.end; i++) {
      if (near[cell(after[2 * i + 1]) * G + cell(after[2 * i])] >= enough) continue
      out[2 * i] = before[2 * i]
      out[2 * i + 1] = before[2 * i + 1]
    }
  }
  return out
}

// plate p's even sprinkle: its sand grains per splat texel
function sprinkleOf(g, p) {
  const pl = g.plates?.[p]
  if (!pl) return 0
  const T = g.splatLayout.T
  const disc = g.field.shapeFlags[p] === 1 ? Math.PI / 4 : 1
  return ((pl.end - pl.start) * (1 - Math.min(1, Math.max(0, pl.powder ?? 0)))) / (T * T * disc)
}

// only the strongest shape (a held tone's in-phase and quadrature parts can draw two figures at once;
// this keeps the louder one)
function dominantOnly(sh) {
  if (!sh || sh.K < 2) return sh
  const NN = sh.N * sh.N
  const shapes = new Float32Array(sh.shapes.length)
  shapes.set(sh.shapes.subarray(0, NN))
  const lambda = sh.lambda.map((l, k) => (k ? 0 : l))
  return { ...sh, shapes, lambda, total: lambda[0] }
}

// the grains as they lie: x and y per grain, plate units, as Uint16 pairs
async function grainsOf(g) {
  const xy = await g.readPositions()
  const q = new Uint16Array(xy.length)
  for (let i = 0; i < xy.length; i++) q[i] = Math.max(0, Math.min(65535, Math.round((xy[i] + 0.5) * 65535)))
  const plates = g.plates.map((pl) => ({ share: pl.share ?? 1, powder: pl.powder ?? 0 }))
  return { size: g.size, plates, blob: new Blob([q.buffer], { type: 'application/octet-stream' }) }
}

/** Keep a photograph in the Gallery: its images (and its grains), then its entry (newest first). */
export async function keepPhoto(shot, d) {
  const id = newId('p').toLowerCase()
  for (const [name, blob] of Object.entries(shot.files)) await putPhoto(id, `${name}.png`, blob)
  let grains = null
  if (shot.grains) {
    try {
      await putPhoto(id, GRAINS_FILE, shot.grains.blob, 'application/octet-stream')
      grains = { size: shot.grains.size, plates: shot.grains.plates, file: GRAINS_FILE }
    } catch {
      // (a dev server from before grains.bin takes only PNGs: the Gallery rebuilds them from the mask)
    }
  }
  const entry = { id, name: nameOf(d), takenAt: new Date().toISOString(), w: shot.w, h: shot.h, design: d, ...(grains ? { v: 2, grains } : {}) }
  await addPhoto(entry)
  return entry
}

// an ImageData as a PNG, at its own size or scaled so its long side is `long` px
async function pngOf(img, long = 0) {
  const k = long ? Math.min(1, long / Math.max(img.width, img.height)) : 1
  const w = Math.round(img.width * k)
  const h = Math.round(img.height * k)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (k === 1) ctx.putImageData(img, 0, 0)
  else {
    const bmp = await createImageBitmap(img)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, w, h)
    bmp.close()
  }
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG failed'))), 'image/png'))
}

// --- the button's state, shared by the dock's button, the bare-mode one and the key (P) ----------------

let state = ''
let error = ''
const subs = new Set()
const setState = (x, e = '') => {
  state = x
  error = e
  for (const fn of subs) fn()
}
export const photoState = () => state
export const photoError = () => error
export function onPhotoState(fn) {
  subs.add(fn)
  return () => subs.delete(fn)
}

let timer = 0
export async function takePhotograph(view, d, opts = {}) {
  if (state === 'taking' || !d) return
  clearTimeout(timer)
  setState('taking')
  try {
    const shot = await photograph(view, d, opts)
    await keepPhoto(shot, d)
    setState('kept')
  } catch (e) {
    setState('failed', String(e?.message || e))
  }
  timer = setTimeout(() => setState(''), state === 'failed' ? 4000 : 1800)
}

// For the headless checks: several photographs of one moment (the stage held between them), each
// with its own develop settings, kept in the Gallery; returns [[label, photo id], …].
//   window.__photo.compare([['as it lies', { develop: false }], ['developed', {}]])
async function compare(list) {
  const view = window.__rigView
  const d = window.__rig.design
  const out = []
  try {
    for (const [label, opts] of list) {
      const shot = await photograph(view, d, opts)
      view.hold = true
      const e = await keepPhoto(shot, d)
      out.push([label, e.id])
    }
  } finally {
    view.hold = false
  }
  return out
}
if (typeof window !== 'undefined') window.__photo = { DEVELOP, photograph, develop, undevelop, takePhotograph, compare }
