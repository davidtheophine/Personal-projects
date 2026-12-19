// The Gallery: the visitor's photographs, kept in this browser (store.js). It grows out of the
// Gallery key and closes back into it; browser back closes it (#gallery), and so does Esc.
//
//   a contact sheet of justified rows (two columns on phones): each photograph as it was taken, unless
//   a conversion is picked;
//   the conversions as a strip of tiles, each the newest photograph in it (show, don't list): Salt,
//   Sand, Ink (the etching) and Cyanotype. Pick one and every photograph is shown in it; pick it again,
//   or Original, and they're as taken again. The prints are made from the photograph's mask in a
//   worker (gallery/printer.js, prints.js), the rest are the kept JPEGs;
//   Delete on a tile (on hover, always on touch) or in the viewer, with a 10 s Undo (the files are
//   only purged once the Undo runs out);
//   the viewer: ←/→ and swipe, the picture whole and centred, the song it was taken to, Download,
//   Share on phones (the file is ready before the tap, as iOS asks) and Delete.
//
//   <Gallery open onClose />      at the page's root
//   <GalleryThumb />              the newest photograph, small, for the Gallery key's face (or nothing)
//
// For the checks: window.__gallery { items(), view(i), back(), treatment(key | 'taken'), remove(i?), undo(),
// state() }
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { familyByKey } from '../gallery/families.js'
import { printUrl, setPrintWorkers } from '../gallery/printer.js'
import { capture } from './capture.js'
import { store } from './store.js'
import './gallery.css'

export const TREATMENTS = [
  { key: 'taken', label: 'Original', line: 'As you took them. Pick one to see every photograph converted.' },
  { key: 'salt', label: 'Salt', line: familyByKey('salt')?.line ?? 'White salt on the black steel plate.' },
  { key: 'sand', label: 'Sand', line: familyByKey('sand')?.line ?? 'The same grains as beach sand.' },
  { key: 'ink.line', label: 'Ink', line: 'Clean ink: the heavy salt as solid black shapes and every thread a fine pen line, on white paper.' },
  { key: 'ink.outline', label: 'Outline', line: 'The shapes drawn round with a fine pen, hollow, and the threads between them.' },
  { key: 'ink.tattoo', label: 'Tattoo', line: 'The figure in hard black tattoo ink on light skin: bold and solid, with no shading.' },
  { key: 'cyanotype', label: 'Cyanotype', line: familyByKey('cyanotype')?.line ?? 'A sun print in Prussian blue.' },
]
const ORIGINAL = 'taken'
const CONVERSIONS = TREATMENTS.filter((t) => t.key !== ORIGINAL)
const STORED = new Set([ORIGINAL, 'salt', 'sand'])
const PICK_KEY = 'cymatics.site.gallery'
const UNDO_MS = 10000
const EMPTY = 'Photographs you take land here. Press Photo while the plate is moving.'

const isPhone = () => window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 640
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const T = (ms) => ms * (window.__capture?.slow || 1) // (the checks slow it down)
const token = (name, fallback) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) setPrintWorkers(1)

// --- the pictures: object URLs, small ones kept, the last few big ones ----------------------------
const urls = new Map() // key → Promise<url>
const bigOrder = []
const BIG_KEPT = 6
function storedUrl(id, file, big) {
  const key = `${id}:${file}`
  if (urls.has(key)) return urls.get(key)
  const p = store.file(id, file).then((b) => (b ? URL.createObjectURL(b) : null))
  urls.set(key, p)
  p.catch(() => urls.delete(key))
  if (big) {
    bigOrder.push(key)
    while (bigOrder.length > BIG_KEPT) {
      const old = bigOrder.shift()
      urls.get(old)?.then((u) => u && URL.revokeObjectURL(u), () => {})
      urls.delete(old)
    }
  }
  return p
}
const masksOf = (p) => ({ big: () => store.file(p.id, 'mask.png'), small: () => store.file(p.id, 'mask-s.png') })

/** One photograph in one treatment, as an object URL: 'small' for the grid, 'big' for the viewer. */
export function pictureUrl(p, t, size = 'small') {
  if (!p) return Promise.resolve(null)
  if (STORED.has(t)) {
    const name = t === 'taken' ? p.taken || 'salt' : t
    return storedUrl(p.id, `${name}${size === 'big' ? '' : '-s'}.jpg`, size === 'big')
  }
  return printUrl({ id: p.id, masks: masksOf(p) }, t, size)
}
const extOf = (t) => (STORED.has(t) ? 'jpg' : 'png')

