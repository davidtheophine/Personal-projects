// The category dial, drawn into its own picture on the UI thread (components/CategoryDial.jsx): an
// arc of fine lines standing on the ground (no disc behind it), rising and brightening toward a white
// pin with a round head; over the pin, the current category's name, and along the arc the others,
// dimmer, each set letter by letter on the curve. Held, it zooms in: its lines spread apart, one an
// envelope, and a finer line grows in between each two, one continuous ruler of every envelope on
// the shelf to scrub through (no grouping); the name over the pin turns to each category as the
// ruler passes into it. The arc's shape (the foot of the screen, or a corner) is lib/dial.js's G.
// `Skia` is passed in (the app's, or CanvasKit's in Node for previews); every helper sits above its
// caller (worklets).

import { angleOf, rimTicks, rulerTicks, slotOffset } from '../lib/dial.js'

const DEG = Math.PI / 180

function smooth(e0, e1, x) {
  'worklet'
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function ink(Skia, onLight, a) {
  'worklet'
  const v = onLight ? 0.09 : 1
  return Skia.Color([v, v, v, Math.min(1, Math.max(0, a))])
}

// a radial line from r0 to r1 at angle a about (cx, cy)
function tick(Skia, c, cx, cy, a, r0, r1, color, width) {
  'worklet'
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(color)
  p.setStrokeWidth(width)
  p.setStrokeCap(1) // round
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  c.drawLine(cx + ca * r0, cy + sa * r0, cx + ca * r1, cy + sa * r1, p)
}

// How long a name is along the arc, pt (its glyphs' advances and the tracking between them).
function nameLength(g, tracking) {
  'worklet'
  return g.total + tracking * Math.max(0, g.ids.length - 1)
}

// A name set on the arc's curve, centred at angle a, its letters' middles on the circle rMid
// across, each glyph turned to the curve where it sits (reading clockwise, its top away from the
// arc's middle) and drawn `k` times its size. g: { ids, widths, total }.
function curvedName(Skia, c, font, g, cx, cy, a, rMid, capH, tracking, k, paint) {
  'worklet'
  const n = g.ids.length
  if (!n) return
  const rBase = rMid - (capH * k) / 2
  let x = (-nameLength(g, tracking) * k) / 2
  const xforms = new Array(n)
  for (let i = 0; i < n; i++) {
    const w = g.widths[i] * k
    const at = a + (x + w / 2) / rMid
    const ct = Math.cos(at + Math.PI / 2)
    const st = Math.sin(at + Math.PI / 2)
    // the glyph's origin: half its advance back along the curve from where its middle sits
    xforms[i] = Skia.RSXform(ct * k, st * k, cx + Math.cos(at) * rBase - ct * (w / 2), cy + Math.sin(at) * rBase - st * (w / 2))
    x += w + tracking * k
  }
  c.drawTextBlob(Skia.TextBlob.MakeFromRSXformGlyphs(g.ids, xforms, font), 0, 0, paint)
}

// the focus: a white line standing on the arc with a round head
function focusPin(Skia, c, cx, cy, a, r, len, onLight) {
  'worklet'
  tick(Skia, c, cx, cy, a, r - 3, r + len, ink(Skia, onLight, 0.98), 2)
  const head = Skia.Paint()
  head.setAntiAlias(true)
  head.setColor(ink(Skia, onLight, 0.98))
  c.drawCircle(cx + Math.cos(a) * (r + len + 3.4), cy + Math.sin(a) * (r + len + 3.4), 3.4, head)
}

/**
 * The dial for this frame. G: lib/dial.js geometryFor's (on screen). D: { ox, oy (this canvas's
 * top-left on screen), names ([{ ids, widths, total }] at the font, one per category), font, capH,
 * c (its turn at rest, in slots), open (0 … 1: zoomed in), U (the shelf position at the focus on the
 * ruler), U0 (where the zoom began), ids and of (the shelf's order and each id's category), loop,
 * alpha, onLight }. DIAL: config.js DIAL.
 */
export function drawDial(Skia, c, G, D, DIAL) {
  'worklet'
  if (D.alpha < 0.01 || !D.font) return
  const onLight = !!D.onLight
  const open = Math.min(1, Math.max(0, D.open))
  const cx = G.cx - D.ox
  const cy = G.cy - D.oy
  const R = G.R + G.lift * open // the arc the lines stand on: it grows a little when held
  const rl = R + G.labelGap // the names' middles
  const count = D.names.length
  const tracking = DIAL.tracking
  const reach = G.reach
  const fadeFrom = reach * 0.62
  const wrapK = (k) => ((k % count) + count) % count
  if (D.alpha < 0.999) {
    const layer = Skia.Paint()
    layer.setAlphaf(D.alpha)
    c.saveLayer(layer)
  }

  // --- the lines -------------------------------------------------------------------------------
  // a line `o` from the focus: longer and brighter the nearer it is, fading out toward the ends
  const line = (o, extra, base, width) => {
    const off = Math.abs(o)
    if (off < 0.3 * DEG) return // the pin stands there
    const near = 1 - smooth(0, G.near, off)
    const fade = 1 - smooth(fadeFrom, reach, off)
    const len = (5 + extra) * base + 9 * near * near * base
    const a = ((0.16 + extra * 0.03) + 0.42 * near) * fade
    tick(Skia, c, cx, cy, angleOf(o, G), R, R + len, ink(Skia, onLight, a * base), width)
  }
  if (open < 0.001) {
    // at rest: fixed to the dial (they turn with it), a longer one on each category
    const ticks = rimTicks(D.c, G)
    for (let i = 0; i < ticks.length; i++) line(ticks[i].o, ticks[i].major ? 3 : 0, 1, ticks[i].major ? 1.2 : 1)
  } else if (D.ids && D.ids.length) {
    // held: zooming in. The lines spread apart from the pin (one an envelope, `zoom` times as far
    // apart in the end), and a short line grows in between each two
    const z = 1 + (DIAL.zoom - 1) * open
    const per = G.every * z
    const ticks = rulerTicks(D.U, per, D.ids, D.of, reach, D.loop)
    for (let i = 0; i < ticks.length; i++) {
      const t = ticks[i]
      if (t.kind === 'mail') {
        // (a category's first a little longer; the rest's category lines easing back as it opens)
        const slot = ((((t.k - D.U0) % G.perSlot) + G.perSlot) % G.perSlot) === 0 ? 3 * (1 - smooth(0, 0.5, open)) : 0
        line(t.o, slot + (t.start ? 3 * open : 0), 1, 1.1)
      } else line(t.o, 0, 0.55 * smooth(0.15, 1, open), 0.9)
    }
  }

  // --- the names -------------------------------------------------------------------------------
  // at rest the categories along the arc, the current one over the pin (white, a tenth larger);
  // held, the others fade, and the one over the pin is the category the ruler is in, turning to the
  // next as the ruler passes into it
  const k0 = Math.floor(D.c)
  const rest = 1 - smooth(0, 0.45, open)
  for (let k = k0 - 2; k <= k0 + 3; k++) {
    const o = slotOffset(k, D.c, G)
    const off = Math.abs(o)
    if (off > reach) continue
    const current = 1 - Math.min(1, Math.abs(k - D.c))
    // (the current one gives way to the ruler's own as it opens; the same name, in the same place)
    const alpha = (0.4 + 0.58 * current) * (1 - smooth(fadeFrom * 1.1, reach, off)) * (current > 0.5 ? 1 - open : rest)
    if (alpha < 0.01) continue
    const p = Skia.Paint()
    p.setAntiAlias(true)
    p.setColor(ink(Skia, onLight, alpha))
    curvedName(Skia, c, D.font, D.names[wrapK(k)], cx, cy, angleOf(o, G), rl, D.capH, tracking, 1 + 0.1 * current, p)
  }
  if (open > 0.001 && D.ids && D.ids.length) {
    const n = D.ids.length
    const f0 = Math.floor(D.U)
    const t = D.U - f0
    const a0 = D.of[D.ids[((f0 % n) + n) % n]]
    const a1 = D.of[D.ids[(((f0 + 1) % n) + n) % n]]
    // passing from one category into the next, the name slides through: the one it's leaving goes
    // the way the ruler's moving, the one it's coming to arrives from the other side
    const mix = a0 === a1 ? 0 : smooth(0.36, 0.64, t)
    const slide = 16 / rl // radians
    const pairs = a0 === a1 ? [[a0, 1, 0]] : [[a0, 1 - mix, -mix * slide], [a1, mix, (1 - mix) * slide]]
    for (let i = 0; i < pairs.length; i++) {
      const [cat, w, o] = pairs[i]
      if (w < 0.01 || cat === undefined || cat < 0) continue
      const p = Skia.Paint()
      p.setAntiAlias(true)
      p.setColor(ink(Skia, onLight, 0.97 * w * open))
      curvedName(Skia, c, D.font, D.names[cat], cx, cy, angleOf(o, G), rl, D.capH, tracking, 1.1, p)
    }
  }

  // --- the focus: a white pin standing on the arc, a touch taller when held -----------------------
  focusPin(Skia, c, cx, cy, G.p, R, 20 + 4 * open, onLight)
  if (D.alpha < 0.999) c.restore()
}
