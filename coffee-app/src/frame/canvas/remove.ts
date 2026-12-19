import { toast } from "../toast"
import { getCanvas, updateCanvas } from "./store"
import type { CanvasItem } from "./store"

/**
 * Cards off the canvas, and back: one card's Remove, or every selected card at once (David, Dec 4: drag across cards,
 * then Delete). The toast says how many went, with Undo; ⌘Z on the canvas undoes the last removal too, one at a time.
 * Undo puts each card back where it was. Only the canvas changes: an iteration stays in the prototype
 */
type Taken = { slug: string; gone: { item: CanvasItem; at: number }[]; undone: boolean }
const taken: Taken[] = []

/** Takes the cards in `ids` off the canvas at `slug`, says so with Undo; how many went */
export function removeCards(slug: string, ids: string[]): number {
  const want = new Set(ids)
  const gone = getCanvas(slug).items.flatMap((item, at) => (want.has(item.id) ? [{ item, at }] : []))
  if (!gone.length) return 0
  updateCanvas(slug, (d) => ({ ...d, items: d.items.filter((i) => !want.has(i.id)) }))
  const t: Taken = { slug, gone, undone: false }
  taken.push(t)
  if (taken.length > 30) taken.shift()
  toast(gone.length === 1 ? "Removed from the canvas" : `Removed ${gone.length} cards`, () => putBack(t))
  return gone.length
}

/** ⌘Z on the canvas: the last removal there that's still undone, put back. False when there's none */
export function undoRemove(slug: string): boolean {
  for (let i = taken.length - 1; i >= 0; i--) {
    const t = taken[i]
    if (t.slug !== slug || t.undone) continue
    putBack(t)
    return true
  }
  return false
}

/** Each card back at its place in the order (the earliest first, so the order comes back as it was), once */
function putBack(t: Taken) {
  if (t.undone) return
  t.undone = true
  updateCanvas(t.slug, (d) => {
    const items = [...d.items]
    for (const g of [...t.gone].sort((a, b) => a.at - b.at)) if (!items.some((i) => i.id === g.item.id)) items.splice(Math.min(g.at, items.length), 0, g.item)
    return { ...d, items }
  })
}
