// The bottle, big, in the lab's views:
//   alone    the live bottle on black (the island's black), as big as the stage allows
//   in-use   David's home screen at true size (1 pt = 1 px) with the open island exactly as the
//            phone draws it: the app's own numbers (src/phone/islandGeometry.js, the square by
//            default) and its own text rule (src/phone/islandText.js): the live bottle in its
//            view, the bar's name and distance printed at the island's foot. Each template has a
//            bar of its own.
//   sheet    every state at island size: 8 directions × upright and flat, as two compass roses
//   lineup   the look on every bottle, upright, so the shapes compare (not a picker: the
//            Templates tab is the only one)
// In the two live views, drag across the stage to swing the needle and feel the slosh.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BOTTLE_SPAN, OPEN, centerX, glRect } from '@phone/islandGeometry.js'
import { LONG_BAR_NAME, WEB_HEADING } from '@phone/config.js'
import { walkLine } from '@phone/format.js'
import { KINDS, TEMPLATES } from '@engine/look.js'
import { profileOf } from '@engine/profile.js'
import { bottleLength } from '@engine/geometry.js'
import homeUrl from '@assets/home.png'
import * as bottle from './engines.js'
import Render from './Render.jsx'
import { fitIslandText } from '@phone/islandText.js'

// The app measures laid-out Text; the lab measures the same words with a canvas.
const ISLAND_FONT = 'system-ui, -apple-system, "Helvetica Neue", sans-serif'
let measureCtx = null
function measure(text, size, f) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  measureCtx.font = `${f.weight} ${size}px ${ISLAND_FONT}`
  measureCtx.letterSpacing = `${f.tracking}px`
  return measureCtx.measureText(text).width
}

// The bar each template points to: real Toronto bars, near and far, short names and long.
const BARS = {
  longneck: { name: 'The Black Bull', metres: 260 },
  tallclear: { name: 'Bar Raval', metres: 1240 },
  steinie: { name: 'Bellwoods Brewery', metres: 640 },
  heritage: { name: 'Cameron House', metres: 920 },
  belgian: { name: 'Bar Hop Brewco', metres: 380 },
  euro: { name: 'Horseshoe Tavern', metres: 45 },
  swingtop: { name: 'Belfast Love Public House', metres: 3100 },
  greenneck: { name: LONG_BAR_NAME, metres: 85 }, // the app's longest name: it has to fit
}
export const barFor = (kind) => BARS[kind] || BARS.longneck

const PAD = 28
const ALONE_DEG_PER_PX = 0.5 // the bottle's ~3× island size here, so a drag turns it less per px
const GL = glRect()
const ISLAND_LEFT = centerX(OPEN.width)

// the widest bottle, as a share of its length (the lineup's cells must hold it)
const WIDEST = (() => {
  let r = 0.3
  for (const k of Object.keys(KINDS)) {
    try {
      const p = profileOf(k)
      const L = bottleLength(k)
      let m = 0
      for (let y = 0; y <= L; y += 1) m = Math.max(m, p.outer(y) || 0)
      if (L > 0) r = Math.max(r, (2 * m) / L)
    } catch {}
  }
  return r
})()

