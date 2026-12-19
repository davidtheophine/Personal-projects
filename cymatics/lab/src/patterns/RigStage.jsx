// The Pattern Rig's stage, dock and spectrum.
//   RigStage   the plate, big, in the room the panels leave (Sand, the Schematic, or both), its
//              caption and "The plate hears: …" printed on the picture. The GL canvas covers the
//              whole window, so panels coming and going only move the figure's rectangle.
//   RigDock    the transport (play, the sound: Mic or a file) and the timeline: the
//              sound only (David, 2026-12-06: "keep it to sound only"), drawn in grains (grainWave.js):
//              the Score (its height the tune, its thickness the loudness, a twist at each syllable,
//              the plates' rows under it) or the earlier Ribbon, with the held notes named. A file's, to click, drag a loop on and
//              double-click; the mic's last 12 s, newest at the right.
//   Spectrum   your spectrum against what the plate hears and the plate's resonances (Pitch).
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { MATERIALS } from '../engine/materials.js'
import { useExplain } from '../explorer/dials.jsx'
import * as Engine from '../render/Engine.js'
import { honesty, physicsLiberties, pictureLiberties } from './design.js'
import { RECORDING, session } from './session.js'
import LiveMic from './LiveMic.jsx'
import { onPhotoState, photoError, photoState, takePhotograph } from './photo.js'
import { GrainStrip } from './grainWave.js'
import { SONO_ROWS, heldNotes, noteName, rowOfF } from './sonogram.js'
import { getView } from './view.js'
import { lookDesign, rigLook } from './look.js'

const cls = (...xs) => xs.filter(Boolean).join(' ')
const subscribe = (fn) => session.subscribe(fn)
const useSession = () => useSyncExternalStore(subscribe, () => session.version)
const LIGHT = '#e9e8e4'

export default function RigStage({ design, view, ground, bare }) {
  useSession()
  const host = useRef(null)
  const schEl = useRef(null)
  const sandEl = useRef(null)

  useEffect(() => {
    session.setDesign(design)
  }, [design])

  // the room "The plate hears: …" takes (it wraps to as many lines as it needs), so the views end above
  // it and the plate's caption never runs into it; it only grows while a pattern plays (its numbers
  // change), so the plate doesn't jump, and starts again with a new pattern
  const hears = useRef(null)
  const reserve = useRef(0)
  const fitHears = useRef(() => {})
  fitHears.current = () => {
    const el = hears.current
    const st = host.current
    if (!el || !st) return
    const need = Math.max(58, Math.ceil(el.offsetHeight) + 22)
    if (need <= reserve.current) return
    reserve.current = need
    st.style.setProperty('--hears-h', `${need}px`)
  }
  useEffect(() => {
    const ro = new ResizeObserver(() => fitHears.current())
    if (hears.current) ro.observe(hears.current)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    reserve.current = 0
    fitHears.current()
  }, [design])

  // space plays and pauses (not while typing or on a button, which space presses); P photographs
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      const typing = t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
      if (e.code === 'KeyP' && !typing) {
        e.preventDefault()
        takePhotograph(getView(), session.design)
        return
      }
      if (e.code !== 'Space') return
      if (typing || t?.tagName === 'BUTTON' || t?.getAttribute?.('role') === 'slider') return
      e.preventDefault()
      session.toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    getView().ground = ground
  }, [ground])

  useEffect(() => {
    const v = getView()
    v.attach(host.current, { schematic: view === 'sand' ? null : schEl.current, sand: view === 'schematic' ? null : sandEl.current })
    const h = host.current
    return () => v.detach(h)
  }, [view])

  const d = design
  const res = session.loaded?.res?.length ?? 0
  const gains = session.plateLive.map((p) => p.gainDb).filter((g) => Number.isFinite(g))
  const test = session.source.kind === 'signal' // a test signal (the checks): its room is under it
  const line = session.bowWords() ?? honesty(d, session.stats, { resonances: session.bowList?.length || res, gains: session.playing ? gains : [], room: test ? d.room : 'quiet' })
  const bent = physicsLiberties(d)
  const shown = pictureLiberties(d)
  const gamma = session.plateLive.length ? Math.max(...session.plateLive.map((p) => p.gamma || 0)) : 0

  return (
    <div className={cls('rig-stage', ground === LIGHT && 'on-light')} ref={host}>
      <div className={`rig-views rig-views-${view}`}>
        <figure className="rig-view" hidden={view === 'sand'}>
          <div className="rig-plate" ref={schEl}>
            {session.driven || session.loading || session.bow ? null : (
              <p className="rig-still">
                The plate is still
                <span>play a sound to shake it</span>
              </p>
            )}
          </div>
          <figcaption>
            <span>Schematic</span> <span className="rig-dim">strobed: the black lines hold still</span>
          </figcaption>
        </figure>
        <figure className="rig-view" hidden={view === 'schematic'}>
          <div className="rig-plate" ref={sandEl} style={{ '--aspect': sandAspect(d) }} />
          <figcaption>
            <span>{lookDesign(d.look) ? rigLook(d.look).label : 'Sand'}</span> <span className="rig-dim">{sandCaption(d, gamma, session.playing || !!session.bow)}</span>
          </figcaption>
        </figure>
        {session.loading ? <div className="rig-wait">Finding the plate’s modes…</div> : null}
      </div>
      <p className="rig-honesty" ref={hears}>
        <span className="rig-honesty-lead">The plate hears:</span> {line}
        {bent.length ? <strong className="rig-bent"> · bends the physics: {bent.join(', ')}</strong> : null}
        {shown.length ? <strong className="rig-bent"> · bends the picture: {shown.join(', ')}</strong> : null}
      </p>
      {bare ? (
        <div className="rig-bare">
          <PhotoButton className="live-mic-btn" />
          <LiveMic className="inline" />
        </div>
      ) : null}
    </div>
  )
}

const PHOTO_WORDS = { '': 'Photograph', taking: 'Photographing…', kept: 'In the Gallery', failed: 'Couldn’t keep it' }

/** Photograph (P): the figure ringing now, developed (photo.js), into the Gallery. */
export function PhotoButton({ className }) {
  const st = useSyncExternalStore(onPhotoState, photoState)
  const [on] = useExplain('photograph')
  return (
    <button type="button" className={cls(className, 'rig-photo', st && `is-${st}`)} onClick={() => takePhotograph(getView(), session.design)} disabled={st === 'taking'} title={st === 'failed' ? photoError() : 'Photograph the figure into the Gallery (P): its loose salt settles onto the lines first'} {...on}>
      <svg width="13" height="12" viewBox="0 0 13 12" aria-hidden="true">
        <path d="M1.2 3.6c0-.6.5-1.1 1.1-1.1h1.6l.9-1.3h3.4l.9 1.3h1.6c.6 0 1.1.5 1.1 1.1v6c0 .6-.5 1.1-1.1 1.1H2.3c-.6 0-1.1-.5-1.1-1.1z" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
        <circle cx="6.5" cy="6.4" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.15" />
      </svg>
      {PHOTO_WORDS[st] ?? 'Photograph'}
    </button>
  )
}

