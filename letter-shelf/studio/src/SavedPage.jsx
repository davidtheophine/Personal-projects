// The saved sets, on their own page: open one back in the studio, rename, delete, and send
// them — all at once or one by one — to Claude for the prototype build (src/look/handoff.json).

import { useEffect, useState } from 'react'
import { DIRECTIONS } from '@app/src/look/direction.js'
import { Thumb } from './Library.jsx'

const when = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}
const partName = (key) => (key && DIRECTIONS[key] ? DIRECTIONS[key].name : 'tweaked')

function Card({ item, ctx, selected, onToggle, onOpen, onRename, onSend, onUnsend, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.name)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => setName(item.name), [item.name])
  useEffect(() => {
    if (!confirm) return undefined
    const t = setTimeout(() => setConfirm(false), 2400)
    return () => clearTimeout(t)
  }, [confirm])
  const commit = () => {
    setEditing(false)
    const n = name.trim()
    if (n && n !== item.name) onRename(item.id, n)
    else setName(item.name)
  }
  const src = item.source || {}
  return (
    <article className={`set-card${selected ? ' selected' : ''}`}>
      <button className="set-face" onClick={() => onToggle(item.id)} aria-pressed={selected} title={selected ? 'Deselect' : 'Select'}>
        <Thumb kind="setLarge" dir={item.direction} ctx={ctx} />
        <span className="check" aria-hidden="true">
          {selected ? '✓' : ''}
        </span>
      </button>
      <div className="set-body">
        {editing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setName(item.name)
                setEditing(false)
              }
            }}
          />
        ) : (
          <div className="set-title">
            <h3 onDoubleClick={() => setEditing(true)} title="Double-click to rename">
              {item.name}
            </h3>
            {item.sentAt && <span className="sent-chip">Sent to Claude</span>}
          </div>
        )}
        <p className="set-parts">
          {src.envelope && src.envelope === src.letter && src.letter === src.stamp
            ? `Envelope, letter and stamp from ${partName(src.envelope)}`
            : `Envelope ${partName(src.envelope)} · Letter ${partName(src.letter)} · Stamp ${partName(src.stamp)}`}
        </p>
        <p className="set-when">Saved {when(item.savedAt)}{item.sentAt ? ` · sent ${when(item.sentAt)}` : ''}</p>
        <div className="set-actions">
          <button onClick={() => onOpen(item)}>Open in studio</button>
          {item.sentAt ? <button onClick={() => onUnsend([item.id])}>Unsend</button> : <button onClick={() => onSend([item.id])}>Send to Claude</button>}
          <button className={confirm ? 'danger' : ''} onClick={() => (confirm ? onDelete([item.id]) : setConfirm(true))}>
            {confirm ? 'Delete?' : 'Delete'}
          </button>
        </div>
      </div>
    </article>
  )
}

export default function SavedPage({ saved, ctx, onOpen, onRename, onSend, onUnsend, onDelete }) {
  const [selected, setSelected] = useState(() => new Set())
  const [confirm, setConfirm] = useState(false)
  // forget selections of sets that are gone
  useEffect(() => {
    setSelected((s) => new Set([...s].filter((id) => saved.some((x) => x.id === id))))
  }, [saved])
  useEffect(() => {
    if (!confirm) return undefined
    const t = setTimeout(() => setConfirm(false), 2400)
    return () => clearTimeout(t)
  }, [confirm])
  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const ids = [...selected]
  const all = saved.length > 0 && selected.size === saved.length
  const sent = saved.filter((s) => s.sentAt).length
  return (
    <main className="saved-page">
      <header className="saved-head">
        <div>
          <h1>Saved sets</h1>
          <p>
            {saved.length === 0
              ? 'Nothing saved yet.'
              : `${saved.length} saved · ${sent ? `${sent} sent to Claude for the prototype` : 'none sent to Claude yet'}`}
          </p>
        </div>
        {saved.length > 0 && (
          <div className="bulk">
            <button className="ghost" onClick={() => setSelected(all ? new Set() : new Set(saved.map((s) => s.id)))}>
              {all ? 'Select none' : 'Select all'}
            </button>
            <button className="primary" disabled={!ids.length} onClick={() => (onSend(ids), setSelected(new Set()))}>
              {ids.length ? `Send ${ids.length} to Claude` : 'Send to Claude'}
            </button>
            <button
              className={`ghost${confirm ? ' danger' : ''}`}
              disabled={!ids.length}
              onClick={() => {
                if (!confirm) return setConfirm(true)
                onDelete(ids)
                setSelected(new Set())
                setConfirm(false)
              }}
            >
              {confirm ? `Delete ${ids.length}?` : ids.length ? `Delete ${ids.length}` : 'Delete'}
            </button>
          </div>
        )}
      </header>
      {saved.length === 0 ? (
        <p className="saved-empty">Nothing saved yet. Put an envelope, a stamp and a letter on the desk in the studio and tap Save.</p>
      ) : (
        <div className="set-grid">
          {saved.map((item) => (
            <Card
              key={item.id}
              item={item}
              ctx={ctx}
              selected={selected.has(item.id)}
              onToggle={toggle}
              onOpen={onOpen}
              onRename={onRename}
              onSend={onSend}
              onUnsend={onUnsend}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </main>
  )
}
