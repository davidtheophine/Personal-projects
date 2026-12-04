// The category dial, live: the app's own drawing (src/render/dial.js drawDial) and geometry
// (src/lib/dial.js), on the app's own CanvasKit. Its gestures are CategoryDial.jsx's, rewritten
// for a pointer: read by the finger's angle round the arc's middle; drag along it for the next
// category, hold it (DIAL.holdMs) to zoom into the ruler, then slide to scrub. The envelope above
// it is a flat stand-in, so the dial is the subject.
import { CATEGORIES, DIAL, SCENE, SHELF } from '@app/src/config.js'
import { CATEGORY_OF, MAIL, SHELF_ORDER } from '@app/src/data/mail.js'
import { ENVELOPE_TYPES } from '@app/src/look/envelopeTypes.js'
import { categoryAt, switchTarget } from '@app/src/lib/categories.js'
import { angleAt, categoryStep, geometryFor, inBox, turnBetween } from '@app/src/lib/dial.js'
import { rubber } from '@app/src/lib/spring.js'
import { drawDial } from '@app/src/render/dial.js'
import { ClipOp } from '@app/src/look/enums.js'
import ex from 'virtual:excerpts'
import { bezier, codePanel, live, loop, seg, springValue, whenNear } from '../lab.js'
import { fonts, surfaceFor } from '../skia.js'

const W = 402 // the phone's screen, pt (iPhone 17 Pro)
const H = 874
const CROP = 330 // the foot of the screen this figure shows
const COUNT = CATEGORIES.length
const CAP = 0.727 // Inter's cap height, of its size
const SNAP = { duration: 380, dampingRatio: 0.84 }
const STEP_TO = { duration: 240, dampingRatio: 1 }
const EASE_TURN = bezier(0.65, 0, 0.35, 1)
const IDLE = 0
const TURN = 1
const RULER = 2
const ids = SHELF_ORDER
const n = ids.length
const byId = Object.fromEntries(MAIL.map((m) => [m.id, m]))
const swatch = Object.fromEntries(ENVELOPE_TYPES.map((t) => [t.key, t.swatch]))
const wrap = (i) => ((i % n) + n) % n
const focusIndex = (s) => wrap(Math.round(s)) // scene.js focusIndex, the shelf looping
const catAt = (s) => categoryAt(ids, focusIndex(s), CATEGORY_OF)
const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const turnMs = (d) => Math.min(860, Math.max(520, 420 + 34 * Math.abs(d))) // lib/cylinder.js turnMs, CYLINDER's numbers

