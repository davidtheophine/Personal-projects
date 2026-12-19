import { AnimatePresence, motion } from "motion/react"
import { useEffect, useState, type ReactNode } from "react"
import { CONTROLS, whatWords } from "../../data"
import { Bar, Circles, Fit, Machine, Sentence, TopSheet, circlesFor, machineFor, springOr } from "../../kit"
import kit from "../../kit/kit.module.css"
import { changeOf, GRINDS, PERFECT, STRONG, whyOf, type Settings } from "../../taste/model"
import type { R5Ctx } from "../../types"
import s from "./ideas.module.css"

/**
 * Recalibrated, back on the machine: two ideas that keep his top sheet (the machine, three circles) and say what Ondo
 * changes for the next cup under it, 37 over the bar, his sentence's place.
 *
 * - In the next sentence: the change is said as the next brew's sentence, his 40 dim with the changed words white:
 *   "Next time, 2 cups of Geisha a touch finer and 1° hotter". The circles are the order's, as on the sentence view.
 * - On the circles: the sheet's three circles become the brew's own settings (Temperature, Grind, Bloom), and move to
 *   the new ones (live: they show this cup's, then turn to the next one's after a beat). The ones that changed are
 *   picked out, inverted; one line under the sheet says why.
 *
 * Neither has a menu or back key on the sheet: Done (the bar's only action) goes Home, as the pick's does.
 */

/** the pause before the circles turn to the next cup's settings, live (frozen: they're the next cup's already) */
const BEAT = 0.5

/** the rating, read: perfect, a touch, plainly, and which way (sour: under-extracted; bitter: over) */
function read(ctx: R5Ctx) {
  const r = ctx.rating ?? 0
  const { c, before, after } = changeOf(ctx, ctx.rating)
  const perfect = Math.abs(r) < PERFECT
  const gi = GRINDS.indexOf(after.grind) - GRINDS.indexOf(before.grind)
  const dt = after.tempC - before.tempC
  const db = after.bloomS - before.bloomS
  const moved = !!(gi || dt || db)
  return { r, c, before, after, perfect, touch: Math.abs(r) < STRONG, gi, dt, db, moved, taste: r < 0 ? "sour" : "bitter" }
}
type Read = ReturnType<typeof read>

/** the changes as phrases, in the order a barista says them: "a touch finer", "1° hotter", "a 5 s longer bloom" */
function changePhrases(x: Read) {
  const out: string[] = []
  if (x.gi) out.push(`${x.touch ? "a touch " : ""}${x.gi < 0 ? "finer" : "coarser"}`)
  if (x.dt) out.push(`${Math.abs(x.dt)}° ${x.dt > 0 ? "hotter" : "cooler"}`)
  if (x.db) out.push(`a ${Math.abs(x.db)} s ${x.db > 0 ? "longer" : "shorter"} bloom`)
  return out
}

/* ---------- the sheet: the machine, and three circles ---------- */

type Face = { id: string; name: string; value: string; unit?: string; on?: boolean; label: string }

/** a circle as the sheet's look draws it at rest (its value and unit, its name under), not a button: nothing here is
 * set by hand. `on` picks it out, inverted (the materials read data-on) */
