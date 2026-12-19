import type { ComponentType } from "react"
import type { FrameSpec } from "../../directions/types"
import { MarkBox } from "../context/Screens"
import { roastOf, settingsLine, THREE } from "../data"
import { MARK_BOX, type MarkProps } from "../types"
import f from "./frames.module.css"

type MarkC = ComponentType<MarkProps>

/** A form of the mark for his vote: the three coffees at hero size with their words, on white, then on black */
export const formFrame = (id: string, name: string, Mark: MarkC): FrameSpec => ({
  id,
  name,
  group: "The coffee",
  w: 48 * 2 + MARK_BOX.hero.w * 3 + 48 * 2,
  h: 2 * 430,
  render: () => (
    <div className={f.form}>
      {[false, true].map((dark) => (
        <div key={String(dark)} className={f.band} data-dark={dark || undefined}>
          {THREE.map((c) => (
            <div key={c.id} className={f.col}>
              <MarkBox Mark={Mark} coffee={c} size="hero" dark={dark} />
              <div className={f.words}>
                <b>{c.name}</b>
                <span className={f.dim}>
                  {c.roaster} · {c.country} · {c.process} · {roastOf(c.roast).name}
                </span>
                <span className={f.figure}>{settingsLine(c)}</span>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
})
