// Suggested variants of the asset, in a strip under it. Click one to try it (the strip stays); More
// (V) makes a fresh strip around whatever's in the middle now: Near ones change a part or two,
// Further ones start from another template or a saved one. A line over the thumbnails says which,
// and around what (or that the batch is from Claude, with its title). Without onMore and onMode (a
// lab with its suggestions off) it shows only Claude's batch.
import { Seg } from './dials.jsx'

export function captionOf(note, mode) {
  if (note?.startsWith('from Claude')) return `From Claude${note.slice('from Claude'.length)}`
  const around = note && note !== 'further away' ? note.replace(/^around /, '') : ''
  if (mode === 'far') return `Further from ${around || 'this one'}: other templates and your saved ones, each with a look`
  return `Near ${around || 'this one'}: a part or two changed`
}

export default function Suggestions({ items, active, fresh, Thumb, onPick, onMore, note, mode = 'near', onMode, onHide }) {
  const caption = captionOf(note, mode)
  return (
    <div className="x-suggest">
      <header>
        <div className="x-suggest-title">
          <h4>Suggestions</h4>
          {onHide ? (
            <button type="button" className="x-icon" onClick={onHide} title="Hide the suggestions" aria-label="Hide the suggestions">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M4 5.5 7 8.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}
        </div>
        <div className="x-suggest-tools">
          {onMode ? (
            <Seg
              id="suggest-mode"
              value={mode}
              options={[
                ['near', 'Near'],
                ['far', 'Further'],
              ]}
              titles={{ near: 'Suggestions a part or two away from the one in the middle', far: 'Suggestions from other templates and your saved ones' }}
              onChange={onMode}
            />
          ) : null}
          {onMore ? (
            <button type="button" className="x-button" onClick={onMore} title="A fresh strip of suggestions around the one in the middle (V)">
              More
            </button>
          ) : null}
        </div>
      </header>
      <div className="x-suggest-body">
        <p className="x-suggest-note" title={caption}>
          {caption}
        </p>
        <div className="x-suggest-row">
          {items.map((it, i) => (
            <button key={it.id} type="button" className={[it.id === active ? 'on' : '', fresh ? 'fresh' : ''].join(' ')} style={fresh ? { animationDelay: `${i * 30}ms` } : undefined} onClick={() => onPick(it.id)} title="Try this one">
              <Thumb item={it} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
