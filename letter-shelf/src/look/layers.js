// What's printed on each letter, as layers the paper shader composes: the ink (text and
// postmarks, printed into the paper) and the decals (stamps, stuck on it). Recorded once as
// Skia pictures in points, then rasterized at device resolution with transparent ground.
//
// `lib` carries what drawing needs: { kit (fontKit), portraitEffect, images (id → SkImage) }.

import { BlendMode, FilterMode, MipmapMode, TextAlign, TileMode } from './enums.js'
import { textStyle } from './fonts.js'
import { resolve, stampValues } from './direction.js'
import { packMaterial, withSlots } from './material.js'
import { drawStamp, stampSizeFor } from './stamps.js'
import { posterFor } from './posters.js'
import { recordLetterFirstPage } from './typeset.js'
import { artStampPaper } from './posterArtworks.js'

function para(Skia, lib, text, font, o) {
  const b = Skia.ParagraphBuilder.Make({ maxLines: o.maxLines, ellipsis: o.maxLines ? '…' : undefined, textAlign: o.align ?? TextAlign.Left }, lib.kit.provider)
  b.pushStyle(textStyle(Skia, font, o))
  b.addText(o.upper ? text.toUpperCase() : text)
  b.pop()
  const p = b.build()
  p.layout(o.width)
  return p
}

// Ink is opaque: a lighter grey is a lighter tint at full coverage, as a printer mixes it, so
// an ink layer's alpha says only where ink is (which is how the paper shader reads it).
export const inkTint = (hex, a) => {
  const h = hex.replace('#', '')
  return [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) * a + (1 - a)).concat([1])
}
const alpha = inkTint

/** pt: printed ink wicks this far into the paper's fibres (the shader cuts its edge from it). */
export const INK_SPREAD = 0.3
/** pt: a crisp print's spread — an envelope's address and an email's type, which stay light. */
export const PRINT_SPREAD = 0.16

/**
 * The outside of the folded letter — the card on the shelf — W × H. The ink and decal layers.
 */
export function recordFace(Skia, lib, mail, direction, W, H) {
  const d = resolve(direction)
  const t = d.type
  const k = t.scale
  const inkRec = Skia.PictureRecorder()
  const ink = inkRec.beginRecording(Skia.XYWHRect(0, 0, W, H))
  const decRec = Skia.PictureRecorder()
  const decal = decRec.beginRecording(Skia.XYWHRect(0, 0, W, H))
  const { w: sw } = stampSizeFor(mail, d.stamp, d.stamp.size * (d.layout === 'minimal' ? 0.86 : 1))
  const sx = W - 20 - sw
  // a poster stamp can say how it's printed, on what, and whether it's been franked
  const P = d.stamp.design === 'poster' ? posterFor(mail, d.stamp.poster) : null
  const own = {}
  if (P) for (const k of ['print', 'finish', 'stock', 'postmark', 'rotation']) if (P[k] !== undefined && P[k] !== null) own[k] = P[k]
  // an art stamp on its own paper: smooth chalk-surfaced stamp paper, its ink even (an engraving's
  // lines raised), as the Stamp Lab prints it
  if (P && P.motif === 'artwork') Object.assign(own, artStampPaper(P))
  const stampDir = { ...d, stamp: { ...d.stamp, ...own, size: d.stamp.size * (d.layout === 'minimal' ? 0.86 : 1) } }
  const placed = drawStamp(Skia, lib, decal, ink, mail, stampDir, sx, 18)
  const textW = sx - 22 - 12
  if (d.layout === 'envelope') {
    // a return address, top left; the subject where an address would go
    const from = para(Skia, lib, mail.from, t.face, { size: 13 * k, weight: 400, color: t.ink, width: textW, maxLines: 1 })
    from.paint(ink, 22, 19)
    const city = para(Skia, lib, mail.city || '', t.body, { size: 9 * k, color: alpha(t.ink, 0.55), width: textW, maxLines: 1 })
    city.paint(ink, 22, 19 + from.getHeight() + 1)
    const to = para(Skia, lib, 'To David', t.body, { size: 9.5 * k, weight: 500, color: alpha(t.ink, 0.55), width: W, maxLines: 1, upper: true, tracking: 0.1 })
    to.paint(ink, W * 0.2, H * 0.47 - to.getHeight() - 3)
    const subj = para(Skia, lib, mail.subject, t.body, { size: 17 * k, weight: 500, color: t.ink, width: W * 0.74, maxLines: 2, lineHeight: 22 * k, tracking: -0.01 })
    subj.paint(ink, W * 0.2, H * 0.47)
  } else if (d.layout === 'minimal') {
    const from = para(Skia, lib, mail.from, t.face, { size: 24 * k, weight: 400, color: t.ink, width: textW + 8, maxLines: 1, tracking: -0.01 })
    from.paint(ink, 22, H * 0.36 - from.getHeight() / 2)
    const subj = para(Skia, lib, mail.subject, t.body, { size: 9.5 * k, weight: 500, color: alpha(t.ink, 0.62), width: W - 44, maxLines: 1, upper: true, tracking: 0.12 })
    subj.paint(ink, 22, H * 0.36 + from.getHeight() / 2 + 4)
    const time = para(Skia, lib, mail.time, t.body, { size: 10 * k, color: alpha(t.ink, 0.45), width: 120 })
    time.paint(ink, 22, H - 18 - time.getHeight())
  } else {
    const from = para(Skia, lib, mail.from, t.face, { size: 20 * k, weight: 400, color: t.ink, width: textW, maxLines: 1, tracking: -0.01 })
    from.paint(ink, 22, 22)
    const subj = para(Skia, lib, mail.subject, t.body, { size: 15 * k, color: alpha(t.ink, 0.74), width: textW, maxLines: 2, lineHeight: 20 * k, tracking: -0.005 })
    subj.paint(ink, 22, 22 + from.getHeight() + 6)
    const time = para(Skia, lib, mail.time, t.body, { size: 12 * k, color: alpha(t.ink, 0.5), width: 120 })
    time.paint(ink, 22, H - 20 - time.getHeight())
  }
  return { ink: inkRec.finishRecordingAsPicture(), decal: decRec.finishRecordingAsPicture(), stamp: placed.stamp, stampDir }
}

