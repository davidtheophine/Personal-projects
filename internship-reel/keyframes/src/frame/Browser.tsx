import { useEffect, useRef, useState } from "react"
import type { RefObject } from "react"
import { forwardShortcuts } from "./Frame"
import { routeOf, screenForRoute } from "./bridge"
import type { ToApp, ToFrame } from "./bridge"
import { useView } from "./preferences"
import { StageChoices } from "./StageChoices"
import type { Choice, Picks, Version } from "./types"
import "./browser.css"

/**
 * A desktop version's stage: its app (`version.app`, a page of its own) in a browser window that fills the panel at
 * 1:1, so the page lays itself out for that window as the real one would for a browser of that size. The app runs in
 * an iframe on the same origin, so its styles, popovers and breakpoints stay its own; src/frame/bridge.ts keeps the two
 * in step:
 * - a screen picked here (the sidebar, ← and →) sends the app to its route;
 * - the app moving on marks the screen whose route matches best, without sending it anywhere;
 * - the pills' picks reach the app as they change, and a pick the app makes itself (its own light / dark switch, say)
 *   moves the pill.
 * Comments pin into the page through `frameRef` (src/frame/Comments.tsx reads the iframe's document). The version's
 * choices sit under the window, in the room it leaves them (StageChoices.tsx); with none, it takes the panel's height.
 */
export function DesktopStage({ version, screen, visit, picks, onPick, follow, frameRef, choices = [] }: {
  version: Version
  screen: string
  visit: number
  picks: Picks
  /** a pick the app made itself */
  onPick: (choice: string, option: string) => void
  /** mark a screen as the one on show, without sending the app there (it's already there) */
  follow: (id: string) => void
  frameRef: RefObject<HTMLIFrameElement | null>
  /** the version's choices for the screen: under the window, which leaves them room (none: the window takes the panel) */
  choices?: Choice[]
}) {
  const { view } = useView()
  const screens = version.groups.flatMap((g) => g.screens)
  const current = screens.find((s) => s.id === screen) ?? screens[0]
  const routeFor = (id: string) => screens.find((s) => s.id === id)?.route ?? "/"
  // the page opens once, on the screen and picks it starts with; afterwards they travel by message
  const [src] = useState(() => `${version.app ?? "app.html"}?picks=${encodeURIComponent(JSON.stringify(picks))}#${routeFor(current.id)}`)
  const [route, setRoute] = useState(() => routeFor(current.id))

  const post = (m: ToApp) => frameRef.current?.contentWindow?.postMessage(m, window.location.origin)
  const live = useRef({ screen: current.id, picks, screens, follow, onPick, choices: version.choices ?? [] })
  live.current = { screen: current.id, picks, screens, follow, onPick, choices: version.choices ?? [] }
  /** the screen the app last went to by itself: marking it doesn't send the app anywhere */
  const fromApp = useRef<string | null>(null)

  // the comments file a pin under the screen on show
  const stamp = (id: string | null) => {
    const win = frameRef.current?.contentWindow as (Window & { __cur?: string }) | null | undefined
    if (win) win.__cur = id ?? undefined
  }

  // the app speaks: it's ready (a reload too), or it moved
  useEffect(() => {
    const onMessage = (e: MessageEvent<ToFrame>) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow || !e.data || typeof e.data !== "object") return
      if (e.data.proto === "ready") {
        post({ proto: "picks", picks: live.current.picks })
        stamp(live.current.screen)
      } else if (e.data.proto === "pick") {
        // only a choice the version has, and one of its options
        const { choice, option } = e.data
        const c = live.current.choices.find((x) => x.id === choice)
        if (c && c.options.some((o) => o.id === option) && live.current.picks[choice] !== option) live.current.onPick(choice, option)
      } else if (e.data.proto === "route") {
        setRoute(e.data.route)
        const id = screenForRoute(e.data.route, live.current.screens)
        stamp(id)
        if (id && id !== live.current.screen) {
          fromApp.current = id
          live.current.follow(id)
        }
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [frameRef])

  // a screen picked here: the app goes to its route (not when the app itself just went there)
  const lastVisit = useRef(visit)
  useEffect(() => {
    const again = visit !== lastVisit.current
    lastVisit.current = visit
    if (!again && fromApp.current === current.id) return
    fromApp.current = null
    const to = routeFor(current.id)
    setRoute(to)
    stamp(current.id)
    post({ proto: "go", route: to })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.id, visit])

  // the pills' picks, as they change
  useEffect(() => { post({ proto: "picks", picks }) }, [picks]) // eslint-disable-line react-hooks/exhaustive-deps

  // ⌘ shortcuts work with the page focused; the comment layer hears C and Escape in it on its own
  const [unforward, setUnforward] = useState<(() => void) | null>(null)
  useEffect(() => () => unforward?.(), [unforward])
  const onLoad = () => {
    unforward?.()
    setUnforward(() => forwardShortcuts(frameRef.current?.contentWindow ?? null))
    const win = frameRef.current?.contentWindow
    if (win) setRoute(routeOf(win.location.hash))
  }

  return (
    <div className={`desk-area${choices.length ? "" : " is-bare-foot"}`}>
      <div className={`browser${view === "screen" ? " is-bare" : ""}`}>
        <div className="browser-bar" aria-hidden>
          <span className="browser-lights"><i /><i /><i /></span>
          <span className="browser-address">{`${version.address ?? ""}${route}`}</span>
        </div>
        <iframe ref={frameRef} className="browser-page" src={src} title={version.title ?? "Prototype"} onLoad={onLoad} />
      </div>
      <StageChoices choices={choices} picks={picks} onPick={(c, o) => onPick(c, o)} />
    </div>
  )
}
