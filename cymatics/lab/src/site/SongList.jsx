// The songs: a list of blocks under the player, after David's reference (2026-12-16: "this really
// blocky list-item UI… it could even come with album art"). Each block is a song: its cover, the title
// over the artist, its length at the right. Press one and it plays; the one playing turns to the
// display's black, its length giving way to the sound's level in three columns of dots; pressing it
// again pauses. A search field at the top asks Apple Music for any song; clearing it (or Esc) brings
// the shelf back. Whichever list a song was pressed in becomes the queue: next plays the one under it.
import { useEffect, useRef, useState } from 'react'
import { clock } from './Display.jsx'
import { coverOf, search, shelf } from './songs.js'
import { sound } from './sound.js'

const SearchGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="m10.5 10.5 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
const MicGlyph = () => (
  <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
    <rect x="4.25" y="1" width="5.5" height="9" rx="2.75" fill="currentColor" />
    <path d="M1.75 7.5a5.25 5.25 0 0 0 10.5 0M7 12.75V15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
const ClearGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.22" />
    <path d="m5.5 5.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
)

/** the one playing: three columns of dots that rise and fall (still while paused) */
const Playing = ({ paused }) => (
  <span className="song-playing" data-paused={paused || undefined} aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
)

const sameSong = (a, b) => a && b && a.id === b.id

export default function SongList({ s }) {
  const [term, setTerm] = useState('')
  const [found, setFound] = useState(null) // null: the shelf; [] … : a search's songs
  const [status, setStatus] = useState('') // '' | 'searching' | 'none' | 'offline'
  const asked = useRef(0)

  useEffect(() => {
    const q = term.trim()
    if (!q) {
      setFound(null)
      setStatus('')
      return
    }
    const n = ++asked.current
    const ctl = new AbortController()
    setStatus('searching')
    const t = setTimeout(() => {
      search(q, { signal: ctl.signal }).then(
        (songs) => {
          if (n !== asked.current) return
          setFound(songs)
          setStatus(songs.length ? '' : 'none')
        },
        (e) => {
          if (n !== asked.current || e.name === 'AbortError') return
          setFound([])
          setStatus('offline')
        },
      )
    }, 280)
    return () => {
      clearTimeout(t)
      ctl.abort()
    }
  }, [term])

  const songs = found ?? shelf
  const press = (song, i) => {
    if (sameSong(song, s.song) && (s.state === 'playing' || s.state === 'paused' || s.state === 'away')) return sound.togglePlay()
    return sound.playSong(song, i, songs) // the list it's in becomes the queue: next is the one under it
  }

  return (
    <section className="songs" aria-label="Songs">
      <div className="song-tools">
        <label className="song-search">
          <SearchGlyph />
          <input
            type="search"
            value={term}
            placeholder="Search Apple Music"
            aria-label="Search Apple Music for a song"
            spellCheck="false"
            autoComplete="off"
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setTerm('')
                e.currentTarget.blur()
              }
            }}
          />
          {term ? (
            <button type="button" className="song-clear" aria-label="Clear the search" onMouseDown={(e) => e.preventDefault()} onClick={() => setTerm('')}>
              <ClearGlyph />
            </button>
          ) : null}
        </label>
        {/* the mic sits with the search: the other way to give the plate a sound (M) */}
        <button
          type="button"
          className="mic-key"
          aria-pressed={s.state === 'mic'}
          title={s.state === 'mic' ? 'Stop listening (M)' : 'Listen through your microphone (M)'}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => sound.toggleMic()}
        >
          <MicGlyph />
          <span>Mic</span>
        </button>
      </div>
      <ol className="song-list" data-status={status || undefined}>
        {status === 'searching' && !found ? <li className="song-note">Searching…</li> : null}
        {status === 'none' ? <li className="song-note">Nothing on Apple Music for “{term.trim()}”.</li> : null}
        {status === 'offline' ? <li className="song-note">Can’t reach Apple Music. Your mic still works.</li> : null}
        {songs.map((song, i) => {
          const on = sameSong(song, s.song) && s.state !== 'mic' && s.state !== 'idle'
          const paused = on && s.state !== 'playing' && s.state !== 'loading'
          return (
            <li key={song.id} style={{ '--i': i }}>
              <button type="button" className="song" aria-current={on || undefined} onClick={() => press(song, i)} title={on ? (paused ? 'Play' : 'Pause') : `Play ${song.title}`}>
                <span className="song-cover">{song.art ? <img src={coverOf(song, 100)} alt="" loading="lazy" draggable="false" /> : null}</span>
                <span className="song-words">
                  <span className="song-title">{song.title}</span>
                  <span className="song-artist">{song.artist}</span>
                </span>
                {on ? <Playing paused={paused} /> : <span className="song-length">{song.ms ? clock(song.ms / 1000) : ''}</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="songs-credit">
        30-second previews from{' '}
        <a href={s.song?.link || 'https://music.apple.com/'} target="_blank" rel="noreferrer">
          Apple Music
        </a>
      </p>
    </section>
  )
}
