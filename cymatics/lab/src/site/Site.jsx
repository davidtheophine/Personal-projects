// The public site: the plate as the artwork on a black screen, and beside it (under it on a phone) a
// player: a small black display (the cover beside the title and back · play · next, the sound in dots,
// the time) over a list of songs in blocks, with a search for any song (David, 2026-12-16: "the album
// art and the playing thing… side by side. You have a list of the different songs underneath it"),
// and Mic beside the search. Photo is a round button on the screen itself, shown while the pointer is
// on it. The top bar: the name with Plates beside it, then the presets (his saved looks and patterns)
// and the Gallery.
//
// Keys: Space plays or pauses, M the mic, P a photograph, G the Gallery, ← → step through the songs,
// L (while exploring) the layout.
//
// Layouts to compare: Side, the square screen with the player beside it (the default); Column, the
// player under it (always, on a phone). While exploring, a switch at the page's left edge (dev, or
// ?layouts) picks one; ?layout=column opens on one.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { session } from '../patterns/session.js'
import { capture } from './capture.js'
import Display from './Display.jsx'
import Gallery, { GalleryThumb } from './Gallery.jsx'
import PhotoFlash from './PhotoFlash.jsx'
import Plates from './Plates.jsx'
import Screen from './Screen.jsx'
import ScreenControls from './ScreenControls.jsx'
import Presets from './Presets.jsx'
import { SITE_PRESETS, presetDesign } from './presets.js'
import SongList from './SongList.jsx'
import { sound } from './sound.js'

const PRESET_KEY = 'cymatics.site.preset'
const storedPreset = () => {
  const asked = new URLSearchParams(location.search).get('preset')
  if (SITE_PRESETS.some((p) => p.key === asked)) return asked
  try {
    const k = localStorage.getItem(PRESET_KEY) ?? localStorage.getItem('cymatics.site.look') // (the colour modes before)
    if (SITE_PRESETS.some((p) => p.key === k)) return k
  } catch {}
  return SITE_PRESETS[0].key
}

// the pattern before the first render, so the plates start loading at once
session.setDesign(presetDesign(storedPreset()))

export const LAYOUTS = [
  { key: 'side', label: 'Side', hint: 'The square screen, the player beside it' },
  { key: 'column', label: 'Column', hint: 'The square screen, the player under it' },
]
const LAYOUT_KEY = 'cymatics.site.layout'
const EXPLORE = import.meta.env.DEV || new URLSearchParams(location.search).has('layouts')
const storedLayout = () => {
  const asked = new URLSearchParams(location.search).get('layout')
  if (LAYOUTS.some((l) => l.key === asked)) return asked
  try {
    const k = localStorage.getItem(LAYOUT_KEY)
    if (LAYOUTS.some((l) => l.key === k)) return k
  } catch {}
  return 'side' // David, 2026-12-16: "I like the side-by-side view"
}

const useSound = () => useSyncExternalStore(sound.subscribe, sound.get)
const useCapture = () => useSyncExternalStore(capture.subscribe, capture.get)

const GalleryGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <rect x="2.5" y="2.5" width="5.4" height="5.4" rx="1.2" />
    <rect x="10.1" y="2.5" width="5.4" height="5.4" rx="1.2" />
    <rect x="2.5" y="10.1" width="5.4" height="5.4" rx="1.2" />
    <rect x="10.1" y="10.1" width="5.4" height="5.4" rx="1.2" />
  </svg>
)

/** While exploring: which layout, at the page's left edge */
function LayoutSwitch({ value, onChange }) {
  const group = (items, v, set, label) => (
    <div className="switch-group" role="radiogroup" aria-label={label}>
      {items.map((l) => (
        <button key={l.key} type="button" role="radio" aria-checked={v === l.key} title={l.hint} onMouseDown={(e) => e.preventDefault()} onClick={() => set(l.key)}>
          {l.label}
        </button>
      ))}
    </div>
  )
  return (
    <div className="layout-switch">
      {group(LAYOUTS, value, onChange, 'Layout')}
    </div>
  )
}

