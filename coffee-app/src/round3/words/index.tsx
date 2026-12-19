import { useState } from "react"
import { Mark, restFocus, type WordsLook } from "../../coffee/contour/Mark"
import { ATTRIBUTES, coffeeOf, roastOf, settingsLine } from "../../coffee/data"
import type { FamilyId } from "../../coffee/types"
import { Bar, Key } from "../kit"
import type { BottomPart, Look, R3Ctx } from "../types"
import { nineFrame, touchFrame } from "./Frames"
import s from "./words.module.css"

/**
 * One coffee seen big: its Contour at hero size with its notes set on it, its name and where it's from. It covers
 * the phone (a black page at z-index 5). Opened from a coffee card; the chevron goes back to them.
 *
 * Each look is one way of setting the notes on Contour (the Mark's `words`, src/coffee/contour/): round 2's along
 * the bands, map labels, printed into the rings, a key beside them, and one at a time under the finger. The page
 * keeps one layout for all of them, with room under the words for the taste axes to come.
 */
export const LOOKS: (Look & { words: WordsLook })[] = [
  { id: "as-drawn", label: "As drawn", words: "along", note: "Round 2's Contour: each family's first note along its band, the core's flat on the summit" },
  { id: "map", label: "Map labels", words: "map", note: "Every note level on one axis through the summit, in its own family's tone, the ring steps parted under it" },
  { id: "print", label: "Printed", words: "print", note: "The notes larger, printed into the rings: every letter a step lighter or deeper than the ring it's on" },
  { id: "key", label: "Key", words: "key", note: "The rings left bare; a key under them, each family's rings unrolled beside its notes. Tap one to lift its band" },
  { id: "touch", label: "Touch", words: "touch", note: "One at a time: drag across the rings and the band under your finger lifts and names itself" },
]
export const wordsOf = (look: string) => (LOOKS.find((l) => l.id === look) ?? LOOKS[0]).words

/** The page's measures, on the 402 × 874 phone: the mark from 64, the words and the taste block shared out between
 * it and the bar (top 799), so nothing leaves a dead band of black */
export const PAGE = { markTop: 64, markW: 370, markH: 324, keyH: 356, foot: 799 - 28 }

const Back = ({ onPress }: { onPress: () => void }) => (
  <Key onPress={onPress} label="Back to the coffees" className={s.back}>
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      <path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </Key>
)

/** Its taste on the five measures, quietly, where the interactive axes will go: each a hairline track filled to its
 * value, its plain word at the end */
function Taste({ c }: { c: ReturnType<typeof coffeeOf> }) {
  return (
    <div className={s.taste} data-part="taste">
      {ATTRIBUTES.map((a) => {
        const v = c.taste[a.id]
        return (
          <div key={a.id} className={s.measure}>
            <span className={s.mName}>{a.name}</span>
            <span className={s.track}>
              <i style={{ width: `${Math.round(v * 100)}%` }} />
            </span>
            <span className={s.mWord}>{v >= 0.5 ? a.high : a.low}</span>
          </div>
        )
      })}
    </div>
  )
}

function CoffeePage({ order, set, go, look, still }: R3Ctx) {
  const c = coffeeOf(order.viewing ?? order.coffee)
  const words = wordsOf(look)
  const [focus, setFocus] = useState<FamilyId | null>(words === "touch" ? restFocus(c) : null)
  const markH = words === "key" ? PAGE.keyH : PAGE.markH
  return (
    <div className={s.page} data-part="coffee-page" data-look={look}>
      <Back onPress={() => go("coffee")} />
      <div className={s.column} style={{ top: PAGE.markTop, height: PAGE.foot - PAGE.markTop }}>
        <div className={s.mark} style={{ height: markH }} data-part="coffee-mark">
          <Mark coffee={c} size="hero" w={PAGE.markW} h={markH} dark still={still} words={words} focus={words === "touch" || words === "key" ? focus : undefined} onFocus={setFocus} />
        </div>
        <div className={s.text}>
          <h1 className={s.name}>{c.name}</h1>
          <p className={s.from}>
            {c.roaster} · {c.region}, {c.country}
          </p>
          <p className={s.from}>
            {c.process}, {roastOf(c.roast).name.toLowerCase()} roast
          </p>
          <p className={s.from}>Brews at {settingsLine(c)}</p>
          {words === "touch" && (
            <p className={s.notes} data-part="notes">
              {c.notes.map((n, i) => (
                <span key={n.word}>
                  <button className={s.note} data-on={n.family === focus || undefined} onClick={() => setFocus(n.family)}>
                    {n.word}
                  </button>
                  {i < c.notes.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}
        </div>
        <Taste c={c} />
      </div>
      <Bar
        label="Brew this"
        onPress={() => {
          set({ coffee: c.id, viewing: undefined })
          go("sentence")
        }}
        onAlarm={() => go("when")}
      />
    </div>
  )
}

const SHOTS = [
  { coffee: "geisha", name: "Geisha" },
  { coffee: "hambela", name: "Hambela" },
  { coffee: "pink", name: "Pink Bourbon" },
  { coffee: "gayo", name: "Gayo, a dark roast" },
  { coffee: "huehue", name: "Huehuetenango, the longest note" },
]

export const part: BottomPart = {
  id: "words",
  name: "A coffee",
  looks: LOOKS.map(({ id, label, note }) => ({ id, label, note })),
  views: ["coffee-info"],
  shots: SHOTS.map((x, i) => ({ view: "coffee-info" as const, name: x.name, id: i === 0 ? undefined : `info-${x.coffee}`, order: i === 0 ? undefined : { coffee: x.coffee } })),
  frames: [...LOOKS.map((l) => nineFrame(l)), touchFrame(LOOKS[4])],
  Bottom: CoffeePage,
}
