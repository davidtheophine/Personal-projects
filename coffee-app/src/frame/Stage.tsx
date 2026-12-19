import { useEffect, useRef } from "react"
import type { RefObject } from "react"
import { DesktopStage } from "./Browser"
import { Device, NAV_BUTTONS_H } from "./Device"
import { Icon } from "./Frame"
import { StageChoices } from "./StageChoices"
import { useView } from "./preferences"
import type { Picks, Version } from "./types"

/**
 * A version's stage, in the panel: the screen on show in its phone (or on its own), Back and Next under it, and the
 * version's choices along the panel's foot as Leo's labelled pills. ← and → page through the screens as Back and Next
 * do. Presented, only the choices marked `present` are offered; the rest stay at their defaults. A desktop version
 * shows its app in a browser window instead (Browser.tsx), which loads once: the window is the version's own, keyed by
 * its id.
 */
export function Stage({ version, screen, visit, picks, onPick, go, follow, frameRef, present, onBoard = false }: {
  version: Version
  /** the screen on show, by id */
  screen: string
  /** bumped to start a screen afresh, even the one on show */
  visit: number
  picks: Picks
  onPick: (choice: string, option: string) => void
  go: (id: string) => void
  /** the app (a desktop version's, or a phone screen with its own navigation) moved to a screen by itself: mark it, without sending it there */
  follow: (id: string) => void
  /** a desktop version's page, for the comments */
  frameRef: RefObject<HTMLIFrameElement | null>
  present: boolean
  /** on the canvas (src/frame/canvas/Board.tsx): the phone at 1:1 for the board to zoom, no Back / Next or pills */
  onBoard?: boolean
}) {
  const { view } = useView()
  const screens = version.groups.flatMap((g) => g.screens)
  const at = Math.max(0, screens.findIndex((s) => s.id === screen))
  const current = screens[at]
  const step = (by: number) => {
    const next = screens[at + by]
    if (next) go(next.id)
  }
  const stepNow = useRef(step)
  stepNow.current = step
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return
      // not while typing, in a menu, or on a control that takes arrows of its own
      const t = e.target as Element | null
      if (t?.closest?.("input, textarea, select, [contenteditable], [role='menu'], [role='radiogroup'], [role='slider'], [role='tablist']")) return
      e.preventDefault()
      stepNow.current(e.key === "ArrowRight" ? 1 : -1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  const choices = (version.choices ?? []).filter((c) => (!c.screens || c.screens.includes(current.id)) && (!present || c.present))
  if (version.device === "desktop") {
    // on the canvas, the canvas has the choices
    return <DesktopStage key={version.id} version={version} screen={current.id} visit={visit} picks={picks} onPick={onPick} follow={follow} frameRef={frameRef} choices={onBoard ? [] : choices} />
  }
  const Screen = current.component ?? (() => null)
  // a screen that moved on by itself is marked, if this version has it, without starting afresh
  const followHere = (id: string) => { if (id !== current.id && screens.some((s) => s.id === id)) follow(id) }
  if (onBoard) {
    return (
      <div className="phone-area is-board">
        <Device fixed={1} bare={view === "screen"}>
          <div className="phone" key={visit} data-theme={picks.theme === "dark" ? "dark" : "light"} data-proto-screen>
            <Screen picks={picks} go={go} screen={current.id} follow={followHere} />
          </div>
        </Device>
      </div>
    )
  }
  return (
    <div className="phone-area">
      <div className="phone-wrap">
        <Device below={NAV_BUTTONS_H} bare={view === "screen"}>
          {/* keyed by the visit, not the screen: a pick starts its screen afresh, while a screen drawn by the same
              component (an app with its own navigation) stays mounted as it follows itself to another */}
          {/* data-proto-screen: the screen's root, as a desktop app's is, for the comments and the canvas */}
          <div className="phone" key={visit} data-theme={picks.theme === "dark" ? "dark" : "light"} data-proto-screen>
            <Screen picks={picks} go={go} screen={current.id} follow={followHere} />
          </div>
        </Device>
        <div className="frame-steps">
          <button type="button" onClick={() => step(-1)} disabled={at <= 0}><Icon name="chevron-left" size={12} />Back</button>
          <button type="button" onClick={() => step(1)} disabled={at >= screens.length - 1}>Next<Icon name="chevron-right" size={12} /></button>
        </div>
      </div>
      <StageChoices choices={choices} picks={picks} onPick={onPick} />
    </div>
  )
}
