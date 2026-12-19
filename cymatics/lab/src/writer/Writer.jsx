// The Writer (v7, 2026-12-14; the machine v10): records floating in a row over a turntable that writes them and reads
// them (deck.js, scene.js). A blank is first in the row; each take is written onto it frame by frame,
// the plate printed into its strand as it turns, and goes back into the row as a record; play one and
// the turntable reads it while the plate re-performs its sound. The plate is the rig's (the pattern
// open there, read only), live on the machine's screen; it prints in the look you pick here (Salt or one
// of David's looks, starting from the rig's), kept in localStorage, and the machine wears the finish
// picked here (materials.js FINISHES, v11: "explore some color there"), kept with it.
//
// The dock holds the rest, each control's words over it while the pointer is on it (the records' and
// the key's too), and it fades after a few still seconds (as the Wall's):
//   The row, the blank in focus: Record · File… · the Look · the finish · the labs
//   The row, a record in focus: its name and length · Play · Delete · the Look · the finish · the labs
//     (after a delete: Undo)
//   A blank on the turntable: Record · File… · Back · the Look · the finish
// The finish is a row of swatches, the column's colour as it renders: the pointer on one shows it on
// the machine (and says what it is), off them the kept one comes back, a click keeps it.
//   Recording: the time · Stop · Whole machine / Close in · the Look
//   Playing: Play / Pause · the time · Whole machine / Close in · Back
// The pointer: drag the row (or the wheel, or ← →) to move along it; click a record to bring it into
// focus, the one in focus to open it (a blank goes onto the turntable; a record plays). On the
// turntable, the record key records and stops, play plays the seated record (or pauses and plays on),
// eject takes it home; in a take, a scroll or a pinch out shows the whole machine (the waveform rising
// up its tall glass) and one back in returns to the head. Keys: space records onto the blank, plays
// the record in focus or the one on the turntable, stops, plays and pauses; Enter opens the one in
// focus; Esc stops, or takes the record home; Delete deletes the record in focus; ⌘Z brings the last
// one back.
//
// window.__writer (for the headless checks): state(), recState(), record(), recordFile(url, name?),
// stop(), take() (the last, or null), records() (the entries, newest first), open(id?) (the blank if
// none), back(), toggle(), focus() (its entry, null for the blank), go(i), remove(id), undo(), trash(),
// point('key' | 'play' | 'eject' | 'glass' | 'focus' | 'spot') → [x, y] CSS px, recorder, deck, look(key), wake(),
// hint(text), finish(key?) (keeps a finish; → the kept one), view
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ROUTES, getJSON } from '../lab/files.js'
import { PRESETS, normalize } from '../patterns/design.js'
import { LOOK_KEYS, RIG_LOOKS } from '../patterns/look.js'
import { session } from '../patterns/session.js'
import { TAKE, getDeck } from './deck.js'
import { FINISHES, finishOf } from './materials.js'
import { getRecorder } from './recorder.js'
import { ROW, rowPose } from './scene.js'
import { DECK } from './turntable.js'
import { getWriterView } from './WriterView.js'

const KEY = 'cymatics.writer'
const IDLE_MS = 2600 // the dock fades after this long with the pointer still (not while it's on the dock)
const ZOOM_PX = 60 // a scroll (or a pinch) this far in a take moves the camera out to the whole machine or back in
// a scratch run (the headless checks) starts from the rig's look and keeps nothing
const SCRATCH = typeof location !== 'undefined' && new URLSearchParams(location.search).has('scratch')
const PLAYING = ['playing', 'paused', 'ended']
const DRAG_PX = 6 // a press that moves less than this is a click

const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const length = (t) => clock(Math.round(t || 0))

