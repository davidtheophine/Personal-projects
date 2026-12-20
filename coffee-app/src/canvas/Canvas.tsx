import { Component, memo, type ComponentType, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { BAGS } from "../brew/data"
import type { BagId, StateId } from "../brew/types"
import { directionOf } from "../directions"
import type { FrameGroup, FrameSpec, PhoneScreen } from "../directions/types"
import { useFrameRoute } from "../frame/bridge"
import { r2Of } from "../round2"
import type { HomeState, R2PhoneProps, Sheet } from "../round2/types"
import { roundOf, type CanvasDirection, type Round } from "./rounds"
import { PARTS, R3App, type Looks } from "../round3"
import { KEYS as KEYS4, PARTS as PARTS4, R4App, type Ideas as Ideas4, type Looks as Looks4 } from "../round4"
import { MACHINE_STATES } from "../round4/data"
import type { View as View4 } from "../round4/types"
import { KEYS as KEYS5, PARTS as PARTS5, R5App, START_FROM as START5, type Ideas as Ideas5, type Looks as Looks5 } from "../round5"
import { MACHINE_STATES as MACHINE_STATES5 } from "../round5/data"
import type { View as View5 } from "../round5/types"
import type { DrinkId, View } from "../round3/types"
import { levelsOf } from "../round3/data"
import { createCamera, type Cam, type Camera } from "./camera"
import {
  deleteNote,
  directionKey,
  effectiveVote,
  frameKey,
  newNoteId,
  putNote,
  sectionKey,
  setVote,
  setVotes,
  useNotes,
  useVotes,
  useVotesFailed,
  votesWhere,
  type Note,
  type VoteItem,
  type VoteValue,
} from "./votes"
import "./canvas.css"

/**
 * The canvas: every direction's frames on one Figma-like page. The world moves under a camera (camera.ts): scroll or
 * Space-drag pans, a pinch or ⌘-scroll zooms about the pointer, Shift-1 fits it all. Names, ✓ / ✗, the selection and
 * notes sit on a layer above it at their own size, the way Figma keeps a frame's name the same size at every zoom.
 *
 * - ✓ / ✗ on a frame, on a section's title (the whole section) or a direction's name (the whole direction).
 * - Drag on the canvas to select (⌥-drag starts over a frame too), Shift adds; click a name to select it, a section's
 *   or a direction's title to select all of it. Then ✓, ✗ or a note for the lot.
 * - C, then click: the frame's own comments, on any element inside a frame.
 *
 * Routes (the sidebar's screens), for round 1; round 2's are the same under /r2 (rounds.ts):
 *   /                      every direction, a row each
 *   /d/<direction>         the same, moved to that direction's row
 *   /by-element            a row per element (Brew control, Levels…), every direction's take side by side
 *   /row/<direction>       one row alone, laid out as a plain page (screenshots)
 *   /frame/<dir>/<frame>   one frame alone, at 1:1 (screenshots)
 *   /phone/<dir>?screen=home|brew&state=…&bag=…   one phone, live (screenshots, trying it)
 */
type Filter = "all" | "yes" | "no" | "unmarked"
const FILTERS: { id: Filter; label: string; hint: string }[] = [
  { id: "all", label: "All", hint: "Every frame" },
  { id: "yes", label: "✓ Liked", hint: "Only what you liked (a frame, or its section or direction)" },
  { id: "no", label: "✗ Not for me", hint: "Only what you marked not for you" },
  { id: "unmarked", label: "Unmarked", hint: "What you haven’t marked yet" },
]
const FILTER_KEY = "ondo-canvas-filter"
const CAM_KEY = (round: Round, view: string) => (round.id === "r1" ? `ondo-canvas-cam-${view}` : `ondo-canvas-cam-${round.id}-${view}`)
/** Space between rows, in the world: room for a direction's name at any zoom */
const ROW_GAP = 1000
const TOOLBAR_ROOM = 80

/* ---------- what's on the canvas ---------- */

type Item = { key: string; d: CanvasDirection; f: FrameSpec; group: FrameGroup; label: string; name: string }
type SectionSpec = { key: string; title?: string; vote?: VoteItem; items: Item[]; variant?: boolean }
type RowSpec = { key: string; title: string; vote?: VoteItem; sections: SectionSpec[] }

const itemOf = (d: CanvasDirection, f: FrameSpec, label = f.name): Item => ({ key: frameKey(d.id, f.id), d, f, group: f.group, label, name: `${d.name} · ${f.name}` })
const frameVote = (it: Item): VoteItem => ({ key: it.key, scope: "frame", direction: it.d.id, frame: it.f.id, name: it.name })

function buildRows(view: "all" | "by-element", round: Round): RowSpec[] {
  const { directions, groups, standard: standards } = round
  if (view === "by-element") {
    const standard = new Set(standards.map((s) => s.id))
    const rows = [
      ...standards.map((s) => ({ id: s.id, name: s.name, items: directions.flatMap((d) => d.frames.filter((f) => f.id === s.id).map((f) => itemOf(d, f, d.name))) })),
      { id: "more", name: "More from each direction", items: directions.flatMap((d) => d.frames.filter((f) => !standard.has(f.id)).map((f) => itemOf(d, f, `${d.name} · ${f.name}`))) },
    ]
    return rows.filter((r) => r.items.length).map((r) => ({ key: `element-${r.id}`, title: r.name, sections: [{ key: `element-${r.id}/all`, items: r.items }] }))
  }
  return directions.map((d) => ({
    key: `row-${d.id}`,
    title: d.name,
    vote: { key: directionKey(d.id), scope: "direction" as const, direction: d.id, name: `${d.name} (the whole direction)` },
    sections: groups.map((g) => ({
      key: sectionKey(d.id, g),
      title: g,
      vote: { key: sectionKey(d.id, g), scope: "section" as const, direction: d.id, group: g, name: `${d.name} · ${g} (the whole section)` },
      items: d.frames.filter((f) => f.group === g).map((f) => itemOf(d, f)),
      variant: d.frames.some((f) => f.group === g && f.variant),
    })).filter((s) => s.items.length),
  }))
}

const passes = (filter: Filter, v: VoteValue | undefined) => filter === "all" || (filter === "unmarked" ? !v : v === filter)

/* ---------- small parts ---------- */

/** the tag on an idea that isn't the main flow: on its section's name and on each of its frames' names */
const Variant = () => (
  <span className="cv-variant" title="A variant: not in the main flow (the app shows the first idea)">
    Variant
  </span>
)

/** One frame's drawing fails alone: the rest of the canvas keeps drawing */
class Guard extends Component<{ name: string; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
  render() {
    return this.state.error ? <div className="cv-broken">{this.props.name} didn’t draw: {this.state.error}</div> : this.props.children
  }
}

const Tick = () => <svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>
const Cross = () => <svg viewBox="0 0 16 16" aria-hidden><path d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5" /></svg>

function VoteButtons({ item, what }: { item: VoteItem; what: string }) {
  const votes = useVotes()
  const v = votes[item.key]?.vote
  const press = (want: VoteValue) => void setVote(item, v === want ? null : want)
  return (
    <span className="cv-votes">
      <button type="button" className="cv-vote is-yes" aria-pressed={v === "yes"} title={v === "yes" ? "Liked: press again to clear" : `I like ${what}`} onClick={() => press("yes")}>
        <Tick />
      </button>
      <button type="button" className="cv-vote is-no" aria-pressed={v === "no"} title={v === "no" ? "Not for me: press again to clear" : `${what[0].toUpperCase()}${what.slice(1)} isn’t for me`} onClick={() => press("no")}>
        <Cross />
      </button>
    </span>
  )
}

function Tally({ items }: { items: Item[] }) {
  const votes = useVotes()
  const mine = items.map((it) => effectiveVote(votes, it.d.id, it.f.id, it.group).vote)
  const yes = mine.filter((v) => v === "yes").length
  const no = mine.filter((v) => v === "no").length
  return (
    <span className="cv-tally" title={`${yes} frames liked, ${no} not for you, ${items.length - yes - no} unmarked`}>
      <span className={yes ? "is-yes" : ""}>✓ {yes}</span>
      <span className={no ? "is-no" : ""}>✗ {no}</span>
    </span>
  )
}

/* ---------- the world: the frames themselves, laid out once ---------- */

const WorldFrame = memo(function WorldFrame({ it }: { it: Item }) {
  return (
    <div className="cv-frame" data-frame={it.key}>
      <div className="cv-box" style={{ width: it.f.w, height: it.f.h, background: it.f.fill, borderRadius: it.f.radius, containIntrinsicSize: `${it.f.w}px ${it.f.h}px` }}>
        <Guard name={it.f.name}>{it.f.render()}</Guard>
      </div>
    </div>
  )
})

const World = memo(
  function World({ rows, worldRef }: { rows: RowSpec[]; sig: string; worldRef: React.RefObject<HTMLDivElement | null> }) {
    return (
      <div className="cv-world" ref={worldRef} style={{ gap: ROW_GAP }}>
        {rows.map((r) => (
          <section className="cv-row" key={r.key} data-row={r.key}>
            {r.sections.map((s) => (
              <div className={`cv-section${s.title ? "" : " is-plain"}`} key={s.key} data-section={s.key}>
                {s.items.map((it) => <WorldFrame key={it.key} it={it} />)}
              </div>
            ))}
          </section>
        ))}
      </div>
    )
  },
  (a, b) => a.sig === b.sig,
)

/* ---------- the canvas ---------- */

type Rect = { x: number; y: number; w: number; h: number }
const union = (rs: (Rect | undefined)[]): Rect | null => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const r of rs) {
    if (!r) continue
    x0 = Math.min(x0, r.x)
    y0 = Math.min(y0, r.y)
    x1 = Math.max(x1, r.x + r.w)
    y1 = Math.max(y1, r.y + r.h)
  }
  return x1 > x0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
}
const typingIn = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

