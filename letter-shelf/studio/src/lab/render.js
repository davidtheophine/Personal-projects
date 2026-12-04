// The Stamp Lab's drawing: the app's own look code, on the app's own Skia (skia.js).
//   thumb()       a stamp, flat (no paper shader), on the CPU, as an image URL: the album and the
//                 strips of variations
//   makePreview() / drawPreview()  the stamp big, printed into its own paper by the paper shader,
//                 and on its envelope as the shelf shows it, on the GPU
import { initSkia } from '../skia.js'
import { PRINT_SPREAD, decalShader, layerShader, rasterize, recordFace, setRasterSurface, stampShader } from '@app/src/look/layers.js'
import { packMaterial, withSlots } from '@app/src/look/material.js'
import { DIRECTIONS, materialValues, resolve } from '@app/src/look/direction.js'
import { ENVELOPE, drawEnvelopeFront, envelopeShapes, envelopeValues, letterInPocket, resolveEnvelope } from '@app/src/look/envelope.js'
import { drawStamp, posterPanel, stampSizeFor } from '@app/src/look/stamps.js'
import { POSTER_STAMP, mixLooks } from '@app/src/look/looks.js'
import { MAIL } from '@app/src/data/mail.js'
import { artLayout, artPlacement, artStampPaper } from '@app/src/look/posterArtworks.js'
import { artwork } from '@app/src/look/art/library.js'
import { FilterMode, MipmapMode, TileMode } from '@app/src/look/enums.js'
import { HOSTED, artUrl } from './hosted.js'

let env = null
// Skia takes a few megabytes to arrive (CanvasKit, then the type). Everything that only needs
// bytes — the artworks' images — is fetched without waiting for it, and decoded once it's here.
let skiaUp = null
const whenSkia = new Promise((r) => (skiaUp = r))
/** Whether Skia is here (nothing draws before it is). */
export const skiaReady = () => !!env
/** Called once Skia is here (what was waiting on it goes on). */
export const onSkia = (f) => void whenSkia.then(f)

export async function boot() {
  if (env) return env
  env = await initSkia({ defer: true })
  // the artworks' images: the small one for the CPU thumbnails (flat) and, until the big one
  // comes, for the stage too; the big ones for the stage, a few at a time (WebAssembly memory)
  env.lib = { kit: env.kit, portraitEffect: env.portraitEffect, material: env.material, images: {}, art: {}, artEffect: env.artEffect }
  env.flat = { kit: env.kit, portraitEffect: env.portraitEffect, material: null, images: {}, art: {}, artEffect: env.artEffect }
  env.looks = mixLooks(MAIL)
  env.lookKey = 'null' // (the mixed deal: setEnvelopes)
  env.bases = {}
  env.board = {} // the board's middle-size images, by id
  skiaUp(env)
  return env
}

// --- the type ----------------------------------------------------------------------------------
// Every face is 70 KB to 860 KB, and twenty of them are three megabytes: only the ones about to
// print are fetched. A stamp's own face (`design.font`), and the two every stamp's type uses, are
// asked for as the field deals; the rest when something wants them (the dials, the envelopes).
const CORE_FONTS = ['inter', 'instrumentserif']
/** The faces a design prints with. */
export const fontsOf = (design) => (design && design.font ? [design.font, ...CORE_FONTS] : CORE_FONTS)
/** Ask for faces (a list of ids, or 'all'); they load in the background. */
export function wantFonts(ids) {
  if (!env) {
    whenSkia.then(() => wantFonts(ids))
    return
  }
  env.fonts.want(ids)
}
/** Whether every face in `ids` is here (what isn't is asked for). */
export function fontsIn(ids) {
  if (!env) return false
  return env.fonts.want(ids)
}
/** Called each time a face arrives (what was waiting on it redraws). */
export function onFont(f) {
  whenSkia.then(() => env.fonts.onFont(f))
}
export const fontVersion = () => (env ? env.fonts.version() : 0)

