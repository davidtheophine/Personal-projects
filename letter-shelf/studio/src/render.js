// The studio's picture: a little shelf (the card in focus and two either side, turned exactly
// as the app turns them), the open letter, the card flat, and its stamp up close. All through
// the look module and the app's own shelf maths.

import { MAIL } from '@app/src/data/mail.js'
import { LETTER, PAPER, SHELF, TUNING } from '@app/src/config.js'
import { cascadeEye, phoneShelf, shelfPose } from '@app/src/lib/shelf.js'
import { facesViewer, mapPoint, pieceMatrix, pieceMatrixY, pieceW, planeMatrix } from '@app/src/lib/homography.js'
import { brightness, paintOrder } from '@app/src/lib/fold.js'
import { readingShade } from '@app/src/lib/scrollFold.js'
import { PANEL as SHEET_PANEL, layoutSheetView, sheetShade } from '@app/src/lib/sheetFold.js'
import { sheetCyclePose, sheetInPocket, sheetLayout, sheetOpens } from '@app/src/lib/sheetMotion.js'
import { textStyle } from '@app/src/look/fonts.js'
import { materialValues, resolve } from '@app/src/look/direction.js'
import { SLOT, packMaterial, withSlots } from '@app/src/look/material.js'
import { INK_SPREAD, PRINT_SPREAD, decalShader, inkTint, recordFace, rasterize, layerShader, stampShader } from '@app/src/look/layers.js'
import { recordLetterPages, recordLetterSheet } from '@app/src/look/typeset.js'
import { drawStamp, stampSize } from '@app/src/look/stamps.js'
import {
  ENVELOPE,
  ENVELOPE_CORNER,
  drawEnvelopeBack,
  drawEnvelopeFlap,
  drawEnvelopeFlapInside,
  drawEnvelopeFlapShadow,
  drawEnvelopeFront,
  drawEnvelopeInner,
  drawEnvelopePocket,
  envelopeValues,
  flapTip,
  letterInPocket,
  recordEnvelopeBack,
  resolveEnvelope,
} from '@app/src/look/envelope.js'

export const W = 350
export const L = 480
export const H = L / 3

// Where each part sits, in layout points (scaled to fit the window): the letters view ...
export const LAYOUT = {
  width: 1240,
  height: 600,
  shelf: { x: 0, y: 0, w: 430, h: 600 },
  letter: { x: 470, y: 60 },
  card: { x: 870, y: 60 },
  stamp: { x: 870, y: 260, w: W, h: 300, zoom: 3 },
}
// ... and the envelopes view: the shelf, the letter open, the envelope's front and back, the
// flap up close and the envelope opening.
export const ENV_LAYOUT = {
  width: 1640,
  height: 640,
  shelf: { x: 0, y: 0, w: 430, h: 600 },
  letter: { x: 470, y: 60 },
  front: { x: 860, y: 60 },
  back: { x: 860, y: 300 },
  open: { x: 1260, y: 170 },
  press: { x: 1260, y: 410, w: 360, h: 210, zoom: 2.6 },
}

// The phone the open and close plays on: an iPhone 17 Pro's screen, laid out as the app lays
// out its own (App.js: the shelf's room runs from under the header to above the home bar).
// the phone: the envelope in focus in the very middle of its screen (the shelves balanced about it)
export const PHONE = { w: 402, h: 874, radius: 55, insetTop: 62, topLimit: 106, bottomLimit: 824, cy: 437 }

// The letter read as a sheet (lib/sheetMotion.js): it's typeset at least as long as the screen
// (so it always reaches the foot) with paper enough below its last line to clear the home bar.
const SHEET_TYPE = { minPanels: 2, endPad: 60 }
// the tallest a layer's texture may be, in device pixels (what any GPU takes)
const MAX_TEXTURE = 8192
// The sheet's handle: a short groove pressed into the paper at its top, faintly pencilled, where
// you'd take hold of it to put it away (the paper's own, not a control laid over it).
const HANDLE = { w: 36, h: 4.4, y: 10, depth: -1.1 }
// Captions under the shelved envelopes: who it's from and what about, floating a line below
// each; the shelves spread to make room for them.
// Only the nearest `near` either side have one: further out, the stack closes up to the plain gap.
const CAPTION = { size: 12.5, gap: 66, space: 24, below: 7, turn: 6, near: 3 }
export const CAPTION_DEFAULTS = CAPTION
// pt an envelope is thick, its letter folded inside: the band of edge you see as it turns (thin,
// and rounded: its edges are folds, the paper turning round the letter like a tube)
const THICK = 3

// Each view on its own, in layout points: what a single-view toggle fits to the window.
export const VIEWS = {
  letter: {
    all: { label: 'All', w: LAYOUT.width, h: LAYOUT.height },
    shelf: { label: 'Shelf', x: 0, y: 0, w: 430, h: 600, max: 1.5 },
    letter: { label: 'Open letter', x: 470, y: 60, w: 2 * W + 28, h: L, max: 1.5 },
    card: { label: 'Card', x: 870, y: 60, w: W, h: H, max: 2.4 },
    stamp: { label: 'Stamp', x: 870, y: 260, w: W, h: 300, max: 2.2 },
    // a long letter read on the phone: not part of All either
    read: { label: 'Reading', x: 0, y: 0, w: PHONE.w, h: PHONE.h, max: 1.1, side: 320 },
  },
  envelope: {
    all: { label: 'All', w: ENV_LAYOUT.width, h: ENV_LAYOUT.height },
    // the shelf played by hand on its own phone (not part of All, which shows the desk's)
    shelf: { label: 'Shelf', x: 0, y: 0, w: PHONE.w, h: PHONE.h, max: 1.1, side: 320 },
    front: { label: 'Front', x: 860, y: 60, w: ENVELOPE.w, h: ENVELOPE.h, max: 2.6 },
    back: { label: 'Back', x: 860, y: 300, w: ENVELOPE.w, h: ENVELOPE.h, max: 2.6 },
    press: { label: 'Flap', x: 1260, y: 410, w: 360, h: 210, max: 2 },
    open: { label: 'Opening', x: 1260, y: 60, w: ENVELOPE.w, h: 282, max: 2.1 },
    letter: { label: 'Letter', x: 470, y: 60, w: 2 * W + 28, h: L, max: 1.5 },
    // the motion: not part of All, it plays on its own phone
    motion: { label: 'Open & close', x: 0, y: 0, w: PHONE.w, h: PHONE.h, max: 1.1, side: 320 },
    read: { label: 'Reading', x: 0, y: 0, w: PHONE.w, h: PHONE.h, max: 1.1, side: 320 },
  },
}

const DEG = Math.PI / 180
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
// the light on an envelope turning about its vertical middle (side 1: its front)
function turnShade(side, psi, t) {
  const lz = Math.cos(t.letterLight * DEG)
  const flat = t.ambient + (1 - t.ambient) * lz
  return Math.min(1, (t.ambient + (1 - t.ambient) * Math.max(0, side * Math.cos(psi)) * lz) / flat)
}

// back to front: the top shelf far to near; the bottom shelf (arranged like the top, each
// lower card in front) near to far; the card in focus last
const SHELF_ORDER = SHELF.bottomLikeTop ? [-2, -1, 1, 2, 0] : [-2, 2, -1, 1, 0]

