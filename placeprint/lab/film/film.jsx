// Placeprint’s launch film: a 17.5-second loop, 1920 × 1080: places cut on the star, then how a print is made with the print's
// own shader (story.js), then showing it in the release page's own 3D levels (stage.js), on one
// timeline (script.js). Under it, the timeline (timeline.jsx): press anywhere on it and drag to scrub.
// Space plays and pauses, ← → step a frame (Shift: ten).
// ?t=6.5 opens paused at a time; ?export is the bare stage for scripts/film-export.mjs (window.__film).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/asset/fonts.css'
import '../src/explorer/dials.css'
import '../app/app.css'
import './film.css'
import { Seg, Switch } from '../src/explorer/dials.jsx'
import { LEVELS } from '../app/levels-art.js'
import { DPR, RECT, STAGE, makeFilm } from './stage.js'
import { FPS, LOOP } from './script.js'
import { Timeline, snapStage } from './timeline.jsx'

const q = new URLSearchParams(location.search)
const EXPORT = q.has('export')
const START = Math.max(0, Math.min(LOOP - 1 / FPS, Number(q.get('t')) || 0))
const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

if (EXPORT) window.__film = { ready: false, error: null, seek: async () => {} }

function Film() {
  const story = useRef(null)
  const paper = useRef(null)
  const shade = useRef(null)
  const box = useRef(null)
  const gl = useRef(null)
  const ink = useRef(null)
  const names = useRef([])
  const data = useRef(null)
  const film = useRef(null)
  const [status, setStatus] = useState('Making the prints')
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)
  const [t, setT] = useState(START)
  const [playing, setPlaying] = useState(!EXPORT && !q.has('t'))
  const [speed, setSpeed] = useState(1)
  const [guides, setGuides] = useState(false)
  const [light, setLight] = useState(q.get('light') !== 'off')
  const [clouds, setClouds] = useState(true) // the wind comes as clouds, or as its lines
  const [scale, setScale] = useState(1)
  const tRef = useRef(START)
  const playRef = useRef(playing)
  playRef.current = playing
  const cloudsRef = useRef(clouds)
  cloudsRef.current = clouds
  const scrub = useRef({ on: false, was: false, raf: 0, want: 0 }) // the timeline, held
  const bar = useRef(null)

  // a frame on the stage
  const pose = (time, dpr) => film.current.render(time, { dpr })
  // (the story's drawn at the screen's own size while it plays, so it keeps up; sharp when it stops)
  const draw = (time, sharp = EXPORT || !playRef.current) => (film.current ? pose(time, sharp ? DPR : 1) : null)

  useEffect(() => {
    let alive = true
    const els = { story: story.current, paper: paper.current, shade: shade.current, box: box.current, gl: gl.current, ink: ink.current, names: names.current, data: data.current }
    makeFilm(els, (w) => alive && setStatus(w))
      .then((f) => {
        if (!alive) return
        film.current = f
        f.setLight(q.get('light') !== 'off')
        if (f.setClouds) f.setClouds(cloudsRef.current)
        window.__filmInfo = f.info
        window.__filmDraw = (time) => draw(time, true) // (for timing a frame from a script)
        draw(tRef.current)
        setReady(true)
        window.__done = true
        if (EXPORT)
          Object.assign(window.__film, {
            ready: true,
            // (ms, as the export counts them: frame i is at i × 1000 / 60)
            seek: async (ms) => {
              draw(ms / 1000, true)
              await frames()
            },
          })
      })
      .catch((e) => {
        const m = String((e && e.message) || e)
        setError(m)
        if (EXPORT) window.__film.error = m
        console.error(e)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!film.current) return
    film.current.setLight(light)
    draw(tRef.current)
  }, [light]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!film.current || !film.current.setClouds) return
    film.current.setClouds(clouds)
    draw(tRef.current)
  }, [clouds]) // eslint-disable-line react-hooks/exhaustive-deps

  // playing: the film's own clock (it never runs in the export, which seeks frame by frame)
  useEffect(() => {
    if (!ready || EXPORT) return undefined
    if (!playing) {
      if (!scrub.current.on) draw(tRef.current, true) // (a scrub draws its own, quick till it's let go)
      return undefined
    }
    let raf = 0
    let last = performance.now()
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      tRef.current = (tRef.current + dt * speed) % LOOP
      draw(tRef.current, false)
      setT(tRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready, playing, speed]) // eslint-disable-line react-hooks/exhaustive-deps
  const seek = (time, sharp) => {
    const tt = ((time % LOOP) + LOOP) % LOOP
    tRef.current = tt
    setT(tt)
    draw(tt, sharp)
  }
  useEffect(() => {
    if (EXPORT) return undefined
    const key = (e) => {
      if (e.target.closest && e.target.closest('input, textarea')) return
      if (scrub.current.on) return
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        setPlaying(false)
        playRef.current = false
        const step = (e.shiftKey ? 10 : 1) / FPS
        seek(Math.round((tRef.current + (e.key === 'ArrowLeft' ? -step : step)) * FPS) / FPS)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the stage, scaled to fit the window over the timeline and the controls (it's drawn at its own size
  // either way)
  useLayoutEffect(() => {
    if (EXPORT) return undefined
    const fit = () => {
      const under = bar.current ? bar.current.offsetHeight : 140
      setScale(Math.min(1, (window.innerWidth - 48) / STAGE.w, (window.innerHeight - 54 - under) / STAGE.h))
    }
    fit()
    let raf = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(fit) // (the controls take two rows in a narrow window)
    })
    if (bar.current) ro.observe(bar.current)
    window.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('resize', fit)
      ro.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])

  // scrubbing: the film stops while it's held (and plays on after, if it was), drawn quick under the
  // pointer, once a screen frame, and sharp once it's let go
  const onScrub = (phase, time) => {
    const s = scrub.current
    if (phase === 'start') {
      s.on = true
      s.was = playRef.current
      playRef.current = false
      setPlaying(false)
    }
    tRef.current = time
    setT(time)
    if (phase === 'end') {
      s.on = false
      cancelAnimationFrame(s.raf)
      s.raf = 0
      if (s.was) setPlaying(true)
      else draw(time, true)
      return
    }
    s.want = time
    if (!s.raf)
      s.raf = requestAnimationFrame(() => {
        s.raf = 0
        if (s.on) draw(s.want, false)
      })
  }

  // the timeline's frames: each drawn on the stage and copied off it in the same task (its WebGL canvases
  // keep no picture once the page is painted), then the stage put back as it was
  const shoot = useCallback((times, w, h) => {
    const el = document.getElementById('film-stage')
    if (!film.current || !el) return null
    const into = document.createElement('canvas')
    try {
      return times.map((time) => {
        pose(time, 0.5) // (the story at a quarter of its pixels: plenty for a tile)
        return snapStage(el, w, h, into)
      })
    } catch (e) {
      console.error(e)
      return null
    } finally {
      draw(tRef.current)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const at = { left: RECT.x, top: RECT.y, width: RECT.w, height: RECT.h }
  const stage = (
    <div id="film-stage" data-loop-ms={LOOP * 1000} data-seam="cut" style={{ width: STAGE.w, height: STAGE.h }}>
      <div className="film-shade" ref={shade} style={at} />
      <canvas className="film-story" ref={story} aria-hidden="true" />
      <canvas className="film-paper" ref={paper} style={at} aria-hidden="true" />
      <div className="lv on" ref={box}>
        <div className="lv-gl" ref={gl} />
        <canvas className="lv-ink" ref={ink} aria-hidden="true" />
        <div className="lv-names">
          {LEVELS.map((L, i) => (
            <div key={L.key} className="lv-name" ref={(el) => (names.current[i] = el)}>
              <span className="lv-words">
                <b>{L.name}</b>
                <span> </span>
              </span>
            </div>
          ))}
        </div>
        <div className="lv-data" ref={data} />
      </div>
      {guides ? (
        <div className="film-guides" aria-hidden="true">
          <i className="film-safe" />
          <i className="film-cross" style={{ left: RECT.x + RECT.w / 2, top: RECT.y + RECT.h / 2 }} />
        </div>
      ) : null}
      {!ready || error ? <div className="film-wait">{error ? `Couldn’t make it: ${error}` : `${status}…`}</div> : null}
    </div>
  )
  if (EXPORT) return stage

  const wide = Math.max(640, STAGE.w * scale)
  return (
    <div className="film">
      <div className="film-fit" style={{ width: STAGE.w * scale, height: STAGE.h * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>{stage}</div>
      </div>
      <div className="film-bar" ref={bar} style={{ width: wide }}>
        <Timeline t={t} width={wide} playing={playing} onScrub={onScrub} shoot={ready && !error ? shoot : null} look={`${light}|${clouds}`} />
        <div className="film-controls">
          <button type="button" className="film-play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} title="Space">
            {playing ? (
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <rect x="4" y="3" width="2.6" height="10" rx="0.8" fill="currentColor" />
                <rect x="9.4" y="3" width="2.6" height="10" rx="0.8" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5Z" fill="currentColor" />
              </svg>
            )}
          </button>
          <div className="film-seg" title="How fast it plays">
            <Seg label="Speed" value={speed} options={[[0.25, '¼×'], [0.5, '½×'], [1, '1×']]} onChange={setSpeed} />
          </div>
          <i className="film-gap" />
          <div className="film-seg" title="The wind comes in as clouds it combs into its lines, or as its lines alone">
            <Seg label="Wind" value={clouds ? 'clouds' : 'lines'} options={[['clouds', 'Clouds'], ['lines', 'Lines']]} onChange={(v) => setClouds(v === 'clouds')} />
          </div>
          <div className="film-seg" title="The shine runs across the strands as the stack turns (the release page keeps it still)">
            <Switch label="Light" value={light} onChange={setLight} />
          </div>
          <div className="film-seg" title="The safe area, and a cross on the star every cut holds still">
            <Switch label="Guides" value={guides} onChange={setGuides} />
          </div>
        </div>
      </div>
    </div>
  )
}

// (not in StrictMode: its second mount would make the film's view twice)
createRoot(document.getElementById('root')).render(<Film />)
