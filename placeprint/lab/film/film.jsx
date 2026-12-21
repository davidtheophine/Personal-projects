// Placeprint’s launch film: a 16.5-second loop, 1920 × 1080 (or 4:3, or 9:16 for Reels: format.js): places cut on the star, then how a print is made with the print's
// own shader (story.js), then showing it in the release page's own 3D levels (stage.js), on one
// timeline (script.js), with its score: three tracks, Chords, Weather and Loom, over the same sounds (score.js,
// weather.js, loom.js, played from recordings by sound.js). Under it, the timeline (timeline.jsx): press anywhere on
// it and drag to scrub. Space plays and pauses, ← → step a frame (Shift: ten). Sound plays at 1×, and the
// picture follows it.
// ?t=6.5 opens paused at a time; ?track=chords or ?track=weather on another track; ?format=9x16 or 4x3 in
// another format (the Format switch reloads the page in it); ?export is the bare stage for
// scripts/film-export.mjs (window.__film), and ?export&sound the sound alone.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/asset/fonts.css'
import '../src/explorer/dials.css'
import '../app/app.css'
import './film.css'
import { Seg, Switch } from '../src/explorer/dials.jsx'
import { LEVELS } from '../app/levels-art.js'
import { DPR, RECT, STAGE, makeFilm } from './stage.js'
import { FORMAT, FORMATS } from './format.js'
import { FPS, LOOP, sceneAt } from './script.js'
import { Player, TRACKS, busesOf, clips as soundClips, make, render, scale, wav } from './sound.js'
import { ALL } from './score.js'
import { Notes, loadNotes, saveNotes } from './notes.jsx'
import { Timeline, lanesOf, snapStage } from './timeline.jsx'

const q = new URLSearchParams(location.search)
const EXPORT = q.has('export')
const START = Math.max(0, Math.min(LOOP - 1 / FPS, Number(q.get('t')) || 0))
const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

const SOUND_ONLY = EXPORT && q.has('sound')
const TRACK = TRACKS.some((x) => x.key === q.get('track')) ? q.get('track') : TRACKS[0].key

