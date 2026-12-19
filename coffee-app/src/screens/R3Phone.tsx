import { useRef } from "react"
import type { ScreenProps } from "../frame/types"
import { PARTS, R3App, type Looks } from "../round3"
import type { View } from "../round3/types"

/**
 * Round 3's one screen component: the app, starting on the view the sidebar names, each part in the look its pill
 * picks. When the app moves on by itself (a word tapped, Brew) it calls follow, so the sidebar keeps up without
 * starting it afresh; a pick in the sidebar the app didn't make starts it again there.
 */
export function R3Screen({ picks, follow, screen }: ScreenProps) {
  const want = screen as View
  const reported = useRef<View>(want)
  const seen = useRef<View>(want)
  const gen = useRef(0)
  if (want !== seen.current) {
    seen.current = want
    if (want !== reported.current) gen.current++
    reported.current = want
  }
  const looks: Looks = Object.fromEntries(PARTS.map((p) => [p.id, picks[`r3-${p.id}`]]))
  const coffee = picks["r3-coffee"]
  return (
    <R3App
      key={`${gen.current}/${coffee}`}
      view={want}
      looks={looks}
      skin={picks["r3-skin"]}
      order={coffee ? { coffee } : undefined}
      onView={(v) => {
        reported.current = v
        follow(v)
      }}
    />
  )
}
