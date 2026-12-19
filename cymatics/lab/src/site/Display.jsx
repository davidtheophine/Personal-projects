// The player: one compact black display over the song list. The cover at the left; at its right, each
// as wide as the column (David, 2026-12-16: "make the controls take up the whole width… visually
// balanced and premium"): the title and the artist, the
// progress line you can drag with the time played and to go under its ends, and back · play · next
// spread across the column, play in the middle. On the
// mic (David, 2026-12-17) the card grows into a dot-matrix screen of what the mic hears, in the bands
// the plates hear (MicScope.jsx), under Listening and the dB, with a Stop key. Every state has its words in room kept for them, so nothing
// moves.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import DotDigits from './DotDigits.jsx'
import MicScope from './MicScope.jsx'
import { coverOf, shelf } from './songs.js'
import { WORDS } from './sound.js'

const MIC_WORDS = [WORDS.blocked, WORDS.nomic, WORDS.busy, WORDS.micAway]

const NARROW = '(max-width: 640px)'
const narrowNow = () => window.matchMedia(NARROW).matches
const onNarrow = (fn) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', fn)
  return () => m.removeEventListener('change', fn)
}
/** true on a phone's layout (the deck stacked) */
export const useNarrow = () => useSyncExternalStore(onNarrow, narrowNow)

export const clock = (s) => {
  const t = Math.max(0, Math.floor(s || 0))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

const GAP = 48 // between a scrolling line and its copy

/** A line too long for its room scrolls slowly once (its copy following, so it comes back to its
 * start), then rests with its end faded, never an ellipsis. It scrolls again for a new song, or when
 * the pointer comes onto it. */
function Marquee({ text, className }) {
  const box = useRef(null)
  const first = useRef(null)
  const [m, setM] = useState({ over: 0, w: 0 })
  const [run, setRun] = useState(0)
  useLayoutEffect(() => {
    const measure = () => {
      const w = first.current?.offsetWidth ?? 0
      setM({ over: Math.max(0, w - box.current.clientWidth), w })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [text])
  useEffect(() => setRun((r) => r + 1), [text])
  const scroll = m.over > 0
  return (
    <span ref={box} className={`marquee ${className}`} data-over={scroll || undefined} onPointerEnter={() => scroll && setRun((r) => r + 1)}>
      <span key={run} className="marquee-inner" data-run={scroll || undefined} style={scroll ? { '--run': `${-(m.w + GAP)}px`, '--secs': `${(m.w + GAP) / 30}s` } : undefined}>
        <span ref={first}>{text}</span>
        {scroll ? (
          <span aria-hidden="true" style={{ paddingLeft: GAP }}>
            {text}
          </span>
        ) : null}
      </span>
    </span>
  )
}

const MicGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <rect x="9.25" y="3.25" width="7.5" height="12.5" rx="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M6 12.5a7 7 0 0 0 14 0M13 19.5v3.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)

/** the progress line: drag (or click) along it to move through the song */
function Progress({ share, enabled, duration, onSeek }) {
  const track = useRef(null)
  const [drag, setDrag] = useState(null)
  const at = (e) => {
    const r = track.current.getBoundingClientRect()
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))
  }
  const shown = drag ?? share
  return (
    <div
      className="seek"
      data-on={enabled || undefined}
      data-drag={drag !== null || undefined}
      onPointerDown={(e) => {
        if (!enabled || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const u = at(e)
        setDrag(u)
        onSeek?.(u * duration, false)
      }}
      onPointerMove={(e) => {
        if (drag === null) return
        const u = at(e)
        setDrag(u)
        onSeek?.(u * duration, false)
      }}
      onPointerUp={(e) => {
        if (drag === null) return
        onSeek?.(at(e) * duration, true)
        setDrag(null)
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <div className="track" ref={track}>
        <div className="fill" style={{ transform: `scaleX(${shown})` }} />
      </div>
      <span className="knob" style={{ left: `${shown * 100}%` }} />
    </div>
  )
}

const Back = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12.5 6.3v11.4c0 .5-.55.8-.95.5L4.3 12.5a.6.6 0 0 1 0-1l7.25-5.7c.4-.3.95 0 .95.5Z" />
    <path d="M20.5 6.3v11.4c0 .5-.55.8-.95.5l-7.25-5.7a.6.6 0 0 1 0-1l7.25-5.7c.4-.3.95 0 .95.5Z" />
  </svg>
)
const Next = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.5 6.3v11.4c0 .5.55.8.95.5l7.25-5.7a.6.6 0 0 0 0-1L4.45 5.8c-.4-.3-.95 0-.95.5Z" />
    <path d="M11.5 6.3v11.4c0 .5.55.8.95.5l7.25-5.7a.6.6 0 0 0 0-1l-7.25-5.7c-.4-.3-.95 0-.95.5Z" />
  </svg>
)
const PlayGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <path d="M7.5 4.9v16.2c0 .8.88 1.28 1.55.85l12.6-8.1a1 1 0 0 0 0-1.7L9.05 4.05c-.67-.43-1.55.05-1.55.85Z" />
  </svg>
)
const PauseGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <rect x="6" y="4.5" width="4.6" height="17" rx="1.3" />
    <rect x="15.4" y="4.5" width="4.6" height="17" rx="1.3" />
  </svg>
)

