import { useRef } from "react"
import { BAGS } from "../brew/data"
import type { BagId } from "../brew/types"
import type { ScreenProps } from "../frame/types"
import { r2Of } from "../round2"
import type { HomeState, Sheet } from "../round2/types"

/**
 * Round 2's one screen component: the picked direction's Home, with the sheet the sidebar names open over it
 * (home, settings, brew, coffee, scan). When the app opens or closes a sheet itself it calls follow, so the sidebar
 * keeps up without starting it afresh; a pick in the sidebar the app didn't make starts it again on that sheet.
 */
export function R2Screen({ picks, follow, screen }: ScreenProps) {
  const d = r2Of(picks.direction)
  const state = (picks.state ?? "ready") as HomeState
  const bag = BAGS[(picks.bag ?? "geisha") as BagId] ?? BAGS.geisha
  const want: Sheet = screen === "home" ? null : (screen as Sheet)
  const reported = useRef<Sheet>(want)
  const seen = useRef<Sheet>(want)
  const gen = useRef(0)
  if (want !== seen.current) {
    seen.current = want
    if (want !== reported.current) gen.current++
    reported.current = want
  }
  const { Phone } = d
  return (
    <Phone
      key={`${d.id}/${state}/${bag.id}/${gen.current}`}
      state={state}
      bag={bag}
      sheet={want}
      onSheet={(s) => {
        reported.current = s
        follow(s ?? "home")
      }}
    />
  )
}
