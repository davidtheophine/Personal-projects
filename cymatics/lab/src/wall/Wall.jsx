// The Wall: the Pattern Rig's sound across the whole screen.
//
// Plates (the default, David 2026-12-07: "designs based off of the three-panel layout… as intricate
// … as we are seeing in the pattern view"): every square is the rig's plate as the rig shows it, all
// its plates in one exposure, cropped to the face so the squares meet. Quilt: the plates take turns,
// square by square.
//
// Or one steel sheet of welded squares (engine/sheet.js, real physics): its squares welded edge to
// edge with a post under each; one shaker drives the posts through a lever frame, so the figures run
// across the seams by themselves. Where the posts sit makes the wall (LAYOUTS): the same figure in
// every square (Grid), each the mirror of the next (Mirror), turned a quarter each square (Swirl),
// bending across the wall (Drift), or a maze (Random). A sheet's figures are a lattice's, more
// regular than a free plate's.
//
// It plays the pattern open in the rig (read only: the Wall writes nothing to your files). Until the
// mic is on, a silent bow walks the sheet through its own resonances, so the salt always lies in a
// figure (engine/bow.js); ← and → bow the next one, and space starts and stops the mic.
//
// The dock holds only what's needed (David, 2026-12-06): the mic, the layout, the zoom, the noise
// cap and the way back to the rig, each explained in words over the picture while the pointer is on
// it. It fades after a few still seconds and comes back with the pointer.
//
// The noise cap (a marked liberty, design.clarity): salt that hasn't gathered into a line, lying no
// thicker than an even sprinkle, fades from the picture, and so does most of the salt in flight.
// While the sound changes faster than the salt can follow, only the lines it has drawn show.
//
// The view can still show one plate, a print of tiles, the liquids and the schematic (view.js); the
// headless checks reach them with window.__wall.set({ tiles, medium, view, … }).
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { MEDIA } from '../engine/liquid.js'
import { LAYOUTS } from '../engine/sheet.js'
import { ROUTES, getJSON } from '../lab/files.js'
import { TEMPLATES, normalize } from '../patterns/design.js'
import LiveMic from '../patterns/LiveMic.jsx'
import { session } from '../patterns/session.js'
import { getWallView } from './view.js'

const KEY = 'cymatics.wall'
const VERSION = 4
// the rig's own plates, tiled (wallSpec 'print'), before the sheet's layouts
const PLATE_LAYOUTS = {
  plates: { label: 'Plates', together: true },
  quilt: { label: 'Quilt', together: false },
}
const ALL_LAYOUTS = { ...PLATE_LAYOUTS, ...LAYOUTS }
// tiles: null means the layout's (the checks may set 'plate', 'print' or 'sheet' for one visit)
const DEFAULTS = { v: VERSION, layout: 'plates', cells: 4, clarity: 0.6, tiles: null, posts: 'together', wander: 0.6, seed: 1, rule: 'mirror', view: 'sand', medium: 'salt' }
const KEEP = ['layout', 'cells', 'clarity'] // what the dock sets; the rest only the checks change, for one visit
const SQUARES = [2, 16]
const IDLE_MS = 2600 // the dock fades after this long with the pointer still (not while it's on the dock)

// what each control does, in words over the picture while the pointer is on it
const HINTS = {
  mic: 'Your voice, or whatever the room plays, shakes the plates. Until then a silent bow plays their own notes, one after another.',
  stop: 'Back to the silent bow: the plates’ own notes, one after another.',
  plates: 'Every square is the Pattern Rig’s plate as you see it there, all its plates in one exposure.',
  quilt: 'The plates take turns, square by square: each square one plate’s figure (bass, middle, treble).',
  lattice: 'Every square draws the same figure.',
  mirror: 'Each square is the mirror image of the next, like a kaleidoscope.',
  pinwheel: 'Each square’s figure is turned a quarter from the next, so they swirl.',
  drift: 'The figure bends slowly from one side of the wall to the other.',
  wild: 'No order: the lines wander like a maze.',
  zoom: 'How many squares fit across the screen.',
  clarity: 'Hides salt that’s still moving or hasn’t settled into a line, so a busy sound stays readable. Only the picture changes: the salt moves as it would.',
  patterns: 'The Pattern Rig, where you choose how sound becomes a figure (one plate, three plates…). The wall plays what’s open there.',
  gallery: 'The photographs you took in the Pattern Rig (Photograph, P), to look at as salt, sand, ink or a cyanotype, and download.',
  looks: 'The Look Lab: the figure playing in the rig, drawn grain by grain as glitter, paint or glass, its colour and shine following where each grain lies.',
  writer: 'The Writer: a machine that prints the rig’s figures onto film as a sound plays, kept as rolls you can play back, scrub and clip.',
}