function Board({ round, view, focus }: { round: Round; view: "all" | "by-element"; focus?: string }) {
  const votes = useVotes()
  const notes = useNotes()
  const failed = useVotesFailed()
  const [filter, setFilterState] = useState<Filter>(() => (localStorage.getItem(FILTER_KEY) as Filter) || "all")
  const setFilter = (f: Filter) => {
    setFilterState(f)
    localStorage.setItem(FILTER_KEY, f)
  }

  // what's showing: every row, its sections and frames, less what the filter hides
  const allRows = useMemo(() => buildRows(view, round), [view, round])
  const allItems = useMemo(() => allRows.flatMap((r) => r.sections.flatMap((s) => s.items)), [allRows])
  const nameOf = useMemo(() => new Map(allItems.map((it) => [it.key, it.name])), [allItems])
  const rows = useMemo(
    () =>
      allRows
        .map((r) => ({ ...r, sections: r.sections.map((s) => ({ ...s, items: s.items.filter((it) => passes(filter, effectiveVote(votes, it.d.id, it.f.id, it.group).vote)) })).filter((s) => s.items.length) }))
        .filter((r) => r.sections.length),
    [allRows, filter, votes],
  )
  const sig = useMemo(() => rows.map((r) => r.sections.map((s) => s.items.map((i) => i.key).join(",")).join(";")).join("|"), [rows])
  const items = useMemo(() => rows.flatMap((r) => r.sections.flatMap((s) => s.items)), [rows])
  const itemByKey = useMemo(() => new Map(items.map((it) => [it.key, it])), [items])

  const worldRef = useRef<HTMLDivElement>(null)
  const zoomLabel = useRef<HTMLSpanElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)
  // the layer above: each element by key, placed by place()
  const ovFrames = useRef(new Map<string, HTMLElement>())
  const ovSections = useRef(new Map<string, HTMLElement>())
  const ovHeads = useRef(new Map<string, HTMLElement>())
  const ovNotes = useRef(new Map<string, HTMLElement>())
  const worldFrames = useRef(new Map<string, HTMLElement>())
  // where everything is in the world (measured when the layout changes, not per frame)
  const rects = useRef({ frames: new Map<string, Rect>(), sections: new Map<string, Rect>(), rows: new Map<string, Rect>(), world: { x: 0, y: 0, w: 1, h: 1 } as Rect })
  const sel = useRef(new Set<string>())
  const [selKeys, setSelKeys] = useState<string[]>([])
  const [composer, setComposer] = useState<null | { id?: string; keys: string[]; text: string }>(null)
  const [openNote, setOpenNote] = useState<string | null>(null)
  const camRef = useRef<Camera | null>(null)
  const hovered = useRef<string | null>(null)
  const notesRef = useRef(notes)
  notesRef.current = notes

  const regs = useRef(new Map<string, (el: HTMLElement | null) => void>())
  const reg = (map: React.RefObject<Map<string, HTMLElement>>, kind: string, key: string) => {
    const id = `${kind}:${key}`
    let f = regs.current.get(id)
    if (!f) {
      f = (el: HTMLElement | null) => {
        if (el) map.current.set(key, el)
        else map.current.delete(key)
      }
      regs.current.set(id, f)
    }
    return f
  }

  /** Put the layer above where the world is now. Runs once per camera frame */
  const place = useCallback((cam: Cam) => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    const z = cam.z
    const R = rects.current
    const onScreen = (sx: number, sy: number, sw: number, sh: number, m = 80) => sx + sw > -m && sy + sh > -m && sx < vw + m && sy < vh + m
    const showLabels = z >= 0.22
    // the room between rows decides what fits there: a direction's name, then its sections' titles under it
    const gap = ROW_GAP * z
    const headsFit = gap >= 22
    const mini = gap < 40
    const chipsOn = gap >= 84
    const big = gap >= 220
    for (const [key, el] of ovFrames.current) {
      const r = R.frames.get(key)
      if (!r) continue
      const sx = cam.x + r.x * z, sy = cam.y + r.y * z, sw = r.w * z, sh = r.h * z
      const on = onScreen(sx, sy - 30, sw, sh + 30)
      if (el.hidden === on) el.hidden = !on
      if (!on) continue
      el.style.transform = `translate3d(${sx}px,${sy}px,0)`
      el.style.width = `${sw}px`
      el.style.height = `${sh}px`
      if (el.dataset.radius) el.style.borderRadius = `${Number(el.dataset.radius) * z}px`
      const lab = showLabels && sw >= 64 ? "1" : "0"
      if (el.dataset.lab !== lab) el.dataset.lab = lab
    }
    for (const [key, el] of ovSections.current) {
      const r = R.sections.get(key)
      if (!r) continue
      const sx = cam.x + r.x * z, sy = cam.y + r.y * z, sw = r.w * z, sh = r.h * z
      const on = onScreen(sx, sy, sw, sh)
      if (el.hidden === on) el.hidden = !on
      if (!on) continue
      el.style.transform = `translate3d(${sx}px,${sy}px,0)`
      el.style.width = `${sw}px`
      el.style.height = `${sh}px`
      // the chip never runs past its own section (so the next one can't cover its ✓ ✗): its name gives way first,
      // then, below the width of the two buttons, the chip goes
      const small = !chipsOn || sw < 64 ? "1" : "0"
      if (el.dataset.small !== small) el.dataset.small = small
      el.style.setProperty("--chip-max", `${Math.floor(sw)}px`)
    }
    for (const [key, el] of ovHeads.current) {
      const r = R.rows.get(key)
      if (!r) continue
      const sx = cam.x + r.x * z, sy = cam.y + r.y * z
      const h = big ? 40 : mini ? 16 : 28
      const y = sy - (chipsOn ? 48 : mini ? 3 : 6) - h
      const on = headsFit && onScreen(sx, y, r.w * z, h)
      if (el.hidden === on) el.hidden = !on
      if (!on) continue
      // the name keeps to the screen's left edge while its row runs on past it
      el.style.transform = `translate3d(${Math.max(sx, Math.min(16, sx + r.w * z - 320))}px,${y}px,0)`
      const size = big ? "1" : "0"
      if (el.dataset.big !== size) el.dataset.big = size
      const tiny = mini ? "1" : "0"
      if (el.dataset.mini !== tiny) el.dataset.mini = tiny
    }
    // notes: at the top right of what they're about; notes on the same spot stack
    const taken = new Map<string, number>()
    for (const [, el] of ovNotes.current) {
      const keys = (el.dataset.keys ?? "").split(" ").filter(Boolean)
      const u = union(keys.map((k) => R.frames.get(k)))
      if (!u) {
        el.hidden = true
        continue
      }
      const sx = cam.x + (u.x + u.w) * z + 10, sy = cam.y + u.y * z
      const spot = `${Math.round(sx)}:${Math.round(sy)}`
      const n = taken.get(spot) ?? 0
      taken.set(spot, n + 1)
      const on = onScreen(sx, sy, 260, 80)
      if (el.hidden === on) el.hidden = !on
      if (on) el.style.transform = `translate3d(${sx}px,${sy + n * 72}px,0)`
    }
    // the selection's bar above it, and the note being written (kept on screen)
    const selRect = union([...sel.current].map((k) => R.frames.get(k)))
    for (const el of [bar.current, composerRef.current]) {
      if (!el) continue
      const noteId = el.dataset.note
      const anchor = noteId ? union((notesRef.current.find((n) => n.id === noteId)?.frames ?? []).map((f) => R.frames.get(f.key))) : selRect
      if (!anchor) continue
      const bw = el.offsetWidth || 360
      const bh = el.offsetHeight || 48
      const cx = cam.x + (anchor.x + anchor.w / 2) * z
      const top = cam.y + anchor.y * z
      const x = Math.max(12, Math.min(vw - bw - 12, cx - bw / 2))
      const y = Math.max(12, Math.min(vh - TOOLBAR_ROOM - bh - 8, top - bh - 40))
      el.style.transform = `translate3d(${x}px,${y}px,0)`
    }
    if (zoomLabel.current) zoomLabel.current.textContent = `${Math.round(z * 100)}%`
    // the frame's comment pins measure on scroll: tell them the canvas moved
    document.dispatchEvent(new Event("scroll"))
  }, [])

  /** Measure where everything is in the world (it moves only when the layout does) */
  const measure = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    const R = rects.current
    R.frames.clear()
    R.sections.clear()
    R.rows.clear()
    worldFrames.current.clear()
    const box = (el: HTMLElement): Rect => {
      let x = 0, y = 0
      let n: HTMLElement | null = el
      while (n && n !== world) {
        x += n.offsetLeft
        y += n.offsetTop
        n = n.offsetParent as HTMLElement | null
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight }
    }
    world.querySelectorAll<HTMLElement>("[data-frame]").forEach((el) => {
      R.frames.set(el.dataset.frame!, box(el))
      worldFrames.current.set(el.dataset.frame!, el)
    })
    world.querySelectorAll<HTMLElement>("[data-section]").forEach((el) => R.sections.set(el.dataset.section!, box(el)))
    world.querySelectorAll<HTMLElement>("[data-row]").forEach((el) => R.rows.set(el.dataset.row!, box(el)))
    R.world = { x: 0, y: 0, w: world.offsetWidth, h: world.offsetHeight }
  }, [])

  const screen = () => ({ w: window.innerWidth, h: window.innerHeight, bottom: TOOLBAR_ROOM })
  const fitAll = useCallback((instant = false) => {
    const cam = camRef.current
    if (cam) cam.to(cam.fitting(rects.current.world, screen(), 48), instant)
  }, [])
  const fitRect = useCallback((r: Rect | null | undefined, zMax = 1) => {
    const cam = camRef.current
    // room above for its name and title, which sit above it at their own size
    if (cam && r) cam.to(cam.fitting(r, { ...screen(), top: 72 }, 48, zMax))
  }, [])
  const fitKeys = useCallback((keys: string[]) => fitRect(union(keys.map((k) => rects.current.frames.get(k)))), [fitRect])

  // the camera: made once, put where it was last time (or on the first rows)
  useLayoutEffect(() => {
    let saved: Cam | null = null
    try {
      saved = JSON.parse(localStorage.getItem(CAM_KEY(round, view)) ?? "null")
    } catch {
      saved = null
    }
    const world = worldRef.current
    let still = 0
    const cam = createCamera(
      saved && Number.isFinite(saved.z) && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : { x: 0, y: 0, z: 0.3 },
      (c) => {
        if (world) {
          world.style.transform = `translate3d(${c.x}px,${c.y}px,0) scale(${c.z})`
          if (world.style.willChange !== "transform") world.style.willChange = "transform"
          clearTimeout(still)
          // once it's still it's drawn again at its new size, so it's crisp at any zoom
          still = window.setTimeout(() => (world.style.willChange = ""), 240)
        }
        place(c)
      },
      (c) => localStorage.setItem(CAM_KEY(round, view), JSON.stringify({ x: Math.round(c.x), y: Math.round(c.y), z: c.z })),
    )
    camRef.current = cam
    measure()
    if (!saved) {
      const top = union([...rects.current.rows.values()].slice(0, 2))
      // the first rows, across the screen, from the top
      if (top) {
        const z = cam.fitting(top, { w: window.innerWidth, h: 1e6 }, 64, 0.5).z
        cam.to({ z, x: 64 - top.x * z, y: 150 - top.y * z }, true)
      }
    }
    cam.refresh()
    return () => {
      cam.stop()
      clearTimeout(still)
      camRef.current = null
    }
  }, [view, round, measure, place])

  // the layout or what's on the layer changed: measure again, and place
  useLayoutEffect(() => {
    measure()
    camRef.current?.refresh()
  }, [sig, measure, notes, selKeys, composer, openNote])
  useEffect(() => {
    const world = worldRef.current
    if (!world) return
    const again = () => {
      measure()
      camRef.current?.refresh()
    }
    const ro = new ResizeObserver(again)
    ro.observe(world)
    void document.fonts.ready.then(again)
    window.addEventListener("resize", again)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", again)
    }
  }, [measure])

  // the sidebar's direction: go to its row
  useEffect(() => {
    if (!focus) return
    const t = window.setTimeout(() => fitRect(rects.current.rows.get(`row-${focus}`), 0.6), 60)
    return () => clearTimeout(t)
  }, [focus, fitRect])

  // the world's frames take their votes (dimmed when not for him), without being drawn again
  useEffect(() => {
    for (const it of items) {
      const el = worldFrames.current.get(it.key)
      const v = effectiveVote(votes, it.d.id, it.f.id, it.group).vote ?? "none"
      if (el && el.dataset.vote !== v) el.dataset.vote = v
    }
  }, [votes, items, sig])

  /* ---- selection ---- */
  const showSel = useCallback(() => {
    for (const [key, el] of ovFrames.current) {
      const on = sel.current.has(key)
      if (on !== el.hasAttribute("data-sel")) el.toggleAttribute("data-sel", on)
    }
  }, [])
  const commitSel = useCallback(() => {
    showSel()
    setSelKeys([...sel.current])
  }, [showSel])
  const select = useCallback(
    (keys: string[], add: boolean) => {
      if (!add) sel.current.clear()
      const allIn = keys.length > 0 && keys.every((k) => sel.current.has(k))
      for (const k of keys) {
        if (add && allIn) sel.current.delete(k)
        else sel.current.add(k)
      }
      commitSel()
    },
    [commitSel],
  )
  // a frame the filter hides leaves the selection
  useEffect(() => {
    let changed = false
    for (const k of [...sel.current])
      if (!itemByKey.has(k)) {
        sel.current.delete(k)
        changed = true
      }
    if (changed) commitSel()
    else showSel()
  }, [itemByKey, commitSel, showSel])

  /* ---- the hand: pan, zoom, select ---- */
  useEffect(() => {
    const cam = camRef.current
    if (!cam) return
    let space = false
    let pan: { x: number; y: number; id: number } | null = null
    let box: { x0: number; y0: number; add: boolean; base: Set<string>; id: number; moved: boolean } | null = null
    const root = document.documentElement
    const mid = () => ({ x: window.innerWidth / 2, y: (window.innerHeight - TOOLBAR_ROOM) / 2 })

    const toWorld = (x: number, y: number) => {
      const c = cam.get()
      return { x: (x - c.x) / c.z, y: (y - c.y) / c.z }
    }
    const setHover = (key: string | null) => {
      if (hovered.current === key) return
      const prev = hovered.current
      hovered.current = key
      if (prev) {
        ovFrames.current.get(prev)?.removeAttribute("data-hover")
        worldFrames.current.get(prev)?.removeAttribute("data-hover")
      }
      if (key) {
        ovFrames.current.get(key)?.setAttribute("data-hover", "")
        worldFrames.current.get(key)?.setAttribute("data-hover", "")
      }
    }
    const hitFrame = (x: number, y: number) => {
      const c = cam.get()
      for (const [key, r] of rects.current.frames) {
        const sx = c.x + r.x * c.z, sy = c.y + r.y * c.z
        if (x >= sx && x <= sx + Math.max(r.w * c.z, 120) && y >= sy - 30 && y <= sy + r.h * c.z) return key
      }
      return null
    }

    const onWheel = (e: WheelEvent) => {
      if (e.target instanceof Element && e.target.closest(".cv-scrolls")) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
      const dx = e.deltaX * unit, dy = e.deltaY * unit
      if (e.ctrlKey || e.metaKey) {
        // a trackpad (a pinch, or ⌘ and two fingers) sends many small deltas: follow them exactly; a wheel's notch eases
        const fine = e.deltaMode === 0 && Math.abs(e.deltaY) < 30
        if (fine) cam.zoomAt(Math.exp(-dy * (e.ctrlKey && !e.metaKey ? 0.011 : 0.007)), e.clientX, e.clientY)
        else cam.zoomAt(Math.exp(-Math.sign(dy) * Math.min(Math.abs(dy), 160) * 0.0032), e.clientX, e.clientY, true)
      } else cam.panBy(-dx, -dy)
      setHover(null)
    }
    // Safari's pinch
    let gs = 1
    const onGestureStart = (e: Event) => {
      e.preventDefault()
      gs = 1
    }
    const onGestureChange = (e: Event) => {
      e.preventDefault()
      const g = e as Event & { scale: number; clientX: number; clientY: number }
      cam.zoomAt(g.scale / gs, g.clientX, g.clientY)
      gs = g.scale
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (typingIn(e.target)) return
      const mod = e.metaKey || e.ctrlKey
      const c = mid()
      if (e.code === "Space") {
        e.preventDefault()
        if (!space) {
          space = true
          root.dataset.pan = "ready"
        }
      } else if (e.key === "Escape") {
        if (sel.current.size) {
          // used: the frame's full screen stays (Esc again leaves it)
          e.preventDefault()
          sel.current.clear()
          commitSel()
        }
      } else if (mod && (e.key === "=" || e.key === "+")) {
        e.preventDefault()
        cam.zoomAt(1.5, c.x, c.y, true)
      } else if (mod && e.key === "-") {
        e.preventDefault()
        cam.zoomAt(1 / 1.5, c.x, c.y, true)
      } else if (mod && e.key === "0") {
        e.preventDefault()
        cam.zoomAt(1 / cam.target().z, c.x, c.y, true)
      } else if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault()
        select([...rects.current.frames.keys()], false)
      } else if (e.shiftKey && e.code === "Digit1") fitAll()
      else if (e.shiftKey && e.code === "Digit2") fitKeys(sel.current.size ? [...sel.current] : [...rects.current.frames.keys()])
      else if (e.shiftKey && e.code === "Digit0") cam.zoomAt(1 / cam.target().z, c.x, c.y, true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        space = false
        if (!pan) delete root.dataset.pan
      }
    }

    const onDown = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest(".cv-ui")) return
      if (space || e.button === 1) {
        e.preventDefault()
        pan = { x: e.clientX, y: e.clientY, id: e.pointerId }
        root.dataset.pan = "dragging"
        return
      }
      if (e.button !== 0) return
      if (t?.closest(".cv-box") && !e.altKey) return // a frame is live: its own buttons and drags work
      e.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur?.()
      box = { x0: e.clientX, y0: e.clientY, add: e.shiftKey, base: new Set(e.shiftKey ? sel.current : []), id: e.pointerId, moved: false }
    }
    const onMove = (e: PointerEvent) => {
      if (pan && e.pointerId === pan.id) {
        cam.panBy(e.clientX - pan.x, e.clientY - pan.y)
        pan.x = e.clientX
        pan.y = e.clientY
        return
      }
      if (box && e.pointerId === box.id) {
        const x0 = Math.min(box.x0, e.clientX), y0 = Math.min(box.y0, e.clientY)
        const w = Math.abs(e.clientX - box.x0), h = Math.abs(e.clientY - box.y0)
        if (!box.moved && w + h < 4) return
        box.moved = true
        const m = marquee.current
        if (m) {
          m.hidden = false
          m.style.transform = `translate3d(${x0}px,${y0}px,0)`
          m.style.width = `${w}px`
          m.style.height = `${h}px`
        }
        const a = toWorld(x0, y0), b = toWorld(x0 + w, y0 + h)
        const next = new Set(box.base)
        for (const [key, r] of rects.current.frames) if (r.x < b.x && r.x + r.w > a.x && r.y < b.y && r.y + r.h > a.y) next.add(key)
        sel.current = next
        showSel()
        return
      }
      if (e.pointerType !== "mouse") return
      // over the toolbar, the selection's bar, a note: nothing on the canvas is hovered
      const t = e.target instanceof Element ? e.target : null
      setHover(t?.closest(".cv-toolbar, .cv-actionbar, .cv-composer, .cv-note") ? null : hitFrame(e.clientX, e.clientY))
    }
    const onUp = (e: PointerEvent) => {
      if (pan && e.pointerId === pan.id) {
        pan = null
        if (space) root.dataset.pan = "ready"
        else delete root.dataset.pan
      }
      if (box && e.pointerId === box.id) {
        if (marquee.current) marquee.current.hidden = true
        if (!box.moved && !box.add) sel.current.clear() // a click on the canvas: nothing selected
        box = null
        commitSel()
      }
    }
    const onLeave = () => setHover(null)

    const passive = { passive: false } as AddEventListenerOptions
    window.addEventListener("wheel", onWheel, passive)
    window.addEventListener("gesturestart", onGestureStart, passive)
    window.addEventListener("gesturechange", onGestureChange, passive)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    window.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("gesturestart", onGestureStart)
      window.removeEventListener("gesturechange", onGestureChange)
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      delete root.dataset.pan
    }
  }, [view, commitSel, showSel, select, fitAll, fitKeys])

  /* ---- what the selection can do ---- */
  const selItems = selKeys.map((k) => itemByKey.get(k)).filter((x): x is Item => !!x)
  const selVote = (() => {
    const vs = new Set<string>(selItems.map((it) => votes[it.key]?.vote ?? "none"))
    return vs.size === 1 ? [...vs][0] : "mixed"
  })()
  const voteSel = (v: VoteValue | null) => void setVotes(selItems.map(frameVote), v)
  const saveComposer = () => {
    if (!composer) return
    const text = composer.text.trim()
    if (!text) return
    void putNote({ id: composer.id ?? newNoteId(), text, frames: composer.keys.map((k) => ({ key: k, name: nameOf.get(k) ?? k })) })
    setComposer(null)
  }
  const describe = (keys: string[]) => {
    const dirs = [...new Set(keys.map((k) => (nameOf.get(k) ?? k).split(" · ")[0]))]
    return `${keys.length} frame${keys.length === 1 ? "" : "s"}${dirs.length <= 3 ? ` in ${dirs.join(", ")}` : ` across ${dirs.length} directions`}`
  }
  const highlight = (keys: string[], on: boolean) => {
    for (const k of keys) ovFrames.current.get(k)?.toggleAttribute("data-noted", on)
  }
  const counts = useMemo(() => {
    const vs = allItems.map((it) => effectiveVote(votes, it.d.id, it.f.id, it.group).vote)
    return { yes: vs.filter((v) => v === "yes").length, no: vs.filter((v) => v === "no").length, none: vs.filter((v) => !v).length }
  }, [allItems, votes])
  const zoomBy = (f: number) => {
    const c = camRef.current
    if (c) c.zoomAt(f, window.innerWidth / 2, (window.innerHeight - TOOLBAR_ROOM) / 2, true)
  }

  return (
    <>
      <div className="cv-viewport">
        <World rows={rows} sig={`${view}#${sig}`} worldRef={worldRef} />
      </div>

      <div className="cv-ov">
        {rows.map((r) => (
          <div key={r.key} className="cv-ov-head cv-ui" ref={reg(ovHeads, "h", r.key)} data-vote={r.vote ? (votes[r.vote.key]?.vote ?? "none") : "none"}>
            <button type="button" className="cv-head-name" title="Click to select all of it · double-click to fit it" onClick={(e) => select(r.sections.flatMap((s) => s.items.map((i) => i.key)), e.shiftKey)} onDoubleClick={() => fitRect(rects.current.rows.get(r.key), 0.6)}>
              {r.title}
            </button>
            <Tally items={r.sections.flatMap((s) => s.items)} />
            {r.vote && <VoteButtons item={r.vote} what="this whole direction" />}
          </div>
        ))}
        {rows.flatMap((r) =>
          r.sections.map((s) => (
            <div key={s.key} className="cv-ov-section" ref={reg(ovSections, "s", s.key)} data-vote={s.vote ? (votes[s.vote.key]?.vote ?? "none") : "none"} data-plain={s.title ? undefined : ""}>
              {s.title && (
                <div className="cv-ov-chip cv-ui">
                  <button type="button" className="cv-chip-name" title="Click to select the whole section · double-click to fit it" onClick={(e) => select(s.items.map((i) => i.key), e.shiftKey)} onDoubleClick={() => fitRect(rects.current.sections.get(s.key))}>
                    {s.variant && <Variant />}
                    {s.title}
                  </button>
                  {s.vote && <VoteButtons item={s.vote} what="this whole section" />}
                </div>
              )}
            </div>
          )),
        )}
        {items.map((it) => {
          const own = votes[it.key]?.vote
          const eff = effectiveVote(votes, it.d.id, it.f.id, it.group)
          return (
            <div key={it.key} className="cv-ov-frame" ref={reg(ovFrames, "f", it.key)} data-key={it.key} data-radius={it.f.radius} data-vote={own ?? "none"} data-inherited={!own && eff.vote ? eff.vote : undefined}>
              <div className="cv-ov-label cv-ui">
                {it.f.variant && <Variant />}
                <button type="button" className="cv-ov-name" title={`${it.name}: click to select, double-click to fit`} onClick={(e) => select([it.key], e.shiftKey)} onDoubleClick={() => fitKeys([it.key])}>
                  {it.label}
                </button>
                <VoteButtons item={frameVote(it)} what="this frame" />
              </div>
            </div>
          )
        })}

        {notes.map((n) => (
          <NotePin
            key={n.id}
            note={n}
            open={openNote === n.id}
            regRef={reg(ovNotes, "n", n.id)}
            onToggle={() => setOpenNote(openNote === n.id ? null : n.id)}
            onHover={(on) => highlight(n.frames.map((f) => f.key), on)}
            onSelect={() => select(n.frames.map((f) => f.key).filter((k) => itemByKey.has(k)), false)}
            onEdit={() => {
              setOpenNote(null)
              setComposer({ id: n.id, keys: n.frames.map((f) => f.key), text: n.text })
            }}
            onDelete={() => {
              setOpenNote(null)
              void deleteNote(n.id)
            }}
          />
        ))}

        <div className="cv-marquee" ref={marquee} hidden />

        {selItems.length > 0 && !composer && (
          <div className="cv-actionbar cv-ui" ref={bar} role="toolbar" aria-label="The selection">
            <span className="cv-sel-count">{selItems.length} selected</span>
            <button type="button" className="cv-act is-yes" aria-pressed={selVote === "yes"} title="I like all of these (each gets a ✓)" onClick={() => voteSel(selVote === "yes" ? null : "yes")}>
              <Tick /> Like
            </button>
            <button type="button" className="cv-act is-no" aria-pressed={selVote === "no"} title="None of these are for me (each gets a ✗)" onClick={() => voteSel(selVote === "no" ? null : "no")}>
              <Cross /> Not for me
            </button>
            {selVote !== "none" && (
              <button type="button" className="cv-act" title="Take the ✓ / ✗ off these frames" onClick={() => voteSel(null)}>
                Clear
              </button>
            )}
            <span className="cv-act-rule" />
            <button type="button" className="cv-act" title="Say what you like or don’t about these, for the next round" onClick={() => setComposer({ keys: [...selKeys], text: "" })}>
              Note
            </button>
            <button type="button" className="cv-act" title="Fit them on screen (⇧2)" onClick={() => fitKeys(selKeys)}>
              Fit
            </button>
            <button type="button" className="cv-act is-close" aria-label="Deselect" title="Deselect (Esc)" onClick={() => select([], false)}>
              <Cross />
            </button>
          </div>
        )}

        {composer && (
          <div className="cv-composer cv-ui" ref={composerRef} data-note={composer.id}>
            <div className="cv-composer-on">{composer.id ? "Your note on " : "A note on "}{describe(composer.keys)}</div>
            <textarea
              className="cv-scrolls"
              autoFocus
              value={composer.text}
              placeholder="What do you like or not about these? What should the next round keep, push or drop?"
              onChange={(e) => setComposer({ ...composer, text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault()
                  setComposer(null)
                }
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveComposer()
              }}
            />
            <div className="cv-composer-foot">
              <span className="cv-hint">⌘↵ saves</span>
              <button type="button" className="cv-act" onClick={() => setComposer(null)}>Cancel</button>
              <button type="button" className="cv-act is-primary" disabled={!composer.text.trim()} onClick={saveComposer}>{composer.id ? "Save" : "Add note"}</button>
            </div>
          </div>
        )}
      </div>

      <div className="cv-toolbar cv-ui" role="toolbar" aria-label="Canvas">
        <div className="cv-seg" role="radiogroup" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="radio" title={f.hint} aria-checked={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
              {f.id === "yes" && <span className="cv-count">{counts.yes}</span>}
              {f.id === "no" && <span className="cv-count">{counts.no}</span>}
              {f.id === "unmarked" && <span className="cv-count">{counts.none}</span>}
            </button>
          ))}
        </div>
        <div className="cv-zoom">
          <button type="button" aria-label="Zoom out" title="Zoom out (⌘−)" onClick={() => zoomBy(1 / 1.5)}>−</button>
          <button type="button" className="cv-zoom-value" title="Zoom to 100% (⇧0)" onClick={() => { const c = camRef.current; if (c) zoomBy(1 / c.target().z) }}>
            <span ref={zoomLabel}>100%</span>
          </button>
          <button type="button" aria-label="Zoom in" title="Zoom in (⌘+)" onClick={() => zoomBy(1.5)}>+</button>
          <button type="button" className="cv-fit" title="See everything (⇧1)" onClick={() => fitAll()}>Fit</button>
        </div>
        <span className="cv-where" title="Scroll or Space-drag to move · pinch or ⌘-scroll to zoom · drag on the canvas to select (⌥-drag over frames) · click a name to select it · C to comment">
          {failed ? <span className="cv-warn">Not saving: is the dev server running?</span> : votesWhere === "browser" ? "Votes stay in this browser" : "Drag to select · Space-drag to move"}
        </span>
      </div>
    </>
  )
}

