import { R3 } from "../kit"
import { Readout, levelLabel, setLevel, type OpenProps, type RestProps, type SheetLook } from "./shared"
import s from "./asDrawn.module.css"

/**
 * As drawn: his Figma frame. Each circle writes its level in it (the number, its unit under it); at nothing it reads
 * "Off" over the control's name. Open, the circle turns black and − its level + sit over it, the control's name above.
 */
function Rest({ c, v }: RestProps) {
  if (v === 0)
    return (
      <>
        <span className={s.value}>Off</span>
        <span className={s.unit}>{c.name}</span>
      </>
    )
  return (
    <>
      <span className={s.value}>{v}</span>
      <span className={s.unit}>{c.unit}</span>
    </>
  )
}

function Open(ctx: OpenProps) {
  const { c, v } = ctx
  const top = R3.circlesTall - 150
  return (
    <>
      <Readout c={c} v={v} top={top} size={56} />
      <div className={s.stepper} style={{ top: top + 26 }} aria-label={levelLabel(c, v)}>
        <button data-part="key" data-ground="sheet" className={s.step} disabled={v <= c.min} onClick={() => setLevel(ctx, c.id, v - c.step)} aria-label={`Less ${c.name.toLowerCase()}`}>
          −
        </button>
        <span className={s.gap} />
        <button data-part="key" data-ground="sheet" className={s.step} disabled={v >= c.max} onClick={() => setLevel(ctx, c.id, v + c.step)} aria-label={`More ${c.name.toLowerCase()}`}>
          +
        </button>
      </div>
    </>
  )
}

export const asDrawn: SheetLook = {
  id: "as-drawn",
  label: "As drawn",
  note: "His Figma frame: each circle writes its level (at nothing, Off); open, the circle turns black and − its level + sit over it",
  Rest,
  openClass: s.open,
  machineOpen: R3.machineShort,
  Open,
}
