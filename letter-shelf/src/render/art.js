// Everything the app prints on paper, built on the JS thread with the shared look module (the same
// code the browser studio runs). Each email comes in its own set (look/looks.js): its envelope,
// its stamp and its letter paper.
//
// The paper shader is heavy — it builds fibres, formation and relief per pixel — so the app never
// runs it per frame. Each envelope's front is BAKED once into an image, exactly as the studio
// shows it at rest, and the shelf draws those images. The email in focus is baked when the shelf
// settles on it: its long sheet (front and back), and its envelope's back as the layers it opens
// with — the inside of the front panel, the pocket, the flap's outside and inside, and the flap's
// shadow.

import { Image, PixelRatio } from 'react-native'
import { Skia, drawAsImageFromPicture } from '@shopify/react-native-skia'
import { fontFiles, fontKit, textStyle } from '../look/fonts.js'
import { FONT_SOURCES } from '../look/fontSources.js'
import { SLOT, compileMaterial, packMaterial, withSlots } from '../look/material.js'
import { compilePortrait } from '../look/portrait.js'
import { compileArtPrint } from '../look/artPrint.js'
import { ART_SOURCES } from '../look/art/artSources.js'
import { hexRGB, materialValues } from '../look/direction.js'
import { FilterMode, MipmapMode, TileMode } from '../look/enums.js'
import { INK_SPREAD, PRINT_SPREAD, decalShader, inkTint, layerShader, rasterize, recordFace } from '../look/layers.js'
import { recordLetterSheet } from '../look/typeset.js'
import { mixLooks } from '../look/looks.js'
import { letterEdgePath } from '../look/letterStyles.js'
import { PathOp } from '../look/enums.js'
import {
  ENVELOPE,
  drawEnvelopeFlap,
  drawEnvelopeFlapInside,
  drawEnvelopeFlapShadow,
  drawEnvelopeFront,
  drawEnvelopeInner,
  drawEnvelopePocket,
  envelopeShapes,
  envelopeValues,
  flapTip,
  letterInPocket,
  recordEnvelopeBack,
  resolveEnvelope,
} from '../look/envelope.js'
import { PANEL } from '../lib/sheetFold.js'
import { samplePath } from '../lib/frost.js'
import { MAIL } from '../data/mail.js'

export const DPR = PixelRatio.get()

// The sheet as it's read: as long as the email needs, in whole panels (the folds it was folded
// on), with paper to spare below its last line — a short email is a short sheet.
const SHEET = { minPanels: 2, endPad: 60 }
// Its handle: a short groove pressed into the paper at its top, faintly pencilled, where you'd
// take hold of it to put it away.
const HANDLE = { w: 36, h: 4.4, y: 10, depth: -1.1 }
// The tallest a baked sheet can be, in pixels (very long emails are baked a little coarser).
const MAX_SHEET_PX = 8192
// The caption under each envelope on the shelf: who it's from, and what about.
const CAPTION = { size: 12.5, h: 18 }


export async function loadFonts() {
  const loaded = await Promise.all(
    fontFiles().map(async ([id, style, file]) => {
      const src = FONT_SOURCES[file]
      if (!src) return [id, style, null]
      try {
        const data = await Skia.Data.fromURI(Image.resolveAssetSource(src).uri)
        return [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(data)]
      } catch {
        return [id, style, null]
      }
    }),
  )
  const missing = loaded.filter(([, , tf]) => !tf).map(([id, style]) => `${id}/${style}`)
  if (missing.length) console.warn('[letter-shelf] fonts that failed to load:', missing.join(', '))
  return fontKit(Skia, loaded)
}

/** The senders' photos, for the stamps that print one, all at once (or whatever arrived within
 *  `timeoutMs`). A poster stamp prints none, so a sender with one isn't fetched at all: with every
 *  stamp a poster, nothing is (no waiting on a photo site, no third-party requests). */
export async function loadPortraits(timeoutMs = 6000) {
  const images = {}
  const looks = mixLooks(MAIL)
  const one = async (m) => {
    if (!m.portrait) return // an organisation: its stamp carries its initials
    if (looks[m.id]?.stamp?.key === 'poster') return // a poster: no photo on it
    try {
      const img = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(m.portrait))
      if (img) images[m.id] = img
    } catch {
      // no photo: the stamp shows initials
    }
  }
  await Promise.race([Promise.all(MAIL.map(one)), new Promise((r) => setTimeout(r, timeoutMs))])
  return images
}

/** The works the stamps print (look/art/artSources.js: bundled with the app, so nothing is
 *  fetched), all at once: { id: image }. A work whose image fails prints a mosaic of its colours. */
