// Three geometry labs, drawn side-on in SVG from the app's own pure functions:
//   the fold   lib/sheetFold.js layoutSheetView + foldOpens, painted in lib/fold.js paintOrder
//   the flap   lib/flapBend.js flapStrips (and the rigid flap it replaced, for comparison)
//   the stack  lib/shelf.js shelfPose + lib/cylinder.js stackPose, blendPose, curledStrips
// Nothing here is a model of the app: every number on screen comes out of its modules.
import { CATEGORIES, CURL, CYLINDER, LETTER, TUNING } from '@app/src/config.js'
import { CATEGORY_OF, SHELF_ORDER } from '@app/src/data/mail.js'
import { ENVELOPE_TYPES } from '@app/src/look/envelopeTypes.js'
import { paintOrder } from '@app/src/lib/fold.js'
import { FLAP, flapStrips } from '@app/src/lib/flapBend.js'
import { PANEL, foldOpens, layoutSheetView } from '@app/src/lib/sheetFold.js'
import { phoneShelf, shelfPose } from '@app/src/lib/shelf.js'
import { blendPose, curledStrips, drumBlend, stackPose } from '@app/src/lib/cylinder.js'
import ex from 'virtual:excerpts'
import { codePanel, linkLines, seg, slider } from '../lab.js'

const NS = 'http://www.w3.org/2000/svg'
const DEG = Math.PI / 180
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  parent?.appendChild(e)
  return e
}
const f1 = (v) => v.toFixed(1)
const clear = (g) => {
  while (g.firstChild) g.removeChild(g.firstChild)
}
const swatchOf = Object.fromEntries(ENVELOPE_TYPES.map((t) => [t.key, t.swatch]))

// a strip's ends in the y–z plane (fold.js strips: { va, vb, y0, z0, theta, k })
function ends(s) {
  const len = (s.vb - s.va) * (s.k ?? 1)
  return [s.y0, s.z0, s.y0 + len * Math.cos(s.theta), s.z0 + len * Math.sin(s.theta)]
}