// --- artworks' images --------------------------------------------------------------------------
const BIG_KEEP = 6
const big = new Map() // id → image, oldest first
const pending = new Map() // `${id}|${size}` → promise
const listeners = new Set()
let artVersion = 0
/** Bumped each time an artwork's image arrives (for thumbnails and the stage to redraw). */
export const artLoaded = () => artVersion
export function onArt(f) {
  listeners.add(f)
  return () => listeners.delete(f)
}
const SCRATCH = typeof location !== 'undefined' && new URLSearchParams(location.search).has('scratch')

/** An artwork's image, `size` 'sm' (thumbnails) or 'big' (the stage), fetched once. */
export function loadArt(id, size = 'sm') {
  if (!id) return Promise.resolve(null)
  if (env && size === 'sm' && env.flat.art[id]) return Promise.resolve(env.flat.art[id])
  if (env && size === 'md' && env.board[id]) return Promise.resolve(env.board[id])
  if (env && size === 'big' && big.has(id)) {
    const img = big.get(id)
    big.delete(id)
    big.set(id, img)
    return Promise.resolve(img)
  }
  const key = `${id}|${size}`
  if (pending.has(key)) return pending.get(key)
  const url = HOSTED ? artUrl(id, size) : `/__studio/art/image/${id}${size === 'sm' ? '.sm' : size === 'md' ? '.md' : ''}.jpg${SCRATCH ? '?scratch=1' : ''}`
  const p = fetch(url)
    .then((r) => {
      if (!r.ok || !String(r.headers.get('content-type')).startsWith('image/')) throw new Error(`${url}: ${r.status}`)
      return r.arrayBuffer()
    })
    // the bytes are fetched straight away; decoding waits for Skia
    .then(async (buf) => {
      if (!env) await whenSkia
      const img = env.Skia.Image.MakeImageFromEncoded(env.Skia.Data.fromBytes(new Uint8Array(buf)))
      if (!img) throw new Error(`couldn’t decode ${url}`)
      if (size === 'md') env.board[id] = img
      else if (size === 'sm') {
        env.flat.art[id] = img
        if (!env.lib.art[id]) env.lib.art[id] = img
      } else {
        big.set(id, img)
        env.lib.art[id] = img
        // the oldest big ones go back to their small images
        while (big.size > BIG_KEEP) {
          const [old, oldImg] = big.entries().next().value
          big.delete(old)
          env.lib.art[old] = env.flat.art[old] || null
          oldImg.dispose?.()
        }
      }
      artVersion++
      for (const f of listeners) f(artVersion)
      return img
    })
    .catch((e) => {
      console.warn('[lab] artwork image', e)
      return null
    })
    .finally(() => pending.delete(key))
  pending.set(key, p)
  return p
}
/** Whether an artwork's small image is here (a thumbnail drawn before it would be its mosaic). */
export const artReady = (id) => !!(env && env.flat.art[id])
/** … and its board image. */
export const boardReady = (id) => !!(env && env.board[id])

// how a poster design is printed: its own print, finish, stock, postmark and turn, over the app's
const OWN = ['print', 'finish', 'stock', 'postmark', 'rotation']
function stampOf(design) {
  const st = { ...resolve(DIRECTIONS.bond).stamp, ...POSTER_STAMP, poster: design }
  for (const k of OWN) if (design && design[k] !== undefined && design[k] !== null) st[k] = design[k]
  // an art stamp's own paper (and an engraving's raised lines)
  if (design && design.motif === 'artwork') Object.assign(st, artStampPaper(design))
  return st
}

