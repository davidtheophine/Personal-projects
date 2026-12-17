// The explainer's figures. Every poster here is the lab's own: its engine, its fields, its words and
// its templates (the same designs the lab opens on), mounted into the kit's plates. The code panels
// are cut from the real files as they are now, so they can't drift from what's drawn.
/* global Kit */
import { createRoot } from 'react-dom/client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import adapter from '../src/asset/adapter.jsx'
import { Print } from '../src/asset/Stage.jsx'
import { plainInk, usePrint } from '../src/asset/prints.js'
import { sceneFor, sceneKey, withSnap } from '../src/asset/scene.js'
import { Words, wordsLayout } from '../src/asset/words.jsx'
import { example } from '../src/asset/places.js'
import { Engine } from '../src/render/engine.js'
import { paramsFor } from '../src/render/params.js'
import { terrainFor } from '../src/place/snapshot.js'
import { buildFields } from '../src/fields/build.js'
import { strandField, bs } from '../src/fields/strands.js'
import { windVector } from '../src/place/weather.js'
import shadersSrc from '../src/render/shaders.js?raw'
import streamSrc from '../src/fields/stream.js?raw'
import buildSrc from '../src/fields/build.js?raw'
import engineSrc from '../src/render/engine.js?raw'
import wordsSrc from '../src/asset/words.jsx?raw'
import paramsSrc from '../src/render/params.js?raw'
import strandsSrc from '../src/fields/strands.js?raw'

const FILES = {
  'src/render/shaders.js': shadersSrc,
  'src/fields/stream.js': streamSrc,
  'src/fields/build.js': buildSrc,
  'src/render/engine.js': engineSrc,
  'src/asset/words.jsx': wordsSrc,
  'src/render/params.js': paramsSrc,
  'src/fields/strands.js': strandsSrc,
}
const TEMPLATES = Object.fromEntries(adapter.templates().map((t) => [t.key, t.design]))
// the template the hero, the strands figure and the fields figure start from: the lab's first
const MAIN = 'fine'
window.__learn = { drawn: {}, errors: [] }

// --- code panels: real lines, cut between two markers --------------------------------------------
/** from the first line containing `from` to the first after it containing `to` ('=x': exactly x) */
const TILT = [0, 0] // the light stays put: he cut the pointer tilt (2026-12-11)

function cut(file, from, to, after = 0) {
  const lines = FILES[file].split('\n')
  const a = lines.findIndex((l) => l.includes(from))
  const hit = (l) => (to.startsWith('=') ? l.trim() === to.slice(1) : l.includes(to))
  const b = a < 0 ? -1 : lines.findIndex((l, i) => i > a && hit(l))
  if (a < 0 || b < 0) throw new Error(`excerpt: markers not found in ${file}: ${from} … ${to}`)
  return { file, line: a + 1, code: lines.slice(a, b + 1 + after).join('\n') }
}
/** show an excerpt in a .code panel; tags: { tag: RegExp }, lines matching get the tag */
function codePanel(codeEl, ex, tags = {}) {
  const pre = codeEl.querySelector('pre')
  const lines = ex.code.split('\n').map((l) => {
    const t = Object.entries(tags).filter(([, re]) => re.test(l)).map(([k]) => ` @${k}`)
    return t.length ? `${l}${/\/\/.*$/.test(l) ? '' : ' //'}${t.join('')}` : l
  })
  Kit.renderCode(pre, lines.join('\n'))
  const label = codeEl.querySelector('.file span')
  if (label && !label.textContent) label.textContent = `${ex.file}:${ex.line}`
  return { light: (on) => Kit.highlight(pre, on || []) }
}
function linkLines(el, panel, tags) {
  if (!el || !panel || !tags || !tags.length) return
  const on = () => panel.light(tags)
  const off = () => panel.light([])
  el.addEventListener('pointerenter', on)
  el.addEventListener('pointerleave', off)
  el.addEventListener('focusin', on)
  el.addEventListener('focusout', off)
  el.addEventListener('input', on)
}
// static code blocks: <div class="code" data-cut="file|from|to|after">
for (const el of document.querySelectorAll('.code[data-cut]')) {
  const [file, from, to, after] = el.dataset.cut.split('|')
  try {
    codePanel(el, cut(file, from, to, Number(after || 0)))
  } catch (e) {
    window.__learn.errors.push(String(e.message))
  }
}