// the Sand view's box: square, or as wide as the row when the plates sit side by side (2 or 3 in a
// row; 4 in a square of 2×2)
function sandAspect(d) {
  const n = d.split !== 'none' ? d.plates : 1
  return n > 1 && d.plateView === 'side' && n < 4 ? n : 1
}

function sandCaption(d, gamma, moving) {
  const disc = d.shape === 'circle' && d.model !== 'textbook'
  const mat = (MATERIALS[d.material]?.label ?? d.material).toLowerCase()
  const n = d.split !== 'none' ? d.plates : 1
  const plate = n > 1 ? `${n} ${mat} ${disc ? 'discs' : 'plates'}, ${d.sizeCm} cm, ${d.plateView === 'side' ? 'side by side' : 'in one exposure'}` : `${mat} ${disc ? 'disc ' : ''}${d.sizeCm} cm`
  const grains = d.medium === 'sand' ? 'sand' : 'salt'
  if (!moving) return `${grains} on ${plate}`
  return `${grains} on ${plate} · ${gamma > 0.4 ? `shaking ${gamma.toFixed(1)} g` : session.bow ? 'bowed' : 'barely moving'}`
}

// --- the dock: the transport and the timeline ------------------------------------------------------

export function RigDock() {
  useSession()
  return (
    <div className="rig-dock">
      <Transport />
      <Timeline />
      {session.error ? <p className="rig-error">{session.error}</p> : null}
    </div>
  )
}

function Transport() {
  const file = useRef(null)
  const s = session
  const kind = s.source.kind
  const playing = s.playing
  const recSecs = s.recording ? Math.floor((performance.now() - s.recordedAt) / 1000) : 0
  useEffect(() => {
    if (!s.recording) return undefined
    const t = setInterval(() => s.emit(true), 500)
    return () => clearInterval(t)
  }, [s.recording])
  const [explainSource] = useExplain('source')
  const live = kind === 'mic'
  const c = s.shownClip()
  const dur = c ? c.x.length / c.fs : 0
  const pos = s.position()
  const playTitle = playing ? 'Pause (space)' : c ? 'Play (space)' : 'Start the mic (space)'
  return (
    <div className="rig-transport">
      <button type="button" className="rig-play" onClick={() => s.toggle()} title={playTitle} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <rect x="2" y="1.5" width="2.8" height="9" rx="0.6" fill="currentColor" />
            <rect x="7.2" y="1.5" width="2.8" height="9" rx="0.6" fill="currentColor" />
          </svg>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 1.6v8.8l7.4-4.4z" fill="currentColor" />
          </svg>
        )}
      </button>
      <div className="rig-sources" role="group" aria-label="Sound" {...explainSource}>
        <button type="button" className={cls('rig-file', live && 'on')} aria-pressed={live} onClick={() => !live && s.play('mic')}>
          Mic
        </button>
        <button type="button" className={cls('rig-file', kind === 'file' && 'on')} aria-pressed={kind === 'file'} onClick={() => file.current?.click()}>
          {kind === 'file' ? s.source.label : 'File…'}
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) s.play('file', f)
          e.target.value = ''
        }}
      />
      {/* Record: off for now (RECORDING); a take is kept to download, never put in the timeline */}
      {RECORDING && live ? (
        <button type="button" className={s.recording ? 'rig-rec on' : 'rig-rec'} onClick={() => (s.recording ? s.stopRecording() : s.record())} title="Record the mic, to download">
          <i aria-hidden="true" />
          {s.recording ? `Stop · ${recSecs} s` : 'Record'}
        </button>
      ) : null}
      {RECORDING && s.recordingUrl ? (
        <a className="rig-link" href={s.recordingUrl} download={`${s.recordingName ?? 'Recording'}.wav`}>
          Download
        </a>
      ) : null}
      {live || c ? <span className="rig-clock">{live ? 'live · the last 12 s' : `${fmt(pos ?? 0)} / ${fmt(dur)}`}</span> : null}
      <span className="rig-gap" />
      <PhotoButton className="rig-file" />
      <button type="button" className="rig-link" onClick={() => getView().sprinkle()} title="Fresh, even salt">
        Sprinkle
      </button>
      <button type="button" className="rig-link" onClick={() => session.resetPlates()} title="Stop the plate ringing">
        Still the plate
      </button>
    </div>
  )
}

// --- the spectrum: you, what the plate hears, its resonances ------------------------------------------

const F_LO = 50
const F_HI = 6000
const xOfF = (f, w) => (Math.log(f / F_LO) / Math.log(F_HI / F_LO)) * w

export function Spectrum() {
  const cv = useRef(null)
  useEffect(() => {
    const canvas = cv.current
    const ctx = canvas.getContext('2d')
    let you = null
    let hears = null
    const draw = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h || !canvas.isConnected) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const a = session.audio
      const fs = a.sampleRate
      const top = 6
      const base = h - 15
      const yOfDb = (db) => base - ((Math.max(-96, Math.min(-6, db)) + 96) / 90) * (base - top)
      ctx.font = '10px ui-monospace, "SF Mono", Menlo, monospace'
      for (const f of [100, 200, 500, 1000, 2000, 5000]) {
        const x = xOfF(f, w)
        ctx.fillStyle = 'rgba(255,255,255,0.06)'
        ctx.fillRect(Math.round(x), top, 1, base - top)
        ctx.fillStyle = 'rgba(255,255,255,0.36)'
        ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x + 3, h - 3)
      }
      const L = session.loaded
      if (L) {
        const gains = L.res.map((r) => Math.log10(r.gain + 1e-12))
        const gmax = Math.max(...gains)
        const gmin = Math.min(...gains)
        const ringing = ringingModes()
        const bowF = session.bow && !session.driven ? session.bow.f : []
        L.res.forEach((r, i) => {
          if (r.f < F_LO || r.f > F_HI) return
          const x = Math.round(xOfF(r.f, w)) + 0.5
          const t = gmax > gmin ? (gains[i] - gmin) / (gmax - gmin) : 1
          const hh = 5 + t * 15
          const lit = Math.max(ringing(r.f), bowF.some((f) => Math.abs(Math.log(f / r.f)) < 0.004) ? 1 : 0)
          ctx.fillStyle = lit > 0.05 ? `rgba(255,255,255,${0.45 + 0.55 * lit})` : 'rgba(120,152,226,0.8)'
          ctx.fillRect(x - 0.75, base - hh, 1.5, hh)
        })
      }
      if (a.ctx && session.playing) {
        you = a.spectrum(you)
        hears = a.spectrumHears(hears)
        const n = you.length
        const binHz = fs / (2 * n)
        const line = (spec, style, width) => {
          ctx.beginPath()
          let started = false
          let k = Math.max(1, Math.floor(F_LO / binHz))
          for (let px = 0; px <= w; px++) {
            const f1 = F_LO * (F_HI / F_LO) ** ((px + 1) / w)
            let m = -200
            while (k < n && k * binHz < f1) {
              m = Math.max(m, spec[k])
              k++
            }
            if (m < -199) continue
            const y = yOfDb(m)
            if (started) ctx.lineTo(px, y)
            else ctx.moveTo(px, y)
            started = true
          }
          ctx.strokeStyle = style
          ctx.lineWidth = width
          ctx.stroke()
        }
        line(you, 'rgba(255,255,255,0.32)', 1)
        line(hears, 'rgba(255,255,255,0.95)', 1.25)
      }
    }
    return Engine.onFrame(draw)
  }, [])
  return (
    <figure className="rig-spectrum">
      <canvas ref={cv} />
      <figcaption>
        <span className="rig-key you">you</span>
        <span className="rig-key hears">what the plate hears</span>
        <span className="rig-key res">its resonances</span>
      </figcaption>
    </figure>
  )
}

