import { useCallback, useSyncExternalStore } from "react"
import { APPEARANCE_KEY, chromeAppearance } from "./preferences"
import type { Appearance } from "./preferences"
import type { Picks } from "./types"

/**
 * The two ends of a desktop version: the frame shows the version's app (its own page, `app` in src/prototype.tsx) in
 * a browser window, an iframe on the same origin, and the two keep each other up to date by message.
 *
 * - The frame tells the app where to go when a screen is picked in the sidebar, by Back and Next or ← and →, and what
 *   is picked in the pills.
 * - The app tells the frame where it went, so the sidebar marks the screen whose route matches best.
 * - The app can make a pick itself (`setFramePick`), when its own control changes something a pill shows (the app's
 *   own light / dark switch and the Theme pill), so the two never disagree.
 *
 * - The app's <html> carries the chrome's light or dark as `data-frame-appearance`, for a page that's part of the
 *   frame's look rather than the product's (a round's canvas). The product's own light / dark is a choice, never this.
 *
 * The app's half is the hooks below: `useFrameRoute()` for the hash route, `useFramePicks()` for the pills,
 * `useFrameAppearance()` for the chrome's light or dark. Its root element carries `data-proto-screen`, the box comments
 * pin to. Opened on its own (no frame around it), the app still works: it reads its picks from `?picks=`, moves by its
 * own hash, and follows the appearance last picked in a frame, else the system's.
 */
export type ToApp = { proto: "go"; route: string } | { proto: "picks"; picks: Picks }
export type ToFrame = { proto: "route"; route: string } | { proto: "ready" } | { proto: "pick"; choice: string; option: string }

/** The address's hash as a route: "/settings?tab=billing" (an empty one is "/") */
export const routeOf = (hash: string) => decodeURIComponent(hash.replace(/^#/, "")) || "/"

/* ---------- The app's half ---------- */

const inFrame = typeof window !== "undefined" && window.parent !== window
const toFrame = (m: ToFrame) => {
  if (inFrame) window.parent.postMessage(m, window.location.origin)
}

function readPicks(): Picks {
  try {
    const raw = new URLSearchParams(window.location.search).get("picks")
    return raw ? (JSON.parse(raw) as Picks) : {}
  } catch {
    return {}
  }
}
let picks: Picks = typeof window === "undefined" ? {} : readPicks()
const pickListeners = new Set<() => void>()

if (typeof window !== "undefined") {
  window.addEventListener("message", (e: MessageEvent<ToApp>) => {
    if (e.origin !== window.location.origin || e.source !== window.parent || !e.data || typeof e.data !== "object") return
    if (e.data.proto === "go") {
      const next = `#${e.data.route}`
      if (window.location.hash !== next) window.location.hash = next
    } else if (e.data.proto === "picks") {
      picks = e.data.picks
      ;(window as Window & { __protoPicks?: Picks }).__protoPicks = picks
      pickListeners.forEach((l) => l())
    }
  })
  window.addEventListener("hashchange", () => toFrame({ proto: "route", route: routeOf(window.location.hash) }))
  toFrame({ proto: "ready" })
}

const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}
const currentRoute = () => routeOf(window.location.hash)

/** The app's route (its hash), and a way to another one. The frame hears about every move */
export function useFrameRoute(): [route: string, navigate: (to: string, opts?: { replace?: boolean }) => void] {
  const route = useSyncExternalStore(subscribeHash, currentRoute, currentRoute)
  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (opts?.replace) {
      history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}#${to}`)
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    } else window.location.hash = `#${to}`
  }, [])
  return [route, navigate]
}

/**
 * A pick made in the app: the pill beside the window follows it (and the app's picks change at once, with or without a
 * frame around it). For an app control that does what a pill does, like the app's own appearance switch
 */
export function setFramePick(choice: string, option: string) {
  if (picks[choice] === option) return
  picks = { ...picks, [choice]: option }
  ;(window as Window & { __protoPicks?: Picks }).__protoPicks = picks
  pickListeners.forEach((l) => l())
  toFrame({ proto: "pick", choice, option })
}