// --- the fold ---------------------------------------------------------------------------------
export function mountFold(fig) {
  const svg = fig.querySelector('svg')
  const panel = codePanel(fig.querySelector('.codewrap pre'), ex['paint-order'], [
    ['overlap', /spans|lo\b|hi\b|ym/],
    ['depth', /depthAt|zi|zj|after|indeg/],
  ])
  const st = { f: 0.55, K: 5, order: 'exact', colour: 'panels', flex: 0 }
  const fold = slider(fig.querySelector('[data-k=fold]'), (v) => ((st.f = v), draw()), (v) => `${Math.round(v * 100)}%`)
  const flex = slider(fig.querySelector('[data-k=flex]'), (v) => ((st.flex = v), draw()), (v) => v.toFixed(2))
  seg(fig.querySelector('[data-k=panels]'), (v) => ((st.K = Number(v)), draw()))
  seg(fig.querySelector('[data-k=order]'), (v) => {
    st.order = v
    panel.flash(v === 'exact' ? ['overlap', 'depth'] : [])
    draw()
  })
  seg(fig.querySelector('[data-k=colour]'), (v) => ((st.colour = v), draw()))
  linkLines(fig.querySelector('[data-k=order]'), panel, ['overlap', 'depth'])
  void fold
  void flex

  const W = 350 // the sheet's width, pt
  const P = LETTER.perspective
  const side = el('g', {}, svg)
  const front = el('g', {}, svg)
  const labels = el('g', { class: 'g-labels' }, svg)

  function draw() {
    const L = st.K * PANEL
    const lay = layoutSheetView(L, { u: 0, opens: foldOpens(st.f, st.K), soft: 5, flex: st.flex })
    const strips = lay.strips.filter((s) => s.va < lay.height + 1e-6)
    const ey = (lay.anchor + 0.5) * PANEL
    const order = st.order === 'exact' ? paintOrder(strips, ey, P) : strips.map((_, i) => i)
    const rank = new Array(strips.length)
    order.forEach((i, r) => (rank[i] = r))
    const panelOf = (s) => Math.min(st.K - 1, Math.floor(((s.va + s.vb) / 2) / PANEL))
    clear(side)
    clear(front)
    clear(labels)

    // the side view: y down, z to the right (toward you), the eye far off to the right
    const sx = 250
    const sy = 70
    el('line', { x1: sx, y1: 20, x2: sx, y2: 880, class: 'g-axis' }, side)
    for (const i of order) {
      const s = strips[i]
      const [ya, za, yb, zb] = ends(s)
      const p = panelOf(s)
      const tone = st.colour === 'order' ? `g-ord g-ord-${Math.min(9, Math.floor((rank[i] / strips.length) * 10))}` : p === lay.anchor ? 'g-anchor' : p % 2 ? 'g-pa' : 'g-pb'
      el('line', { x1: f1(sx + za), y1: f1(sy + ya), x2: f1(sx + zb), y2: f1(sy + yb), class: `g-strip ${tone}` }, side)
    }
    el('text', { x: sx - 10, y: 16, class: 'g-label g-end' }, labels).textContent = 'side on'
    el('text', { x: 470, y: sy + ey + 4, class: 'g-label' }, labels).textContent = `eye ${P} pt away →`
    el('line', { x1: 420, y1: sy + ey, x2: 462, y2: sy + ey, class: 'g-eye' }, labels)

    // the front view: each strip projected from (ey, P) and painted in that order. Its front (the
    // printed side) carries lines of text; its back is blank paper.
    const fx = 860
    for (const i of order) {
      const s = strips[i]
      const [ya, za, yb, zb] = ends(s)
      const ka = P / (P - za)
      const kb = P / (P - zb)
      const Ya = sy + ey + (ya - ey) * ka
      const Yb = sy + ey + (yb - ey) * kb
      const ny = -Math.sin(s.theta)
      const nz = Math.cos(s.theta)
      const my = (ya + yb) / 2
      const mz = (za + zb) / 2
      const facing = ny * (ey - my) + nz * (P - mz) > 0
      const p = panelOf(s)
      const lit = 0.55 + 0.45 * Math.abs(Math.cos(s.theta))
      const tone = st.colour === 'order' ? `g-ord g-ord-${Math.min(9, Math.floor((rank[i] / strips.length) * 10))}` : facing ? (p === lay.anchor ? 'g-fa' : 'g-ff') : 'g-fb'
      const quad = `${f1(fx - (W / 2) * ka)},${f1(Ya)} ${f1(fx + (W / 2) * ka)},${f1(Ya)} ${f1(fx + (W / 2) * kb)},${f1(Yb)} ${f1(fx - (W / 2) * kb)},${f1(Yb)}`
      el('polygon', { points: quad, class: `g-face ${tone}`, style: `opacity:${st.colour === 'order' ? 1 : lit.toFixed(3)}` }, front)
      // the text's lines, every 18 pt down the sheet, on the printed side only
      if (facing && st.colour !== 'order') {
        for (let v = Math.ceil((s.va - 30) / 18) * 18 + 30; v < s.vb; v += 18) {
          const t = (v - s.va) / (s.vb - s.va)
          if (t < 0 || t > 1 || (v % PANEL) < 26) continue
          const y = ya + (yb - ya) * t
          const z = za + (zb - za) * t
          const k = P / (P - z)
          const Y = sy + ey + (y - ey) * k
          const len = ((v * 37) % 100) / 100
          el('line', { x1: f1(fx - 140 * k), y1: f1(Y), x2: f1(fx - 140 * k + (180 + 90 * len) * k), y2: f1(Y), class: 'g-text' }, front)
        }
      }
    }
    el('text', { x: fx, y: 16, class: 'g-label g-mid' }, labels).textContent = st.order === 'exact' ? 'as you see it, painted back to front' : 'painted top to bottom instead'
    fig.querySelector('[data-readout]').textContent = `${strips.length} flat strips · ${st.K} panels · panel ${lay.anchor + 1} never moves`
  }
  draw()
}

