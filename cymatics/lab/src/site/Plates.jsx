// The Plates view: the screen itself lifts off the page and comes apart into its plates in 3D, live
// (plates3d.js, loaded the first time it opens): the screen is the top slab, and the stack floats on the
// page where the screen was. While it's open it takes the site's canvas (siteView.stage), and while it's
// lifted (.plates[data-lifted]) plates.css takes the screen's black, glass and lip away and turns Record
// and Photo into the page's own controls.
//
//   open      the top bar's Plates button (Stack closes it: the plates lay themselves back together,
//             then the 2D picture takes over again)
//   onClose   Esc with no plate out on its own
//
// The pointer on a plate slides it out a little with its name and what it's doing now (the names show
// only then), and the stack's technical drawing comes (platesDrawing.js); a click pulls it out and turns
// it to you with a caption saying what it hears, its size drawn round it and what it's doing in a column
// beside it, and ‹ › (or ← →) step to the next plate; a click beside it, or Esc, puts it back. Dragging
// turns the stack.
import { useEffect, useRef, useState } from 'react'
import { getSiteView } from './siteView.js'
import './plates.css'

const touch = typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches

export default function Plates({ open, onClose }) {
  const root = useRef(null)
  const hitRef = useRef(null)
  const names = useRef([])
  const inkRef = useRef(null)
  const specRef = useRef(null)
  const stage = useRef(null)
  const [specs, setSpecs] = useState([])
  const [active, setActive] = useState(false) // up, from opening until the plates have landed
  const [info, setInfo] = useState([])
  const [hover, setHover] = useState(null)
  const [solo, setSolo] = useState(null)
  const [turned, setTurned] = useState(false)
  const hooks = useRef({})
  const choose = (i) => {
    const s = stage.current
    if (!s) return
    if (i != null && (i < 0 || i >= s.items.length)) return
    s.setSolo(i)
    setSolo(s.want.solo)
    if (i != null) setTurned(true)
  }
  hooks.current = {
    onHover: setHover,
    onPick: choose,
    onTurned: () => setTurned(true),
    onLanded: () => {
      setActive(false)
      setSolo(null)
      setHover(null)
    },
    onInfo: setInfo,
    onSpecs: setSpecs,
    names: () => names.current,
    root: () => root.current,
    ink: () => inkRef.current,
    spec: () => specRef.current,
  }

  useEffect(() => {
    let alive = true
    if (open) {
      setActive(true)
      import('./plates3d.js').then((m) => {
        if (!alive || !hitRef.current) return
        stage.current ??= new m.PlatesStage(getSiteView(), hitRef.current, {
          onHover: (i) => hooks.current.onHover(i),
          onPick: (i) => hooks.current.onPick(i),
          onTurned: () => hooks.current.onTurned(),
          onLanded: () => hooks.current.onLanded(),
          onInfo: (l) => hooks.current.onInfo(l),
          onSpecs: (l) => hooks.current.onSpecs(l),
          names: () => hooks.current.names(),
          root: () => hooks.current.root(),
          ink: () => hooks.current.ink(),
          spec: () => hooks.current.spec(),
        })
        stage.current.setOpen(true)
      })
    } else if (stage.current) {
      stage.current.setOpen(false)
      setSolo(null)
      setHover(null)
    } else setActive(false)
    return () => {
      alive = false
    }
  }, [open])

  useEffect(
    () => () => {
      stage.current?.dispose()
      stage.current = null
    },
    [],
  )

  // Esc puts a plate back, then closes; ← → step between plates while one is out (ahead of the page's
  // own keys, which step the songs)
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      const s = stage.current
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (s && s.want.solo != null) choose(null)
        else onClose?.()
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && s && s.want.solo != null) {
        e.preventDefault()
        e.stopImmediatePropagation()
        choose(s.want.solo + (e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  const here = solo != null ? info[solo] : null
  const sp = solo != null ? specs[solo] : null
  // (the column keeps its words while it fades as the plate goes back)
  const lastSp = useRef(null)
  if (sp) lastSp.current = sp
  const label = info.length > 1 ? `The plates, apart: ${info.map((p) => p.name.toLowerCase()).join(', ')}. Drag to turn them.` : 'The plate, lifted. Drag to turn it.'
  return (
    <div className={active ? 'plates on' : 'plates'} ref={root} aria-hidden={active ? undefined : 'true'}>
      <div className="plates-hit" ref={hitRef} role="img" aria-label={label} />
      <canvas className="plates-ink" ref={inkRef} aria-hidden="true" />
      <div className={hover != null ? 'plates-names some' : 'plates-names'}>
        {info.map((p, i) => (
          <button
            key={i}
            type="button"
            ref={(el) => (names.current[i] = el)}
            className={hover === i ? 'plates-name on' : 'plates-name'}
            onClick={() => choose(i)}
            onPointerEnter={() => stage.current?.setHover(i)}
            onPointerLeave={() => stage.current?.setHover(null)}
            tabIndex={open && solo == null ? 0 : -1}
          >
            <span className="plates-words">
              <b>{p.name}</b>
              <span>{p.hears}</span>
              <span className="plates-live">{specs[i]?.live ?? '\u00a0'}</span>
            </span>
          </button>
        ))}
      </div>
      <p className={open && active && solo == null && !turned ? 'plates-hint on' : 'plates-hint'}>
        {info.length > 1 ? `Drag to turn them. ${touch ? 'Tap' : 'Click'} a plate to see it on its own.` : 'Drag to turn it.'}
      </p>
      <div className={open && here ? 'plates-caption on' : 'plates-caption'} aria-live="polite">
        {here ? (
          <>
            <div className="plates-step">
              {info.length > 1 ? (
                <button type="button" onClick={() => choose(solo - 1)} disabled={solo <= 0} aria-label="The plate under it">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M10 3.5 5.5 8l4.5 4.5" />
                  </svg>
                </button>
              ) : null}
              <h2>{here.name}</h2>
              {info.length > 1 ? (
                <button type="button" onClick={() => choose(solo + 1)} disabled={solo >= info.length - 1} aria-label="The plate over it">
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M6 3.5 10.5 8 6 12.5" />
                  </svg>
                </button>
              ) : null}
            </div>
            <p>{here.line}</p>
          </>
        ) : null}
      </div>
      <div className="plates-spec" ref={specRef} aria-hidden={sp ? undefined : 'true'}>
        {lastSp.current ? <Spec s={sp ?? lastSp.current} /> : null}
      </div>
    </div>
  )
}

/** what a plate on its own is doing, row by row (a phone keeps the four marked short) */
function Spec({ s }) {
  const rows = [
    ['Hears', s.hears, 'The part of the sound this plate is given', true],
    ['Shaking', s.g, 'How hard it shakes now: its acceleration over the plate, rms, in g', false, s.level],
    ['Ringing', [s.ringing, s.hz], 'The resonance ringing loudest now, and which of the plate’s modes it is, counted from the lowest', false],
    ['Plate', [s.plate, s.plateShort], 'What the plate is: its metal, its size and its thickness', false],
    ['Driven', s.drive, 'Where the shaker holds it', true],
    [s.medium, s.grains, 'The grains on it', true],
    ['Readable', s.readable, 'How much of its salt lies in lines, rather than loose', false],
  ]
  return (
    <dl className="plates-rows">
      {rows.map(([k, v, why, wide, level]) => (
        <div key={k} className={wide ? 'wide' : undefined} title={why}>
          <dt>{k}</dt>
          <dd>
            {Array.isArray(v) ? (
              <>
                <span className="long">{v[0]}</span>
                <span className="short">{v[1]}</span>
              </>
            ) : (
              v
            )}
            {level != null ? (
              <i className="plates-bar">
                <i style={{ transform: `scaleX(${level.toFixed(3)})` }} />
              </i>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