/**
 * The letter itself, W × L, on the inside of the sheet: the date, the greeting and body from
 * the top, the sign-off and signature at the foot so the last panel carries the signature.
 */
export function recordLetter(Skia, lib, mail, direction, W, L) {
  return recordLetterFirstPage(Skia, lib, mail, direction, W, L)
}

/** A W × L picture with `face` (W × L/panels) on the bottom panel, stored upside down so it
 *  reads upright once the folded packet is turned over (the back of the sheet). */
export function mirrorOntoBack(Skia, face, W, L) {
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, L))
  c.save()
  c.translate(0, L)
  c.scale(1, -1)
  c.drawPicture(face)
  c.restore()
  return rec.finishRecordingAsPicture()
}

/** The sender and time under the open letter, on the dark ground. */
export function recordCaption(Skia, lib, mail, W, font = 'inter') {
  const p = para(Skia, lib, `${mail.from}  ·  ${mail.time}`, font, { size: 13, color: [1, 1, 1, 0.5], width: W, align: TextAlign.Center })
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, 24))
  p.paint(c, 0, 0)
  return rec.finishRecordingAsPicture()
}

/**
 * A picture rasterized at `dpr` on a CPU surface, so the image can be drawn by any thread's
 * GPU context (and mipmapped where it's drawn small). Ink layers pass `spread` (INK_SPREAD).
 */
// Where rasterize draws. By default a CPU surface, whose images any thread's GPU context can draw
// (the app needs that); the browser studio swaps in GPU surfaces in its own context, which draw
// several times faster and keep their pixels out of the WebAssembly heap.
let rasterSurface = null
export function setRasterSurface(make) {
  rasterSurface = make
}

