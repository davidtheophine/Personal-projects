// The stamps, live: David's saved art stamps (src/look/stampDesigns.js, from the Stamp Lab), printed
// by the app's own print shader (src/look/artPrint.js ART_SKSL) into their own paper by the paper
// shader, on the app's own CanvasKit. The glue is the Stamp Lab's drawPrinted
// (studio/src/lab/render.js), copied: the design recorded at the pixels it lands on (lib.pxPerPt),
// so every screen is drawn at its true size and fades to the tone it makes when it's too fine to see.
import { MAIL } from '@app/src/data/mail.js'
import { DIRECTIONS, resolve } from '@app/src/look/direction.js'
import { POSTER_STAMP } from '@app/src/look/looks.js'
import { ART_PROCESSES, ART_SKSL, compileArtPrint } from '@app/src/look/artPrint.js'
import { compileMaterial } from '@app/src/look/material.js'
import { setRasterSurface, stampShader } from '@app/src/look/layers.js'
import { drawStamp, stampSizeFor } from '@app/src/look/stamps.js'
import { artStampPaper, inksFor } from '@app/src/look/posterArtworks.js'
import { artwork, creditLine } from '@app/src/look/art/library.js'
import { ClipOp } from '@app/src/look/enums.js'
import DESIGNS from '@app/src/look/stampDesigns.js'
import { live, seg, slider, whenNear } from '../lab.js'
import { fonts, surfaceFor } from '../skia.js'
/* global Kit */

// the six stamps' works only (assets/art holds every work the app's stamps print)
const artUrls = import.meta.glob('../../../assets/art/{met-765654,aic-14655,met-243823,cma-1958.21,cma-1974.39,met-54155}.jpg', { query: '?url', import: 'default' })
const byId = Object.fromEntries(MAIL.map((m) => [m.id, m]))
const GROUNDS = { light: null, kraft: '#B98B5D', black: '#141414' }
const FRAME_INDEX = { gallery: 0, full: 1, place: 3, clean: 4 }

// how a poster design is printed (the Stamp Lab's stampOf): its own print, finish, stock,
// postmark and turn over the app's; an art stamp on its own paper
const OWN = ['print', 'finish', 'stock', 'postmark', 'rotation']
function stampOf(design) {
  const st = { ...resolve(DIRECTIONS.bond).stamp, ...POSTER_STAMP, poster: design }
  for (const k of OWN) if (design && design[k] !== undefined && design[k] !== null) st[k] = design[k]
  if (design && design.motif === 'artwork') Object.assign(st, artStampPaper(design))
  return st
}

// the Stamp Lab's drawPrinted: the stamp printed into its own paper, its postmark struck over it,
// its top-left at (sx, sy), k units to the pt, for `dpr` device pixels to the unit
function drawPrinted(Skia, lib, c, mail, design, sx, sy, k, dpr) {
  const d = { ...resolve(DIRECTIONS.bond), stamp: stampOf(design) }
  const { w, h } = stampSizeFor(mail, d.stamp, d.stamp.size)
  const pad = Skia.XYWHRect(-6, -6, w + 12, h + 12)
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
  return { w, h }
}

