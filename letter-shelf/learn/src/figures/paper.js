// The paper, live: the app's own paper shader (src/look/material.js MATERIAL_SKSL) on a real letter
// typeset by the app (src/look/typeset.js), compiled by the app's own CanvasKit. The same calls the
// studio makes (studio/src/render.js letterLayer + paper): the letter's print and pen rasterized a
// touch spread (INK_SPREAD) and handed to the shader as its ink, which prints them INTO the paper.
// A layer chip zeroes that layer's uniform; the left of the line lays the same type on top instead.
import { MAIL } from '@app/src/data/mail.js'
import { PAPERS, materialValues } from '@app/src/look/direction.js'
import { MATERIAL_SKSL, SLOT, compileMaterial, packMaterial, withSlots } from '@app/src/look/material.js'
import { INK_SPREAD, layerShader, rasterize, setRasterSurface } from '@app/src/look/layers.js'
import { letterFor } from '@app/src/look/letterStyles.js'
import { mixLooks } from '@app/src/look/looks.js'
import { recordLetterPages } from '@app/src/look/typeset.js'
import { ClipOp } from '@app/src/look/enums.js'
import { codePanel, linkLines, live, seg, slider, tog, whenNear } from '../lab.js'
import { fonts, surfaceFor } from '../skia.js'

const W = 350 // the letter's page, pt (config.js PAPER)
const L = 480
const MAIL_ID = 'amara'
// the layers a chip can take out: each a uniform (or two) set to 0 in the packed array
const LAYERS = {
  formation: ['formation'],
  fibres: ['fibres'],
  tooth: ['tooth'],
  laid: ['laid', 'chain'],
  flecks: ['flecks'],
  grain: ['grain'],
  relief: ['relief'],
  impression: ['deboss'],
}
const TAGS = [
  ['formation', /\bformation\b|\bform\b|clouds/],
  ['fibres', /fibre/i],
  ['tooth', /\btooth\b|\bh0\b|crater|\bhn\b|bare/],
  ['laid', /\blaid\b|\bchain\b/],
  ['flecks', /fleck|specks/],
  ['grain', /\bgrain\b/],
  ['relief', /\brelief\b|occl|\bsx\b|\bsy\b/],
  ['impression', /deboss|press/],
  ['light', /lightDir|\bLxy\b|\bL\b/],
  ['ink', /\bia\b|cover|density|wander|mottle|fringe|solid/],
]
const STOCKS = { own: null, laid: 'laid', kraft: 'kraft', washi: 'washi', recycled: 'recycled', watercolour: 'watercolour' }
// where the loupe looks, in the page's pt
const SPOTS = { title: [176, 74], hand: [118, 132], body: [150, 232] }

