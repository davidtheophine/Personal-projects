import { useEffect, useState } from 'react'
import { Linking } from 'react-native'

// Development-only deep links, for simulator screenshots and checks:
//   ?hub=<id>                open a prototype at full screen, no animation
//   &hubCover                hide the hub's own chrome (for cover shots)
//   ?hubAt=<n>               start with card n in focus
//   ?hubFreeze=open:<t>      hold the open transition at t (0 card .. 1 full)
//   ?hubFreeze=close:<t>     hold the close transition at t (0 full .. 1 card)
//   ?hubDrag=<pt>            hold an edge drag at that many points
//   ?hubPlay=<n>             tap card n open, then close it (bursts of the real thing)
//   ?hubTour[=<rounds>]      open and close every prototype, twice by default
//   &hubSkip=<id,id>         ...except these (Sand stalls the Simulator's CPU GL)
//
// The launch URL stays the same for the whole process and every prototype
// reads it too, so these keys all start with "hub", which none of them use.
// In a published update __DEV__ is false and nothing is read.
export function useHubLinks() {
  const [links, setLinks] = useState(__DEV__ ? null : {})
  useEffect(() => {
    if (!__DEV__) return
    let live = true
    Linking.getInitialURL()
      .then((url) => live && setLinks(parseHubLinks(url)))
      .catch(() => live && setLinks({}))
    return () => {
      live = false
    }
  }, [])
  return links
}

export function parseHubLinks(url) {
  const out = {}
  const query = (url ?? '').split('?')[1] ?? ''
  for (const part of query.split('&')) {
    if (!part) continue
    const eq = part.indexOf('=')
    const key = eq < 0 ? part : part.slice(0, eq)
    if (!key.startsWith('hub')) continue
    let value = eq < 0 ? '' : part.slice(eq + 1)
    try {
      value = decodeURIComponent(value)
    } catch {}
    out[key] = value
  }
  return out
}
