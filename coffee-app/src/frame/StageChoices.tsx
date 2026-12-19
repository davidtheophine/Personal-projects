import { PillMenu } from "./Frame"
import type { Choice, Picks } from "./types"

/**
 * A version's choices for the screen on show (Data, Theme …), with the prototype in the panel: under the phone, or
 * under a desktop version's window. Never in the sidebar card, where they read as the frame's own (David, Nov 19). The comments read the version off these pills, so they're always in the page while a version shows
 */
export function StageChoices({ choices, picks, onPick }: { choices: Choice[]; picks: Picks; onPick: (choice: string, option: string) => void }) {
  if (!choices.length) return null
  return (
    <div className="frame-versions">
      {choices.map((c) => (
        <PillMenu key={c.id} label={c.label} name={c.name} options={c.options} value={picks[c.id] ?? c.default} onChange={(o) => onPick(c.id, o)} />
      ))}
    </div>
  )
}