function Disc({ f, still }: { f: Face; still: boolean }) {
  // a grind is a word, not a number: a size down, and broken after its hyphen ("Medium-" / "fine")
  const word = f.id === "grind"
  const [a, b] = word && f.value.includes("-") ? [f.value.slice(0, f.value.indexOf("-") + 1), f.value.slice(f.value.indexOf("-") + 1)] : [f.value, ""]
  return (
    <div className={`${kit.circle} ${s.disc}`} data-part="circle" data-on={f.on || undefined} role="img" aria-label={f.label}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={f.value}
          className={s.discValue}
          data-word={word || undefined}
          initial={still ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={springOr(still)}
        >
          {a}
          {b && <br />}
          {b}
          {f.unit && <span className={s.discUnit}>{f.unit}</span>}
        </motion.span>
      </AnimatePresence>
      <span className={s.discName}>{f.name}</span>
    </div>
  )
}

function RatedSheet({ ctx, faces, screen }: { ctx: R5Ctx; faces: Face[]; screen?: ReactNode }) {
  return (
    <TopSheet height={ctx.sheetH} still={ctx.still}>
      <Machine tall={false} still={ctx.still} box={machineFor(ctx.sheetH)} screen={screen} />
      <Circles top={circlesFor(ctx.sheetH)} still={ctx.still}>
        {faces.map((f) => (
          <Disc key={f.id} f={f} still={ctx.still} />
        ))}
      </Circles>
    </TopSheet>
  )
}

const done = (ctx: R5Ctx) => <Bar label="Done" alarm={false} onPress={() => ctx.go("home")} />

/* ---------- In the next sentence ---------- */

/** the order's circles, as the sentence view has them: what you'll brew next, unchanged */
export function SentenceSheet(ctx: R5Ctx) {
  const faces: Face[] = CONTROLS.map((k) => {
    const v = ctx.order.levels[k.id]
    return { id: k.id, name: k.name, value: v === 0 ? "Off" : String(v), unit: v === 0 ? undefined : k.unit, label: `${k.name}, ${v === 0 ? "off" : `${v} ${k.unit}`} per cup` }
  })
  return <RatedSheet ctx={ctx} faces={faces} />
}

export function InSentence(ctx: R5Ctx) {
  const x = read(ctx)
  const what = whatWords(ctx.order)
  const ps = x.perfect || !x.moved ? [] : changePhrases(x)
  return (
    <>
      <Fit>
        <Sentence>
          {"Next time, "}
          {what}{" "}
          {ps.length === 0 ? (
            <span className={s.on}>just the same</span>
          ) : (
            ps.map((p, i) => (
              <span key={p}>
                {i === 0 ? "" : i === ps.length - 1 ? " and " : ", "}
                <span className={s.on}>{p}</span>
              </span>
            ))
          )}
        </Sentence>
        {!x.perfect && !x.moved && (
          <p className={s.detail} style={{ marginTop: 12 }}>
            It already brews as {x.taste === "sour" ? "fine and hot" : "coarse and cool"} as Ondo goes
          </p>
        )}
      </Fit>
      {done(ctx)}
    </>
  )
}

/* ---------- On the circles ---------- */

const facesOf = (st: Settings, was: Settings | null): Face[] => [
  { id: "temp", name: "Heat", value: `${st.tempC}°`, on: !!was && was.tempC !== st.tempC, label: `Temperature, ${st.tempC}°${was && was.tempC !== st.tempC ? `, was ${was.tempC}°` : ""}` },
  { id: "grind", name: "Grind", value: st.grind, on: !!was && was.grind !== st.grind, label: `Grind, ${st.grind}${was && was.grind !== st.grind ? `, was ${was.grind}` : ""}` },
  { id: "bloom", name: "Bloom", value: String(st.bloomS), unit: "s", on: !!was && was.bloomS !== st.bloomS, label: `Bloom, ${st.bloomS} s${was && was.bloomS !== st.bloomS ? `, was ${was.bloomS} s` : ""}` },
]

/** live, the circles show this cup's settings for a beat, then turn to the next one's */
function useSettled(still: boolean) {
  const [settled, setSettled] = useState(still)
  useEffect(() => {
    if (still) return
    const id = setTimeout(() => setSettled(true), BEAT * 1000)
    return () => clearTimeout(id)
  }, [still])
  return still || settled
}

export function CirclesSheet(ctx: R5Ctx) {
  const x = read(ctx)
  const settled = useSettled(ctx.still)
  const faces = settled ? facesOf(x.after, x.before) : facesOf(x.before, null)
  return <RatedSheet ctx={ctx} faces={faces} />
}

export function OnCircles(ctx: R5Ctx) {
  const x = read(ctx)
  const lead = x.perfect ? "Just right" : !x.moved ? "As far as it goes" : x.touch ? `A touch less ${x.taste}` : `Less ${x.taste}`
  const rest = x.perfect || !x.moved ? "" : " next time"
  const why: string[] = []
  if (x.gi) why.push(whyOf.grind(x.gi))
  if (x.dt) why.push(whyOf.tempC(x.dt))
  if (x.db) why.push(whyOf.bloomS(x.db))
  const line = x.perfect
    ? `Your next ${x.c.name} brews the same`
    : !x.moved
      ? `It already brews as ${x.taste === "sour" ? "fine and hot" : "coarse and cool"} as Ondo goes`
      : why.map((w, i) => (i ? w[0].toLowerCase() + w.slice(1) : w)).join(", and ")
  return (
    <>
      <Fit>
        <Sentence>
          <span className={s.on}>{lead}</span>
          {rest}
        </Sentence>
        <p className={s.detail} style={{ marginTop: 8 }}>
          {line}
        </p>
      </Fit>
      {done(ctx)}
    </>
  )
}
