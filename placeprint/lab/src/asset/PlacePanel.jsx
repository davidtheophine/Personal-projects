// The Place folder: type a place (or use where you are), how far round to take in, and which hour
// of the next two days. Picking a place fetches its weather and locks the folder, so the other
// templates show the same place. Drawn in the lab's own rows (../explorer/dials.jsx).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Note, useExplain } from '../explorer/dials.jsx'
import { Ruler, Steps } from '../explorer/pickers.jsx'
import { nameOf, placeLine, searchPlaces } from '../place/geocode.js'
import { REACHES } from '../place/region.js'
import { momentsFor, snapAt } from '../place/snapshot.js'
import { HOURS } from '../place/weather.js'
import { momentOf } from './words.jsx'

const errorWords = (e) => {
  const m = String((e && e.message) || e)
  if (/429|too many/i.test(m)) return 'Open-Meteo says too many requests — try again in a minute'
  if (/timeout|abort/i.test(m)) return 'The weather took too long to come — try again'
  if (/denied|permission/i.test(m)) return 'The browser wasn’t allowed your location'
  return `Couldn’t fetch it: ${m}`
}
const hourStart = () => Math.floor(Date.now() / 3.6e6) * 3600
// the reach as a stepped slider: four stops it snaps to, each named under its notch, and what you'd
// take in at each in plain words
const REACH_KEYS = Object.keys(REACHES)
const REACH_WORDS = {
  walk: 'as far as you’d walk: the streets, the shore, the nearest hill',
  city: 'the city and its edges: a bay, a ridge, the river through it',
  region: 'the country round it: the mountains, coast and valleys a day’s drive away',
  sky: 'as from a plane’s window: whole ranges, seas and weather fronts',
}

export default function PlacePanel({ design, update, lock }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const moments = useRef(null) // { key, promise }: the next two days at this place and reach
  const seq = useRef(0)
  const hourSeq = useRef(0)
  const place = design.place
  const [find, findLine] = useExplain('place.find')

  // search as you type (a moment after the last key)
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
        .catch((e) => my === seq.current && setStatus(errorWords(e)))
    }, 320)
    return () => clearTimeout(t)
  }, [q])

  // the next two days, fetched once per place and reach (a scrub of the hour asks many times)
  const momentsAt = (p, reach, opts) => {
    const key = `${p.lat},${p.lon}|${reach}`
    if (!moments.current || moments.current.key !== key) {
      const promise = momentsFor(p, reach, opts)
      moments.current = { key, promise }
      promise.catch(() => moments.current?.promise === promise && (moments.current = null))
    }
    return moments.current.promise
  }

  const choose = async (p, reach = design.reach || 'city', k = 0) => {
    setBusy(true)
    setStatus('Fetching the wind, rain and cloud…')
    moments.current = null // a place picked again gets the weather as it is now
    try {
      const m = await momentsAt(p, reach, { onStatus: setStatus })
      update({ place: p, reach, snap: snapAt(m, k), title: p === place ? design.title : '' })
      if (p !== place && lock) lock(true)
      setStatus('')
      setFound([])
      setQ('')
    } catch (e) {
      setStatus(errorWords(e))
    }
    setBusy(false)
  }
  const here = () => {
    if (!navigator.geolocation) return setStatus('This browser can’t tell where you are')
    setStatus('Finding where you are…')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const p = await nameOf(pos.coords.latitude, pos.coords.longitude)
          choose({ ...p, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', here: true }) // you're the print's middle
        } catch (e) {
          setStatus(errorWords(e))
        }
      },
      (e) => setStatus(errorWords(e)),
      { timeout: 12000, maximumAge: 600000 },
    )
  }

  // the hour: 0 is now; the dial runs to two days ahead. A print from earlier shows "then".
  const at = design.snap ? design.snap.at : hourStart()
  const ahead = Math.round((at - hourStart()) / 3600)
  const old = ahead < 0
  const setHour = async (k) => {
    if (!place) return
    const my = ++hourSeq.current
    try {
      const first = !moments.current
      if (first) setStatus('Fetching the next two days…')
      const m = await momentsAt(place, design.reach)
      if (my !== hourSeq.current) return // a later hour came while this one waited
      if (first) setStatus('')
      const target = hourStart() + k * 3600
      const idx = Math.round((target - m.air.hours[0]) / 3600)
      update({ snap: snapAt(m, idx) })
    } catch (e) {
      setStatus(errorWords(e))
    }
  }
  const when = design.snap && place ? momentOf(design.snap.at, place.tz) : null
  const clock = useClock(place && place.tz)

  return (
    <div className="pp-place">
      <div className="pp-place-now">
        <strong>{place ? placeLine(place) : 'Nowhere yet'}</strong>
        {when ? <span>{`${when.day} · ${when.time} ${when.zone}${old ? ` · ${-ahead < 48 ? `${-ahead} h ago` : 'a while ago'}` : ''}`}</span> : null}
      </div>
      <div className="dk-item" {...find}>
        <div className="dk-row pp-search">
          <input
            type="text"
            value={q}
            placeholder="Type a place, like Lisbon"
            spellCheck={false}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && found[0]) choose(found[0])
              if (e.key === 'Escape') setQ('')
            }}
            aria-label="Find a place"
          />
          <button type="button" className="pp-here" onClick={here} disabled={busy} title="Use your location (the browser asks first)">
            My location
          </button>
        </div>
        {findLine ? <p className="dk-line">{findLine}</p> : null}
      </div>
      {found.length ? (
        <div className="pp-found" role="listbox">
          {found.map((p, i) => (
            <button key={`${p.lat},${p.lon},${i}`} type="button" role="option" aria-selected={false} onClick={() => choose(p)} disabled={busy}>
              <span>{p.name}</span>
              <small>{[p.admin, p.country].filter(Boolean).join(', ')}</small>
            </button>
          ))}
        </div>
      ) : null}
      <ReachSlider value={design.reach || 'city'} disabled={!place} onChange={(r) => place && choose(place, r, Math.max(0, ahead))} />
      <Ruler
        id="hour"
        label="Hour"
        value={Math.max(0, Math.min(HOURS - 1, ahead))}
        min={0}
        max={HOURS - 1}
        step={1}
        major={6}
        px={7}
        labelAt={(h) => clock.label(h)}
        format={(v) => (old && v === 0 ? 'Then' : v === 0 ? 'Now' : `${clock.when(v)} · in ${v} h`)}
        onChange={setHour}
        disabled={!place}
      />
      {status ? (
        <div className="pp-status">
          <Note>{status}</Note>
        </div>
      ) : null}
    </div>
  )
}

