// The Look Lab's stage: the figure, big, in the room the panels leave, drawn in the look; under it
// one line on what it plays, and a small transport (play, Mic, File…, Sprinkle). The GL canvas
// covers the whole window, so a star's rays can reach past the plate and panels coming and going
// only move the figure.
//
// It plays the pattern open in the Pattern Rig (read only: the Look Lab writes nothing of the
// rig's), so a look is tried on the figures you've been making there.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { getJSON } from '../lab/files.js'
import { PRESETS, nameOf as patternName, normalize as normalizePattern } from '../patterns/design.js'
import { session } from '../patterns/session.js'
import { GROUNDS } from './design.js'
import { getLookView } from './view.js'

const cls = (...xs) => xs.filter(Boolean).join(' ')
const subscribe = (fn) => session.subscribe(fn)
const useSession = () => useSyncExternalStore(subscribe, () => session.version)
const RIG_STATE = '/__lab/patterns/state'

export default function LookStage({ design, bare }) {
  useSession()
  const host = useRef(null)
  const plate = useRef(null)
  const [pattern, setPattern] = useState(null)

  // the rig's open pattern; with none (a fresh scratch run), his favourite, Bands
  useEffect(() => {
    getJSON(RIG_STATE)
      .then((s) => setPattern(s?.current && Object.keys(s.current).length ? normalizePattern(s.current) : null))
      .catch(() => {})
  }, [])
  const base = useMemo(() => pattern ?? normalizePattern(PRESETS[0].design), [pattern])
  useEffect(() => {
    session.setDesign(base)
  }, [base])

  useEffect(() => {
    getLookView().design = design
  }, [design])

  useEffect(() => {
    const v = getLookView()
    v.attach(host.current, plate.current)
    const h = host.current
    // (for the headless checks)
    window.__looks = { view: v, session, play: (kind, x) => session.play(kind, x) }
    return () => v.detach(h)
  }, [])

  // space plays and pauses (not while typing or on a button, which space presses)
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName) || t.getAttribute?.('role') === 'slider')) return
      e.preventDefault()
      session.toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const s = session
  const what = s.source.kind === 'mic' && s.playing ? 'your mic' : s.source.kind === 'file' && s.playing ? s.source.label : 'the silent bow'
  // on a pale ground (Paper, Porcelain, Aluminium) the words round the figure are in ink
  const pale = GROUNDS[design?.ground]?.light
  return (
    <div className={cls('look-stage', pale && 'on-pale')} ref={host}>
      <div className="look-room">
        <div className="look-plate" ref={plate} />
      </div>
      {s.loading && !s.loaded ? <div className="rig-wait">Finding the plate’s modes…</div> : null}
      <p className="look-caption">
        <span className="look-caption-lead">{patternName(base)}</span> from the Pattern Rig, playing {what}
      </p>
      {bare ? null : <Transport />}
    </div>
  )
}

function Transport() {
  const file = useRef(null)
  const s = session
  const kind = s.source.kind
  const playing = s.playing
  const live = kind === 'mic' && playing
  const c = s.shownClip()
  return (
    <div className="look-transport" role="group" aria-label="Sound">
      <button type="button" className="rig-play" onClick={() => s.toggle()} title={playing ? 'Pause (space)' : c ? 'Play (space)' : 'Start the mic (space)'} aria-label={playing ? 'Pause' : 'Play'}>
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
      <button type="button" className={cls('rig-file', live && 'on')} aria-pressed={live} onClick={() => !live && s.play('mic')} title="Your voice, or whatever the room plays, on the plates">
        Mic
      </button>
      <button type="button" className={cls('rig-file', kind === 'file' && 'on')} aria-pressed={kind === 'file'} onClick={() => file.current?.click()} title="A sound file, played aloud">
        {kind === 'file' ? s.source.label : 'File…'}
      </button>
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
      <button type="button" className="rig-link" onClick={() => getLookView().sprinkle()} title="Fresh, even salt">
        Sprinkle
      </button>
    </div>
  )
}
