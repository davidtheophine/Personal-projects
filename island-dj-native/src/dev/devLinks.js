import { useEffect, useRef } from 'react'
import { Linking } from 'react-native'

/**
 * Dev-only deep links, so the iOS Simulator can be put into a state without
 * taps (`xcrun simctl` can open a URL but can't tap). Expo Go hands the app
 * everything after "/--/":
 *
 *   xcrun simctl openurl <udid> "exp://127.0.0.1:<port>/--/?island=grid&mode=genre&panel=closed"
 *
 *   island = compact | expanded | grid   (DynamicIsland)
 *   mode   = genre | albums              (which picker the grid shows, App)
 *   panel  = open | closed               (the bottom dev panel, ControlPanel)
 *
 * Inert outside __DEV__ (so in published updates) and without query params,
 * so ordinary launches never reach it.
 */
export function parseDevLink(url) {
  const q = url.indexOf('?')
  if (q < 0) return null
  const params = {}
  for (const pair of url.slice(q + 1).split('&')) {
    if (!pair) continue
    const eq = pair.indexOf('=')
    const key = decodeURIComponent(eq < 0 ? pair : pair.slice(0, eq))
    params[key] = eq < 0 ? '' : decodeURIComponent(pair.slice(eq + 1))
  }
  return Object.keys(params).length ? params : null
}

// Calls `handler(params)` for the launch URL and for any URL opened later.
// The handler is read through a ref, so callers can pass an inline function.
export function useDevLinks(handler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    if (!__DEV__) return undefined
    const fire = (url) => {
      const params = url ? parseDevLink(url) : null
      if (params) ref.current(params)
    }
    Linking.getInitialURL().then(fire).catch(() => {})
    const sub = Linking.addEventListener('url', (event) => fire(event.url))
    return () => sub.remove()
  }, [])
}