// a scratch run (the headless checks) starts from the defaults and keeps nothing
const SCRATCH = typeof location !== 'undefined' && new URLSearchParams(location.search).has('scratch')

const clamp = (x, lo, hi, d) => (Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d)

function loadSettings() {
  if (SCRATCH) return { ...DEFAULTS }
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}')
    const kept = Object.fromEntries(KEEP.filter((k) => k in old).map((k) => [k, old[k]]))
    // before the posts had layouts (v2), the zoom was set for the old wall: take the new one
    if (!(old.v >= 2)) {
      delete kept.layout
      delete kept.cells
    }
    // the rig's plates became the default layout (v4)
    if (!(old.v >= 4)) delete kept.layout
    const w = { ...DEFAULTS, ...kept }
    if (!ALL_LAYOUTS[w.layout]) w.layout = DEFAULTS.layout
    w.cells = Math.round(clamp(w.cells, SQUARES[0], SQUARES[1], DEFAULTS.cells))
    w.clarity = clamp(w.clarity, 0, 1, DEFAULTS.clarity)
    return w
  } catch {
    return { ...DEFAULTS }
  }
}

/** A sheet's block for a layout: squares a side. */
const blockFor = (layout) => LAYOUTS[layout]?.block ?? 4

/** The settings as the view and the session take them: the tiles the layout makes (unless a check
 * set its own), and for the rig's plates, all of them together in every square or taking turns. */
function effective(w) {
  const pl = PLATE_LAYOUTS[w.layout]
  const tiles = w.tiles ?? (pl ? 'print' : 'sheet')
  return { ...w, tiles, together: tiles === 'print' && (pl ? pl.together : false), rule: pl ? 'mirror' : w.rule }
}

const subscribe = (fn) => session.subscribe(fn)
const useSession = () => useSyncExternalStore(subscribe, () => session.version)

/**
 * The pattern the session plays for these wall settings: a sheet replaces the plate; the medium
 * rides on it; the Wall's noise cap stands in for the pattern's (salt only: a liquid has no salt).
 */
export function wallDesign(pattern, w) {
  const medium = wallMedium(pattern, w)
  const clarity = MEDIA[medium].liquid ? 0 : clamp(w.clarity, 0, 1, 0)
  if (w.tiles !== 'sheet') return { ...pattern, medium, clarity }
  const layout = LAYOUTS[w.layout] ? w.layout : 'mirror'
  return { ...pattern, medium, clarity, model: 'real', shape: 'sheet', bloch: w.posts, block: blockFor(layout), layout, wander: w.wander, postSeed: w.seed }
}

/** What's on the wall's plate: its own medium (the checks set a liquid), or else the rig's grains
 * (salt, or the sand the pattern chose). */
function wallMedium(pattern, w) {
  const own = MEDIA[w.medium] ? w.medium : 'salt'
  if (own !== 'salt') return own
  const m = MEDIA[pattern?.medium]
  return m && !m.liquid ? pattern.medium : 'salt'
}

const micOn = () => session.source.kind === 'mic' && session.playing
const toggleMic = () => (micOn() ? session.pause() : session.play('mic'))

