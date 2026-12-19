import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { AttributeId, Coffee } from "../../../coffee/types"
import { coffeeOf } from "../../data"
import d from "../../drink/drink.module.css"
import { Rows, Stage, useWheel } from "../../drink/wheel"
import { Avatar, Bar, Fit, Key, LeadPill, TopSheet } from "../../kit"
import kit from "../../kit/kit.module.css"
import { Fitted, ROOM, Words } from "../../sentence/lib"
import ss from "../../sentence/sentence.module.css"
import { endsOf, isRoasted, MEASURES, settingsOf, tunedCoffee, type Settings } from "../../taste/model"
import type { R4Ctx, Tune } from "../../types"
import { Mark } from "./Mark"
import s from "./ideas.module.css"

/**
 * Say it (key screen "Tune the taste"): tuning as his sentence on his wheel. The top sheet comes back, holding the
 * coffee instead of the machine (its Contour, on the pale sheet as on its card) and the machine's numbers for it at
 * the sheet's foot; under the sheet, what you want, said: "Make it a touch brighter and more fragrant". Every white
 * phrase opens the one wheel on its own scale, from "much brighter" through "as roasted" to "much softer" (the measure
 * word from both ends, and how much); the round + at the end opens the wheel on the measures not yet said, both ends
 * of each ("sweeter", "drier", "fuller"…). The words leave while the wheel is open (his rule); the mark on the sheet
 * and the numbers under it follow as it turns. Save keeps it (ctx.setTune) and goes back; As roasted clears it.
 */

/* ---------- how much: the tune's steps, and their words ---------- */

/** a scale's rows, top to bottom: the "more" end's three amounts, as roasted, the "less" end's three */
const STEPS = [1, 0.65, 0.3, 0, -0.3, -0.65, -1]
/** a tune's step (0 as roasted, ±1 a touch, ±2 plainly, ±3 much): the taste part's words read the same (a touch under
 * 0.5, plainly from there) */
const stepOf = (x: number | undefined) => {
  const v = x ?? 0
  const a = Math.abs(v)
  const n = a < 0.05 ? 0 : a < 0.5 ? 1 : a < 0.85 ? 2 : 3
  return Math.sign(v) * n
}
const rowOf = (x: number | undefined) => 3 - stepOf(x)
/** "a touch brighter", "brighter", "much brighter" (null: as roasted) */
function phraseOf(m: AttributeId, x: number | undefined) {
  const n = stepOf(x)
  if (!n) return null
  const e = endsOf(m)
  const w = n > 0 ? e.more : e.less
  return Math.abs(n) === 1 ? `a touch ${w}` : Math.abs(n) === 3 ? `much ${w}` : w
}
const scaleRows = (m: AttributeId) => STEPS.map((v) => phraseOf(m, v) ?? "as roasted")
const said = (t: Tune) => MEASURES.filter((m) => stepOf(t[m]) !== 0)

/** the measures not yet said, both ends of each, as the + wheel lists them */
const unsaid = (t: Tune) => MEASURES.filter((m) => stepOf(t[m]) === 0).flatMap((m) => [{ m, dir: 1, word: endsOf(m).more }, { m, dir: -1, word: endsOf(m).less }])

/** A row's size: his 40, or a size down where a phrase is wider than the 370 his sentence holds ("a touch more
 * fragrant"), measured in Inter Medium once the font is in */