const HINTS = {
  record: 'Records what the mic hears onto the blank (or press space). Each new figure is burned into its strand as the record turns; stop, and it goes back into the row.',
  file: 'Plays a sound file once, out loud, writing its figures onto the blank as it plays. It stops by itself at the end.',
  stop: 'Stops recording (or press space). The record goes back into the row, written.',
  blank: 'A blank record. Click to put it on the turntable, or press Record.',
  blankFocus: 'Click to put it on the turntable (or press space to record onto it).',
  disc: (e, focused) => `“${e.name || 'Untitled'}”, ${length(e.duration)}. ${focused ? 'Click to play it (or press space).' : 'Click to bring it forward.'}`,
  play: 'Plays this record (or press space): the turntable reads its strand, and the plate plays its sound again, live.',
  pause: 'Pauses the record (or press space).',
  playOn: 'Plays the record on from here (or press space).',
  delete: 'Deletes this record (or press Delete). You can bring it back for 10 seconds (⌘Z).',
  undo: 'Brings the record back (or press ⌘Z).',
  back: 'Takes the record back to the row (or press Esc).',
  key: 'Records onto the blank on the turntable (or press space).',
  keyStop: 'Stops recording (or press space).',
  playKey: 'Plays the record on the turntable (or press space).',
  pauseKey: 'Pauses the record (or press space).',
  ejectKey: 'Takes the record back to the row (or press Esc).',
  wide: 'Shows the whole machine: the sound rising up its tall glass (or scroll out).',
  closeIn: 'Back in at the head, where each frame is printed (or scroll in).',
  patterns: 'The Pattern Rig, where you choose how sound becomes a figure. The Writer writes what’s open there.',
  looks: 'The Look Lab: the figure drawn grain by grain as glitter, paint or glass.',
  wall: 'The Wall: the rig’s plate across the whole screen.',
  gallery: 'The photographs you took in the Pattern Rig, to look at as salt, sand, ink or a cyanotype.',
}

function saved() {
  if (SCRATCH) return {}
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}
  } catch {
    return {}
  }
}
function savedLook() {
  const k = saved().look
  return LOOK_KEYS.includes(k) ? k : null
}
const savedFinish = () => finishOf(saved().finish).key

const subscribe = (fn) => session.subscribe(fn)
const useSession = () => useSyncExternalStore(subscribe, () => session.version)
const subscribeDeck = (fn) => getDeck().subscribe(fn)

