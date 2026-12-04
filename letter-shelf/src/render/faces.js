// What's printed on the paper: each letter's outside (the address face the shelf shows), its
// inside (the letter), and the caption under it when open. Laid out once, on the JS thread,
// as Skia pictures in points; rasterized at device resolution for drawing.
//
// Fonts go through one TypefaceFontProvider with exactly the typefaces we asked for, because a
// family name a Paragraph doesn't know falls back to some other font without a word.

import { PixelRatio } from 'react-native'
import {
  BlendMode,
  FilterMode,
  FontWeight,
  MipmapMode,
  Skia,
  TextAlign,
  TileMode,
  drawAsImageFromPicture,
} from '@shopify/react-native-skia'
import { PAPER, LETTER } from '../config.js'

export const DPR = PixelRatio.get()

export function makeFonts() {
  const mgr = Skia.FontMgr.System()
  const provider = Skia.TypefaceFontProvider.Make()
  const found = {}
  const reg = (family, name, weight) => {
    const tf = mgr.matchFamilyStyle(family, { weight })
    if (tf) provider.registerFont(tf, name)
    found[`${name} ${weight}`] = !!tf
    return tf
  }
  const sf = reg('.AppleSystemUIFont', 'SF', FontWeight.Normal)
  reg('.AppleSystemUIFont', 'SF', FontWeight.Medium)
  reg('.AppleSystemUIFont', 'SF', FontWeight.SemiBold)
  const hand = reg('Bradley Hand', 'Hand', FontWeight.Bold) || reg('Snell Roundhand', 'Hand', FontWeight.Normal)
  if (!sf || !hand) console.warn('[letter-shelf] missing fonts', JSON.stringify(found))
  return { provider, sf }
}

function para(fonts, text, o) {
  const b = Skia.ParagraphBuilder.Make(
    { maxLines: o.maxLines, ellipsis: o.maxLines ? '…' : undefined, textAlign: o.align ?? TextAlign.Left },
    fonts.provider,
  )
  b.pushStyle({
    fontFamilies: [o.family ?? 'SF'],
    fontSize: o.size,
    fontStyle: { weight: o.weight ?? FontWeight.Normal },
    color: Skia.Color(o.color),
    heightMultiplier: o.lineHeight ? o.lineHeight / o.size : undefined,
    letterSpacing: o.letterSpacing,
  })
  b.addText(text)
  b.pop()
  const p = b.build()
  p.layout(o.width)
  return p
}

// Paper grain: fractal noise turned into a near-white grey (1 − grain·noise) and multiplied
// in, so the paper mottles very slightly. (The colour filter runs after the paint's alpha, so
// the strength lives in the filter, and its alpha is held at 1.)
function grain(c, w, h, seed) {
  if (!PAPER.grain) return
  const paint = Skia.Paint()
  paint.setShader(Skia.Shader.MakeFractalNoise(0.55, 0.55, 3, seed, 0, 0))
  const k = -PAPER.grain / 3
  const g = [k, k, k, 0, 1]
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([...g, ...g, ...g, 0, 0, 0, 0, 1]))
  paint.setBlendMode(BlendMode.Multiply)
  c.drawRect(Skia.XYWHRect(0, 0, w, h), paint)
}

const fill = (color) => {
  const p = Skia.Paint()
  p.setColor(Skia.Color(color))
  return p
}

/**
 * The outside of the folded letter, W × h: sender, subject, time, and a stamp rectangle. This
 * is the card on the shelf, and (mirrored) the back of the letter's bottom panel.
 */
export function recordFace(fonts, mail, W, h, seed) {
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, h))
  c.drawRect(Skia.XYWHRect(0, 0, W, h), fill(PAPER.back))
  grain(c, W, h, seed)
  // the stamp: a coloured rectangle in a white margin, top right
  const sw = 44
  const sh = 52
  const sx = W - 22 - sw
  const sy = 20
  c.drawRect(Skia.XYWHRect(sx, sy, sw, sh), fill('#FBFBF8'))
  c.drawRect(Skia.XYWHRect(sx + 4, sy + 4, sw - 8, sh - 8), fill(mail.stamp))
  const textW = sx - 22 - 14
  const from = para(fonts, mail.from, { size: 20, weight: FontWeight.SemiBold, color: PAPER.ink, width: textW, maxLines: 1, letterSpacing: -0.2 })
  from.paint(c, 22, 22)
  const subject = para(fonts, mail.subject, { size: 16, color: 'rgba(21,21,21,0.72)', width: textW, maxLines: 2, lineHeight: 21 })
  subject.paint(c, 22, 22 + from.getHeight() + 6)
  const time = para(fonts, mail.time, { size: 13, color: PAPER.muted, width: 120 })
  time.paint(c, 22, h - 20 - time.getHeight())
  // the fold edge at the bottom: a faint line where the paper turns
  c.drawRect(Skia.XYWHRect(0, h - 0.6, W, 0.6), fill('rgba(0,0,0,0.07)'))
  return rec.finishRecordingAsPicture()
}

