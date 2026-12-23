import { H, Words } from "../kit"
import { cue, centre, piece, T, WHITE } from "../shared"
import type { Scene } from "../shared"

/* A: the open. White, then two lines, one at a time */
function Open({ t }: { t: number }) {
  return (
    <div style={{ position: "absolute", inset: 0, background: WHITE }}>
      <div style={centre(H / 2 - 28)}>
        <Words t={t} at={0.3} out={1.6} text="Eight months at Wealthsimple." lead={["Wealthsimple"]} />
      </div>
      <div style={centre(H / 2 - 28)}>
        <Words t={t} at={1.9} out={T.montage - 0.36} text="Designing and building the details." lead={["details"]} />
      </div>
    </div>
  )
}

export const OPEN: Scene = {
  id: "open",
  label: "Open",
  from: T.open,
  to: T.montage,
  Render: ({ t }) => <Open t={t} />,
  beats: [
    { id: "r4-open", t: 1.1, label: "Eight months", note: "White. The first line comes into focus a word at a time, Wealthsimple in full ink." },
    { id: "r4-details", t: 2.7, label: "The details", note: "The second line, the same way: designing and building the details." },
  ],
  words: [piece("w-eight", 0.3, 1.6, "Eight months at Wealthsimple."), piece("w-details", 1.9, T.montage, "Designing and building the details.")],
  cues: [cue("c-open-first", 0.3, "tone", "the first line comes in"), cue("c-open-second", 1.9, "tone", "the second line"), cue("c-open-cut", T.montage, "cut", "white cuts to the first phone")],
}
