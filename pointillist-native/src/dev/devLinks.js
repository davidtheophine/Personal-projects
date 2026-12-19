import { useEffect } from 'react'
import { Linking } from 'react-native'

/**
 * Dev-only deep links, so the iOS Simulator can be driven without taps.
 *
 * The Simulator has no camera, which makes a still from the camera roll the only
 * way to see the shader there — and `xcrun simctl openurl` is the only input
 * that needs no UI automation. So this feeds a file through exactly the code a
 * real pick runs (`loadStill`), and sets UI state for screenshots:
 *
 *   exp://127.0.0.1:<port>/--/?still=fixture:<file in Paths.cache>&raw=1
 *                             &mode=1&sheet=open&size=30&colour=1.5&palette=5&paper=1
 *                             &dev=open&capture=1&shape=2&turn=90&turnMs=12000
 *
 * `raw=1` skips the normalisation step and hands the original file straight to
 * expo-gl — a diagnostic, never something the app does. Inert outside __DEV__
 * and inert without query parameters, so ordinary launches never reach it.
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

export function useDevLinks(handler) {
  useEffect(() => {
    if (!__DEV__) return undefined
    const fire = (url) => {
      const params = url ? parseDevLink(url) : null
      if (params) handler(params)
    }
    Linking.getInitialURL().then(fire).catch(() => {})
    const sub = Linking.addEventListener('url', (event) => fire(event.url))
    return () => sub.remove()
  }, [handler])
}