// --- a poster, drawn live (the lab's Alone view, without its wheel: a page has to scroll) ----------
function useSize(ref) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setSize({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  return size
}
const fitBox = (w, h, a) => (h / w > a ? { w, h: w * a } : { w: h / a, h })
const clampView = (v) => {
  const zoom = Math.max(1, Math.min(16, v.zoom))
  const half = 0.5 / zoom
  return { zoom, x: Math.max(half, Math.min(1 - half, v.x)), y: Math.max(half, Math.min(1 - half, v.y)) }
}

function Poster({ id, design, zoom = 1, focus = [0.5, 0.5] }) {
  const box = useRef(null)
  const canvasRef = useRef(null)
  const engine = useRef(null)
  const size = useSize(box)
  const [scene, setScene] = useState(null)
  const [error, setError] = useState(null)
  const [pan, setPan] = useState(focus)
  const tilt = TILT
  const drag = useRef(null)
  const art = fitBox(size.w, size.h, 1.5)
  const ink = usePrint(design, 360, 256) // the ink under the words, measured on a whole print
  const view = clampView({ zoom, x: pan[0], y: pan[1] })
  const want = sceneKey(design, 768)

  useEffect(() => setPan(focus), [design.place, design.reach, focus[0], focus[1]])
  useEffect(() => {
    let alive = true
    setError(null)
    sceneFor(design, 768)
      .then((s) => alive && setScene(s))
      .catch((e) => alive && setError(String(e.message || e)))
    return () => {
      alive = false
    }
  }, [design.place, design.reach, design.snap])
  const ok = scene && scene.key === want
  const words = useMemo(() => {
    if (!ok) return null
    const d = withSnap(design, scene)
    const P = paramsFor(d, scene, { width: 100, height: 100 })
    return wordsLayout(d, { ...P.facts, at: scene.snap.at }, scene.fields.readings)
  }, [design, scene, ok])

  const frame = useRef(0)
  useEffect(() => {
    if (!ok || !art.w || !canvasRef.current) return
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      if (!engine.current) engine.current = new Engine(canvasRef.current, { preserve: true })
      const dpr = Math.min(window.devicePixelRatio || 1, 2600 / Math.max(art.w, art.h))
      try {
        engine.current.draw(withSnap(design, scene), scene, { width: Math.round(art.w * dpr), height: Math.round(art.h * dpr), dpr, view, tilt, quiet: words && words.quiet })
        window.__learn.drawn[id] = Date.now()
      } catch (e) {
        setError(String(e.message || e))
        window.__learn.errors.push(`${id}: ${e.message || e}`)
      }
    })
  }, [design, scene, ok, view.x, view.y, view.zoom, tilt, art.w, art.h, words])

  const onDown = (e) => {
    if (view.zoom <= 1.01) return
    drag.current = { x: e.clientX, y: e.clientY, view }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e) => {
    if (drag.current) {
      const d = drag.current
      const dx = (e.clientX - d.x) / art.w / d.view.zoom
      const dy = (e.clientY - d.y) / art.h / d.view.zoom
      const v = clampView({ ...d.view, x: d.view.x - dx, y: d.view.y + dy })
      setPan([v.x, v.y])
      return
    }
  }
  const onUp = () => (drag.current = null)

  return (
    <div className="pp-fill" ref={box}>
      <div className={`pp-art pp-${design.kind}`} style={{ width: art.w, height: art.h }}>
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          style={{ cursor: view.zoom > 1.01 ? 'grab' : 'default' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerLeave={() => !drag.current && setTilt([0, 0])}
        />
        {words ? <Words className="pp-words" layout={words} ink={(ink && ink.ink) || plainInk(design)} halo={ink && ink.bg} fills={ink && ink.fills} view={view} /> : null}
        {!ok && !error ? <div className="learn-wait">Fetching the ground…</div> : null}
        {error ? <div className="learn-wait">Couldn’t draw it: {error}</div> : null}
      </div>
    </div>
  )
}

/** run fn once, when el comes within about a screen of the viewport */
function whenNear(el, fn) {
  if (!('IntersectionObserver' in window)) return void fn()
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) {
      io.disconnect()
      fn()
    }
  }, { rootMargin: '120% 0px' })
  io.observe(el)
}

