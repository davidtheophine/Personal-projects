import { useSyncExternalStore } from "react"
import { PROTOTYPE_NAME } from "../store"

/**
 * The canvas's own state: one canvas per screen of a version (its tab and screen, whatever its picks), each viewer's
 * own, kept in this browser. What's on it (the version's iterations, placed once each, so one the viewer removes stays
 * removed), where each card was dragged, and the view (pan and zoom) it was left at. Nothing here is a comment or a
 * prototype's file: losing it only lays the canvas out afresh.
 */
export type Point = { x: number; y: number }
/** A card: one of the version's iterations, at x, y in world px (the prototype's top left is 0, 0) */
export type CanvasItem = { id: string; kind: "iteration"; x: number; y: number; moved?: boolean; data: { iteration: string } }
export type CanvasDoc = {
  v: 1
  view: { x: number; y: number; z: number } | null
  /** the view's layout version: an older one is fitted again */
  lv?: number
  items: CanvasItem[]
  /** the iterations already placed on this canvas, so one taken off isn't put back */
  seen?: string[]
}

const EMPTY: CanvasDoc = { v: 1, view: null, items: [] }
const KEY = (slug: string) => `prototype-canvas:${PROTOTYPE_NAME}:${slug}`
/** A canvas's name: its version and screen */
export const canvasSlug = (tab: string, screen: string) => `${tab}:${screen}`
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** A doc as read back: anything that isn't one (an older shape, a hand edit) is an empty canvas */
function valid(raw: unknown): CanvasDoc | null {
  const d = raw as Partial<CanvasDoc> | null
  if (!d || d.v !== 1 || !Array.isArray(d.items)) return null
  const items = d.items.filter((i): i is CanvasItem => !!i && i.kind === "iteration" && typeof i.id === "string" && typeof i.x === "number" && typeof i.y === "number" && typeof i.data?.iteration === "string")
  const view = d.view && [d.view.x, d.view.y, d.view.z].every((n) => typeof n === "number" && Number.isFinite(n)) ? d.view : null
  return { v: 1, view, lv: typeof d.lv === "number" ? d.lv : undefined, items, seen: Array.isArray(d.seen) ? d.seen.filter((s) => typeof s === "string") : [] }
}

const docs = new Map<string, CanvasDoc>()
const listeners = new Set<() => void>()
const timers = new Map<string, number>()

export function getCanvas(slug: string): CanvasDoc {
  let d = docs.get(slug)
  if (!d) {
    try {
      d = valid(JSON.parse(localStorage.getItem(KEY(slug)) ?? "null")) ?? EMPTY
    } catch {
      d = EMPTY
    }
    docs.set(slug, d)
  }
  return d
}

/** Change a canvas, and save it soon after (a drag or a zoom saves once it settles) */
export function updateCanvas(slug: string, fn: (doc: CanvasDoc) => CanvasDoc) {
  const before = getCanvas(slug)
  const after = fn(before)
  if (after === before) return
  docs.set(slug, after)
  listeners.forEach((l) => l())
  window.clearTimeout(timers.get(slug))
  timers.set(slug, window.setTimeout(() => {
    try {
      localStorage.setItem(KEY(slug), JSON.stringify(docs.get(slug)))
    } catch {
      /* storage off or full: the canvas lasts until a reload */
    }
  }, 300))
}

export function useCanvas(slug: string): CanvasDoc {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => getCanvas(slug),
  )
}