export function mountPaper(fig) {
  const view = fig.querySelector('.view')
  const canvas = view.querySelector('canvas')
  const handle = view.querySelector('.split-handle')
  const hint = view.querySelector('.hint')
  const panel = codePanel(fig.querySelector('.codewrap pre'), { file: 'src/look/material.js', line: 75, code: MATERIAL_SKSL.trim() }, TAGS)
  const st = { stock: 'own', off: new Set(), zoom: 1, spot: 'title', angle: 135, height: 42, split: 0.38 }

  // controls
  seg(fig.querySelector('[data-k=stock]'), (v) => ((st.stock = v), refresh(true)))
  seg(fig.querySelector('[data-k=spot]'), (v) => ((st.spot = v), refresh()))
  const zoom = slider(fig.querySelector('[data-k=zoom]'), (v) => ((st.zoom = v), refresh()), (v) => `${v.toFixed(1)}×`)
  void zoom
  const chips = [...fig.querySelectorAll('.tog[data-layer]')]
  for (const chip of chips) {
    const key = chip.dataset.layer
    tog(chip, (on, e) => {
      if (e.altKey) {
        // Option-click: this layer on its own
        st.off = new Set(Object.keys(LAYERS).filter((k) => k !== key))
        for (const c of chips) c.classList.toggle('on', c.dataset.layer === key)
      } else if (on) st.off.delete(key)
      else st.off.add(key)
      panel.flash([key])
      refresh()
    })
    linkLines(chip, panel, [key])
  }

  // --- drawing --------------------------------------------------------------------------------
  let env = null
  let material = null
  let kit = null
  let pages = null
  let ink = null
  let pen = null
  let inkDpr = 0
  let clear = null
  let white = null
  let base = null
  let looks = null
  let pending = 0

  const direction = () => {
    const d = looks[MAIL_ID].direction
    const k = STOCKS[st.stock]
    return k ? { ...d, paper: { ...PAPERS[k], kind: k } } : d
  }
  const layout = () => {
    const vw = env.w
    const vh = env.h
    const fit = vw / W
    const k = fit * st.zoom
    const [px, py] = st.zoom < 1.05 ? [W / 2, vh / fit / 2] : SPOTS[st.spot]
    // zoomed out it shows the page's top, its full width; zoomed in, the spot in the middle
    const t = Math.min(1, (st.zoom - 1) / 0.6)
    const cx = W / 2 + (px - W / 2) * t
    const cy = vh / fit / 2 + (py - vh / fit / 2) * t
    return { k, ox: vw / 2 - cx * k, oy: vh / 2 - cy * k }
  }
  function bakeInk(force) {
    const need = Math.min(6, Math.round(layout().k * env.dpr * 2) / 2)
    if (!force && ink && Math.abs(need - inkDpr) / need < 0.25) return
    const { Skia } = env
    setRasterSurface((w, h) => env.offscreen(w, h))
    ink?.dispose?.()
    pen?.dispose?.()
    const pg = pages[0]
    ink = layerShader(Skia, rasterize(Skia, pg.ink, W, L, need, INK_SPREAD), need, false)
    pen = layerShader(Skia, rasterize(Skia, pg.pen, W, L, need, INK_SPREAD), need, false)
    inkDpr = need
  }
  function uniforms() {
    const u = withSlots(base, 1, 0, 0.5, 1, 0)
    u[SLOT.aniso] = 0
    for (const key of st.off) for (const name of LAYERS[key]) u[SLOT[name]] = 0
    const az = (st.angle * Math.PI) / 180
    const el = (st.height * Math.PI) / 180
    u[SLOT.lightDir] = Math.cos(az) * Math.cos(el)
    u[SLOT.lightDir + 1] = -Math.sin(az) * Math.cos(el)
    u[SLOT.lightDir + 2] = Math.sin(el)
    return u
  }
  function draw() {
    if (!env || !ink) return
    const { Skia } = env
    const { k, ox, oy } = layout()
    const sx = st.split * env.w
    handle.style.left = `${st.split * 100}%`
    env.draw((c, vw, vh) => {
      c.clear(Skia.Color([0, 0, 0, 0]))
      const u = uniforms()
      const page = Skia.XYWHRect(0, 0, W, L)
      // left: the same type, laid on top of the same paper (no ink in the shader)
      c.save()
      c.clipRect(Skia.XYWHRect(0, 0, sx, vh), ClipOp.Intersect, true)
      c.translate(ox, oy)
      c.scale(k, k)
      const plain = Skia.Paint()
      plain.setShader(material.makeShaderWithChildren(u, [clear, clear, white, clear, clear]))
      c.drawRect(page, plain)
      c.drawPicture(pages[0].ink)
      c.drawPicture(pages[0].pen)
      c.restore()
      // right: printed into it, as the app prints every letter
      c.save()
      c.clipRect(Skia.XYWHRect(sx, 0, vw - sx, vh), ClipOp.Intersect, true)
      c.translate(ox, oy)
      c.scale(k, k)
      const real = Skia.Paint()
      real.setShader(material.makeShaderWithChildren(u, [ink, clear, white, clear, pen]))
      c.drawRect(page, real)
      c.restore()
      plain.dispose?.()
      real.dispose?.()
    })
  }
  function refresh(rebase) {
    if (!env) return
    if (rebase) base = packMaterial(materialValues(direction(), W, L))
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => {
      draw()
      clearTimeout(refresh.t)
      refresh.t = setTimeout(() => {
        bakeInk()
        draw()
      }, 140)
    })
  }

  // the pointer: near the line it moves the line; anywhere else it moves the light
  let dragging = null
  const pos = (e) => {
    const r = canvas.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = pos(e)
    dragging = Math.abs(p.x - st.split * p.w) < 18 ? 'split' : 'light'
    canvas.setPointerCapture(e.pointerId)
    hint?.classList.add('gone')
    move(e)
  })
  const move = (e) => {
    if (!dragging) return
    const p = pos(e)
    if (dragging === 'split') st.split = Math.min(0.96, Math.max(0.04, p.x / p.w))
    else {
      const dx = (p.x - p.w / 2) / (p.w / 2)
      const dy = (p.y - p.h / 2) / (p.h / 2)
      st.angle = (Math.atan2(-dy, dx) * 180) / Math.PI
      st.height = 72 - 60 * Math.min(1, Math.hypot(dx, dy))
      panel.light(['light'])
    }
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(draw)
  }
  canvas.addEventListener('pointermove', move)
  const up = () => {
    dragging = null
    panel.light([])
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)

  whenNear(fig, async () => {
    try {
      env = await surfaceFor(canvas)
      const mail = MAIL.find((m) => m.id === MAIL_ID)
      const ls = letterFor(mail)
      kit = await fonts([ls.head, ls.body, ls.hand, 'instrumentserif', 'ebgaramond'])
      const { Skia } = env
      material = compileMaterial(Skia)
      clear = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
      white = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))
      looks = mixLooks(MAIL, undefined, 'category', { seeThrough: 0.5 })
      const lib = { kit, images: {}, material }
      pages = recordLetterPages(Skia, lib, mail, looks[MAIL_ID].direction, W, L).pages
      base = packMaterial(materialValues(direction(), W, L))
      bakeInk(true)
      draw()
      live(view)
      new ResizeObserver(() => {
        if (env.resize()) {
          // a new surface is a new GPU context: the ink is baked again in it
          bakeInk(true)
          draw()
        }
      }).observe(canvas)
    } catch (err) {
      console.error('[paper]', err)
      view.dataset.error = String(err)
    }
  })
}
