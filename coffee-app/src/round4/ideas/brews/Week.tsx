import { motion, type MotionStyle } from "motion/react"
import { useRef, useState, type ReactNode } from "react"
import { coffeeTone } from "../../../coffee/data"
import { coffeeOf } from "../../data"
import { Bar, Fit, Key, Segmented, TopSheet, springOr } from "../../kit"
import { Fitted, ROOM, TheWords } from "../../sentence/lib"
import type { R4Ctx } from "../../types"
import { DATES, DAY_END, DAY_START, NOW, ROUTINES, SHORT, TODAY, WEEK, clock, comingDays, dayWord, madeOf, newRoutine, nextOf, nextWords, orderOf, ratingWord, soonest, whatOf, type Field, type Made, type Routine } from "./data"
import { BackGlyph, FieldWheel, RoutineWords } from "./parts"
import s from "./week.module.css"

/**
 * The week: Monday to Sunday side by side on one clock, printed on the top sheet like a timetable. Each brew is a short
 * bar at its time in its coffee's own colour: the ones it made (left of today, and this morning), the ones its
 * routines will make (an open bar while the routine is off). Today is its date in a black disc and a line at now.
 *
 * Under the sheet, his sentence speaks for one brew: what's next, until you tap another bar. A routine's white words
 * open the wheel, and its bars slide up and down the clock as the wheel turns; a brew it made is his "Make me…" again,
 * and the bar makes it again. New routine starts one, its time already on the wheel.
 */

type Focus = { kind: "routine"; id: string } | { kind: "made"; i: number }
type Editing = { id: string; field: Field; fresh?: boolean }

/* ---------- the clock: 5:30am to 9:30pm down the sheet, the days across ---------- */