export async function loadArtworks() {
  const out = {}
  await Promise.all(
    Object.entries(ART_SOURCES).map(async ([id, src]) => {
      try {
        const img = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(Image.resolveAssetSource(src).uri))
        if (img) out[id] = img
      } catch {
        // its stamp prints its colours instead
      }
    }),
  )
  const missing = Object.keys(ART_SOURCES).filter((id) => !out[id])
  if (missing.length) console.warn('[letter-shelf] artworks that failed to load:', missing.join(', '))
  return out
}

export function compileEffects() {
  return { material: compileMaterial(Skia), portrait: compilePortrait(Skia), art: compileArtPrint(Skia) }
}

const imageShader = (image, dpr, mipmaps) => {
  const m = Skia.Matrix()
  m.scale(1 / dpr, 1 / dpr)
  return image.makeShaderOptions(TileMode.Decal, TileMode.Decal, FilterMode.Linear, mipmaps ? MipmapMode.Linear : MipmapMode.None, m)
}

// A drawing in points, rendered into an image at dpr.
function bakeDrawing(w, h, dpr, draw) {
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, w * dpr, h * dpr))
  c.scale(dpr, dpr)
  draw(c)
  return drawAsImageFromPicture(rec.finishRecordingAsPicture(), { width: Math.round(w * dpr), height: Math.round(h * dpr) })
}

function paperPaint(art, u0, kids) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(art.material.makeShaderWithChildren(u0, [kids.ink || art.clear, kids.decal || art.clear, art.white, kids.emboss || art.clear, kids.pen || art.clear]))
  return p
}

// A set's paper bases (its letter, and its envelope's face, back and liner), once per set.
function basesFor(art, look) {
  let b = art.bases[look.key]
  if (b) return b
  const d = look.direction
  const W = art.sheetW
  b = {
    letter: packMaterial(materialValues(d, W, 480)),
    face: packMaterial(envelopeValues(d, ENVELOPE.w, ENVELOPE.h, 'face')),
    back: packMaterial(envelopeValues(d, ENVELOPE.w, ENVELOPE.h, 'back')),
    liner: packMaterial(envelopeValues(d, ENVELOPE.w, ENVELOPE.h, 'liner')),
  }
  art.bases[look.key] = b
  return b
}

// The envelope's stock for each of its layers (envelope.js asks for them by name).
function envelopePaper(art, bases, ly, seed0) {
  return (layer, seed) => {
    const kids =
      layer === 'face' ? { ink: ly.faceInk, decal: ly.faceDecal } : layer === 'top' ? { ink: ly.ink, emboss: ly.emboss } : layer === 'side' || layer === 'bottom' ? { ink: ly.pocketInk } : {}
    const base = layer === 'liner' ? bases.liner : layer === 'face' ? bases.face : bases.back
    return paperPaint(art, withSlots(base, 1, 0, seed0 + seed, 1, 0), kids)
  }
}

// The caption under an envelope on the shelf, white on the dark ground, as an image.
function bakeCaption(art, mail, w, dpr) {
  const b = Skia.ParagraphBuilder.Make({ maxLines: 1, ellipsis: '…' }, art.lib.kit.provider)
  b.pushStyle(textStyle(Skia, 'inter', { size: CAPTION.size, weight: 560, color: [1, 1, 1, 0.9] }))
  b.addText(mail.from)
  b.pop()
  b.pushStyle(textStyle(Skia, 'inter', { size: CAPTION.size, weight: 400, color: [1, 1, 1, 0.5] }))
  b.addText(`  ${mail.subject}`)
  b.pop()
  const p = b.build()
  p.layout(w)
  const img = bakeDrawing(w, CAPTION.h, dpr, (c) => p.paint(c, 0, 0))
  return img ? imageShader(img, dpr, true) : null
}

/** Every envelope on the shelf, each in its own set, baked — or, with `envelope` (a look: one of
 *  look/envelopeTypes.js), every one in that envelope, each with its own stamp and letter.
 *  `stock`: { seeThrough }, how much a see-through envelope lets through (look/looks.js). */
