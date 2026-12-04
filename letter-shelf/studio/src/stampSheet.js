// A sheet of the app's stamps, drawn on the GPU (the paper shader is far too slow on the CPU):
//   /stamps.html                  every mail's envelope front, as the app mixes them
//   /stamps.html?view=stamps      every mail's poster stamp, big, printed on its own paper
//   &ids=amara,loop  only these   &dpr=3  finer
// It sets window.__stampsDone when drawn (studio/scripts/stamp-shots.mjs screenshots it).
import { initSkia, loadPortraits } from './skia.js'
import { PRINT_SPREAD, decalShader, layerShader, rasterize, recordFace, setRasterSurface, stampShader } from '@app/src/look/layers.js'
import { packMaterial, withSlots } from '@app/src/look/material.js'
import { DIRECTIONS, materialValues, resolve } from '@app/src/look/direction.js'
import { ENVELOPE, drawEnvelopeFront, envelopeShapes, envelopeValues, letterInPocket, resolveEnvelope } from '@app/src/look/envelope.js'
import { drawStamp } from '@app/src/look/stamps.js'
import { POSTER_STAMP, mixLooks } from '@app/src/look/looks.js'
import { MAIL } from '@app/src/data/mail.js'

const q = new URLSearchParams(location.search)
const view = q.get('view') || 'envelopes'
const dpr = Number(q.get('dpr') || 2)
const ids = q.get('ids') ? q.get('ids').split(',') : null
const list = ids ? MAIL.filter((m) => ids.includes(m.id)) : MAIL

const env = await initSkia()
const { Skia, CK, kit, material, portraitEffect } = env
const images = {}
loadPortraits(Skia, (id, img) => (images[id] = img))
await new Promise((r) => setTimeout(r, Number(q.get('wait') || 2500)))
const lib = { kit, portraitEffect, material, images }
const clear = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
const white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))

const EW = ENVELOPE.w
const EH = ENVELOPE.h
const gap = 24
const cols = Math.min(view === 'stamps' ? 6 : 3, list.length)
const k = view === 'stamps' ? 3 : 1
// each cell room for the widest and the tallest format (a poster's own shape is its design's)
const sz = { w: 66 * POSTER_STAMP.size, h: 64 * POSTER_STAMP.size }
const cellW = view === 'stamps' ? sz.w * k + 40 : EW + gap
const cellH = view === 'stamps' ? sz.h * k + 56 : EH + gap + 18
const W = cols * cellW + gap
const H = Math.ceil(list.length / cols) * cellH + gap
const el = document.getElementById('c')
el.width = Math.round(W * dpr)
el.height = Math.round(H * dpr)
el.style.width = `${W}px`
el.style.height = `${H}px`
const surface = CK.MakeWebGLCanvasSurface(el)
setRasterSurface((w, h) => env.gpuSurface(surface, w, h))
const c = env.wrapCanvas(surface.getCanvas())
c.save()
c.scale(dpr, dpr)
c.drawColor(Skia.Color(view === 'stamps' ? '#8C7A63' : '#0B0B0C'))

function label(text, x, y, w, color) {
  const b = Skia.ParagraphBuilder.Make({ textAlign: 2, maxLines: 1 }, kit.provider)
  b.pushStyle({ fontFamilies: ['ls-inter'], fontSize: 11, color: Skia.Color(color) })
  b.addText(text)
  b.pop()
  const p = b.build()
  p.layout(w)
  p.paint(c, x, y)
}
const paint = (u, kids) => {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setShader(material.makeShaderWithChildren(u, [kids.ink || clear, kids.decal || clear, white, kids.emboss || clear, kids.pen || clear]))
  return p
}

if (view === 'stamps') {
  const d = { ...resolve(DIRECTIONS.bond), stamp: { ...resolve(DIRECTIONS.bond).stamp, ...POSTER_STAMP } }
  list.forEach((mail, i) => {
    const x = gap + (i % cols) * cellW
    const y = gap + Math.floor(i / cols) * cellH
    const pad = Skia.XYWHRect(-6, -6, sz.w + 12, sz.h + 12)
    const under = Skia.PictureRecorder()
    const uc = under.beginRecording(pad)
    const ink = Skia.PictureRecorder()
    const placed = drawStamp(Skia, lib, uc, ink.beginRecording(pad), mail, d, 0, 0)
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    c.drawPicture(under.finishRecordingAsPicture())
    const st = stampShader(Skia, lib, d, placed.stamp, dpr * k)
    if (st) {
      const p = Skia.Paint()
      p.setShader(st)
      c.drawRect(pad, p)
    }
    c.restore()
    label(mail.id, x - 20, y + sz.h * k + 12, sz.w * k + 40, '#F3EEE6')
  })
} else {
  const looks = mixLooks(MAIL.map((m) => m.id))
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
    const seed0 = 0.37 * MAIL.indexOf(m) + 0.5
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
    const x = gap + (i % cols) * cellW
    const y = gap + Math.floor(i / cols) * cellH
    c.save()
    c.translate(x, y)
    drawEnvelopeFront(Skia, c, shapes, d, EW, EH, { paper, letter: e.opacity < 0.97 ? letter : null })
    c.restore()
    label(`${m.id} · ${look.key}`, x, y + EH + 3, EW, '#8A8A8A')
  })
}
c.restore()
surface.flush()
window.__stampsDone = { w: W, h: H }