export function mountDial(fig) {
  const view = fig.querySelector('.view')
  const canvas = view.querySelector('canvas')
  const hint = view.querySelector('.hint')
  const readout = fig.querySelector('[data-readout]')
  const panel = codePanel(fig.querySelector('.codewrap pre'), ex['dial-ruler'], [
    ['zoom', /per|reach|far/],
    ['minor', /minor|oh/],
  ])
  let shape = 0
  let onLight = false
  seg(fig.querySelector('[data-k=shape]'), (v) => {
    shape = Number(v)
    wake()
  })
  seg(fig.querySelector('[data-k=ground]'), (v) => {
    onLight = v === 'light'
    wake()
  })

  // the shelf and the dial
  const start = SHELF_ORDER.indexOf('amara')
  const s = springValue(start) // the shelf position (an envelope index; it loops)
  let sTween = null // a turn to another category in flight
  const dialC = springValue(catAt(start))
  let dialPos = catAt(start)
  const open = springValue(0)
  let scrubU = start
  const scrubBack = springValue(start)
  let U0 = start
  let snapTo = start
  let mode = IDLE
  let closing = false

  const G = () => geometryFor(shape, { w: W, h: H }, DIAL)
  const showCategory = (cat, prefer, velocity) => {
    if (cat < 0) return
    const cur = ((dialPos % COUNT) + COUNT) % COUNT
    dialPos += categoryStep(cur, cat, COUNT, prefer)
    dialC.to(dialPos, { ...SNAP, velocity: velocity || 0 })
  }
  const step = (dir, velocity) => {
    const from = sTween ? sTween.to : Math.round(s.x)
    const target = switchTarget(ids, CATEGORY_OF, COUNT, from, dir, true)
    if (target === null) return void dialC.to(dialPos, { ...SNAP, velocity: velocity || 0 })
    const t0 = performance.now()
    const x0 = s.x
    sTween = { to: target, value: (t) => x0 + (target - x0) * EASE_TURN(Math.min(1, (t - t0) / turnMs(target - x0))), done: (t) => t - t0 >= turnMs(target - x0) }
    s.moving = false
    showCategory(catAt(target), dir, velocity)
  }
  const openRuler = () => {
    sTween = null
    const here = Math.round(s.x)
    s.to(here, STEP_TO)
    mode = RULER
    U0 = here
    eSum = 0
    scrubU = here
    snapTo = here
    open.to(1, { duration: 420, dampingRatio: 0.86 })
    panel.light(['zoom', 'minor'])
    wake()
  }
  const rulerTo = (u) => {
    scrubU = u
    const t = Math.round(u)
    if (t === snapTo) return
    snapTo = t
    s.to(t, STEP_TO)
  }
  const closeRuler = () => {
    if (mode !== RULER) return
    mode = IDLE
    open.to(0, { duration: 360, dampingRatio: 0.92 })
    const target = Math.round(scrubU)
    scrubBack.jump(scrubU)
    scrubBack.to(target, { duration: 260, dampingRatio: 1 })
    closing = true
    s.to(target, STEP_TO)
    showCategory(catAt(target), 1, 0)
    panel.light([])
  }

  // --- the pointer, in the screen's pt -------------------------------------------------------
  let k = 1
  let ox = 0
  let oy = 0
  const toScreen = (e) => {
    const r = canvas.getBoundingClientRect()
    return { x: (e.clientX - r.left - ox) / k, y: (e.clientY - r.top - oy) / k + (H - CROP) }
  }
  let aLast = 0
  let aSum = 0
  let eSum = 0
  let downAt = null
  let holdTimer = 0
  let samples = []
  const turned = (p) => {
    const g = G()
    const a = angleAt(p.x, p.y, g.cx, g.cy)
    const d = turnBetween(aLast, a)
    aLast = a
    aSum += d
    return d
  }
  // how fast it's turning round the arc's middle, rad/s: (x·vy − y·vx) / r²
  const spin = () => {
    const g = G()
    if (samples.length < 2) return 0
    const a = samples[0]
    const b = samples[samples.length - 1]
    const dt = Math.max(0.008, (b.t - a.t) / 1000)
    const vx = (b.x - a.x) / dt
    const vy = (b.y - a.y) / dt
    const x = b.x - g.cx
    const y = b.y - g.cy
    return (x * vy - y * vx) / Math.max(1, x * x + y * y)
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = toScreen(e)
    const g = G()
    if (!inBox(p.x, p.y, g.touch, 6)) return
    canvas.setPointerCapture(e.pointerId)
    downAt = { ...p, t: e.timeStamp }
    samples = [{ ...p, t: e.timeStamp }]
    aLast = angleAt(p.x, p.y, g.cx, g.cy)
    aSum = 0
    hint?.classList.add('gone')
    clearTimeout(holdTimer)
    holdTimer = setTimeout(() => mode === IDLE && downAt && openRuler(), DIAL.holdMs)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!downAt) return
    const p = toScreen(e)
    samples.push({ ...p, t: e.timeStamp })
    while (samples.length > 2 && e.timeStamp - samples[0].t > 90) samples.shift()
    const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y) * k
    if (mode === IDLE && moved > 10) {
      clearTimeout(holdTimer)
      mode = TURN
      dialC.moving = false
    }
    const g = G()
    if (mode === TURN) {
      turned(p)
      dialC.jump(dialPos + rubber((-g.f * aSum) / g.step, -1, 1))
      panel.light([])
    } else if (mode === RULER) {
      const d = turned(p)
      const boost = 1 + DIAL.boost * smooth01((Math.abs(spin()) * Math.hypot(p.x - g.cx, p.y - g.cy) - 450) / 1100)
      eSum -= (g.f * d * boost) / g.per
      rulerTo(U0 + eSum)
    }
    wake()
  })
  const up = (e) => {
    if (!downAt) return
    clearTimeout(holdTimer)
    const p = toScreen(e)
    const g = G()
    if (mode === TURN) {
      mode = IDLE
      const slots = (-g.f * aSum) / g.step
      const v = (-g.f * spin()) / g.step
      const dir = Math.abs(slots) > DIAL.commit ? Math.sign(slots) : Math.abs(v) > DIAL.flick ? Math.sign(v) : 0
      if (dir !== 0) step(dir, v)
      else dialC.to(dialPos, { ...SNAP, velocity: v })
    } else if (mode === RULER) closeRuler()
    else if (e.timeStamp - downAt.t < 240 && Math.hypot(p.x - downAt.x, p.y - downAt.y) * k < 10) {
      // a tap on a name: that one
      const kk = Math.round(dialC.x + (g.f * turnBetween(g.p, angleAt(p.x, p.y, g.cx, g.cy))) / g.step)
      const dir = Math.sign(kk - dialPos)
      if (dir !== 0) step(dir, 0)
    }
    downAt = null
    wake()
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  // keyboard and buttons, as VoiceOver adjusts it
  fig.querySelector('[data-act=prev]')?.addEventListener('click', () => (step(-1, 0), wake()))
  fig.querySelector('[data-act=next]')?.addEventListener('click', () => (step(1, 0), wake()))

  // --- drawing ---------------------------------------------------------------------------------
  let env = null
  let font = null
  let names = null
  let small = null
  let big = null
  const frame = loop((dt) => {
    const t = performance.now()
    if (sTween) {
      s.jump(sTween.value(t))
      if (sTween.done(t)) sTween = null
    }
    const moving = [s, dialC, open, scrubBack].map((v) => v.step(dt)).some(Boolean) || !!sTween
    if (closing && !scrubBack.moving) closing = false
    // the dial follows the shelf into another category (a scrub crossing one)
    const cat = catAt(s.x)
    const shown = ((Math.round(dialPos) % COUNT) + COUNT) % COUNT
    if (cat >= 0 && cat !== shown && !sTween && mode !== TURN) showCategory(cat, 1, 0)
    draw()
    return moving || mode !== IDLE
  })
  const wake = () => frame.wake()

  function draw() {
    if (!env) return
    env.draw((c, vw, vh) => {
      const { Skia } = env
      c.clear(Skia.Color([0, 0, 0, 0]))
      k = Math.min((vw - 24) / W, (vh - 18) / CROP)
      ox = (vw - W * k) / 2
      oy = vh - 18 - CROP * k
      // the foot of a phone screen, its corners rounded as the display's are
      c.save()
      c.translate(ox, oy)
      c.scale(k, k)
      const screen = Skia.RRectXY(Skia.XYWHRect(0, -400, W, CROP + 400), 58, 58)
      c.clipRRect(screen, ClipOp.Intersect, true)
      const ground = Skia.Paint()
      ground.setColor(Skia.Color(onLight ? SCENE.groundLight : SCENE.ground))
      c.drawRect(Skia.XYWHRect(0, -400, W, CROP + 400), ground)
      c.translate(0, -(H - CROP))
      envelope(c, Skia)
      const g = G()
      const op = open.x
      const D = { ox: 0, oy: 0, names, font, capH: DIAL.font * CAP, c: dialC.x, open: op, U: op > 0.001 ? (closing ? scrubBack.x : scrubU) : s.x, U0, ids, of: CATEGORY_OF, loop: SHELF.loop, alpha: 1, onLight }
      drawDial(Skia, c, g, D, DIAL)
      c.restore()
    })
    const m = byId[ids[focusIndex(s.x)]]
    if (readout && m) readout.textContent = `Envelope ${focusIndex(s.x) + 1} of ${n} · ${CATEGORIES[CATEGORY_OF[m.id]].label} · ${m.from}`
  }

  // the envelope at the pin: a flat stand-in in its category's stock colour
  function envelope(c, Skia) {
    const r = Math.round(s.x)
    const f = s.x - r
    const m = byId[ids[wrap(r)]]
    const top = H - DIAL.footer - 24 - 172 - f * 46
    const a = 1 - Math.min(1, Math.abs(f) * 1.6)
    const card = Skia.Paint()
    card.setAntiAlias(true)
    card.setColor(Skia.Color(swatch[CATEGORIES[CATEGORY_OF[m.id]].envelope] || '#EEE5D2'))
    card.setAlphaf(a)
    c.drawRRect(Skia.RRectXY(Skia.XYWHRect(21, top, 360, 172), 4.5, 4.5), card)
    const ink = Skia.Paint()
    ink.setAntiAlias(true)
    ink.setColor(Skia.Color([0.12, 0.11, 0.1, 0.9 * a]))
    c.drawText(m.from, 42, top + 52, ink, big)
    ink.setColor(Skia.Color([0.12, 0.11, 0.1, 0.62 * a]))
    c.drawText(m.subject, 42, top + 80, ink, small)
    c.drawText(m.time || m.date || '', 42, top + 150, ink, small)
  }

  whenNear(fig, async () => {
    try {
      env = await surfaceFor(canvas)
      const kit = await fonts([])
      const { Skia } = env
      font = Skia.Font(kit.typeface('inter', 500), DIAL.font)
      big = Skia.Font(kit.typeface('inter', 500), 22)
      small = Skia.Font(kit.typeface('inter', 400), 15)
      names = CATEGORIES.map((cat) => {
        const gids = font.getGlyphIDs(cat.label)
        const widths = font.getGlyphWidths(gids)
        return { ids: gids, widths, total: widths.reduce((t, w) => t + w, 0) }
      })
      new ResizeObserver(() => env.resize() && draw()).observe(canvas)
      draw()
      live(view)
    } catch (err) {
      console.error('[dial]', err)
      view.dataset.error = String(err)
    }
  })
}
