import { useRef } from "react"
import type { ScreenProps } from "../frame/types"
import { KEYS, R4App, type Ideas } from "../round4"
import { MACHINE_STATES } from "../round4/data"
import type { View } from "../round4/types"

/**
 * Round 4's one screen component: the whole app, starting on the view the sidebar names. When the app moves on by
 * itself (a word tapped, Brew, a page opened) it calls follow, so the sidebar keeps up without starting it afresh; a
 * pick in the sidebar the app didn't make starts it again there.
 */
export function R4Screen({ picks, follow, screen }: ScreenProps) {
  const want = screen as View
  const reported = useRef<View>(want)
  const seen = useRef<View>(want)
  const gen = useRef(0)
  if (want !== seen.current) {
    seen.current = want
    if (want !== reported.current) gen.current++
    reported.current = want
  }
  const coffee = picks["r4-coffee"]
  const state = picks["r4-machine"]
  const machine = MACHINE_STATES.find((m) => m.id === state)?.machine
  const ideas: Ideas = Object.fromEntries(KEYS.map((k) => [k.id, picks[`r4-k-${k.id}`]]))
  return (
    <R4App
      key={`${gen.current}/${coffee}/${state}`}
      view={want}
      ideas={ideas}
      skin={picks["r4-skin"]}
      order={coffee ? { coffee } : undefined}
      machine={machine}
      onView={(v) => {
        reported.current = v
        follow(v)
      }}
    />
  )
}