// the sound, for the export: a track's mix (levelled), its mix without its hall (dry) or a stem (one of its
// buses) at the mix's level, as a 24-bit WAV in base64, with what the mix measured
const making = {}
async function soundFor(which = 'mix', track = TRACKS[0].key) {
  making[track] ||= make(track)
  const m = await making[track]
  const ch = which === 'mix' ? m.mix : which === 'dry' ? scale(await render({ track, dry: true }), 10 ** (m.gain / 20)) : m.stems[which]
  if (!ch) throw new Error(`no sound called ${which}`)
  const data = await new Promise((res, rej) => {
    const f = new FileReader()
    f.onload = () => res(String(f.result).split(',')[1])
    f.onerror = () => rej(f.error)
    f.readAsDataURL(new Blob([wav(ch)]))
  })
  return { wav: data, lufs: m.lufs, peak: m.peak, gain: m.gain, reduced: m.reduced, shaved: m.shaved }
}
if (EXPORT) window.__film = { ready: false, error: null, seek: async () => {}, sound: soundFor, loop: LOOP, tracks: TRACKS.map((x) => ({ key: x.key, name: x.name, buses: x.buses.map(([b]) => b) })), all: ALL.map((x) => ({ key: x.key, name: x.name, buses: x.buses.map(([b]) => b) })) }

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
  const [sound, setSound] = useState(false) // (off at first: a page may only sound once it's clicked)
  const [track, setTrack] = useState(TRACK) // which music plays under the sounds
  const trackRef = useRef(track)
  trackRef.current = track
  const laneList = useMemo(() => lanesOf(TRACKS.find((x) => x.key === track).buses), [track])
  const [made, setMade] = useState(null) // the sound: null, 'making', 'ready' (both tracks), or why it couldn't be made
  const [have, setHave] = useState({}) // track → its stems are made (and loaded)
  const audio = useRef({ ctx: null, player: new Player() })
  const [sounds, setSounds] = useState(() => soundClips(TRACK)) // the track's clips, for the lanes
  const [waves, setWaves] = useState({}) // track → each stem's waveform, once it's made
  const [lanes, setLanes] = useState({}) // bus → heard (one not in it is)
  // the rig: what's picked on the timeline, and the notes left on it
  const [sel, setSel] = useState(null)
  const [notes, setNotes] = useState([])
  const [noteErr, setNoteErr] = useState(null)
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

  // the sound: made once the film is (it needs no click to be made, only to be heard), the track shown
  // first, then the other; its stems drawn in the lanes; heard once it's turned on, in that click
  useEffect(() => {
    if (!ready || EXPORT || made) return
    setMade('making')
    ;(async () => {
      for (const k of [track, ...TRACKS.map((x) => x.key).filter((x) => x !== track)]) {
        const m = await make(k)
        audio.current.player.load(k, m.stems)
        setWaves((w) => ({ ...w, [k]: wavesOf(m.stems) }))
        setHave((h) => ({ ...h, [k]: true }))
        if (k === trackRef.current) setSounds(soundClips(k)) // (now with the recordings' own onsets)
      }
      setMade('ready')
    })().catch((e) => {
      console.error(e)
      setMade(String((e && e.message) || e))
    })
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
  const onSound = (on) => {
    setSound(on)
    if (!on) return
    const a = audio.current
    if (!a.ctx) a.player.ctx = a.ctx = new AudioContext({ latencyHint: 'interactive' })
    a.ctx.resume()
  }
  useEffect(() => () => audio.current.ctx && audio.current.ctx.close(), [])
  const live = sound && !!have[track] && speed === 1 // (it plays at 1× only)
  // the other track: heard at once from the same moment (if it's made), its clips in the lanes; a clip
  // picked on the last one's let go (a note keeps its track, and takes the rig back to it)
  const onTrack = (k) => {
    if (k === track) return
    setTrack(k)
    audio.current.player.use(k)
    setSounds(soundClips(k))
    setSel((s) => (s && s.kind === 'clip' ? null : s))
  }
  // a lane turned off or on; alone: it alone (or, if it's alone already, all of them again)
  const onLane = (bus, alone) => {
    const BUSES = busesOf(track)
    setLanes((was) => {
      const on = (b) => was[b] !== false
      const only = BUSES.every((b) => on(b) === (b === bus))
      const next = { ...was }
      for (const b of BUSES) next[b] = alone ? only || b === bus : b === bus ? !on(b) : on(b)
      for (const b of BUSES) audio.current.player.hear(b, next[b])
      return next
    })
  }

  // the notes: read once, written whenever they change
  useEffect(() => {
    if (EXPORT) return
    loadNotes()
      .then(setNotes)
      .catch((e) => setNoteErr(String(e.message || e)))
  }, [])
  const keepNotes = (next) => {
    setNotes(next)
    saveNotes(next)
      .then(() => setNoteErr(null))
      .catch((e) => setNoteErr(`The notes weren't saved: ${e.message || e}`))
  }
  const addNote = (text) => {
    const { note, ...what } = sel // eslint-disable-line no-unused-vars
    const heard = sound && Object.fromEntries(busesOf(track).map((b) => [b, lanes[b] !== false]))
    const n = { id: crypto.randomUUID(), savedAt: new Date().toISOString(), text, done: false, what, scene: sceneAt(what.from).name, look: { light, clouds, track, sound: heard } }
    keepNotes([...notes, n])
    setSel({ ...what, note: n.id })
  }
  const pickNote = (n) => {
    const k = n.look && n.look.track
    if (k && k !== track && TRACKS.some((x) => x.key === k)) onTrack(k)
    setSel({ ...n.what, note: n.id })
  }

  // playing: the film's own clock, or the sound's when it's playing (it never runs in the export, which
  // seeks frame by frame)
  useEffect(() => {
    if (!ready || EXPORT) return undefined
    if (!playing) {
      if (!scrub.current.on) draw(tRef.current, true) // (a scrub draws its own, quick till it's let go)
      return undefined
    }
    const ear = live ? audio.current.player : null
    if (ear) ear.play(tRef.current)
    let raf = 0
    let last = performance.now()
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const at = ear ? ear.time() : null
      tRef.current = at != null ? at : (tRef.current + dt * speed) % LOOP
      draw(tRef.current, false)
      setT(tRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      if (ear) ear.stop()
    }
  }, [ready, playing, speed, live]) // eslint-disable-line react-hooks/exhaustive-deps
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
      if (e.key === 'Escape') setSel(null)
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
    <div id="film-stage" data-loop-ms={LOOP * 1000} data-seam="cut" data-format={FORMAT.key} style={{ width: STAGE.w, height: STAGE.h }}>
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
          <i className="film-safe" style={{ top: FORMAT.safe.top, right: FORMAT.safe.right, bottom: FORMAT.safe.bottom, left: FORMAT.safe.left }} />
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
        <Timeline
          t={t}
          width={wide}
          playing={playing}
          onScrub={onScrub}
          shoot={ready && !error ? shoot : null}
          look={`${light}|${clouds}`}
          lanes={laneList}
          sounds={sounds}
          waves={waves[track] || null}
          heard={lanes}
          onLane={onLane}
          sel={sel}
          onSelect={setSel}
          notes={notes}
          onPick={pickNote}
        />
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
          <div className="film-seg" title="Its score and sounds, every one a recording (film/CREDITS.md). It plays at 1×, and the picture follows it">
            <Switch label="Sound" value={sound} onChange={onSound} />
          </div>
          <div className="film-seg" title="The music under the same sounds: Loom (the film's own), the harp, strings and a solo violin in D flat, with the effects tuned into its chords; Chords, piano and strings in A major; Weather, woodwinds and brass in C minor, in three, with the timpani. Switch while it plays to hear another from the same moment">
            <Seg label="Track" value={track} options={TRACKS.map((x) => [x.key, x.name])} onChange={onTrack} />
          </div>
          {sound && !have[track] ? (
            <span className="film-note" title={made === 'making' || !made ? undefined : made}>
              {made === 'making' || !made ? 'Making the sound…' : 'Couldn’t make the sound'}
            </span>
          ) : sound && speed !== 1 ? (
            <span className="film-note">Sound plays at 1×</span>
          ) : null}
          <i className="film-gap" />
          <div className="film-seg" title="The film cut for each medium: 16:9, 4:3, or 9:16 for Reels and Stories (its print bigger, kept clear of the app's words and buttons; Guides shows where they are). Switching reloads the page in it">
            <Seg label="Format" value={FORMAT.key} options={Object.values(FORMATS).map((f) => [f.key, f.name])} onChange={toFormat} />
          </div>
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
        <Notes sel={sel} notes={notes} onAdd={addNote} onChange={keepNotes} onPick={pickNote} status={noteErr || (made && made !== 'making' && made !== 'ready' ? `No sound: ${made}` : '')} />
      </div>
    </div>
  )
}

/** the page again in another format, at the same moment, on the same track */
function toFormat(key) {
  const q = new URLSearchParams(location.search)
  if (key === '16x9') q.delete('format')
  else q.set('format', key)
  location.search = q.toString()
}

/** each stem's waveform, small: the loudest of each of its stretches (both sides), on one scale for all
 * (as a square root, so the quiet lanes still show) */
function wavesOf(stems, n = 1600) {
  const BUSES = Object.keys(stems)
  const peaks = {}
  let top = 1e-9
  for (const b of BUSES) {
    const [L, R] = stems[b]
    const out = new Float32Array(n)
    const per = L.length / n
    for (let k = 0; k < n; k++) {
      let m = 0
      for (let i = Math.floor(k * per), e = Math.floor((k + 1) * per); i < e; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]))
      out[k] = m
      top = Math.max(top, m)
    }
    peaks[b] = out
  }
  for (const b of BUSES) peaks[b] = peaks[b].map((v) => Math.sqrt(v / top))
  return peaks
}

// (not in StrictMode: its second mount would make the film's view twice)
createRoot(document.getElementById('root')).render(SOUND_ONLY ? null : <Film />)