function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    const read = (w, h) => setBox((b) => (b.w === w && b.h === h ? b : { w, h }))
    const r = el.getBoundingClientRect()
    read(Math.round(r.width), Math.round(r.height))
    const ro = new ResizeObserver(([e]) => read(Math.round(e.contentRect.width), Math.round(e.contentRect.height)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return box
}

// words on the lab's ground: light on the dark grounds, dark on the light one
function inkFor(ground) {
  const n = parseInt(String(ground || '#000000').replace('#', '').slice(0, 6), 16) || 0
  const y = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return y > 0.55 ? { '--b-ink': 'rgba(0, 0, 0, 0.82)', '--b-faint': 'rgba(0, 0, 0, 0.5)' } : { '--b-ink': 'rgba(255, 255, 255, 0.88)', '--b-faint': 'rgba(255, 255, 255, 0.46)' }
}

export default function Stage({ design, view, ground }) {
  const root = useRef(null)
  const box = useBox(root)
  const grab = useRef(false)
  const [grabbing, setGrabbing] = useState(false)
  // the look goes on before any view attaches the canvas (child effects run first); setLook
  // ignores a design it already has
  bottle.setLook(design)
  useLayoutEffect(() => bottle.setView(view), [view])
  const live = bottle.isLiveView(view)

  const down = (e) => {
    if (!live || e.button !== 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    bottle.dragStart(e.clientX, view === 'in-use' ? WEB_HEADING.degPerPoint : ALONE_DEG_PER_PX)
    grab.current = true
    setGrabbing(true)
  }
  const move = (e) => grab.current && bottle.dragMove(e.clientX)
  const up = () => {
    if (!grab.current) return
    grab.current = false
    bottle.dragEnd()
    setGrabbing(false)
  }

  let body = null
  if (box.w > 0 && box.h > 0) {
    if (view === 'in-use') body = <Island design={design} />
    else if (view === 'sheet') body = <Sheet box={box} />
    else if (view === 'lineup') body = <Lineup design={design} box={box} />
    else body = <Alone box={box} />
  }
  return (
    <div
      ref={root}
      className={`b-stage b-view-${view}${live ? ' b-live' : ''}${grabbing ? ' grabbing' : ''}`}
      style={inkFor(ground)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
    >
      {body}
    </div>
  )
}

// ---- Alone -----------------------------------------------------------------------------------
function Alone({ box }) {
  const size = Math.max(160, Math.min(900, Math.floor(Math.min(box.w, box.h) - 2 * PAD)))
  const slot = useRef(null)
  useLayoutEffect(() => {
    const el = slot.current
    bottle.attach(el, size)
    return () => bottle.detach(el)
  }, [size])
  return (
    <div className="b-center">
      <div ref={slot} className="b-tile" style={{ width: size, height: size }} />
    </div>
  )
}

// ---- In the island ---------------------------------------------------------------------------
function Island({ design }) {
  const bar = barFor(design.kind)
  const sub = walkLine(bar.metres)
  const fit = useMemo(() => fitIslandText(bar.name, sub, measure), [bar.name, sub])
  const slot = useRef(null)
  useLayoutEffect(() => {
    const el = slot.current
    bottle.attach(el, OPEN.gl)
    return () => bottle.detach(el)
  }, [])
  return (
    <div className="b-scroll">
      <div className="b-phone" style={{ backgroundImage: `url(${homeUrl})` }}>
        <div className="b-island" style={{ left: ISLAND_LEFT, top: OPEN.top, width: OPEN.width, height: OPEN.height, borderRadius: OPEN.radius }}>
          <div ref={slot} className="b-gl" style={{ left: GL.left - ISLAND_LEFT, top: GL.top - OPEN.top, width: GL.width, height: GL.height }} />
          {fit.lines.map((l, i) => (
            <div
              key={i}
              className={`b-line ${l.role}`}
              style={{ top: l.top, height: l.lh, lineHeight: `${l.lh}px`, fontSize: l.size, fontWeight: l.weight, color: l.color, letterSpacing: `${l.tracking}px`, fontFamily: ISLAND_FONT }}
            >
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---- Every state -----------------------------------------------------------------------------
// Two compass roses: each still sits where its needle points (0° is the bar straight ahead).
const ROSE = [315, 0, 45, 270, null, 90, 225, 180, 135]
const POSES = [
  { key: 'upright', label: 'Upright', note: 'in the hand', gravity: bottle.UPRIGHT },
  { key: 'flat', label: 'Flat', note: 'on a table', gravity: bottle.FLAT },
]
const SHEET = { gap: 8, between: 56, caption: 20, note: 30 }

function Sheet({ box }) {
  const g = SHEET
  const byW = (box.w - 2 * PAD - 4 * g.gap - g.between) / 6
  const byH = (box.h - 2 * PAD - 3 * g.caption - 2 * g.gap - g.note) / 3
  const c = Math.max(64, Math.min(OPEN.gl, Math.floor(Math.min(byW, byH))))
  const px = Math.round(OPEN.gl * bottle.pixelRatio()) // drawn at island size, whatever it's shown at
  const cells = useRef({})
  useLayoutEffect(() => {
    const list = []
    for (const p of POSES) for (const a of ROSE) if (a !== null && cells.current[`${p.key}${a}`]) list.push({ el: cells.current[`${p.key}${a}`], angle: a * bottle.DEG, gravity: p.gravity })
    bottle.setSheet(list, px)
    return () => bottle.setSheet(null)
  }, [px])
  const scale = c >= OPEN.gl ? 'At island size' : `At ${Math.round((c / OPEN.gl) * 100)}% of island size`
  return (
    <div className="b-sheet" style={{ '--c': `${c}px`, '--gap': `${g.gap}px`, '--between': `${g.between}px` }}>
      <div className="b-roses">
        {POSES.map((p) => (
          <div key={p.key} className="b-rose">
            {ROSE.map((a) =>
              a === null ? (
                <div key="mid" className="b-rose-mid">
                  <strong>{p.label}</strong>
                  <span>{p.note}</span>
                </div>
              ) : (
                <figure key={a} className="b-cell">
                  <div className="b-cell-art">
                    <canvas ref={(el) => (cells.current[`${p.key}${a}`] = el)} width={px} height={px} />
                  </div>
                  <figcaption>{`${a}°`}</figcaption>
                </figure>
              ),
            )}
          </div>
        ))}
      </div>
      <p className="b-note">{scale}</p>
    </div>
  )
}

// ---- Every bottle ----------------------------------------------------------------------------
const LINEUP = { gap: 10, rowGap: 18, caption: 34 }
function lineupGrid(box, n) {
  let best = null
  for (const rows of [1, 2]) {
    const cols = Math.ceil(n / rows)
    const cellW = Math.floor((box.w - 2 * PAD - (cols - 1) * LINEUP.gap) / cols)
    const byH = (box.h - 2 * PAD - rows * LINEUP.caption - (rows - 1) * LINEUP.rowGap) / rows
    const h = Math.floor(Math.min(byH, cellW / (WIDEST * 1.12)))
    if (!best || h > best.h) best = { rows, cols, cellW, h }
  }
  // the square render, shown so the bottle (BOTTLE_SPAN of it) fills the cell's height; in steps
  // of 16 px so a small resize doesn't redraw them all
  best.D = Math.max(64, Math.floor(best.h / BOTTLE_SPAN / 16) * 16)
  return best
}

function Lineup({ design, box }) {
  const kinds = useMemo(() => [...new Set(TEMPLATES.map((t) => t.design.kind || t.key))], [])
  const g = lineupGrid(box, kinds.length)
  // each bottle in its own glass, unless the look has chosen a glass of its own
  const own = KINDS[design.kind] && KINDS[design.kind].glass
  const designs = useMemo(() => kinds.map((k) => ({ ...design, kind: k, glass: design.glass !== own ? design.glass : (KINDS[k] && KINDS[k].glass) || design.glass })), [design, kinds, own])
  return (
    <div className="b-lineup-scroll">
      <div className="b-lineup" style={{ gridTemplateColumns: `repeat(${g.cols}, ${g.cellW}px)`, '--d': `${g.D}px` }}>
        {designs.map((d, i) => (
          <figure key={kinds[i]} className={kinds[i] === design.kind ? 'b-bottle on' : 'b-bottle'}>
            <div className="b-bottle-art" style={{ width: g.cellW, height: g.h }}>
              <Render design={d} pt={g.D} keep className="b-shot" />
            </div>
            <figcaption>{(KINDS[kinds[i]] && KINDS[kinds[i]].label) || kinds[i]}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
