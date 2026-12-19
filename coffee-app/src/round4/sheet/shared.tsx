import { useRef, useState, type ComponentType, type KeyboardEvent, type PointerEvent } from "react"
import { controlOf, drinkOf } from "../data"
import { R4, machineFor } from "../kit"
import type { Control, ControlId, Order, R4Ctx, View } from "../types"
import s from "./sheet.module.css"

/**
 * What the sheet's looks share: a level's words, a way to set it, the drag that sets it, the readout of an open
 * control, and the machine's boxes. Each look (ruler.tsx) is one SheetLook: what a circle shows, where the open
 * control and its amount go, and how Home says the machine can't brew.
 */

export type Box = { w: number; h: number; x: number; y: number }
export type OpenProps = R4Ctx & { c: Control; v: number; close: () => void }
export type RestProps = { c: Control; v: number; open: boolean; locked: boolean; order: Order }
/** the machine's state as Home says it: a word for the pill, the fix it opens, and the reason Brew can't run (if it can't) */
export type MachineSays = { word: string; fix?: View; block?: { reason: string; fix: View } }

export type SheetLook = {
  id: string
  label: string
  note: string
  /** what a circle shows, at rest */
  Rest: ComponentType<RestProps>
  circleClass?: string
  /** the control, drawn on the sheet while it's open (the circles are gone then) */
  Open: ComponentType<OpenProps>
  /** the machine's box while a control is open (OPEN_MACHINE, if left out): only placed, never another size */
  machineOpen?: Box
  /** what's on the machine's own display while a control is open */
  Screen?: ComponentType<OpenProps>
  /** what's on the machine's own display on Home while it needs something */
  HomeScreen?: ComponentType<{ says: MachineSays; ctx: R4Ctx }>
  /** Home's bar while Brew can't run: disabled with the reason as its word, or the fix itself */
  blocked: "disabled" | "fix"
}

/* ---------- the machine photo's own geometry ---------- */

/**
 * Where the machine's body sits in its photo (fractions of the box): from the hopper's lid to the drip tray's foot, and
 * its left and right sides. Measured on the photo, so a box can be placed by the body rather than by the picture
 */
export const BODY = { l: 0.213, r: 0.757, t: 0.126, b: 0.872, cx: 0.485 }
/** a machine box w wide, its body centred on x = cx and its lid at y = top */
export const machineAt = (w: number, cx: number, top: number): Box => {
  const h = Math.round(w * 1.0055)
  return { w, h, x: Math.round(cx - BODY.cx * w), y: Math.round(top - BODY.t * h) }
}
/** a machine box w wide, its body's left side at x = left and its lid at y = top */
export const machineLeft = (w: number, left: number, top: number): Box => {
  const h = Math.round(w * 1.0055)
  return { w, h, x: Math.round(left - BODY.l * w), y: Math.round(top - BODY.t * h) }
}

/**
 * The machine while a control is open: the size it has under his three-line sentence (417 at −8, 56), so opening a
 * circle from the sentence moves nothing but the sheet's foot ("the machine size can be the same")
 */
export const OPEN_MACHINE: Box = machineFor(R4.sheetShort)

/* ---------- levels ---------- */

export const snap = (c: Control, x: number) => Math.max(c.min, Math.min(c.max, Math.round(x / c.step) * c.step))
/** one control's level (useOrder merges the rest) */
export const setLevel = (ctx: R4Ctx, id: ControlId, x: number) => {
  const v = snap(controlOf(id), x)
  if (v !== ctx.order.levels[id]) ctx.set({ levels: { [id]: v } as Order["levels"] })
}
/** the drink's own amount: what the control starts from (and returns to) */
export const drinkLevel = (o: Order, id: ControlId) => drinkOf(o.drink)[id]
/** "250", or "Off" at nothing (milk in a drip coffee): a word, never just a fainter 0 */
export const levelWord = (v: number) => (v === 0 ? "Off" : String(v))
/** "Water per cup", read aloud with its level */
export const levelLabel = (c: Control, v: number) => `${c.name}, ${v === 0 ? "off" : `${v} ${c.unit}`} per cup`

/* ---------- the drag ---------- */

/**
 * A drag on the control (pointer events, captured, so it keeps going off the element). `begin` keeps what the drag
 * started from; `move` gets the distance in the phone's own px (the phone may be scaled on the canvas), the start, and
 * the event. `engaged` is true while it's held: the extra pointers show only then
 */
export function useDrag<T>(begin: (e: PointerEvent<HTMLElement>) => T, move: (dx: number, dy: number, start: T, e: PointerEvent<HTMLElement>) => void) {
  const st = useRef<{ x: number; y: number; k: number; start: T } | null>(null)
  const [engaged, setEngaged] = useState(false)
  const end = () => {
    st.current = null
    setEngaged(false)
  }
  return {
    engaged,
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const el = e.currentTarget
        const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
        st.current = { x: e.clientX, y: e.clientY, k: k || 1, start: begin(e) }
        setEngaged(true)
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = st.current
        if (!d) return
        move((e.clientX - d.x) / d.k, (e.clientY - d.y) / d.k, d.start, e)
      },
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  }
}

/** arrows step it, Home and End go to its ends: the control is a slider to a keyboard and a screen reader too */
export function sliderKeys(ctx: R4Ctx, c: Control, v: number) {
  return {
    role: "slider",
    tabIndex: 0,
    "aria-label": `${c.name} per cup`,
    "aria-valuemin": c.min,
    "aria-valuemax": c.max,
    "aria-valuenow": v,
    "aria-valuetext": v === 0 ? "Off" : `${v} ${c.unit}`,
    onKeyDown: (e: KeyboardEvent) => {
      const by = { ArrowUp: c.step, ArrowRight: c.step, ArrowDown: -c.step, ArrowLeft: -c.step }[e.key]
      if (by) setLevel(ctx, c.id, v + by)
      else if (e.key === "Home") setLevel(ctx, c.id, c.min)
      else if (e.key === "End") setLevel(ctx, c.id, c.max)
      else return
      e.preventDefault()
    },
  } as const
}

/* ---------- the readout of an open control ---------- */

/** "Water per cup" over "250 ml" (or "Off"), set big: the number this view is about */
export function Readout({ c, v, top, left, align = "center", size = 64 }: { c: Control; v: number; top: number; left?: number; align?: "center" | "left"; size?: number }) {
  return (
    <div className={s.readout} data-align={align} style={{ top, left: align === "left" ? left : 0, width: align === "left" ? undefined : "100%" }} aria-live="polite">
      <span className={s.readName}>{c.name} per cup</span>
      <span className={s.readValue} style={{ fontSize: size }}>
        {levelWord(v)}
        {v !== 0 && <span className={s.readUnit} style={{ fontSize: Math.round(size * 0.375) }}>{c.unit}</span>}
      </span>
    </div>
  )
}
