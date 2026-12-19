// Placeprint: the release version. One print of a place (where you are, by default): its ground,
// and its weather at one hour, drawn as fine strands combed along the wind. You can move how much
// ground it takes in and which hour, find any other place, pick a colourway and how the words sit,
// see it framed, and download it. The lab (/) is where the looks are explored; this is the thing itself.
import { StrictMode, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/asset/fonts.css'
import '../src/asset/asset.css'
import '../src/explorer/dials.css'
import './app.css'
import { Dial } from '../src/explorer/dials.jsx'
import Stage, { Print } from '../src/asset/Stage.jsx'
import { drawWithWords, usePrint } from '../src/asset/prints.js'
import { sceneFor, withSnap } from '../src/asset/scene.js'
import { example } from '../src/asset/places.js'
import { drawWords, momentOf } from '../src/asset/words.jsx'
import { FONTS } from '../src/asset/type.js'
import { STRAND_INKS } from '../src/asset/looks.js'
import { Engine } from '../src/render/engine.js'
import { RAMPS } from '../src/render/params.js'
import { REACHES } from '../src/place/region.js'
import { nameOf, searchPlaces } from '../src/place/geocode.js'
import { momentsFor, snapAt } from '../src/place/snapshot.js'
import { HOURS } from '../src/place/weather.js'

// the print: his saved looks' strands (2026-12-14), and his mark: the star in glass when it's where
// you are, the sparkle for anywhere else
const BASE = { nameSize: 1, kind: 'strands', lines: 800, weight: 0.6, ground: 0.44, smear: 0.6, crisp: 0.5, glints: 0.65, polish: 0.55, dashes: true, index: true, height: 'raised', light: 'sky', face: 'glyphic', small: 'weather', arrange: 'split', big: 'none', title: '' }
const markOf = (place) => (place && place.here ? 'starglass' : 'sparkle')
// the colourways, round the colour wheel from blue: the blues, cyan, green, yellow-green, then the
// far side (magenta, purple-pink, violet), and the pearl. His saved ones (Abyss, Lagoon, Emerald,
// Dusk, Pearl) with Polar, and three in Lagoon's direction, vivid and moving (2026-12-15): Reef,
// Berry, Aurora; and Chartreuse where Opal was (too like Lagoon, 2026-12-16). Every one coloured by
// the ground's height and tinted by the winds (warm air coming in, cold air coming in), as he wants
// it. Lagoon opens.
const COLOURS = [
  { key: 'abyss', label: 'Abyss', look: { ramp: 'abyss', ink: STRAND_INKS.Ice, colour: 'winds', sheen: 0.55 } },
  { key: 'polar', label: 'Polar', look: { ramp: 'polar', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', sheen: 0.5 } },
  { key: 'lagoon', label: 'Lagoon', look: { ramp: 'lagoon', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', sheen: 0.25 } },
  { key: 'reef', label: 'Reef', look: { ramp: 'reef', ink: STRAND_INKS.White, colour: 'winds', sheen: 0.6 } },
  { key: 'emerald', label: 'Emerald', look: { ramp: 'emerald', ink: STRAND_INKS.Paper, colour: 'winds', sheen: 0.7 } },
  { key: 'chartreuse', label: 'Chartreuse', look: { ramp: 'chartreuse', ink: STRAND_INKS.White, colour: 'winds', sheen: 0.6 } },
  { key: 'berry', label: 'Berry', look: { ramp: 'berry', ink: STRAND_INKS.Blush, colour: 'winds', sheen: 0.6 } },
  { key: 'dusk', label: 'Dusk', look: { ramp: 'dusk', ink: '#FFFFFF', colour: 'winds', height: 'raised', sheen: 0.55, lines: 770, weight: 0.3, smear: 0.7, crisp: 1, glints: 0.35, polish: 0.3 } },
  { key: 'aurora', label: 'Aurora', look: { ramp: 'aurora', ink: STRAND_INKS.Blush, colour: 'winds', sheen: 0.6 } },
  { key: 'pearl', label: 'Pearl', look: { ramp: 'pearl', ink: '#141A3D', colour: 'winds', height: 'shimmer', sheen: 0.6 } },
]
const FIRST = COLOURS.findIndex((c) => c.key === 'lagoon')
// the words: the name and the weather on one line, the name big across the middle, or the weather
// told as a sentence (at three quarters, as he likes it)
const LAYOUTS = [
  { key: 'line', label: 'One line', words: { arrange: 'split' } },
  { key: 'monument', label: 'Monument', words: { arrange: 'monument' } },
  { key: 'sentence', label: 'Sentence', words: { arrange: 'sentence', nameSize: 0.75 } },
]
const FIRST_WORDS = LAYOUTS.findIndex((l) => l.key === 'sentence') // the sentence, until one's picked
const REACH_KEYS = Object.keys(REACHES)
const REACH_WORDS = {
  walk: 'The streets round it, as far as you’d walk',
  city: 'The city and its edges',
  region: 'The country round it, a day’s drive',
  sky: 'Whole ranges and seas, as from a plane',
}
// the levels (the print in 3D, what it's made of opened out under it): three.js, fetched the first
// time the button's pointed at
const Levels = lazy(() => import('./Levels.jsx'))
const LEVEL_COUNT = 6
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const hourStart = () => Math.floor(Date.now() / 3.6e6) * 3600
const errorWords = (e) => {
  const m = String((e && e.message) || e)
  if (/429|too many/i.test(m)) return 'The weather service is busy. Try again in a minute.'
  if (/timeout|abort/i.test(m)) return 'The weather took too long to come. Try again.'
  if (/denied|permission|User denied/i.test(m)) return 'Your browser didn’t share your location. Search for a place instead.'
  return `Something went wrong: ${m}`
}
const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const slug = (s) => String(s || 'place').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/\s+/g, '-')

// the print as a PNG, 24 × 36 cm at 254 dpi: drawn again at that size, its words set on it
async function downloadPrint(design) {
  const scene = await sceneFor(design, 1024)
  const d = withSnap(design, scene)
  const W = 2400
  const H = 3600
  const gl = document.createElement('canvas')
  const eng = new Engine(gl, { preserve: true })
  const { layout, ink, fills } = drawWithWords(eng, d, scene, { width: W, height: H, dpr: W / 640, view: { x: 0.5, y: 0.5, zoom: 1 }, tilt: [0, 0] })
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const ctx = out.getContext('2d')
  ctx.drawImage(gl, 0, 0)
  // the words as on screen: the halos, then the words blended plus-lighter into the print
  drawWords(ctx, layout, fills, ink, W / layout.w)
  gl.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  const blob = await new Promise((r) => out.toBlob(r, 'image/png'))
  const when = momentOf(d.snap.at, d.place.tz)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `placeprint-${slug(d.place.name)}-${slug(when.date)}-${when.time.replace(':', '')}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

function App() {
  // the page's light or dark (dark unless picked; index.html sets it before the first paint)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark')
  const pickTheme = (t) => {
    setTheme(t)
    document.documentElement.dataset.theme = t
    try {
      localStorage.setItem('placeprint-theme', t)
    } catch {}
  }
  const [ready, setReady] = useState(false)
  const [place, setPlace] = useState(null)
  const [reach, setReach] = useState('city')
  const [hour, setHour] = useState(0)
  const [snap, setSnap] = useState(null)
  const [colour, setColour] = useState(FIRST)
  const [layout, setLayout] = useState(FIRST_WORDS)
  const [framed, setFramed] = useState(false)
  const [status, setStatus] = useState('Finding where you are…')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const moments = useRef(null) // { key, promise }
  const asked = useRef(0)

  // the fonts first (the words are measured), and a place to show at once while yours comes
  useEffect(() => {
    Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`))).finally(() => setReady(true))
    example('vancouver', 'city').then((ex) => {
      if (!ex) return
      setPlace((p) => p || ex.place)
      setSnap((s) => s || ex.snap)
    })
    findMe()
  }, [])

  const momentsAt = (p, r) => {
    const key = `${p.lat},${p.lon}|${r}`
    if (!moments.current || moments.current.key !== key) {
      const promise = momentsFor(p, r, { onStatus: setStatus })
      moments.current = { key, promise }
      promise.catch(() => moments.current?.promise === promise && (moments.current = null))
    }
    return moments.current.promise
  }
  // the weather at a place, reach and hour (a later ask wins over an earlier one still waiting)
  const show = async (p, r = reach, k = hour) => {
    const my = ++asked.current
    setBusy(true)
    try {
      const m = await momentsAt(p, r)
      if (my !== asked.current) return
      const idx = Math.round((hourStart() + k * 3600 - m.air.hours[0]) / 3600)
      setPlace(p)
      setReach(r)
      setHour(k)
      setSnap(snapAt(m, Math.max(0, idx)))
      setStatus('')
    } catch (e) {
      if (my === asked.current) setStatus(errorWords(e))
    }
    if (my === asked.current) setBusy(false)
  }
  const findMe = () => {
    if (!navigator.geolocation) {
      setStatus('This browser can’t share where you are. Search for a place instead.')
      return
    }
    setStatus('Finding where you are…')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const p = await nameOf(pos.coords.latitude, pos.coords.longitude)
          show({ ...p, tz: browserTz(), here: true })
        } catch (e) {
          setStatus(errorWords(e))
        }
      },
      (e) => setStatus(errorWords(e)),
      { timeout: 12000, maximumAge: 600000 },
    )
  }

  // the reach and the hour follow a moment after you stop moving them
  const reachTimer = useRef(0)
  const hourTimer = useRef(0)
  const [reachShown, setReachShown] = useState(reach)
  const [hourShown, setHourShown] = useState(hour)
  useEffect(() => setReachShown(reach), [reach])
  useEffect(() => setHourShown(hour), [hour])
  const pickReach = (r) => {
    setReachShown(r)
    clearTimeout(reachTimer.current)
    if (place) reachTimer.current = setTimeout(() => show(place, r, hourShown), 280)
  }
  const pickHour = (k) => {
    setHourShown(k)
    clearTimeout(hourTimer.current)
    if (place) hourTimer.current = setTimeout(() => show(place, reachShown, k), 120)
  }

  // a print of this place and hour in a colourway and a layout (the tiles show each; the big print
  // shows the one picked, or the tile the pointer rests on)
  const make = (c, l) => (place && snap ? { ...BASE, ...COLOURS[c].look, ...LAYOUTS[l].words, you: markOf(place), place, reach, snap } : null)
  const design = useMemo(() => make(colour, layout), [place, reach, snap, colour, layout]) // eslint-disable-line react-hooks/exhaustive-deps
  const [peek, setPeek] = useState(null) // { colour } or { layout }
  const peekWait = useRef(0)
  const peekAt = (p) => {
    clearTimeout(peekWait.current)
    if (!p) setPeek(null)
    else peekWait.current = setTimeout(() => setPeek(p), 120)
  }
  const pc = peek && peek.colour != null ? peek.colour : colour
  const pl = peek && peek.layout != null ? peek.layout : layout
  const shown = useMemo(() => make(pc, pl), [place, reach, snap, pc, pl]) // eslint-disable-line react-hooks/exhaustive-deps
  const when = design ? momentOf(design.snap.at, place.tz) : null
  const ahead = snap ? Math.round((snap.at - hourStart()) / 3600) : 0

  // the levels: open (wanted), on (there until it has folded back into the print), one level on its
  // own (solo), and covering the print on the page (which then hides, its 3D twin exactly over it)
  const [levels, setLevels] = useState(false)
  const [levelsOn, setLevelsOn] = useState(false)
  const [solo, setSolo] = useState(null)
  const [cover, setCover] = useState(false)
  const levelsNow = useRef(false)
  levelsNow.current = levels
  const stageRef = useRef(null)
  const inked = usePrint(shown, 360, 256) // the words' ink, as the stage measures it
  // the print's box on the stage (css px): where the 3D one starts and lands
  const measure = useCallback(() => {
    const st = stageRef.current
    const el = st && (st.querySelector('.pl-flat .pp-art') || st.querySelector('.pl-flat .pl-frame .pp-print'))
    if (!el) return null
    const a = st.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }
  }, [])
  const openLevels = () => {
    setSolo(null)
    setLevels(true)
    setLevelsOn(true)
  }
  const closeLevels = () => {
    setLevels(false)
    setSolo(null)
    if (reduceMotion()) setCover(false)
  }
  const landed = () => {
    setCover(false)
    setTimeout(() => !levelsNow.current && setLevelsOn(false), 220)
  }
  const pickLevel = (i) => setSolo(i == null ? null : Math.max(0, Math.min(LEVEL_COUNT - 1, i)))
  // pointing at the button fetches three and makes the levels, so they're there by the click
  const prefetch = () => {
    if (levels || !shown) return
    import('./Levels.jsx')
    const r = measure()
    if (r && inked && inked.fills) import('./levels-art.js').then((m) => m.levelsOf(shown, r, theme, inked).catch(() => {}))
  }
  useEffect(() => {
    if (!levelsOn) return undefined
    const onKey = (e) => {
      if (e.target && e.target.closest && e.target.closest('input')) return
      if (e.key === 'Escape') {
        if (solo != null) setSolo(null)
        else if (levels) closeLevels()
      } else if (solo != null && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) pickLevel(solo - 1)
      else if (solo != null && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) pickLevel(solo + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [levelsOn, levels, solo]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!design || saving) return
    setSaving(true)
    try {
      await downloadPrint(design)
    } catch (e) {
      setStatus(errorWords(e))
    }
    setSaving(false)
  }

  return (
    <div className="pl">
      <main className={framed ? 'pl-stage framed' : 'pl-stage'} ref={stageRef}>
        <div className={cover ? 'pl-flat covered' : 'pl-flat'}>
          {ready && design ? (
            framed ? (
              <div className="pl-wall">
                <div className="pl-frame">
                  <Print design={shown} w={1200} n={768} />
                </div>
              </div>
            ) : (
              <Stage design={shown} view="alone" />
            )
          ) : (
            <div className="pl-wait">Drawing the ground and the weather…</div>
          )}
        </div>
        {levelsOn && shown ? (
          <Suspense fallback={null}>
            <Levels design={shown} open={levels} solo={solo} theme={theme} measure={measure} onSolo={pickLevel} onCover={setCover} onLanded={landed} />
          </Suspense>
        ) : null}
        <button
          type="button"
          className="pl-levels"
          onClick={() => (!levels ? openLevels() : solo != null ? setSolo(null) : closeLevels())}
          onPointerEnter={prefetch}
          onFocus={prefetch}
          disabled={!ready || !design}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            {levels ? (
              <path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.3 14 5.1 8 7.9 2 5.1z" />
                <path d="M2 8.1 8 10.9l6-2.8" />
                <path d="M2 11.1 8 13.9l6-2.8" />
              </g>
            )}
          </svg>
          <span>{!levels ? 'Show me the levels' : solo != null ? 'All the levels' : 'Back to the print'}</span>
        </button>
        <div className={levelsOn ? 'pl-seg gone' : 'pl-seg'} role="group" aria-label="View">
          <button type="button" className={!framed ? 'on' : ''} onClick={() => setFramed(false)}>
            Print
          </button>
          <button type="button" className={framed ? 'on' : ''} onClick={() => setFramed(true)}>
            Framed
          </button>
        </div>
      </main>

      <aside className="pl-panel">
        <header className="pl-head">
          <h1>Placeprint</h1>
          <div className="pl-seg pl-theme" role="group" aria-label="Page">
            {['dark', 'light'].map((t) => (
              <button key={t} type="button" className={theme === t ? 'on' : ''} onClick={() => pickTheme(t)} aria-pressed={theme === t}>
                {t === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
          <p>A print of a place: its ground, and its weather at one hour. The strands follow the wind.</p>
        </header>

        <Find onPick={(p) => show(p)} onHere={findMe} busy={busy} />
        <div className="pl-now">
          <strong>{place ? [place.name, [place.admin, place.country].filter((x) => x && x !== place.name).join(', ')].filter(Boolean).join(', ') : 'Nowhere yet'}</strong>
          <span>{place ? (place.here ? 'You’re the star.' : `The star is ${place.name}.`) : ''}</span>
          {status ? <em>{status}</em> : null}
        </div>

        <section className="pl-row">
          <Dial label="Distance" value={REACH_KEYS.indexOf(reachShown)} min={0} max={REACH_KEYS.length - 1} step={1} format={(i) => REACHES[REACH_KEYS[i]].label} onChange={(i) => pickReach(REACH_KEYS[i])} disabled={!place} />
          <p className="pl-note">{`${REACHES[reachShown].km * 2} km across. ${REACH_WORDS[reachShown]}.`}</p>
        </section>

        <section className="pl-row" title="From now to two days ahead, hour by hour">
          <Dial label="Time" value={hourShown} min={0} max={HOURS - 1} step={1} format={(h) => (h === 0 ? (ahead < 0 ? 'Then' : 'Now') : h === hour && when ? `${when.day}, ${when.time}` : `In ${h} h`)} onChange={pickHour} disabled={!place} />
        </section>

        <section className="pl-row">
          <div className="pl-label">
            <span>Colour</span>
            <span className="pl-value">{COLOURS[pc].label}</span>
          </div>
          <div className="pl-tiles" role="radiogroup" aria-label="Colour" onPointerLeave={() => peekAt(null)}>
            {COLOURS.map((c, i) => (
              <button key={c.key} type="button" role="radio" aria-checked={i === colour} className={i === colour ? 'on' : ''} onClick={() => (setColour(i), setPeek(null))} onPointerEnter={() => peekAt(i === colour ? null : { colour: i })} title={c.label} aria-label={c.label}>
                {ready && design ? <Print design={make(i, layout)} w={140} n={768} /> : <span className="pl-tile-wait" style={{ background: `linear-gradient(160deg, ${RAMPS[c.look.ramp].stops.join(', ')})` }} />}
              </button>
            ))}
          </div>
        </section>

        <section className="pl-row">
          <div className="pl-label">
            <span>Words</span>
            <span className="pl-value">{LAYOUTS[pl].label}</span>
          </div>
          <div className="pl-tiles" role="radiogroup" aria-label="Words" onPointerLeave={() => peekAt(null)}>
            {LAYOUTS.map((l, i) => (
              <button key={l.key} type="button" role="radio" aria-checked={i === layout} className={i === layout ? 'on' : ''} onClick={() => (setLayout(i), setPeek(null))} onPointerEnter={() => peekAt(i === layout ? null : { layout: i })} title={l.label} aria-label={l.label}>
                {ready && design ? <Print design={make(colour, i)} w={140} n={768} /> : <span className="pl-tile-wait" />}
              </button>
            ))}
          </div>
        </section>

        <div className="pl-act">
          <button type="button" className="pl-download" onClick={save} disabled={!design || saving}>
            {saving ? 'Making the file…' : 'Download the print'}
          </button>
          <p className="pl-small">A PNG, 2400 × 3600 px: 24 × 36 cm at 254 dpi.</p>
        </div>

        <footer className="pl-credits">Ground from the Terrain Tiles (SRTM, GMTED, ETOPO1). Weather from Open-Meteo, CC BY 4.0. Place names from Open-Meteo and BigDataCloud.</footer>
      </aside>
    </div>
  )
}

// the place box: type a place, pick it from the list; the pin button is where you are
function Find({ onPick, onHere, busy }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const seq = useRef(0)
  useEffect(() => {
    const text = q.trim()
    if (text.length < 2) {
      setFound([])
      return undefined
    }
    const my = ++seq.current
    const t = setTimeout(() => {
      searchPlaces(text)
        .then((r) => my === seq.current && setFound(r.slice(0, 6)))
        .catch(() => my === seq.current && setFound([]))
    }, 300)
    return () => clearTimeout(t)
  }, [q])
  const pick = (p) => {
    onPick(p)
    setQ('')
    setFound([])
  }
  return (
    <div className="pl-find">
      <div className="pl-search">
        <input
          type="text"
          value={q}
          placeholder="Search a place"
          spellCheck={false}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && found[0]) pick(found[0])
            if (e.key === 'Escape') setQ('')
          }}
          aria-label="Search a place"
        />
        <button type="button" onClick={onHere} disabled={busy} title="Where you are (your browser asks first)">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M14.5 1.5 1.8 6.9l5.3 1.9 1.9 5.4z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          <span>My location</span>
        </button>
      </div>
      {found.length ? (
        <div className="pl-found" role="listbox">
          {found.map((p, i) => (
            <button key={`${p.lat},${p.lon},${i}`} type="button" role="option" aria-selected={false} onClick={() => pick(p)}>
              <span>{p.name}</span>
              <small>{[p.admin, p.country].filter(Boolean).join(', ')}</small>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
