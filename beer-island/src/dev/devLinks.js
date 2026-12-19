import { useEffect, useRef } from 'react'
import { Linking, Platform } from 'react-native'

/**
 * Dev-only deep links, so the iOS Simulator (which can open a URL but can't tap or swipe) and
 * the web screenshots can be put into any state. Expo Go hands the app everything after "/--/":
 *
 *   xcrun simctl openurl <udid> "exp://127.0.0.1:<port>/--/?state=open&renderScale=0.3"
 *   web: http://localhost:<port>/?state=cc
 *
 *   state        home | cc | cc-half[:<p>] | open | opening:<t 0..1, frozen> | compact | arrived
 *                (home: the lock screen, also START_STATE in config.js when none is given)
 *                (cc-half: the Control Center frozen mid-pull, at p = 0.5 unless given)
 *   beer         on: the beer activity is running (with state=cc: the control shows on)
 *   dir          <deg> force the needle's bearing (clockwise from screen-up; the compact glyph too)
 *   bar          long: the long bar name ("The Wheat Sheaf Tavern & Grill"); any other text: that name
 *   gravity      upright | flat (stands in for the phone's motion)
 *   renderScale  0.25..1, the bottle's render resolution (the Simulator's GL is CPU-only)
 *   glyphs       svg: draw the vector glyphs instead of SF Symbols on iOS (to check them)
 *   demo         the bundled Toronto bars at once, no location (useNearbyBars' demo mode)
 *   glass        <regular|clear>[:<light|dark|auto>[:<tint rrggbbaa>]] the tiles' Liquid Glass
 *   tap          beer: press the beer control (the real handler: on, then the island opens);
 *                in a launch link it fires once things settle
 *   pull         1: pull the Control Center down in code, the way a finger does (drag, release)
 *   shape        circle | card: which island the beer opens (the lock screen's switch)
 *   clean        1: start with the prototype's controls hidden (the switch's eye)
 *   heading      <deg> face that way (the web and the Simulator have no compass): the needle and
 *                the circle's compass card follow
 *   swipe        next | prev: turn the open island's page, the way a released swipe does (in a
 *                launch link, once the spin has landed: ?tap=beer&swipe=next)
 *   ring         1: a 0.5-pt white hairline round the resting pill, to check it on the phone
 *
 * Inert outside __DEV__ (published updates) and without query params. Keys never start with
 * `hub` (Playground's hub uses those).
 */
export function parseDevLink(url) {
  if (!url) return null
  const q = url.indexOf('?')
  if (q < 0) return null
  const params = {}
  for (const pair of url.slice(q + 1).split('#')[0].split('&')) {
    if (!pair) continue
    const eq = pair.indexOf('=')
    const key = decodeURIComponent(eq < 0 ? pair : pair.slice(0, eq))
    if (key.startsWith('hub')) continue
    params[key] = eq < 0 ? '' : decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' '))
  }
  return Object.keys(params).length ? params : null
}

const STATES = ['home', 'cc', 'cc-half', 'open', 'opening', 'compact', 'arrived']

/** Normalize raw params into the shell's dev options (anything invalid is dropped). */
export function readDevLink(params) {
  const out = {}
  if (!params) return out
  if (params.state) {
    const [name, arg] = String(params.state).split(':')
    if (STATES.includes(name)) {
      out.state = name
      if (name === 'opening' || name === 'cc-half') {
        const t = Number(arg)
        out.t = arg !== undefined && Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0.5
      }
    }
  }
  if (params.beer === 'on' || params.beer === '1') out.beer = true
  if (params.dir != null && params.dir !== '') {
    const d = Number(params.dir)
    if (Number.isFinite(d)) out.dir = d
  }
  if (params.bar) out.bar = params.bar
  if (params.gravity === 'upright' || params.gravity === 'flat') out.gravity = params.gravity
  if (params.renderScale != null) {
    const s = Number(params.renderScale)
    if (Number.isFinite(s)) out.renderScale = Math.min(1, Math.max(0.25, s))
  }
  if (params.glyphs === 'svg' || params.glyphs === 'sf') out.glyphs = params.glyphs
  if (params.demo === '' || params.demo === '1' || params.demo === 'on') out.demo = true
  if (params.tap === 'beer') out.tap = 'beer'
  if (params.pull === '1' || params.pull === '') out.pull = true
  if (params.swipe === 'next' || params.swipe === 'prev') out.swipe = params.swipe
  if (params.shape === 'circle' || params.shape === 'card') out.shape = params.shape
  if (params.clean === '' || params.clean === '1') out.clean = true
  if (params.heading != null && params.heading !== '') {
    const h = Number(params.heading)
    if (Number.isFinite(h)) out.heading = ((h % 360) + 360) % 360
  }
  if (params.ring !== undefined) out.ring = params.ring !== '0'
  if (params.glass) {
    // glass=<regular|clear>[:<light|dark|auto>[:<tint, e.g. ffffff22>]]
    const [style, scheme, tint] = String(params.glass).split(':')
    out.glass = {}
    if (style === 'regular' || style === 'clear') out.glass.style = style
    if (scheme === 'light' || scheme === 'dark' || scheme === 'auto') out.glass.scheme = scheme
    if (tint && /^[0-9a-fA-F]{6,8}$/.test(tint)) out.glass.tint = `#${tint}`
  }
  return out
}

/** The launch link, synchronously where that's possible (the web's page URL), else null. */
export function webLaunchLink() {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return null
  return readDevLink(parseDevLink(window.location.search || ''))
}

/** The launch link on native: Expo Go's initial URL (resolves to {} without one). */
export function nativeLaunchLink() {
  if (!__DEV__ || Platform.OS === 'web') return Promise.resolve({})
  return Linking.getInitialURL()
    .then((url) => readDevLink(parseDevLink(url)))
    .catch(() => ({}))
}

/** Calls `handler(options)` for links opened while the app runs (native; the web reloads). */
export function useDevLinks(handler) {
  const ref = useRef(handler)
  ref.current = handler
  useEffect(() => {
    if (!__DEV__ || Platform.OS === 'web') return undefined
    const sub = Linking.addEventListener('url', (event) => {
      const params = parseDevLink(event.url)
      if (params) ref.current(readDevLink(params))
    })
    return () => sub.remove()
  }, [])
}