// What each kind of layer is drawn from. Anything else — the paper, its finish, an envelope's
// stock and colour, how the ink is pressed — is the shader's, so those dials change nothing
// that has to be drawn again and respond at once.
const TYPE_KEYS = ['face', 'body', 'hand', 'ink', 'scale', 'weight', 'tracking']
const pickKeys = (o, ks) => ks.map((k) => (o ? o[k] : undefined))
const faceKey = (d) => JSON.stringify([d.layout, pickKeys(d.type, TYPE_KEYS), d.stamp, d.light])
const letterKey = (d) => JSON.stringify([pickKeys(d.type, [...TYPE_KEYS, 'letterhead', 'greeting', 'subjectLine', 'notes', 'noteInk', 'ink2']), d.stamp?.palette, d.stamp?.colorA])
const envKey = (d) => {
  const e = resolveEnvelope(d)
  return JSON.stringify([d.layout, pickKeys(d.type, TYPE_KEYS), d.stamp, d.light, e.flap, e.monogram, e.relief, e.trim, e.trimWidth, e.backPrint, e.postmarks, e.ink, e.foil])
}

// Rasterized layers, kept by how much memory their pixels take: the least recently used go
// first, and are freed there and then. (CanvasKit otherwise frees only when the garbage
// collector runs, which can be long after the WebAssembly heap has filled — that's what made
// parts stop loading.) Nothing used in the frame being drawn is ever evicted from under it.
function makeCache(budget) {
  const map = new Map()
  let bytes = 0
  let frame = 0
  const free = (e) => {
    for (const o of e.owned) o?.dispose?.()
  }
  return {
    get(k) {
      const e = map.get(k)
      if (!e) return null
      map.delete(k)
      map.set(k, e)
      e.used = frame
      return e.value
    },
    set(k, value, size, owned) {
      const old = map.get(k)
      if (old) {
        map.delete(k)
        bytes -= old.size
        free(old)
      }
      map.set(k, { value, size, owned, used: frame })
      bytes += size
      // past the budget, the least recently used go — but never what the last frames drew (the
      // working set stays, even over budget, so a busy view never evicts what it's about to draw)
      for (const [ok, oe] of map) {
        if (bytes <= budget) break
        if (oe.used >= frame - 2) continue
        map.delete(ok)
        bytes -= oe.size
        free(oe)
      }
    },
    nextFrame() {
      frame++
    },
    // everything, freed (a new GPU context can't draw the old one's textures)
    clear() {
      for (const e of map.values()) free(e)
      map.clear()
      bytes = 0
    },
    get bytes() {
      return bytes
    },
    get size() {
      return map.size
    },
  }
}

// Layers are drawn at a device-pixel ratio rounded up to a half step, so a small change of
// scale (a resize, another view) reuses what's drawn instead of drawing it all again.
// Past 6× a close-up is magnifying a corner of the card; drawing the whole card finer than that
// only costs memory (a flap close-up in a large view asked for 10×, 136 MB a card).
const MAX_DPR = 6
const stepDpr = (x) => Math.min(MAX_DPR, Math.max(1, Math.ceil(x * 2 - 1e-6) / 2))

