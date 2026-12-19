import { Mark, type WordsLook } from "../../coffee/contour/Mark"
import { COFFEES, coffeeOf, roastOf } from "../../coffee/data"
import type { FamilyId } from "../../coffee/types"
import { MARK_BOX } from "../../coffee/types"
import type { FrameSpec } from "../../directions/types"
import type { Look } from "../types"
import s from "./words.module.css"

/**
 * The words part's own frames: each treatment across all nine coffees at hero size, on white and on black, so the
 * system can be judged (not the one coffee it suits best); and the touch look band by band.
 */

const PAD = 40, COL = 24, ROW = 24, CAP = 26
const cellH = (w: WordsLook) => (w === "key" ? MARK_BOX.hero.h + 36 : MARK_BOX.hero.h)
const panelW = PAD * 2 + MARK_BOX.hero.w * 3 + COL * 2
const panelH = (w: WordsLook) => PAD * 2 + (cellH(w) + CAP) * 3 + ROW * 2

function Panel({ words, dark }: { words: WordsLook; dark: boolean }) {
  return (
    <div className={s.panel} data-dark={dark || undefined} style={{ width: panelW, gridTemplateColumns: `repeat(3, ${MARK_BOX.hero.w}px)`, gap: `${ROW}px ${COL}px`, padding: PAD }}>
      {COFFEES.map((c) => (
        <div key={c.id} className={s.cell}>
          <Mark coffee={c} size="hero" w={MARK_BOX.hero.w} h={cellH(words)} dark={dark} still words={words} />
          <span className={s.cap}>
            {c.name} <i>· {roastOf(c.roast).name}</i>
          </span>
        </div>
      ))}
    </div>
  )
}

export const nineFrame = (l: Look & { words: WordsLook }): FrameSpec => ({
  id: `nine-${l.id}`,
  name: "The nine coffees, on white and black",
  group: l.label,
  w: panelW * 2,
  h: panelH(l.words),
  fill: "#fff",
  render: () => (
    <div className={s.nine}>
      <Panel words={l.words} dark={false} />
      <Panel words={l.words} dark />
    </div>
  ),
})

/** Geisha and Gayo with each band touched in turn */
export const touchFrame = (l: Look): FrameSpec => {
  const rows = ["geisha", "gayo", "huehue"].map(coffeeOf)
  return {
    id: "touch-bands",
    name: "Band by band",
    group: l.label,
    w: panelW * 2,
    h: PAD * 2 + (MARK_BOX.hero.h + CAP) * 3 + ROW * 2,
    fill: "#fff",
    render: () => (
      <div className={s.nine}>
        {[false, true].map((dark) => (
          <div key={String(dark)} className={s.panel} data-dark={dark || undefined} style={{ width: panelW, gridTemplateColumns: `repeat(3, ${MARK_BOX.hero.w}px)`, gap: `${ROW}px ${COL}px`, padding: PAD }}>
            {rows.flatMap((c) =>
              [...new Set(c.families.map((f) => f.family))].slice(0, 3).concat(Array(3).fill(null)).slice(0, 3).map((f: FamilyId | null, i) => (
                <div key={`${c.id}${i}`} className={s.cell}>
                  {f && <Mark coffee={c} size="hero" w={MARK_BOX.hero.w} h={MARK_BOX.hero.h} dark={dark} still words="touch" focus={f} />}
                  {f && <span className={s.cap}>{c.name} <i>· touched on {c.notes.find((n) => n.family === f)?.word}</i></span>}
                </div>
              )),
            )}
          </div>
        ))}
      </div>
    ),
  }
}
