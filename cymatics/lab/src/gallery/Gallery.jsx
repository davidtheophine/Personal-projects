// The Gallery: the photographs taken in the Pattern Rig (Photograph, or P), newest first.
//
// Each is the plate's figure at that moment, developed (photo.js: the loose salt let settle onto the
// lines it was heading for), its face filling the picture. The switch shows them all in one family of
// looks (families.js), some in several versions (a second row):
//   As taken    each as it was shown when it was taken: in the rig's look then, or as salt or sand
//   Salt, Sand  the rig's own photographs
//   Looks       David's looks from the Look Lab, drawn grain by grain (lookPrint.js)
//   Ink         Etching, Letterpress, Marbled, Stipple: printed from the photograph's mask (prints.js)
//   Cyanotype   a sun print, white where the grains lay on Prussian blue
// and Download saves the open one at full size, as a PNG, as you see it.
//
// The photographs are David's (data/patterns/photos/, like what's saved). Delete moves one to the
// lab's trash, and Undo (⌘Z) brings it back. ?scratch uses scratch copies; ?readonly deletes nothing.
//
// Keys: ← → the newer and older one, Esc back to all of them, ⌘Z undo a delete.
// (For the headless checks: window.__gallery.look('ink.marbled' | 'looks.silver' | 'taken' …),
// .open(0), .close(), .hint(text).)
import { useCallback, useEffect, useRef, useState } from 'react'
import { READONLY, SCRATCH, deletePhoto, getPhotos, photoUrl, restorePhoto } from '../lab/files.js'
import { FAMILIES, familyByKey, familyOf, fileNameOf, lookIdOf, sourceOf } from './families.js'
import { printUrl } from './printer.js'
import { lookUrl } from './lookPrint.js'

const KEY = 'cymatics.gallery'
const POLL_MS = 4000 // a photograph taken in the rig shows up within this
const UNDO_MS = 10000

const HINTS = {
  patterns: 'The Pattern Rig, where the photographs are taken: Photograph (or P) keeps the figure ringing now, developed.',
  wall: 'The Wall: the rig’s sound across the whole screen, on a steel sheet of welded squares.',
  looks: 'The Look Lab: the figure playing in the rig, drawn grain by grain as glitter, paint or glass, its colour and shine following where each grain lies.',
  writer: 'The Writer: a machine that prints the rig’s figures onto film as a sound plays, kept as rolls you can play back, scrub and clip.',
  download: 'Saves this photograph at full size as a PNG, in the look you’re seeing.',
  delete: 'Takes it out of the Gallery. Undo (⌘Z) brings it back.',
  close: 'Back to all the photographs (Esc).',
  newer: 'The newer one (←).',
  older: 'The older one (→).',
  undo: 'Brings back the photograph you deleted (⌘Z).',
}

// the family shown and the version picked in each ({ look: 'ink', versions: { ink: 'marbled' } });
// an older pick of a look that's gone (Lumen, Riso) is Salt
function loadPick() {
  const none = { look: 'salt', versions: {} }
  if (SCRATCH) return none
  try {
    const got = JSON.parse(localStorage.getItem(KEY) || '{}')
    const versions = got.versions && typeof got.versions === 'object' ? got.versions : {}
    return { look: familyByKey(got.look) ? got.look : 'salt', versions }
  } catch {
    return none
  }
}

const when = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}
const slug = (s) =>
  String(s || 'photograph')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '')
const stamp = (iso) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const z = (n) => String(n).padStart(2, '0')
  return `-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`
}
const fileName = (p, id) => `cymatics-${slug(p.name)}-${fileNameOf(id)}${stamp(p.takenAt)}.png`

/** Where a photograph's picture in a look comes from: the rig's own PNG, a print, or its grains. */
function pictureUrl(p, src, size) {
  if (src.kind === 'stored') return Promise.resolve(photoUrl(p.id, `${src.file}${size === 'big' ? '' : '-s'}.png`))
  if (src.kind === 'look') return lookUrl(p, src.key, size)
  return printUrl(p, src.id, size)
}

/** The picture of a photograph in a look (null while it's being made). */
function usePicture(p, src, size) {
  const stored = src?.kind === 'stored'
  const [made, setMade] = useState(null)
  const sig = src ? `${src.kind}:${src.id}` : ''
  useEffect(() => {
    if (stored || !p || !src) return undefined
    let live = true
    setMade(null)
    pictureUrl(p, src, size).then(
      (url) => live && setMade(url),
      () => {},
    )
    return () => {
      live = false
    }
  }, [p?.id, sig, size, stored])
  if (!p || !src) return null
  return stored ? photoUrl(p.id, `${src.file}${size === 'big' ? '' : '-s'}.png`) : made
}