/** A stamp, flat, as a PNG object URL, `k` px per pt. */
// thumbnails draw on a GPU of their own (a hidden canvas's WebGL context): the art print is a
// runtime effect, far quicker there than on the CPU; the CPU if there's no WebGL
let thumbGL = null
function thumbSurface(w, h) {
  if (thumbGL === null) {
    try {
      const el = document.createElement('canvas')
      el.width = 8
      el.height = 8
      const main = env.CK.MakeWebGLCanvasSurface(el)
      thumbGL = main ? { el, main } : false
    } catch {
      thumbGL = false
    }
  }
  return thumbGL ? env.gpuSurface(thumbGL.main, w, h) : null
}

export function thumb(mail, design, k) {
  const { Skia } = env
  const d = { ...resolve(DIRECTIONS.bond), stamp: stampOf(design) }
  const { w, h } = stampSizeFor(mail, d.stamp, d.stamp.size)
  const pad = 3
  const W = Math.ceil((w + 2 * pad) * k)
  const H = Math.ceil((h + 2 * pad) * k)
  const surf = thumbSurface(W, H) || Skia.Surface.Make(W, H)
  if (!surf) return null
  const c = surf.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  c.scale(k, k)
  env.flat.pxPerPt = k
  drawStamp(Skia, env.flat, c, c, mail, { ...d, stamp: { ...d.stamp, rotation: 0 } }, pad, pad)
  surf.flush()
  const bytes = surf.makeImageSnapshot().encodeToBytes()
  surf.dispose?.()
  return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
}

/**
 * A stamp printed into its own paper (as the stage prints it), as a PNG object URL, k px per pt —
 * for the board, where it's seen at its real size. On the thumbnails' own GPU context; flat where
 * there's no WebGL.
 */
export function printedThumb(mail, design, k) {
  const { Skia } = env
  const { w, h } = stampSizeOf(mail, design)
  const pad = 4
  const W = Math.ceil((w + 2 * pad) * k)
  const H = Math.ceil((h + 2 * pad) * k)
  const surf = thumbSurface(W, H)
  if (!surf) return thumb(mail, design, k)
  setRasterSurface((ww, hh) => env.gpuSurface(thumbGL.main, ww, hh))
  const c = surf.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  // the board's own images (a middle size: sharp at its scale, light on memory)
  const lib = { ...env.lib, art: { ...env.lib.art, ...env.board } }
  drawPrinted(c, mail, { ...design, rotation: 0 }, pad * k, pad * k, k, 1, lib)
  surf.flush()
  const bytes = surf.makeImageSnapshot().encodeToBytes()
  surf.dispose?.()
  return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
}

// a GPU surface's pixels, as a 2D canvas (read back once; no PNG to encode and decode)
function toCanvas(surf, W, H) {
  const { CK } = env
  const snap = surf.makeImageSnapshot()
  const px = snap.ref.readPixels(0, 0, { width: W, height: H, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB })
  snap.dispose?.()
  surf.dispose?.()
  if (!px) return null
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px), W, H), 0, 0)
  return cv
}

/**
 * The field's prints, as 2D canvases (`pad` pt of room all round, `k` px a pt): a stamp printed
 * into its own paper, as the board and the stage print it; and a stamp on its sender's envelope,
 * as the shelf shows it. Null without WebGL.
 */
