// The print big, in each view.
//   Alone: drawn live. Wheel or pinch zooms (up to 16×, toward the pointer), drag pans; double-click
//     goes back to the whole print. (The light no longer follows the pointer: he cut it, 2026-12-11.)
//     In the lab, a click on the words picks that piece (the name, the temperature, the sky, the
//     small print) and a dial beside it sizes it; Escape or a click off the words lets it go.
//   In use: framed on a wall beside the same look at another place.
//   Sheet: the same look at six other places.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Engine } from '../render/engine.js'
import { paramsFor } from '../render/params.js'
import { aspectOf, plainInk, usePrint } from './prints.js'
import { sceneFor, withSnap } from './scene.js'
import { Words, boxesOfPiece, pieceAt, piecesOf, wordsLayout } from './words.jsx'
import { example, sheetPlaces } from './places.js'
import { pick, usePick } from './pick.js'
import { SizeDial } from './Sizes.jsx'

const MAX_ZOOM = 16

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

/** the biggest art box of this aspect (h / w) inside w × h */
const fitBox = (w, h, a) => (h / w > a ? { w, h: w * a } : { w: h / a, h })

const clampView = (v) => {
  const zoom = Math.max(1, Math.min(MAX_ZOOM, v.zoom))
  const half = 0.5 / zoom
  return { zoom, x: Math.max(half, Math.min(1 - half, v.x)), y: Math.max(half, Math.min(1 - half, v.y)) }
}