function Tile({ p, look, onOpen }) {
  const src = sourceOf(p, look)
  const url = usePicture(p, src, 'small')
  const a = p.w && p.h ? p.w / p.h : 1
  return (
    <figure className="g-tile" style={{ '--a': a }}>
      <button type="button" className={`g-shot look-${familyOf(src.id)}`} onClick={onOpen} aria-label={`Open ${p.name}`}>
        {url ? <img src={url} alt="" draggable={false} decoding="async" /> : null}
      </button>
      <figcaption>
        <span>{p.name}</span>
        <time dateTime={p.takenAt}>{when(p.takenAt)}</time>
      </figcaption>
    </figure>
  )
}

function Chevron({ left }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d={left ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Viewer({ p, look, newer, older, onStep, onClose, onDelete, explain }) {
  const src = sourceOf(p, look)
  const small = usePicture(p, src, 'small')
  const big = usePicture(p, src, 'big')
  const [saving, setSaving] = useState(false)
  const a = p.w && p.h ? p.w / p.h : 1
  const download = async () => {
    if (saving) return
    setSaving(true)
    try {
      const url = await pictureUrl(p, src, 'big')
      const link = document.createElement('a')
      link.href = url
      link.download = fileName(p, src.id)
      document.body.append(link)
      link.click()
      link.remove()
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="g-view" aria-label={p.name}>
      <div className="g-stage">
        <img
          key={`${p.id}:${src.id}`}
          className={`g-big look-${familyOf(src.id)}`}
          src={big || small || undefined}
          alt={p.name}
          draggable={false}
          style={{ '--a': a, backgroundImage: small && big ? `url(${small})` : undefined }}
        />
      </div>
      <button type="button" className="g-arrow g-newer" disabled={!newer} onClick={() => onStep(-1)} aria-label="Newer" {...explain(HINTS.newer)}>
        <Chevron left />
      </button>
      <button type="button" className="g-arrow g-older" disabled={!older} onClick={() => onStep(1)} aria-label="Older" {...explain(HINTS.older)}>
        <Chevron />
      </button>
      <footer className="g-foot">
        <p className="g-name">
          <span>{p.name}</span>
          <time dateTime={p.takenAt}>{when(p.takenAt)}</time>
        </p>
        <div className="g-actions">
          <button type="button" className="x-button primary" onClick={download} disabled={saving} {...explain(HINTS.download)}>
            {saving ? 'Printing…' : 'Download PNG'}
          </button>
          {READONLY ? null : (
            <button type="button" className="x-button" onClick={onDelete} {...explain(HINTS.delete)}>
              Delete
            </button>
          )}
          <button type="button" className="x-button" onClick={onClose} {...explain(HINTS.close)}>
            Close
          </button>
        </div>
      </footer>
    </section>
  )
}

export default function Gallery() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState(loadPick)
  const [openId, setOpenId] = useState(null)
  const [hint, setHint] = useState(null)
  const [undo, setUndo] = useState(null) // the photograph just deleted: { entry }
  const sig = useRef('')

  const load = useCallback(() => {
    getPhotos()
      .then((r) => {
        const list = Array.isArray(r?.items) ? r.items.filter((x) => x && x.id) : []
        const s = list.map((x) => `${x.id}:${x.takenAt}`).join(',')
        if (s !== sig.current) {
          sig.current = s
          setItems(list)
        } else setItems((old) => old ?? list)
        setError('')
      })
      .catch((e) => setError(`Couldn’t read the photographs (${e.message}).`))
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS)
    window.addEventListener('focus', load)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', load)
    }
  }, [load])

  useEffect(() => {
    if (!SCRATCH) localStorage.setItem(KEY, JSON.stringify(pick))
  }, [pick])
  const family = familyByKey(pick.look) ?? familyByKey('salt')
  const look = lookIdOf(family.key, pick.versions)
  // a family, or a look in it ('ink.marbled'): its version is remembered for the next time
  const setLook = useCallback((id) => {
    const [f, v] = String(id).split('.')
    if (!familyByKey(f)) return
    setPick((old) => ({ look: f, versions: v ? { ...old.versions, [f]: v } : old.versions }))
  }, [])

  const list = items ?? []
  const at = openId ? list.findIndex((x) => x.id === openId) : -1
  const open = at >= 0 ? list[at] : null
  // the open one went (deleted in another tab): back to all of them
  useEffect(() => {
    if (openId && items && at < 0) setOpenId(null)
  }, [openId, items, at])

  const step = useCallback(
    (d) => {
      if (at < 0) return
      const n = list[at + d]
      if (n) setOpenId(n.id)
    },
    [at, list],
  )

  const remove = useCallback(async () => {
    if (!open || READONLY) return
    const entry = open
    const after = list[at + 1] || list[at - 1] || null
    try {
      await deletePhoto(entry.id)
      sig.current = ''
      setItems((old) => (old || []).filter((x) => x.id !== entry.id))
      setOpenId(after ? after.id : null)
      setUndo({ entry })
      load()
    } catch (e) {
      setError(`Couldn’t delete it (${e.message}).`)
    }
  }, [open, list, at, load])

  const undoDelete = useCallback(async () => {
    if (!undo) return
    try {
      await restorePhoto(undo.entry)
      setUndo(null)
      sig.current = ''
      load()
    } catch (e) {
      setError(`Couldn’t bring it back (${e.message}).`)
    }
  }, [undo, load])

  useEffect(() => {
    if (!undo) return undefined
    const t = setTimeout(() => setUndo(null), UNDO_MS)
    return () => clearTimeout(t)
  }, [undo])

  useEffect(() => {
    const onKey = (e) => {
      const t = e.target
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ' && !e.shiftKey) {
        if (undo) {
          e.preventDefault()
          undoDelete()
        }
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Escape' && openId) {
        e.preventDefault()
        setOpenId(null)
      } else if (e.code === 'ArrowLeft' && openId) {
        e.preventDefault()
        step(-1)
      } else if (e.code === 'ArrowRight' && openId) {
        e.preventDefault()
        step(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openId, step, undo, undoDelete])

  useEffect(() => {
    window.__gallery = {
      look: setLook,
      shown: () => look,
      open: (i) => setOpenId(typeof i === 'number' ? (list[i]?.id ?? null) : i),
      close: () => setOpenId(null),
      items: () => list,
      hint: setHint,
    }
  }, [list, look, setLook])

  // what the control under the pointer (or the keyboard) does, in words under the bar
  const explain = (text) => ({
    onPointerEnter: () => setHint(text),
    onPointerLeave: () => setHint(null),
    onFocus: () => setHint(text),
    onBlur: () => setHint(null),
  })
  const count = items == null ? '' : `${list.length} ${list.length === 1 ? 'photograph' : 'photographs'}`
  const words = error || hint

  return (
    <div className={open ? 'g is-open' : 'g'}>
      <header className="g-top">
        <div className="g-bar">
          <nav className="x-siblings" aria-label="Labs">
            <a href={`rig.html${location.search}`} {...explain(HINTS.patterns)}>
              Patterns
            </a>
            <a href={`index.html${location.search}`} {...explain(HINTS.looks)}>
              Looks
            </a>
            <a href={`wall.html${location.search}`} {...explain(HINTS.wall)}>
              Wall
            </a>
            <a href={`gallery.html${location.search}`} className="on" aria-current="page">
              Gallery
            </a>
            <a href={`writer.html${location.search}`} {...explain(HINTS.writer)}>
              Writer
            </a>
          </nav>
          <div className="x-segmented g-looks" role="radiogroup" aria-label="Look">
            {FAMILIES.map((f) => (
              <button key={f.key} type="button" role="radio" aria-checked={family.key === f.key} className={family.key === f.key ? 'on' : ''} onClick={() => setLook(f.key)} {...explain(f.line)}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="g-status">
            {undo ? (
              <>
                <span>Deleted</span>
                <button type="button" className="x-button" onClick={undoDelete} {...explain(HINTS.undo)}>
                  Undo
                </button>
              </>
            ) : (
              <span>{count}</span>
            )}
          </div>
        </div>
        <div className="g-sub">
          {family.versions ? (
            <div className="x-segmented g-versions" role="radiogroup" aria-label={`${family.label}, which`}>
              {family.versions.map(([k, label, line]) => {
                const on = look === `${family.key}.${k}`
                return (
                  <button key={k} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => setLook(`${family.key}.${k}`)} {...explain(line)}>
                    {label}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>
        <p className={error ? 'g-line g-error' : 'g-line'} aria-live="polite">
          {words}
        </p>
      </header>
      {open ? (
        <Viewer
          p={open}
          look={look}
          newer={list[at - 1]}
          older={list[at + 1]}
          onStep={step}
          onClose={() => setOpenId(null)}
          onDelete={remove}
          explain={explain}
        />
      ) : null}
      <main className="g-grid" aria-hidden={open ? true : undefined}>
        {items && !list.length ? (
          <div className="g-empty">
            <p>No photographs yet.</p>
            <p>
              In the <a href={`rig.html${location.search}`}>Pattern Rig</a>, Photograph (or P) keeps the figure ringing now, its loose salt settled onto the lines, and it comes here.
            </p>
          </div>
        ) : null}
        {list.map((p) => (
          <Tile key={p.id} p={p} look={look} onOpen={() => setOpenId(p.id)} />
        ))}
      </main>
    </div>
  )
}
