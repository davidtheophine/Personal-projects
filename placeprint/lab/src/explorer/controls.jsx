// An exploration's controls (the right of the template: variants · the asset · controls).
// Each section is one aspect of the asset: it can be locked (Vary leaves it alone) and taken from
// another variant ("From…").
import { useEffect, useRef, useState } from 'react'

export function LockIcon({ locked }) {
  return locked ? (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="5.2" width="8" height="5.8" rx="1.4" fill="currentColor" />
      <path d="M3.8 5.2V3.9a2.2 2.2 0 0 1 4.4 0v1.3" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  ) : (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="5.2" width="8" height="5.8" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M3.8 5.2V3.9a2.2 2.2 0 0 1 4.3-0.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}

// a small menu of other variants to take this aspect from (each: { id, name, preview? (an element) | thumb? (an image URL) })
export function FromMenu({ options, onPick }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  if (!options || !options.length) return null
  return (
    <div className="x-from" ref={box}>
      <button type="button" className="x-from-button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        From…
      </button>
      {open ? (
        <div className="x-from-menu" role="menu">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onPick(o.id)
              }}
            >
              {o.preview ? <span className="x-from-preview">{o.preview}</span> : o.thumb ? <img src={o.thumb} alt="" /> : <span className="x-from-blank" />}
              <span>{o.name}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** The save mark (a bookmark), filled once it's saved. */
export function SaveMark({ on }) {
  return (
    <svg width="11" height="13" viewBox="0 0 11 13" aria-hidden="true">
      <path d="M1.5 1.2h8v10.6L5.5 9 1.5 11.8z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

/** One aspect's controls: its title, a lock, and From… (take it from another variant). */
export function Section({ title, locked, onLock, from, onFrom, children }) {
  return (
    <section className={locked ? 'x-section locked' : 'x-section'}>
      <header>
        <h3>{title}</h3>
        <div className="x-section-tools">
          {onFrom ? <FromMenu options={from} onPick={onFrom} /> : null}
          {onLock ? (
            <button type="button" className={locked ? 'x-lock on' : 'x-lock'} onClick={onLock} title={locked ? 'Locked: Vary keeps it' : 'Lock it: Vary keeps it'} aria-pressed={!!locked}>
              <LockIcon locked={locked} />
            </button>
          ) : null}
        </div>
      </header>
      {children}
    </section>
  )
}

export function Slider({ label, value, min, max, step, onChange, format }) {
  const show = format ? format(value) : step >= 1 ? String(Math.round(value)) : Number(value).toFixed(step < 0.01 ? 3 : 2)
  return (
    <label className="x-slider">
      <span className="x-label">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="x-value">{show}</span>
    </label>
  )
}

export function Segmented({ options, value, onChange, small }) {
  return (
    <div className={small ? 'x-segmented small' : 'x-segmented'} role="radiogroup">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

/** A choice of several, as a grid of buttons (for more than a segmented row can hold). */
export function Choices({ options, value, onChange, columns = 3 }) {
  return (
    <div className="x-choices" role="radiogroup" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

/** A labelled row holding any control. */
export function Row({ label, children }) {
  return (
    <div className="x-row">
      <span className="x-label">{label}</span>
      <div className="x-row-control">{children}</div>
    </div>
  )
}

/** Colour chips from a set of inks, and any colour. */
export function Swatches({ label, value, inks, onChange }) {
  const v = String(value || '').toLowerCase()
  const custom = !Object.values(inks).some((h) => h.toLowerCase() === v)
  return (
    <div className="x-swatches">
      <span className="x-label">{label}</span>
      <div className="x-chips">
        {Object.entries(inks).map(([name, hex]) => (
          <button key={name} type="button" title={name} aria-label={name} className={hex.toLowerCase() === v ? 'x-chip on' : 'x-chip'} style={{ background: hex }} onClick={() => onChange(hex)} />
        ))}
        <label className={custom ? 'x-chip custom on' : 'x-chip custom'} title="Any colour" style={custom ? { background: value } : undefined}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        </label>
      </div>
    </div>
  )
}

export function Field({ label, value, placeholder, onChange }) {
  return (
    <label className="x-field">
      <span className="x-label">{label}</span>
      <input type="text" value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Toggle({ label, value, onChange }) {
  return (
    <label className="x-toggle">
      <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