// --- the hero, and some of the templates as the lab prints them --------------------------------------
{
  const el = document.getElementById('hero-poster')
  createRoot(el).render(<Poster id="hero" design={TEMPLATES[MAIN]} />)
}
for (const el of document.querySelectorAll('[data-print]')) {
  whenNear(el, () => createRoot(el).render(<Print design={TEMPLATES[el.dataset.print]} w={420} n={384} />))
}

// --- a template's figure: the poster, its controls, its shader ------------------------------------
// Controls are plain kit markup in the page: .ctl sliders and .tog chips with data-key (the design's
// key), a .seg with data-key, the places' .seg with data-place, a zoom slider with data-zoom, and
// data-tags on any of them (the code lines it lights).
const fmts = {
  approx: (v) => `~${Math.round(v)}`,
  pct: (v) => `${Math.round(v * 100)}%`,
  zoom: (v) => `${v < 9.95 ? v.toFixed(1) : Math.round(v)}×`,
  n2: (v) => v.toFixed(2),
}

function treatment(fig, { tpl, code, tags, focus = [0.5, 0.5] }) {
  const host = fig.querySelector('.poster-host')
  let design = { ...TEMPLATES[tpl] }
  let zoom = 1
  const root = createRoot(host)
  const render = () => root.render(<Poster id={fig.id} design={design} zoom={zoom} focus={focus} />)

  const codeEl = fig.querySelector('.code')
  let panel = null
  if (codeEl && code) {
    try {
      panel = codePanel(codeEl, cut(...code), tags)
    } catch (e) {
      window.__learn.errors.push(String(e.message))
    }
  }

  for (const ctl of fig.querySelectorAll('.ctl')) {
    const input = ctl.querySelector('input')
    const out = ctl.querySelector('b')
    const fmt = fmts[ctl.dataset.fmt] || fmts.n2
    const key = ctl.dataset.key
    if (ctl.hasAttribute('data-zoom')) {
      // zoom runs on a log scale: 1× to 16× over the slider
      const show = () => {
        zoom = 2 ** Number(input.value)
        out.textContent = fmts.zoom(zoom)
      }
      input.addEventListener('input', () => {
        show()
        render()
      })
      show()
    } else {
      if (design[key] != null) input.value = design[key]
      const show = () => (out.textContent = fmt(Number(input.value)))
      input.addEventListener('input', () => {
        design = { ...design, [key]: Number(input.value) }
        show()
        render()
      })
      show()
    }
    linkLines(ctl, panel, (ctl.dataset.tags || '').split(' ').filter(Boolean))
  }
  for (const chip of fig.querySelectorAll('.tog[data-key]')) {
    const key = chip.dataset.key
    chip.classList.toggle('on', design[key] !== false)
    chip.addEventListener('click', () => {
      chip.classList.toggle('on')
      design = { ...design, [key]: chip.classList.contains('on') }
      render()
      if (panel) panel.light((chip.dataset.tags || '').split(' ').filter(Boolean))
    })
    linkLines(chip, panel, (chip.dataset.tags || '').split(' ').filter(Boolean))
  }
  for (const seg of fig.querySelectorAll('.seg[data-key]')) {
    const key = seg.dataset.key
    const mark = () => [...seg.querySelectorAll('button')].forEach((b) => b.classList.toggle('on', b.value === String(design[key])))
    mark()
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button')
      if (!b) return
      design = { ...design, [key]: b.value }
      mark()
      render()
    })
    linkLines(seg, panel, (seg.dataset.tags || '').split(' ').filter(Boolean))
  }
  const places = fig.querySelector('.seg[data-place]')
  if (places) {
    places.addEventListener('click', async (e) => {
      const b = e.target.closest('button')
      if (!b || b.classList.contains('on')) return
      ;[...places.querySelectorAll('button')].forEach((x) => x.classList.toggle('on', x === b))
      const [id, reach] = b.value.split('-')
      const ex = await example(id, reach)
      if (!ex) return
      design = { ...design, place: ex.place, reach: ex.reach, snap: ex.snap, title: '' }
      render()
    })
  }
  whenNear(fig, render)
}