// how much each resonance is ringing now (0..1), from the newest snapshot's modes
function ringingModes() {
  const m = session.lastSnap
  const L = session.loaded
  if (!m || !L || !m.plates[0] || session.bow) return () => 0
  const p = m.plates[0]
  const plate = L.plates[0]
  const energy = []
  let top = 0
  for (let j = 0; j < p.K; j++) {
    const e = p.C[j * p.K + j]
    const mode = plate.modes[p.idx[j]]
    if (!mode) continue
    energy.push([mode.f, e])
    top = Math.max(top, e)
  }
  if (!(top > 0)) return () => 0
  return (f) => {
    let best = 0
    for (const [mf, e] of energy) if (Math.abs(Math.log(mf / f)) < 0.012) best = Math.max(best, e / top)
    return Math.sqrt(best)
  }
}

// --- the timeline: the sound only, in grains (a file's, to scrub and loop; the mic's last 12 s) -------

// The plate's lanes (how hard it shakes, how readable the figure is, how fast it changes) are off:
// David asked for the sound only (2026-12-06). The session still measures them (session.lanes).
const PLATE_LANES = false
// [key, label, weight]
const LANES = [['sound', 'Sound', 2.1], ...(PLATE_LANES ? [['gamma', 'Shaking', 1], ['legibility', 'Readable', 1], ['change', 'Moving', 1]] : [])]
const LABEL_W = PLATE_LANES ? 74 : 0
const RULER = PLATE_LANES ? 18 : 0
const LIVE_S = 12 // the mic's window (session.js LIVE_SECONDS)
// how loud, in dB: the mic against fixed levels (−48 to −6 dBFS), so when the music stops a quiet room
// lies flat (scaled to the window's own peak, it would fill the lane); a file against its own peak,
// 36 dB down to nothing
const LIVE_TOP_DB = -6
const LIVE_SPAN_DB = 42
const FILE_SPAN_DB = 36
const laneBox = (h) => {
  const total = LANES.reduce((a, l) => a + l[2], 0)
  const room = h - RULER - 4
  let y = RULER + 2
  return LANES.map((l) => {
    const hh = (room * l[2]) / total
    const box = { y, h: hh }
    y += hh
    return box
  })
}

// the timeline's drawing: Score (the tune, the syllables, the plates' rows) or the earlier Ribbon;
// kept in localStorage, the Score by default
const TIMELINE = [
  ['score', 'Score', 'The tune as height, a twist at each syllable, the plates under it.'],
  ['ribbon', 'Ribbon', 'The earlier drawing: waves on a clock, the height how loud.'],
]
let tlMode = (typeof localStorage !== 'undefined' && localStorage.getItem('cym.timeline')) || 'score'
if (!TIMELINE.some(([k]) => k === tlMode)) tlMode = 'score'
const timelineMode = () => tlMode
function setTimelineMode(k) {
  tlMode = k
  try {
    localStorage.setItem('cym.timeline', k)
  } catch {}
  session.emit(true)
}
// how it's drawn (grainWave.js LOOKS): Chart is a technical drawing, lines only, on note lines with
// the held notes marked (David, 2026-12-07: "sharper and more like the charts here"); Edge and Silk
// are sharp, a sheet of fine strands with crisp edges and light that fades into the dark (the grains
// "look very smudgy"); Grain is the stipple. Kept in localStorage, Chart by default (a new key, so
// the new look shows once over an earlier pick).
const TIMELINE_LOOKS = [
  ['chart', 'Chart', 'A technical drawing: the tune as one white line on note lines, the band round it as its two edges (the near one solid, the far one dashed), a white line at each note it holds.'],
  ['edge', 'Edge', 'Sharp edges. The light gathers at each crease, where a syllable or beat turned the band, and fades off its near edge into the dark.'],
  ['silk', 'Silk', 'A softer veil: rounder folds, soft rims, the light reaching a little further across.'],
  ['grain', 'Grain', 'The stipple grains, as before.'],
]
const TL_LOOK_KEY = 'cym.timelineLook2'
let tlLook = (typeof localStorage !== 'undefined' && localStorage.getItem(TL_LOOK_KEY)) || 'chart'
if (!TIMELINE_LOOKS.some(([k]) => k === tlLook)) tlLook = 'chart'
function setTimelineLook(k) {
  tlLook = k
  try {
    localStorage.setItem(TL_LOOK_KEY, k)
  } catch {}
  session.emit(true)
}
// the switches' width in the corner, which the note names keep clear of
const TL_SWITCH_W = 276
// the Chart's Score keeps a margin at the left for its note lines' names, as a chart's axis does;
// the plot (and a click's time) starts after it
const AXIS_W = 26
const plotX0 = () => LABEL_W + (tlLook === 'chart' && tlMode === 'score' ? AXIS_W : 0)
if (typeof window !== 'undefined') window.__timeline = { get: timelineMode, set: setTimelineMode, look: () => tlLook, setLook: setTimelineLook }

// how to read the score (the timeline's hover): as a chart, sharp and in grains
const READ_CHART = 'The tune as a line: high notes high, against the note lines (C3, C4: each C, with F# dotted half-way). It is white where the sound has a pitch, a thinner grey where it has none (a drum, breath, a chord: it holds its last height), dotted in a silence. Round it, the band is as wide as the sound is loud, its near edge solid and its far edge dashed; it turns over at each syllable or beat, its edges crossing the line. A white line marks each note it holds, from where the note starts, with its name: the letter is the note, the number its octave (C4 is middle C, A4 is 440 Hz). The faint upright lines are seconds. The lines at the foot are the plates, the lowest the first: there where that plate shook the salt, bright where its figure was clearest.'
const READ_SHARP = 'The sound as a ribbon. Its height is the tune (high notes high), its thickness how loud. It turns over at each syllable or beat, folding into a bright crease, and lies wide while a note holds, its light fading from the crease and off its near edge; the light reaches further across for a bright voice (more harmonics). Crisp points are breath and noise; the names are the notes it holds. The lines under it are the plates, the lowest the first: there where that plate shook the salt, bright where its figure was clearest.'
const READ_SCORE = 'The sound in grains. Its height is the tune (high notes high), its thickness how loud; it turns over at each syllable or beat, so a held note lies wide and a quick phrase knots. Its strands are the harmonics, its dust breath and noise; the names are the notes it holds. The rows under it are the plates, the lowest the first: grains where that plate shook the salt, bright where its figure was clearest.'
// how to read the ribbon (the timeline's hover)
const READ_ME = 'The sound in grains: its height is how loud, its waves tighten as the pitch rises, its strands are the harmonics (a bright voice fans them out), its dust is breath and noise. The names are the notes it holds, a single pitch at a time.'