function NotePin({ note, open, regRef, onToggle, onHover, onSelect, onEdit, onDelete }: { note: Note; open: boolean; regRef: (el: HTMLElement | null) => void; onToggle: () => void; onHover: (on: boolean) => void; onSelect: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="cv-note cv-ui" ref={regRef} data-keys={note.frames.map((f) => f.key).join(" ")} data-open={open || undefined} onPointerEnter={() => onHover(true)} onPointerLeave={() => onHover(false)}>
      <button type="button" className="cv-note-body" onClick={onToggle} title={open ? "Close" : "Open the note"}>
        <span className="cv-note-text">{note.text}</span>
        <span className="cv-note-on">{note.frames.length} frame{note.frames.length === 1 ? "" : "s"}</span>
      </button>
      {open && (
        <div className="cv-note-acts">
          <button type="button" className="cv-act" onClick={onSelect}>Select its frames</button>
          <button type="button" className="cv-act" onClick={onEdit}>Edit</button>
          <button type="button" className="cv-act is-danger" onClick={onDelete}>Delete</button>
        </div>
      )}
    </div>
  )
}

/* ---------- alone, for screenshots ---------- */

function SoloRow({ d, groups }: { d: CanvasDirection; groups: FrameGroup[] }) {
  return (
    <div className="cv-page">
      <section className="cv-row" data-direction={d.id}>
        <header className="cv-row-head"><h2>{d.name}</h2></header>
        <div className="cv-row-body">
          {groups.map((g) => {
            const frames = d.frames.filter((f) => f.group === g)
            if (!frames.length) return null
            return (
              <div className="cv-page-section" key={g} data-group={g}>
                <span className="cv-section-title">
                  {frames.some((f) => f.variant) && <Variant />}
                  {g}
                </span>
                <div className="cv-section-body">
                  {frames.map((f) => (
                    <div className="cv-frame" key={f.id} data-frame={`${d.id}/${f.id}`} style={{ width: f.w }}>
                      <div className="cv-label">{f.variant && <Variant />}<span className="cv-name">{f.name}</span></div>
                      <div className="cv-box" style={{ width: f.w, height: f.h, background: f.fill, borderRadius: f.radius }}>
                        <Guard name={f.name}>{f.render()}</Guard>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function Solo({ route, round }: { route: string; round: Round }) {
  const [path, query = ""] = route.split("?")
  const q = new URLSearchParams(query)
  const parts = path.split("/").filter(Boolean)
  const dirOf = (id: string) => round.directions.find((d) => d.id === id) ?? round.directions[0]
  if (parts[0] === "frame") {
    const d = dirOf(parts[1])
    const f = d.frames.find((x) => x.id === parts[2])
    if (!f) return <div className="cv-broken">No frame {parts[2]} in {d.name}</div>
    return (
      <div className="cv-solo" data-solo="frame">
        <div className="cv-box" style={{ width: f.w, height: f.h, background: f.fill, borderRadius: f.radius }}>
          <Guard name={f.name}>{f.render()}</Guard>
        </div>
      </div>
    )
  }
  if (parts[0] === "phone" && round.id === "r3") {
    // /r3/phone?view=sentence&sentence=<look>&sheet=<look>…&coffee=pink&make=latte&cups=8&when=now&skin=<material>[&still=1]: the app, live
    const looks: Looks = Object.fromEntries(PARTS.map((p) => [p.id, q.get(p.id) ?? undefined]))
    const coffee = q.get("coffee")
    const drink = q.get("make") as DrinkId | null
    const order = { ...(coffee ? { coffee } : {}), ...(drink ? { drink, levels: levelsOf(drink) } : {}), ...(q.has("cups") ? { cups: Number(q.get("cups")) } : {}), ...(q.get("when") === "now" ? { when: null } : {}) }
    return (
      <div className="cv-solo" data-solo="frame">
        <div className="cv-box" style={{ width: 402, height: 874, background: "#000" }}>
          <R3App view={(q.get("view") as View) ?? "home"} looks={looks} skin={q.get("skin") ?? undefined} order={order} still={q.has("still")} />
        </div>
      </div>
    )
  }
  if (parts[0] === "phone" && round.id === "r4") {
    // /r4/phone?view=sentence&k-<key>=<idea>&<part>=<look>…&coffee=pink&make=latte&cups=8&when=now&state=water&skin=lit-glass&from=coffee&progress=0.5[&still=1]: the app, live
    const coffee = q.get("coffee")
    const drink = q.get("make") as DrinkId | null
    const order = { ...(coffee ? { coffee } : {}), ...(drink ? { drink, levels: levelsOf(drink) } : {}), ...(q.has("cups") ? { cups: Number(q.get("cups")) } : {}), ...(q.get("when") === "now" ? { when: null } : {}) }
    const machine = MACHINE_STATES.find((m) => m.id === q.get("state"))?.machine
    const looks4: Looks4 = Object.fromEntries(PARTS4.map((p) => [p.id, q.get(p.id) ?? undefined]))
    const ideas4: Ideas4 = Object.fromEntries(KEYS4.map((k) => [k.id, q.get(`k-${k.id}`) ?? undefined]))
    return (
      <div className="cv-solo" data-solo="frame">
        <div className="cv-box" style={{ width: 402, height: 874, background: "#000", borderRadius: 24 }}>
          <R4App
            view={(q.get("view") as View4) ?? "home"}
            looks={looks4}
            ideas={ideas4}
            skin={q.get("skin") ?? undefined}
            order={order}
            machine={machine}
            progress={q.has("progress") ? Number(q.get("progress")) : undefined}
            from={(q.get("from") as View4) ?? undefined}
            still={q.has("still")}
          />
        </div>
      </div>
    )
  }
  if (parts[0] === "phone" && round.id === "r5") {
    // /r5/phone?view=sentence&k-<key>=<idea>&<part>=<look>…&coffee=pink&make=latte&cups=8&when=now&state=water&skin=lit-glass&from=coffee&progress=0.5&rating=-0.5&library=geisha,pink[&still=1]: the app, live
    const coffee = q.get("coffee")
    const drink = q.get("make") as DrinkId | null
    const order = { ...(coffee ? { coffee } : {}), ...(drink ? { drink, levels: levelsOf(drink) } : {}), ...(q.has("cups") ? { cups: Number(q.get("cups")) } : {}), ...(q.get("when") === "now" ? { when: null } : {}) }
    const machine = MACHINE_STATES5.find((m) => m.id === q.get("state"))?.machine
    const looks5: Looks5 = Object.fromEntries(PARTS5.map((p) => [p.id, q.get(p.id) ?? undefined]))
    const ideas5: Ideas5 = Object.fromEntries(KEYS5.map((k) => [k.id, q.get(`k-${k.id}`) ?? undefined]))
    const view = (q.get("view") as View5) ?? "home"
    return (
      <div className="cv-solo" data-solo="frame">
        <div className="cv-box" style={{ width: 402, height: 874, background: "#000", borderRadius: 24 }}>
          <R5App
            view={view}
            looks={looks5}
            ideas={ideas5}
            skin={q.get("skin") ?? undefined}
            order={order}
            machine={machine}
            progress={q.has("progress") ? Number(q.get("progress")) : undefined}
            rating={q.has("rating") ? Number(q.get("rating")) : undefined}
            library={q.has("library") ? q.get("library")!.split(",") : undefined}
            from={(q.get("from") as View5) ?? START5[view]}
            still={q.has("still")}
          />
        </div>
      </div>
    )
  }
  if (parts[0] === "phone" && round.id === "r2") {
    const d = r2Of(parts[1])
    return (
      <SoloPhone2
        name={d.name}
        Phone={d.Phone}
        state={(q.get("state") as HomeState) ?? "ready"}
        bag={(q.get("bag") as BagId) ?? "geisha"}
        sheet={(q.get("sheet") as Sheet) ?? null}
        scanStep={(q.get("scan") as R2PhoneProps["scanStep"]) ?? undefined}
        still={q.has("still")}
      />
    )
  }
  if (parts[0] === "phone") {
    const d = directionOf(parts[1])
    return <SoloPhone d={d} screen={(q.get("screen") as PhoneScreen) ?? "home"} state={(q.get("state") as StateId) ?? "ready"} bag={(q.get("bag") as BagId) ?? "geisha"} still={q.has("still")} />
  }
  return <SoloRow d={dirOf(parts[1])} groups={round.groups} />
}

function SoloPhone({ d, screen: first, state, bag, still }: { d: ReturnType<typeof directionOf>; screen: PhoneScreen; state: StateId; bag: BagId; still: boolean }) {
  const [screen, setScreen] = useState(first)
  const Phone = d.Phone
  return (
    <div className="cv-solo" data-solo="phone">
      <div className="cv-box" style={{ width: 402, height: 874 }}>
        <Guard name={d.name}>
          <Phone screen={screen} state={state} bag={BAGS[bag] ?? BAGS.geisha} still={still} onScreen={setScreen} />
        </Guard>
      </div>
    </div>
  )
}

function SoloPhone2({ name, Phone, state, bag, sheet, scanStep, still }: { name: string; Phone: ComponentType<R2PhoneProps>; state: HomeState; bag: BagId; sheet: Sheet; scanStep?: R2PhoneProps["scanStep"]; still: boolean }) {
  return (
    <div className="cv-solo" data-solo="phone">
      <div className="cv-box" style={{ width: 402, height: 874 }}>
        <Guard name={name}>
          <Phone state={state} bag={BAGS[bag] ?? BAGS.geisha} sheet={sheet} scanStep={scanStep} still={still} />
        </Guard>
      </div>
    </div>
  )
}

export function Canvas() {
  const [route] = useFrameRoute()
  const [full, query] = route.split("?")
  const { round, rest } = roundOf(full)
  const solo = /^\/(frame|phone|row)(\/|$)/.test(rest)
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("cv-cam", !solo)
  }, [solo])
  if (solo) return <Solo route={query === undefined ? rest : `${rest}?${query}`} round={round} />
  const view = rest === "/by-element" ? "by-element" : "all"
  const focus = rest.match(/^\/d\/([a-z0-9-]+)/)?.[1]
  return <Board key={`${round.id}-${view}`} round={round} view={view} focus={focus} />
}