/**
 * The letter itself, W × L, on the inside of the sheet. The greeting and body run from the
 * top; the sign-off and signature sit at the foot of the page, so every panel carries
 * something as it unfolds, the signature arriving last, on the bottom panel.
 */
export function recordLetter(fonts, mail, W, L, panels, seed) {
  const m = LETTER.margin
  const tw = W - 2 * m
  const build = (k) => ({
    greeting: para(fonts, mail.greeting, { size: 19.5 * k, color: PAPER.ink, width: tw }),
    body: (mail.body || (mail.blocks || []).filter((b) => b.p).map((b) => b.p)).map((t) => para(fonts, t, { size: 18 * k, color: PAPER.ink, width: tw, lineHeight: 27 * k })),
    signoff: para(fonts, mail.signoff, { size: 18 * k, color: PAPER.ink, width: tw }),
    name: para(fonts, mail.name, { family: 'Hand', size: 44 * k, weight: FontWeight.Bold, color: '#1c1c3a', width: tw }),
  })
  const topH = (b, k) => b.greeting.getHeight() + 16 * k + b.body.reduce((s, p) => s + p.getHeight() + 14 * k, 0)
  const footH = (b, k) => b.signoff.getHeight() + 2 * k + b.name.getHeight()
  let k = 1
  let b = build(k)
  while (topH(b, k) + footH(b, k) + 24 > L - 2 * m && k > 0.7) {
    k -= 0.04
    b = build(k)
  }
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, L))
  c.drawRect(Skia.XYWHRect(0, 0, W, L), fill(PAPER.front))
  grain(c, W, L, seed + 101)
  // the creases, pressed into the paper
  for (let i = 1; i < panels; i++) {
    const y = (L * i) / panels
    c.drawRect(Skia.XYWHRect(0, y - 0.5, W, 0.5), fill('rgba(0,0,0,0.05)'))
    c.drawRect(Skia.XYWHRect(0, y, W, 0.5), fill('rgba(255,255,255,0.55)'))
  }
  let y = m + 6
  b.greeting.paint(c, m, y)
  y += b.greeting.getHeight() + 16 * k
  for (const p of b.body) {
    p.paint(c, m, y)
    y += p.getHeight() + 14 * k
  }
  let fy = L - m - 4 - footH(b, k)
  b.signoff.paint(c, m, fy)
  fy += b.signoff.getHeight() + 2 * k
  b.name.paint(c, m - 2, fy)
  return rec.finishRecordingAsPicture()
}

/** The outside of the whole sheet, W × L: plain paper, with the face on the bottom panel,
 *  stored upside down (u, 3h − v) so it reads upright once the packet is turned over. */
export function recordBack(face, W, L, panels, seed) {
  const h = L / panels
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, L))
  c.drawRect(Skia.XYWHRect(0, 0, W, L), fill(PAPER.back))
  grain(c, W, L - h, seed + 7) // the face brings its own grain
  c.save()
  c.translate(0, L)
  c.scale(1, -1)
  c.drawPicture(face)
  c.restore()
  return rec.finishRecordingAsPicture()
}

/** The caption under the open letter, on the dark ground. */
export function recordCaption(fonts, mail, W) {
  const p = para(fonts, `${mail.from}  ·  ${mail.time}`, { size: 13, color: 'rgba(255,255,255,0.5)', width: W, align: TextAlign.Center })
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, 24))
  p.paint(c, 0, 0)
  return rec.finishRecordingAsPicture()
}

function scaled(picture, w, h) {
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, w * DPR, h * DPR))
  c.scale(DPR, DPR)
  c.drawPicture(picture)
  return rec.finishRecordingAsPicture()
}

/**
 * A face as a paint for the shelf: rasterized here on the JS thread into a CPU image, which
 * the UI thread uploads with mipmaps the first time it's drawn — the shelf shows faces turned
 * 70°, squeezed about 3× vertically, and without mipmaps their text would shimmer.
 */
export function facePaint(face, W, h) {
  const image = drawAsImageFromPicture(scaled(face, W, h), { width: Math.round(W * DPR), height: Math.round(h * DPR) })
  if (!image) return null
  const local = Skia.Matrix()
  local.scale(1 / DPR, 1 / DPR)
  const paint = Skia.Paint()
  paint.setShader(image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.Linear, local))
  return paint
}

/**
 * The letter's two sides as image shaders, rasterized on the UI thread straight into GPU
 * textures (no read-back). Seen about 1:1 when open, so no mipmaps.
 */
export function letterShaders(front, back, W, L, dpr) {
  'worklet'
  const make = (picture) => {
    const surface = Skia.Surface.MakeOffscreen(Math.round(W * dpr), Math.round(L * dpr))
    if (!surface) return null
    const c = surface.getCanvas()
    c.scale(dpr, dpr)
    c.drawPicture(picture)
    surface.flush()
    const image = surface.makeImageSnapshot()
    const local = Skia.Matrix()
    local.scale(1 / dpr, 1 / dpr)
    return image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None, local)
  }
  return { front: make(front), back: make(back) }
}
