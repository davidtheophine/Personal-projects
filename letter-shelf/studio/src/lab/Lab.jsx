// The Stamp Lab: art stamps from the works David picked from museums' public domain — what each
// looks like printed the ways real stamps were, on real stamp shapes and papers, with real
// stamps' marks on them. Two views (the switch in the top bar):
//   Board   every work as a stamp, laid out on a board (each as he last left it, or in its own
//           look to begin with), or every stamp he's saved. Click one to work on it.
//   Studio  the template every exploration uses: the works (and the saved) on the left, the stamp
//           in the middle with suggested ways of it under it, its controls on the right — picture,
//           print, colour, inks, frame and type, shape, finish, words — each lockable, each takeable
//           From… a saved stamp. Save (S) adds it to Saved (src/look/savedStamps.json).
// Works come in through the Artworks tab's box (museum links: src/look/art/picks.json). A batch
// Claude makes arrives as the suggestions (its inbox, .cache/stamp-inbox.json). The lab keeps
// itself in src/look/stampLab.json.
//   ?scratch   scratch files instead of his (.cache/lab-scratch), for tests
//   ?readonly  writes nothing
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { MAIL } from '@app/src/data/mail.js'
import { FONTS } from '@app/src/look/fonts.js'
import { POSTER_FONTS, POSTER_FORMATS, POSTER_FRAME, POSTER_TEXTURE, posterFor } from '@app/src/look/posters.js'
import { addArtworks, artwork, creditLine, fullCredit, titleOf } from '@app/src/look/art/library.js'
import { ARTWORK_PARAMS, BACKINGS, BACKING_LABELS, DEEP_INKS, INK_BLACK, PAPER, PROCESS_LABELS, PROCESS_ORDER, RISO_BLACK, RISO_INKS, RISO_PAIRS, TEXT_LABELS, TEXT_MODES, TONE_INKS, inksFor, ownPalette, wholeOf } from '@app/src/look/posterArtworks.js'
import { countryOf, rateOf, senderFor } from '@app/src/look/art/places.js'
import { clampCrop, windowOf } from '@app/src/look/art/analyse.js'
import { ENVELOPE_SIZE, artGeometry, artReady, boardReady, boot, drawPreview, envelopeOf, fontVersion, fontsOf, loadArt, makePreview, onArt, onFont, printForDownload, printedThumb, setEnvelopes, stampSizeOf, thumb, wantFonts } from './render.js'
import { ASPECTS, FORMAT_LABELS, PERFS, aspectOf, artTemplates, heroOf, keyOf, nameOf, suggest, templateKeyOf, withAspect } from './vary.js'
import Sidebar from '../explorer/Sidebar.jsx'
import Suggestions from '../explorer/Suggestions.jsx'
import { Choices, Field, Row, SaveMark, Section, Segmented, Slider, Swatches, Toggle } from '../explorer/controls.jsx'
import StampField, { FIELD_LOOK, STAGE_INSET, TURNS, TURNS_ENVELOPES, isLight } from './Field.jsx'
import FieldPanel from './FieldPanel.jsx'
import { ARRANGEMENTS } from '@app/src/lib/arrange.js'
import { ENVELOPE_TYPES } from '@app/src/look/envelopeTypes.js'
import { HOSTED, artUrl, downloadCanvas, hostedGet, hostedPost } from './hosted.js'

const byId = Object.fromEntries(MAIL.map((m) => [m.id, m]))
const NESTED = ['palette', 'params', 'texture', 'perf']
const ROLES = [
  ['ground', 'Paper'],
  ['a', 'Ink A'],
  ['b', 'Ink B'],
  ['type', 'Type'],
]
const GROUNDS = [
  ['#0B0B0C', 'Black'],
  ['#8C7A63', 'Kraft'],
  ['#ECECE9', 'Light'],
]
const VIEWS = [
  ['stamp', 'Stamp'],
  ['envelope', 'On the envelope'],
  ['sheet', 'Sheet'],
]
const MODES = [
  ['board', 'Board'],
  ['studio', 'Studio'],
]
const SUGGEST = 8 // suggestions in a row
// the processes in the order the lab lists them (each stored by its index)
const PROCESSES = PROCESS_ORDER.map((i) => [i, PROCESS_LABELS[i]])
const PROCESS_NOTES = {
  0: 'Photogravure: full colour in continuous tone, as art stamps were printed. Its fine screen shows only up close.',
  1: 'Lithography: four inks in a fine rosette, as most stamps are printed now.',
  2: 'Its own five colours, a flat plate of ink each, meeting softly.',
  3: 'Two drums: a dark ink for the drawing, a spot colour for the tones, with riso’s grain.',
  4: 'Two inks: the dark one in the shadows, the tone ink through the middle.',
  5: 'Recess printing: lines cut in a plate, printed raised in one ink.',
  6: 'Photogravure in a single deep ink, as classic stamps were.',
}
// (the words on the picture first; the gallery and band frames, which set them on paper, last)
const FRAMES = [
  [1, 'Full'],
  [3, 'Place'],
  [4, 'Clean'],
  [0, 'Gallery'],
  [2, 'Band'],
]
// a design that's still in the banded gallery frame only because that was the old default (from
// before the words went on the picture): its words go on the picture now
const unbanded = (d) => (d && d.motif === 'artwork' && Math.round((d.params && d.params.frame) ?? 0) === 0 && d.backing === undefined ? { ...d, params: { ...d.params, frame: 1 } } : d)
const PAPERS_SET = { white: PAPER, warm: '#F6F1E7', ivory: '#F0EADB', grey: '#EEEDE9', bright: '#FFFFFF' }
const byName = (list) => Object.fromEntries(list.map((i) => [i.name.toLowerCase(), i.hex]))
const DEEP_SET = byName(DEEP_INKS)
const TONE_SET = byName(TONE_INKS)
const RISO_SET = { black: RISO_BLACK, ...byName(RISO_INKS) }
const TYPE_SET = { black: INK_BLACK, ...byName(DEEP_INKS.slice(1, 6)), white: PAPER }
const EDGES = [
  ['perf', 'Perforated'],
  ['fine', 'Fine perf'],
  ['diecut', 'Die-cut'],
  ['imperf', 'Imperforate'],
]
const OUTLINES = [
  ['rect', 'Rectangle'],
  ['circle', 'Round'],
  ['oval', 'Oval'],
]

const query = new URLSearchParams(location.search)
const SCRATCH = query.has('scratch')
const READONLY = query.has('readonly')
const OPEN_BOARD = query.has('board') || HOSTED // lab.html?board opens on the Board (hosted, always)
const api = (path) => (SCRATCH ? `${path}?scratch=1` : path)
const getJSON = (path) => (HOSTED ? hostedGet(path) : fetch(api(path), { cache: 'no-store' }).then((r) => r.json()))
const post = (path, body) => (READONLY ? Promise.resolve({ ok: true }) : HOSTED ? hostedPost(path, body) : fetch(api(path), { method: 'POST', body: JSON.stringify(body) }))

const newId = (p = 's') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// a design with a patch over it: nested fields field by field; null removes a field
function patched(cur, patch) {
  const out = { ...(cur || {}) }
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k]
    else if (NESTED.includes(k) && typeof v === 'object') out[k] = { ...(out[k] || {}), ...v }
    else out[k] = v
  }
  return out
}

// a name not already taken: "Ewer · gravure", then "Ewer · gravure 2"…
function uniqueName(base, saved) {
  const taken = new Set(saved.map((s) => s.name))
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}

const asSuggestions = (designs) => designs.map((design) => ({ id: newId('g'), design }))
const isArt = (d) => !!(d && d.motif === 'artwork' && d.art)

// --- thumbnails: made one at a time between frames, cached by what they show ------------------
const thumbs = new Map()
const queue = []
let pumping = false
// (an art stamp drawn before its image came is its mosaic: drawn again once the image is in)
const thumbKey = (mail, design, k, how = 'flat') => `${how}|${mail.id}|${k}|${isArt(design) ? ((how === 'printed' ? boardReady(design.art) : artReady(design.art)) ? 'art' : 'wait') : ''}|${fontVersion()}|${JSON.stringify(design || {})}`
function pump() {
  if (pumping) return
  pumping = true
  const step = () => {
    const job = queue.shift()
    if (!job) {
      pumping = false
      return
    }
    if (!thumbs.has(job.key)) {
      try {
        thumbs.set(job.key, job.how === 'printed' ? printedThumb(job.mail, job.design, job.k) : thumb(job.mail, job.design, job.k))
      } catch (e) {
        console.error('[lab] thumb failed', job.key, e)
        thumbs.set(job.key, null)
      }
    }
    for (const f of job.done) f(thumbs.get(job.key))
    setTimeout(step, 0)
  }
  setTimeout(step, 0)
}
function useThumb(mail, design, k, how = 'flat') {
  const key = thumbKey(mail, design, k, how)
  const [url, setUrl] = useState(() => thumbs.get(key) || null)
  useEffect(() => {
    let live = true
    // the picture this thumbnail wants, fetched when it's wanted (the collection's images are
    // thirty megabytes: the board never asks for the ones it doesn't show)
    if (isArt(design)) {
      loadArt(design.art, how === 'printed' ? 'md' : 'sm')
      wantFonts(fontsOf(design))
    }
    if (thumbs.has(key)) {
      setUrl(thumbs.get(key))
      return undefined
    }
    setUrl(null)
    const job = queue.find((j) => j.key === key) || { key, mail, design, k, how, done: [] }
    const done = (u) => live && setUrl(u)
    job.done.push(done)
    if (!queue.includes(job)) queue.push(job)
    pump()
    return () => {
      live = false
      // nobody left waiting for it (its stamp went off screen): it doesn't hold up the rest
      job.done = job.done.filter((f) => f !== done)
      if (!job.done.length) {
        const i = queue.indexOf(job)
        if (i >= 0) queue.splice(i, 1)
      }
    }
  }, [key, mail, design, k, how])
  return url
}

