import { ALL_COFFEES } from "../data"
import type { FlowFrame } from "../types"
import { Drawing, drawingBox, keyOf, type DrawingStyle } from "./Drawing"
import s from "./words.module.css"

/** The drawing for all nine coffees on black, with their keys: the system judged on every coffee, not the one it suits */
const PAD = 16, GAP = 16, W = 402

export const nineFrame = (look: string, _label: string, style: DrawingStyle): FlowFrame => {
  const h = drawingBox(style, W).h + 112
  return {
    id: `nine-${look}`,
    look,
    name: "The nine coffees, drawn",
    group: "The nine coffees",
    flow: "coffees",
    w: PAD * 2 + W * 3 + GAP * 2,
    h: PAD * 2 + h * 3 + GAP * 2,
    fill: "#000",
    render: () => (
      <div className={s.nine} style={{ padding: PAD, gap: GAP, gridTemplateColumns: `repeat(3, ${W}px)` }}>
        {ALL_COFFEES.map((c) => (
          <div key={c.id} className={s.cell} style={{ height: h }}>
            <Drawing coffee={c} w={W} style={style} />
            <span className={s.cellName}>{c.name}</span>
            <div className={s.key}>
              {keyOf(c).map((k) => (
                <div key={k.family} className={s.keyRow}>
                  <i className={s.swatch} style={{ background: k.colour }} />
                  <span className={s.family}>{k.name}</span>
                  <span className={s.notes}>{k.notes}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    ),
  }
}
