import { DRINKS, coffeeOf, drinkOf } from "../../data"
import { Bar, Key, Word } from "../../kit"
import { Rows, Stage, useWheel } from "../../drink/wheel"
import { Words } from "../../sentence/lib"
import { DAYS, TIMES, clock, daysOf, nounOf, type Field, type Routine } from "./data"
import s from "./brews.module.css"

/**
 * What both ideas share: a routine said as his sentence ("Weekdays at 7:00am, make me 2 cups of Geisha"), its white
 * words each opening the app's one wheel (drink/wheel.tsx) at the foot, and the wheel itself with Done in the bar.
 */

/* ---------- the wheel: one field of a routine on the drum, live ---------- */

type Pick = Partial<Routine>
/** the rows a word's wheel holds, the row the routine is on, and the routine with row i picked */
export function fieldOf(field: Field, r: Routine, library: string[]): { label: string; items: string[]; index: number; pick: (i: number) => Pick } {
  switch (field) {
    case "days":
      return { label: "Days", items: DAYS.map((d) => d.word), index: Math.max(0, DAYS.findIndex((d) => d.id === r.days)), pick: (i) => ({ days: DAYS[i].id }) }
    case "time": {
      const at = TIMES.reduce((b, t, i) => (Math.abs(t - r.t) < Math.abs(TIMES[b] - r.t) ? i : b), 0)
      return { label: "Time", items: TIMES.map(clock), index: at, pick: (i) => ({ t: TIMES[i] }) }
    }
    case "cups":
      return { label: "Cups", items: Array.from({ length: 8 }, (_, i) => `${i + 1} ${nounOf({ drink: r.drink, cups: i + 1 })}`), index: r.cups - 1, pick: (i) => ({ cups: i + 1 }) }
    case "drink":
      return { label: "Drink", items: DRINKS.map((d) => d.name), index: Math.max(0, DRINKS.findIndex((d) => d.id === r.drink)), pick: (i) => ({ drink: DRINKS[i].id }) }
    case "coffee": {
      const ids = library.includes(r.coffee) ? library : [...library, r.coffee]
      return { label: "Coffee", items: ids.map((id) => coffeeOf(id).name), index: Math.max(0, ids.indexOf(r.coffee)), pick: (i) => ({ coffee: ids[i] }) }
    }
  }
}

/**
 * The wheel for one word of a routine, under everything, his three lines tall (the kit's Stage, so a sheet over it
 * ends where his does); the routine follows the row in the middle as it turns. Done keeps it; Cancel (a routine just
 * started) throws it away
 */
export function FieldWheel({ field, r, library, still, onChange, onDone, onCancel }: {
  field: Field
  r: Routine
  library: string[]
  still: boolean
  onChange: (p: Pick) => void
  onDone: (p: Pick) => void
  onCancel?: () => void
}) {
  const f = fieldOf(field, r, library)
  const wheel = useWheel({ name: `routine-${field}`, count: f.items.length, index: f.index, onPick: (i) => onChange(f.pick(i)), still })
  return (
    <>
      <Stage>
        <div
          ref={wheel.ref}
          className={s.wheel}
          role="listbox"
          aria-label={f.label}
          aria-activedescendant={`routine-${field}-${wheel.near}`}
          tabIndex={0}
          data-part={`${field}-wheel`}
          {...wheel.bind()}
        >
          <Rows pos={wheel.pos} count={f.items.length} row={(i) => f.items[i]} align="center" id={`routine-${field}`} />
        </div>
      </Stage>
      <Bar label="Done" onPress={() => onDone(f.pick(wheel.settle()))} alarm={false}>
        {onCancel && <Key onPress={onCancel}>Cancel</Key>}
      </Bar>
    </>
  )
}

/* ---------- a routine, said ---------- */

/**
 * "Weekdays at 7:00am, make me 2 cups of Geisha": the dim words his 38 %, the ones you can change white, each a kit
 * Word that opens its wheel. While one is being changed the rest step back to 16 % and go still. A routine that's
 * off says so with its switch; its words step back too, and stay tappable
 */
export function RoutineWords({ r, editing = null, onEdit }: { r: Routine; editing?: Field | null; onEdit?: (f: Field) => void }) {
  const d = drinkOf(r.drink)
  const q = (f: Field) => (editing && editing !== f ? s.quiet : "")
  const dim = editing ? s.quiet : s.dim
  const open = (f: Field) => (editing || !onEdit ? undefined : () => onEdit(f))
  return (
    <span className={r.on ? undefined : s.off}>
      <Words text={daysOf(r.days).word} onPress={open("days")} label="Days" className={q("days")} />
      <span className={dim}>{" at "}</span>
      {/* the time and its comma never part */}
      <span className={s.name}>
        <Word onPress={open("time")} label="Time" className={q("time")}>
          {clock(r.t)}
        </Word>
        <span className={dim}>,</span>
      </span>
      <span className={dim}>{" make\u00a0me "}</span>
      <span className={s.name}>
        <Word onPress={open("cups")} label="Cups" className={q("cups")}>
          {r.cups}
        </Word>{" "}
        <Word onPress={open("drink")} label="Drink" className={q("drink")}>
          {nounOf(r)}
        </Word>
      </span>
      {!d.noCoffee && (
        <>
          <span className={dim}>{" of "}</span>
          <Word onPress={open("coffee")} label="Coffee" className={`${s.name} ${q("coffee")}`}>
            {coffeeOf(r.coffee).name}
          </Word>
        </>
      )}
    </span>
  )
}

/** the back chevron, 24 on a 1.5 stroke, a touch right of the box's centre (it points left) */
export const BackGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden style={{ display: "block", transform: "translateX(-1px)" }}>
    <path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