const PreviewMail = createContext(MAIL[0])
const ArtVersion = createContext(0)
const THUMB_K = 2.4
// who a stamp is posted by: its own sender (`from`: its words theirs), or else its work's own
// (senderFor) — so the same stamp says the same place wherever it's shown, and the stamps of a
// collection come from all over
const mailOf = (design, fallback) => (design && byId[design.from]) || (design && design.art ? senderFor(design.art) : fallback)
function ItemThumb({ item }) {
  const mail = mailOf(item.design, useContext(PreviewMail))
  useContext(ArtVersion) // (redrawn when an artwork's image arrives)
  const url = useThumb(mail, item.design, THUMB_K)
  return url ? <img src={url} alt="" /> : <span className="x-thumb-wait" />
}

// --- the board: the field (Field.jsx), its panel (FieldPanel.jsx) ---------------------------------
// how the field shows each stamp, and what's in it (the top bar's switches)
const SHOWS = [
  ['stamps', 'Stamps'],
  ['envelopes', 'Envelopes'],
  ['mixed', 'Mixed'],
]
const FIELD_DEFAULT = { arrangement: 'sunflower', settings: {}, show: 'stamps', envelopes: 'mixed', look: {}, camera: null, panel: true }
const envelopeLook = (key) => (ENVELOPE_TYPES.find((t) => t.key === key) || ENVELOPE_TYPES[1]).look

// --- the asset ---------------------------------------------------------------------------------
// the crop as the stage and the navigator move it: a patch of { cx, cy, zoom }, the window kept on
// the work
function cropTo(crop, cx, cy, zoom = crop.zoom) {
  const z = Math.min(4, Math.max(1, zoom))
  const [x, y] = clampCrop(cx, cy, crop.ia, crop.pa, z)
  return { params: { cx: Math.round(x * 1000) / 1000, cy: Math.round(y * 1000) / 1000, zoom: Math.round(z * 1000) / 1000 } }
}

function Stage({ mail, design, ground, view, artV, crop, onCrop, cropping, onDrawn }) {
  const box = useRef(null)
  const el = useRef(null)
  const pv = useRef(null)
  const [size, setSize] = useState(null)
  // an art stamp's picture moves under the pointer: drag anywhere to move it (1:1, the picture
  // follows the hand), two fingers to slide it, pinch (or ⌘ and scroll) to zoom about the pointer,
  // double-click for all of it. While it moves, the whole work shows faintly round the stamp.
  const drag = useRef(null)
  const cropRef = useRef(crop)
  cropRef.current = crop
  const [moving, setMoving] = useState(false)
  const settle = useRef(0)
  const touch = () => {
    setMoving(true)
    clearTimeout(settle.current)
    settle.current = setTimeout(() => !drag.current && setMoving(false), 650)
  }
  // the picture's rect on screen (CSS px), from where the stamp was last drawn
  const picOnScreen = () => {
    const pl = pv.current && pv.current.placed
    const c = cropRef.current
    if (!pl || !c || !c.pic) return null
    return { x: pl.x + c.pic.x * pl.k, y: pl.y + c.pic.y * pl.k, w: c.pic.w * pl.k, h: c.pic.h * pl.k }
  }
  const onDown = (e) => {
    const c = cropRef.current
    const pic = c && picOnScreen()
    if (!pic || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, cx: c.cx, cy: c.cy, pic }
    touch()
  }
  const onMove = (e) => {
    const g = drag.current
    const c = cropRef.current
    if (!g || !c) return
    const win = windowOf(c.ia, c.pa, c.zoom)
    onCrop(cropTo(c, g.cx - ((e.clientX - g.x) / g.pic.w) * win.w, g.cy - ((e.clientY - g.y) / g.pic.h) * win.h))
    touch()
  }
  const onUp = () => {
    drag.current = null
    touch()
  }
  useEffect(() => {
    const node = box.current
    if (!node) return undefined
    const onWheel = (e) => {
      const c = cropRef.current
      const pic = c && picOnScreen()
      if (!pic) return
      e.preventDefault()
      const win = windowOf(c.ia, c.pa, c.zoom)
      if (e.ctrlKey || e.metaKey) {
        // pinch: zoom about the pointer — the point of the work under it stays under it
        const r = el.current.getBoundingClientRect()
        const fx = (e.clientX - r.left - (pic.x + pic.w / 2)) / pic.w
        const fy = (e.clientY - r.top - (pic.y + pic.h / 2)) / pic.h
        const zoom = Math.min(4, Math.max(1, c.zoom * Math.exp(-e.deltaY * 0.01)))
        const next = windowOf(c.ia, c.pa, zoom)
        onCrop(cropTo(c, c.cx + fx * win.w - fx * next.w, c.cy + fy * win.h - fy * next.h, zoom))
      } else {
        // two fingers: slide the picture, as a page scrolls under them
        onCrop(cropTo(c, c.cx + (e.deltaX / pic.w) * win.w, c.cy + (e.deltaY / pic.h) * win.h))
      }
      touch()
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [onCrop])
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) }))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const [gen, setGen] = useState(0)
  useEffect(() => {
    if (!size || size.w < 50 || size.h < 50 || view === 'sheet' || !el.current) return
    pv.current = makePreview(el.current, size.w, size.h, Math.min(2, window.devicePixelRatio || 1))
    setGen((g) => g + 1)
  }, [size, view])
  const want = useRef(null)
  const busy = useRef(false)
  const drawnRef = useRef(onDrawn)
  drawnRef.current = onDrawn
  const ghost = !!crop && view === 'stamp' && (moving || cropping) ? 1 : 0
  useEffect(() => {
    if (view === 'sheet') return
    want.current = { mail, design, ground, view, ghost }
    if (busy.current) return
    busy.current = true
    requestAnimationFrame(function draw() {
      const w = want.current
      want.current = null
      if (pv.current && w) {
        try {
          drawPreview(pv.current, w.mail, w.design, w.ground, w.view, { ghost: w.ghost })
          if (drawnRef.current) drawnRef.current()
        } catch (e) {
          console.error('[lab] preview failed', e)
        }
      }
      if (want.current) requestAnimationFrame(draw)
      else busy.current = false
    })
  }, [mail, design, ground, view, gen, artV, ghost])
  const croppable = !!crop && view === 'stamp'
  return (
    <div className={croppable ? 'x-stage x-croppable' : 'x-stage'} ref={box} style={{ background: ground }}>
      {view === 'sheet' ? (
        <Sheet design={design} first={mail} />
      ) : (
        <canvas
          ref={el}
          key={size ? `${size.w}x${size.h}:${view}` : 'none'}
          data-ghost={ghost}
          onPointerDown={croppable ? onDown : undefined}
          onPointerMove={croppable ? onMove : undefined}
          onPointerUp={croppable ? onUp : undefined}
          onPointerCancel={croppable ? onUp : undefined}
          onDoubleClick={croppable ? () => onCrop(null) : undefined}
        />
      )}
      {croppable ? <span className="x-stage-hint">Drag to move the picture · two fingers to slide · pinch to zoom · double-click for all of it</span> : null}
    </div>
  )
}

