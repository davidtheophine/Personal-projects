// Suggested variants of the asset, in a strip under it: the thumbnails are the point, so nothing
// else sits beside them but the title, its hide and More. Click one to try it (the strip stays);
// More (V) makes a fresh strip around whatever's in the middle now. It runs from near (a part or
// two changed) to further (another template or a saved one, wearing a look), so there's no mode to
// pick. A batch Claude wrote takes the strip, titled "From Claude" with its own title under it.
// Without onMore (a lab with its suggestions off) it shows only Claude's batch.
//
// The tiles stay big enough to read: the strip shows as many as fit at LEGIBLE tall or more (a
// square asset all eight, a wide one fewer and larger), spread from the nearest to the furthest.
// Claude's batch shows every one at that size, and scrolls sideways when they don't all fit.

import { useLayoutEffect, useRef, useState } from 'react'

export const fromClaude = (note) => (note?.startsWith('from Claude') ? note.slice('from Claude'.length).replace(/^\s*—\s*/, '') : null)

const LEGIBLE = 48 // a tile's height, its padding included: two thirds of the strip's

// k of a list, evenly from its first to its last, in order
const spread = (list, k) => (list.length <= k ? list : Array.from({ length: k }, (_, i) => list[Math.round((i * (list.length - 1)) / (k - 1))]))

// which ends of a row have more past them: 'l', 'r', 'l r' or ''
function edges(row) {
  const more = row.scrollWidth - row.clientWidth
  return [row.scrollLeft > 1 && 'l', row.scrollLeft < more - 1 && 'r'].filter(Boolean).join(' ')
}

// how many tiles fit at LEGIBLE, and which ends of the row scroll. The fit is measured against
// the room the strip could have (it's only as wide as its tiles), so showing fewer never makes it
// think there's less room.
function useStrip() {
  const ref = useRef(null)
  const [fit, setFit] = useState(Infinity)
  const [edge, setEdge] = useState('')
  useLayoutEffect(() => {
    const el = ref.current
    const box = el?.closest('.x-float')
    const head = el?.querySelector('header')
    const row = el?.querySelector('.x-suggest-row')
    if (!box || !head || !row) return
    const measure = () => {
      const s = getComputedStyle(el)
      const b = getComputedStyle(box)
      const width = parseFloat(b.maxWidth) || box.getBoundingClientRect().width
      const room = width - parseFloat(b.borderLeftWidth) - parseFloat(b.borderRightWidth) - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.columnGap || 0) - head.getBoundingClientRect().width
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0
      const tile = Math.max(44, LEGIBLE * (parseFloat(s.getPropertyValue('--thumb-aspect')) || 1))
      setFit(Math.max(3, Math.floor((room - 1 + gap) / (tile + gap))))
      setEdge(edges(row))
    }
    const scrolled = () => setEdge(edges(row))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    ro.observe(head)
    row.addEventListener('scroll', scrolled, { passive: true })
    addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      row.removeEventListener('scroll', scrolled)
      removeEventListener('resize', measure)
    }
  }, [])
  // after every render (a fresh strip, a new batch): what scrolls now
  useLayoutEffect(() => {
    const row = ref.current?.querySelector('.x-suggest-row')
    if (row) setEdge(edges(row))
  })
  return { ref, fit, edge }
}

export default function Suggestions({ items, active, fresh, Thumb, onPick, onMore, onAll, note, onHide }) {
  const claude = fromClaude(note)
  const { ref, fit, edge } = useStrip()
  const shown = claude === null ? spread(items, fit) : items
  return (
    <div ref={ref} className={claude === null ? 'x-suggest' : 'x-suggest batch'}>
      <header>
        <div className="x-suggest-title">
          <h4>{claude === null ? 'Suggestions' : 'From Claude'}</h4>
          {onHide ? (
            <button type="button" className="x-icon" onClick={onHide} title="Hide the suggestions" aria-label="Hide the suggestions">
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M4 5.5 7 8.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}
        </div>
        {claude ? (
          <p className="x-suggest-note" title={claude}>
            {claude}
          </p>
        ) : null}
        {onMore ? (
          <div className="x-suggest-acts">
            <button type="button" className="x-button" onClick={onMore} title="A fresh strip around the one in the middle: a part or two changed first, then other templates and your saved ones (V)">
              More
            </button>
            {onAll ? (
              <button type="button" className="x-button" onClick={onAll} title="All of them at once, in a grid you can scroll; save the ones you like (A)">
                All
              </button>
            ) : null}
          </div>
        ) : null}
      </header>
      <div className="x-suggest-row" data-edge={edge || undefined}>
        {shown.map((it, i) => (
          <button key={it.id} type="button" data-id={it.id} className={[it.id === active ? 'on' : '', fresh ? 'fresh' : ''].join(' ')} style={fresh ? { animationDelay: `${i * 30}ms` } : undefined} onClick={() => onPick(it.id)} title="Try this one">
            <Thumb item={it} />
          </button>
        ))}
      </div>
    </div>
  )
}