const S = 'src/render/shaders.js'
const FIGS = {
  'fig-strands': {
    tpl: MAIN,
    code: [S, 'export const STRANDS', '=`'],
    tags: {
      lines: /uLines|finest|float m = exp2|so = sp/,
      fray: /fray|uFray|gusts outrun/,
      crisp: /crisp|uCrisp|bulge|\bgap\b|peak|fall/,
      rain: /rain/,
      shine: /uSheen|gloss|sharp|clear|\bkk\b|Hh|shiny/,
      zoom: /finest|float vis|float so|exp2\(o\)/,
      colour: /uColourMode|rampOK\(|tint|uWarmOK|uColdOK|wet|cloud\b/,
    },
  },
}
for (const [id, spec] of Object.entries(FIGS)) {
  const fig = document.getElementById(id)
  if (fig) treatment(fig, spec)
}

// --- the fields: from the forecast's points to the field the shaders read --------------------------
// Drawn here in 2D, from the lab's own terrain, buildFields and stream function, over the whole
// square (the poster prints its middle two thirds).
{
  const fig = document.getElementById('fig-fields')
  const canvas = fig.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  let mode = 'ground'
  let place = 'vancouver-sky'
  let data = null
  const captions = fig.querySelectorAll('.cap [data-step]')

  async function load(id) {
    const [p, reach] = id.split('-')
    const ex = await example(p, reach)
    const terrain = await terrainFor(ex.place, ex.reach, 768)
    const fields = buildFields(terrain, ex.snap, ex.place, ex.reach)
    // Strands' own field, at the template's Ground: the stream lines moved across the wind by the height
    const lo = Math.min(terrain.lo, terrain.hi - 4)
    const hi = Math.max(terrain.hi, lo + 4)
    const psiSpan = Math.max(1e-6, fields.psi.hi - fields.psi.lo) * (2 / 3)
    const T = TEMPLATES[MAIN]
    const SF = strandField(terrain, fields, { bend: T.ground ?? 0.25, smear: T.smear ?? 0.45, lo, hi, tRange: [fields.temp.min, fields.temp.max], psiSpan })
    return { ex, terrain, fields, SF }
  }

  const M = 0.05 // the margin round the square, as a share of the canvas
  function draw() {
    if (!data) return
    const { ex, terrain, fields, SF } = data
    const W = canvas.width
    const H = canvas.height
    const img = ctx.createImageData(W, H)
    const px = img.data
    // the square, as big as the height allows, in the middle
    const side = H * (1 - 2 * M)
    const left = (W - side) / 2
    const top = H * M
    const { n, m } = terrain
    const lo = terrain.lo
    const hi = Math.max(terrain.hi, lo + 4)
    const fn = fields.n
    const at = (arr, stride, ch, u, v, N) => {
      // bilinear in a grid of N × N (rows south to north)
      const x = Math.max(0, Math.min(N - 1.001, u * N - 0.5))
      const y = Math.max(0, Math.min(N - 1.001, v * N - 0.5))
      const i = Math.floor(x)
      const j = Math.floor(y)
      const tx = x - i
      const ty = y - j
      const g = (a, b) => arr[(b * N + a) * stride + ch]
      return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - ty) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * ty
    }
    const hAt = (u, v) => {
      const x = Math.max(0, Math.min(n - 1, Math.round(u * n - 0.5)))
      const y = Math.max(0, Math.min(m - 1, Math.round(v * m - 0.5)))
      return terrain.data[y * n + x]
    }
    const psiSpan = Math.max(1e-6, fields.psi.hi - fields.psi.lo) * (2 / 3)
    const step = psiSpan / 34
    // 34 lines across the poster: ψ in steps, or Strands' run (already in strands across the poster)
    const fAt = (u, v) => (mode === 'bent' ? bs(SF.data, SF.n, 0, u, v) * 34 : at(fields.wind, 4, 2, u, v, fn) / step)
    const sp = fields.speed
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4
        const u = (x - left) / side
        const v = 1 - (y - top) / side
        if (u < 0 || u > 1 || v < 0 || v > 1) {
          px[k + 3] = 0
          continue
        }
        // the ground: grey land, lit from the north-west, and pale sea
        const h = hAt(u, v)
        const e = 1.2 / n
        const dzx = hAt(u + e, v) - hAt(u - e, v)
        const dzy = hAt(u, v + e) - hAt(u, v - e)
        const metres = terrain.n * terrain.metres
        const shade = Math.max(-1, Math.min(1, ((-dzx + dzy) / (2 * e * metres)) * 1.6))
        let r, g, b
        if (h <= 0.5) {
          r = 214
          g = 222
          b = 229
        } else {
          const t = Math.max(0, Math.min(1, (h - Math.max(lo, 0)) / (hi - Math.max(lo, 0))))
          const l = 236 - 120 * t + 34 * shade
          r = l
          g = l
          b = l + 2
        }
        if (mode !== 'ground') {
          // fade the ground back so the wind reads over it
          r = 255 - (255 - r) * 0.45
          g = 255 - (255 - g) * 0.45
          b = 255 - (255 - b) * 0.45
        }
        if (mode === 'field') {
          const wu = at(fields.wind, 4, 0, u, v, fn)
          const wv = at(fields.wind, 4, 1, u, v, fn)
          const s = Math.max(0, Math.min(1, (Math.hypot(wu, wv) - sp.min) / Math.max(0.5, sp.max - sp.min)))
          // slow pale, fast a deep violet (the kit's accent family)
          r = r * (1 - 0.75 * s) + 74 * 0.75 * s
          g = g * (1 - 0.75 * s) + 52 * 0.75 * s
          b = b * (1 - 0.75 * s) + 160 * 0.75 * s
        }
        if (mode === 'lines' || mode === 'bent') {
          const f = fAt(u, v)
          const d = 1 / side
          const gx = (fAt(u + d, v) - fAt(u - d, v)) / 2
          const gy = (fAt(u, v + d) - fAt(u, v - d)) / 2
          const gl = Math.max(1e-7, Math.hypot(gx, gy))
          const dist = Math.abs(((f + 0.5) % 1 + 1) % 1 - 0.5) / gl
          const line = 1 - Math.max(0, Math.min(1, (dist - 0.6) / 1.0))
          r = r * (1 - line) + 43 * line
          g = g * (1 - line) + 29 * line
          b = b * (1 - line) + 102 * line
        }
        px[k] = r
        px[k + 1] = g
        px[k + 2] = b
        px[k + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    const toX = (u) => left + u * side
    const toY = (v) => top + (1 - v) * side
    const dpr = W / canvas.clientWidth
    // the forecast's points (corner to corner of the square), each an arrow the way the wind blows
    if (mode === 'points' || mode === 'field') {
      const g = ex.snap.g
      const A = ex.snap.air
      let vmax = 1
      for (let i = 0; i < g * g; i++) vmax = Math.max(vmax, A.ws[i] || 0)
      const pts = []
      if (mode === 'points') {
        for (let j = 0; j < g; j++)
          for (let i = 0; i < g; i++) {
            const w = windVector((A.ws[j * g + i] ?? 0) / 3.6, A.wd[j * g + i] ?? 0)
            pts.push({ u: g === 1 ? 0.5 : i / (g - 1), v: g === 1 ? 0.5 : j / (g - 1), wu: w.u, wv: w.v, s: (A.ws[j * g + i] || 0) / vmax })
          }
      } else {
        const k = 18
        for (let j = 0; j < k; j++)
          for (let i = 0; i < k; i++) {
            const u = (i + 0.5) / k
            const v = (j + 0.5) / k
            const wu = at(fields.wind, 4, 0, u, v, fn)
            const wv = at(fields.wind, 4, 1, u, v, fn)
            pts.push({ u, v, wu, wv, s: (Math.hypot(wu, wv) * 3.6) / vmax, small: true })
          }
      }
      ctx.save()
      ctx.lineCap = 'round'
      for (const p of pts) {
        const len = Math.hypot(p.wu, p.wv) || 1
        const dx = p.wu / len
        const dy = -p.wv / len
        const L = (p.small ? 16 : 34) * dpr * (0.25 + 0.75 * Math.min(1, p.s))
        const x = toX(p.u)
        const y = toY(p.v)
        ctx.strokeStyle = p.small ? 'rgba(255,255,255,0.9)' : '#2b1d66'
        ctx.fillStyle = ctx.strokeStyle
        ctx.lineWidth = (p.small ? 1.3 : 2) * dpr
        ctx.beginPath()
        ctx.moveTo(x - (dx * L) / 2, y - (dy * L) / 2)
        ctx.lineTo(x + (dx * L) / 2, y + (dy * L) / 2)
        ctx.stroke()
        const hx = x + (dx * L) / 2
        const hy = y + (dy * L) / 2
        const a = (p.small ? 4 : 7) * dpr
        ctx.beginPath()
        ctx.moveTo(hx, hy)
        ctx.lineTo(hx - dx * a - dy * a * 0.6, hy - dy * a + dx * a * 0.6)
        ctx.lineTo(hx - dx * a + dy * a * 0.6, hy - dy * a - dx * a * 0.6)
        ctx.closePath()
        ctx.fill()
        if (!p.small) {
          ctx.beginPath()
          ctx.arc(x - (dx * L) / 2, y - (dy * L) / 2, 2.4 * dpr, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
    }
    // the poster's part of the square: its middle two thirds, the whole height
    ctx.save()
    ctx.setLineDash([5 * dpr, 5 * dpr])
    ctx.strokeStyle = 'rgba(0,0,0,0.38)'
    ctx.lineWidth = 1 * dpr
    ctx.strokeRect(toX(1 / 6), toY(1), toX(5 / 6) - toX(1 / 6), toY(0) - toY(1))
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(0,0,0,0.5)'
    ctx.font = `${12 * dpr}px "Geist Mono", ui-monospace, monospace`
    ctx.fillText('the poster', toX(1 / 6) + 6 * dpr, toY(1) - 6 * dpr)
    ctx.restore()
    window.__learn.drawn['fig-fields'] = Date.now()
  }

  const setMode = (m) => {
    mode = m
    for (const b of fig.querySelectorAll('.seg[data-mode] button')) b.classList.toggle('on', b.value === m)
    captions.forEach((c) => c.classList.toggle('on', c.dataset.step === m))
    draw()
  }
  fig.querySelector('.seg[data-mode]').addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (b) setMode(b.value)
  })
  fig.querySelector('.seg[data-place]').addEventListener('click', async (e) => {
    const b = e.target.closest('button')
    if (!b || b.value === place) return
    place = b.value
    for (const x of fig.querySelectorAll('.seg[data-place] button')) x.classList.toggle('on', x === b)
    data = await load(place)
    draw()
  })
  const codeEl = fig.querySelector('.code')
  if (codeEl) codePanel(codeEl, cut('src/fields/stream.js', '// The stream function of a flow', 'const hEdge'))
  const size = () => {
    const r = canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(r.width * dpr)
    canvas.height = Math.round(r.height * dpr)
    draw()
  }
  whenNear(fig, async () => {
    data = await load(place)
    size()
    setMode(mode)
  })
  addEventListener('resize', () => data && size())
}
