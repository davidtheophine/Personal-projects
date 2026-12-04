// The stamps, headless (CanvasKit + React Native Skia's web API, as the studio draws): every
// mail's poster stamp printed on its own paper, big, and every mail's envelope front as the app
// mixes them (its own envelope, stamp and paper), to judge the stamps on the stock they go on.
//   node scripts/stamp-sheet.mjs [outDir]
// Portraits (for the airmail label's photo) come from the studio's cache, .cache/portraits.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeSkia, loadKit, loadPortraits } from './look-preview.mjs'
import { compileMaterial, packMaterial, withSlots } from '../src/look/material.js'
import { compilePortrait } from '../src/look/portrait.js'
import { materialValues, resolve, DIRECTIONS } from '../src/look/direction.js'
import { PRINT_SPREAD, decalShader, layerShader, rasterize, recordFace, stampShader } from '../src/look/layers.js'
import { drawStamp, stampSizeFor } from '../src/look/stamps.js'
import { ENVELOPE, drawEnvelopeFront, envelopeShapes, envelopeValues, letterInPocket, resolveEnvelope } from '../src/look/envelope.js'
import { posterFor } from '../src/look/posters.js'
import { POSTER_STAMP, mixLooks } from '../src/look/looks.js'
import { MAIL } from '../src/data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = process.argv[2] || join(root, '../.context/shots')
mkdirSync(out, { recursive: true })
const { Skia } = await makeSkia()
const kit = loadKit(Skia)
const material = compileMaterial(Skia)
const portraitEffect = compilePortrait(Skia)
const cache = join(root, '.cache/portraits')
const lib = { kit, portraitEffect, material, images: loadPortraits(Skia, existsSync(cache) ? cache : null) }
const clear = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
const white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))

function label(c, text, x, y, w, color) {
  const b = Skia.ParagraphBuilder.Make({ textAlign: 2, maxLines: 1 }, kit.provider)
  b.pushStyle({ fontFamilies: ['ls-inter'], fontSize: 11, color: Skia.Color(color) })
  b.addText(text)
  b.pop()
  const p = b.build()
  p.layout(w)
  p.paint(c, x, y)
}

// one stamp printed on its own paper, scaled by k, top-left at (x, y)
function printedStamp(c, mail, d, x, y, k, dpr) {
  const sd = { ...d, stamp: { ...d.stamp, postmark: false } }
  // (its own shape: a landscape or square poster isn't the portrait's)
  const sz = stampSizeFor(mail, sd.stamp, sd.stamp.size)
  const pad = Skia.XYWHRect(-6, -6, sz.w + 12, sz.h + 12)
  const under = Skia.PictureRecorder()
  const uc = under.beginRecording(pad)
  const ink = Skia.PictureRecorder()
  const placed = drawStamp(Skia, lib, uc, ink.beginRecording(pad), mail, sd, 0, 0)
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.drawPicture(under.finishRecordingAsPicture())
  // FLAT=1: the design as drawn, without its paper (fast: the paper shader is slow on the CPU)
  if (process.env.FLAT) {
    c.drawPicture(placed.stamp.picture)
    c.restore()
    return
  }
  const st = stampShader(Skia, lib, sd, placed.stamp, dpr * k)
  if (st) {
    const p = Skia.Paint()
    p.setShader(st)
    c.drawRect(pad, p)
  }
  c.restore()
}

// --- 1. every poster, big, printed on its paper -----------------------------------------------
if (process.env.ONLY !== 'envelopes') {
  const d = { ...resolve(DIRECTIONS.bond), stamp: { ...resolve(DIRECTIONS.bond).stamp, ...POSTER_STAMP } }
  // each cell room for the widest and the tallest format
  const { w, h } = { w: 66 * POSTER_STAMP.size, h: 64 * POSTER_STAMP.size }
  const k = 3
  const cols = 6
  const cw = w * k + 40
  const chh = h * k + 56
  const rows = Math.ceil(MAIL.length / cols)
  const dpr = 2
  const surface = Skia.Surface.Make(Math.round((cols * cw + 40) * dpr), Math.round((rows * chh + 40) * dpr))
  const c = surface.getCanvas()
  c.clear(Skia.Color('#8C7A63'))
  c.scale(dpr, dpr)
  MAIL.forEach((mail, i) => {
    const x = 40 + (i % cols) * cw
    const y = 30 + Math.floor(i / cols) * chh
    printedStamp(c, mail, d, x, y, k, dpr)
    const P = posterFor(mail)
    label(c, `${mail.id} · ${P.motif}`, x - 20, y + h * k + 12, w * k + 40, '#F3EEE6')
  })
  surface.flush()
  writeFileSync(join(out, 'stamps-posters.png'), surface.makeImageSnapshot().encodeToBytes())
  console.log('wrote', join(out, 'stamps-posters.png'))
}

