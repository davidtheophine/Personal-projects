import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react"
import { Icon, PillMenu, ShortcutTooltip } from "../Frame"
import type { Iteration, Picks, Version } from "../types"
import { IterationCard } from "./IterationCard"
import { CARD_HEAD, layoutCanvas, notePlace } from "./layout"
import { removeCards, undoRemove } from "./remove"
import { canvasSlug, getCanvas, uid, updateCanvas, useCanvas } from "./store"
import type { CanvasItem } from "./store"
import "./canvas.css"

const Z = { min: 0.1, max: 4 }
/**
 * Zooming (David, Dec 3: "it jumps between extremes too much", with a mouse). A mouse wheel's notch is one big delta
 * (about 100px, and macOS speeds a fast spin up to 1,000px a notch), so a notch is one even step, whatever its size,
 * eased there; a pinch's deltas are small and many, so it follows the fingers at once. `+` / `−` take a step too
 */
const STEP = 1.15
/** how much a wheel's px of travel zooms (Chrome's pinch reports about 100px for 2.7×) */
const PINCH = 0.01
/** the most one wheel event counts for, in px: a mouse's notch (100px, up to 1,000px spun fast) is one ×1.13 */
const EVENT_MAX = 12
/** how far the zoom may be headed past what's drawn: once the wheel stops, it stops soon after */
const AHEAD = 1.4
/** the fastest the zoom moves, ×6 a second (ln 6): a flung or free-spinning wheel glides, never jumps (Figma's feel) */
const MAX_RATE = Math.log(6)
/** what's drawn eases toward where it's headed with this time constant, in ms */
const EASE_MS = 45
/** the layout's version: a canvas saved under an older one is fitted again */
const LAYOUT_VERSION = 3
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** A wheel's travel in px, whatever unit it came in (lines in Firefox, a page now and then) */
const pxOf = (e: WheelEvent, page: number) => e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page : 1)
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
/** The live prototype's box on the board: an iPhone at 1:1, or a desktop browser window */
export const centralSize = (device: "phone" | "desktop") => (device === "desktop" ? { w: 1280, h: 800 } : { w: 431, h: 903 })

type BoardProps = {
  version: Version
  screen: string
  picks: Picks
  onPick: (choice: string, option: string) => void
  present: boolean
  /** the live prototype for the middle: the frame's own Stage, drawn for the board (onBoard), by App.tsx */
  stage: ReactNode
  /** close the canvas (an iteration opened on the stage) */
  onClose: () => void
  /** the prototype's title, for the prompts it copies */
  title: string
}

/**
 * The canvas, from the design harness's board: the live prototype (a phone at 1:1, or the desktop window) and the
 * version's iterations around it, each drawn live with its picks (IterationCard.tsx; where each goes: layout.ts). Scroll, or Space
 * (or the middle button) and a drag, to pan; pinch or ⌘ / Ctrl and scroll to zoom (over the desktop app too), Fit to
 * see it all; cards drag by their heads and then keep their place. A drag on empty canvas selects the cards it touches
 * (Shift adds, as does Shift and a click on a card's head; ⌘A selects them all), and Delete takes them off, with Undo
 * and ⌘Z (David, Dec 4). Each viewer's own, one per screen whatever its picks, kept in this browser (store.ts).
 */