// the hours ahead as the place's clock: the ruler marks each day and every six hours (its offset is
// read once, now; a change of clocks inside two days is an hour out on the marks, never the print)
function useClock(tz) {
  return useMemo(() => {
    const now = hourStart()
    const parts = (t) => {
      try {
        const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(t * 1000))
        return { h: Number(f.find((x) => x.type === 'hour')?.value ?? 0), day: f.find((x) => x.type === 'weekday')?.value ?? '' }
      } catch {
        return { h: new Date(t * 1000).getUTCHours(), day: '' }
      }
    }
    const h0 = parts(now).h
    const days = Array.from({ length: 4 }, (_, i) => parts(now + (i * 24 + (24 - h0)) * 3600 + 1800).day)
    const at = (k) => {
      const t = h0 + k
      return { hour: ((t % 24) + 24) % 24, day: Math.floor(t / 24) }
    }
    const dayName = (d) => (d === 0 ? parts(now).day : days[d - 1] || '')
    return {
      // the marks: the day's name at midnight, the hour every six
      label: (k) => {
        const { hour, day } = at(k)
        if (hour === 0) return day === 0 ? '' : dayName(day)
        return hour % 6 === 0 ? String(hour).padStart(2, '0') : ''
      },
      when: (k) => {
        const { hour, day } = at(k)
        return `${dayName(day)} ${String(hour).padStart(2, '0')}:00`
      },
    }
  }, [tz])
}

// four stops it snaps to, each named; the print follows a moment after you stop on one (so a drag
// across them fetches only where it lands)
function ReachSlider({ value, onChange, disabled }) {
  const [shown, setShown] = useState(value)
  const timer = useRef(0)
  useEffect(() => setShown(value), [value])
  useEffect(() => () => clearTimeout(timer.current), [])
  const pick = (k) => {
    setShown(k)
    clearTimeout(timer.current)
    if (k !== value) timer.current = setTimeout(() => onChange(k), 260)
  }
  const r = REACHES[shown] || REACHES.city
  return (
    <div className="pp-reach">
      <Steps id="reach" label="Reach" value={shown} options={REACH_KEYS.map((k) => [k, REACHES[k].label])} format={(k) => `${REACHES[k].km * 2} km across`} onChange={pick} disabled={disabled} />
      <Note>{`${r.label}: ${REACH_WORDS[shown]}. The place is the middle.`}</Note>
    </div>
  )
}