export function makeRenderer(env, opts = {}) {
  const { Skia, material } = env
  // Layers are GPU textures in the studio canvas's own WebGL context, which Chrome gives only so
  // much: past it, draws fail silently (whole runs of envelopes went missing at 2×). So the cache
  // is kept to what a view draws, not everything it ever drew.
  const cache = makeCache((opts.cacheMB ?? 80) * 1e6)
  const white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))
  const empty = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
  // A frame's budget for drawing layers it doesn't have yet. Past it, cards that can wait (the
  // shelf's) wait for the next frame, so a pick never freezes the studio; `pending` asks for it.
  const budgetMs = opts.budgetMs ?? 12
  let spent = 0
  let pending = false
  const build = (force, fn) => {
    if (!force && spent > budgetMs) {
      pending = true
      return null
    }
    const t0 = performance.now()
    const v = fn()
    spent += performance.now() - t0
    return v
  }
  // an image as a shader, the image's own handle freed (the shader keeps it) and the shader owned
  const owned = () => {
    const list = []
    list.bytes = 0
    // mipmapped, and sharp (for a piece seen edge-on, which the shader reads in taps down it)
    list.shade2 = (image, dpr) => {
      if (!image) return [null, null]
      const a = layerShader(Skia, image, dpr, true)
      const b = layerShader(Skia, image, dpr, false)
      list.bytes += image.width() * image.height() * 4
      image.dispose?.()
      list.push(a, b)
      return [a, b]
    }
    list.shade = (image, dpr, mip = true) => {
      if (!image) return null
      const sh = layerShader(Skia, image, dpr, mip)
      list.bytes += image.width() * image.height() * 4
      image.dispose?.()
      list.push(sh)
      return sh
    }
    list.keep = (shader, bytes) => {
      if (shader) list.push(shader)
      list.bytes += bytes
      return shader
    }
    return list
  }

  function layers(mail, d, dpr0, images, force = true) {
    const dpr = stepDpr(dpr0)
    const k = `${mail.id}|${faceKey(d)}|${dpr}|${images[mail.id] ? 1 : 0}`
    const hit = cache.get(k)
    if (hit) return hit
    return build(force, () => {
      const lib = { kit: env.kit, portraitEffect: env.portraitEffect, images, material }
      const face = recordFace(Skia, lib, mail, d, W, H)
      const own = owned()
      const v = {
        ink: own.shade(rasterize(Skia, face.ink, W, H, dpr, INK_SPREAD), dpr),
        decal: own.keep(decalShader(Skia, lib, face, W, H, dpr), W * H * dpr * dpr * 6),
      }
      cache.set(k, v, own.bytes, own)
      return v
    })
  }
  function letterLayer(mail, d, dpr0) {
    const dpr = stepDpr(dpr0)
    const k = `letter|${mail.id}|${letterKey(d)}|${dpr}`
    const hit = cache.get(k)
    if (hit) return hit
    const lib = { kit: env.kit, portraitEffect: env.portraitEffect, images: {}, material }
    const own = owned()
    // every page, its print and its pen; page one's are the letter's own .ink and .pen
    const { pages } = recordLetterPages(Skia, lib, mail, d, W, L)
    const v = {
      pages: pages.map((pg) => ({
        ink: own.shade(rasterize(Skia, pg.ink, W, L, dpr, INK_SPREAD), dpr, false),
        pen: own.shade(rasterize(Skia, pg.pen, W, L, dpr, INK_SPREAD), dpr, false),
      })),
    }
    v.ink = v.pages[0].ink
    v.pen = v.pages[0].pen
    cache.set(k, v, own.bytes, own)
    return v
  }

  // The letter as one long sheet, for reading on the phone: as tall as it needs, in whole panels.
  // Very tall sheets are drawn a little coarser, to stay within a texture's size.
  const sheetHeights = new Map()
  function letterSheetLayer(mail, d, dpr0) {
    const id = `${mail.id}|${letterKey(d)}`
    const fitDpr = (h) => Math.max(1, Math.min(stepDpr(dpr0), Math.floor((MAX_TEXTURE / h) * 2) / 2))
    const known = sheetHeights.get(id)
    if (known) {
      const hit = cache.get(`sheet|${id}|${fitDpr(known)}`)
      if (hit) return hit
    }
    const lib = { kit: env.kit, portraitEffect: env.portraitEffect, images: {}, material }
    const rec = recordLetterSheet(Skia, lib, mail, d, W, SHEET_PANEL, SHEET_TYPE)
    sheetHeights.set(id, rec.height)
    const dpr = fitDpr(rec.height)
    const k = `sheet|${id}|${dpr}`
    let v = cache.get(k)
    if (!v) {
      const own = owned()
      const handle = Skia.RRectXY(Skia.XYWHRect((W - HANDLE.w) / 2, HANDLE.y, HANDLE.w, HANDLE.h), HANDLE.h / 2, HANDLE.h / 2)
      // the pencil in the groove: the pen layer's (never pressed or foiled, whatever the print)
      const penRec = Skia.PictureRecorder()
      const pc = penRec.beginRecording(Skia.XYWHRect(0, 0, W, rec.height))
      pc.drawPicture(rec.pen)
      const tint = Skia.Paint()
      tint.setAntiAlias(true)
      tint.setColor(Skia.Color(inkTint(/^#[0-9a-f]{6}$/i.test(d.type.ink || '') ? d.type.ink : '#151515', 0.2)))
      pc.drawRRect(handle, tint)
      const pen = penRec.finishRecordingAsPicture()
      // and the groove itself, a height for the paper's relief
      const grooveRec = Skia.PictureRecorder()
      const gc = grooveRec.beginRecording(Skia.XYWHRect(0, 0, W, 30))
      const solid = Skia.Paint()
      solid.setAntiAlias(true)
      solid.setColor(Skia.Color([1, 1, 1, 1]))
      gc.drawRRect(handle, solid)
      v = {
        height: rec.height,
        contentEnd: rec.contentEnd,
        ink: own.shade(rasterize(Skia, rec.ink, W, rec.height, dpr, PRINT_SPREAD), dpr),
        pen: own.shade(rasterize(Skia, pen, W, rec.height, dpr, PRINT_SPREAD), dpr),
        handle: own.shade(rasterize(Skia, grooveRec.finishRecordingAsPicture(), W, 30, Math.max(2, dpr), 0.55), Math.max(2, dpr)),
      }
      pen.dispose?.()
      cache.set(k, v, own.bytes, own)
    }
    rec.ink.dispose?.()
    rec.pen.dispose?.()
    return v
  }

  // The letter open: on its own, its pages side by side; among the other views, page one with
  // the rest stacked behind it, their edges showing, as a letter of several pages lies.
  const PAGE_GAP = 28
  function drawOpenLetter(c, base, lt, x, y, seed, tilt, spread) {
    const n = lt.pages.length
    if (spread) {
      // two pages fill the view; three or more share it, a little smaller
      const room = 2 * W + PAGE_GAP
      const k = Math.min(1, room / (n * W + (n - 1) * PAGE_GAP))
      const x0 = x + (room - k * (n * W + (n - 1) * PAGE_GAP)) / 2
      const y0 = y + ((1 - k) * L) / 2
      lt.pages.forEach((pg, i) => {
        c.save()
        c.translate(x0 + i * k * (W + PAGE_GAP), y0)
        c.scale(k, k)
        c.drawRect(Skia.XYWHRect(0, 0, W, L), paper(base, pg, { sheetScale: 1, sheetOffset: 0, seed: seed + 0.29 * i, shade: 1, tilt }))
        c.restore()
      })
      return
    }
    for (let i = Math.min(n, 3) - 1; i >= 0; i--) {
      c.save()
      c.translate(x + 5 * i, y + 5 * i)
      c.drawRect(Skia.XYWHRect(0, 0, W, L), paper(base, i === 0 ? lt.pages[0] : {}, { sheetScale: 1, sheetOffset: 0, seed: seed + 0.29 * i, shade: 1 - 0.06 * i, tilt }))
      c.restore()
    }
  }
  // What a frame makes for itself (paints, shaders, gradients), freed once it's on screen: a
  // frame's shaders hold the cached layers they draw, and would keep even evicted ones alive
  // until the garbage collector ran.
  const trash = []
  const temp = (o) => {
    trash.push(o)
    return o
  }
  function paper(base, ly, o) {
    const p = temp(Skia.Paint())
    p.setAntiAlias(true)
    const u = withSlots(base, o.sheetScale, o.sheetOffset, o.seed, o.shade, o.tilt)
    u[SLOT.aniso] = o.aniso || 0
    p.setShader(temp(material.makeShaderWithChildren(u, [ly.ink || empty, ly.decal || empty, ly.geom || white, ly.emboss || empty, ly.pen || empty])))
    return p
  }

  // --- envelopes ---------------------------------------------------------------------------
  const EW = ENVELOPE.w
  const EH = ENVELOPE.h
  function envelopeLayers(mail, d, dpr0, images, force = true) {
    const dpr = stepDpr(dpr0)
    const k = `env|${mail.id}|${envKey(d)}|${dpr}|${images[mail.id] ? 1 : 0}`
    const hit = cache.get(k)
    if (hit) return hit
    return build(force, () => {
      const lib = { kit: env.kit, portraitEffect: env.portraitEffect, images, material }
      const e = resolveEnvelope(d)
      // the envelope prints its address in its own ink and process (envelope.js)
      const faceDir = { ...d, layout: d.layout === 'minimal' ? 'envelope' : d.layout, type: { ...d.type, ink: e.ink || d.type.ink, foil: e.foil || d.type.foil } }
      const face = recordFace(Skia, lib, mail, faceDir, EW, EH)
      const back = recordEnvelopeBack(Skia, lib, mail, d, EW, EH)
      const own = owned()
      const v = {
        ...(() => {
          const [faceInk, faceInkSharp] = own.shade2(rasterize(Skia, face.ink, EW, EH, dpr, PRINT_SPREAD), dpr)
          return { faceInk, faceInkSharp }
        })(),
        faceDecal: own.keep(decalShader(Skia, lib, face, EW, EH, dpr), EW * EH * dpr * dpr * 6),
        backInk: own.shade(rasterize(Skia, back.ink, EW, EH, dpr, INK_SPREAD), dpr),
        pocketInk: own.shade(rasterize(Skia, back.pocketInk, EW, EH, dpr, INK_SPREAD), dpr),
        backEmboss: own.shade(rasterize(Skia, back.emboss, EW, EH, dpr), dpr),
        shapes: back.shapes,
      }
      cache.set(k, v, own.bytes, own)
      return v
    })
  }
  function envPaper(bases, ly, seed0, tilt, shade = 1, aniso = 0) {
    return (layer, seed) => {
      const kids =
        layer === 'face'
          ? { ink: aniso > 0.4 && ly.faceInkSharp ? ly.faceInkSharp : ly.faceInk, decal: ly.faceDecal }
          : layer === 'top'
            ? { ink: ly.backInk, emboss: ly.backEmboss }
            : layer === 'side' || layer === 'bottom'
              ? { ink: ly.pocketInk }
              : {}
      return paper(layer === 'liner' ? bases.liner : layer === 'face' ? bases.face : bases.back, kids, { sheetScale: 1, sheetOffset: 0, seed: seed0 + seed, shade, tilt, aniso })
    }
  }

  // How much of a piece (pt, down it) one device pixel spans beyond the raster's own pixel: 0
  // seen square on, more the more edge-on it's turned.
  function spanDown(m, h, dpr) {
    const a = mapPoint(m, EW / 2, 0)
    const b = mapPoint(m, EW / 2, h)
    const seenPx = Math.max(0.5, Math.abs(b.y - a.y) * dpr)
    return Math.max(0, h / seenPx - 1 / stepDpr(dpr))
  }

  // --- an envelope's thickness ---------------------------------------------------------------
  // An envelope with its letter inside is a few points thick, its edges a band of the same stock
  // (the paper turning round, a shade where the letter lies between its layers) that shows as it
  // turns. Each is lit as it faces the light, so as an envelope turns its edges brighten and fade.
  function edgePaint(d, ebase, seed, shade) {
    const b = ebase.edge || (ebase.edge = (() => {
      const u = ebase.face.slice()
      u[SLOT.pillow] = 0
      u[SLOT.reliefDepth] = 0
      return u
    })())
    return paper(b, {}, { sheetScale: 1, sheetOffset: 0, seed, shade, tilt: 0 })
  }
  // An edge is a fold: the paper turning round from the front to the back, rounded like a tube
  // over the letter inside. So it's lit across like a cylinder (fullest in its middle, rolling
  // into shade toward both rims) with no hard line anywhere, and its ends round off into the
  // envelope's corners.
  const EDGE_ROLL = [
    [0, 0, 0, 0.2],
    [0, 0, 0, 0.04],
    [1, 1, 1, 0.07],
    [0, 0, 0, 0.03],
    [0, 0, 0, 0.24],
  ]
  function drawEdgeStrip(c, m, w, paint) {
    c.save()
    c.concat(m)
    const rr = Skia.RRectXY(Skia.XYWHRect(0, 0, w, THICK), Math.min(ENVELOPE_CORNER, w / 2), THICK / 2)
    c.drawRRect(rr, paint)
    const roll = temp(Skia.Paint())
    roll.setAntiAlias(true)
    roll.setShader(temp(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: THICK }, EDGE_ROLL.map((v) => Skia.Color(v)), [0, 0.28, 0.48, 0.7, 1], 0)))
    c.drawRRect(rr, roll)
    c.restore()
  }
  // a shelved card's edges: the strip back from its top (at the hinge) or its foot, whichever
  // the eye can see. The face is a piece from (y0, z0) along heading theta; back from it is
  // straight through it, heading theta − 90°.
  function drawCardEdges(c, d, ebase, seed, x0, pose, eyeX, P, light, dim) {
    const th = pose.theta
    const phi = Math.atan2(-Math.cos(th), Math.sin(th))
    for (const [v, side] of [[0, -1], [EH, 1]]) {
      const y = pose.y0 + v * Math.cos(th)
      const z = pose.z0 + v * Math.sin(th)
      const m = pieceMatrix(x0, y, z, phi, 0, eyeX, pose.eyeY, P)
      // the strip's front looks along the card, down it: the foot's outside, the top's inside
      if (facesViewer(m, 0) !== side > 0) continue
      const shade = brightness(th + (side > 0 ? -1 : 1) * (Math.PI / 2), 1, light) * dim
      drawEdgeStrip(c, side > 0 ? m : m, EW, edgePaint(d, ebase, seed, shade))
    }
  }
  // the envelope turning about its vertical middle (its front's u axis (cos ψ, 0, sin ψ)), or
  // dropping: its side edges as it turns, its top as it falls below the eye
  function drawTurningEdges(c, d, ebase, seed, x0, top, z, psi, eyeX, eyeY, P, light) {
    const cs = Math.cos(psi)
    const sn = Math.sin(psi)
    const hw = EW / 2
    const cxe = x0 + hw
    const nf = [-sn, 0, cs] // the front's normal
    const back = [sn, 0, -cs] // straight back through it
    const half = THICK / 2
    const lz = Math.cos((light.tilt * Math.PI) / 180)
    const ly = -Math.sin((light.tilt * Math.PI) / 180)
    const lit = (n) => Math.min(1.05, (light.ambient + (1 - light.ambient) * Math.max(0, n[1] * ly + n[2] * lz)) / (light.ambient + (1 - light.ambient) * lz))
    const corner = (u, v) => [cxe + (u - hw) * cs + half * nf[0], top + v, z + (u - hw) * sn + half * nf[2]]
    const faces = [
      // [origin, along, across, length, outward normal]
      [corner(0, 0), back, [0, 1, 0], EH, [-cs, 0, -sn]],
      [corner(EW, 0), back, [0, 1, 0], EH, [cs, 0, sn]],
      [corner(0, 0), [cs, 0, sn], back, EW, [0, -1, 0]],
      [corner(0, EH), [cs, 0, sn], back, EW, [0, 1, 0]],
    ]
    for (const [o, a, b, len, n] of faces) {
      // seen from the eye at (eyeX, eyeY, P)?
      const toEye = [eyeX - o[0], eyeY - o[1], P - o[2]]
      if (n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] <= 0.5) continue
      // a strip `len` along one way, THICK the other: drawn as w × THICK in its own frame
      const along = len === EH ? b : a
      const thick = len === EH ? a : b
      const m = planeMatrix(o, along, thick, eyeX, eyeY, P)
      drawEdgeStrip(c, m, len, edgePaint(d, ebase, seed, lit(n)))
    }
  }
  const envBases = (d) => ({ face: packMaterial(envelopeValues(d, EW, EH, 'face')), back: packMaterial(envelopeValues(d, EW, EH, 'back')), liner: packMaterial(envelopeValues(d, EW, EH, 'liner')) })
  // the folded letter in the pocket: the letter's own paper, settled to the bottom
  const pocketLetter = (base, seed) => (cc) => {
    const lp = paper(base, {}, { sheetScale: -1, sheetOffset: L, seed, shade: 1, tilt: 0 })
    const at = letterInPocket(EW, EH, W, H)
    cc.save()
    cc.translate(at.x, at.y)
    cc.drawRect(Skia.XYWHRect(0, 0, W, H), lp)
    cc.restore()
  }
  function drawEnvelopeView(c, d, state, base) {
    const { dpr, images, mailId, time, wobble, tilt } = state
    const sway = (k) => (wobble ? 0.32 * Math.sin(time * 1.1 + k * 0.9) : 0) + tilt
    const ebase = envBases(d)
    const index = Math.max(0, MAIL.findIndex((m) => m.id === mailId))
    const at = (k) => MAIL[(index + k + MAIL.length) % MAIL.length]
    const letterInside = () => pocketLetter(base, 0.37 * index + 0.5)
    if (state.only === 'motion') {
      drawSheetMotion(c, d, state, base)
      return
    }
    if (state.only === 'read') {
      drawSheetMotion(c, d, state, base)
      return
    }
    if (state.only === 'shelf' && state.shelfPlay) {
      drawShelfPlay(c, d, state, base)
      return
    }
    const show = (k) => !state.only || state.only === 'all' || state.only === k
    // the shelf of envelopes, front up
    const S = ENV_LAYOUT.shelf
    const cx = S.x + S.w / 2
    const cy = S.y + S.h / 2
    const cap = !!state.captions
    const frame = { centre: cy, reach: EH / 2 + TUNING.space + (cap ? CAPTION.space : 0), vanish: 1 }
    const params = { angle: TUNING.angle + (cap ? CAPTION.turn : 0), depth: TUNING.depth, gap: TUNING.gap + (cap ? CAPTION.gap : 0), perspective: TUNING.perspective, visible: 2, roomTop: cy - frame.reach - 30, roomBottom: S.y + S.h - (cy + frame.reach) - 30, cascade: SHELF.bottomLikeTop }
    for (const k of show('shelf') ? SHELF_ORDER : []) {
      const pose = shelfPose(k, EH, frame, params)
      const m = pieceMatrix(cx - EW / 2, pose.y0, pose.z0, pose.theta, 0, cx, pose.eyeY, params.perspective)
      const mail = at(k)
      const ly = envelopeLayers(mail, d, dpr, images, k === 0)
      if (!ly) continue
      const deskLight = { tilt: TUNING.lightTilt, ambient: TUNING.ambient }
      const shade = brightness(pose.theta, 1, deskLight) * (1 - 0.045 * pose.place) * pose.opacity
      if (k !== 0) drawCardEdges(c, d, ebase, 0.37 * (index + k) + 0.21, cx - EW / 2, pose, cx, params.perspective, deskLight, (1 - 0.045 * pose.place) * pose.opacity)
      c.save()
      c.concat(m)
      drawEnvelopeFront(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(ebase, ly, 0.37 * (index + k), pose.theta + sway(k), shade, spanDown(m, EH, dpr)), letter: letterInside(mail, 1) })
      c.restore()
      if (cap) drawCaption(c, mail, m, pose.opacity * (1 - 0.045 * pose.place), -1e9)
    }
    const mail = at(0)
    const ly = envelopeLayers(mail, d, dpr, images)
    // the letter out of its envelope, open: its paper and its message
    if (show('letter')) {
      drawOpenLetter(c, base, letterLayer(mail, d, dpr), ENV_LAYOUT.letter.x, ENV_LAYOUT.letter.y, 0.37 * index, sway(4) * 0.5, state.only === 'letter')
    }
    // the back, flap closed
    if (show('back')) {
      c.save()
      c.translate(ENV_LAYOUT.back.x, ENV_LAYOUT.back.y)
      drawEnvelopeBack(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(ebase, ly, 0.37 * index, sway(1)), letter: letterInside(mail, 1), open: 0 })
      c.restore()
    }
    // the front, the address side
    if (show('front')) {
      c.save()
      c.translate(ENV_LAYOUT.front.x, ENV_LAYOUT.front.y)
      drawEnvelopeFront(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(ebase, ly, 0.37 * index, sway(2)), letter: letterInside(mail, 1) })
      c.restore()
    }
    // opening: the flap up, the letter slid straight up out of the pocket — never past the
    // envelope's sides, as a letter only leaves by the pocket's mouth
    const peek = resolveEnvelope(d).peek ?? 0.55
    if (show('open')) {
      c.save()
      c.translate(ENV_LAYOUT.open.x, ENV_LAYOUT.open.y)
      drawEnvelopeBack(Skia, c, ly.shapes, d, EW, EH, {
        paper: envPaper(ebase, ly, 0.37 * index, sway(3)),
        open: 1,
        letter: (cc) => {
          const at = letterInPocket(EW, EH, W, H)
          cc.save()
          cc.translate(at.x, at.y - peek * H * 1.05)
          cc.drawRect(Skia.XYWHRect(0, 0, W, H), paper(base, letterLayer(mail, d, dpr), { sheetScale: 1, sheetOffset: 0, seed: 0.37 * index, shade: 1, tilt: 0 }))
          cc.restore()
        },
      })
      c.restore()
    }
    if (!show('press')) return
    // the monogram, up close
    const Z = ENV_LAYOUT.press
    c.save()
    c.clipRect(Skia.XYWHRect(Z.x, Z.y, Z.w, Z.h), 1, true)
    c.translate(Z.x + Z.w / 2, Z.y + Z.h / 2)
    c.scale(Z.zoom, Z.zoom)
    c.translate(-EW / 2, -ly.shapes.tip * 0.52)
    const hi = envelopeLayers(mail, d, dpr * Z.zoom, images)
    drawEnvelopeBack(Skia, c, hi.shapes, d, EW, EH, { paper: envPaper(ebase, hi, 0.37 * index, sway(1)), letter: letterInside(mail, 1), open: 0 })
    c.restore()
  }

  // the phone: its edge, and the island
  function drawPhoneEdge(c) {
    const cx = PHONE.w / 2
    const screen = Skia.RRectXY(Skia.XYWHRect(0, 0, PHONE.w, PHONE.h), PHONE.radius, PHONE.radius)
    const edge = Skia.Paint()
    edge.setAntiAlias(true)
    edge.setStyle(1)
    edge.setStrokeWidth(1.5)
    edge.setColor(Skia.Color([1, 1, 1, 0.16]))
    c.drawRRect(screen, edge)
    const island = Skia.Paint()
    island.setAntiAlias(true)
    island.setColor(Skia.Color('#000000'))
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(cx - 63, 11, 126, 37), 18.5, 18.5), island)
  }

  // --- the open and close as a sheet (lib/sheetMotion.js, lib/sheetFold.js) ------------------
  // In the middle of the screen: the envelope turns over on its shelf and drops away, leaving
  // the letter there; it comes toward you and opens out from the middle like an accordion into a
  // sheet — one page that slides as a whole as you scroll. Pulled down from the top, it folds
  // back into the middle as the envelope rises to it, takes it, and turns back onto the shelf.
  // state.sheet: { pose(lay) } from the studio's own play, or { ms, reduce } for the loop.
  let sheetInfo = null
  const seenY = (y, z, P) => PHONE.cy + ((y - PHONE.cy) * P) / (P - z)
  function drawSheetMotion(c, d, state, base) {
    const { dpr, mailId } = state
    const sh = state.sheet || { ms: 0 }
    const index = Math.max(0, MAIL.findIndex((m) => m.id === mailId))
    const mail = MAIL[index]
    const P = LETTER.perspective
    const PW = PHONE.w
    const PH = PHONE.h
    const cy = PHONE.cy
    const lt = letterSheetLayer(mail, d, dpr)
    const lay = sheetLayout({ w: PW, h: PH, cy, P }, { w: EW, h: EH, tip: flapTip(resolveEnvelope(d).flap, EH) }, W, lt.height, lt.contentEnd)
    sheetInfo = { range: lay.range, height: lt.height, scale: lay.s, panels: lay.panels, top: 58 }
    const pose = sh.pose ? sh.pose(lay) : sheetCyclePose(sh.ms || 0, lay, !!sh.reduce)
    const screen = Skia.RRectXY(Skia.XYWHRect(0, 0, PW, PH), PHONE.radius, PHONE.radius)
    c.save()
    c.clipRRect(screen, 1, true)
    c.drawColor(Skia.Color('#0B0B0C'))
    const atRest = pose.turn < 1e-4 && Math.abs(pose.envTop - lay.restTop) < 0.01 && pose.fold >= 1 - 1e-6 && pose.envAlpha >= 1
    if (state.shelves !== false) drawPhoneShelves(c, d, state, base, { recede: pose.recede, focus: atRest, captions: state.captions, index })
    const at = { x0: (PW - W) / 2, ex: PW / 2, ey: cy, seed: 0.37 * index }
    const inPocket = !pose.reduced && sheetInPocket(lay, pose)
    const fade = (alpha, draw) => {
      if (alpha <= 0.003) return
      if (alpha >= 0.997) return draw()
      const p = temp(Skia.Paint())
      p.setAlphaf(alpha)
      c.saveLayer(p)
      draw()
      c.restore()
    }
    // on screen from the moment its open flap's tip is (the flap stands above its mouth)
    const envVisible = !atRest && seenY(pose.envTop - lay.tip * pose.flap, pose.envZ, P) < PH + 6
    if (envVisible) fade(pose.envAlpha, () => drawSheetEnvelope(c, d, state, base, lay, pose, lt, mail, index, at))
    // the letter, out of its envelope (at rest it's in it, drawn with the shelf)
    if (!atRest && !(inPocket && envVisible)) fade(pose.letterAlpha, () => drawSheetLetter(c, base, lt, lay, pose, at))
    c.restore()
    drawPhoneEdge(c)
  }

  // the envelope in focus, turning and travelling, with its letter between its layers
  function drawSheetEnvelope(c, d, state, base, lay, pose, lt, mail, index, at) {
    const { dpr, images } = state
    const T = TUNING
    const P = LETTER.perspective
    const cx = PHONE.w / 2
    const cy = PHONE.cy
    const x0 = (PHONE.w - EW) / 2
    const ly = envelopeLayers(mail, d, dpr, images)
    if (!ly) return
    const ebase = envBases(d)
    const seed0 = 0.37 * index
    const top = pose.envTop
    const z = pose.envZ
    const psi = Math.PI * pose.turn
    const inPocket = !pose.reduced && sheetInPocket(lay, pose)
    const turning = pose.turn < 0.999
    // its edges first, where they show: its sides as it turns, its top as it drops below the eye
    drawTurningEdges(c, d, ebase, seed0 + 0.21, x0, top, z, psi, cx, cy, P, { tilt: T.letterLight, ambient: T.ambient })
    if (psi <= Math.PI / 2) {
      // its front toward you: one piece, turning about its vertical middle
      const m = pieceMatrixY(x0, top, z, psi, EW, cx, cy, P)
      c.save()
      c.concat(m)
      drawEnvelopeFront(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(ebase, ly, seed0, 0, turnShade(1, psi, T)), letter: pocketLetter(base, seed0 + 0.5) })
      c.restore()
      return
    }
    // its back toward you: each layer on its own, the flap swinging on its fold as it turns
    const cs = Math.cos(psi)
    const sn = Math.sin(psi)
    const half = EW / 2
    const a = [-cs, 0, -sn]
    const b = [0, 1, 0]
    const n = [sn, 0, -cs]
    const o = [x0 + half + half * cs, top, z + half * sn]
    const mb = planeMatrix(o, a, b, cx, cy, P)
    const theta = Math.PI * pose.flap
    const bf = [Math.sin(theta) * n[0], Math.cos(theta), Math.sin(theta) * n[2]]
    const mf = planeMatrix([o[0] + 0.6 * n[0], o[1], o[2] + 0.6 * n[2]], a, bf, cx, cy, P)
    const outside = facesViewer(mf, 0)
    const shadeBack = turnShade(-1, psi, T)
    const flapPaper = envPaper(ebase, ly, seed0, theta, shadeBack * brightness(theta, outside ? 1 : -1, { tilt: T.letterLight, ambient: T.ambient }))
    const pp = envPaper(ebase, ly, seed0, 0, shadeBack)
    if (!outside) {
      c.save()
      c.concat(mf)
      drawEnvelopeFlapInside(Skia, c, ly.shapes, d, { paper: flapPaper })
      c.restore()
    }
    c.save()
    c.concat(mb)
    drawEnvelopeInner(Skia, c, ly.shapes, d, { paper: pp })
    c.restore()
    if (inPocket) {
      if (turning) {
        // turning with it: the folded letter in the envelope's own plane, its front (the top
        // panel, its letterhead and handle) toward the open back
        const lo = [o[0] + a[0] * ((EW - W) / 2), o[1] + (pose.letterY - top), o[2] + a[2] * ((EW - W) / 2)]
        c.save()
        c.concat(planeMatrix(lo, a, b, cx, cy, P))
        c.translate(0, -lay.face)
        c.drawRect(Skia.XYWHRect(0, lay.face, W, SHEET_PANEL), paper(sheetBase(base, lt.height), { ink: lt.ink, pen: lt.pen, emboss: lt.handle }, { sheetScale: 1, sheetOffset: 0, seed: seed0, shade: shadeBack, tilt: 0 }))
        c.restore()
      } else fadeLetter(c, pose.letterAlpha, () => drawSheetLetter(c, base, lt, lay, pose, at))
    }
    c.save()
    c.concat(mb)
    drawEnvelopePocket(Skia, c, ly.shapes, d, EW, EH, { paper: pp })
    c.restore()
    if (outside) {
      const cast = 1 - smooth(0, 0.3, pose.flap)
      if (cast > 0.01) {
        const al = temp(Skia.Paint())
        al.setAlphaf(cast)
        c.save()
        c.concat(mb)
        c.saveLayer(al)
        drawEnvelopeFlapShadow(Skia, c, ly.shapes, d)
        c.restore()
        c.restore()
      }
      c.save()
      c.concat(mf)
      drawEnvelopeFlap(Skia, c, ly.shapes, d, { paper: flapPaper, shadow: false, frost: false })
      c.restore()
    }
  }
  function fadeLetter(c, alpha, draw) {
    if (alpha >= 0.997) return draw()
    if (alpha <= 0.003) return
    const p = temp(Skia.Paint())
    p.setAlphaf(alpha)
    c.saveLayer(p)
    draw()
    c.restore()
  }

  // The letter: the window's panels rolled up, rolling or open (and scrolled), in 3D where the
  // pose has it, each strip through its own perspective, back to front. Its front carries the
  // letter and the handle pressed into its top; its back is plain paper.
  // the long sheet's material: its own length (for a deckle) and the handle pressed into it
  function sheetBase(base, L2) {
    const long = base.slice()
    long[SLOT.sheetSize + 1] = L2
    long[SLOT.reliefDepth] = HANDLE.depth
    long[SLOT.reliefDie] = 1
    return long
  }
  function drawSheetLetter(c, base, lt, lay, pose, at) {
    const T = TUNING
    const P = LETTER.perspective
    const L2 = lt.height
    const layout = layoutSheetView(L2, { u: pose.u || 0, opens: sheetOpens(lay, pose.fold), soft: T.crease })
    // the panel the rest fold onto is where the pose has the letter
    const dy = pose.letterY - layout.anchor * SHEET_PANEL
    const strips = layout.strips.map((s) => ({ va: s.va, vb: s.vb, y0: s.y0 + dy, z0: s.z0 + pose.letterZ, theta: s.theta, k: s.k }))
    const light = { tilt: T.letterLight, ambient: T.ambient, memory: T.memory, memoryWidth: T.memoryWidth, creaseShadow: T.creaseShadow }
    const front = layout.shut > 0 ? sheetShade(layout, L2, 1, light) : readingShade(layout.strips, L2, light, SHEET_PANEL)
    const back = sheetShade(layout, L2, -1, light)
    const grad = (st) => temp(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: L2 }, st.val.map((v) => Skia.Color([v, v, v, 1])), st.pos, 0))
    const long = sheetBase(base, L2)
    const pf = paper(long, { ink: lt.ink, pen: lt.pen, geom: grad(front), emboss: lt.handle }, { sheetScale: 1, sheetOffset: 0, seed: at.seed, shade: 1, tilt: 0 })
    const pb = paper(long, { geom: grad(back) }, { sheetScale: 1, sheetOffset: 0, seed: at.seed + 0.31, shade: 1, tilt: 0 })
    const last = strips.length - 1
    for (const i of paintOrder(strips, at.ey, P)) {
      const s = strips[i]
      if (pieceW(s.z0, s.theta, s.va, s.va, P, s.k) < 0.15 || pieceW(s.z0, s.theta, s.va, s.vb, P, s.k) < 0.15) continue
      const m = pieceMatrix(at.x0, s.y0, s.z0, s.theta, s.va, at.ex, at.ey, P, s.k)
      const reach = Math.min(0.6, 0.5 * (s.vb - s.va))
      const va = i === 0 ? s.va : s.va - reach
      const vb = i === last ? s.vb : s.vb + reach
      c.save()
      c.concat(m)
      c.drawRect(Skia.XYWHRect(0, va, W, vb - va), facesViewer(m, s.va) ? pf : pb)
      c.restore()
    }
  }

  // The phone's shelves of envelopes, falling back by `recede`, the one in focus with them
  // (o.focus) — and with o.captions a line under each: who it's from, and what about.
  const captionCache = new Map()
  function captionOf(mail) {
    let p = captionCache.get(mail.id)
    if (p) return p
    const b = Skia.ParagraphBuilder.Make({ maxLines: 1, ellipsis: '…' }, env.kit.provider)
    b.pushStyle(textStyle(Skia, 'inter', { size: CAPTION.size, weight: 560, color: [1, 1, 1, 0.9] }))
    b.addText(mail.from)
    b.pop()
    b.pushStyle(textStyle(Skia, 'inter', { size: CAPTION.size, weight: 400, color: [1, 1, 1, 0.5] }))
    b.addText(`  ${mail.subject}`)
    b.pop()
    p = b.build()
    p.layout(EW)
    captionCache.set(mail.id, p)
    return p
  }
  function drawCaption(c, mail, m, alpha, fadeFrom = PHONE.insetTop) {
    if (alpha < 0.01) return
    const a = mapPoint(m, 0, EH)
    const b = mapPoint(m, EW, EH)
    const k = (b.x - a.x) / EW
    const p = captionOf(mail)
    // rising under the status bar, it fades as the envelopes do
    const fadeTop = smooth(fadeFrom - 6, fadeFrom + 40, a.y)
    const paint = temp(Skia.Paint())
    paint.setAlphaf(alpha * fadeTop)
    c.save()
    c.translate(a.x + 2 * k, a.y + CAPTION.below * k)
    c.scale(k, k)
    c.saveLayer(paint, Skia.XYWHRect(-4, -4, EW + 8, p.getHeight() + 8))
    p.paint(c, 0, 0)
    c.restore()
    c.restore()
  }
  // o: { recede, focus (draw the card in the middle), captions, index — or s, the shelf's position
  // in cards, fractional while it moves (the playground) — and tune: the playground's dials over
  // the app's TUNING and the captions' room }
  let shelfHits = []
  function drawPhoneShelves(c, d, state, base, o) {
    const { dpr, images } = state
    const tune = o.tune || {}
    const T = { ...TUNING, ...tune }
    const CAP = { ...CAPTION, ...(tune.captionGap != null ? { gap: tune.captionGap } : {}) }
    const r = o.recede
    const s = o.s ?? o.index
    const s0 = Math.round(s)
    const frac = s - s0
    const at = (k) => MAIL[(((s0 + k) % MAIL.length) + MAIL.length) % MAIL.length]
    const ebase = envBases(d)
    const cx = PHONE.w / 2
    const cy = PHONE.cy
    const x0 = (PHONE.w - EW) / 2
    const cap = !!o.captions
    // balanced, as the app has it (lib/shelf.js phoneShelf): `visible` envelopes on each shelf, a
    // caption under every one, both shelves fitted to the same room
    const visible = Math.min(Math.floor((MAIL.length - 1) / 2), T.visible ?? 3)
    const g = phoneShelf({ cy, h: PHONE.h, margin: PHONE.insetTop + 8 }, { ...T, captionGap: CAP.gap, captionSpace: CAP.space, captionTurn: CAP.turn }, EH, cap, visible, r)
    const frame = g.frame
    const params = g.params
    const near = cap ? visible : Infinity
    if (r > 0.01) {
      const layer = temp(Skia.Paint())
      layer.setImageFilter(temp(Skia.ImageFilter.MakeBlur(2.4 * r, 2.4 * r, 3, null)))
      c.saveLayer(layer)
    }
    // every card within reach, at its distance from the middle, painted back to front: the top
    // shelf far to near, then the rest by what's in front of what as seen from the bottom shelf's
    // eye (each lower card in front, the one in the middle over all)
    const V = params.visible
    const cards = []
    for (let k = -V - 1; k <= V + 1; k++) {
      const dd = k - frac
      if (Math.abs(dd) > V + 0.999) continue
      if (!o.focus && k === 0 && Math.abs(frac) < 1e-6) continue
      cards.push({ k, d: dd, pose: shelfPose(dd, EH, frame, params) })
    }
    const back = cards.filter((q) => q.d <= -1).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    const front = cards.filter((q) => q.d > -1)
    const strips = front.map((q) => ({ va: 0, vb: EH, y0: q.pose.y0, z0: q.pose.z0, theta: q.pose.theta, k: 1 }))
    const ordered = back.concat(paintOrder(strips, cascadeEye(frame, params), params.perspective).map((i) => front[i]))
    const shelfLight = { tilt: T.lightTilt, ambient: T.ambient }
    const hits = []
    for (const { k, d: dd, pose } of ordered) {
      const m = pieceMatrix(x0, pose.y0, pose.z0, pose.theta, 0, cx, pose.eyeY, params.perspective)
      const dim = (1 - 0.045 * pose.place) * pose.opacity * (1 - 0.62 * r)
      const shade = brightness(pose.theta, 1, shelfLight) * dim
      if (shade < 0.004) continue
      // off the screen altogether: nothing to draw
      const ys = [mapPoint(m, 0, 0).y, mapPoint(m, EW, EH).y, mapPoint(m, 0, EH).y]
      if (Math.min(...ys) > PHONE.h + 30 || Math.max(...ys) < -60) continue
      const ly = envelopeLayers(at(k), d, dpr, images, Math.abs(dd) < 0.5)
      if (!ly) continue
      const seed = 0.37 * (s0 + k)
      if (Math.abs(dd) > 0.02) drawCardEdges(c, d, ebase, seed + 0.21, x0, pose, cx, params.perspective, shelfLight, dim)
      c.save()
      c.concat(m)
      drawEnvelopeFront(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(ebase, ly, seed, pose.theta, shade, spanDown(m, EH, dpr)), letter: pocketLetter(base, seed + 0.5) })
      c.restore()
      // a caption under the nearest few only, fading as its card moves out past them
      // (none under the one in focus, which says it on its face; fading as one travels to or from it)
      const capFade = Math.min(1, Math.max(0, near + 1 - pose.place)) * smooth(0.5, 0.95, pose.place)
      if (cap && capFade > 0) drawCaption(c, at(k), m, capFade * pose.opacity * (1 - 0.045 * pose.place) * Math.max(0, 1 - 1.6 * r), -1e9)
      hits.push({ d: dd, quad: [mapPoint(m, 0, 0), mapPoint(m, EW, 0), mapPoint(m, EW, EH), mapPoint(m, 0, EH)] })
    }
    if (r > 0.01) c.restore()
    shelfHits = hits
  }

  // the shelf played by hand (the Shelf view): the phone, its shelves at the playground's position
  function drawShelfPlay(c, d, state, base) {
    const sp = state.shelfPlay
    const screen = Skia.RRectXY(Skia.XYWHRect(0, 0, PHONE.w, PHONE.h), PHONE.radius, PHONE.radius)
    c.save()
    c.clipRRect(screen, 1, true)
    c.drawColor(Skia.Color('#0B0B0C'))
    drawPhoneShelves(c, d, state, base, { recede: 0, focus: true, captions: sp.tune.captions !== false, s: sp.s, tune: sp.tune })
    c.restore()
    drawPhoneEdge(c)
  }

  function draw(c, direction, state) {
    spent = 0
    pending = false
    cache.nextFrame()
    const dd = resolve(direction)
    // laid ribs (about a point apart) finer than a few device pixels alias into false waves:
    // fade them as a photo of the sheet would at that size, keeping its chain lines
    const px = (dd.paper.laidGap || 1) * (state.dpr || 2)
    const lod = Math.min(1, Math.max(0.12, (px - 1.5) / 3))
    const d = { ...dd, paper: { ...dd.paper, laid: (dd.paper.laid || 0) * lod }, envelope: direction.envelope }
    const base = packMaterial(materialValues(d))
    c.drawColor(Skia.Color('#0B0B0C'))
    if (resolveEnvelope(direction).enabled) {
      drawEnvelopeView(c, d, state, base)
      return
    }
    drawLetterView(c, d, state, base)
  }

  // --- the library's thumbnails: one part of a direction, small, w × h points ----------------
  //   envelope  its back, flap closed: stock, finish, flap, band, monogram, backstamps
  //   stamp     the stamp alone, on its own paper
  //   letter    the top of the open letter: its paper, ink and type
  //   set       a whole set: the letter tucked behind its envelope, stamp and all
  function thumb(kind, c, direction, o) {
    const { w, h, dpr, images } = o
    const d0 = { ...resolve(direction), envelope: direction.envelope }
    // Drawn small, a laid sheet's ribs (~1 pt apart) are finer than a pixel and would alias into
    // false waves: fade them as a photo of the sheet would, keeping its chain lines and linen.
    const scale = kind === 'letter' ? w / W : kind === 'set' || kind === 'setLarge' ? Math.min((w * 0.9) / EW, (h * 0.66) / EH) : 1
    const px = (d0.paper.laidGap || 1) * scale * dpr
    const lod = Math.min(1, Math.max(0.12, (px - 2) / 3))
    const d = { ...d0, paper: { ...d0.paper, laid: (d0.paper.laid || 0) * lod, linen: (d0.paper.linen || 0) * Math.min(1, Math.max(0.3, scale * dpr * 0.9)) } }
    const mail = o.mail || MAIL[0]
    const base = packMaterial(materialValues(d))
    if (kind === 'envelope') {
      const s = Math.min(w / EW, h / EH) * 0.94
      const ly = envelopeLayers(mail, d, dpr * s, images)
      c.save()
      c.translate((w - EW * s) / 2, (h - EH * s) / 2)
      c.scale(s, s)
      drawEnvelopeBack(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(envBases(d), ly, 0.5, 0), letter: pocketLetter(base, 0.5), open: 0 })
      c.restore()
    } else if (kind === 'stamp') {
      const lib = { kit: env.kit, portraitEffect: env.portraitEffect, images, material }
      // the stamp itself: no cancellation over it here
      const sd = { ...d, stamp: { ...d.stamp, postmark: false, design: d.stamp.design === 'postmarked' ? 'classic' : d.stamp.design } }
      const sz = stampSize(sd.stamp.design, sd.stamp.size)
      const s = Math.min(w / (sz.w + 16), h / (sz.h + 16))
      const pad = Skia.XYWHRect(-12, -12, sz.w + 24, sz.h + 24)
      const under = Skia.PictureRecorder()
      const uc = under.beginRecording(pad)
      const ink = Skia.PictureRecorder()
      const placed = drawStamp(Skia, lib, uc, ink.beginRecording(pad), mail, sd, 0, 0)
      c.save()
      c.translate((w - sz.w * s) / 2, (h - sz.h * s) / 2)
      c.scale(s, s)
      c.drawPicture(under.finishRecordingAsPicture())
      const st = stampShader(Skia, lib, sd, placed.stamp, dpr * s)
      if (st) {
        const p = Skia.Paint()
        p.setShader(st)
        c.drawRect(pad, p)
        st.dispose?.()
      }
      c.restore()
    } else if (kind === 'letter') {
      const s = w / W
      const ly = letterLayer(mail, d, dpr * s)
      c.save()
      c.scale(s, s)
      c.drawRect(Skia.XYWHRect(0, 0, W, h / s), paper(base, ly, { sheetScale: 1, sheetOffset: 0, seed: 0.5, shade: 1, tilt: 0 }))
      c.restore()
    } else if (kind === 'set' || kind === 'setLarge') {
      const s = Math.min((w * 0.9) / EW, (h * 0.66) / EH)
      const ex = (w - EW * s) / 2
      const ey = h - EH * s - h * 0.06
      // the letter, tucked straight behind it: its first lines show above the envelope, its
      // sides stay inside the envelope's
      c.save()
      c.translate(ex + ((EW - W) / 2) * s, ey - H * 0.62 * s)
      c.scale(s, s)
      c.drawRect(Skia.XYWHRect(0, 0, W, H * 0.7), paper(base, letterLayer(mail, d, dpr * s), { sheetScale: 1, sheetOffset: 0, seed: 0.5, shade: 1, tilt: 0 }))
      c.restore()
      const ly = envelopeLayers(mail, d, dpr * s, images)
      c.save()
      c.translate(ex, ey)
      c.scale(s, s)
      drawEnvelopeFront(Skia, c, ly.shapes, d, EW, EH, { paper: envPaper(envBases(d), ly, 0.5, 0), letter: pocketLetter(base, 0.5) })
      c.restore()
    }
  }

  function drawLetterView(c, d, state, base) {
    if (state.only === 'read') {
      // the letters desk has no envelopes: the sheet on its own
      drawSheetMotion(c, d, { ...state, shelves: false }, base)
      return
    }
    const { dpr, images, mailId, time, wobble, tilt } = state
    const sway = (k) => (wobble ? 0.32 * Math.sin(time * 1.1 + k * 0.9) : 0) + tilt
    const index = Math.max(0, MAIL.findIndex((m) => m.id === mailId))
    const at = (k) => MAIL[(index + k + MAIL.length) % MAIL.length]

    // --- the shelf
    const S = LAYOUT.shelf
    const cx = S.x + S.w / 2
    const cy = S.y + S.h / 2
    const frame = { centre: cy, reach: H / 2 + TUNING.space, vanish: 1 }
    const params = {
      angle: TUNING.angle,
      depth: TUNING.depth,
      gap: TUNING.gap,
      perspective: TUNING.perspective,
      visible: 2,
      roomTop: cy - frame.reach - 30,
      roomBottom: S.y + S.h - (cy + frame.reach) - 30,
      cascade: SHELF.bottomLikeTop,
    }
    const shelfLight = { tilt: TUNING.lightTilt, ambient: TUNING.ambient }
    const x0 = cx - W / 2
    const show = (k) => !state.only || state.only === 'all' || state.only === k
    for (const k of show('shelf') ? SHELF_ORDER : []) {
      const pose = shelfPose(k, H, frame, params)
      const m = pieceMatrix(x0, pose.y0, pose.z0, pose.theta, 0, cx, pose.eyeY, params.perspective)
      const mail = at(k)
      const shade = brightness(pose.theta, 1, shelfLight) * (1 - 0.045 * pose.place) * pose.opacity
      const ly = layers(mail, d, dpr, images, k === 0)
      if (!ly) continue
      const p = paper(base, ly, { sheetScale: -1, sheetOffset: L, seed: 0.37 * (index + k) + 0.5, shade, tilt: pose.theta + sway(k) })
      c.save()
      c.concat(m)
      c.drawRect(Skia.XYWHRect(0, 0, W, H), p)
      c.restore()
    }

    // --- the open letter
    const mail = at(0)
    if (show('letter')) {
      drawOpenLetter(c, base, letterLayer(mail, d, dpr), LAYOUT.letter.x, LAYOUT.letter.y, 0.37 * index, sway(3) * 0.5, state.only === 'letter')
    }

    // --- the card, flat
    if (show('card')) {
      const face = layers(mail, d, dpr, images)
      const facePaint = paper(base, face, { sheetScale: -1, sheetOffset: L, seed: 0.37 * index + 0.5, shade: 1, tilt: sway(0) })
      c.save()
      c.translate(LAYOUT.card.x, LAYOUT.card.y)
      c.drawRect(Skia.XYWHRect(0, 0, W, H), facePaint)
      c.restore()
    }
    if (!show('stamp')) return

    // --- the stamp, up close (the card's own pixels, magnified around the stamp)
    const Z = LAYOUT.stamp
    const st = stampSize(d.stamp.design, d.stamp.size * (d.layout === 'minimal' ? 0.86 : 1))
    const scx = W - 20 - st.w / 2
    const scy = 18 + st.h / 2
    const hiLayers = layers(mail, d, dpr * Z.zoom, images)
    c.save()
    c.clipRect(Skia.XYWHRect(Z.x, Z.y, Z.w, Z.h), 1, true)
    c.translate(Z.x + Z.w / 2, Z.y + Z.h / 2)
    c.scale(Z.zoom, Z.zoom)
    c.translate(-scx - 6, -scy)
    c.drawRect(Skia.XYWHRect(0, 0, W, H), paper(base, hiLayers, { sheetScale: -1, sheetOffset: L, seed: 0.37 * index + 0.5, shade: 1, tilt: sway(0) }))
    c.restore()
  }

  draw.thumb = (kind, c, direction, o) => {
    spent = 0
    cache.nextFrame()
    thumb(kind, c, direction, o)
  }
  // a frame left cards for later: draw another soon
  draw.pending = () => pending
  // the playground's shelf as last drawn: each card's corners on the phone, back to front
  draw.shelfHits = () => shelfHits
  // the frame is on screen: free what it made
  draw.endFrame = () => {
    for (const o of trash) o?.dispose?.()
    trash.length = 0
  }
  draw.memory = () => ({ bytes: cache.bytes, entries: cache.size })
  // the sheet's: { range, height, scale, panels }
  draw.sheet = () => sheetInfo
  draw.reset = () => cache.clear()
  return draw
}