function forget(id) {
  for (const [k, v] of urls) if (k.startsWith(`${id}:`)) {
    v.then((u) => u && URL.revokeObjectURL(u), () => {})
    urls.delete(k)
  }
}

function usePicture(p, t, size) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let live = true
    setUrl(null)
    if (p) pictureUrl(p, t, size).then((u) => live && setUrl(u), () => {})
    return () => {
      live = false
    }
  }, [p?.id, t, size])
  return url
}

const when = (iso) => {
  try {
    return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  } catch {
    return ''
  }
}
const stamp = (iso) => {
  const d = new Date(iso)
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`
}
const fileName = (p, t) => `cymatics-${stamp(p.takenAt)}-${TREATMENTS.find((x) => x.key === t)?.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'photo'}.${extOf(t)}`
const heardLine = (p) => (p.song ? `${p.song.title} · ${p.song.artist}` : p.heard === 'mic' ? 'To your microphone' : '')

function loadPick() {
  try {
    let k = localStorage.getItem(PICK_KEY)
    if (k === 'ink.etching') k = 'ink.line' // the Ink before the clean ones (2026-12-17)
    if (TREATMENTS.some((t) => t.key === k)) return k
  } catch {}
  return ORIGINAL
}

// --- the Gallery key's face ------------------------------------------------------------------------
const useCapture = () => useSyncExternalStore(capture.subscribe, capture.get)

export function GalleryThumb({ className = '' }) {
  const { face } = useCapture()
  if (!face) return null
  return (
    <span className={`gallery-thumb ${className}`} data-gallery-thumb="">
      <img src={face} alt="" draggable={false} />
    </span>
  )
}

// --- pieces ------------------------------------------------------------------------------------------
function Chevron({ left }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={left ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// the conversions; the picked one again (or Original) is the photograph as taken
function Strip({ p, value, onPick, onHint, small = false }) {
  const pick = (k) => onPick(k === value ? ORIGINAL : k)
  return (
    <div className={`gl-strip${small ? ' gl-strip-small' : ''}`} role="group" aria-label="Convert the photographs">
      {CONVERSIONS.map((t) => (
        <StripTile key={t.key} p={p} t={t} on={value === t.key} onPick={pick} onHint={onHint} />
      ))}
    </div>
  )
}

// the line under the strip: what the picked one is (or the one under the pointer), and the way back
function StripLine({ value, hint, onPick }) {
  const t = hint ?? TREATMENTS.find((x) => x.key === value)
  return (
    <p className="gl-hint">
      {t?.line}
      {value !== ORIGINAL ? (
        <>
          {' '}
          <button type="button" className="gl-original" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(ORIGINAL)}>
            Show the originals
          </button>
        </>
      ) : null}
    </p>
  )
}

function StripTile({ p, t, on, onPick, onHint }) {
  const url = usePicture(p, t.key, 'small')
  return (
    <button
      type="button"
      aria-pressed={on}
      className="gl-treat"
      title={t.line}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPick(t.key)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHint?.(t)}
      onPointerLeave={() => onHint?.(null)}
    >
      <span className={`gl-treat-pic gl-on-${t.key.split('.')[0]}`}>{url ? <img src={url} alt="" draggable={false} /> : null}</span>
      <span className="gl-treat-name">{t.label}</span>
    </button>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <path d="M4.5 6h11M8 6V4.6c0-.5.4-.9.9-.9h2.2c.5 0 .9.4.9.9V6M6 6l.7 9.4c.1.8.7 1.4 1.5 1.4h3.6c.8 0 1.4-.6 1.5-1.4L14 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Tile({ p, t, onOpen, onDelete }) {
  const url = usePicture(p, t, 'small')
  const a = p.w && p.h ? p.w / p.h : 1
  return (
    <figure className="gl-tile" style={{ '--a': a }}>
      <div className="gl-shot-wrap">
        <button type="button" className={`gl-shot gl-on-${t.split('.')[0]}`} data-photo={p.id} onClick={onOpen} aria-label={`Open the photograph from ${when(p.takenAt)}`}>
          {url ? <img src={url} alt="" draggable={false} decoding="async" /> : null}
        </button>
        <button type="button" className="gl-tile-delete" onClick={onDelete} aria-label={`Delete the photograph from ${when(p.takenAt)}`} title="Delete (you can undo it for 10 seconds)">
          <TrashIcon />
        </button>
      </div>
      <figcaption>
        <time dateTime={p.takenAt}>{when(p.takenAt)}</time>
        {heardLine(p) ? <span className="gl-cap-song">{heardLine(p)}</span> : null}
      </figcaption>
    </figure>
  )
}

function Song({ p }) {
  if (!p.song)
    return (
      <div className="gl-song gl-song-bare">
        <div className="gl-song-words">
          <span className="gl-song-title">{p.heard === 'mic' ? 'Taken to your microphone' : 'Taken in silence'}</span>
          <span className="gl-song-artist">{p.heard === 'mic' ? 'The room’s sound, as the plate heard it' : 'The plate ringing on its own'}</span>
        </div>
      </div>
    )
  const art = p.song.art ? p.song.art.replace(/\/\d+x\d+bb\./, '/200x200bb.') : ''
  const body = (
    <>
      <span className="gl-song-art">{art ? <img src={art} alt="" draggable={false} /> : null}</span>
      <span className="gl-song-words">
        <span className="gl-song-title">{p.song.title}</span>
        <span className="gl-song-artist">{p.song.artist}</span>
      </span>
    </>
  )
  return p.song.link ? (
    <a className="gl-song" href={p.song.link} target="_blank" rel="noreferrer" title="Listen on Apple Music">
      {body}
    </a>
  ) : (
    <div className="gl-song">{body}</div>
  )
}

function Undo({ onUndo, inline = false }) {
  return (
    <div className={`gl-undo${inline ? ' gl-undo-inline' : ''}`} role="status">
      <span>Photograph deleted</span>
      <button type="button" onClick={onUndo}>
        Undo
      </button>
    </div>
  )
}

function Viewer({ p, dir, index, total, t, onTreat, onStep, onDelete, undo }) {
  const small = usePicture(p, t, 'small')
  const big = usePicture(p, t, 'big')
  const [shareFile, setShareFile] = useState(null)
  const phone = isPhone()
  const canShare = phone && typeof navigator !== 'undefined' && !!navigator.canShare
  const drag = useRef(null)
  const img = useRef(null)
  const [hint, setHint] = useState(null)

  // Share needs the file before the tap (iOS keeps the gesture only that long)
  useEffect(() => {
    setShareFile(null)
    if (!canShare || !big) return
    let live = true
    fetch(big)
      .then((r) => r.blob())
      .then((b) => {
        const f = new File([b], fileName(p, t), { type: b.type || (extOf(t) === 'png' ? 'image/png' : 'image/jpeg') })
        if (live && navigator.canShare({ files: [f] })) setShareFile(f)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [big, canShare])

  const download = () => {
    const u = big || small
    if (!u) return
    const a = document.createElement('a')
    a.href = u
    a.download = fileName(p, t)
    document.body.append(a)
    a.click()
    a.remove()
  }
  const share = () => {
    if (!shareFile) return
    navigator.share({ files: [shareFile], title: 'Cymatics' }).catch(() => {})
  }

  // swipe: the picture follows the finger, and a flick or half a picture steps
  const onDown = (e) => {
    if (e.button > 0) return
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, dx: 0 }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.dx = e.clientX - d.x
    const edge = (d.dx > 0 && index === 0) || (d.dx < 0 && index === total - 1)
    if (img.current) img.current.style.transform = `translateX(${edge ? d.dx * 0.25 : d.dx}px)`
  }
  const onUp = (e) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const dt = Math.max(1, performance.now() - d.t)
    const w = e.currentTarget.getBoundingClientRect().width
    const go = Math.abs(d.dx) > w * 0.25 || (Math.abs(d.dx) > 30 && Math.abs(d.dx) / dt > 0.5)
    const el = img.current
    if (el) {
      el.style.transition = 'transform 260ms cubic-bezier(0.23, 1, 0.32, 1)'
      el.style.transform = ''
      setTimeout(() => el && (el.style.transition = ''), 280)
    }
    if (go) onStep(d.dx < 0 ? 1 : -1)
  }

  const a = p.w && p.h ? p.w / p.h : 1
  return (
    <section className="gl-view" style={{ '--a': a }} aria-label={`The photograph from ${when(p.takenAt)}`}>
      <div className="gl-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className={`gl-big-wrap gl-on-${t.split('.')[0]}`} ref={img} style={{ '--from': dir }}>
          {small || big ? <img key={`${p.id}:${t}`} className="gl-big" src={big || small} alt="" draggable={false} style={{ backgroundImage: small && big ? `url(${small})` : undefined }} /> : null}
        </div>
        <button type="button" className="gl-arrow gl-newer" disabled={index <= 0} onClick={() => onStep(-1)} aria-label="Newer" title="Newer (←)">
          <Chevron left />
        </button>
        <button type="button" className="gl-arrow gl-older" disabled={index >= total - 1} onClick={() => onStep(1)} aria-label="Older" title="Older (→)">
          <Chevron />
        </button>
      </div>
      <aside className="gl-side">
        <Song p={p} />
        <p className="gl-when">
          <time dateTime={p.takenAt}>{when(p.takenAt)}</time>
          <span>
            {index + 1} of {total}
          </span>
        </p>
        <div className="gl-actions">
          {undo}
          <button type="button" className="small-key gl-key" onClick={download} disabled={!big && !small} title="Save this picture">
            <span>{big ? 'Download' : 'Printing…'}</span>
          </button>
          {canShare ? (
            <button type="button" className="small-key gl-key" onClick={share} disabled={!shareFile} title="Share this picture">
              <span>Share</span>
            </button>
          ) : null}
          <button type="button" className="small-key gl-key gl-delete" onClick={onDelete} title="Delete this photograph (you can undo it for 10 seconds)">
            <TrashIcon />
            <span>Delete</span>
          </button>
        </div>
        <div className="gl-side-strip">
          <Strip p={p} value={t} onPick={onTreat} onHint={setHint} small />
          <StripLine value={t} hint={hint} onPick={onTreat} />
        </div>
      </aside>
    </section>
  )
}

// --- the Gallery ------------------------------------------------------------------------------------
export default function Gallery({ open, onClose }) {
  const [mounted, setMounted] = useState(open)
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState(loadPick)
  const [openId, setOpenId] = useState(null)
  const [hint, setHint] = useState(null)
  const [undo, setUndo] = useState(null) // { entry, timer }
  const sheet = useRef(null)
  const panel = useRef(null)
  const body = useRef(null)
  const pushed = useRef(false)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const cap = useCapture()

  const load = useCallback(async () => {
    try {
      const list = await store.list()
      setItems(list)
      setError('')
    } catch (e) {
      setItems([])
      setError(String(e?.message || e))
    }
  }, [])

  useEffect(() => {
    if (open) setMounted(true)
  }, [open])
  useEffect(() => {
    if (mounted) load()
  }, [mounted, cap.last?.id, cap.count])
  useEffect(() => {
    try {
      localStorage.setItem(PICK_KEY, pick)
    } catch {}
  }, [pick])
  // a strip that goes away under the pointer never hears it leave
  useEffect(() => setHint(null), [openId, mounted])

  // grow out of the Gallery key, and close back into it
  const keyRect = () => document.querySelector('.gallery-key')?.getBoundingClientRect()
  const insetOf = (r) => `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 9px)`
  // the panel is lit like the key while it's small, and becomes the page's grey as it opens; it casts a
  // soft shadow only while it moves
  const moving = (on) => sheet.current?.toggleAttribute('data-moving', on)
  useLayoutEffect(() => {
    const el = panel.current
    if (!open || !mounted || !el) return
    const r = keyRect()
    sheet.current.focus({ preventScroll: true })
    if (reduced() || !r) return void sheet.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })
    const key = token('--key-top', '#efeff1')
    const bodyC = token('--body', '#dcdcde')
    moving(true)
    const a = el.animate(
      [
        { clipPath: insetOf(r), backgroundColor: key },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', backgroundColor: bodyC },
      ],
      { duration: T(540), easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    )
    body.current?.animate([{ opacity: 0, transform: 'scale(0.985)' }, { opacity: 1, transform: 'scale(1)' }], { duration: T(380), delay: T(120), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' })
    a.finished.then(() => moving(false), () => moving(false))
  }, [open, mounted])
  useEffect(() => {
    const el = panel.current
    if (open || !mounted || !el) return
    const r = keyRect()
    const done = () => {
      moving(false)
      setMounted(false)
      setOpenId(null)
      document.querySelector('.gallery-key')?.focus({ preventScroll: true })
    }
    if (reduced() || !r) {
      sheet.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }).finished.then(done, done)
      return
    }
    moving(true)
    const key = token('--key-top', '#efeff1')
    const bodyC = token('--body', '#dcdcde')
    const a = el.animate(
      [
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', backgroundColor: bodyC },
        { clipPath: insetOf(r), backgroundColor: key },
      ],
      { duration: T(380), easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' },
    )
    body.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(200), easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })
    a.finished.then(done, done)
  }, [open])

  // browser back closes it
  useEffect(() => {
    if (open) {
      if (location.hash !== '#gallery') {
        history.pushState({ gallery: true }, '', '#gallery')
        pushed.current = true
      }
      const onPop = () => {
        if (location.hash !== '#gallery') {
          pushed.current = false
          closeRef.current?.()
        }
      }
      window.addEventListener('popstate', onPop)
      return () => window.removeEventListener('popstate', onPop)
    }
    if (pushed.current) {
      pushed.current = false
      history.back()
    }
  }, [open])
  const requestClose = useCallback(() => {
    if (pushed.current) history.back()
    else closeRef.current?.()
  }, [])

  const list = items ?? []
  const index = openId ? list.findIndex((p) => p.id === openId) : -1
  const current = index >= 0 ? list[index] : null
  // open a photograph, or go back to them all: the tile grows into the viewer's picture and the
  // picture shrinks back into its tile (a view transition: one element, named on both sides)
  const show = useCallback(
    (id) => {
      const from = id ?? openId
      const tile = () => (from ? document.querySelector(`.gl-shot[data-photo="${from}"]`) : null)
      const apply = () => flushSync(() => setOpenId(id))
      if (!document.startViewTransition || reduced() || (id && !tile())) return apply()
      const name = (el, on) => el && (el.style.viewTransitionName = on ? 'gl-photo' : '')
      if (id) name(tile(), true) // the old side: the tile
      const vt = document.startViewTransition(() => {
        if (id) name(tile(), false)
        apply()
        if (!id) name(tile(), true) // the new side: the tile it goes back into
      })
      vt.finished.finally(() => name(tile(), false))
    },
    [openId],
  )
  const [dir, setDir] = useState(0) // the step the viewer last took (the new picture comes in from there)
  const step = useCallback(
    (d) => {
      if (index < 0) return
      const n = Math.max(0, Math.min(list.length - 1, index + d))
      if (n === index) return
      setDir(d)
      setOpenId(list[n].id)
    },
    [index, list],
  )

  // ← → go along the contact sheet's tiles in order, ↑ ↓ to the nearest tile in the row above or below
  const walk = useCallback((key) => {
    const tiles = [...(panel.current?.querySelectorAll('.gl-shot[data-photo]') ?? [])]
    if (!tiles.length) return
    const at = tiles.indexOf(document.activeElement)
    let next = tiles[0]
    if (at >= 0 && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      next = tiles[Math.max(0, Math.min(tiles.length - 1, at + (key === 'ArrowLeft' ? -1 : 1)))]
    } else if (at >= 0) {
      const r = tiles[at].getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const down = key === 'ArrowDown'
      const rects = tiles.map((t) => t.getBoundingClientRect())
      const ahead = rects.map((q, i) => [q, i]).filter(([q]) => (down ? q.top > cy : q.bottom < cy))
      if (!ahead.length) return
      const rowY = down ? Math.min(...ahead.map(([q]) => q.top)) : Math.max(...ahead.map(([q]) => q.bottom))
      const row = ahead.filter(([q]) => Math.abs((down ? q.top : q.bottom) - rowY) < 4)
      const [, best] = row.reduce((a, b) => (Math.abs(b[0].left + b[0].width / 2 - cx) < Math.abs(a[0].left + a[0].width / 2 - cx) ? b : a))
      next = tiles[best]
    }
    next.focus({ preventScroll: true })
    next.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })
  }, [])

  // back on the contact sheet, the photograph you were looking at keeps the keyboard's place
  const lastOpen = useRef(null)
  useEffect(() => {
    if (openId) lastOpen.current = openId
    else if (lastOpen.current) {
      const id = lastOpen.current
      lastOpen.current = null
      requestAnimationFrame(() => panel.current?.querySelector(`.gl-shot[data-photo="${id}"]`)?.focus({ preventScroll: true }))
    }
  }, [openId])

  const finishUndo = (u) => {
    clearTimeout(u.timer)
    store
      .purge(u.entry.id)
      .then(() => forget(u.entry.id))
      .catch(() => {})
  }
  // delete one (the one in the viewer, unless another is given): hidden at once, purged when the Undo
  // runs out
  const remove = useCallback(async (which) => {
    const entry = which ?? current
    if (!entry) return
    const at = list.findIndex((p) => p.id === entry.id)
    const next = list[at + 1] ?? list[at - 1] ?? null
    try {
      await store.hide(entry.id)
    } catch (e) {
      setError(String(e?.message || e))
      return
    }
    if (undo) finishUndo(undo)
    const u = { entry }
    u.timer = setTimeout(() => {
      finishUndo(u)
      setUndo((x) => (x === u ? null : x))
    }, UNDO_MS)
    setUndo(u)
    setItems(list.filter((p) => p.id !== entry.id))
    if (current?.id === entry.id) setOpenId(next?.id ?? null)
    capture.refresh()
  }, [current, list, index, undo])
  const restore = useCallback(async () => {
    const u = undo
    if (!u) return
    clearTimeout(u.timer)
    setUndo(null)
    await store.unhide(u.entry.id).catch(() => {})
    await load()
    if (openId) setOpenId(u.entry.id) // in the viewer, back to the one brought back
    capture.refresh()
  }, [undo, load, openId])

  // keys, before the page's own (← → would change the song behind)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z') && undo) {
          e.preventDefault()
          e.stopImmediatePropagation()
          restore()
        }
        return
      }
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        if (current) show(null)
        else requestClose()
      } else if (current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.stopImmediatePropagation()
        e.preventDefault()
        step(e.key === 'ArrowLeft' ? -1 : 1)
      } else if (!current && e.key.startsWith('Arrow') && !e.target.closest?.('input, textarea, select')) {
        // the contact sheet: the arrows walk the photographs (Enter opens the one you're on)
        e.stopImmediatePropagation()
        e.preventDefault()
        walk(e.key)
      } else if (e.key === 'p' || e.key === 'P') e.stopImmediatePropagation() // no photograph behind the Gallery
      else if ((e.key === 'Delete' || e.key === 'Backspace') && current) {
        e.stopImmediatePropagation()
        remove()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, current, step, walk, requestClose, remove, restore, undo])

  // for the checks
  useEffect(() => {
    window.__gallery = {
      items: () => list.map((p) => ({ id: p.id, taken: p.taken, look: p.look, song: p.song?.title ?? null, heard: p.heard, files: p.files, bytes: p.bytes })),
      view: (i = 0) => setOpenId(list[i]?.id ?? null),
      back: () => setOpenId(null),
      treatment: (k) => TREATMENTS.some((t) => t.key === k) && setPick(k),
      pick: () => pick,
      remove: (i) => remove(i == null ? undefined : list[i]),
      undo: () => restore(),
      state: () => ({ open, mounted, count: list.length, viewing: current?.id ?? null, index, pick, undo: !!undo, error }),
    }
  })

  if (!mounted) return null
  const newest = list[0] ?? null
  return (
    <div className="gl" ref={sheet} role="dialog" aria-modal="true" aria-label="Gallery" tabIndex={-1}>
      <div className="gl-panel" ref={panel}>
        <div className="gl-body" ref={body}>
          <header className="gl-bar">
            {current ? (
              <button type="button" className="small-key gl-back" onClick={() => show(null)} title="All photographs (Esc)">
                <Chevron left />
                <span>All photographs</span>
              </button>
            ) : (
              <div className="gl-title">
                <h2>Gallery</h2>
                <span className="gl-kept">Kept in this browser</span>
              </div>
            )}
            <button type="button" className="small-key gl-close" onClick={requestClose} title="Close (Esc)">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
              </svg>
              <span>Close</span>
            </button>
          </header>
          {current ? (
            <Viewer p={current} dir={dir} index={index} total={list.length} t={pick} onTreat={setPick} onStep={step} onDelete={() => remove()} undo={undo ? <Undo onUndo={restore} inline /> : null} />
          ) : (
            <div className="gl-scroll">
              {items === null ? null : list.length ? (
                <>
                  <div className="gl-treats">
                    <Strip p={newest} value={pick} onPick={setPick} onHint={setHint} />
                    <StripLine value={pick} hint={hint} onPick={setPick} />
                  </div>
                  <div className="gl-grid">
                    {list.map((p) => (
                      <Tile key={p.id} p={p} t={pick} onOpen={() => {
                        setDir(0)
                        show(p.id)
                      }} onDelete={() => remove(p)} />
                    ))}
                  </div>
                </>
              ) : (
                <p className="gl-empty">{error || EMPTY}</p>
              )}
              {error && list.length ? <p className="gl-error">{error}</p> : null}
            </div>
          )}
          {undo && !current ? <Undo onUndo={restore} /> : null}
        </div>
      </div>
    </div>
  )
}