export default function Wall() {
  useSession()
  const host = useRef(null)
  const dock = useRef(null)
  const over = useRef(false)
  const wakeRef = useRef(() => {})
  const [w, setW] = useState(loadSettings)
  const [rigPattern, setRigPattern] = useState(null)
  const [hint, setHint] = useState(null)
  const [awake, setAwake] = useState(true)
  const set = (patch) => setW((o) => ({ ...o, ...patch }))

  // the pattern open in the rig (read only)
  useEffect(() => {
    getJSON(ROUTES.state)
      .then((s) => s?.current && setRigPattern(normalize(s.current)))
      .catch(() => {})
  }, [])
  const base = useMemo(() => rigPattern ?? normalize(TEMPLATES[0].design), [rigPattern])
  const e = effective(w)
  const design = useMemo(() => wallDesign(base, e), [base, e.tiles, w.layout, w.posts, w.wander, w.seed, w.medium, w.clarity])

  useEffect(() => {
    if (!SCRATCH) localStorage.setItem(KEY, JSON.stringify(w))
    const v = getWallView()
    const x = effective(w)
    v.wall = { ...v.wall, tiles: x.tiles, together: x.together, rule: x.rule, cells: w.cells, block: blockFor(w.layout), view: w.view, medium: wallMedium(base, w) }
  }, [w, base])

  useEffect(() => {
    session.setDesign(design)
  }, [design])

  // one plate (the checks' tiles: 'plate') fits above the dock: tell the view how tall it is
  useEffect(() => {
    const el = dock.current
    const v = getWallView()
    const ro = new ResizeObserver(() => (v.wall = { ...v.wall, inset: el.getBoundingClientRect().height + 16 }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const v = getWallView()
    v.attach(host.current)
    const h = host.current
    return () => v.detach(h)
  }, [])

  // the dock fades when the pointer is still, and comes back with it (or any key)
  useEffect(() => {
    let t = 0
    const wake = () => {
      setAwake(true)
      clearTimeout(t)
      t = setTimeout(() => !over.current && setAwake(false), IDLE_MS)
    }
    wakeRef.current = wake
    wake()
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel']
    for (const e of events) window.addEventListener(e, wake, { passive: true })
    // (for the headless checks: window.__wall.set({ layout: 'pinwheel' }), .wake(), .hint(text))
    window.__wall = { set: (patch) => setW((o) => ({ ...o, ...patch })), wake, hint: setHint }
    return () => {
      clearTimeout(t)
      for (const e of events) window.removeEventListener(e, wake)
    }
  }, [])

  // space starts and stops the mic; ← → bow the next resonance while the bow plays
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if (e.code === 'Space' && t?.tagName !== 'BUTTON') {
        e.preventDefault()
        toggleMic()
      } else if ((e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !session.driven) {
        e.preventDefault()
        session.stepBow(e.code === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const s = session
  const live = micOn()
  // a control's words show while the pointer (or the keyboard) is on it
  const explain = (text) => ({
    onPointerEnter: () => setHint(text),
    onPointerLeave: () => setHint(null),
    onFocus: () => setHint(text),
    onBlur: () => setHint(null),
  })
  const words = s.error || hint

  return (
    <div className={awake ? 'wall' : 'wall asleep'}>
      <div className="wall-canvas" ref={host} />
      {s.loading && !s.loaded ? <p className="wall-note">Finding the plate’s modes…</p> : null}
      <section
        className={awake ? 'wall-dock' : 'wall-dock asleep'}
        aria-label="The wall"
        ref={dock}
        onPointerEnter={() => (over.current = true)}
        onPointerLeave={() => {
          over.current = false
          wakeRef.current()
        }}
      >
        {words ? <p className={s.error ? 'wall-hint wall-error' : 'wall-hint'}>{words}</p> : null}
        <span className="wall-mic" {...explain(live ? HINTS.stop : HINTS.mic)}>
          <LiveMic className="inline" record={false} />
        </span>
        <div className="x-segmented small wall-fixed" role="radiogroup" aria-label="Layout">
          {Object.entries(ALL_LAYOUTS).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={w.layout === k} className={w.layout === k ? 'on' : ''} onClick={() => set({ layout: k })} {...explain(HINTS[k])}>
              {l.label}
            </button>
          ))}
        </div>
        <label className="wall-group wall-cells" {...explain(HINTS.zoom)}>
          <span className="x-label">Zoom</span>
          <input type="range" min={SQUARES[0]} max={SQUARES[1]} step={1} value={SQUARES[0] + SQUARES[1] - w.cells} onChange={(e) => set({ cells: SQUARES[0] + SQUARES[1] - Number(e.target.value) })} aria-label="Zoom" />
        </label>
        <label className="wall-group wall-cells" {...explain(HINTS.clarity)}>
          <span className="x-label">Noise cap</span>
          <input type="range" min={0} max={1} step={0.05} value={w.clarity} onChange={(e) => set({ clarity: Number(e.target.value) })} aria-label="Noise cap" />
          <span className="x-value">{w.clarity > 0 ? Math.round(w.clarity * 100) : 'Off'}</span>
        </label>
        <nav className="x-siblings wall-nav" aria-label="Labs">
          <a href={`rig.html${location.search}`} {...explain(HINTS.patterns)}>
            Patterns
          </a>
          <a href={`index.html${location.search}`} {...explain(HINTS.looks)}>
            Looks
          </a>
          <a href={`wall.html${location.search}`} className="on" aria-current="page">
            Wall
          </a>
          <a href={`gallery.html${location.search}`} {...explain(HINTS.gallery)}>
            Gallery
          </a>
          <a href={`writer.html${location.search}`} {...explain(HINTS.writer)}>
            Writer
          </a>
        </nav>
      </section>
    </div>
  )
}