export function mountPrint(fig) {
  const view = fig.querySelector('.view')
  const canvas = view.querySelector('canvas')
  const readout = fig.querySelector('[data-readout]')
  const credit = fig.querySelector('[data-credit]')
  const pre = fig.querySelector('.codewrap pre')
  // the print shader, every line of it, each process's lines tagged with its name
  const lines = ART_SKSL.trim().split('\n')
  const heads = [['gravure', '// --- gravure'], ['offset', '// --- offset'], ['screen', '// --- screenprint'], ['riso', '// --- riso'], ['duotone', '// --- duotone'], ['engraved', '// --- engraved']]
  const at = heads.map(([k, m]) => [k, lines.findIndex((l) => l.includes(m))])
  const tagged = lines.map((l, i) => {
    // each line belongs to the process section it's in (from its header to the next one)
    const sec = at.filter(([, a]) => a >= 0 && a <= i).pop()
    const tags = sec ? (sec[0] === 'gravure' ? ['gravure', 'oneink'] : [sec[0]]) : []
    if (/vis\(|pxpt/.test(l)) tags.push('vis')
    return tags.length ? `${l}${/\/\/.*$/.test(l) ? '' : ' //'} ${tags.map((t) => '@' + t).join(' ')}` : l
  })
  if (pre) Kit.renderCode(pre, tagged.join('\n'))

  const st = { mail: 'amara', process: 'saved', frame: 'saved', text: 'saved', zoom: 0.35, ground: 'light' }
  seg(fig.querySelector('[data-k=stamp]'), (v) => {
    st.mail = v
    st.process = 'saved'
    st.frame = 'saved'
    fig.querySelector('[data-k=process]') && procSeg.set('saved', true)
    frameSeg.set('saved', true)
    load()
  })
  const procSeg = seg(fig.querySelector('[data-k=process]'), (v) => {
    st.process = v
    light()
    draw()
  })
  const frameSeg = seg(fig.querySelector('[data-k=frame]'), (v) => ((st.frame = v), draw()))
  seg(fig.querySelector('[data-k=ground]'), (v) => ((st.ground = v), draw()))
  slider(fig.querySelector('[data-k=zoom]'), (v) => {
    st.zoom = v
    if (pre) Kit.highlight(pre, ['vis'])
    draw()
  }, () => '')

  const light = () => {
    const p = processOf()
    if (pre) Kit.highlight(pre, [ART_PROCESSES[p]])
  }
  const saved = () => DESIGNS[st.mail]
  const processOf = () => (st.process === 'saved' ? saved().params?.process ?? 0 : Number(st.process))
  // the design as it'll print: his, or reprinted in another process with that process's inks
  const design = () => {
    const d0 = saved()
    const a = artwork(d0.art)
    let d = d0
    if (st.process !== 'saved' && Number(st.process) !== (d0.params?.process ?? 0)) {
      const p = Number(st.process)
      d = { ...d0, params: { ...d0.params, process: p, cell: p === 5 ? 0.5 : 0.45 }, palette: inksFor(p, a, d0.palette || {}) }
    }
    if (st.frame !== 'saved') d = { ...d, params: { ...d.params, frame: FRAME_INDEX[st.frame] }, backing: st.frame === 'gallery' ? 'band' : 'soft' }
    return d
  }

  let env = null
  let lib = null
  const images = {}
  async function image(id) {
    if (images[id]) return images[id]
    const load = artUrls[`../../../assets/art/${id}.jpg`]
    if (!load) return null
    const bytes = new Uint8Array(await (await fetch(await load())).arrayBuffer())
    images[id] = env.Skia.Image.MakeImageFromEncoded(env.Skia.Data.fromBytes(bytes))
    return images[id]
  }
  async function load() {
    if (!env) return
    const id = saved().art
    lib.art[id] = await image(id)
    const a = artwork(id)
    if (credit && a) credit.textContent = `${creditLine(a)} · ${a.museum || ''}`.replace(/ · $/, '')
    light()
    draw()
  }

  function draw() {
    if (!env || !lib.art[saved().art]) return
    const { Skia } = env
    const mail = byId[st.mail]
    const d = design()
    env.draw((c, vw, vh, dpr) => {
      c.clear(Skia.Color([0, 0, 0, 0]))
      const g = GROUNDS[st.ground]
      if (g) {
        const p = Skia.Paint()
        p.setColor(Skia.Color(g))
        c.drawRect(Skia.XYWHRect(0, 0, vw, vh), p)
      }
      setRasterSurface((w, h) => env.offscreen(w, h))
      const s = stampSizeFor(mail, stampOf(d), 1)
      // the loupe: from the stamp at about its real size on a phone (2.7 px a pt, the board's
      // scale) to a loupe far past the Stamp Lab's stage (10)
      const fitK = Math.min((vh - 48) / s.h, (vw - 48) / s.w)
      const k = 2.7 * Math.pow(Math.max(1, (fitK * 2.4) / 2.7), st.zoom)
      const sx = (vw - s.w * k) / 2
      const sy = (vh - s.h * k) / 2
      c.save()
      c.clipRect(Skia.XYWHRect(0, 0, vw, vh), ClipOp.Intersect, true)
      drawPrinted(Skia, lib, c, mail, d, sx, sy, k, dpr)
      c.restore()
      const px = k * dpr
      const seen = k < 4 ? 'about its size on a phone' : k < fitK * 1.05 ? 'as the Stamp Lab shows it' : 'through a loupe'
      readout.textContent = `${ART_PROCESSES[processOf()].replace('oneink', 'one ink')} · ${px.toFixed(1)} device px a pt · ${seen}`
    })
  }

  whenNear(fig, async () => {
    try {
      env = await surfaceFor(canvas)
      const kit = await fonts(['instrumentserif', 'fraunces', 'librecaslontext', 'spacegrotesk'])
      const { Skia } = env
      lib = { kit, material: compileMaterial(Skia), images: {}, art: {}, artEffect: compileArtPrint(Skia), pxPerPt: 4 }
      await load()
      live(view)
      new ResizeObserver(() => env.resize() && draw()).observe(canvas)
    } catch (err) {
      console.error('[print]', err)
      view.dataset.error = String(err)
    }
  })
}