// --- the flap ---------------------------------------------------------------------------------
export function mountFlap(fig) {
  const svg = fig.querySelector('svg')
  const panel = codePanel(fig.querySelector('.codewrap pre'), ex['flap-angle'], [
    ['bend', /g = 2 \* x|const k|g - 2 \/ 3/],
    ['memory', /memory|const o/],
    ['give', /flex/],
  ])
  const st = { lift: 0.5, give: 0, bend: 1, rigid: true }
  const lift = slider(fig.querySelector('[data-k=lift]'), (v) => ((st.lift = v), draw()), (v) => `${Math.round(v * 180)}°`)
  const give = slider(fig.querySelector('[data-k=give]'), (v) => ((st.give = v), draw()), (v) => (v === 0 ? 'still' : v < 0 ? 'held by its tip' : 'moving on its own'))
  const bend = slider(fig.querySelector('[data-k=bend]'), (v) => ((st.bend = v), draw()), (v) => `× ${v.toFixed(2)}`)
  linkLines(lift.input.closest('.ctl'), panel, ['bend', 'memory'])
  linkLines(give.input.closest('.ctl'), panel, ['give'])
  linkLines(bend.input.closest('.ctl'), panel, ['bend'])
  seg(fig.querySelector('[data-k=rigid]'), (v) => ((st.rigid = v === 'on'), draw()))
  const g = el('g', {}, svg)
  const LEN = 110 // pt: a flap's reach from its crease (envelope.js flapTip, the euro flap)
  const BODY = 172

  function draw() {
    clear(g)
    const theta = st.lift * Math.PI
    const s = 3 // units a pt
    const ox = 60 + LEN * s // the crease, with room to its left for the flap laid open
    const oy = 440
    // where a rigid tip would travel, faintly: a half circle round the crease
    el('path', { d: `M ${ox + LEN * s} ${oy} A ${LEN * s} ${LEN * s} 0 0 0 ${ox - LEN * s} ${oy}`, class: 'g-guide' }, g)
    // the envelope's back, side on: its top edge (the crease) here, its foot to the right
    el('line', { x1: ox, y1: oy, x2: ox + BODY * s, y2: oy, class: 'g-body' }, g)
    el('text', { x: ox + BODY * s, y: oy + 34, class: 'g-label g-end' }, g).textContent = "the envelope's back, side on"
    el('text', { x: ox, y: oy + 34, class: 'g-label g-mid' }, g).textContent = 'crease'
    if (st.rigid) {
      const x = ox + LEN * s * Math.cos(theta)
      const y = oy - LEN * s * Math.sin(theta) - 2
      el('line', { x1: ox, y1: oy - 2, x2: f1(x), y2: f1(y), class: 'g-rigid' }, g)
    }
    // the paper flap: 14 strips, finer toward the crease, each at its own turn
    const strips = flapStrips(theta, st.give * FLAP.maxLag, LEN, st.bend)
    let x = ox
    let y = oy - 2
    const pts = [[x, y]]
    strips.forEach((p) => {
      const len = (p.s1 - p.s0) * s
      x += len * Math.cos(p.phi)
      y -= len * Math.sin(p.phi)
      pts.push([x, y])
    })
    strips.forEach((p, i) => {
      el('line', { x1: f1(pts[i][0]), y1: f1(pts[i][1]), x2: f1(pts[i + 1][0]), y2: f1(pts[i + 1][1]), class: `g-flap ${i % 2 ? 'g-pa' : 'g-pb'}` }, g)
    })
    for (const [px, py] of pts.slice(1, -1)) el('circle', { cx: f1(px), cy: f1(py), r: 3.2, class: 'g-joint' }, g)
    el('text', { x: f1(x + (x < ox ? -14 : 14)), y: f1(y - 10), class: `g-label${x < ox ? ' g-end' : ''}` }, g).textContent = 'tip'
    const tipTurn = strips[strips.length - 1].phi
    const rootTurn = strips[0].phi
    fig.querySelector('[data-readout]').textContent = `crease ${Math.round(rootTurn / DEG)}° · tip ${Math.round(tipTurn / DEG)}° · ${strips.length} strips`
  }
  draw()
}