export const PRINT_PAD = { stamp: 4, envelope: 3 }
export function printedStampCanvas(mail, design, k, big = false) {
  const { Skia } = env
  const { w, h } = stampSizeOf(mail, design)
  const pad = PRINT_PAD.stamp
  const W = Math.ceil((w + 2 * pad) * k)
  const H = Math.ceil((h + 2 * pad) * k)
  const surf = thumbSurface(W, H)
  if (!surf) return null
  setRasterSurface((ww, hh) => env.gpuSurface(thumbGL.main, ww, hh))
  const c = surf.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  // (the board's middle-size images; a download, the big ones the stage has)
  const lib = big ? env.lib : { ...env.lib, art: { ...env.lib.art, ...env.board } }
  drawPrinted(c, mail, { ...design, rotation: 0 }, pad * k, pad * k, k, 1, lib)
  surf.flush()
  return toCanvas(surf, W, H)
}
/** The stamp as it is, crisp enough to keep (about 1600 px), or on its envelope: a canvas. */
export function printForDownload(mail, design, view) {
  return view === 'envelope' ? printedEnvelopeCanvas(mail, design, 4) : printedStampCanvas(mail, design, 20, true)
}
export function printedEnvelopeCanvas(mail, design, k) {
  const { Skia } = env
  const pad = PRINT_PAD.envelope
  const W = Math.ceil((ENVELOPE.w + 2 * pad) * k)
  const H = Math.ceil((ENVELOPE.h + 2 * pad) * k)
  const surf = thumbSurface(W, H)
  if (!surf) return null
  setRasterSurface((ww, hh) => env.gpuSurface(thumbGL.main, ww, hh))
  const c = surf.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  envelopeAt(c, mail, design, pad * k, pad * k, k, 1)
  surf.flush()
  return toCanvas(surf, W, H)
}
/** The wasm heap's size (MB), for the stress checks. */
export const heapMB = () => (env && env.CK && env.CK.HEAPU8 ? env.CK.HEAPU8.buffer.byteLength / 1048576 : 0)

/** A GPU surface on a canvas element, sized to it (CSS px × device pixels). */
export function makePreview(el, w, h, dpr) {
  el.width = Math.round(w * dpr)
  el.height = Math.round(h * dpr)
  el.style.width = `${w}px`
  el.style.height = `${h}px`
  const surface = env.CK.MakeWebGLCanvasSurface(el)
  if (!surface) return null
  return { el, surface, canvas: env.wrapCanvas(surface.getCanvas()), w, h, dpr }
}

/**
 * Which envelope each sender's mail comes in, for the envelope view and the field's envelopes:
 * `look` as the app's tuning panel offers them (envelopeTypes.js): null = the shelf's mixed deal,
 * 'category' = by category, or [direction, colourway] = that one for every envelope.
 */
export function setEnvelopes(look = null) {
  const key = JSON.stringify(look)
  if (env.lookKey === key) return false
  env.lookKey = key
  env.looks = mixLooks(MAIL, 2611, look)
  return true
}
/** The envelope a mail comes in now (its look's key), for caches and for telling looks apart. */
export const envelopeOf = (mail) => (env && env.looks[mail.id] ? env.looks[mail.id].envelope.join(':') : '')
export const ENVELOPE_SIZE = { w: ENVELOPE.w, h: ENVELOPE.h }

// a set's paper bases, once per mail and look
function basesFor(mail, d) {
  const key = `${mail.id}|${env.looks[mail.id].key}`
  const hit = env.bases[key]
  if (hit) return hit
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  const b = {
    letter: packMaterial(materialValues(d, 350, 480)),
    face: packMaterial(envelopeValues(d, EW, EH, 'face')),
    back: packMaterial(envelopeValues(d, EW, EH, 'back')),
    liner: packMaterial(envelopeValues(d, EW, EH, 'liner')),
  }
  env.bases[key] = b
  return b
}

function paperPaint(u, kids) {
  const { Skia, material } = env
  const clear = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
  const white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(material.makeShaderWithChildren(u, [kids.ink || clear, kids.decal || clear, white, kids.emboss || clear, kids.pen || clear]))
  return p
}

/**
 * Draw the asset: `mail`'s stamp as `design`, printed into its own paper (`mode` 'stamp'), or on
 * its envelope as the shelf shows it ('envelope'), as big as fits, centred.
 */
export function drawPreview(pv, mail, design, ground, mode, opts = {}) {
  const { Skia } = env
  const { canvas: c, surface, w: W, h: H, dpr } = pv
  setRasterSurface((w, h) => env.gpuSurface(surface, w, h))
  c.save()
  c.scale(dpr, dpr)
  c.drawColor(Skia.Color(ground || '#0B0B0C'))
  if (mode === 'envelope') drawOnEnvelope(c, mail, design, W, H, dpr)
  else pv.placed = drawBigStamp(c, mail, design, W, H, dpr, opts)
  if (mode === 'envelope') pv.placed = null
  c.restore()
  surface.flush()
}