export default function Display({ s, onBack, onPlay, onNext, onSeek, onStopMic }) {
  const song = s.song
  const mode = s.state === 'mic' ? 'mic' : s.state === 'message' ? 'message' : song ? 'song' : 'idle'
  // a message about the mic shows the mic in the cover's place; one about a song, its cover
  const aboutMic = mode === 'message' && MIC_WORDS.includes(s.message)
  // before anything plays, the display holds the song Play will start (the shelf's first), cued
  const cued = mode === 'idle' ? shelf[0] || null : null
  const shown = cued || (song && (mode === 'song' || (mode === 'message' && !aboutMic)) ? song : null)
  const cover = shown ? coverOf(shown, 300) : null
  const dur = s.duration || (cued ? Math.min(30, (cued.ms || 30000) / 1000) : 0) // a cued song: its preview's length
  const share = s.duration > 0 ? Math.max(0, Math.min(1, s.time / s.duration)) : 0
  const level = s.db === null ? 0 : Math.max(0, Math.min(1, (s.db + 60) / 60))
  const title = mode === 'mic' ? WORDS.listening : shown ? shown.title : WORDS.idle
  const line = mode === 'mic' ? WORDS.mic : mode === 'song' ? s.note || song.artist : cued ? cued.artist : ''
  const playing = s.state === 'playing' || s.state === 'loading'
  return (
    <div className="player" data-mode={mode} data-state={s.state}>
      <div className="cover">
        {cover ? (
          <img key={cover} src={cover} alt="" draggable="false" />
        ) : mode === 'mic' || aboutMic ? (
          <span className="cover-mic">
            <MicGlyph />
          </span>
        ) : (
          <span className="cover-empty" aria-hidden="true" />
        )}
      </div>
      {mode === 'message' ? (
        <p className="message" role="status" key={s.message}>
          {s.message}
        </p>
      ) : (
        <div className="now" key={`${mode}:${title}`}>
          {mode === 'song' ? <Marquee className="title" text={title} /> : <span className="title">{title}</span>}
          <span className="artist">{line}</span>
        </div>
      )}
      {mode === 'mic' ? <MicScope /> : null}
      <div className="transport">
        {mode === 'mic' ? (
          <button type="button" className="tp tp-stop" onClick={onStopMic} aria-label="Stop listening" title="Stop (M)">
            <span className="stop-square" />
          </button>
        ) : (
          <>
            <button type="button" className="tp tp-back" onClick={onBack} aria-label="Back" title="Back (←)">
              <Back />
            </button>
            <button type="button" className="tp tp-play" onClick={onPlay} aria-label={playing ? 'Pause' : 'Play'} title="Play or pause (Space)">
              {playing ? <PauseGlyph /> : <PlayGlyph />}
            </button>
            <button type="button" className="tp tp-next" onClick={onNext} aria-label="Next song" title="Next (→)">
              <Next />
            </button>
          </>
        )}
      </div>
      <div className="progress">
        {mode === 'mic' ? (
          <>
            <div className="seek">
              <div className="track">
                <div className="fill level-fill" style={{ transform: `scaleX(${level})` }} />
              </div>
            </div>
            <div className="times">
              <span className="level">
                <DotDigits text={s.db === null ? '−−' : s.db < 0 ? `−${-s.db}` : `${s.db}`} dot={1.6} pitch={2.2} label={`${s.db ?? ''} dB`} />
                <span className="unit">dB</span>
              </span>
            </div>
          </>
        ) : (
          <>
            <Progress share={share} enabled={mode === 'song' && s.state !== 'loading'} duration={s.duration} onSeek={onSeek} />
            <div className="times">
              <DotDigits text={clock(s.time)} dot={1.6} pitch={2.2} label={`${clock(s.time)} played`} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