export function buildArt(kit, effects, images, W, dpr = DPR, envelope = null, stock = {}, artImages = {}) {
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  const art = {
    material: effects.material,
    white: Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1])),
    clear: Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0])),
    // (an art stamp's screens are drawn for the pixels they land on: its design is rasterized at
    // 1.5 × the face's dpr — layers.js stampShader)
    lib: { kit, portraitEffect: effects.portrait, images, material: effects.material, art: artImages, artEffect: effects.art, pxPerPt: dpr * 1.5 },
    looks: mixLooks(MAIL, undefined, envelope, stock),
    bases: {},
    sheetW: W,
    card: { w: EW, h: EH },
    captionH: CAPTION.h,
    faces: {},
    captions: {},
    edges: {},
    seeds: {},
  }
  const H = 160
  const at = letterInPocket(EW, EH, W, H)
  MAIL.forEach((m, i) => {
    const look = art.looks[m.id]
    const d = look.direction
    const e = resolveEnvelope(d)
    const bases = basesFor(art, look)
    const shapes = envelopeShapes(Skia, e.flap, EW, EH)
    // the envelope prints its address in its own ink
    const faceDir = { ...d, type: { ...d.type, ink: e.ink || d.type.ink, foil: e.foil || d.type.foil } }
    const f = recordFace(Skia, art.lib, m, faceDir, EW, EH)
    const ly = {
      faceInk: layerShader(Skia, rasterize(Skia, f.ink, EW, EH, dpr, PRINT_SPREAD), dpr),
      faceDecal: decalShader(Skia, art.lib, f, EW, EH, dpr),
    }
    const seed = 0.37 * i + 0.5
    // seen through a translucent front: the folded letter in the pocket, plain paper
    const letter = (c) => {
      c.save()
      c.translate(at.x, at.y)
      c.drawRect(Skia.XYWHRect(0, 0, W, H), paperPaint(art, withSlots(bases.letter, -1, 480, seed, 1, 0), {}))
      c.restore()
    }
    const translucent = e.opacity < 0.97
    const img = bakeDrawing(EW, EH, dpr, (c) => drawEnvelopeFront(Skia, c, shapes, d, EW, EH, { paper: envelopePaper(art, bases, ly, seed), letter: translucent ? letter : null }))
    art.faces[m.id] = img ? imageShader(img, dpr, true) : null
    art.captions[m.id] = bakeCaption(art, m, EW, dpr)
    const [r, g, b] = hexRGB(e.color)
    // its edges: the stock seen edge-on, a touch denser than its face (translucent stock doubled)
    const k = translucent ? 0.96 : 0.92
    art.edges[m.id] = [r * k, g * k, b * k]
    art.seeds[m.id] = seed
  })
  return art
}

// the long sheet's paper: its own length (for a deckle) and the handle pressed into it
function sheetBase(base, L2) {
  const long = base.slice()
  long[SLOT.sheetSize + 1] = L2
  long[SLOT.reliefDepth] = HANDLE.depth
  long[SLOT.reliefDie] = 1
  return long
}

/**
 * The email in focus, ready to open: its sheet (front and back, baked), how long it is and where
 * its last line ends, and its envelope's back as the layers it opens with.
 *
 * Baking is heavy GPU work, so it's done in steps with a frame's pause between them (`pause`), so
 * the screen never waits on one long bake; `stale()` true between steps abandons it (the shelf has
 * moved on). Resolves null if abandoned or if a bake failed.
 */