/**
 * Where an art stamp's picture is, in its stamp (pt, from its top-left): the poster's panel and
 * the picture's rect in it (posterArtworks.js artLayout), and the picture's aspect — what its
 * crop is cut to. Null for a design that isn't an artwork.
 */
export function artGeometry(mail, design) {
  if (!design || design.motif !== 'artwork') return null
  const st = stampOf(design)
  const panel = posterPanel(mail, st)
  const { r } = artLayout(panel.P, panel.w, panel.h)
  return { panel, r, pic: { x: panel.x + r.x, y: panel.y + r.y, w: r.w, h: r.h }, aspect: r.w / r.h }
}

// the stamp, big, printed into its own paper (and a postmark struck over it), centred; while its
// crop is being moved, the whole work faintly round it (opts.ghost), so the crop's place shows
function drawBigStamp(c, mail, design, W, H, dpr, opts = {}) {
  const d = { ...resolve(DIRECTIONS.bond), stamp: stampOf(design) }
  const { w, h } = stampSizeFor(mail, d.stamp, d.stamp.size)
  const k = Math.min((H - 96) / h, (W - 96) / w, 10)
  const sx = (W - w * k) / 2
  const sy = (H - h * k) / 2
  if (opts.ghost) drawGhost(c, mail, design, sx, sy, k, opts.ghost)
  return drawPrinted(c, mail, design, sx, sy, k, dpr)
}

function drawGhost(c, mail, design, sx, sy, k, amount) {
  const { Skia } = env
  const g = artGeometry(mail, design)
  const a = artwork(design.art)
  const image = g && a ? env.lib.art[a.id] : null
  if (!image) return
  const P = g.panel.P
  const iw = image.width()
  const ih = image.height()
  const pl = artPlacement(iw, ih, g.r, P, a)
  const m = Skia.Matrix()
  m.translate(sx + (g.panel.x + pl.tx) * k, sy + (g.panel.y + pl.ty) * k)
  m.scale(pl.k * k, pl.k * k)
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setAlphaf(0.34 * Math.min(1, amount))
  p.setShader(image.makeShaderOptions(TileMode.Decal, TileMode.Decal, FilterMode.Linear, MipmapMode.Linear, m))
  const x0 = sx + (g.panel.x + pl.tx) * k
  const y0 = sy + (g.panel.y + pl.ty) * k
  c.drawRect(Skia.XYWHRect(x0, y0, iw * pl.k * k, ih * pl.k * k), p)
  // and its edge, a hairline
  const e = Skia.Paint()
  e.setAntiAlias(true)
  e.setStyle(1)
  e.setStrokeWidth(1)
  e.setColor(Skia.Color([1, 1, 1, 0.22 * Math.min(1, amount)]))
  c.drawRect(Skia.XYWHRect(x0, y0, iw * pl.k * k, ih * pl.k * k), e)
}

/** A design's stamp size, in pt. */
export function stampSizeOf(mail, design) {
  const d = { ...resolve(DIRECTIONS.bond), stamp: stampOf(design) }
  return stampSizeFor(mail, d.stamp, d.stamp.size)
}

/**
 * A stamp printed into its own paper by the paper shader (its postmark struck over it), its
 * top-left at (sx, sy) and k units to the pt in c, for a device of `dpr` pixels to the unit.
 * Returns where it sits: { x, y, w, h, k, sw, sh } (sw × sh: its size in pt).
 */