// --- the stack --------------------------------------------------------------------------------
export function mountStack(fig) {
  const svg = fig.querySelector('svg')
  const panel = codePanel(fig.querySelector('.codewrap pre'), ex['stack-pose'], [['drum', /R|r \*|Math\.(sin|cos)\(a\)/]])
  const st = { zoom: 0, curl: 0, turn: 0 }
  const zoom = slider(fig.querySelector('[data-k=zoom]'), (v) => ((st.zoom = v), draw()), (v) => (v < 0.02 ? 'the shelf' : v > 0.98 ? 'the stack' : `${Math.round(v * 100)}%`))
  const curl = slider(fig.querySelector('[data-k=curl]'), (v) => ((st.curl = v), draw()), (v) => (v < 0.02 ? 'flat' : v.toFixed(2)))
  const turn = slider(fig.querySelector('[data-k=turn]'), (v) => ((st.turn = v), draw()), (v) => `${v.toFixed(1)} envelopes`)
  linkLines(zoom.input.closest('.ctl'), panel, ['drum'])
  const g = el('g', {}, svg)
  const view = { w: 402, h: 874, cy: 430, margin: 100, footer: 114 }
  const CARD = 172

  function draw() {
    clear(g)
    const { frame, params } = phoneShelf(view, TUNING, CARD, true, TUNING.visible, 0)
    const w = drumBlend(st.zoom)
    const sx = 560
    const sy = 0
    // the screen's plane, and the drum the stack's spine bends round (its axis far behind)
    el('line', { x1: sx, y1: 20, x2: sx, y2: 880, class: 'g-axis' }, g)
    el('text', { x: sx + 8, y: 34, class: 'g-label' }, g).textContent = 'the screen'
    if (w > 0.01) el('circle', { cx: sx - CYLINDER.radius, cy: sy + frame.centre, r: CYLINDER.radius - params.depth, class: 'g-drum', style: `opacity:${(w * 0.9).toFixed(2)}` }, g)
    const s = st.turn
    const first = Math.ceil(s - 7)
    for (let i = first; i <= s + 7; i++) {
      const d = i - s
      const id = SHELF_ORDER[((i + 4) % SHELF_ORDER.length + SHELF_ORDER.length) % SHELF_ORDER.length]
      const colour = swatchOf[CATEGORIES[CATEGORY_OF[id]].envelope]
      const a = shelfPose(d, CARD, frame, params)
      const b = stackPose(d, CARD, frame, params, CYLINDER)
      const pose = blendPose(a, b, w, CARD)
      if (pose.opacity < 0.02) continue
      const amp = st.curl * (0.82 + 0.36 * ((Math.abs(i) * 0.618) % 1))
      const pts = []
      if (amp > 0.004) {
        const c = curledStrips(pose, CARD, amp, CURL.bend * DEG, CURL.strips, -88 * DEG, 70 * DEG)
        pts.push([pose.y0, pose.z0])
        for (const st2 of c.strips) {
          const [, , yb, zb] = ends({ ...st2, k: 1 })
          pts.push([yb, zb])
        }
      } else {
        const [ya, za, yb, zb] = ends({ va: 0, vb: CARD, ...pose, k: 1 })
        pts.push([ya, za], [yb, zb])
      }
      el('polyline', { points: pts.map(([y, z]) => `${f1(sx + z)},${f1(sy + y)}`).join(' '), class: `g-card${Math.abs(d) < 0.5 ? ' g-focus' : ''}`, style: `stroke:color-mix(in srgb, ${colour} 62%, #2b1d66);opacity:${pose.opacity.toFixed(2)}` }, g)
      el('circle', { cx: f1(sx + pose.z0), cy: f1(sy + pose.y0), r: 2.6, class: 'g-joint', style: `opacity:${pose.opacity.toFixed(2)}` }, g)
    }
    el('text', { x: sx + 30, y: sy + frame.centre + 4, class: 'g-label' }, g).textContent = 'eye →'
    fig.querySelector('[data-readout]').textContent = w < 0.02 ? 'two shelves, the one in focus flat to you' : w > 0.98 ? `one stack, its spine round a ${CYLINDER.radius} pt drum` : 'tipping into the stack'
  }
  draw()
}
