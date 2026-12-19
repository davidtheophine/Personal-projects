// The screen: black glass with the live figure on it. The Engine's one canvas fills it; its size is
// set by the layout and never animates (a resize wipes the canvas), so sheets and the Gallery come
// over it as overlays.
import { useEffect, useRef } from 'react'
import { getSiteView } from './siteView.js'

export default function Screen({ children }) {
  const host = useRef(null)
  useEffect(() => {
    const v = getSiteView()
    const el = host.current
    v.attach(el)
    return () => v.detach(el)
  }, [])
  return (
    <div className="screen">
      <div className="screen-host" ref={host} />
      {children}
    </div>
  )
}
