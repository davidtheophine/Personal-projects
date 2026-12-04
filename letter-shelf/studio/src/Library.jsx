// The library: every envelope, stamp and letter the studio knows, as thumbnails, each with its
// five colourways under it. Click one to put that part on the desk, a colour to put it on in
// that colourway; the studio's Save keeps the whole set (the Saved page).

import { memo, useEffect, useMemo, useState } from 'react'
import { withColourway } from '@app/src/look/colourways.js'
import { TILE, partKey } from './thumbs.js'

export function Thumb({ kind, dir, ctx }) {
  const [url, setUrl] = useState(null)
  const key = partKey(kind, dir)
  useEffect(() => {
    if (!ctx.thumbs) return undefined
    setUrl(null)
    return ctx.thumbs.request(kind, dir, ctx.images, ctx.imagesKey, setUrl)
    // the part's own values decide what it shows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.thumbs, ctx.imagesKey, kind, key])
  const { w, h } = TILE[kind]
  return (
    <span className="thumb" style={{ width: '100%', maxWidth: w, aspectRatio: `${w} / ${h}` }}>
      {url ? <img src={url} alt="" draggable={false} /> : <span className="thumb-wait" />}
    </span>
  )
}

function Section({ title, count, children }) {
  return (
    <section className="lib-section">
      <header>
        <h2>
          {title}
          {count !== undefined && <span>{count}</span>}
        </h2>
      </header>
      {children}
    </section>
  )
}

// one part: its picture (in the colourway it's on, if it's the one on the desk) and its colours
function Tile({ kind, label, item, on, way, ctx, onPick }) {
  const dir = useMemo(() => (on && way ? withColourway(item.dir, kind, way) : item.dir), [on, way, item, kind])
  const name = on && way ? item.ways[way].name : item.name
  return (
    <div className={`tile${on ? ' on' : ''}`}>
      <button className="tile-face" onClick={() => onPick(kind, item.key, 0)} title={`${label}: ${item.name}`}>
        <Thumb kind={kind} dir={dir} ctx={ctx} />
        <span className="tile-name">{name}</span>
      </button>
      <div className="tile-ways" role="radiogroup" aria-label={`${item.name} colourways`}>
        {item.ways.map((w, i) => (
          <button
            key={i}
            className="way"
            role="radio"
            aria-checked={on && way === i}
            title={i === 0 ? `${item.name}, as designed` : `${item.name} in ${w.name.toLowerCase()}`}
            style={{ '--c': w.color, '--a': w.accent || w.color }}
            onClick={() => onPick(kind, item.key, i)}
          />
        ))}
      </div>
    </div>
  )
}

function Library({ ctx, catalogue, picked, ways, onPick }) {
  const grid = (kind, label) => (
    <Section title={label} count={catalogue[kind].length}>
      <div className={`grid grid-${kind}`}>
        {catalogue[kind].map((item) => (
          <Tile key={item.key} kind={kind} label={label} item={item} on={picked[kind] === item.key} way={picked[kind] === item.key ? ways[kind] || 0 : 0} ctx={ctx} onPick={onPick} />
        ))}
      </div>
    </Section>
  )
  return (
    <aside className="library">
      {grid('envelope', 'Envelopes')}
      {grid('stamp', 'Stamps')}
      {grid('letter', 'Letters')}
    </aside>
  )
}

export default memo(Library)