export function drawPrinted(c, mail, design, sx, sy, k, dpr, lib = env.lib) {
  const { Skia } = env
  const d = { ...resolve(DIRECTIONS.bond), stamp: stampOf(design) }
  const { w, h } = stampSizeFor(mail, d.stamp, d.stamp.size)
  const pad = Skia.XYWHRect(-6, -6, w + 12, h + 12)
  // the print's screens are drawn for the pixels they'll land on (artPrint.js: a screen finer
  // than the eye can see there prints as the tone it makes): stampShader rasterizes the design at
  // 1.5 × the dpr it's given
  const raster = dpr * k * 0.75
  lib.pxPerPt = raster * 1.5
  const under = Skia.PictureRecorder()
  const uc = under.beginRecording(pad)
  const inkRec = Skia.PictureRecorder()
  const ic = inkRec.beginRecording(pad)
  const placed = drawStamp(Skia, lib, uc, ic, mail, d, 0, 0)
  c.save()
  c.translate(sx, sy)
  c.scale(k, k)
  c.drawPicture(under.finishRecordingAsPicture())
  const st = stampShader(Skia, lib, d, placed.stamp, raster)
  if (st) {
    const p = Skia.Paint()
    p.setShader(st)
    c.drawRect(pad, p)
  }
  c.drawPicture(inkRec.finishRecordingAsPicture())
  c.restore()
  return { x: sx, y: sy, w: w * k, h: h * k, k, sw: w, sh: h }
}

// on its envelope, as the shelf has it, as big as fits (up to 2 px a pt), centred
function drawOnEnvelope(c, mail, design, W, H, dpr) {
  const envK = Math.min(2, (W - 96) / ENVELOPE.w, (H - 96) / ENVELOPE.h)
  envelopeAt(c, mail, design, (W - ENVELOPE.w * envK) / 2, (H - ENVELOPE.h * envK) / 2, envK, dpr)
}

// the envelope, its top-left at (x, y), `scale` units a pt, for `dpr` device pixels a unit
function envelopeAt(c, mail, design, x, y, scale, dpr) {
  const { Skia } = env
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  const look = env.looks[mail.id]
  const d0 = look.direction
  const de = { ...d0, stamp: stampOf(design) }
  const e = resolveEnvelope(de)
  const shapes = envelopeShapes(Skia, e.flap, EW, EH)
  const faceDir = { ...de, type: { ...de.type, ink: e.ink || de.type.ink, foil: e.foil || de.type.foil } }
  const edpr = dpr * scale
  // the stamp's screens drawn for the pixels it lands on, as the app's bake does (1.5 × its dpr)
  env.lib.pxPerPt = edpr * 1.5
  const f = recordFace(Skia, env.lib, mail, faceDir, EW, EH)
  const ly = { faceInk: layerShader(Skia, rasterize(Skia, f.ink, EW, EH, edpr, PRINT_SPREAD), edpr), faceDecal: decalShader(Skia, env.lib, f, EW, EH, edpr) }
  const bases = basesFor(mail, d0)
  const seed0 = 0.37 * MAIL.indexOf(mail) + 0.5
  const paper = (layer, seed) => {
    const kids = layer === 'face' ? { ink: ly.faceInk, decal: ly.faceDecal } : {}
    const base = layer === 'liner' ? bases.liner : layer === 'face' ? bases.face : bases.back
    return paperPaint(withSlots(base, 1, 0, seed0 + seed, 1, 0), kids)
  }
  const SW = 350
  const SH = 160
  const at = letterInPocket(EW, EH, SW, SH)
  const letter = (cc) => {
    cc.save()
    cc.translate(at.x, at.y)
    cc.drawRect(Skia.XYWHRect(0, 0, SW, SH), paperPaint(withSlots(bases.letter, -1, 480, seed0, 1, 0), {}))
    cc.restore()
  }
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  drawEnvelopeFront(Skia, c, shapes, de, EW, EH, { paper, letter: e.opacity < 0.97 ? letter : null })
  c.restore()
}
