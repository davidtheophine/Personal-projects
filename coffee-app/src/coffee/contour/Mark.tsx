import { useMemo, useRef, useState, type PointerEvent } from "react"
import type { Coffee, FamilyId, MarkProps } from "../types"
import { Labels, Rings } from "./Contour"
import { PrintWords } from "./Print"
import { stackOf } from "./stack"
import { familyAt, flatLayout, sized } from "./flat"
import { Key, KEY, keyLayout, LiftRings, MAP, MapWords } from "./Words"

/**
 * How a hero mark carries its notes (round 3). "along" is round 2's and the default, so every round-2 frame stays as
 * it was:
 * - `along`  each outer family's first note glyph by glyph along its band, the core's flat on the summit
 * - `map`    every note level, on one axis through the summit, in its own family's tone; the steps part under it
 * - `print`  the notes printed into the rings: larger, blended, so each letter takes the ring it lies on
 * - `key`    no words on the rings; a key under them, each family's rings unrolled beside its notes
 * - `touch`  one at a time: the band under your finger lifts and names itself (the strongest note at rest)
 * - `none`   no words
 */
export type WordsLook = "along" | "map" | "print" | "key" | "touch" | "none"

export type ContourProps = MarkProps & {
  words?: WordsLook
  /** the lifted band (touch, key); leave it out to let the mark keep its own */
  focus?: FamilyId | null
  onFocus?: (f: FamilyId | null) => void
}

/** The family the touch look names at rest: its strongest note's */
export const restFocus = (c: Coffee): FamilyId => c.notes[0].family

/** Contour: the coffee as stepped rings of what it tastes of, deepening to its roast at an off-centre core. At hero
 * size its notes are set on it, as `words` says (round 2's along their bands by default) */
export function Mark(props: ContourProps) {
  const { size, words = "along" } = props
  if (size !== "hero" || words === "along" || words === "none") return <PlainMark {...props} words={words} />
  if (words === "key") return <KeyMark {...props} />
  return <WordsMark {...props} words={words} />
}

/** Round 2's mark, exactly: the rings, and at hero size its notes along their bands */
function PlainMark({ coffee, size, w, h, dark, words }: ContourProps) {
  const st = stackOf(coffee, size, w, h, dark)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={coffee.name} style={{ display: "block" }}>
      <Rings st={st} dark={dark} />
      {size === "hero" && words === "along" && <Labels coffee={coffee} st={st} />}
    </svg>
  )
}

/** Cut paper: the same rings, each a sheet laid on the one below */
export function PaperMark({ coffee, size, w, h, dark }: MarkProps) {
  const st = stackOf(coffee, size, w, h, dark)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={coffee.name} style={{ display: "block" }}>
      <Rings st={st} dark={dark} paper />
    </svg>
  )
}

/** A focus the mark holds itself unless it's given one */
function useFocus(props: ContourProps, rest: FamilyId | null) {
  const [own, setOwn] = useState<FamilyId | null>(rest)
  const focus = props.focus !== undefined ? props.focus : own
  const set = (f: FamilyId | null) => {
    if (props.focus === undefined) setOwn(f)
    props.onFocus?.(f)
  }
  return [focus, set] as const
}

const said = (c: Coffee) => `${c.name}: ${c.notes.map((n) => n.word).join(", ")}`

function WordsMark(props: ContourProps & { words: "map" | "print" | "touch" }) {
  const { coffee, size, w, h, dark, still, words } = props
  const st = useMemo(() => stackOf(coffee, size, w, h, dark), [coffee, size, w, h, dark])
  const flats = useMemo(() => (words === "print" ? undefined : flatLayout(coffee, st, sized(MAP, st))), [coffee, st, words])
  const [focus, setFocus] = useFocus(props, words === "touch" ? restFocus(coffee) : null)
  const ref = useRef<SVGSVGElement>(null)
  const down = useRef(false)
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = ref.current!.getBoundingClientRect()
    const f = familyAt(st, ((e.clientX - r.left) * w) / r.width, ((e.clientY - r.top) * h) / r.height)
    if (f && f !== focus) setFocus(f)
  }
  const touch =
    words === "touch"
      ? {
          onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
            down.current = true
            ref.current?.setPointerCapture(e.pointerId)
            pick(e)
          },
          onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
            if (down.current) pick(e)
          },
          onPointerUp: () => {
            down.current = false
          },
          onPointerCancel: () => {
            down.current = false
          },
          style: { display: "block", touchAction: "none", cursor: "pointer" } as const,
        }
      : { style: { display: "block" } as const }
  return (
    <svg ref={ref} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={said(coffee)} data-contour-words={words} {...touch}>
      {words === "touch" ? <LiftRings st={st} dark={dark} lift={focus} still={still} /> : words === "map" && <Rings st={st} dark={dark} />}
      {words === "map" && <MapWords coffee={coffee} st={st} dark={dark} flats={flats} />}
      {words === "touch" && <MapWords coffee={coffee} st={st} dark={dark} flats={flats} only={focus} />}
      {words === "print" && <PrintWords coffee={coffee} st={st} dark={dark} />}
    </svg>
  )
}

/** The rings over their key: the rings fill the box above it */
function KeyMark(props: ContourProps) {
  const { coffee, size, w, h, dark, still } = props
  // the rings take the box less one row of key, the same for every coffee (so size still means taste); a key too
  // long for one row takes a second, and only then do its rings give way
  const probe = useMemo(() => stackOf(coffee, size, w, h - KEY.row - KEY.top, dark), [coffee, size, w, h, dark])
  const rows = Math.round(keyLayout(coffee, probe, w).h / KEY.row)
  const rh = h - rows * KEY.row - KEY.top
  const st = useMemo(() => (rows === 1 ? probe : stackOf(coffee, size, w, rh, dark)), [rows, probe, coffee, size, w, rh, dark])
  const key = useMemo(() => keyLayout(coffee, st, w), [coffee, st, w])
  const [focus, setFocus] = useFocus(props, null)
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={said(coffee)} style={{ display: "block" }} data-contour-words="key">
      <LiftRings st={st} dark={dark} lift={focus} still={still} />
      <Key entries={key.entries} x0={0} y0={rh + KEY.top} dark={dark} lift={focus} onLift={setFocus} />
    </svg>
  )
}
