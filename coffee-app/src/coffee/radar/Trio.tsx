import type { ComponentType } from "react"
import type { FrameSpec } from "../../directions/types"
import { MarkBox } from "../context/Screens"
import { familyColour, roastOf, settingsLine, THREE } from "../data"
import f from "../frames.module.css"
import { MARK_BOX, type MarkProps } from "../types"
import s from "./radar.module.css"

/**
 * The three coffees at hero size, as the shared trio draws them (frames.tsx), with one line more: the notes, each
 * beside its family's colour, so the gradient can be read back to the words.
 */
export const radarTrio = (Mark: ComponentType<MarkProps>, id = "trio", name = "The three coffees"): FrameSpec => ({
  id,
  name,
  group: "The coffee",
  w: 48 * 2 + MARK_BOX.hero.w * 3 + 48 * 2,
  h: 494,
  fill: "#fff",
  render: () => (
    <div className={f.trio}>
      {THREE.map((c) => (
        <div key={c.id} className={f.col}>
          <MarkBox Mark={Mark} coffee={c} size="hero" />
          <div className={f.words}>
            <b>{c.name}</b>
            <span className={f.dim}>
              {c.roaster} · {c.country} · {c.process} · {roastOf(c.roast).name}
            </span>
            <span className={s.notes}>
              {c.notes.map((n) => (
                <span key={n.word} className={s.note}>
                  <i style={{ background: familyColour(n.family) }} />
                  {n.word}
                </span>
              ))}
            </span>
            <span className={f.figure}>{settingsLine(c)}</span>
          </div>
        </div>
      ))}
    </div>
  ),
})
