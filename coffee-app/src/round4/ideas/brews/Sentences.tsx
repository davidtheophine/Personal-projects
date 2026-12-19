import { motion } from "motion/react"
import { useLayoutEffect, useRef, useState } from "react"
import { Bar, GAP, Key, R4, Segmented, springOr } from "../../kit"
import { BLOCK } from "../../drink/wheel"
import type { R4Ctx } from "../../types"
import { ROUTINES, clock, dayWord, madeOf, newRoutine, nextOf, nextWords, orderOf, ratingWord, whatOf, type Field, type Made, type Routine } from "./data"
import { BackGlyph, FieldWheel, RoutineWords } from "./parts"
import s from "./brews.module.css"

/**
 * Said as sentences: your brews as his sentence, one per routine. "Weekdays at 7:00am, make me 2 cups of Geisha", its
 * white words each opening the wheel at the foot (the rest of the page leaves while it turns), Off | On under it.
 * The routine that brews next leads at his 40, the others a size down; under them the brews it made lately, quieter,
 * each a sentence you can make again. New routine starts a new sentence at the top, its time already on the wheel.
 */

/** the routines' sizes, first to last: the first at his 40, the rest stepped down so several fit */
const sizesFor = (n: number) => (n <= 1 ? [40] : n === 2 ? [40, 30] : n === 3 ? [36, 28, 28] : [32, ...Array(n - 1).fill(26)])

/** the brews it made lately: newest first, one of each */
function lately(made: Made[], n: number) {
  const seen = new Set<string>()
  return made
    .filter((b) => {
      const k = `${b.coffee}|${b.drink}|${b.cups}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, n)
}

type Editing = { id: string; field: Field; fresh?: boolean }

/** the top of the wheel's stage (the kit's Stage: GAP above his three-line block, GAP above the bar) */
const STAGE_TOP = R4.barTop - GAP - BLOCK - GAP

export function Sentences(ctx: R4Ctx) {
  const { still } = ctx
  const [routines, setRoutines] = useState<Routine[]>(ROUTINES)
  const [editing, setEditing] = useState<Editing | null>(null)
  const made = useRef(0)
  const update = (id: string, p: Partial<Routine>) => setRoutines((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const add = () => {
    const r = newRoutine(ctx.order, ++made.current)
    setRoutines((rs) => [r, ...rs])
    setEditing({ id: r.id, field: "time", fresh: true })
  }
  const again = (b: Made) => {
    ctx.set(orderOf(b))
    ctx.go("sentence")
  }
  const sizes = sizesFor(routines.length)
  const recent = lately(madeOf(ctx), routines.length > 2 ? 2 : 3)
  const open = editing ? routines.find((r) => r.id === editing.id) : undefined
  const away = (on: boolean) => ({ animate: { opacity: on ? 0 : 1 }, initial: false, transition: springOr(still), style: { pointerEvents: on ? ("none" as const) : undefined } })

  // while a word turns, its sentence comes down to sit on the wheel (as his sentence sits on the bar)
  const scroll = useRef<HTMLDivElement>(null)
  const says = useRef<Record<string, HTMLParagraphElement | null>>({})
  const [shift, setShift] = useState(0)
  const words = open ? `${open.id}|${open.days}|${open.t}|${open.cups}|${open.drink}|${open.coffee}` : ""
  useLayoutEffect(() => {
    const p = editing ? says.current[editing.id] : null
    const sc = scroll.current
    if (!p || !sc) return setShift(0)
    setShift(STAGE_TOP - 8 - p.offsetHeight - (p.offsetTop - sc.scrollTop))
  }, [editing, words])

  return (
    <div className={s.page} data-part="brews-page" data-idea="sentences">
      <motion.div {...away(!!editing)} className={s.backAt}>
        <Key onPress={ctx.back} label="Back" className={s.back}>
          <BackGlyph />
        </Key>
      </motion.div>
      <div ref={scroll} className={s.scroll} data-locked={editing ? "" : undefined}>
        {routines.map((r, i) => {
          const n = nextOf(r)
          const mine = editing?.id === r.id
          return (
            <motion.section
              key={r.id}
              className={s.routine}
              initial={false}
              animate={{ opacity: editing && !mine ? 0 : 1, y: mine ? shift : 0 }}
              transition={springOr(still)}
              style={{ pointerEvents: editing && !mine ? "none" : undefined }}
            >
              <p ref={(el) => void (says.current[r.id] = el)} className={s.say} style={{ fontSize: sizes[i] }}>
                <RoutineWords r={r} editing={mine ? editing!.field : null} onEdit={(field) => setEditing({ id: r.id, field })} />
              </p>
              <motion.div className={s.state} {...away(!!editing)}>
                <Segmented
                  label={`${r.id}: on or off`}
                  className={s.switch}
                  options={[
                    { id: "off", label: "Off" },
                    { id: "on", label: "On" },
                  ]}
                  value={r.on ? "on" : "off"}
                  onChange={(v) => update(r.id, { on: v === "on" })}
                />
                <span className={s.stateWords}>{n ? <>Next: {nextWords(n)}</> : "Off, so it won’t brew"}</span>
              </motion.div>
            </motion.section>
          )
        })}
        <motion.section className={s.lately} {...away(!!editing)}>
          <h2 className={s.head}>Made lately</h2>
          {recent.map((b, i) => (
            <button key={i} className={s.recent} onClick={() => again(b)} aria-label={`Make ${whatOf(b)} again`}>
              <span className={s.recentWhat}>{whatOf(b)}</span> {dayWord(b.day)} at {clock(b.t)}, <span className={s.recentRated}>{ratingWord(b.rating)}</span>
              <span className={s.againKey} data-part="key" data-ground="black" aria-hidden>
                <AgainGlyph />
              </span>
            </button>
          ))}
        </motion.section>
      </div>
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
                  setEditing(null)
                }
              : undefined
          }
        />
      ) : (
        <Bar label="New routine" onPress={add} alarm={false} />
      )}
    </div>
  )
}

/** make it again: a turning arrow (Lucide "rotate-cw"), centred optically in its round key */
const AgainGlyph = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
)
