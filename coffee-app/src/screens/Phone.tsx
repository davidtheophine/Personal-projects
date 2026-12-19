import type { ScreenProps } from "../frame/types"
import { BAGS } from "../brew/data"
import type { BagId, StateId } from "../brew/types"
import { directionOf } from "../directions"
import type { PhoneScreen } from "../directions/types"

/**
 * The Screens version's one screen component: it draws the picked direction's own Phone. Home and the Brew sheet are
 * both this; the direction's Phone tells the frame when it moved by itself (follow), so the sidebar keeps up.
 */
function DirectionPhone({ picks, follow, screen }: ScreenProps & { screen: PhoneScreen }) {
  const d = directionOf(picks.direction)
  const state = (picks.state ?? "ready") as StateId
  const bag = BAGS[(picks.bag ?? "geisha") as BagId] ?? BAGS.geisha
  const { Phone } = d
  return <Phone key={`${d.id}/${state}/${bag.id}`} screen={screen} state={state} bag={bag} onScreen={(s) => follow(s)} />
}

export const HomeScreen = (p: ScreenProps) => <DirectionPhone {...p} screen="home" />
export const BrewScreen = (p: ScreenProps) => <DirectionPhone {...p} screen="brew" />