function useRowSizes(labels: string[], max = 370) {
  const [ready, setReady] = useState(0)
  useEffect(() => {
    let live = true
    document.fonts?.ready.then(() => live && setReady((x) => x + 1))
    return () => {
      live = false
    }
  }, [])
  return useMemo(() => {
    const cx = document.createElement("canvas").getContext("2d")
    if (!cx) return labels.map(() => 40)
    cx.font = '500 40px Inter, system-ui, sans-serif'
    return labels.map((l) => Math.min(40, Math.floor((40 * max) / Math.max(1, cx.measureText(l).width))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels.join("|"), ready, max])
}

/* ---------- the page ---------- */

type Editing = null | { kind: "scale"; m: AttributeId } | { kind: "add"; was: Tune }

export function SayIt(ctx: R4Ctx) {
  const c = coffeeOf(ctx.order.viewing ?? ctx.order.coffee)
  // a draft until Save (as the taste part's tune has it): back discards it
  const [t, setT] = useState<Tune>(ctx.tune[c.id] ?? {})
  const [ed, setEd] = useState<Editing>(null)
  const shape = useMemo(() => tunedCoffee(c, t), [c, t])
  const roasted = isRoasted(t)
  const before = settingsOf(c, {}, null)
  const after = settingsOf(c, t, null)
  const nudge = (m: AttributeId, x: number) => setT((o) => ({ ...o, [m]: x }))

  return (
    <div data-part="say-it">
      <TopSheet height={ctx.sheetH} still={ctx.still} className={s.sayIt}>
        <LeadPill onPress={ctx.back}>
          <span className={s.backWord}>
            <Chevron />
            {c.name}
          </span>
        </LeadPill>
        <Avatar onPress={() => ctx.go("settings")} />
        <div className={s.sheetMark}>
          <Mark c={c} shape={shape} outline={roasted ? undefined : c} dark={false} w={370} h={380} R={165} axis={ed?.kind === "scale" ? ed.m : null} still={ctx.still} centreOn={c} />
        </div>
        <SheetLine before={before} after={after} />
      </TopSheet>
      {ed == null && <Said c={c} t={t} roasted={roasted} open={setEd} onRoasted={() => setT({})} onSave={() => (ctx.setTune(c.id, { acidity: 0, sweetness: 0, body: 0, bitterness: 0, aroma: 0, ...t }), ctx.back())} />}
      {ed?.kind === "scale" && <ScaleWheel ctx={ctx} m={ed.m} t={t} nudge={nudge} done={() => setEd(null)} />}
      {ed?.kind === "add" && <AddWheel ctx={ctx} was={ed.was} setT={setT} done={() => setEd(null)} cancel={() => (setT(ed.was), setEd(null))} />}
    </div>
  )
}

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m15 18-6-6 6-6" />
  </svg>
)

/** The machine's numbers at the sheet's foot, in its ink: each once, the changed ones as was → now */
function SheetLine({ before, after }: { before: Settings; after: Settings }) {
  // figures that change take tabular figures; the grind's words keep plain Inter (its hyphen sets as in Figma)
  const item = (a: string, b: string, num: boolean) => (
    <span className={`${s.item} ${num ? s.num : ""}`}>
      {a === b ? (
        a
      ) : (
        <>
          <span className={s.was}>{a} → </span>
          <span className={s.now}>{b}</span>
        </>
      )}
    </span>
  )
  return (
    <p className={s.sheetLine} data-part="settings-line">
      <span className={s.item}>Brews at </span>
      {item(`${before.tempC}°`, `${after.tempC}°`, true)}
      {" · "}
      {item(`${before.bloomS}\u00a0s`, `${after.bloomS}\u00a0s`, true)}
      {" · "}
      {item(before.grind, after.grind, false)}
    </p>
  )
}

/* ---------- at rest: the sentence ---------- */

/** "Make it a touch brighter and more fragrant (+)": the phrases white, each opening its scale; "Keep it as roasted"
 * while there's nothing to say yet, "as roasted" opening the measures */
function Said({ c, t, roasted, open, onRoasted, onSave }: {
  c: Coffee
  t: Tune
  roasted: boolean
  open: (e: Editing) => void
  onRoasted: () => void
  onSave: () => void
}) {
  const ms = said(t)
  const more = ms.length < MEASURES.length
  const add = () => open({ kind: "add", was: t })
  // "and" alone on a line (the last phrase and its + didn't fit after it) goes up with the phrase before instead
  const [glue, setGlue] = useState(false)
  const key = `${c.id}|${ms.map((m) => phraseOf(m, t[m])).join(",")}|${glue}`
  const andRef = useRef<HTMLSpanElement>(null)
  const units = useRef<(HTMLSpanElement | null)[]>([])
  useLayoutEffect(() => {
    setGlue(false)
  }, [c.id, ms.map((m) => phraseOf(m, t[m])).join(",")])
  useLayoutEffect(() => {
    const check = () => {
      const a = andRef.current
      const n = ms.length
      const prev = units.current[n - 2], last = units.current[n - 1]
      if (!a || !prev || !last) return
      if (a.offsetTop !== prev.offsetTop && a.offsetTop !== last.offsetTop) setGlue(true)
    }
    check()
    document.fonts?.ready.then(check)
  })
  return (
    <>
      <Fit>
        <Fitted fitKey={key} room={ROOM}>
          {roasted ? (
            <>
              {"Keep it "}
              <Words text="as roasted" onPress={add} label="Say how you want it" />
            </>
          ) : (
            <>
              {"Make it "}
              {ms.map((m, i) => {
                const phrase = phraseOf(m, t[m])!
                const last = i === ms.length - 1
                const beforeLast = i === ms.length - 2
                return (
                  <span key={m}>
                    {i === 0 ? "" : !last ? ", " : glue ? " " : (
                      <>
                        {" "}
                        <span ref={andRef}>and</span>{" "}
                      </>
                    )}
                    {/* a phrase never breaks ("a touch / milder" reads as two things), and the + rides with the last
                        one, so it never sits alone on a line; the sentence steps its size down if one can't fit */}
                    <span className={s.keep} data-whole ref={(el) => void (units.current[i] = el)}>
                      <Words text={phrase} onPress={() => open({ kind: "scale", m })} label={`How much: ${phrase}`} />
                      {beforeLast && glue && "\u00a0and"}
                      {last && more && (
                        <>
                          {" "}
                          <button className={`${kit.key} ${ss.inKey} ${s.plusKey}`} onClick={add} aria-label="Say something more" data-part="key" data-ground="black">
                            <Plus />
                          </button>
                        </>
                      )}
                    </span>
                  </span>
                )
              })}
            </>
          )}
        </Fitted>
      </Fit>
      <Bar label="Save" alarm={false} onPress={onSave}>
        <Key onPress={onRoasted} disabled={roasted}>
          As roasted
        </Key>
      </Bar>
    </>
  )
}

/** a plus, drawn as his clock is (24 box, stroke 1.5, white at 92 %), symmetric so it centres as drawn */
const Plus = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeOpacity={0.92} strokeWidth={1.5} strokeLinecap="round" aria-hidden>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

/* ---------- the one wheel ---------- */

/** One centred drum (his drink's): a measure's whole scale, much more … as roasted … much less. Live: the mark and the
 * numbers on the sheet follow as it turns; Done goes back to the sentence (as roasted takes the phrase out) */
function ScaleWheel({ ctx, m, t, nudge, done }: { ctx: R4Ctx; m: AttributeId; t: Tune; nudge: (m: AttributeId, x: number) => void; done: () => void }) {
  const rows = useMemo(() => scaleRows(m), [m])
  const sizes = useRowSizes(rows)
  const wheel = useWheel({ name: `say-${m}`, count: rows.length, index: rowOf(t[m]), onPick: (i) => nudge(m, STEPS[i]), still: ctx.still })
  const finish = () => {
    nudge(m, STEPS[wheel.settle()])
    done()
  }
  return (
    <>
      <Stage>
        <div ref={wheel.ref} className={d.wheel} role="listbox" aria-label={`How much, ${m}`} aria-activedescendant={`say-${m}-${wheel.near}`} tabIndex={0} data-part="say-wheel" {...wheel.bind()}>
          <Rows pos={wheel.pos} count={rows.length} row={(i) => <span style={{ fontSize: sizes[i] }}>{rows[i]}</span>} align="center" id={`say-${m}`} />
        </div>
      </Stage>
      <Bar label="Done" onPress={finish} alarm={false} />
    </>
  )
}

/** The same drum on the measures not yet said, both ends of each: turning previews the one in the middle (plainly) on
 * the mark; Done says it, Cancel puts the taste back as it was */
function AddWheel({ ctx, was, setT, done, cancel }: { ctx: R4Ctx; was: Tune; setT: (t: Tune) => void; done: () => void; cancel: () => void }) {
  const list = useMemo(() => unsaid(was), [was])
  const rows = useMemo(() => list.map((x) => x.word), [list])
  const sizes = useRowSizes(rows)
  const preview = (i: number) => {
    const x = list[Math.max(0, Math.min(list.length - 1, i))]
    if (x) setT({ ...was, [x.m]: x.dir * STEPS[1] })
  }
  const wheel = useWheel({ name: "say-add", count: rows.length, index: 0, onPick: preview, still: ctx.still })
  // the row in the middle when it opens is already said on the mark
  const first = useRef(false)
  useEffect(() => {
    if (first.current) return
    first.current = true
    preview(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const finish = () => {
    preview(wheel.settle())
    done()
  }
  return (
    <>
      <Stage>
        <div ref={wheel.ref} className={d.wheel} role="listbox" aria-label="Say" aria-activedescendant={`say-add-${wheel.near}`} tabIndex={0} data-part="say-wheel" {...wheel.bind()}>
          <Rows pos={wheel.pos} count={rows.length} row={(i) => <span style={{ fontSize: sizes[i] }}>{rows[i]}</span>} align="center" id="say-add" />
        </div>
      </Stage>
      <Bar label="Done" onPress={finish} alarm={false}>
        <Key onPress={cancel}>Cancel</Key>
      </Bar>
    </>
  )
}
