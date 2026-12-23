/**
 * Where the cards sit on the canvas: the prototype at 0, 0, and the version's iterations around it. Beside a phone,
 * whole screens stand in a row to its right, their phones level with it, so the same part of each sits on the same
 * line; one component's (an iteration with `focus`) stand in columns after them, top to bottom, a new column once one
 * is as tall as the phone. Under a desktop window, which is wide: one component's in rows of up to four, then whole
 * windows one under another (the design harness's layout). A card the viewer moved keeps its place, and nothing
 * lands on it: each card takes the first clear space from where it belongs, down (David, Dec 8: "It should be aware
 * of the canvas and place things intelligently"). Pure: the board hands in each card's size.
 */
export type Box = { x: number; y: number; w: number; h: number }
export type Point = { x: number; y: number }

/** a card's head (its name, what it tries, its buttons), in world px */
export const CARD_HEAD = 72
const ROW_GAP = 48
const COL_GAP = 32
/** The space kept between cards: two boxes nearer than this count as touching */
const MARGIN = 24

/** an iteration; `crop`: one component's (its `focus`), at its measured size; a whole screen's is the prototype's */
export type IterIn = { id: string; moved?: Point; crop?: boolean; w: number; h: number }
export type Layout = { pos: Record<string, Point> }

const near = (a: Box, b: Box) => a.x < b.x + b.w + MARGIN && b.x < a.x + a.w + MARGIN && a.y < b.y + b.h + MARGIN && b.y < a.y + a.h + MARGIN
/** The first top at or below `top` where a w × h box at x keeps clear of every box in `taken` */
function clearTop(taken: Box[], x: number, top: number, w: number, h: number): number {
  let y = top
  for (let n = 0; n < 500; n++) {
    const hit = taken.filter((b) => near({ x, y, w, h }, b))
    if (!hit.length) break
    y = Math.max(...hit.map((b) => b.y + b.h)) + MARGIN
  }
  return y
}

/** the gap between the prototype and the cards beside or under it */
export const GAP = 120

export function layoutCanvas(central: { w: number; h: number }, iters: IterIn[]): Layout {
  const pos: Record<string, Point> = {}
  // what's on the board already: the prototype, and what the viewer moved, which stays where it was put
  const taken: Box[] = [{ x: 0, y: 0, w: central.w, h: central.h }]
  for (const it of iters) if (it.moved) taken.push({ ...it.moved, w: it.w, h: it.h })
  const crops = iters.filter((v) => v.crop && !v.moved)
  const screens = iters.filter((v) => !v.crop && !v.moved)
  const put = (id: string, x: number, y: number, w: number, h: number) => {
    const top = clearTop(taken, x, y, w, h)
    pos[id] = { x, y: top }
    taken.push({ x, y: top, w, h })
    return top
  }

  if (central.h >= central.w) {
    /* beside a phone: whole screens in a row, their phones level with the prototype's (the head above), then the
       components in columns */
    let x = central.w + GAP
    for (const it of screens) {
      put(it.id, x, -CARD_HEAD, it.w, it.h)
      x += it.w + 60
    }
    let y = 0, colW = 0
    for (const c of crops) {
      if (y > 0 && y + c.h > central.h) {
        x += colW + COL_GAP
        y = 0
        colW = 0
      }
      y = put(c.id, x, y, c.w, c.h) + c.h + ROW_GAP
      colW = Math.max(colW, c.w)
    }
  } else {
    /* under a desktop window: the components in rows of up to four, then whole windows in a column */
    let iy = central.h + GAP
    for (let k = 0; k < crops.length; k += 4) {
      const these = crops.slice(k, k + 4)
      const w = these.reduce((t, c) => t + c.w, 0) + COL_GAP * (these.length - 1)
      const h = Math.max(...these.map((c) => c.h))
      const top = clearTop(taken, 0, iy, w, h)
      let x = 0
      for (const c of these) {
        pos[c.id] = { x, y: top }
        x += c.w + COL_GAP
      }
      taken.push({ x: 0, y: top, w, h })
      iy = top + h + ROW_GAP
    }
    if (crops.length) iy += 24
    for (const it of screens) iy = put(it.id, 0, iy, it.w, it.h) + it.h + 60
  }
  for (const it of iters) if (it.moved) pos[it.id] = it.moved
  return { pos }
}

/** Where an empty canvas's note goes: where the first card would */
export const notePlace = (central: { w: number; h: number }) => (central.h >= central.w ? { x: central.w + GAP, y: 0, w: 320 } : { x: 0, y: central.h + GAP, w: central.w })