if (process.env.ONLY === 'posters') process.exit(0)

// --- 2. every envelope front, as the app mixes them --------------------------------------------
{
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  const looks = mixLooks(MAIL.map((m) => m.id))
  // IDS=amara,loop: only these (a close-up at ENV_DPR=3, say)
  const only = process.env.IDS ? process.env.IDS.split(',') : null
  const list = only ? MAIL.filter((m) => only.includes(m.id)) : MAIL
  const cols = Math.min(3, list.length)
  const dpr = Number(process.env.ENV_DPR || 2)
  const gap = 24
  const rows = Math.ceil(list.length / cols)
  const surface = Skia.Surface.Make(Math.round((cols * (EW + gap) + gap) * dpr), Math.round((rows * (EH + gap + 18) + gap) * dpr))
  const c = surface.getCanvas()
  c.clear(Skia.Color('#0B0B0C'))
  c.scale(dpr, dpr)
  const SW = 350
  const SH = 160
  list.forEach((m, i) => {
    const look = looks[m.id]
    const d = look.direction
    const e = resolveEnvelope(d)
    const shapes = envelopeShapes(Skia, e.flap, EW, EH)
    const faceDir = { ...d, type: { ...d.type, ink: e.ink || d.type.ink, foil: e.foil || d.type.foil } }
    const f = recordFace(Skia, lib, m, faceDir, EW, EH)
    const ly = { faceInk: layerShader(Skia, rasterize(Skia, f.ink, EW, EH, dpr, PRINT_SPREAD), dpr), faceDecal: decalShader(Skia, lib, f, EW, EH, dpr) }
    const bases = {
      letter: packMaterial(materialValues(d, SW, 480)),
      face: packMaterial(envelopeValues(d, EW, EH, 'face')),
      back: packMaterial(envelopeValues(d, EW, EH, 'back')),
      liner: packMaterial(envelopeValues(d, EW, EH, 'liner')),
    }
    const seed0 = 0.37 * i + 0.5
    const paint = (u, kids) => {
      const p = Skia.Paint()
      p.setAntiAlias(true)
      p.setShader(material.makeShaderWithChildren(u, [kids.ink || clear, kids.decal || clear, white, kids.emboss || clear, kids.pen || clear]))
      return p
    }
    const paper = (layer, seed) => {
      const kids = layer === 'face' ? { ink: ly.faceInk, decal: ly.faceDecal } : {}
      const base = layer === 'liner' ? bases.liner : layer === 'face' ? bases.face : bases.back
      return paint(withSlots(base, 1, 0, seed0 + seed, 1, 0), kids)
    }
    const at = letterInPocket(EW, EH, SW, SH)
    const letter = (cc) => {
      cc.save()
      cc.translate(at.x, at.y)
      cc.drawRect(Skia.XYWHRect(0, 0, SW, SH), paint(withSlots(bases.letter, -1, 480, seed0, 1, 0), {}))
      cc.restore()
    }
    const x = gap + (i % cols) * (EW + gap)
    const y = gap + Math.floor(i / cols) * (EH + gap + 18)
    c.save()
    c.translate(x, y)
    drawEnvelopeFront(Skia, c, shapes, d, EW, EH, { paper, letter: e.opacity < 0.97 ? letter : null })
    c.restore()
    label(c, `${m.id} · ${look.key}`, x, y + EH + 3, EW, '#8A8A8A')
  })
  surface.flush()
  const name = only ? `stamps-envelope-${only.join('-')}.png` : 'stamps-envelopes.png'
  writeFileSync(join(out, name), surface.makeImageSnapshot().encodeToBytes())
  console.log('wrote', join(out, name))
}