export default function Writer() {
  useSession()
  const rec = getRecorder()
  const deck = getDeck()
  useSyncExternalStore(rec.subscribe, () => rec.version)
  useSyncExternalStore(subscribeDeck, () => deck.version)
  const host = useRef(null)
  const timeRef = useRef(null) // the running time in the dock (written each frame, not rendered)
  const over = useRef(false)
  const wakeRef = useRef(() => {})
  const fileInput = useRef(null)
  const [rigPattern, setRigPattern] = useState(undefined) // undefined until the rig's state is read
  const [look, setLook] = useState(null)
  const [finish, setFinish] = useState(savedFinish) // the machine's finish, kept
  const [preview, setPreview] = useState(null) // the one under the pointer, shown on the machine
  const finishRef = useRef(finish)
  finishRef.current = finish
  const [hint, setHint] = useState(null)
  const [awake, setAwake] = useState(true)
  const [focusV, setFocusV] = useState(0) // the row's focus, as the dock shows it

  useEffect(() => {
    getJSON(ROUTES.state)
      .then((s) => setRigPattern(s?.current && Object.keys(s.current).length ? normalize(s.current) : null))
      .catch(() => setRigPattern(null))
  }, [])
  const base = useMemo(() => rigPattern ?? normalize(PRESETS[0].design), [rigPattern])
  useEffect(() => {
    if (rigPattern === undefined || look) return
    setLook(savedLook() ?? (LOOK_KEYS.includes(base.look) ? base.look : 'salt'))
  }, [rigPattern, base, look])
  useEffect(() => {
    if (look && !SCRATCH) localStorage.setItem(KEY, JSON.stringify({ ...saved(), look, finish }))
  }, [look, finish])
  const design = useMemo(() => (look ? { ...base, look } : null), [base, look])
  useEffect(() => {
    if (design) session.setDesign(design)
  }, [design])

  useEffect(() => {
    const v = getWriterView()
    const sc = v.scene
    v.attach(host.current)
    const h = host.current
    let pointer = null // where the pointer last was over the canvas (things move under a still one)
    let hovered = ''
    let press = null // { x, y, t, last, lastT, dragging }
    let wheelT = 0
    let shownFocus = -1
    const showTime = () => {
      const el = timeRef.current
      if (!el) return
      const text = clock(deck.screen().time)
      if (el.textContent !== text) el.textContent = text
    }
    // how far apart two records in the row are on the page (CSS px)
    const pxPerRecord = () => {
      const a = rowPose(0)
      const b = rowPose(1)
      const [x0] = sc.project([a.x, a.y, a.z])
      const [x1] = sc.project([b.x, b.y, b.z])
      return Math.max(40, Math.abs(x1 - x0))
    }
    // the audio device opens in the first quiet moment after the page is touched: Chrome lets sound
    // start once it has been, and opening the device holds the page for about a third of a second, so
    // never mid-move (deck.sound() opens it before anything moves if Record or Play comes first)
    let quietSince = performance.now()
    let warmed = false
    const warmAudio = () => {
      const t = performance.now()
      if (deck.state !== 'row' || deck.row.vel !== 0 || press) quietSince = t
      else if (!warmed && t - quietSince > 1500 && session.design && navigator.userActivation?.hasBeenActive) {
        warmed = true
        session.prepare().catch(() => {})
      }
    }
    v.onTick = () => {
      deck.tick()
      if (!warmed) warmAudio()
      showTime()
      const f = deck.row.focus
      if (f !== shownFocus) {
        shownFocus = f
        setFocusV(f)
      }
      if (pointer && !press?.dragging) hoverAt(pointer)
    }
    const whatAt = (e) => {
      const hit = sc.pick(e.clientX, e.clientY)
      if (!hit) return null
      if (hit.kind === 'record') {
        const it = deck.items.find((x) => x.record === hit.record)
        if (!it || it === deck.deckItem) return null
        return { kind: 'disc', it, i: deck.items.indexOf(it) }
      }
      return hit
    }
    const keyActs = () => (deck.state === 'ready' && !deck.deckItem?.entry) || deck.state === 'recording'
    const playActs = () => (deck.state === 'ready' && !!deck.deckItem?.entry) || PLAYING.includes(deck.state)
    const ejectActs = () => deck.state === 'ready' || PLAYING.includes(deck.state)
    const acts = (w) => (w.kind === 'disc' ? deck.state === 'row' : w.kind === 'key' ? keyActs() : w.kind === 'play' ? playActs() : w.kind === 'eject' ? ejectActs() : false)
    const hoverAt = (e) => {
      const w = whatAt(e)
      const focused = w?.kind === 'disc' && w.i === deck.row.focus
      const id = w ? (w.kind === 'disc' ? `disc:${w.i}:${focused}` : `${w.kind}:${deck.state}`) : ''
      if (id === hovered) return
      hovered = id
      h.style.cursor = w && acts(w) ? 'pointer' : deck.state === 'row' ? 'grab' : ''
      if (!w) return setHint(null)
      if (w.kind === 'disc') setHint(w.it.entry ? HINTS.disc(w.it.entry, focused) : focused ? HINTS.blankFocus : HINTS.blank)
      else if (w.kind === 'key') setHint(keyActs() ? (deck.state === 'recording' ? HINTS.keyStop : HINTS.key) : null)
      else if (w.kind === 'play') setHint(playActs() ? (deck.state === 'playing' ? HINTS.pauseKey : HINTS.playKey) : null)
      else if (w.kind === 'eject') setHint(ejectActs() ? HINTS.ejectKey : null)
      else setHint(null)
    }
    const onMove = (e) => {
      pointer = { clientX: e.clientX, clientY: e.clientY }
      if (press && deck.state === 'row') {
        const dx = e.clientX - press.x
        if (!press.dragging && Math.abs(dx) > DRAG_PX) {
          press.dragging = true
          h.style.cursor = 'grabbing'
          setHint(null)
        }
        if (press.dragging) {
          const t = performance.now() / 1000
          deck.dragRow(-(e.clientX - press.last) / pxPerRecord(), t - press.lastT)
          press.last = e.clientX
          press.lastT = t
        }
        return
      }
      hoverAt(e)
    }
    const onLeave = () => {
      pointer = null
    }
    const onDown = (e) => {
      if (e.button !== 0) return
      const t = performance.now() / 1000
      press = { x: e.clientX, y: e.clientY, t, last: e.clientX, lastT: t, dragging: false }
      try {
        h.setPointerCapture(e.pointerId) // the drag goes on off the canvas
      } catch {
        // (a synthetic pointer has none)
      }
    }
    const onUp = (e) => {
      if (h.hasPointerCapture?.(e.pointerId)) h.releasePointerCapture(e.pointerId)
      const p = press
      press = null
      if (!p) return
      if (p.dragging) {
        deck.releaseRow()
        h.style.cursor = 'grab'
        return
      }
      const w = whatAt(e)
      if (!w) return
      if (w.kind === 'disc' && deck.state === 'row') {
        hovered = ''
        setHint(null)
        if (w.i === deck.row.focus) deck.open(w.it)
        else deck.row.go(w.i)
      } else if (w.kind === 'key' && keyActs()) {
        sc.turntable.press('key', performance.now() / 1000)
        if (deck.state === 'recording') {
          if (rec.state === 'recording') deck.stop()
        } else deck.record({ source: 'mic' })
        hovered = ''
        setHint(null)
      } else if (w.kind === 'play' && playActs()) {
        sc.turntable.press('play', performance.now() / 1000)
        if (deck.state === 'ready') deck.play(deck.deckItem)
        else deck.toggle()
        hovered = ''
      } else if (w.kind === 'eject' && ejectActs()) {
        sc.turntable.press('eject', performance.now() / 1000)
        deck.back()
        hovered = ''
        setHint(null)
      }
    }
    let zoom = 0 // a scroll's (or a pinch's) travel, in a take: out to the whole machine, or back in
    let zoomT = 0
    const onWheel = (e) => {
      if (TAKE.includes(deck.state)) {
        e.preventDefault()
        const t = performance.now()
        if (t - zoomT > 400) zoom = 0 // a new gesture
        zoomT = t
        zoom += e.deltaY
        if (Math.abs(zoom) >= ZOOM_PX) {
          deck.frame(zoom > 0 ? 'deck' : 'close')
          zoom = 0
        }
        return
      }
      if (deck.state !== 'row') return
      e.preventDefault()
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      const t = performance.now() / 1000
      deck.dragRow(d / pxPerRecord() / 1.6, Math.max(1 / 120, t - (wheelT || t - 1 / 60)))
      wheelT = t
      clearTimeout(onWheel.idle)
      onWheel.idle = setTimeout(() => {
        wheelT = 0
        deck.releaseRow()
      }, 120)
    }
    h.addEventListener('pointermove', onMove)
    h.addEventListener('pointerdown', onDown)
    h.addEventListener('pointerup', onUp)
    h.addEventListener('pointercancel', onUp)
    h.addEventListener('pointerleave', onLeave)
    h.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      v.onTick = null
      h.removeEventListener('pointermove', onMove)
      h.removeEventListener('pointerdown', onDown)
      h.removeEventListener('pointerup', onUp)
      h.removeEventListener('pointercancel', onUp)
      h.removeEventListener('pointerleave', onLeave)
      h.removeEventListener('wheel', onWheel)
      v.detach(h)
    }
  }, [rec, deck])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.code === 'KeyZ') {
        if (deck.trash) {
          e.preventDefault()
          deck.undo()
        }
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const st = deck.state
      if (e.code === 'Escape') {
        if (st === 'recording' && rec.state === 'recording') deck.stop()
        else if (st === 'ready' || PLAYING.includes(st)) deck.back()
        return
      }
      if (e.target?.closest?.('button, a, input, select, textarea')) return
      if (st === 'row' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault()
        deck.row.nudge(e.code === 'ArrowLeft' ? -1 : 1)
        return
      }
      if (st === 'row' && e.code === 'Enter') {
        e.preventDefault()
        deck.open(deck.focused)
        return
      }
      if ((e.code === 'Backspace' || e.code === 'Delete') && st === 'row' && deck.focused?.entry) {
        e.preventDefault()
        deck.remove(deck.focused)
        return
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        if (st === 'row') {
          if (deck.focused?.entry) deck.play(deck.focused)
          else deck.record({ source: 'mic' })
        } else if (st === 'ready') {
          if (deck.deckItem?.entry) deck.play(deck.deckItem)
          else deck.record({ source: 'mic' })
        }
        else if (st === 'recording' && rec.state === 'recording') deck.stop()
        else if (PLAYING.includes(st)) deck.toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rec, deck])

  useEffect(() => {
    let t = 0
    const wake = () => {
      setAwake(true)
      clearTimeout(t)
      t = setTimeout(() => !over.current && setAwake(false), IDLE_MS)
    }
    wakeRef.current = wake
    wake()
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel']
    for (const e of events) window.addEventListener(e, wake, { passive: true })
    const v = getWriterView()
    const point = (what) => {
      const sc = v.scene
      const T = sc.turntable
      if (what === 'key' || what === 'play' || what === 'eject') {
        const K = DECK[what]
        return sc.project([K.x, K.y, K.z])
      }
      if (what === 'glass') {
        const r = sc.glassRect()
        return [r.x + r.width / 2, r.y + r.height / 2]
      }
      if (what === 'spot') return sc.project(T.spot)
      if (what === 'focus') {
        const p = rowPose(0)
        return sc.project([p.x, p.y, p.z])
      }
      return null
    }
    const entryById = (id) => deck.items.find((x) => x.entry?.id === id)
    window.__writer = {
      state: () => deck.state,
      recState: () => rec.state,
      record: () => deck.record({ source: 'mic' }),
      recordFile: async (url, name) => {
        const blob = await (await fetch(url)).blob()
        const file = new File([blob], name || decodeURIComponent(url.split('/').pop() || 'Sound'), { type: blob.type })
        return deck.record({ source: 'file', file })
      },
      stop: () => deck.stop(),
      take: () => rec.take,
      records: () => deck.items.filter((x) => x.entry).map((x) => x.entry),
      open: (id) => deck.open(id ? entryById(id) : deck.items[0]),
      back: () => deck.back(),
      toggle: () => deck.toggle(),
      focus: () => deck.focused?.entry ?? null,
      go: (i) => deck.row.go(i),
      remove: (id) => deck.remove(entryById(id)),
      undo: () => deck.undo(),
      trash: () => deck.trash?.entry ?? null,
      point,
      recorder: rec,
      deck,
      look: (k) => LOOK_KEYS.includes(k) && setLook(k),
      finish: (k) => {
        if (k !== undefined) {
          finishRef.current = finishOf(k).key
          setFinish(finishRef.current)
        }
        return finishRef.current
      },
      wake,
      hint: setHint,
      view: v,
      row: ROW,
    }
    return () => {
      clearTimeout(t)
      for (const e of events) window.removeEventListener(e, wake)
    }
  }, [rec, deck])

  const s = session
  const explain = (text) => ({
    onPointerEnter: () => setHint(text),
    onPointerLeave: () => setHint(null),
    onFocus: () => setHint(text),
    onBlur: () => setHint(null),
  })
  const st = deck.state
  const inRow = st === 'row'
  const focused = inRow ? (deck.items[focusV] ?? null) : null
  const blankOn = st === 'ready' && deck.deckItem && !deck.deckItem.entry
  // the finish on the machine: the one under the pointer while the swatches are there, else the kept one
  const finishesShown = inRow || !!blankOn
  const shownFinish = finishesShown && preview ? preview : finish
  useEffect(() => {
    getWriterView().scene.turntable.setFinish(shownFinish)
  }, [shownFinish])
  // the swatches gone from under the pointer (the dock changed under it, say Enter or space): its preview
  // and its words go with them
  useEffect(() => {
    if (finishesShown || !preview) return
    setPreview(null)
    setHint(null)
  }, [finishesShown, preview])
  const playing = PLAYING.includes(st)
  const trash = inRow ? deck.trash : null
  const err = deck.error || s.error
  const words = hint || err
  const controls = inRow || blankOn || st === 'recording' || playing
  const onFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // the same file again is a new take
    if (file) deck.record({ source: 'file', file })
  }
  const lookRow = (
    <div className="x-segmented small writer-fixed" role="radiogroup" aria-label="Look">
      {RIG_LOOKS.map((l) => (
        <button key={l.key} type="button" role="radio" aria-checked={look === l.key} className={look === l.key ? 'on' : ''} onClick={() => setLook(l.key)} {...explain(`Writes in ${l.label}. ${l.line}`)}>
          {l.label}
        </button>
      ))}
    </div>
  )
  // the machine's finishes: the pointer on a swatch shows it on the machine and says what it is
  const showFinish = (k) => {
    setPreview(k)
    setHint(k ? `${finishOf(k).label}. ${finishOf(k).line}` : null)
  }
  const finishRow = (
    <div className="writer-swatches" role="radiogroup" aria-label="Finish" onPointerLeave={() => showFinish(null)}>
      {FINISHES.map((f) => (
        <button
          key={f.key}
          type="button"
          role="radio"
          aria-checked={finish === f.key}
          aria-label={f.label}
          className={finish === f.key ? 'writer-swatch on' : 'writer-swatch'}
          style={{ '--swatch': f.swatch }}
          onClick={() => setFinish(f.key)}
          onPointerEnter={() => showFinish(f.key)}
          onFocus={() => showFinish(f.key)}
          onBlur={() => showFinish(null)}
        />
      ))}
    </div>
  )
  const recordButtons = (
    <>
      <button type="button" className="writer-btn writer-play" onClick={() => deck.record({ source: 'mic' })} {...explain(HINTS.record)}>
        Record
      </button>
      <button type="button" className="writer-btn" onClick={() => fileInput.current?.click()} {...explain(HINTS.file)}>
        File…
      </button>
    </>
  )

  // in a take: out to the whole machine (the waveform on its tall glass), or back in at the head
  const wide = deck.framing === 'deck'
  const viewButton = TAKE.includes(st) ? (
    <button type="button" className="writer-btn" onClick={() => deck.frame(wide ? 'close' : 'deck')} {...explain(wide ? HINTS.closeIn : HINTS.wide)}>
      {wide ? 'Close in' : 'Whole machine'}
    </button>
  ) : null

  return (
    <div className={awake ? 'writer' : 'writer asleep'}>
      <div className="writer-canvas" ref={host} />
      {s.loading && !s.loaded ? <p className="writer-note">Finding the plate’s modes…</p> : null}
      <section
        className={`writer-dock${awake ? '' : ' asleep'}${controls ? '' : ' empty'}`}
        aria-label="The Writer"
        onMouseDown={(e) => e.preventDefault()} // a click acts, but leaves the keys with the page
        onPointerEnter={() => (over.current = true)}
        onPointerLeave={() => {
          over.current = false
          wakeRef.current()
        }}
      >
        {words ? <p className={hint ? 'writer-hint' : 'writer-hint writer-error'}>{words}</p> : null}
        <input ref={fileInput} type="file" accept="audio/*" hidden onChange={onFile} />
        {inRow && focused && !focused.entry ? recordButtons : null}
        {inRow && focused?.entry ? (
          <>
            <span className="writer-picked">
              {focused.entry.name || 'Untitled'}
              <span className="of">{length(focused.entry.duration)}</span>
            </span>
            <button type="button" className="writer-btn writer-play" onClick={() => deck.play(focused)} {...explain(HINTS.play)}>
              Play
            </button>
            <button type="button" className="writer-btn" onClick={() => deck.remove(focused)} {...explain(HINTS.delete)}>
              Delete
            </button>
          </>
        ) : null}
        {trash ? (
          <>
            <span className="writer-picked">Deleted “{trash.entry.name || 'Untitled'}”</span>
            <button type="button" className="writer-btn" onClick={() => deck.undo()} {...explain(HINTS.undo)}>
              Undo
            </button>
          </>
        ) : null}
        {blankOn ? (
          <>
            {recordButtons}
            <button type="button" className="writer-btn" onClick={() => deck.back()} {...explain(HINTS.back)}>
              Back
            </button>
          </>
        ) : null}
        {st === 'recording' ? (
          <>
            <span className="writer-time" aria-label="Recorded">
              <span className="writer-rec" aria-hidden />
              <span ref={timeRef} />
            </span>
            <button type="button" className="writer-btn" onClick={() => rec.state === 'recording' && deck.stop()} {...explain(HINTS.stop)}>
              Stop
            </button>
            {viewButton}
          </>
        ) : null}
        {playing ? (
          <>
            <button type="button" className="writer-btn writer-play" onClick={() => deck.toggle()} {...explain(st === 'playing' ? HINTS.pause : HINTS.playOn)}>
              {st === 'playing' ? 'Pause' : 'Play'}
            </button>
            <span className="writer-time">
              <span ref={timeRef} />
              <span className="of">/ {length(deck.deckItem?.entry?.duration)}</span>
            </span>
            {viewButton}
            <button type="button" className="writer-btn" onClick={() => deck.back()} {...explain(HINTS.back)}>
              Back
            </button>
          </>
        ) : null}
        {inRow || blankOn || st === 'recording' ? lookRow : null}
        {inRow || blankOn ? finishRow : null}
        {inRow ? (
          <nav className="x-siblings writer-nav" aria-label="Labs">
            <a href={`rig.html${location.search}`} {...explain(HINTS.patterns)}>
              Patterns
            </a>
            <a href={`index.html${location.search}`} {...explain(HINTS.looks)}>
              Looks
            </a>
            <a href={`wall.html${location.search}`} {...explain(HINTS.wall)}>
              Wall
            </a>
            <a href={`gallery.html${location.search}`} {...explain(HINTS.gallery)}>
              Gallery
            </a>
            <a href={`writer.html${location.search}`} className="on" aria-current="page">
              Writer
            </a>
          </nav>
        ) : null}
      </section>
    </div>
  )
}