// --- Alone: the live one ---
function Alone({ design, update }) {
  const editable = !!update // (the lab's: the release page has one layout)
  const box = useRef(null)
  const canvasRef = useRef(null)
  const engine = useRef(null)
  const size = useSize(box)
  const [scene, setScene] = useState(null)
  const [error, setError] = useState(null)
  const [view, setView] = useState({ x: 0.5, y: 0.5, zoom: 1 })
  const tilt = TILT
  const drag = useRef(null)
  const a = aspectOf(design.kind)
  const art = fitBox(size.w, size.h, a)
  const ink = usePrint(design, 360, 256) // for the ink under the words (measured on a whole print)

  // a new place or moment: fetch its scene; a new place or kind: back to the whole print
  const where = `${design.kind}|${design.place && design.place.lat},${design.place && design.place.lon}|${design.reach}`
  useEffect(() => setView({ x: 0.5, y: 0.5, zoom: 1 }), [where])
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

  // the words, laid out once per design and scene (they don't depend on the view)
  const laid = useMemo(() => {
    if (!scene) return null
    const d = withSnap(design, scene)
    const P = paramsFor(d, scene, { width: 100, height: 100 })
    const facts = { ...P.facts, at: scene.snap.at }
    return { design: d, facts, readings: scene.fields.readings, layout: wordsLayout(d, facts, scene.fields.readings) }
  }, [design, scene])
  const words = laid && laid.layout
  // the picked piece (and the print it's on, for the Words folder's row)
  const { piece } = usePick()
  const [hover, setHover] = useState(null)
  useEffect(() => {
    if (editable && laid) pick.set({ ctx: laid })
  }, [laid, editable])
  useEffect(() => {
    if (!editable) return undefined
    const onKey = (e) => e.key === 'Escape' && pick.get().piece && pick.set({ piece: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editable])
  const picked = editable && piece && piecesOf(words).includes(piece) ? piece : null

  // draw: whenever anything changes, once a frame at most
  const frame = useRef(0)
  useEffect(() => {
    if (!scene || !art.w || !canvasRef.current) return
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      if (!engine.current) engine.current = new Engine(canvasRef.current, { preserve: true })
      const dpr = Math.min(window.devicePixelRatio || 1, 2600 / Math.max(art.w, art.h))
      const width = Math.round(art.w * dpr)
      const height = Math.round(art.h * dpr)
      try {
        engine.current.draw(withSnap(design, scene), scene, { width, height, dpr, view, tilt, quiet: words && words.quiet })
      } catch (e) {
        setError(String(e.message || e))
      }
      window.__stage = { drawn: Date.now(), kind: design.kind, view, width, height, words }
    })
  }, [design, scene, view, tilt, art.w, art.h, words])

  // zoom toward the pointer, pan by dragging
  const local = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return undefined
    const onWheel = (e) => {
      e.preventDefault()
      const [px, py] = local(e)
      setView((v) => {
        const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022))
        const zoom = Math.max(1, Math.min(MAX_ZOOM, v.zoom * k))
        const ax = v.x + (px - 0.5) / v.zoom
        const ay = v.y + (0.5 - py) / v.zoom
        return clampView({ zoom, x: ax - (px - 0.5) / zoom, y: ay - (0.5 - py) / zoom })
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [scene])
  // a point on the print, in the words' units (1000 × 1500), through the view
  const toPoster = (e) => {
    const [px, py] = local(e)
    const vw = 1000 / view.zoom
    const vh = 1500 / view.zoom
    return [view.x * 1000 - vw / 2 + px * vw, (1 - view.y) * 1500 - vh / 2 + py * vh]
  }
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, view, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (d) {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return // (a click, not yet a drag)
      d.moved = true
      const dx = (e.clientX - d.x) / art.w / d.view.zoom
      const dy = (e.clientY - d.y) / art.h / d.view.zoom
      setView(clampView({ ...d.view, x: d.view.x - dx, y: d.view.y + dy }))
      return
    }
    if (editable && words) setHover(pieceAt(words, ...toPoster(e)))
  }
  const onUp = (e) => {
    const d = drag.current
    drag.current = null
    // a click: the piece of the words under it, or none
    if (d && !d.moved && editable && words) pick.set({ piece: pieceAt(words, ...toPoster(e)) })
  }

  // the words' ink (white, or black on a pale print): theirs, and their outlines'
  const inkNow = (ink && ink.ink) || plainInk(design)
  // the outlines and the dial: in the words' units through the view, and the dial beside the piece
  const vw = 1000 / view.zoom
  const vh = 1500 / view.zoom
  const vx = view.x * 1000 - vw / 2
  const vy = (1 - view.y) * 1500 - vh / 2
  const PAD = 11 // (an outline's room round the letters, in the words' units)
  const outline = (p, cls) =>
    boxesOfPiece(words, p).map((b, i) => <rect key={`${cls}${i}`} className={cls} x={b.x0 - PAD} y={b.top - PAD} width={b.x1 - b.x0 + 2 * PAD} height={b.bottom - b.top + 2 * PAD} rx={5} />)
  let pop = null
  if (picked && art.w) {
    const bs = boxesOfPiece(words, picked)
    const sx = (x) => (size.w - art.w) / 2 + ((x - vx) / vw) * art.w
    const sy = (y) => (size.h - art.h) / 2 + ((y - vy) / vh) * art.h
    const x0 = Math.min(...bs.map((b) => b.x0))
    const top = Math.min(...bs.map((b) => b.top))
    const bottom = Math.max(...bs.map((b) => b.bottom))
    const W = POP_W
    const H = POP_H
    // under the outline (over it, if there's no room under), its left edge on the outline's
    const below = sy(bottom + PAD) + 8
    const y = below + H < size.h - 8 ? below : sy(top - PAD) - 8 - H
    pop = { left: Math.max(8, Math.min(size.w - W - 8, sx(x0 - PAD))), top: Math.max(8, Math.min(size.h - H - 8, y)) }
  }

  return (
    <div className="pp-fill" ref={box}>
      <div className={`pp-art pp-${design.kind}`} style={{ width: art.w, height: art.h }}>
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          style={{ cursor: hover ? 'pointer' : view.zoom > 1 ? 'grab' : editable ? 'default' : 'zoom-in' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={() => setHover(null)}
          onDoubleClick={() => setView({ x: 0.5, y: 0.5, zoom: 1 })}
        />
        {words ? <Words className="pp-words" layout={words} ink={inkNow} halo={ink && ink.bg} fills={ink && ink.fills} view={view} /> : null}
        {words && editable && (hover || picked) ? (
          <svg className="pp-picks" viewBox={`${vx} ${vy} ${vw} ${vh}`} preserveAspectRatio="none" aria-hidden="true" style={{ color: inkNow }}>
            {hover && hover !== picked ? outline(hover, 'hover') : null}
            {picked ? outline(picked, 'on') : null}
          </svg>
        ) : null}
        {!scene && !error ? <div className="pp-wait">Fetching the ground and the weather…</div> : null}
        {error ? <div className="pp-wait">Couldn’t draw it: {error}</div> : null}
      </div>
      {view.zoom > 1.01 ? <div className="pp-zoom">{`${view.zoom < 9.95 ? view.zoom.toFixed(1) : Math.round(view.zoom)}× · double-click for the whole print`}</div> : null}
      {pop ? (
        <div className="pp-size-pop" style={{ left: pop.left, top: pop.top, width: POP_W }} onPointerDown={(e) => e.stopPropagation()}>
          <SizeDial piece={picked} design={design} update={update} ctx={laid} id="size.pop" />
        </div>
      ) : null}
    </div>
  )
}
const POP_W = 260
const POP_H = 44

/** a print drawn off screen, with its words (for thumbnails, the Sheet and In use) */
const TILT = [0, 0] // the eye straight over the print

export function Print({ design, w = 200, n = 256, className, style, view = null }) {
  const p = usePrint(design, w, n, 2, view)
  const a = aspectOf(design.kind)
  return (
    <div className={['pp-print', `pp-${design.kind}`, className].filter(Boolean).join(' ')} style={{ aspectRatio: `${1} / ${a}`, ...style }}>
      {p && p.url ? <img src={p.url} alt="" draggable={false} /> : <div className={p && p.failed ? 'pp-print-wait failed' : 'pp-print-wait'} />}
      {p && p.layout ? <Words className="pp-words" layout={p.layout} ink={p.ink} halo={p.bg} fills={p.fills} view={view || undefined} /> : null}
    </div>
  )
}

// --- In use ---
function useExample(id, reach) {
  const [ex, setEx] = useState(null)
  useEffect(() => {
    let alive = true
    example(id, reach).then((x) => alive && setEx(x))
    return () => {
      alive = false
    }
  }, [id, reach])
  return ex
}
const onPlace = (design, ex) => (ex ? { ...design, place: ex.place, reach: ex.reach, snap: ex.snap, title: '' } : null)

function InUse({ design }) {
  const others = sheetPlaces(design.reach, design.place)
  const ex = useExample(others[0].id, others[0].reach)
  const other = onPlace(design, ex)
  return (
    <div className="pp-wall">
      <div className="pp-frame big">
        <Print design={design} w={900} n={512} />
      </div>
      {other ? (
        <div className="pp-frame small">
          <Print design={other} w={620} n={384} />
        </div>
      ) : null}
    </div>
  )
}

// --- Sheet ---
function Sheet({ design }) {
  const places = sheetPlaces(design.reach, design.place)
  return (
    <div className="pp-sheet">
      <div className="pp-sheet-grid pp-sheet-tall">
        {places.map((p) => (
          <SheetItem key={p.id} design={design} id={p.id} reach={p.reach} />
        ))}
      </div>
    </div>
  )
}
function SheetItem({ design, id, reach }) {
  const ex = useExample(id, reach)
  const d = onPlace(design, ex)
  return d ? <Print design={d} w={420} n={384} /> : <div className={`pp-print-wait pp-${design.kind}`} />
}

export default function Stage({ design, view, update }) {
  if (!design || !design.place) return null
  if (view === 'in-use') return <InUse design={design} />
  if (view === 'sheet') return <Sheet design={design} />
  return <Alone design={design} update={update} />
}