const subscribePicks = (onChange: () => void) => {
  pickListeners.add(onChange)
  return () => pickListeners.delete(onChange)
}
const currentPicks = () => picks

/** The pills' picks, by choice id, kept up to date as they change */
export function useFramePicks(): Picks {
  return useSyncExternalStore(subscribePicks, currentPicks, currentPicks)
}

/*
 * The chrome's light or dark, read straight off the frame's <html> (the page shares its origin, so it can), set on the
 * page's own <html> before anything renders, so its CSS never opens in the wrong one, and watched as it changes.
 */
/** The frame's <html>: the window's around this page, or this one's (the frame itself, or a page on its own) */
const frameRoot = (): HTMLElement | null => {
  try {
    return window.parent.document.documentElement
  } catch {
    return null
  }
}
function readAppearance(): Appearance {
  const theirs = frameRoot()?.dataset.appearance
  return theirs === "light" || theirs === "dark" ? theirs : chromeAppearance()
}
let appearance: Appearance = typeof window === "undefined" ? "light" : readAppearance()
const appearanceListeners = new Set<() => void>()
function syncAppearance() {
  const next = readAppearance()
  document.documentElement.dataset.frameAppearance = next
  if (next === appearance) return
  appearance = next
  appearanceListeners.forEach((l) => l())
}

if (typeof window !== "undefined") {
  document.documentElement.dataset.frameAppearance = appearance
  let unwatch: (() => void) | null = null
  const watch = () => {
    unwatch?.()
    const root = frameRoot()
    if (!root) return
    const observer = new MutationObserver(syncAppearance)
    observer.observe(root, { attributes: true, attributeFilter: ["data-appearance"] })
    unwatch = () => observer.disconnect()
  }
  watch()
  // a page that goes leaves the frame's <html> alone; one that comes back from the back / forward cache looks again
  window.addEventListener("pagehide", () => unwatch?.())
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return
    watch()
    syncAppearance()
  })
  // on its own: a frame in another tab, or the system, changing it
  window.addEventListener("storage", (e) => {
    if (e.key === APPEARANCE_KEY || e.key === null) syncAppearance()
  })
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncAppearance)
}

const subscribeAppearance = (onChange: () => void) => {
  appearanceListeners.add(onChange)
  return () => appearanceListeners.delete(onChange)
}
const currentAppearance = () => appearance

/**
 * The chrome's light or dark (the sidebar's sun / moon, ⌘⇧L), for a page that's part of the frame's look: a round's
 * canvas. CSS needn't ask: the page's <html> carries it, `:root[data-frame-appearance="dark"] { … }`
 */
export function useFrameAppearance(): Appearance {
  return useSyncExternalStore(subscribeAppearance, currentAppearance, currentAppearance)
}

/* ---------- The frame's half ---------- */

/**
 * The screen a route belongs to: the one whose own route it is; else, of those on the same path, the one with the most
 * query pairs in common; else one in the same part of the app (the path's first step: "/stock/NVDA" goes with
 * "/stock/AAPL"); else none
 */
export function screenForRoute(route: string, screens: { id: string; route?: string }[]): string | null {
  const split = (r: string) => {
    const [path, query = ""] = r.split("?")
    return { path: path || "/", query: new URLSearchParams(query) }
  }
  const first = (path: string) => path.split("/").filter(Boolean)[0] ?? ""
  const at = split(route)
  let best: { id: string; score: number } | null = null
  for (const s of screens) {
    if (s.route === undefined) continue
    if (s.route === route) return s.id
    const them = split(s.route)
    let score: number
    if (them.path === at.path) {
      score = 2
      them.query.forEach((v, k) => { score += at.query.get(k) === v ? 1 : -1 })
    } else if (first(them.path) && first(them.path) === first(at.path)) score = 1
    else continue
    if (!best || score > best.score) best = { id: s.id, score }
  }
  return best && best.score > 0 ? best.id : null
}