function Timeline() {
  useSession()
  const cv = useRef(null)
  const drag = useRef(null)
  useEffect(() => {
    const canvas = cv.current
    const ctx = canvas.getContext('2d')
    const draw = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      drawTimeline(ctx, w, h, drag.current, dpr)
    }
    return Engine.onFrame(draw)
  }, [])

  const live = session.source.kind === 'mic'
  const c = session.shownClip()
  const seekable = !live && !!c
  const tOf = (e) => {
    const r = cv.current.getBoundingClientRect()
    const clip = session.shownClip()
    if (!clip) return 0
    const x0 = plotX0()
    const x = Math.max(0, Math.min(1, (e.clientX - r.left - x0) / (r.width - x0)))
    return x * (clip.x.length / clip.fs)
  }
  return (
    <div className="rig-timeline">
      <canvas
        ref={cv}
        className={seekable ? 'seekable' : undefined}
        title={`${tlMode === 'score' ? (tlLook === 'grain' ? READ_SCORE : tlLook === 'chart' ? READ_CHART : READ_SHARP) : READ_ME}${seekable ? '\nClick to go there · drag to loop a part · double-click to loop it all' : ''}`}
        onPointerDown={(e) => {
          if (!seekable) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { a: tOf(e), b: tOf(e) }
        }}
        onPointerMove={(e) => {
          if (drag.current) drag.current.b = tOf(e)
        }}
        onPointerUp={(e) => {
          const g = drag.current
          drag.current = null
          if (!g) return
          const a = Math.min(g.a, g.b)
          const b = Math.max(g.a, g.b)
          if (b - a > 0.15) session.setLoop(a, b)
          else session.seek(tOf(e))
        }}
        onDoubleClick={() => seekable && session.setLoop(0, 0)}
      />
      <div className="rig-tl-mode">
        <div role="group" aria-label="Timeline">
          {TIMELINE.map(([k, label, what]) => (
            <button key={k} type="button" className={tlMode === k ? 'on' : undefined} title={what} onClick={() => setTimelineMode(k)}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Look">
          {TIMELINE_LOOKS.map(([k, label, what]) => (
            <button key={k} type="button" className={tlLook === k ? 'on' : undefined} title={what} onClick={() => setTimelineLook(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`
const MONO = '10.5px ui-monospace, "SF Mono", Menlo, monospace'
const SANS = '500 11.5px system-ui, -apple-system, "Inter Lab", sans-serif'

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

// the sound's ribbons of grains (grainWave.js): a clip's made once (again if the lane is resized),
// the mic's a ring that gains its newest columns as they're heard
const clipStrip = new GrainStrip()
const liveStrip = new GrainStrip()
liveStrip.ring = true
// a harmonic's strength, against the strongest of the moment's first nine (30 dB under it is
// nothing), from the spectrogram's cells (sonogram.js: 255 is the top, `span` dB under it 0)
const HARMS = new Float32Array(10)
function harmonics(spec, i, f, span) {
  let top = 0
  for (let k = 1; k <= 9; k++) {
    const r = Math.round(rowOfF(f * k))
    const v = !spec ? 128 : r < 0 || r >= SONO_ROWS - 1 ? 0 : Math.max(spec[i * SONO_ROWS + r], spec[i * SONO_ROWS + r + 1])
    HARMS[k] = v
    if (v > top) top = v
  }
  for (let k = 1; k <= 9; k++) HARMS[k] = top > 0 ? Math.max(0, 1 - ((top - HARMS[k]) * span) / 255 / 30) : 0
  return HARMS
}

// a file's pitch range for the score: its 10th to 90th centile, 2 semitones either side, at least an
// octave and a half (so a monotone doesn't fill the lane), in log2 Hz
function clipRange(A) {
  return pitchRange((i) => A.pitch[i], A.bins)
}
// the same for any pitch lane (pitchAt(i), n bins), null with fewer than 4 pitched bins
function pitchRange(pitchAt, n) {
  const ls = []
  for (let i = 0; i < n; i++) {
    const f = pitchAt(i)
    if (f > 0) ls.push(Math.log2(f))
  }
  if (ls.length < 4) return null
  ls.sort((a, b) => a - b)
  let lo = ls[Math.floor(ls.length * 0.1)] - 2 / 12
  let hi = ls[Math.floor(ls.length * 0.9)] + 2 / 12
  const min = 18 / 12
  if (hi - lo < min) {
    const m = (lo + hi) / 2
    lo = m - min / 2
    hi = m + min / 2
  }
  return [lo, hi]
}

// The Chart's window on the mic: fixed, so its note lines stay straight, and re-ranged only when the
// voice in view leaves it, or it's an octave too wide, at most every 0.6 s; its ends on whole
// semitones. Before any voice: 18 semitones round A3. The timeline redraws the strip on a new one.
const liveWin = { range: [Math.log2(220) - 0.75, Math.log2(220) + 0.75], at: -1e9 }
function chartWindow(pitchAt, n, now) {
  const cur = liveWin.range
  if (now - liveWin.at < 0.6) return cur
  const want = pitchRange(pitchAt, n)
  if (!want) return cur
  const fits = cur[0] <= want[0] + 1e-6 && cur[1] >= want[1] - 1e-6 && cur[1] - cur[0] <= want[1] - want[0] + 1 + 1e-6
  if (fits) return cur
  const snap = (l, round) => LOG2_A4 + round(12 * (l - LOG2_A4)) / 12
  liveWin.range = [snap(want[0], Math.floor), snap(want[1], Math.ceil)]
  liveWin.at = now
  return liveWin.range
}

// The plates' rows under the score: for each lane bin where that plate shook hard enough to move
// salt (its rms over 0.1 g), grains as bright as its figure was readable then, against the best it
// reached in view (cubed: dim while muddled, bright only as it clears). A clip's rows fill in as
// it plays (the plate is measured live). Drawn in eight steps of white, one path each. In the sharp
// looks each row is a hairline instead (`sharp`), as bright as the grains would be.
const ROW_STEPS = 8
const rowPaths = Array.from({ length: ROW_STEPS }, () => [])
function drawPlateRows(ctx, L, live, slot, x0, W, y0, n, sharp, dpr) {
  const bins = L.bins
  const bw = W / bins
  if (sharp) {
    // one device pixel tall, on the device grid, so the lines stay crisp
    const px = 1 / dpr
    for (let p = 0; p < n; p++) {
      const G = L.plateG[p]
      const R = L.plateLeg[p]
      let best = 0
      for (let i = 0; i < bins; i++) {
        const v = R[slot(i, bins)]
        if (v > best) best = v
      }
      const y = Math.round((y0 + (n - 1 - p) * 5 + 2) * dpr) / dpr
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      ctx.fillRect(x0 + 3, y, W - 6, px)
      for (let i = 0; i < bins; i++) {
        const b = slot(i, bins)
        if (!(G[b] > 0.1)) continue
        const q = best > 0.02 && R[b] > 0 ? Math.min(1, R[b] / best) : 0
        const k = q * q * q
        const a = 0.14 + 0.84 * k
        rowPaths[Math.min(ROW_STEPS - 1, Math.floor(a * ROW_STEPS))].push(x0 + i * bw, y, bw)
      }
      rowPaths.forEach((q, i) => {
        if (!q.length) return
        ctx.fillStyle = `rgba(255,255,255,${((i + 0.5) / ROW_STEPS).toFixed(3)})`
        for (let j = 0; j < q.length; j += 3) ctx.fillRect(q[j], q[j + 1] - px * 0.5, q[j + 2] + 0.02, px * 2)
        q.length = 0
      })
    }
    return
  }
  for (let p = 0; p < n; p++) {
    const G = L.plateG[p]
    const R = L.plateLeg[p]
    let best = 0
    for (let i = 0; i < bins; i++) {
      const v = R[slot(i, bins)]
      if (v > best) best = v
    }
    const y = y0 + (n - 1 - p) * 5 + 2
    // the row's bed: a faint dotted line, so a plate that heard nothing still has its row
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    for (let x = x0 + 3; x < x0 + W - 2; x += 4) ctx.fillRect(x, y, 1, 1)
    for (let i = 0; i < bins; i++) {
      const b = slot(i, bins)
      const g = G[b]
      if (!(g > 0.1)) continue
      const x = x0 + i * bw
      // how readable its figure is, against the best it reached in view: dim while it's muddled,
      // bright as it clears (unmeasured yet: dim)
      const q = best > 0.02 && R[b] > 0 ? Math.min(1, R[b] / best) : 0
      const k = q * q * q
      // grains seeded by the bin along the sound, so the mic's rows keep their grains as they scroll
      const abs = live ? (L.live.wrote - (bins - 1 - i)) : i
      const count = Math.max(1, Math.round(bw * (0.5 + 0.9 * k)))
      for (let j = 0; j < count; j++) {
        const h1 = rowHash(abs, p * 37 + j)
        const h2 = rowHash(abs, p * 37 + j + 400)
        const a = (0.07 + 0.88 * k) * (0.6 + 0.4 * h2)
        const r = 0.45 + 0.75 * k * (0.7 + 0.3 * h1)
        rowPaths[Math.min(ROW_STEPS - 1, Math.floor(a * ROW_STEPS))].push(x + h1 * bw, y + (h2 - 0.5) * 1.6, r)
      }
    }
  }
  rowPaths.forEach((q, i) => {
    if (!q.length) return
    ctx.fillStyle = `rgba(255,255,255,${((i + 0.5) / ROW_STEPS).toFixed(3)})`
    ctx.beginPath()
    for (let j = 0; j < q.length; j += 3) {
      ctx.moveTo(q[j] + q[j + 2], q[j + 1])
      ctx.arc(q[j], q[j + 1], q[j + 2], 0, 2 * Math.PI)
    }
    ctx.fill()
    q.length = 0
  })
}
function rowHash(a, b) {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

// The Chart's grid, behind the band, in device-pixel hairlines: an upright line at each second, or
// every few on a long file (`secs`, CSS x), and in the Score a line at each C with F# dotted between, traced along the pitch
// window each strip column was drawn on (a file's is fixed; the mic's follows the voice, so its
// lines drift with it, a pixel at a time). The Ribbon has no pitch axis, only a dashed middle line.
// Strip columns c0…c1 are on screen, column c at CSS x xOf(c). Returns the C lines' names and
// where each starts, for the timeline to print over the band.
const LOG2_A4 = Math.log2(440)
// the seconds between the grid's upright lines, at pxPerS: one a second, or fewer, at least 40 px apart
const gridStep = (pxPerS) => [1, 2, 5, 10, 15, 30, 60, 120].find((st) => pxPerS * st >= 40) ?? 300
function drawChartGrid(ctx, strip, c0, c1, xOf, sy, foot, secs, score, dpr) {
  const px = 1 / dpr
  const W = strip.W
  ctx.fillStyle = 'rgba(255,255,255,0.055)'
  for (const x of secs) ctx.fillRect(Math.round(x * dpr) / dpr, sy, px, foot - sy)
  if (!score) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    const y = Math.floor((sy + strip.frame.mid) * dpr) / dpr
    for (let c = c0; c <= c1; c++) if (((c % 6) + 6) % 6 < 3) ctx.fillRect(xOf(c), y, 1, px)
    return []
  }
  let lo = Infinity
  let hi = -Infinity
  for (let c = c0; c <= c1; c++) {
    const rx = ((c % W) + W) % W
    if (strip.his[rx] > strip.los[rx]) {
      lo = Math.min(lo, strip.los[rx])
      hi = Math.max(hi, strip.his[rx])
    }
  }
  if (!(hi > lo)) return []
  const labels = []
  for (let m = Math.ceil(69 + 12 * (lo - LOG2_A4)); m <= Math.floor(69 + 12 * (hi - LOG2_A4)); m++) {
    const pc = ((m % 12) + 12) % 12
    if (pc !== 0 && pc !== 6) continue
    const l = LOG2_A4 + (m - 69) / 12
    let first = null
    if (pc === 6) {
      // F#: a dot every third column (on the sound's columns, so the mic's scroll with it)
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      for (let c = c0; c <= c1; c++) {
        if (((c % 3) + 3) % 3) continue
        const y = strip.pitchY(l, c)
        if (Number.isFinite(y)) ctx.fillRect(Math.round(xOf(c) * dpr) / dpr, Math.floor((sy + y) * dpr) / dpr, px, px)
      }
      continue
    }
    // C: runs of columns on the same device row
    ctx.fillStyle = 'rgba(255,255,255,0.14)'
    let rx0 = 0
    let rr = NaN
    let rw = 0
    const end = () => {
      if (rw > 0) ctx.fillRect(rx0, rr / dpr, rw, px)
      rw = 0
    }
    for (let c = c0; c <= c1; c++) {
      const y = strip.pitchY(l, c)
      if (!Number.isFinite(y)) {
        end()
        continue
      }
      const r = Math.floor((sy + y) * dpr)
      const x = xOf(c)
      if (!first) first = { x, y: r / dpr }
      if (rw > 0 && r === rr) rw = x + 1 - rx0
      else {
        end()
        rx0 = x
        rr = r
        rw = 1
      }
    }
    end()
    if (first) labels.push({ x: first.x, y: first.y, text: `C${m / 12 - 1}` })
  }
  return labels
}

// a held note's key point in the Chart: a ring on the tune line where the note starts, and a white
// hairline from it down to the foot (through the plates' rows), fading as it goes
function drawKeyPoint(ctx, x, y, foot, a, dpr) {
  const kx = Math.round(x * dpr) / dpr
  const g = ctx.createLinearGradient(0, y + 4, 0, foot)
  g.addColorStop(0, `rgba(255,255,255,${(0.78 * a).toFixed(3)})`)
  g.addColorStop(1, `rgba(255,255,255,${(0.16 * a).toFixed(3)})`)
  ctx.fillStyle = g
  if (foot > y + 4) ctx.fillRect(kx, y + 4, 1 / dpr, foot - y - 4)
  ctx.beginPath()
  ctx.arc(kx + 0.5 / dpr, y, 2.9, 0, 2 * Math.PI)
  ctx.fillStyle = TL_GROUND
  ctx.fill()
  ctx.lineWidth = 1.2
  ctx.strokeStyle = `rgba(255,255,255,${(0.95 * a).toFixed(3)})`
  ctx.stroke()
}
// the sound lane's ground, under the key points' rings (so the tune line stops at the ring)
const TL_GROUND = 'rgb(19,19,19)'

function drawTimeline(ctx, w, h, drag, dpr) {
  const s = session
  const L = s.lanes
  const live = s.source.kind === 'mic'
  const c = s.shownClip()
  const A = c?.analysis
  const x0 = plotX0()
  const W = w - x0
  const box = laneBox(h)
  const dur = live ? LIVE_S : c ? c.x.length / c.fs : 1
  const xT = (t) => x0 + (t / dur) * W
  // live, the newest bin sits at the right edge: the i-th bin from the left is the one after the
  // write head, i on (it wraps); a clip's bins are in order
  const head = live ? s.laneBin() : -1
  const slot = (i, bins) => (live ? (head + 1 + i) % bins : i)
  const xs = (i, bins) => x0 + ((i + 0.5) / bins) * W

  // the lanes (and their names, with the plate's lanes on)
  ctx.textBaseline = 'middle'
  LANES.forEach(([key, label], i) => {
    const { y, h: lh } = box[i]
    // the sound's lane a black well, the grains white in it, as the plate's salt is on its steel
    ctx.fillStyle = key === 'sound' ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.035)'
    roundRect(ctx, LABEL_W, y + 1.5, w - LABEL_W, lh - 3, 6)
    if (!PLATE_LANES) return
    ctx.font = SANS
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fillText(label, 2, y + lh / 2)
  })

  // the ruler (with the plate's lanes)
  if (RULER) {
    ctx.font = MONO
    ctx.textBaseline = 'alphabetic'
    const step = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60].find((st) => (W / dur) * st >= 54) ?? 60
    for (let t = 0; t <= dur + 1e-6; t += step) {
      const x = Math.round(xT(t)) + 0.5
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      ctx.fillRect(x - 0.5, RULER - 5, 1, 4)
      const label = live ? (t === 0 ? '−12 s' : t >= dur - 1e-6 ? 'now' : '') : step < 1 ? t.toFixed(step < 0.5 ? 2 : 1) : `${Math.round(t)}`
      if (!label) continue
      ctx.fillStyle = 'rgba(255,255,255,0.4)'
      const tw = ctx.measureText(label).width
      ctx.fillText(label, Math.min(w - tw - 2, Math.max(x0, x - tw / 2)), RULER - 7)
    }
    ctx.textBaseline = 'middle'
  }

  // the loop
  const loop = drag ? [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)] : s.loop
  if (!live && c && loop) {
    const a = xT(loop[0])
    const b = xT(loop[1])
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(a, RULER, b - a, h - RULER)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillRect(a, RULER, 1, h - RULER)
    ctx.fillRect(b - 1, RULER, 1, h - RULER)
  }

  // the sound, in grains (grainWave.js): a file's played part bright, the rest dim; the mic's newest
  // at the right, scrolling in
  const P = box[0]
  const bins = live ? L.bins : A?.bins ?? 0
  const env = live ? L.live.env : A?.env
  const pitch = live ? L.live.pitch : A?.pitch
  const clar = live ? L.live.clarity : A?.clarity
  const spec = live ? L.live.spec : A?.spec
  const score = tlMode === 'score'
  // the score keeps a row under the band for each plate
  const nPlates = Math.max(1, Math.min(4, s.loaded?.plates?.length || 1))
  const rowsH = score ? 4 + nPlates * 5 : 0
  const sy = Math.round(P.y + 1.5)
  const sh = Math.round(P.h - 3) - rowsH
  const Wc = Math.round(W)
  // the Chart (a look): its grid behind the band, its key points and note names over it; the foot is
  // the bottom of the plates' rows, where the grid's upright lines and the key points end
  const chart = tlLook === 'chart'
  const foot = sy + sh + rowsH - 1
  let gridLabels = []
  // loudness 0–1: the mic against fixed levels, a file against its own peak
  let top = LIVE_TOP_DB
  if (!live && env) {
    let peak = 1e-9
    for (let b = 0; b < bins; b++) peak = Math.max(peak, env[b])
    top = 20 * Math.log10(peak)
  }
  const span = live ? LIVE_SPAN_DB : FILE_SPAN_DB
  const levelOf = (v) => (v > 0 ? Math.max(0, Math.min(1, (20 * Math.log10(v) - (top - span)) / span)) : 0)
  // the moment in lane slot i (blend: its loudness eased toward the next slot's)
  const sampleSlot = (i, next = i, fr = 0) => {
    const f = pitch?.[i] || 0
    const H = f > 0 ? harmonics(spec, i, f, live ? 66 : 60) : null
    return {
      level: levelOf(env[i]) * (1 - fr) + levelOf(env[next]) * fr,
      f,
      harm: (k) => (H ? H[k] : 0),
      noise: f > 0 ? Math.max(0, Math.min(1, (0.97 - (clar?.[i] ?? 0.9)) / 0.3)) : 1,
    }
  }
  const SILENT = { level: 0, f: 0, harm: () => 0, noise: 0 }
  // where each held note's name goes: [{ x (CSS px), c and end (its strip columns), label }], and
  // the strip column at a CSS x
  let named = []
  let colAt = (x) => Math.round(x - x0)
  let cols = [0, Wc - 1] // the strip columns on screen
  if (env && bins && Wc > 4 && sh > 8) {
    if (live) {
      // column c is the moment c·12/W s after the mic started; the newest is now's
      const t = performance.now() / 1000 - (s.liveStart || 0)
      const cNow = Math.floor((t * Wc) / LIVE_S)
      const binOf = (c) => Math.floor((c * bins) / Wc)
      let fresh = liveStrip.size(Wc, sh, dpr) || liveStrip.src !== L || cNow - liveStrip.last > Wc || cNow < liveStrip.last
      if (liveStrip.mode !== tlMode || liveStrip.look !== tlLook) {
        liveStrip.mode = tlMode
        liveStrip.look = tlLook
        fresh = true
      }
      // the Chart's Score on a fixed window (redrawn when it re-ranges), the rest following the voice
      const win = chart && score ? chartWindow((i) => L.live.pitch[slot(i, bins)], bins, performance.now() / 1000) : null
      if (win !== liveStrip.range) {
        liveStrip.range = win
        fresh = true
      }
      liveStrip.colS = LIVE_S / Wc
      const wrote = L.live.wrote
      // a column whose moment isn't written yet: the newest written (the frame before's), or, once
      // the mic has stopped writing, silence
      const sampleAt = (c) => {
        const b = binOf(c)
        if (b < 0 || wrote < 0 || b < wrote - bins + 2) return SILENT
        if (b > wrote) return b - wrote <= 1 ? sampleSlot(wrote % bins) : SILENT
        const m = sampleSlot(b % bins)
        // a beat starts on its bin's first column
        m.onset = L.live.beat[b % bins] === 1 && binOf(c - 1) !== b
        return m
      }
      if (fresh) {
        liveStrip.reset()
        liveStrip.src = L
        for (let c = cNow - Wc + 1; c <= cNow; c++) liveStrip.add(c, sampleAt(c))
      } else for (let c = liveStrip.last + 1; c <= cNow; c++) liveStrip.add(c, sampleAt(c))
      liveStrip.flush()
      if (chart) {
        const xOf = (c) => x0 + Wc - 1 - (cNow - c)
        const c0 = cNow - Wc + 3
        const secs = []
        const st = gridStep(Wc / LIVE_S)
        for (let k = Math.ceil((c0 * LIVE_S) / Wc / st); k <= Math.floor((cNow * LIVE_S) / Wc / st); k++) secs.push(xOf((k * st * Wc) / LIVE_S))
        gridLabels = drawChartGrid(ctx, liveStrip, c0, cNow - 1, xOf, sy, foot, secs, score, dpr)
      }
      liveStrip.blitRing(ctx, cNow, x0, sy)
      if (pitch) {
        const nowAbs = Math.floor((t * bins) / LIVE_S)
        const binS = LIVE_S / bins
        const notes = heldNotes((i) => pitch[slot(i, bins)], bins, Math.max(2, Math.ceil(0.12 / binS)))
        const colOf = (b) => Math.ceil(((nowAbs - (bins - 1) + b) * Wc) / bins)
        named = notes.map((n) => {
          const c = colOf(n.from)
          return { x: x0 + Wc - 1 - (cNow - c), c, end: colOf(n.to + 1) - 1, label: noteName(n.f) }
        })
        colAt = (x) => cNow - (x0 + Wc - 1 - Math.round(x))
        cols = [cNow - Wc + 3, cNow]
      }
    } else {
      if (clipStrip.size(Wc, sh, dpr) || clipStrip.src !== A || clipStrip.mode !== tlMode || clipStrip.look !== tlLook) {
        clipStrip.reset()
        clipStrip.src = A
        clipStrip.mode = tlMode
        clipStrip.look = tlLook
        clipStrip.colS = dur / Wc
        clipStrip.range = clipRange(A)
        // the clip's beats, on their columns
        const beatCol = new Set((A.beats ?? []).map((bt) => Math.round((bt.t / dur) * Wc)))
        for (let c = 0; c < Wc; c++) {
          const u = ((c + 0.5) / Wc) * bins - 0.5
          const b0 = Math.max(0, Math.min(bins - 1, Math.floor(u)))
          const b1 = Math.min(bins - 1, b0 + 1)
          const fr = Math.max(0, Math.min(1, u - b0))
          const m = sampleSlot(fr < 0.5 ? b0 : b1, fr < 0.5 ? b1 : b0, fr < 0.5 ? fr : 1 - fr)
          m.onset = beatCol.has(c)
          clipStrip.add(c, m)
        }
        clipStrip.flush()
      }
      const xp = Math.max(0, Math.min(Wc, Math.round(xT(s.position() ?? 0) - x0)))
      if (chart) {
        const secs = []
        const st = gridStep(Wc / dur)
        for (let k = 1; k * st < dur; k++) secs.push(x0 + ((k * st) / dur) * Wc)
        gridLabels = drawChartGrid(ctx, clipStrip, 0, Wc - 1, (c) => x0 + c, sy, foot, secs, score, dpr)
      }
      clipStrip.blit(ctx, 0, xp, x0, sy, 1)
      clipStrip.blit(ctx, xp, Wc, x0 + xp, sy, 0.55)
      if (pitch) {
        const notes = heldNotes((i) => pitch[i], bins, Math.max(2, Math.ceil(0.12 / (dur / bins))))
        named = notes.map((n) => {
          const c = Math.round((n.from / bins) * Wc)
          return { x: x0 + c, c, end: Math.round(((n.to + 1) / bins) * Wc) - 1, label: noteName(n.f) }
        })
        colAt = (x) => Math.round(x - x0)
      }
    }
  }
  // the score's rows: one per plate, the first at the bottom
  if (score && env && bins && Wc > 4) drawPlateRows(ctx, L, live, slot, x0, W, sy + sh + 2, nPlates, tlLook !== 'grain', dpr)

  // a file's playhead (the mic's "now" is the right edge), under the names
  if (!live && c) {
    const ph = Math.round(xT(s.position() ?? 0))
    ctx.fillStyle = '#fff'
    ctx.fillRect(ph - 0.75, RULER ? RULER - 2 : P.y + 1.5, 1.5, RULER ? h - RULER + 2 : P.h - 3)
    if (RULER) roundRect(ctx, ph - 3.5, RULER - 6, 7, 6, 2)
  }

  // the Chart's names for its note lines, in the margin at their left ends (a line that starts
  // further in, as the mic's window moves, goes unnamed)
  if (chart && gridLabels.length) {
    ctx.font = MONO
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    ctx.fillStyle = 'rgba(255,255,255,0.46)'
    for (const g of gridLabels) if (g.x <= x0 + 3 && g.y > sy + 5 && g.y < sy + sh - 4) ctx.fillText(g.text, x0 - 5, g.y + 0.5)
    ctx.textAlign = 'left'
  }

  // the Chart's held notes: each name just right of its key point (a white line down from where the
  // note starts, a ring on the tune), over the note's highest crest; under the band where the
  // corner's switches hold the top; a name waits until it fits beside its line
  if (chart && named.length && sh > 40) {
    const strip = live ? liveStrip : clipStrip
    const { mid } = strip.frame
    ctx.font = MONO
    ctx.textBaseline = 'alphabetic'
    const ph = !live && c ? Math.round(xT(s.position() ?? 0)) : -1e9
    const marks = []
    let free = -1e9
    const rxOf = (c) => ((c % Wc) + Wc) % Wc
    for (const n of named) {
      const tw = ctx.measureText(n.label).width
      const x = n.x + 4
      if (x + tw > x0 + Wc - 4 || x < Math.max(free, x0 + 2)) continue
      const yc = strip.ycs[rxOf(n.c)]
      if (!Number.isFinite(yc)) continue
      // the band's top and bottom over the name's span and the note's
      let reach = -Infinity
      let low = -Infinity
      const a = Math.max(cols[0], n.c)
      const b = Math.min(cols[1], Math.max(n.end, colAt(x + tw + 2)))
      for (let c = a; c <= b && c - a < Wc; c++) {
        const t = strip.tops[rxOf(c)]
        const y = strip.ycs[rxOf(c)]
        if (!Number.isFinite(t)) continue
        reach = Math.max(reach, t)
        if (Number.isFinite(y)) low = Math.max(low, 2 * y - mid + t)
      }
      if (!Number.isFinite(reach)) reach = 0
      let ny = Math.max(sy + 11, sy + mid - reach - 6)
      if (ny < sy + 26 && x + tw > x0 + Wc - TL_SWITCH_W) {
        if (!Number.isFinite(low)) continue
        ny = sy + low + 13
        if (ny > sy + sh - 2) continue
      }
      const fade = live ? Math.max(0, Math.min(1, (x - x0 - 2) / 28)) : 1
      marks.push({ label: n.label, x, ny, kx: n.x, ky: sy + yc, a: fade * (n.x > ph + 1 && !live ? 0.62 : 1), fade })
      // the next key point at least 44 px on, so a quick tune doesn't comb the chart
      free = Math.max(x + tw + 10, n.x + 44 + 4)
    }
    for (const m of marks) drawKeyPoint(ctx, m.kx, m.ky, foot, m.a, dpr)
    ctx.shadowColor = 'rgba(11,11,12,0.95)'
    ctx.shadowBlur = 5
    for (const m of marks) {
      ctx.fillStyle = `rgba(255,255,255,${(0.9 * m.fade).toFixed(3)})`
      ctx.fillText(m.label, m.x, m.ny)
    }
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
  }

  // the held notes' names, where each starts, just over the note's highest crest, through a soft
  // dark edge (the grains under the words softened, no band); a name rides the right edge until its
  // note has room
  if (!chart && named.length && sh > 40) {
    const strip = live ? liveStrip : clipStrip
    ctx.font = MONO
    ctx.textBaseline = 'alphabetic'
    ctx.shadowColor = 'rgba(11,11,12,0.95)'
    ctx.shadowBlur = 5
    let free = -1e9
    // a clip's playhead: a name steps to its side rather than be crossed by it
    const ph = !live && c ? Math.round(xT(s.position() ?? 0)) : -1e9
    for (const n of named) {
      const tw = ctx.measureText(n.label).width
      let x = Math.min(n.x + 2, x0 + Wc - 4 - tw)
      if (ph > x - 4 && ph < x + tw + 4) x = ph + 5 + tw <= x0 + Wc - 4 ? ph + 5 : ph - 5 - tw
      if (x < Math.max(free, x0 + 2)) continue
      let reach = -Infinity
      const a = Math.max(cols[0], Math.min(n.c, colAt(x)))
      const b = Math.min(cols[1], Math.max(n.end, colAt(x + tw + 2)))
      for (let c = a; c <= b && c - a < Wc; c++) {
        const t = strip.tops[((c % Wc) + Wc) % Wc]
        if (Number.isFinite(t)) reach = Math.max(reach, t)
      }
      if (!Number.isFinite(reach)) reach = 0
      // fading out as it nears the left edge (the mic's scroll away)
      const fade = live ? Math.max(0, Math.min(1, (x - x0 - 2) / 28)) : 1
      ctx.fillStyle = `rgba(255,255,255,${(0.86 * fade).toFixed(3)})`
      const ny = Math.max(sy + 11, sy + sh / 2 - reach - 6)
      // the Score | Ribbon switch holds the top right corner: a name up there stops short of it
      if (ny < sy + 26) x = Math.min(x, x0 + Wc - TL_SWITCH_W - tw)
      if (x < Math.max(free, x0 + 2)) continue
      ctx.fillText(n.label, x, ny)
      free = x + tw + 8
    }
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
  }

  if (PLATE_LANES) {
    // its pitch (log 70 Hz – 2.8 kHz), its beats along the top, and the resonances Plate notes rings (blue)
    const yPitch = (f) => P.y + P.h - 5 - Math.max(0, Math.min(1, Math.log(f / 70) / Math.log(2800 / 70))) * (P.h - 12)
    const pitch = live ? L.live.pitch : A?.pitch
    if (pitch) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)'
      for (let i = 0; i < bins; i++) {
        const f = pitch[slot(i, bins)]
        if (f > 0) ctx.fillRect(xs(i, bins) - 0.9, yPitch(f) - 0.9, 1.8, 1.8)
      }
    }
    ctx.fillStyle = 'rgba(120,152,226,0.95)'
    for (let i = 0; i < L.bins; i++) {
      const f = L.heard[slot(i, L.bins)]
      if (f > 0) ctx.fillRect(xs(i, L.bins) - 0.9, yPitch(f) - 0.9, 1.8, 1.8)
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    if (live) {
      for (let i = 0; i < L.bins; i++) if (L.live.beat[slot(i, L.bins)]) ctx.fillRect(xs(i, L.bins) - 0.5, P.y + 3, 1, 5)
    } else if (A) {
      for (const bt of A.beats) ctx.fillRect(xT(bt.t) - 0.5, P.y + 3, 1, 5)
    }

    // the plate's numbers as it plays: shaking (log 0.1–30 g, 1 g dotted), readable (0–1), moving (0–4 /s)
    const series = (lane, k, map, style) => {
      const { y: y0, h: laneH } = box[k]
      ctx.beginPath()
      let pen = false
      for (let i = 0; i < L.bins; i++) {
        const v = lane[slot(i, L.bins)]
        if (!Number.isFinite(v)) {
          pen = false
          continue
        }
        const y = y0 + laneH - 4 - Math.max(0, Math.min(1, map(v))) * (laneH - 8)
        if (pen) ctx.lineTo(xs(i, L.bins), y)
        else ctx.moveTo(xs(i, L.bins), y)
        pen = true
      }
      ctx.strokeStyle = style
      ctx.lineWidth = 1.4
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    const gMap = (g) => (Math.log10(Math.max(0.1, g)) + 1) / Math.log10(300)
    const G = box[1]
    const y1g = G.y + G.h - 4 - gMap(1) * (G.h - 8)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    for (let x = x0 + 4; x < w - 4; x += 5) ctx.fillRect(x, Math.round(y1g), 2, 1)
    ctx.font = MONO
    ctx.fillStyle = 'rgba(255,255,255,0.36)'
    ctx.fillText('1 g', w - 26, y1g - 6)
    series(L.gamma, 1, gMap, 'rgba(255,255,255,0.82)')
    series(L.legibility, 2, (v) => v, 'rgba(255,255,255,0.9)')
    series(L.change, 3, (v) => v / 4, 'rgba(120,152,226,0.98)')
  }

  // the thumbnails' moment (with the plate's lanes)
  if (PLATE_LANES && !live && s.moment && c) {
    const xm = xT(s.moment.at)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.beginPath()
    ctx.moveTo(xm - 4, RULER)
    ctx.lineTo(xm + 4, RULER)
    ctx.lineTo(xm, RULER + 5)
    ctx.fill()
  }
}