// the whole work, with the crop's window on it: drag the window to move it, a corner to size it
// (the opposite corner stays put), click outside it to move it there, scroll to zoom
function Navigator({ art, crop, onCrop, onActive }) {
  const box = useRef(null)
  const g = useRef(null)
  const win = windowOf(crop.ia, crop.pa, crop.zoom)
  const left = crop.cx - win.w / 2
  const top = crop.cy - win.h / 2
  const one = windowOf(crop.ia, crop.pa, 1)
  const frac = (e) => {
    const r = box.current.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  const begin = (e, mode) => {
    e.preventDefault()
    e.stopPropagation()
    box.current.setPointerCapture(e.pointerId)
    const [fx, fy] = frac(e)
    if (mode === 'move' && !(fx > left && fx < left + win.w && fy > top && fy < top + win.h)) {
      // outside the window: it jumps there, then follows
      onCrop(cropTo(crop, fx, fy))
      g.current = { mode, fx, fy, cx: fx, cy: fy, zoom: crop.zoom }
    } else g.current = { mode, fx, fy, cx: crop.cx, cy: crop.cy, zoom: crop.zoom, ax: mode === 'move' ? 0 : mode.includes('l') ? left + win.w : left, ay: mode === 'move' ? 0 : mode.includes('t') ? top + win.h : top }
    onActive(true)
  }
  const move = (e) => {
    const s = g.current
    if (!s) return
    const [fx, fy] = frac(e)
    if (s.mode === 'move') onCrop(cropTo(crop, s.cx + (fx - s.fx), s.cy + (fy - s.fy), s.zoom))
    else {
      // a corner: the window as wide as from the fixed corner to the pointer, keeping its shape
      const w = Math.max(0.04, Math.min(one.w, Math.max(Math.abs(fx - s.ax), Math.abs(fy - s.ay) * (one.w / one.h))))
      const zoom = one.w / w
      const h = one.h / zoom
      const cx = s.mode.includes('l') ? s.ax - w / 2 : s.ax + w / 2
      const cy = s.mode.includes('t') ? s.ay - h / 2 : s.ay + h / 2
      onCrop(cropTo(crop, cx, cy, zoom))
    }
  }
  const end = () => {
    g.current = null
    onActive(false)
  }
  const wheel = (e) => {
    e.preventDefault()
    onCrop(cropTo(crop, crop.cx, crop.cy, crop.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.003))))
  }
  useEffect(() => {
    const n = box.current
    n.addEventListener('wheel', wheel, { passive: false })
    return () => n.removeEventListener('wheel', wheel)
  })
  return (
    <div className="x-nav" ref={box} style={{ aspectRatio: `${crop.ia}`, width: `min(100%, ${Math.round(230 * crop.ia)}px)` }} onPointerDown={(e) => begin(e, 'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onDoubleClick={() => onCrop(null)}>
      <img src={HOSTED ? artUrl(art.id, 'sm') : `/__studio/art/image/${art.id}.sm.jpg${SCRATCH ? '?scratch=1' : ''}`} alt="" draggable={false} />
      <div className="x-nav-win" style={{ left: `${left * 100}%`, top: `${top * 100}%`, width: `${win.w * 100}%`, height: `${win.h * 100}%` }}>
        {['tl', 'tr', 'bl', 'br'].map((k) => (
          <span key={k} className={`x-nav-h ${k}`} onPointerDown={(e) => begin(e, k)} />
        ))}
      </div>
    </div>
  )
}

function SheetStamp({ mail, design }) {
  useContext(ArtVersion)
  const url = useThumb(mail, design, 3.2)
  return (
    <figure className="x-sheet-item">
      <span className="x-sheet-stamp">{url ? <img src={url} alt="" /> : null}</span>
      <figcaption>{mail.org ? mail.from : mail.from.split(' ')[0]}</figcaption>
    </figure>
  )
}

// the one design across senders: their words in it, as a sheet of stamps
function Sheet({ design, first }) {
  const list = [first, ...MAIL.filter((m) => m.id !== first.id)].slice(0, 12)
  const { from, ...across } = design || {}
  void from
  return (
    <div className="x-sheet">
      {list.map((m) => (
        <SheetStamp key={m.id} mail={m} design={across} />
      ))}
    </div>
  )
}

// --- the Artworks tab's box: museum links in, picks out ------------------------------------------
function PasteLinks({ onAdd }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState([])
  const n = (text.match(/https?:\/\//g) || []).length
  const add = () => {
    if (!n || busy) return
    setBusy(true)
    onAdd(text)
      .then((rs) => {
        setResults(rs)
        if (rs.every((r) => r.ok)) setText('')
        else setText(rs.filter((r) => !r.ok).map((r) => r.line).join('\n'))
      })
      .catch((e) => setResults([{ ok: false, line: '', reason: String(e) }]))
      .finally(() => setBusy(false))
  }
  return (
    <div className="x-paste">
      <textarea
        value={text}
        rows={3}
        placeholder="Paste links to works at the Met, the Art Institute of Chicago, Cleveland, the Rijksmuseum or SMK — one a line"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add()
        }}
      />
      <button type="button" className="x-button" disabled={!n || busy} onClick={add}>
        {busy ? `Fetching ${n}…` : n > 1 ? `Add ${n}` : 'Add'}
      </button>
      {results.length ? (
        <ul className="x-paste-results">
          {results.map((r, i) => (
            <li key={i} className={r.ok ? 'ok' : 'no'} title={r.line}>
              <b>{r.ok ? '✓' : '✗'}</b> {r.title || r.line}
              {r.ok ? (r.artist ? ` — ${r.artist}` : '') : <em> — {r.reason}</em>}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

// --- the lab -----------------------------------------------------------------------------------
export default function Lab() {
  const [ready, setReady] = useState(false) // his files are in (the board deals from them)
  const [skiaUp, setSkiaUp] = useState(false) // … and Skia is here (nothing prints before it is)
  const [error, setError] = useState(null)
  // what ⌘Z steps back through: the stamp in the middle, its suggestions, and what's saved
  const [doc, setDoc] = useState({ current: {}, suggestions: [], note: '', saved: [] })
  const [mode, setMode] = useState('board')
  const [boardFilter, setBoardFilter] = useState('all')
  // the field: its arrangement (and each one's dials), what it shows, its look, where it was
  const [field, setField] = useState(FIELD_DEFAULT)
  // the stamp open on the field: { n, id, item, phase: opening | open | closing | leaving, key0 }
  const [focus, setFocus] = useState(null)
  const [stageReady, setStageReady] = useState(false)
  const fieldRef = useRef(null)
  const undoFloor = useRef(null) // ⌘Z in the open stamp stops at its opening
  const [centreId, setCentreId] = useState(null)
  // the field alone, no bars or panel (for filming it): H, or Esc, brings them back
  const [clean, setClean] = useState(false)
  const [tab, setTab] = useState('artworks')
  const [locks, setLocks] = useState({})
  const [previewAs, setPreviewAs] = useState(MAIL[0].id)
  const [ground, setGround] = useState(GROUNDS[0][0])
  const [view, setView] = useState('stamp')
  const [status, setStatus] = useState('')
  // each work as he last left it (the board shows them so)
  const [works, setWorks] = useState({})
  const [navActive, setNavActive] = useState(false) // the Picture navigator being dragged
  const [fresh, setFresh] = useState(false) // a new row of suggestions, arriving
  const freshTimer = useRef(0)
  const arrived = () => {
    setFresh(true)
    clearTimeout(freshTimer.current)
    freshTimer.current = setTimeout(() => setFresh(false), 700)
  }
  const loaded = useRef(false)
  const imported = useRef([]) // the inbox's batches already brought in
  const savedSent = useRef('') // what's saved, as last read or written
  // the artworks David picked (picks.json), each a template
  const [picks, setPicks] = useState([])
  const picksAt = useRef('')
  const ART_TEMPLATES = useMemo(() => artTemplates(picks), [picks])
  const [artV, setArtV] = useState(0)
  useEffect(() => onArt(setArtV), [])
  // a face arriving redraws what was set without it
  useEffect(() => onFont(() => setArtV((v) => v + 1)), [])
  const takePicks = useCallback((docP) => {
    if (!docP || docP.updatedAt === picksAt.current) return false
    picksAt.current = docP.updatedAt || ''
    const list = Array.isArray(docP.picks) ? docP.picks : []
    addArtworks(list)
    setPicks(list)
    return true
  }, [])

  useEffect(() => {
    // Skia is megabytes of CanvasKit: the board deals and fetches its pictures without waiting for
    // it, and prints once it's here (prints.js holds everything until then).
    boot().then(
      () => setSkiaUp(true),
      (e) => setError(String(e)),
    )
    Promise.all([getJSON('/__studio/stamplab'), getJSON('/__studio/stamps/saved'), getJSON('/__studio/stamps/inbox'), getJSON('/__studio/art/picks').catch(() => ({ picks: [] }))])
      .then(([ui, file, box, artDoc]) => {
        takePicks(artDoc)
        const list = Array.isArray(artDoc.picks) ? artDoc.picks : []
        // the saved: art stamps only (the lab is about the works now)
        const saved = (Array.isArray(file.stamps) ? file.stamps : []).filter((s) => isArt(s.design)).map((s) => ({ id: s.id, name: s.name, named: s.named ?? s.name !== nameOf(s.design), savedAt: s.savedAt, design: s.design }))
        let current = null
        let suggestions = null
        let note = ''
        if (ui.version === 6 || ui.version === 7 || ui.version === 8) {
          current = ui.current
          suggestions = ui.suggestions
          note = ui.note || ''
          imported.current = ui.imported || []
          if (ui.mode) setMode(ui.mode)
          if (OPEN_BOARD) setMode('board')
          if (ui.tab) setTab(ui.tab)
          // (the field shows everything, the first time: All is new)
          if (ui.boardFilter) setBoardFilter(ui.version >= 8 ? ui.boardFilter : 'all')
          if (ui.field && typeof ui.field === 'object') setField({ ...FIELD_DEFAULT, ...ui.field, look: { ...(ui.field.look || {}) }, settings: { ...(ui.field.settings || {}) } })
          let works0 = ui.works && typeof ui.works === 'object' ? ui.works : {}
          if (ui.version === 6) {
            // the works he'd only opened kept the default of the time, the gallery's band: their words
            // go on the picture now (a stamp he saved in the gallery frame stays as he saved it), and
            // the suggestions are made afresh
            const savedKeys0 = new Set(saved.map((x) => keyOf(x.design)))
            const fix = (d) => (d && !savedKeys0.has(keyOf(d)) ? unbanded(d) : d)
            works0 = Object.fromEntries(Object.entries(works0).map(([k, d]) => [k, fix(d)]))
            current = fix(current)
            suggestions = null
          }
          setWorks(works0)
        } else {
          // from the lab before (its vector posters): every batch in the inbox already seen
          imported.current = [...(ui.imported || []), ...(box.batches || []).map((b) => b && b.id).filter(Boolean)]
        }
        if (!isArt(current) || !artwork(current.art)) {
          current = list.length ? heroOf(list[0]) : null
          suggestions = null
        }
        if (current && (!Array.isArray(suggestions) || !suggestions.every((g) => isArt(g.design)))) {
          suggestions = asSuggestions(suggest(current, {}, SUGGEST))
          note = ''
        }
        // a batch waiting in the inbox (one Claude made) is the row of suggestions
        const waiting = (box.batches || []).filter((b) => b && b.id && !imported.current.includes(b.id))
        if (waiting.length) {
          const b = waiting.at(-1)
          const designs = (b.items || (b.designs || []).map((design) => ({ design }))).map((it) => it.design).filter(isArt)
          if (designs.length) {
            suggestions = asSuggestions(designs)
            note = `from Claude${b.title ? ` — ${b.title}` : ''}`
          }
          imported.current = [...imported.current, ...waiting.map((x) => x.id)]
        }
        savedSent.current = JSON.stringify(file.stamps || [])
        setDoc({ current: current || {}, suggestions: suggestions || [], note, saved })
        if (ui.locks && ui.version >= 6) setLocks(ui.locks)
        if (ui.previewAs && byId[ui.previewAs]) setPreviewAs(ui.previewAs)
        if (ui.ground) setGround(ui.ground)
        if (ui.view && VIEWS.some(([v]) => v === ui.view)) setView(ui.view)
        loaded.current = true
        setReady(true)
      })
      .catch((e) => setError(String(e)))
  }, [takePicks])

  // the work in the middle, as he left it, for the board — once he's changed it (a work only
  // opened, still in its own look, isn't kept: the board shows its own look, as it is now)
  useEffect(() => {
    if (!loaded.current || !isArt(doc.current)) return
    const a = artwork(doc.current.art)
    const k = keyOf(doc.current)
    if (a && !works[doc.current.art] && k === keyOf(heroOf(a))) return
    // (a saved stamp only opened isn't the work as he left it: the work keeps its own look)
    if (doc.saved.some((x) => keyOf(x.design) === k)) return
    setWorks((w) => (w[doc.current.art] === doc.current ? w : { ...w, [doc.current.art]: doc.current }))
  }, [doc.current])

  // the lab keeps itself, a moment after anything changes
  const labTimer = useRef(0)
  useEffect(() => {
    if (!loaded.current) return
    clearTimeout(labTimer.current)
    const state = { version: 8, mode, boardFilter, field, current: doc.current, suggestions: doc.suggestions, note: doc.note, tab, locks, previewAs, ground, view, works, imported: imported.current }
    labTimer.current = setTimeout(() => post('/__studio/stamplab', state).catch(() => setStatus('Couldn’t write the lab — is the studio running?')), 450)
  }, [doc, mode, boardFilter, field, tab, locks, previewAs, ground, view, works])
  // and what's saved, as soon as it changes
  const savedTimer = useRef(0)
  useEffect(() => {
    if (!loaded.current) return
    const stamps = doc.saved.map((s) => ({ id: s.id, name: s.name, named: s.named, savedAt: s.savedAt, design: s.design }))
    const json = JSON.stringify(stamps)
    if (json === savedSent.current) return
    clearTimeout(savedTimer.current)
    savedTimer.current = setTimeout(() => {
      post('/__studio/stamps/saved', { stamps })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status))
          savedSent.current = json
        })
        .catch(() => setStatus('Couldn’t write the saved stamps — is the studio running?'))
    }, 150)
  }, [doc.saved])

  // every change can be undone (a slider's drag is one change)
  const past = useRef([])
  const future = useRef([])
  const lastPush = useRef(0)
  const [hist, setHist] = useState({ undo: 0, redo: 0 })
  const current = useRef(doc)
  current.current = doc
  const commit = useCallback((fn, coalesce = true) => {
    const now = Date.now()
    if (!coalesce || now - lastPush.current > 400) {
      past.current.push(current.current)
      if (past.current.length > 300) past.current.shift()
      future.current = []
    }
    lastPush.current = coalesce ? now : 0
    setHist({ undo: past.current.length, redo: 0 })
    setDoc((d) => fn(d))
  }, [])
  const undo = useCallback(() => {
    if (undoFloor.current !== null && past.current.length <= undoFloor.current) {
      setStatus('Nothing more to undo on this stamp')
      return
    }
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(current.current)
    lastPush.current = 0
    setHist({ undo: past.current.length, redo: future.current.length })
    setDoc(prev)
    setStatus('')
  }, [])
  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(current.current)
    lastPush.current = 0
    setHist({ undo: past.current.length, redo: future.current.length })
    setDoc(next)
    setStatus('')
  }, [])

  // the picks and the inbox, every few seconds and on coming back to the tab: links added from
  // chat appear as works; a batch Claude made becomes the row of suggestions
  useEffect(() => {
    if (!ready) return undefined
    const poll = () => {
      getJSON('/__studio/art/picks').then(takePicks).catch(() => {})
      return getJSON('/__studio/stamps/inbox')
        .then((box) => {
          const waiting = (box.batches || []).filter((b) => b && b.id && !imported.current.includes(b.id))
          if (!waiting.length) return
          imported.current = [...imported.current, ...waiting.map((b) => b.id)]
          const b = waiting.at(-1)
          const designs = (b.items || (b.designs || []).map((design) => ({ design }))).map((it) => it.design).filter(isArt)
          if (!designs.length) return
          const note = `from Claude${b.title ? ` — ${b.title}` : ''}`
          commit((d) => ({ ...d, suggestions: asSuggestions(designs), note }), false)
          arrived()
          setStatus(`Claude made ${designs.length} suggestions${b.title ? `: ${b.title}` : ''}`)
        })
        .catch(() => {})
    }
    const t = setInterval(poll, 4000)
    window.addEventListener('focus', poll)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', poll)
    }
  }, [ready, commit, takePicks])

  // the stamp in the middle is posted by its own sender (or, for one without, the one chosen)
  const mail = mailOf(doc.current, byId[previewAs])
  const design = doc.current || {}
  const art = isArt(design) ? artwork(design.art) : null
  const P = useMemo(() => posterFor(mail, design), [mail, design, picks])
  // the face the stamp in the middle is set in (the stage draws live, in the fallback face until
  // it's here, and redraws as it arrives)
  useEffect(() => void wantFonts(fontsOf(design)), [design.font])
  // the big image is for the stage only: the board never needs it (it prints from the middle size)
  useEffect(() => {
    if (!skiaUp || !isArt(design) || (mode === 'board' && !focus)) return
    loadArt(design.art, 'sm')
    loadArt(design.art, 'big')
  }, [skiaUp, design.art, mode, !!focus])
  const curKey = useMemo(() => keyOf(design), [design])
  const savedKeys = useMemo(() => doc.saved.map((s) => keyOf(s.design)), [doc.saved])
  // the saved stamp the one in the middle is (if it is one)
  const match = doc.saved[savedKeys.indexOf(curKey)] || null

  // --- what the controls do ---
  // the stamp in the middle, with its suggestions made afresh around it
  const startFrom = (d, note) => {
    const suggestions = asSuggestions(suggest(d, locks, SUGGEST))
    commit((x) => ({ ...x, current: d, suggestions, note }), false)
    arrived()
  }
  const update = (patch) => commit((d) => ({ ...d, current: patched(d.current, patch) }))
  const pickWork = (key) => {
    const t = ART_TEMPLATES.find((x) => x.key === key)
    if (!t) return
    // the work as he left it, or its own look; what's locked comes along
    let d = works[t.design.art] || t.design
    for (const k of ASPECTS.map((a) => a.key)) if (locks[k] && k !== 'picture') d = withAspect(d, k, aspectOf(design, k))
    startFrom(d, t.label)
    setStatus('')
  }
  const pickSaved = (id) => {
    const s = doc.saved.find((x) => x.id === id)
    if (!s) return
    startFrom(s.design, `around “${s.name}”`)
    setStatus('')
  }
  const pickSuggestion = (id) => {
    const g = doc.suggestions.find((x) => x.id === id)
    if (g) commit((d) => ({ ...d, current: g.design }), false)
  }
  const more = () => {
    const designs = suggest(design, locks, SUGGEST)
    if (!designs.length) {
      setStatus('Everything’s locked — unlock something for new suggestions')
      return
    }
    commit((d) => ({ ...d, suggestions: asSuggestions(designs), note: '' }), false)
    arrived()
    setStatus('')
  }
  const save = () => {
    if (!isArt(design)) return
    if (match) {
      commit((d) => ({ ...d, saved: d.saved.filter((s) => s.id !== match.id) }), false)
      setStatus(`Unsaved “${match.name}” — ⌘Z to undo`)
      return
    }
    const name = uniqueName(nameOf(design), doc.saved)
    const entry = { id: newId(), name, named: false, savedAt: new Date().toISOString(), design }
    commit((d) => ({ ...d, saved: [entry, ...d.saved] }), false)
    setStatus(`Saved “${name}”`)
  }
  const unsave = (id) => {
    const s = doc.saved.find((x) => x.id === id)
    commit((d) => ({ ...d, saved: d.saved.filter((x) => x.id !== id) }), false)
    if (s) setStatus(`Unsaved “${s.name}” — ⌘Z to undo`)
  }
  const rename = (id, name) => commit((d) => ({ ...d, saved: d.saved.map((s) => (s.id === id ? { ...s, name, named: true } : s)) }), false)
  const takeAspect = (key, id) => {
    const s = doc.saved.find((x) => x.id === id)
    if (!s) return
    commit((d) => ({ ...d, current: withAspect(d.current, key, aspectOf(s.design, key)) }), false)
    setStatus(`${ASPECTS.find((a) => a.key === key).label} from “${s.name}”`)
  }
  // the field: a stamp pressed opens on the field (the Studio's own steps, without leaving)
  const docRef = useRef(doc)
  docRef.current = doc
  const openInFocus = (item, n, opts = {}) => {
    if (!item || !skiaUp) return // (the stage draws: nothing opens before Skia is here)
    if (item.mail) setPreviewAs(item.mail.id)
    if (item.saved) {
      setTab('saved')
      pickSaved(item.savedId)
    } else {
      setTab('artworks')
      startFrom(item.design, titleOf(artwork(item.design.art)))
    }
    setView(item.kind === 'envelope' ? 'envelope' : 'stamp')
    undoFloor.current = past.current.length
    const key0 = keyOf(item.design)
    setFocus((f) => (opts.step && f ? { ...f, n, id: item.id, item, key0, phase: 'open' } : { n, id: item.id, item, key0, phase: 'opening' }))
    if (!opts.step) setStageReady(false)
  }
  const requestClose = () =>
    setFocus((f) => {
      if (!f || (f.phase !== 'open' && f.phase !== 'opening')) return f
      const cur = docRef.current.current
      return { ...f, phase: 'closing', edited: keyOf(cur) !== f.key0, design: cur, saved: !!f.item.saved }
    })
  const closeStarted = () => {
    setFocus((f) => {
      if (!f) return f
      // a saved stamp changed (it stays as saved), or shown another way: it fades where it is
      const otherView = (view === 'envelope') !== (f.item.kind === 'envelope')
      return { ...f, phase: 'leaving', fade: (f.edited && f.saved) || otherView }
    })
  }
  const closed = () => {
    setFocus(null)
    setStageReady(false)
    undoFloor.current = null
  }
  const setFieldPatch = (patch) => setField((f) => ({ ...f, ...patch }))
  // (hosted) the open stamp as it is now, crisp, or on its envelope, as a PNG
  const download = () => {
    const d = docRef.current.current
    if (!isArt(d)) return
    try {
      const cv = printForDownload(mailOf(d, byId[previewAs]), d, view === 'envelope' ? 'envelope' : 'stamp')
      if (cv) downloadCanvas(cv, `${nameOf(d)}${view === 'envelope' ? ' on its envelope' : ''}`)
    } catch (e) {
      console.error('[lab] download failed', e)
      setStatus('Couldn’t make the download')
    }
  }
  // (for the headless checks: the field's state, and the lab's mode and filter)
  useEffect(() => {
    window.__lab = {
      setField: (patch) => setField((f) => ({ ...f, ...patch, look: { ...f.look, ...(patch.look || {}) }, settings: { ...f.settings, ...(patch.settings || {}) } })),
      resetField: () => setField(FIELD_DEFAULT),
      field: () => fieldStateRef.current,
      setMode,
      setFilter: setBoardFilter,
      setGround,
      focus: () => focusRef.current,
      saved: () => docRef.current.saved.length,
      current: () => docRef.current.current,
      update: (patch) => update(patch),
    }
  })
  const fieldStateRef = useRef(field)
  fieldStateRef.current = field
  const focusRef = useRef(focus)
  focusRef.current = focus
  const setArrangement = (kind) => setFieldPatch({ arrangement: kind })
  const togglePanel = () => setField((f) => ({ ...f, panel: !f.panel }))
  const toggleClean = () => setClean((c) => !c)
  // the Artworks tab: links pasted in become picks (the server checks and fetches them)
  const addPicks = (text) =>
    HOSTED
      ? Promise.resolve([{ ok: false, error: 'Adding works happens in David’s own studio' }])
      : fetch(api('/__studio/art/add'), { method: 'POST', body: JSON.stringify({ text }) })
      .then((r) => r.json())
      .then((out) => {
        if (out.error) throw new Error(out.error)
        const rs = out.results || []
        return getJSON('/__studio/art/picks').then((d) => {
          takePicks(d)
          const first = rs.find((r) => r.ok)
          const ok = rs.filter((r) => r.ok).length
          setStatus(ok ? `Added ${ok} artwork${ok > 1 ? 's' : ''}${rs.length > ok ? ` · ${rs.length - ok} couldn’t be` : ''}` : 'None of those could be added')
          if (first) {
            const a = (d.picks || []).find((x) => x.id === first.id)
            if (a) {
              addArtworks([a])
              startFrom(heroOf(a), titleOf(a))
            }
          }
          return rs
        })
      })
  const removePick = (key) => {
    const id = key.replace(/^art:/, '')
    if (READONLY || HOSTED) return
    fetch(api('/__studio/art/remove'), { method: 'POST', body: JSON.stringify({ id }) })
      .then(() => getJSON('/__studio/art/picks'))
      .then((d) => {
        takePicks(d)
        setStatus(`Removed “${titleOf(artwork(id))}” from your artworks`)
      })
      .catch(() => setStatus('Couldn’t remove it — is the studio running?'))
  }

  // keys (in the studio): V more suggestions, S save, ← → the suggestions, ↑ ↓ the sidebar, ⌘Z
  const keys = useRef({})
  keys.current = { more, save, undo, redo, pickSuggestion, pickWork, pickSaved, doc, curKey, tab, ART_TEMPLATES, match, mode, focus, requestClose, setArrangement, togglePanel, toggleClean, clean, field: fieldRef }
  useEffect(() => {
    const onKey = (e) => {
      const k = keys.current
      const t = e.target
      const typing = !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'color', 'button'].includes(t.type)))
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (typing) return
        e.preventDefault()
        if (e.shiftKey) k.redo()
        else k.undo()
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if (k.mode === 'board') {
        // the field: arrows to the next stamp that way, Enter to open, Esc to close, Home, 1–6, P
        const F = k.focus
        const fld = k.field.current
        const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
        if (e.key === 'Escape') {
          if (F) k.requestClose()
          else if (k.clean) k.toggleClean()
          else return
        } else if (dirs[e.key]) {
          if (fld && (!F || F.phase === 'open')) fld.step(...dirs[e.key])
        } else if (F && e.key.toLowerCase() === 's' && !HOSTED) k.save()
        else if (!F && (e.key === 'Enter' || e.key === ' ')) fld && fld.openFocused()
        else if (!F && e.key === 'Home') fld && fld.home()
        else if (!F && /^[1-6]$/.test(e.key)) k.setArrangement(ARRANGEMENTS[Number(e.key) - 1].key)
        else if (e.key.toLowerCase() === 'p') k.togglePanel()
        else if (e.key.toLowerCase() === 'h') k.toggleClean()
        else return
        e.preventDefault()
        return
      }
      if (k.mode !== 'studio') return
      const key = e.key.toLowerCase()
      if (key === 'v') k.more()
      else if (key === 's') k.save()
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const list = k.doc.suggestions
        if (!list.length) return
        const i = list.findIndex((g) => keyOf(g.design) === k.curKey)
        const j = i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))
        k.pickSuggestion(list[j].id)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const d = e.key === 'ArrowDown' ? 2 : -2 // two to a row
        if (k.tab === 'saved') {
          const list = k.doc.saved
          if (!list.length) return
          const i = k.match ? list.findIndex((s) => s.id === k.match.id) : -1
          k.pickSaved(list[i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + d))].id)
        } else {
          const list = k.ART_TEMPLATES
          if (!list.length) return
          const here = templateKeyOf(k.doc.current || {})
          const i = list.findIndex((x) => x.key === here)
          k.pickWork(list[i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + d))].key)
        }
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // which envelopes the stamps are posted in (the field's choice; the Studio's envelope view too),
  // set before anything draws with them
  useMemo(() => skiaUp && setEnvelopes(envelopeLook(field.envelopes)), [skiaUp, field.envelopes])
  // an envelope is set in whatever type its direction picked, so that view wants every face
  useEffect(() => void (field.show !== 'stamps' && wantFonts('all')), [field.show])
  // the middle of the field: the stamp he was on as the board opens (it doesn't follow him round)
  useEffect(() => {
    if (!ready || mode !== 'board') return
    const k = keyOf(doc.current || {})
    const s0 = doc.saved.find((x) => keyOf(x.design) === k)
    setCentreId(s0 ? s0.id : isArt(doc.current) ? `art:${doc.current.art}` : null)
  }, [ready, mode])
  // everything on the field: his saved stamps and the works (a work showing a saved look once),
  // the one he was on first; as stamps, on their envelopes, or both
  const fieldItems = useMemo(() => {
    if (!ready) return []
    const savedKeys = new Set(doc.saved.map((x) => keyOf(x.design)))
    const saved = doc.saved.filter((x) => isArt(x.design) && artwork(x.design.art)).map((x) => ({ id: x.id, savedId: x.id, name: x.name, design: x.design, saved: true }))
    const worksList = picks.map((a) => ({ id: `art:${a.id}`, name: titleOf(a), design: works[a.id] || heroOf(a) }))
    let list = boardFilter === 'saved' ? saved : boardFilter === 'works' ? worksList : [...saved, ...worksList.filter((w) => !savedKeys.has(keyOf(w.design)))]
    const c = list.findIndex((it) => it.id === centreId)
    if (c > 0) list = [list[c], ...list.slice(0, c), ...list.slice(c + 1)]
    const as = (it, kind) => {
      const mail = mailOf(it.design, MAIL[0])
      const env = kind === 'envelope'
      return {
        ...it,
        id: env ? `${it.id}|e` : it.id,
        kind,
        mail,
        work: it.design.art || it.id,
        look: env ? envelopeOf(mail) : null,
        pt: env ? ENVELOPE_SIZE : stampSizeOf(mail, it.design),
        caption: [it.name, env ? `Posted by ${mail.from}, ${mail.city}` : creditLine(artwork(it.design.art))],
      }
    }
    if (field.show === 'envelopes') return list.map((it) => as(it, 'envelope'))
    if (field.show === 'mixed') return list.flatMap((it) => [as(it, 'stamp'), as(it, 'envelope')])
    return list.map((it) => as(it, 'stamp'))
  }, [ready, skiaUp, picks, works, doc.saved, boardFilter, field.show, field.envelopes, centreId])

  if (error) return <div className="x-boot">The lab couldn’t start: {error}</div>
  if (!ready || (mode !== 'board' && !skiaUp)) return <div className="x-boot">Setting the type…</div>

  // --- the panel's values ---
  const fromOptions = doc.saved.filter((s) => !match || s.id !== match.id).map((s) => ({ id: s.id, name: s.name, thumb: thumbs.get(thumbKey(mail, s.design, THUMB_K)) || null }))
  const toggleLock = (k) => setLocks((l) => ({ ...l, [k]: !l[k] }))
  const sectionProps = (k, lockable = true) => ({
    title: ASPECTS.find((a) => a.key === k).label,
    locked: lockable ? !!locks[k] : undefined,
    onLock: lockable ? () => toggleLock(k) : undefined,
    from: fromOptions,
    onFrom: (id) => takeAspect(k, id),
  })
  const prm = (k) => (P.params && P.params[k] !== undefined && P.params[k] !== null ? P.params[k] : k === 'whiten' && art && typeof art.whiten === 'number' ? art.whiten : ARTWORK_PARAMS[k].default)
  const dial = (k, label) => {
    const d = ARTWORK_PARAMS[k]
    return <Slider key={k} label={label || d.label} value={prm(k)} min={d.min} max={d.max} step={d.step} onChange={(x) => update({ params: { [k]: x } })} />
  }
  const tex = (k) => (P.texture && P.texture[k] !== undefined ? P.texture[k] : POSTER_TEXTURE[k].default)
  const perf = (k) => (P.perf && P.perf[k] !== undefined ? P.perf[k] : POSTER_FRAME[k].default)
  const base = posterFor(mail) // the sender's own words, for the placeholders
  const activeSuggestion = (doc.suggestions.find((g) => keyOf(g.design) === curKey) || {}).id
  // the crop, in the picture's own shape (the same the stamp cuts it to: artGeometry)
  const geo = art ? artGeometry(mail, design) : null
  const crop = art && geo ? { cx: prm('cx'), cy: prm('cy'), zoom: prm('zoom'), ia: art.aspect || 1, pa: geo.aspect, pic: geo.pic } : null
  if (crop) {
    const [x, y] = clampCrop(crop.cx, crop.cy, crop.ia, crop.pa, crop.zoom)
    crop.cx = x
    crop.cy = y
  }
  const onCrop = (patch) => update(patch || { params: wholeOf(art, P) })
  const process = Math.round(prm('process'))
  const edge = P.edge === 'serpentine' ? 'diecut' : P.edge === 'imperf' ? 'imperf' : perf('pitch') < 3 ? 'fine' : 'perf'
  const setEdge = (v) => {
    if (v === 'diecut') update({ edge: 'serpentine' })
    else if (v === 'imperf') update({ edge: 'imperf' })
    else update({ edge: 'perf', perf: v === 'fine' ? PERFS.fine : PERFS.classic })
  }
  // ink sets and the inks' roles, by how it's printed — none of them orange
  const own = art ? inksFor(process, art, ownPalette(art)) : null
  const inkSets = !art
    ? []
    : process === 3
      ? [{ pal: own, title: 'The work’s own riso pair' }, ...RISO_PAIRS.map(([a, b]) => ({ pal: { ground: PAPER, a, b, type: INK_BLACK }, title: 'A riso pair' }))]
      : process === 4
        ? [{ pal: own, title: 'The work’s own duotone' }, ...TONE_INKS.map((t) => ({ pal: { ground: PAPER, a: INK_BLACK, b: t.hex, type: INK_BLACK }, title: `Black and ${t.name.toLowerCase()}` }))]
        : process === 5 || process === 6
          ? [{ pal: own, title: 'The work’s own deep ink' }, ...DEEP_INKS.map((i) => ({ pal: { ground: PAPER, a: i.hex, b: own.b, type: i.hex }, title: i.name }))]
          : [{ pal: own, title: 'The work’s own' }, ...Object.entries(PAPERS_SET).slice(1).map(([n, hex]) => ({ pal: { ...own, ground: hex }, title: `On ${n} paper` }))]
  const inkRoles =
    process === 3
      ? [['ground', 'Paper', PAPERS_SET], ['a', 'Drawing', RISO_SET], ['b', 'Colour', RISO_SET], ['type', 'Type', TYPE_SET]]
      : process === 4
        ? [['ground', 'Paper', PAPERS_SET], ['a', 'Shadows', DEEP_SET], ['b', 'Tone', TONE_SET], ['type', 'Type', TYPE_SET]]
        : process === 5 || process === 6
          ? [['ground', 'Paper', PAPERS_SET], ['a', 'Ink', DEEP_SET], ['type', 'Type', TYPE_SET]]
          : [['ground', 'Paper', PAPERS_SET], ['a', 'Band', DEEP_SET], ['type', 'Type', TYPE_SET]]
  // the field's look, with the arrangement's own turn (each keeps its own)
  // (stamps and envelopes each keep their own: envelopes stand upright until he turns them)
  const turnKey = (kind, show) => (show === 'stamps' ? kind : `${kind}:envelopes`)
  const turnOf = (kind) => (field.look.turns && field.look.turns[turnKey(kind, field.show)]) || (field.show === 'stamps' ? TURNS : TURNS_ENVELOPES)[kind] || 'upright'
  const fieldLook = { ...field.look, turn: turnOf(field.arrangement) }
  // the top bar's counts
  const savedKeySet = new Set(doc.saved.map((x) => keyOf(x.design)))
  const allCount = doc.saved.length + picks.filter((a) => !savedKeySet.has(keyOf(works[a.id] || heroOf(a)))).length
  const stageMounted = !!focus && (focus.phase === 'open' || focus.phase === 'closing' || (focus.phase === 'leaving' && focus.fade))

  // the stamp's own controls (the Studio's panel; the open stamp's on the field)
  const stampPanel = (
    <aside className="x-panel">
      {art ? (
        <>
          <Section {...sectionProps('picture')} title={titleOf(art)}>
            {crop ? <Navigator art={art} crop={crop} onCrop={onCrop} onActive={setNavActive} /> : null}
            {dial('zoom')}
            <Row label="Details">
              <div className="x-details">
                <button type="button" className="x-tool" onClick={() => onCrop(null)} title="All of it">
                  All
                </button>
                {(art.details || []).map(([cx, cy, zoom], i) => (
                  <button key={i} type="button" className="x-tool" onClick={() => update({ params: { cx, cy, zoom } })} title={`A detail, ${zoom}×`}>
                    {i + 1}
                  </button>
                ))}
              </div>
            </Row>
          </Section>

          <Section {...sectionProps('print')}>
            <Choices options={PROCESSES} value={process} onChange={(i) => update({ params: { process: i }, palette: inksFor(i, art, P.palette) })} columns={4} />
            <p className="x-note">{PROCESS_NOTES[process]}</p>
            {[0, 1, 4, 6].includes(process) ? dial('cell') : null}
            {process === 2 ? (
              <Row label="Plates in">
                <Segmented options={ARTWORK_PARAMS.plates.options.map((o, i) => [i, o])} value={Math.round(prm('plates'))} onChange={(i) => update({ params: { plates: i } })} small />
              </Row>
            ) : null}
            {process === 2 || process === 3 ? dial('shift') : null}
            {process === 5 ? (
              <>
                {dial('cell', 'Lines (pt)')}
                {dial('angle')}
                {dial('under')}
              </>
            ) : null}
          </Section>

          <Section {...sectionProps('colour')}>
            {dial('sat')}
            {dial('contrast')}
            {dial('whiten')}
            {dial('warm')}
            {dial('fade')}
            {dial('tint')}
          </Section>

          <Section {...sectionProps('inks')}>
            <Row label="Sets">
              <div className="x-sets">
                {inkSets.map(({ pal, title }, i) => {
                  const on = ROLES.every(([r]) => String(pal[r]).toLowerCase() === String(P.palette[r]).toLowerCase())
                  return (
                    <button key={i} type="button" className={on ? 'x-set on' : 'x-set'} onClick={() => update({ palette: pal })} title={title}>
                      {ROLES.map(([r]) => (
                        <i key={r} style={{ background: pal[r] }} />
                      ))}
                    </button>
                  )
                })}
              </div>
            </Row>
            {inkRoles.map(([role, label, inks]) => (
              <Swatches key={role} label={label} value={P.palette[role]} inks={inks} onChange={(hex) => update({ palette: { [role]: hex } })} />
            ))}
          </Section>

          <Section {...sectionProps('frame')}>
            <Choices options={FRAMES} value={Math.round(prm('frame'))} onChange={(i) => update({ params: { frame: i } })} />
            {P.outline === 'circle' || P.outline === 'oval' ? <p className="x-note">A round stamp sets its words in the middle, where the curve leaves room.</p> : null}
            <Row label="Face">
              <select className="x-select" value={P.font || ''} onChange={(e) => update({ font: e.target.value || null })}>
                <option value="">The frame’s own</option>
                {POSTER_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {FONTS[f] ? FONTS[f].label : f}
                  </option>
                ))}
              </select>
            </Row>
            {P.outline === 'circle' || P.outline === 'oval' ? null : (
              <Row label="Frame line">
                <Segmented options={ARTWORK_PARAMS.line.options.map((o, i) => [i, o])} value={Math.round(prm('line'))} onChange={(i) => update({ params: { line: i } })} small />
              </Row>
            )}
            <Row label="Behind words">
              <Segmented options={BACKINGS.map((b, i) => [b, BACKING_LABELS[i]])} value={BACKINGS.includes(design.backing) ? design.backing : 'soft'} onChange={(v) => update({ backing: v })} small />
            </Row>
            <p className="x-note">{(design.backing || 'soft') === 'soft' ? 'Words print on the picture; where it’s too busy for them, it’s softened a little under them.' : design.backing === 'band' ? 'Where the picture’s too busy, the words go on a band of the stamp’s paper.' : 'Words print on the picture as it is.'}</p>
            <Slider label="Weight" value={P.weight ?? 700} min={300} max={900} step={50} onChange={(v) => update({ weight: v })} />
            <Slider label="Size" value={P.typeScale ?? 1} min={0.6} max={1.4} step={0.01} onChange={(v) => update({ typeScale: v })} />
          </Section>

          <Section {...sectionProps('shape')}>
            <Segmented options={OUTLINES} value={P.outline || 'rect'} onChange={(v) => update({ outline: v, ...(v === 'circle' ? { format: 'square' } : {}) })} />
            {P.outline === 'circle' ? null : <Segmented options={Object.keys(POSTER_FORMATS).map((k) => [k, FORMAT_LABELS[k]])} value={P.format || 'portrait'} onChange={(v) => update({ format: v })} />}
            <Choices options={EDGES} value={edge} onChange={setEdge} columns={2} />
            <Segmented
              options={[
                ['white', 'White margin'],
                ['none', 'To the edge'],
              ]}
              value={P.margin || 'white'}
              onChange={(v) => update({ margin: v })}
            />
            {Object.entries(POSTER_FRAME).map(([k, d]) => ((k === 'marginSize' && P.margin === 'none') || (k !== 'marginSize' && edge !== 'perf' && edge !== 'fine') ? null : <Slider key={k} label={d.label} value={perf(k)} min={k === 'hole' ? 0.5 : k === 'pitch' ? 1.8 : d.min} max={d.max} step={d.step} onChange={(v) => update({ perf: { [k]: v } })} />))}
            <Slider label="Turned" value={P.rotation ?? 0} min={-8} max={8} step={0.5} format={(v) => `${v}°`} onChange={(v) => update({ rotation: v })} />
          </Section>

          <Section {...sectionProps('finish')}>
            <Slider label="Grain" value={tex('grain')} min={0} max={1} step={0.01} onChange={(v) => update({ texture: { grain: v } })} />
            <Slider label="Ink breaking up" value={tex('breakup')} min={0} max={1} step={0.01} onChange={(v) => update({ texture: { breakup: v } })} />
            {dial('age')}
            <Row label="Cancelled">
              <select className="x-select" value={Math.round(prm('cancel'))} onChange={(e) => update({ params: { cancel: Number(e.target.value) } })}>
                {ARTWORK_PARAMS.cancel.options.map((o, i) => (
                  <option key={o} value={i}>
                    {o}
                  </option>
                ))}
              </select>
            </Row>
            {Math.round(prm('cancel')) > 0 ? (
              <Row label="In">
                <Segmented options={ARTWORK_PARAMS.cancelInk.options.map((o, i) => [i, o])} value={Math.round(prm('cancelInk'))} onChange={(i) => update({ params: { cancelInk: i } })} small />
              </Row>
            ) : null}
          </Section>

          <Section {...sectionProps('words')}>
            <Choices options={TEXT_MODES.map((t, i) => [t, TEXT_LABELS[i]])} value={TEXT_MODES.includes(design.text) ? design.text : 'sender'} onChange={(v) => update({ text: v })} />
            <Field label="Place" value={design.city ?? ''} placeholder={mail.city} onChange={(v) => update({ city: v === '' ? null : v })} />
            <Field label="Name" value={design.sender ?? ''} placeholder={mail.from} onChange={(v) => update({ sender: v === '' ? null : v })} />
            <Field label="Value" value={design.value ?? ''} placeholder={rateOf(countryOf(mail.city))} onChange={(v) => update({ value: v === '' ? null : v })} />
            <Field label="Imprint" value={design.caption ?? ''} placeholder={creditLine(art)} onChange={(v) => update({ caption: v === '' ? null : v })} />
            <Toggle label="Print the imprint" value={design.imprint !== false} onChange={(v) => update({ imprint: v ? null : false })} />
            <p className="x-note">Left empty, the place and the name are the sender’s (or their country, as its stamps print it), the value is a letter’s postage there, and the imprint credits the artist.</p>
          </Section>
        </>
      ) : (
        <div className="x-empty">
          <strong>No artwork in the middle</strong>
          Pick one from your artworks, or paste museum links into the Artworks tab.
        </div>
      )}
    </aside>
  )

  return (
    <PreviewMail.Provider value={mail}>
      <ArtVersion.Provider value={artV}>
        <div className={mode === 'board' ? (clean ? 'x-shell x-shell-board clean' : field.panel ? 'x-shell x-shell-board with-panel' : 'x-shell x-shell-board') : 'x-shell'}>
          <header className="x-top">
            <div className="x-title">
              <h1>Stamp Lab</h1>
              {HOSTED ? null : <Segmented options={MODES} value={mode} onChange={setMode} small />}
              {mode === 'board' ? (
                <>
                  {HOSTED ? null : <Segmented
                    options={[
                      ['all', `All · ${allCount}`],
                      ['works', `Works · ${picks.length}`],
                      ['saved', `Saved · ${doc.saved.length}`],
                    ]}
                    value={boardFilter}
                    onChange={setBoardFilter}
                    small
                  />}
                  <Segmented options={SHOWS} value={field.show} onChange={(v) => setFieldPatch({ show: v })} small />
                </>
              ) : null}
              <span>{mode === 'board' ? 'Drag to move round · pinch to zoom · click a stamp to open it' : 'Pick a work · try its suggestions · lock what to keep · Save the ones you like'}</span>
            </div>
            <div className="x-top-actions">
              <span className="x-status" role="status">
                {SCRATCH ? 'Scratch · ' : ''}
                {status}
              </span>
              {mode === 'board' ? <Segmented options={GROUNDS} value={ground} onChange={setGround} small /> : null}
              {mode === 'board' ? (
                <button type="button" className="x-button" onClick={toggleClean} title="Just the field, for filming it (H; H or Esc brings everything back)">
                  Hide all
                </button>
              ) : null}
              <button type="button" className="x-button" onClick={undo} disabled={!hist.undo} title="Undo (⌘Z) · Redo (⇧⌘Z)">
                Undo
              </button>
            </div>
          </header>

          {mode === 'board' ? (
            <>
              <div className="x-board">
                <StampField
                  ref={fieldRef}
                  items={fieldItems}
                  show={field.show}
                  arrange={{ kind: field.arrangement, settings: field.settings[field.arrangement] || {} }}
                  look={fieldLook}
                  ground={ground}
                  envKey={field.envelopes}
                  camera0={field.camera}
                  onCamera={(camera) => setFieldPatch({ camera })}
                  focus={focus}
                  stageReady={stageReady}
                  onOpen={openInFocus}
                  onOpened={() => setFocus((f) => (f && f.phase === 'opening' ? { ...f, phase: 'open' } : f))}
                  onCloseStart={closeStarted}
                  onClosed={closed}
                />
                {focus ? (
                  <div className={`x-focus ${focus.phase}${stageReady ? ' ready' : ''}${focus.fade ? ' fade' : ''}`}>
                    <button type="button" className="x-focus-close" onClick={requestClose} title="Back to the field (Esc)" aria-label="Back to the field">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                      </svg>
                    </button>
                    <div className="x-focus-stage" style={{ top: STAGE_INSET.top, right: STAGE_INSET.right, bottom: STAGE_INSET.bottom, left: STAGE_INSET.left }}>
                      {stageMounted ? <Stage mail={mail} design={design} ground="transparent" view={view === 'sheet' ? 'stamp' : view} artV={`${artV}:${field.envelopes}`} crop={crop} onCrop={onCrop} cropping={navActive} onDrawn={() => setStageReady(true)} /> : null}
                    </div>
                    <div className="x-focus-foot">
                      <div className="x-focus-name">
                        <strong>{match ? match.name : nameOf(design)}</strong>
                        {art ? (
                          <a className="x-muted x-credit" href={art.page} target="_blank" rel="noreferrer" title="Its page at the museum">
                            {fullCredit(art)}
                          </a>
                        ) : null}
                      </div>
                      <Segmented options={VIEWS.slice(0, 2)} value={view === 'sheet' ? 'stamp' : view} onChange={setView} small />
                      {HOSTED ? null : (
                        <button
                          type="button"
                          className="x-button"
                          onClick={() => {
                            closed()
                            setMode('studio')
                          }}
                          title="Work on it in the Studio, with its suggestions"
                        >
                          Open in Studio
                        </button>
                      )}
                      {HOSTED ? (
                        <button type="button" className="x-save" onClick={download} title={view === 'envelope' ? 'Download it on its envelope, as a PNG' : 'Download the stamp, as a PNG'}>
                          <svg width="12" height="13" viewBox="0 0 12 13" aria-hidden="true">
                            <path d="M6 1.5v7M2.8 5.6 6 8.8l3.2-3.2M1.5 11.5h9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          Download
                        </button>
                      ) : (
                        <button type="button" className={match ? 'x-save on' : 'x-save'} onClick={save} title={match ? 'Saved — click to unsave (S)' : 'Add it to Saved (S)'} aria-pressed={!!match}>
                          <SaveMark on={!!match} />
                          {match ? 'Saved' : 'Save'}
                        </button>
                      )}
                    </div>
                  </div>
                ) : null}
                {!clean ? (
                  <button
                    type="button"
                    className={`x-panel-tab${isLight(ground) ? ' light' : ''}${field.panel ? '' : ' off'}`}
                    onClick={togglePanel}
                    aria-expanded={field.panel}
                    title={field.panel ? 'Hide the panel (P)' : 'Show the panel (P)'}
                    aria-label={field.panel ? 'Hide the panel' : 'Show the panel'}
                  >
                    <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden="true" focusable="false">
                      <path d="M1 1L6 6L1 11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                ) : null}
                {!fieldItems.length ? <div className="x-board-empty">{boardFilter === 'saved' ? 'Nothing saved yet: work on a stamp in the Studio and Save it (S).' : 'No artworks yet: paste museum links into the Studio’s Artworks tab.'}</div> : null}
              </div>
              {field.panel && !clean ? (
                focus ? (
                  stampPanel
                ) : (
                  <FieldPanel
                    arrange={{ kind: field.arrangement, settings: field.settings[field.arrangement] || {} }}
                    settingsFor={(k) => field.settings[k] || {}}
                    onArrange={setArrangement}
                    onSettings={(patch) => setField((f) => ({ ...f, settings: { ...f.settings, [f.arrangement]: { ...(f.settings[f.arrangement] || {}), ...patch } } }))}
                    look={{ ...FIELD_LOOK, ...fieldLook }}
                    onLook={(patch) =>
                      setField((f) => {
                        // a turn is the arrangement's own
                        if (patch.turn) return { ...f, look: { ...f.look, turns: { ...(f.look.turns || {}), [turnKey(f.arrangement, f.show)]: patch.turn } } }
                        return { ...f, look: { ...f.look, ...patch } }
                      })
                    }
                    show={field.show}
                    envelopes={field.envelopes}
                    onEnvelopes={(k) => setFieldPatch({ envelopes: k })}
                  />
                )
              ) : null}
            </>
          ) : (
            <>
              <Sidebar
                tab={tab}
                onTab={setTab}
                Thumb={ItemThumb}
                onPick={(t, id) => (t === 'saved' ? pickSaved(id) : pickWork(id))}
                tabs={[
                  {
                    key: 'artworks',
                    label: 'Artworks',
                    count: picks.length || undefined,
                    items: ART_TEMPLATES.map((t) => ({ id: t.key, name: t.label, design: works[t.design.art] || t.design })),
                    selected: templateKeyOf(design),
                    header: HOSTED ? null : <PasteLinks onAdd={addPicks} />,
                    remove: { label: 'Remove', title: 'Take it out of your artworks', onClick: removePick },
                    empty: (
                      <>
                        <strong>No artworks yet</strong>
                        Open a work’s page at a museum (its public-domain collection), copy the link from the address bar and paste it above. Each becomes an art stamp here.
                      </>
                    ),
                  },
                  {
                    key: 'saved',
                    label: 'Saved',
                    icon: <SaveMark on />,
                    count: doc.saved.length,
                    items: doc.saved,
                    selected: match ? match.id : null,
                    onRename: rename,
                    remove: { label: 'Unsave', title: 'Unsave it', onClick: unsave },
                    empty: (
                      <>
                        <strong>Nothing saved yet</strong>
                        Save the stamps you like with the Save button under the stamp (S). They collect here, and on the Board — point Claude at them to put them in the app.
                      </>
                    ),
                  },
                ]}
              />

              <main className="x-main">
                <div className="x-main-bar">
                  <Segmented options={VIEWS} value={view} onChange={setView} />
                  <div className="x-main-bar-right">
                    <label className="x-preview-as">
                      <span className="x-label">From</span>
                      <select
                        value={mail.id}
                        onChange={(e) => {
                          setPreviewAs(e.target.value)
                          if (isArt(design)) update({ from: e.target.value })
                        }}
                      >
                        {MAIL.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.from} — {m.city}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Segmented options={GROUNDS} value={ground} onChange={setGround} small />
                  </div>
                </div>
                <Stage mail={mail} design={design} ground={ground} view={view} artV={`${artV}:${field.envelopes}`} crop={crop} onCrop={onCrop} cropping={navActive} />
                <div className="x-main-foot">
                  <strong>{match ? match.name : nameOf(design)}</strong>
                  {art ? (
                    <a className="x-muted x-credit" href={art.page} target="_blank" rel="noreferrer" title="Its page at the museum">
                      {fullCredit(art)}
                    </a>
                  ) : null}
                  <button type="button" className={match ? 'x-save on' : 'x-save'} onClick={save} title={match ? 'Saved — click to unsave (S)' : 'Add it to Saved (S)'} aria-pressed={!!match}>
                    <SaveMark on={!!match} />
                    {match ? 'Saved' : 'Save'}
                  </button>
                </div>
                <Suggestions items={doc.suggestions} active={activeSuggestion} fresh={fresh} Thumb={ItemThumb} onPick={pickSuggestion} onMore={more} note={doc.note} />
              </main>

              {stampPanel}
            </>
          )}
        </div>
      </ArtVersion.Provider>
    </PreviewMail.Provider>
  )
}