export function rasterize(Skia, picture, w, h, dpr, spread = 0) {
  const surface = rasterSurface ? rasterSurface(Math.round(w * dpr), Math.round(h * dpr)) : Skia.Surface.Make(Math.round(w * dpr), Math.round(h * dpr))
  if (!surface) return null
  const c = surface.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  c.scale(dpr, dpr)
  if (spread > 0) {
    const p = Skia.Paint()
    p.setImageFilter(Skia.ImageFilter.MakeBlur(spread, spread, TileMode.Decal, null))
    c.saveLayer(p)
    c.drawPicture(picture)
    c.restore()
  } else c.drawPicture(picture)
  surface.flush()
  const image = surface.makeImageSnapshot()
  // the image keeps the pixels; the surface can go now rather than when the garbage collector
  // gets round to it (CanvasKit and React Native Skia both free on dispose)
  surface.dispose?.()
  return image
}

// Done with a Skia object: free it now (a shader or image that holds it keeps its own reference).
const done = (...objs) => {
  for (const o of objs) o?.dispose?.()
}

/** An image shader in points (transparent outside), for the paper shader's ink and decal. */
export function layerShader(Skia, image, dpr, mipmaps = true) {
  const m = Skia.Matrix()
  m.scale(1 / dpr, 1 / dpr)
  return image.makeShaderOptions(TileMode.Decal, TileMode.Decal, FilterMode.Linear, mipmaps ? MipmapMode.Linear : MipmapMode.None, m)
}

/**
 * A paper stamp (stamps.js drawStamp's `stamp`) printed on its own paper: the paper shader with
 * the stamp's material (direction.js stampValues), its design as the ink and the piece's
 * shape, the design's darkness as the relief of an engraved or pressed print — placed and
 * turned where the stamp sits on the card. Null for the wax seal or without the shader.
 */
export function stampShader(Skia, lib, direction, stamp, dpr) {
  if (!stamp || !lib.material) return null
  const k = dpr * 1.5 // a touch finer than the card, so its engraving stays crisp
  const design = rasterize(Skia, stamp.picture, stamp.w, stamp.h, k)
  if (!design) return null
  // the print's darkness, as height: alpha = coverage × (1 − luminance) — only for a print that
  // stands up from the paper or is pressed into it (an offset stamp is flat: the paper shader never
  // reads it, so it isn't drawn — the design drawn once less, and an art stamp's print with it)
  const values = stampValues(direction, stamp.w, stamp.h)
  let dark = null
  if (values.reliefDepth) {
    const darkRec = Skia.PictureRecorder()
    const dc = darkRec.beginRecording(Skia.XYWHRect(0, 0, stamp.w, stamp.h))
    const dp = Skia.Paint()
    dp.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.3, -0.59, -0.11, 1, 0]))
    dc.saveLayer(dp)
    dc.drawPicture(stamp.picture)
    dc.restore()
    const darkPicture = darkRec.finishRecordingAsPicture()
    dark = rasterize(Skia, darkPicture, stamp.w, stamp.h, k)
    done(darkPicture)
  }
  const base = packMaterial(values)
  const u = withSlots(base, 1, 0, stamp.seed, 1, 0)
  const m = Skia.Matrix()
  m.translate(stamp.x, stamp.y)
  m.translate(stamp.w / 2, stamp.h / 2)
  m.rotate((stamp.rotation * Math.PI) / 180)
  m.translate(-stamp.w / 2, -stamp.h / 2)
  const clear = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
  const white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))
  const designShader = layerShader(Skia, design, k, false)
  const darkShader = dark ? layerShader(Skia, dark, k, false) : null
  const shader = lib.material.makeShaderWithChildren(u, [designShader, clear, white, darkShader || clear, clear], m)
  // the stamp's shader holds what it needs; the rest can go now
  done(design, dark, designShader, darkShader, clear, white)
  return shader
}

/** A face's decal layer as a shader: what's stuck on it (the stamp's shadow, the wax seal),
 *  with the paper stamp printed on its own paper on top. */
export function decalShader(Skia, lib, face, w, h, dpr) {
  const under = rasterize(Skia, face.decal, w, h, dpr)
  const base = under ? layerShader(Skia, under, dpr) : Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
  done(under)
  const st = stampShader(Skia, lib, face.stampDir, face.stamp, dpr)
  if (!st) return base
  const both = Skia.Shader.MakeBlend(BlendMode.SrcOver, base, st)
  done(base, st)
  return both
}