const FROM = DAY_START - 30
const TO = DAY_END + 30
/** a time's place down the clock, in % */
const down = (t: number) => ((t - FROM) / (TO - FROM)) * 100
/** the hours with a printed figure and a rule across; the others a tick at the axis */
const MAJOR = [6, 9, 12, 15, 18, 21]
const HOURS = Array.from({ length: 16 }, (_, i) => 6 + i)
const hourWord = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`
/** the axis's width, then seven columns across the rest of the 370 */
const AXIS = 42
const COL = (370 - AXIS) / 7
const colX = (day: number) => AXIS + day * COL

/** a coffee's mark on the sheet: its own colour at 0.7 of its gradient (the palest steps vanish on #f2f2f2) */
const toneOf = (coffee: string) => coffeeTone(coffeeOf(coffee), 0.7)

type Mark = { key: string; day: number; t: number; coffee: string; off?: boolean; focus: boolean; label: string; pick: Focus }

function Timetable({ routines, made, focus, onFocus, still }: { routines: Routine[]; made: Made[]; focus: Focus | null; onFocus: (f: Focus | null) => void; still: boolean }) {
  const marks: Mark[] = [
    ...made.flatMap((b, i): Mark[] =>
      b.day >= 0 && b.day <= 6
        ? [{ key: `m${i}`, day: b.day, t: b.t, coffee: b.coffee, focus: focus?.kind === "made" && focus.i === i, label: `${whatOf(b)}, ${dayWord(b.day)} at ${clock(b.t)}`, pick: { kind: "made", i } }]
        : [],
    ),
    ...routines.flatMap((r) =>
      comingDays(r).map(
        (day): Mark => ({
          key: `${r.id}-${day}`,
          day,
          t: r.t,
          coffee: r.coffee,
          off: !r.on,
          focus: focus?.kind === "routine" && focus.id === r.id,
          label: `${whatOf(r)}, ${WEEK[day]} at ${clock(r.t)}${r.on ? "" : ", off"}`,
          pick: { kind: "routine", id: r.id },
        }),
      ),
    ),
  ]
  const nowAt = down(NOW)
  return (
    <div className={s.table}>
      <div className={s.days}>
        {SHORT.map((d, i) => (
          <div key={d} className={s.day} style={{ left: colX(i), width: COL }} data-today={i === TODAY || undefined}>
            <span className={s.dayName}>{d}</span>
            <span className={s.date}>{DATES[i]}</span>
          </div>
        ))}
      </div>
      {/* a tap off the bars goes back to what's next */}
      <div className={s.clock} onClick={() => onFocus(null)}>
        {HOURS.map((h) =>
          MAJOR.includes(h) ? (
            <div key={h} className={s.rule} style={{ top: `${down(h * 60)}%` }}>
              {Math.abs(h * 60 - NOW) > 50 && <span className={s.hour}>{hourWord(h)}</span>}
            </div>
          ) : (
            <div key={h} className={s.tick} style={{ top: `${down(h * 60)}%` }} />
          ),
        )}
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={s.col} style={{ left: colX(i) }} />
        ))}
        {/* now: a line across today, its time on the axis */}
        <div className={s.now} style={{ top: `${nowAt}%`, left: colX(TODAY), width: COL }} />
        <span className={s.nowWord} style={{ top: `${nowAt}%` }}>
          {clock(NOW).replace(/(am|pm)$/, "")}
        </span>
        {marks.map((m) => (
          <motion.button
            key={m.key}
            className={s.mark}
            style={{ left: colX(m.day), width: COL, "--tone": toneOf(m.coffee) } as MotionStyle}
            initial={false}
            animate={{ top: `${down(m.t)}%` }}
            transition={springOr(still)}
            data-off={m.off || undefined}
            data-focus={m.focus || undefined}
            aria-label={m.label}
            aria-pressed={m.focus}
            onClick={(e) => {
              e.stopPropagation()
              onFocus(m.pick)
            }}
          >
            <span className={s.bar} />
          </motion.button>
        ))}
      </div>
    </div>
  )
}

/* ---------- the page ---------- */

export function Week(ctx: R4Ctx) {
  const { still } = ctx
  const [routines, setRoutines] = useState<Routine[]>(ROUTINES)
  const [editing, setEditing] = useState<Editing | null>(null)
  const n = useRef(0)
  const made = madeOf(ctx)
  const next = soonest(routines)
  // with nothing tapped, the sentence speaks for what's next (or, just after a taste check, for the cup you rated)
  const first: Focus | null = ctx.rating != null ? { kind: "made", i: 0 } : next ? { kind: "routine", id: next.r.id } : null
  const [picked, setPicked] = useState<Focus | null>(first)
  const focus: Focus | null = picked && (picked.kind === "made" || routines.some((r) => r.id === picked.id)) ? picked : next ? { kind: "routine", id: next.r.id } : null
  const routine = focus?.kind === "routine" ? routines.find((r) => r.id === focus.id) : undefined
  const brew = focus?.kind === "made" ? made[focus.i] : undefined
  const update = (id: string, p: Partial<Routine>) => setRoutines((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const add = () => {
    const r = newRoutine(ctx.order, ++n.current)
    setRoutines((rs) => [...rs, r])
    setPicked({ kind: "routine", id: r.id })
    setEditing({ id: r.id, field: "time", fresh: true })
  }
  const again = (b: Made) => {
    ctx.set(orderOf(b))
    ctx.go("sentence")
  }
  const open = editing ? routines.find((r) => r.id === editing.id) : undefined

  return (
    <div className={s.page} data-part="brews-page" data-idea="week">
      <TopSheet height={ctx.sheetH} still={still}>
        <Key ground="sheet" onPress={ctx.back} label="Back" className={s.back}>
          <BackGlyph />
        </Key>
        <span className={s.title}>Your brews</span>
        <Timetable routines={routines} made={made} focus={focus} onFocus={editing ? () => {} : setPicked} still={still} />
      </TopSheet>
      {editing && open ? (
        <FieldWheel
          key={`${editing.id}-${editing.field}`}
          field={editing.field}
          r={open}
          library={ctx.library}
          still={still}
          onChange={(p) => update(open.id, p)}
          onDone={(p) => {
            update(open.id, p)
            setEditing(null)
          }}
          onCancel={
            editing.fresh
              ? () => {
                  setRoutines((rs) => rs.filter((r) => r.id !== open.id))
                  setPicked(null)
                  setEditing(null)
                }
              : undefined
          }
        />
      ) : (
        <>
          <Fit>
            <div className={s.status}>
              <span className={s.statusWords}>
                {routine ? (
                  nextOf(routine) ? (
                    <>
                      Next: <span className={s.on}>{nextWords(nextOf(routine)!)}</span>
                    </>
                  ) : (
                    "Off, so it won’t brew"
                  )
                ) : brew ? (
                  <>
                    Made {dayWord(brew.day, false)} at {clock(brew.t)}, <span className={s.on}>{ratingWord(brew.rating)}</span>
                  </>
                ) : (
                  "Nothing brews itself yet"
                )}
              </span>
              {routine && (
                <Segmented
                  label="On or off"
                  className={s.switch}
                  options={[
                    { id: "off", label: "Off" },
                    { id: "on", label: "On" },
                  ]}
                  value={routine.on ? "on" : "off"}
                  onChange={(v) => update(routine.id, { on: v === "on" })}
                />
              )}
            </div>
            {routine ? (
              <Said fitKey={`${routine.id}|${routine.days}|${routine.t}|${routine.cups}|${routine.drink}|${routine.coffee}`}>
                <RoutineWords r={routine} onEdit={(field) => setEditing({ id: routine.id, field })} />
              </Said>
            ) : brew ? (
              // a brew it made: his sentence for it; a white word sets that order and opens its own editor
              <TheWords
                ctx={{
                  ...ctx,
                  order: orderOf(brew),
                  go: (v) => {
                    ctx.set(orderOf(brew))
                    ctx.go(v)
                  },
                }}
              />
            ) : null}
          </Fit>
          {brew ? <Bar label="Make it again" onPress={() => again(brew)} alarm={false} /> : <Bar label="New routine" onPress={add} alarm={false} />}
        </>
      )}
    </div>
  )
}

/** the routine's sentence at his 40, a size down at a time while it would run past its room (the status above it) */
function Said({ fitKey, children }: { fitKey: string; children: ReactNode }) {
  return (
    <Fitted fitKey={fitKey} room={ROOM - 52}>
      {children}
    </Fitted>
  )
}
