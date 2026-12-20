import { useCallback, useSyncExternalStore } from "react"

/**
 * The frame's view preferences, as Leo's playground keeps them (src/shell/preferences.ts): attributes on <html>, so its
 * CSS can animate them (and a page in an iframe can read them too), remembered across visits in localStorage. The keys
 * are shared by every prototype built from the starter, so the chrome follows you from one to the next.
 * - data-sidebar: the sidebar card open or closed (⌘.).
 * - data-appearance: the chrome light or dark (⌘⇧L), following the system until picked. The screens keep their own
 *   Light / Dark, a choice under the phone. A desktop version's page gets the chrome's too, as data-frame-appearance
 *   (bridge.ts), for a page that's part of the frame's look, like a round's canvas.
 * - data-view: the screens in a phone, or on their own.
 */
const SIDEBAR_KEY = "proto-frame-sidebar"
export const APPEARANCE_KEY = "proto-frame-appearance"
const VIEW_KEY = "proto-frame-view"
const drawerQuery = "(max-width: 760px)"
const darkQuery = "(prefers-color-scheme: dark)"

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* the choice still lasts for this page */
  }
}
const root = () => document.documentElement

export type Appearance = "light" | "dark"
export type View = "phone" | "screen"

function storedAppearance(): Appearance | null {
  const v = read(APPEARANCE_KEY)
  return v === "light" || v === "dark" ? v : null
}
/** The chrome's appearance as the frame starts it: the one last picked, else the system's */
export const chromeAppearance = (): Appearance => storedAppearance() ?? (matchMedia(darkQuery).matches ? "dark" : "light")
function applyAppearance() {
  root().dataset.appearance = chromeAppearance()
}

/** Before the first paint, so nothing opens moving */
export function applyStoredPreferences() {
  root().dataset.sidebar = !matchMedia(drawerQuery).matches && read(SIDEBAR_KEY) !== "closed" ? "open" : "closed"
  root().dataset.view = read(VIEW_KEY) === "screen" ? "screen" : "phone"
  applyAppearance()
}

function watch(attr: string, extra?: (onChange: () => void) => () => void) {
  return (onChange: () => void) => {
    const observer = new MutationObserver(onChange)
    observer.observe(root(), { attributes: true, attributeFilter: [attr] })
    const stop = extra?.(onChange)
    return () => {
      observer.disconnect()
      stop?.()
    }
  }
}

const subscribeAppearance = watch("data-appearance", () => {
  // no choice yet: follow the system as it changes
  const media = matchMedia(darkQuery)
  const onSystem = () => storedAppearance() === null && applyAppearance()
  media.addEventListener("change", onSystem)
  return () => media.removeEventListener("change", onSystem)
})
const currentAppearance = (): Appearance => (root().dataset.appearance === "dark" ? "dark" : "light")

export function useAppearance() {
  const appearance = useSyncExternalStore(subscribeAppearance, currentAppearance, currentAppearance)
  const toggle = useCallback(() => {
    const next: Appearance = currentAppearance() === "dark" ? "light" : "dark"
    write(APPEARANCE_KEY, next)
    root().dataset.appearance = next
  }, [])
  return { appearance, toggle }
}

const subscribeSidebar = watch("data-sidebar")
const sidebarOpen = () => root().dataset.sidebar !== "closed"

export function useSidebar() {
  const open = useSyncExternalStore(subscribeSidebar, sidebarOpen, sidebarOpen)
  const toggle = useCallback(() => {
    const next = root().dataset.sidebar === "closed"
    root().dataset.sidebar = next ? "open" : "closed"
    // only a wide window's choice is kept; a phone always starts with its drawer away
    if (!matchMedia(drawerQuery).matches) write(SIDEBAR_KEY, next ? "open" : "closed")
  }, [])
  return { open, toggle }
}

const subscribeView = watch("data-view")
const currentView = (): View => (root().dataset.view === "screen" ? "screen" : "phone")

export function useView() {
  const view = useSyncExternalStore(subscribeView, currentView, currentView)
  const set = useCallback((v: View) => {
    write(VIEW_KEY, v)
    root().dataset.view = v
  }, [])
  return { view, set }
}
