// A still of the bottle from the shared offscreen engine (engines.js's queue): the product shot,
// upright with the neck up. While it's being drawn: a quiet black tile. Drawn ones are cached by
// the design, so the same look is drawn once however often (and wherever) it shows.
//
// `keep`: while a new look is drawing, keep showing the last one (the lineup does; a thumbnail
// always belongs to one design, so it doesn't need to).
import { useEffect, useMemo, useRef, useState } from 'react'
import { THUMB_PT, cached, pixelRatio, renderKey, request } from './engines.js'

export default function Render({ design, pt = THUMB_PT, keep = false, className = 'b-thumb' }) {
  const px = Math.round(pt * pixelRatio())
  const key = useMemo(() => renderKey(design, px), [design, px])
  const [got, setGot] = useState(() => ({ key, url: cached(key) || null }))
  // fade in only what arrives while this one is on screen (the lab remounts thumbnails often;
  // a cached one must simply be there)
  const [bornEmpty] = useState(() => !cached(key))
  const ref = useRef(null)
  const now = cached(key) || (got.key === key ? got.url : null)
  const url = now || (keep ? got.url : null)
  useEffect(() => {
    if (cached(key)) return undefined
    return request(key, design, px, ref.current, (u) => setGot({ key, url: u }))
  }, [key])
  // (`fade` never changes for a mounted one, so its fade-in can't replay)
  const state = `${bornEmpty ? ' fade' : ''}${!url ? ' wait' : !now ? ' stale' : ''}`
  return (
    <span ref={ref} className={`${className}${state}`} aria-hidden="true">
      {url ? <img src={url} alt="" draggable={false} decoding="sync" /> : null}
    </span>
  )
}
