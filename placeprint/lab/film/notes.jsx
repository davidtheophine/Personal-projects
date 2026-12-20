// The notes left on the film, under its timeline: what's picked on it (a scene, a clip of the sound, or a
// stretch of time), a note on it, and the notes so far (a click goes back to what one's on). They're kept
// in data/film/saved.json (David's file: Claude reads it for the next round), through the lab's own file
// route (vite-lab-files.js: /__lab/film/saved, the file before each save backed up; ?scratch keeps a test's
// notes apart from his).
import { useEffect, useRef, useState } from 'react'

const ROUTE = `/__lab/film/saved${new URLSearchParams(location.search).has('scratch') ? '?scratch' : ''}`
export async function loadNotes() {
  const r = await fetch(ROUTE)
  if (!r.ok) throw new Error(`couldn't read the notes (${r.status})`)
  return (await r.json()).items || []
}
export async function saveNotes(items) {
  const r = await fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) })
  if (!r.ok) throw new Error(await r.text())
}

const when = (w) => (w.kind === 'clip' ? `${w.at.toFixed(2)} s` : `${w.from.toFixed(2)}–${w.to.toFixed(2)} s`)
const whatOf = (w) => (w.kind === 'range' ? 'This stretch' : w.label)
const idOf = (w) => (w ? `${w.kind}:${w.i ?? w.key ?? ''}:${w.from}:${w.to}` : '')

/**
 * sel: what's picked (null: nothing). notes: the notes so far. onAdd(text): a note on what's picked.
 * onChange(notes): the notes changed (done, or deleted). onPick(note): go back to what a note is on.
 */
export function Notes({ sel, notes, onAdd, onChange, onPick, status }) {
  const [text, setText] = useState('')
  const area = useRef(null)
  const key = idOf(sel)
  useEffect(() => {
    setText('')
    if (sel && !sel.note && area.current) area.current.focus({ preventScroll: true })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = () => {
    const words = text.trim()
    if (!words || !sel) return
    onAdd(words)
    setText('')
  }
  const sorted = [...notes].sort((a, b) => a.what.from - b.what.from || a.savedAt.localeCompare(b.savedAt))
  return (
    <div className="film-notes">
      <div className="film-notes-pick">
        {sel ? (
          <>
            <span className="film-notes-what">{whatOf(sel)}</span>
            <span className="film-notes-when">{when(sel)}</span>
            <textarea
              ref={area}
              rows={1}
              value={text}
              placeholder="A note on it, for the next round…"
              aria-label={`A note on ${whatOf(sel)}`}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation() // (space and the arrows are the film's everywhere else)
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  add()
                } else if (e.key === 'Escape') e.currentTarget.blur()
              }}
            />
            <button type="button" className="film-save" disabled={!text.trim()} onClick={add} title="Enter">
              Save note
            </button>
          </>
        ) : (
          <span className="film-notes-hint">Click a scene or a sound to leave a note on it, or Shift and drag across a stretch of time.{status ? ` ${status}` : ''}</span>
        )}
      </div>
      {sorted.length ? (
        <ul className="film-notes-list">
          {sorted.map((n) => (
            <li key={n.id} className={['film-note-row', n.done && 'done', sel && sel.note === n.id && 'on'].filter(Boolean).join(' ')} onClick={() => onPick(n)}>
              <span className="film-notes-when">{when(n.what)}</span>
              <span className="film-notes-what">{whatOf(n.what)}</span>
              <span className="film-note-text">{n.text}</span>
              <span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onChange(notes.map((x) => (x.id === n.id ? { ...x, done: !x.done } : x)))
                  }}
                >
                  {n.done ? 'Not done' : 'Done'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onChange(notes.filter((x) => x.id !== n.id))
                  }}
                >
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