export function Board({ version, screen, picks, onPick, present, stage, onClose, title }: BoardProps) {
  const device = version.device === "desktop" ? "desktop" : "phone"
  const central = centralSize(device)
  const slug = canvasSlug(version.id, screen)
  const doc = useCanvas(slug)
  const items = doc.items
  // the cards selected (a drag across them, Shift and a click, ⌘A), for Delete: the ones still on the canvas
  const [selectedIds, setSelected] = useState<string[]>([])
  const selected = useMemo(() => new Set(selectedIds.filter((id) => items.some((i) => i.id === id))), [selectedIds, items])
  const selRef = useRef(selected)
  selRef.current = selected
  const itemsRef = useRef(items)
  itemsRef.current = items
  useEffect(() => setSelected((s) => (s.length ? [] : s)), [slug])
  const marquee = useRef<HTMLDivElement>(null)
  // Space held: a drag pans (Figma's hand)
  const [hand, setHand] = useState(false)
  const handRef = useRef(false)
  handRef.current = hand
  // iterations of one component (an iteration's `focus`) are as big as their component: each card reports its size
  // once it's measured, and the layout makes room
  const [pieces, setPieces] = useState<Record<string, { w: number; h: number }>>({})
  const cropOf = (i: CanvasItem) => version.iterations?.find((x) => x.id === i.data.iteration)?.focus
  const sizeHere = (i: CanvasItem) => (cropOf(i) ? pieces[i.id] ?? { w: 360, h: 240 } : { w: central.w, h: central.h + CARD_HEAD })
  const onPieceSize = useCallback((id: string, sz: { w: number; h: number }) => setPieces((p) => (p[id]?.w === sz.w && p[id]?.h === sz.h ? p : { ...p, [id]: sz })), [])
  const board = useRef<HTMLDivElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const zoomLabel = useRef<HTMLButtonElement>(null)
  const zoomOutBtn = useRef<HTMLButtonElement>(null)
  const zoomInBtn = useRef<HTMLButtonElement>(null)
  const view = useRef<{ x: number; y: number; z: number } | null>(null)
  const touched = useRef(false)
  const commitTimer = useRef(0)

  /* the layout, from what's on the canvas and each card's size */
  const layKey = JSON.stringify([items.map((i) => [i.id, i.moved ? `${i.x},${i.y}` : "", pieces[i.id] ? `${pieces[i.id].w}x${pieces[i.id].h}` : ""]), central.w, central.h])
  const lay = useMemo(
    () => layoutCanvas(central, items.map((i) => ({ id: i.id, moved: i.moved ? { x: i.x, y: i.y } : undefined, crop: !!cropOf(i), ...sizeHere(i) }))),
    [layKey],
  )
  // cards take their places without travelling there; once placed, a re-layout glides them
  const [settled, setSettled] = useState(false)
  useEffect(() => setSettled(false), [slug])
  useEffect(() => {
    if (settled) return
    let raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setSettled(true))))
    return () => cancelAnimationFrame(raf)
  }, [settled, slug])

  const apply = () => {
    const v = view.current
    if (!v || !world.current) return
    world.current.style.transform = `translate(${Math.round(v.x)}px, ${Math.round(v.y)}px) scale(${v.z.toFixed(4)})`
    world.current.style.setProperty("--hx-zi", (1 / v.z).toFixed(4))
    if (zoomLabel.current) zoomLabel.current.textContent = `${Math.round(v.z * 100)}%`
    // − and + stand still at the ends rather than do nothing
    if (zoomOutBtn.current) zoomOutBtn.current.disabled = v.z <= Z.min + 1e-4
    if (zoomInBtn.current) zoomInBtn.current.disabled = v.z >= Z.max - 1e-4
  }
  const commit = useCallback(() => {
    const v = view.current
    if (v) updateCanvas(slug, (d) => ({ ...d, view: { ...v }, lv: LAYOUT_VERSION }))
  }, [slug])
  const commitSoon = () => {
    window.clearTimeout(commitTimer.current)
    commitTimer.current = window.setTimeout(commit, 300)
  }
  /** A zoom, at once, around a point in the board's own px */
  const zoomTo = (nz: number, px: number, py: number) => {
    const v = view.current
    if (!v) return
    const z = clamp(nz, Z.min, Z.max)
    v.x = px - (px - v.x) * (z / v.z)
    v.y = py - (py - v.y) * (z / v.z)
    v.z = z
    apply()
  }
  /** Where a stepped zoom is headed, and around which point: what's drawn eases there, a frame at a time */
  const aim = useRef<{ z: number; px: number; py: number } | null>(null)
  const easing = useRef(0)
  useEffect(() => () => cancelAnimationFrame(easing.current), [])
  const stepTo = (nz: number, px: number, py: number) => {
    touched.current = true
    const z = clamp(nz, Z.min, Z.max)
    if (reduced()) {
      aim.current = null
      zoomTo(z, px, py)
      commitSoon()
      return
    }
    aim.current = { z, px, py }
    if (easing.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const a = aim.current, v = view.current
      if (!a || !v) {
        easing.current = 0
        return
      }
      const dt = Math.min(64, Math.max(0, now - last))
      const k = 1 - Math.exp(-dt / EASE_MS)
      last = now
      const from = Math.log(v.z), to = Math.log(a.z)
      const done = Math.abs(to - from) < 0.003
      // eased, and never faster than MAX_RATE
      const move = Math.sign(to - from) * Math.min(Math.abs(to - from) * k, (MAX_RATE * dt) / 1000)
      zoomTo(done ? a.z : Math.exp(from + move), a.px, a.py)
      if (done) {
        aim.current = null
        easing.current = 0
        commitSoon()
        return
      }
      easing.current = requestAnimationFrame(tick)
    }
    easing.current = requestAnimationFrame(tick)
  }
  /** A step in or out (a wheel's notch, + or −), from where the last step was headed, never more than two steps ahead
   * of what's drawn: a flung wheel can't throw the view to an end */
  const step = (dir: 1 | -1, px: number, py: number) => {
    const v = view.current
    if (!v) return
    const to = (aim.current?.z ?? v.z) * (dir > 0 ? STEP : 1 / STEP)
    stepTo(clamp(to, v.z / (STEP * STEP), v.z * STEP * STEP), px, py)
  }
  /** A wheel or a pinch that zooms, at a point in this window's coordinates */
  const wheelZoom = (clientX: number, clientY: number, e: WheelEvent) => {
    const v = view.current
    const b = board.current?.getBoundingClientRect()
    if (!v || !b) return
    const px = clientX - b.left, py = clientY - b.top
    const d = pxOf(e, b.height)
    if (!d) return
    // every wheel and pinch the same way: each event counts for at most a notch, adds to where the zoom is headed (never
    // more than AHEAD past what's drawn), and what's drawn glides there no faster than MAX_RATE
    const from = aim.current?.z ?? v.z
    const to = from * Math.exp(-clamp(d, -EVENT_MAX, EVENT_MAX) * PINCH)
    stepTo(clamp(to, v.z / AHEAD, v.z * AHEAD), px, py)
  }
  /** − and + (and ⌘ − / ⌘ +): a step around the board's middle */
  const stepMiddle = (dir: 1 | -1) => {
    const b = board.current?.getBoundingClientRect()
    if (b) step(dir, b.width / 2, b.height / 2)
  }
  /** The zoom's label (and ⌘ 0): back to 100%, around the middle */
  const actualSize = () => {
    const b = board.current?.getBoundingClientRect()
    if (b) stepTo(1, b.width / 2, b.height / 2)
  }

  /** Everything in view, with room for the frame's bar above and the pills below; saved only when the viewer asked */
  const fit = useCallback((save = true) => {
    const b = board.current?.getBoundingClientRect()
    if (!b) return
    aim.current = null
    const at = (i: CanvasItem) => lay.pos[i.id] ?? { x: i.x, y: i.y }
    const boxes = [{ x: 0, y: 0, w: central.w, h: central.h }, ...items.map((i) => ({ ...at(i), ...sizeHere(i) }))]
    // the note an empty canvas shows where the cards would be
    if (!items.length) boxes.push({ ...notePlace(central), h: 120 })
    const minX = Math.min(...boxes.map((r) => r.x)), minY = Math.min(...boxes.map((r) => r.y))
    const maxX = Math.max(...boxes.map((r) => r.x + r.w)), maxY = Math.max(...boxes.map((r) => r.y + r.h))
    const top = 80, bottom = 72, side = 48
    const z = clamp(Math.min((b.width - 2 * side) / (maxX - minX), (b.height - top - bottom) / (maxY - minY)), Z.min, 1)
    view.current = { x: (b.width - (maxX - minX) * z) / 2 - minX * z, y: top + (b.height - top - bottom - (maxY - minY) * z) / 2 - minY * z, z }
    apply()
    if (save) commit()
  }, [items, lay, central.w, central.h, commit, pieces])

  // the first view: the one this viewer left it at, else everything fitted, and fitted again as cards land (a
  // version's iterations, a crop measured) until they move it themselves
  const autoFit = useRef<{ slug: string; on: boolean } | null>(null)
  useLayoutEffect(() => {
    if (autoFit.current?.slug !== slug) {
      const d = getCanvas(slug)
      autoFit.current = { slug, on: !d.view || (d.lv ?? 0) < LAYOUT_VERSION }
      touched.current = false
      view.current = null
    }
    if (touched.current) return
    if (autoFit.current.on) fit(false)
    else if (!view.current) {
      view.current = { ...getCanvas(slug).view! }
      apply()
    }
  }, [fit, slug])

  // the version's iterations that change something on this screen, each placed once, under the prototype; one the
  // viewer removes stays removed
  useEffect(() => {
    if (!version.iterations?.length) return
    // one component's iteration (its `focus`) is for the canvas whatever switches it on; a whole screen's when one of
    // its picks is a choice on this screen
    const shown = (it: Iteration) => !!it.focus || Object.keys(it.picks).some((k) => (version.choices ?? []).some((c) => c.id === k && (!c.screens || c.screens.includes(screen))))
    const unseen = (seen: string[] | undefined) => (version.iterations ?? []).filter((it) => !(seen ?? []).includes(it.id) && shown(it))
    if (!unseen(getCanvas(slug).seen).length) return
    updateCanvas(slug, (d) => {
      const fresh = unseen(d.seen)
      if (!fresh.length) return d
      const placed = [...d.items]
      for (const it of fresh) placed.push({ id: uid(), kind: "iteration", x: 0, y: central.h + 120, data: { iteration: it.id } })
      return { ...d, items: placed, seen: [...(d.seen ?? []), ...fresh.map((f) => f.id)] }
    })
  }, [version, slug, screen, central.h])

  // scroll pans; pinch (or ⌘ / Ctrl and scroll) zooms around the pointer; scrolling inside the live screen stays its own
  const gesturing = useRef(false)
  /** A plain scroll pans the board */
  const wheelPan = (e: WheelEvent) => {
    const v = view.current
    if (!v) return
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (board.current?.clientHeight ?? 800) : 1
    v.x -= e.deltaX * unit
    v.y -= e.deltaY * unit
    touched.current = true
    apply()
    commitSoon()
  }
  const wheelPanRef = useRef(wheelPan)
  wheelPanRef.current = wheelPan
  useEffect(() => {
    const el = board.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const v = view.current
      if (!v) return
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        if (!gesturing.current) wheelZoom(e.clientX, e.clientY, e)
        return
      }
      if ((e.target as Element | null)?.closest?.("[data-harness-target], .hx-iter-body")) return
      e.preventDefault()
      wheelPanRef.current(e)
    }
    // Safari's pinch comes as gesture events, its scale counted from the gesture's start
    type Gesture = Event & { scale: number; clientX: number; clientY: number }
    let from = 1
    const begin = (e: Event) => {
      e.preventDefault()
      gesturing.current = true
      aim.current = null
      from = view.current?.z ?? 1
    }
    const change = (e: Event) => {
      e.preventDefault()
      const g = e as Gesture
      const b = el.getBoundingClientRect()
      touched.current = true
      zoomTo(from * g.scale, g.clientX - b.left, g.clientY - b.top)
    }
    const end = (e: Event) => {
      e.preventDefault()
      gesturing.current = false
      commitSoon()
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("gesturestart", begin)
    el.addEventListener("gesturechange", change)
    el.addEventListener("gestureend", end)
    return () => {
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("gesturestart", begin)
      el.removeEventListener("gesturechange", change)
      el.removeEventListener("gestureend", end)
    }
  })
  // ⌘ + and ⌘ − step, ⌘ 0 goes back to 100% (Figma's keys): the canvas's own while it's open, never while typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]")) return
      if (e.key === "=" || e.key === "+") {
        e.preventDefault()
        stepMiddle(1)
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault()
        stepMiddle(-1)
      } else if (e.key === "0") {
        e.preventDefault()
        actualSize()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })
  // a pinch over a desktop window lands in its iframe: catch it there (same origin) and zoom the board instead. One
  // listener per page for the board's whole life (David, Dec 3: hooking again on every redraw stacked dozens of them, so
  // one Ctrl-scroll zoomed dozens of times: 10% to 400%), calling the latest zoom, and all taken off when the board goes
  const wheelZoomRef = useRef(wheelZoom)
  wheelZoomRef.current = wheelZoom
  useEffect(() => {
    const el = board.current
    if (!el) return
    const hooked = new Map<Window, (e: WheelEvent) => void>()
    const loads = new WeakSet<HTMLIFrameElement>()
    const hook = (f: HTMLIFrameElement) => {
      let w: Window | null = null
      try {
        w = f.contentWindow
      } catch {
        return
      }
      if (!w || hooked.has(w)) return
      const on = (e: WheelEvent) => {
        if (!(e.ctrlKey || e.metaKey)) return
        e.preventDefault()
        const r = f.getBoundingClientRect()
        const s = f.offsetWidth ? r.width / f.offsetWidth : 1
        wheelZoomRef.current(r.left + e.clientX * s, r.top + e.clientY * s, e)
      }
      try {
        w.addEventListener("wheel", on, { passive: false })
      } catch {
        return
      }
      hooked.set(w, on)
    }
    const scan = () => el.querySelectorAll("iframe").forEach((f) => {
      hook(f)
      if (!loads.has(f)) {
        loads.add(f)
        f.addEventListener("load", () => hook(f))
      }
    })
    scan()
    const watch = new MutationObserver(scan)
    watch.observe(el, { childList: true, subtree: true })
    return () => {
      watch.disconnect()
      for (const [w, on] of hooked) {
        try {
          w.removeEventListener("wheel", on)
        } catch {
          /* its page went */
        }
      }
    }
  }, [])

  /** A click on empty canvas (no drag) lets the selection go (Shift keeps it) */
  const letGo = (shift: boolean) => {
    if (!shift) setSelected((s) => (s.length ? [] : s))
  }
  /** On empty canvas: a drag selects; Space and a drag, or the middle button, pans (Figma's way) */
  const onBoardDown = (e: ReactPointerEvent) => {
    if ((e.button !== 0 && e.button !== 1) || (e.target as Element).closest("[data-harness-target], .hx-item, .frame-versions, .hx-board-tools")) return
    // no text selected by the drag; and focus leaves what had it, as a press on the page would do, so Delete and ⌘A
    // are the canvas's after
    e.preventDefault()
    const had = document.activeElement
    if (had instanceof HTMLElement && had !== document.body) had.blur()
    if (e.button === 1 || handRef.current) pan(e)
    else select(e)
  }
  const pan = (e: ReactPointerEvent) => {
    const v = view.current
    if (!v) return
    const start = { x: v.x, y: v.y, cx: e.clientX, cy: e.clientY }
    let dragged = false
    const el = board.current!
    el.setPointerCapture(e.pointerId)
    el.classList.add("is-panning")
    const move = (m: PointerEvent) => {
      if (Math.abs(m.clientX - start.cx) + Math.abs(m.clientY - start.cy) > 4) dragged = true
      v.x = start.x + m.clientX - start.cx
      v.y = start.y + m.clientY - start.cy
      apply()
    }
    const up = () => {
      el.classList.remove("is-panning")
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      if (!dragged) letGo(e.shiftKey)
      touched.current = true
      commit()
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
  }
  /**
   * The selection box (David, Dec 4: "select a bunch of frames by dragging my mouse"): every card it touches is
   * selected as it's drawn; with Shift, added to what was. Measured on screen, so the zoom doesn't matter
   */
  const select = (e: ReactPointerEvent) => {
    const el = board.current!
    const start = { x: e.clientX, y: e.clientY }
    const base = e.shiftKey ? [...selRef.current] : []
    let dragged = false
    let last = ""
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent) => {
      if (!dragged && Math.abs(m.clientX - start.x) + Math.abs(m.clientY - start.y) <= 4) return
      if (!dragged) {
        dragged = true
        el.classList.add("is-selecting")
      }
      const b = el.getBoundingClientRect()
      const r = { l: Math.min(start.x, m.clientX), t: Math.min(start.y, m.clientY), r: Math.max(start.x, m.clientX), b: Math.max(start.y, m.clientY) }
      const box = marquee.current
      if (box) Object.assign(box.style, { display: "block", left: `${r.l - b.left}px`, top: `${r.t - b.top}px`, width: `${r.r - r.l}px`, height: `${r.b - r.t}px` })
      const ids = new Set(itemsRef.current.map((i) => i.id))
      const hit = Array.from(el.querySelectorAll<HTMLElement>(".hx-world > .hx-item[data-item]")).filter((n) => {
        if (!ids.has(n.dataset.item ?? "")) return false
        const q = n.getBoundingClientRect()
        return q.right >= r.l && q.left <= r.r && q.bottom >= r.t && q.top <= r.b
      }).map((n) => n.dataset.item!)
      const next = [...new Set([...base, ...hit])]
      const key = next.join()
      if (key !== last) {
        last = key
        setSelected(next)
      }
    }
    const up = () => {
      el.classList.remove("is-selecting")
      if (marquee.current) marquee.current.style.display = "none"
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      if (!dragged) letGo(e.shiftKey)
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
  }
  /** Shift and a click on a card: in the selection or out of it, without opening it */
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s.filter((x) => selRef.current.has(x)), id]))

  // Delete or Backspace takes the selection off the canvas (Undo in the toast, or ⌘Z); Esc lets it go; ⌘A selects every
  // card; Space held over the board pans. Never while typing
  useEffect(() => {
    const typing = (t: EventTarget | null) => !!(t as Element | null)?.closest?.("input, textarea, select, [contenteditable]")
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return
      const meta = e.metaKey || e.ctrlKey
      const sel = [...selRef.current]
      if ((e.key === "Delete" || e.key === "Backspace") && !meta && !e.altKey && sel.length) {
        e.preventDefault()
        removeCards(slug, sel)
        setSelected([])
      } else if (e.key === "Escape" && sel.length) {
        setSelected([])
      } else if (meta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z") {
        if (undoRemove(slug)) e.preventDefault()
      } else if (meta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "a") {
        if (!itemsRef.current.length) return
        e.preventDefault()
        setSelected(itemsRef.current.map((i) => i.id))
      } else if (e.code === "Space" && !meta && board.current?.matches(":hover")) {
        // over the board, Space is the hand, whatever has focus: the Canvas button just pressed would otherwise take
        // the Space and close the canvas
        e.preventDefault()
        if (!e.repeat) setHand(true)
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !handRef.current) return
      e.preventDefault()
      setHand(false)
    }
    const off = () => setHand(false)
    window.addEventListener("keydown", onKey)
    window.addEventListener("keyup", onUp)
    window.addEventListener("blur", off)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("keyup", onUp)
      window.removeEventListener("blur", off)
    }
  }, [slug])

  /** A card drags by its head. A press on a card that isn't selected lets the selection go; Shift and a click toggles it
   * (onClickCapture), so Shift never drags */
  const onItemDown = (item: CanvasItem, e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    if (e.shiftKey) {
      e.preventDefault()
      return
    }
    if (selRef.current.size && !selRef.current.has(item.id)) setSelected([])
    if (!(e.target as Element).closest(".hx-item-head") || (e.target as Element).closest("button, a")) return
    const node = e.currentTarget
    const z = view.current?.z ?? 1
    const from = lay.pos[item.id] ?? { x: item.x, y: item.y }
    const start = { x: from.x, y: from.y, cx: e.clientX, cy: e.clientY }
    let at = { ...from }
    node.setPointerCapture(e.pointerId)
    node.classList.add("is-dragging")
    const move = (m: PointerEvent) => {
      at = { x: start.x + (m.clientX - start.cx) / z, y: start.y + (m.clientY - start.cy) / z }
      node.style.translate = `${Math.round(at.x)}px ${Math.round(at.y)}px`
    }
    const up = () => {
      node.classList.remove("is-dragging")
      node.removeEventListener("pointermove", move)
      node.removeEventListener("pointerup", up)
      node.removeEventListener("pointercancel", up)
      const x = Math.round(at.x), y = Math.round(at.y)
      if (x === Math.round(from.x) && y === Math.round(from.y)) return
      // the viewer arranging the canvas: it stops fitting itself, so the view doesn't jump under the card just dropped
      touched.current = true
      updateCanvas(slug, (d) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, x, y, moved: true } : i)) }))
    }
    node.addEventListener("pointermove", move)
    node.addEventListener("pointerup", up)
    node.addEventListener("pointercancel", up)
  }

  const choices = (version.choices ?? []).filter((c) => (!c.screens || c.screens.includes(screen)) && (!present || c.present))
  return (
    <div className={`hx-board${hand ? " is-hand" : ""}`} ref={board} onPointerDown={onBoardDown}>
      <div className="hx-world" ref={world}>
        <div className="hx-central" data-harness-target style={{ width: central.w, height: central.h }}>
          {stage}
        </div>
        {items.map((i) => {
          const sz = sizeHere(i)
          const at = lay.pos[i.id] ?? { x: i.x, y: i.y }
          return (
            <div key={i.id} className={`hx-item is-${i.kind}${settled ? "" : " is-placing"}${selected.has(i.id) ? " is-selected" : ""}`} data-item={i.id} style={{ translate: `${Math.round(at.x)}px ${Math.round(at.y)}px`, width: sz.w }} onPointerDown={(e) => onItemDown(i, e)}
              onClickCapture={(e) => {
                if (e.shiftKey) {
                  e.preventDefault()
                  e.stopPropagation()
                  toggle(i.id)
                }
              }}>
              <IterationCard item={i} version={version} screen={screen} picks={picks} onPick={onPick} onOpen={onClose} slug={slug} title={title} onSize={onPieceSize} />
            </div>
          )
        })}
        {!items.length && (
          <div className="hx-board-empty" style={{ translate: `${notePlace(central).x}px ${notePlace(central).y}px`, width: notePlace(central).w }}>
            <p className="hx-board-empty-text">Iterations of this screen land here. Ask Claude Code for some (“put 4 variants of the header on the canvas”): each is an iteration of this version.</p>
          </div>
        )}
      </div>
      <div className="hx-marquee" ref={marquee} aria-hidden />
      {choices.length > 0 && (
        <div className="frame-versions">
          {choices.map((c) => <PillMenu key={c.id} label={c.label} name={c.name} options={c.options} value={picks[c.id] ?? c.default} onChange={(o) => onPick(c.id, o)} />)}
        </div>
      )}
      <div className="hx-board-tools">
        <ShortcutTooltip label="Zoom out" shortcut="−" side="top" align="end">
          <button ref={zoomOutBtn} type="button" className="hx-zoom-btn hx-zoom-out" aria-label="Zoom out" aria-keyshortcuts="Meta+Minus" onClick={() => stepMiddle(-1)}><Icon name="minus" size={16} /></button>
        </ShortcutTooltip>
        <ShortcutTooltip label="Back to 100%" shortcut="0" side="top" align="end">
          <button ref={zoomLabel} type="button" className="hx-board-zoom" aria-label="Zoom to 100%" aria-keyshortcuts="Meta+0" onClick={actualSize} />
        </ShortcutTooltip>
        <ShortcutTooltip label="Zoom in" shortcut="+" side="top" align="end">
          <button ref={zoomInBtn} type="button" className="hx-zoom-btn hx-zoom-in" aria-label="Zoom in" aria-keyshortcuts="Meta+Equal" onClick={() => stepMiddle(1)}><Icon name="plus" size={16} /></button>
        </ShortcutTooltip>
        <button type="button" className="hx-pill is-small hx-board-fit" onClick={() => { touched.current = true; fit(true) }}>Fit</button>
      </div>
    </div>
  )
}