const PlatesGlyph = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M9 2.2 16 5.6 9 9 2 5.6Z" />
    <path d="M2 9.1 9 12.5l7-3.4" />
    <path d="M2 12.4 9 15.8l7-3.4" />
  </svg>
)

/** Marks cut into the metal: a mark's upper wall in shade, and a lit lip under it (colours in site.css) */
const CutFilter = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
    <filter id="cut" x="-20%" y="-20%" width="140%" height="150%" colorInterpolationFilters="sRGB">
      <feOffset in="SourceAlpha" dy="1" result="below" />
      <feComposite in="below" in2="SourceAlpha" operator="out" result="lipShape" />
      <feFlood className="cut-lip" result="lipInk" />
      <feComposite in="lipInk" in2="lipShape" operator="in" result="lip" />
      <feComposite in="SourceAlpha" in2="below" operator="out" result="wallShape" />
      <feFlood className="cut-wall" result="wallInk" />
      <feComposite in="wallInk" in2="wallShape" operator="in" result="wall" />
      <feMerge>
        <feMergeNode in="lip" />
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="wall" />
      </feMerge>
    </filter>
  </svg>
)

export default function Site() {
  // a new preset takes the plate at once: a new look redraws the same sand, a new pattern re-tunes the
  // plates under it; the picture never goes out
  const [preset, setPreset] = useState(storedPreset)
  const [layout, setLayout] = useState(storedLayout)
  const s = useSound()
  const shot = useCapture()
  const [platesOpen, setPlatesOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, layout)
    } catch {}
  }, [layout])
  const back = () => (s.state === 'playing' && s.time > 3 ? sound.seek(0, true) : sound.next(-1))

  useEffect(() => {
    session.setDesign(presetDesign(preset))
    try {
      localStorage.setItem(PRESET_KEY, preset)
    } catch {}
  }, [preset])

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const t = e.target
      if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if ((e.key === ' ' || e.key === 'Enter') && t.closest?.('button')) return // a focused key's own press
      if (e.key === ' ') {
        e.preventDefault()
        sound.togglePlay()
      } else if (e.key === 'm' || e.key === 'M') sound.toggleMic()
      else if (e.key === 'p' || e.key === 'P') capture.take()
      else if (e.key === 'g' || e.key === 'G') setGalleryOpen((o) => !o)
      else if (e.key === 'ArrowRight') sound.next(1)
      else if (e.key === 'ArrowLeft') sound.next(-1)
      else if (EXPLORE && (e.key === 'l' || e.key === 'L')) setLayout((k) => LAYOUTS[(LAYOUTS.findIndex((l) => l.key === k) + 1) % LAYOUTS.length].key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="site" data-layout={layout}>
      <CutFilter />
      <header className="bar">
        <div className="bar-start">
          <button type="button" className="name">
            Cymatics
          </button>
          <button type="button" className="small-key plates-key" title="The plates, apart" aria-pressed={platesOpen} onClick={() => setPlatesOpen((o) => !o)}>
            <PlatesGlyph />
            <span>{platesOpen ? 'Stack' : 'Plates'}</span>
          </button>
        </div>
        <div className="bar-tools">
          <Presets value={preset} onPick={setPreset} />
          <button type="button" className="small-key gallery-key" title="Your photographs (G)" onClick={() => setGalleryOpen(true)}>
            {shot.face ? <GalleryThumb /> : <GalleryGlyph />}
            <span>Gallery</span>
          </button>
        </div>
      </header>
      <Screen>
        <ScreenControls developing={shot.developing} onPhoto={() => capture.take()} />
        <Plates open={platesOpen} onClose={() => setPlatesOpen(false)} />
        <PhotoFlash />
      </Screen>
      <section className="deck">
        <Display s={s} onBack={back} onPlay={() => sound.togglePlay()} onNext={() => sound.next(1)} onSeek={(t, final) => sound.seek(t, final)} onStopMic={() => sound.toggleMic()} />
        <SongList s={s} />
      </section>
      <Gallery open={galleryOpen} onClose={() => setGalleryOpen(false)} />
      {EXPLORE ? <LayoutSwitch value={layout} onChange={setLayout} /> : null}
    </div>
  )
}
