// Every suggestion at once: the strip opened out into a grid that scrolls, for browsing many looks
// in one go. Click one to try it (the grid stays open); its Save keeps it in Saved without leaving
// the one in the middle; More at the foot adds another page. Esc or Close shuts it.
import { useEffect, useRef } from 'react'

export default function Browse({ items, active, savedKeys, keyOf, Thumb, onPick, onSave, onMore, onClose }) {
  const scroller = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  // near the foot, the next page comes by itself
  const onScroll = (e) => {
    const el = e.currentTarget
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 160) onMore()
  }
  return (
    <div className="x-browse" role="dialog" aria-label="All suggestions">
      <header>
        <h4>All suggestions</h4>
        <p>Click one to try it · Save keeps it in Saved</p>
        <button type="button" className="x-button" onClick={onClose} title="Back to the strip (Esc)">
          Close
        </button>
      </header>
      <div className="x-browse-grid" ref={scroller} onScroll={onScroll}>
        {items.map((it) => {
          const saved = savedKeys.includes(keyOf(it.design))
          return (
            <div key={it.id} className={it.id === active ? 'x-browse-tile on' : 'x-browse-tile'}>
              <button type="button" className="x-browse-try" onClick={() => onPick(it)} title="Try this one">
                <Thumb item={it} />
              </button>
              <button type="button" className={saved ? 'x-browse-save on' : 'x-browse-save'} onClick={() => !saved && onSave(it.design)} title={saved ? 'In Saved' : 'Keep it in Saved'}>
                {saved ? 'Saved' : 'Save'}
              </button>
            </div>
          )
        })}
        <button type="button" className="x-button x-browse-more" onClick={onMore}>
          More
        </button>
      </div>
    </div>
  )
}