export async function buildFocus(art, id, dpr = DPR, pause = () => new Promise((r) => setTimeout(r, 16)), stale = () => false) {
  const mail = MAIL.find((m) => m.id === id)
  const look = art.looks[id]
  if (!mail || !look) return null
  const W = art.sheetW
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  const d = look.direction
  const e = resolveEnvelope(d)
  const bases = basesFor(art, look)
  const seed = art.seeds[id]
  const next = async () => {
    await pause()
    return stale()
  }

  // --- the sheet: the email set, its print and pen rasterized ---
  const rec = recordLetterSheet(Skia, art.lib, mail, d, W, PANEL, SHEET)
  const L2 = rec.height
  const sdpr = Math.max(1, Math.min(dpr, Math.floor((MAX_SHEET_PX / L2) * 2) / 2))
  const handle = Skia.RRectXY(Skia.XYWHRect((W - HANDLE.w) / 2, HANDLE.y, HANDLE.w, HANDLE.h), HANDLE.h / 2, HANDLE.h / 2)
  // the pencil in the groove (the pen layer: never pressed or foiled, whatever the print)
  const penRec = Skia.PictureRecorder()
  const pc = penRec.beginRecording(Skia.XYWHRect(0, 0, W, L2))
  pc.drawPicture(rec.pen)
  const tint = Skia.Paint()
  tint.setAntiAlias(true)
  tint.setColor(Skia.Color(inkTint(/^#[0-9a-f]{6}$/i.test(d.type.ink || '') ? d.type.ink : '#151515', 0.2)))
  pc.drawRRect(handle, tint)
  const pen = penRec.finishRecordingAsPicture()
  // and the groove itself: a height for the paper's relief
  const grooveRec = Skia.PictureRecorder()
  const gc = grooveRec.beginRecording(Skia.XYWHRect(0, 0, W, 30))
  const solid = Skia.Paint()
  solid.setAntiAlias(true)
  solid.setColor(Skia.Color([1, 1, 1, 1]))
  gc.drawRRect(handle, solid)
  const gdpr = Math.max(2, sdpr)
  // a printed email's ink spreads less than a letter writer's: its type stays crisp and light
  const kids = {
    ink: layerShader(Skia, rasterize(Skia, rec.ink, W, L2, sdpr, PRINT_SPREAD), sdpr, false),
    pen: layerShader(Skia, rasterize(Skia, pen, W, L2, sdpr, PRINT_SPREAD), sdpr, false),
    emboss: layerShader(Skia, rasterize(Skia, grooveRec.finishRecordingAsPicture(), W, 30, gdpr, 0.55), gdpr, false),
  }
  if (await next()) return null

  // --- the sheet's paper, with the email printed into it, cut to its stationery's edge ---
  const long = sheetBase(bases.letter, L2)
  const cut = letterEdgePath(Skia, look.style?.edge, W, L2, PathOp)
  const sheetDraw = (paint) => (c) => {
    if (cut) c.clipPath(cut, 1, true)
    c.drawRect(Skia.XYWHRect(0, 0, W, L2), paint)
  }
  const frontImg = bakeDrawing(W, L2, sdpr, sheetDraw(paperPaint(art, withSlots(long, 1, 0, seed, 1, 0), kids)))
  if (!frontImg || (await next())) return null
  // its back is plain paper, only ever seen at an angle as the sheet folds: baked coarse
  const bdpr = 1
  const backImg = bakeDrawing(W, L2, bdpr, sheetDraw(paperPaint(art, withSlots(long, 1, 0, seed + 0.31, 1, 0), {})))
  if (!backImg || (await next())) return null

  // --- its envelope's back, layer by layer (seen turning and travelling: a little coarser) ---
  const edpr = Math.min(dpr, 2)
  const back = recordEnvelopeBack(Skia, art.lib, mail, d, EW, EH)
  const ly = {
    ink: layerShader(Skia, rasterize(Skia, back.ink, EW, EH, edpr, INK_SPREAD), edpr, false),
    pocketInk: layerShader(Skia, rasterize(Skia, back.pocketInk, EW, EH, edpr, INK_SPREAD), edpr, false),
    emboss: layerShader(Skia, rasterize(Skia, back.emboss, EW, EH, edpr), edpr, false),
  }
  const paper = envelopePaper(art, bases, ly, seed)
  const shapes = back.shapes
  const layer = (draw) => {
    const im = bakeDrawing(EW, EH, edpr, draw)
    return im ? imageShader(im, edpr, false) : null
  }
  const env = {}
  const steps = [
    ['inner', (c) => drawEnvelopeInner(Skia, c, shapes, d, { paper })],
    ['pocket', (c) => drawEnvelopePocket(Skia, c, shapes, d, EW, EH, { paper })],
    ['flap', (c) => drawEnvelopeFlap(Skia, c, shapes, d, { paper, shadow: false, frost: false })],
    ['flapShadow', (c) => drawEnvelopeFlapShadow(Skia, c, shapes, d)],
    ['flapInside', (c) => drawEnvelopeFlapInside(Skia, c, shapes, d, { paper })],
  ]
  for (let i = 0; i < steps.length; i++) {
    if (i === 2 && (await next())) return null
    env[steps[i][0]] = layer(steps[i][1])
    if (!env[steps[i][0]]) return null
  }
  const translucent = e.opacity < 0.97
  return {
    id,
    height: L2,
    contentEnd: rec.contentEnd,
    front: imageShader(frontImg, sdpr, false),
    back: imageShader(backImg, bdpr, false),
    env,
    tip: flapTip(e.flap, EH),
    // see-through stock (its flap's strips tile exactly: scene.js)
    translucent,
    // and it frosts what's under it, where its layers meet (lib/frost.js): its haze (a multiple of
    // the panel's Frost), and the pocket's and the flap's outlines, in the envelope's points
    frost: translucent ? { haze: e.haze ?? 1, pocket: samplePath(Skia, shapes.pocket, 3), flap: samplePath(Skia, shapes.top, 3) } : null,
    edge: art.edges[id],
  }
}
