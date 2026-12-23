import { useCallback, useEffect, useId, useRef, useState } from "react"
import type { ReactNode } from "react"
import { ICONS } from "./icons"
import { useAppearance, useSidebar, useView } from "./preferences"
import type { View } from "./preferences"

/**
 * The frame, ported from Leo Fernandez's playground (its shell's Frame, parts, PillMenu, shortcuts and Project page)
 * for David's prototypes, and the starting point for every one: a floating sidebar card (the prototype's mark, light /
 * dark, hide, its title, its screens grouped by moment) beside one rounded panel. The panel's bar floats over what it
 * shows: the tabs on the left; the tab's controls, the view switcher and full screen on the right. Styles:
 * public/frame.css.
 */

/* ---------- Icons: Lucide's art (icons.ts, from scripts/gen-icons.mjs) ---------- */
/**
 * One markup object per icon, so a re-render leaves its SVG alone: React 19 sets innerHTML again whenever the object is
 * new, and an SVG swapped under a press loses the click
 */
const ICON_HTML = new Map<string, { __html: string }>()
const iconHtml = (name: string) => {
  let h = ICON_HTML.get(name)
  if (!h) ICON_HTML.set(name, (h = { __html: ICONS[name] ?? "" }))
  return h
}
export function Icon({ name, size = 16, className }: { name: string; size?: number; className?: string }) {
  return <span className={`frame-icon${className ? ` ${className}` : ""}`} style={{ width: size, height: size }} aria-hidden dangerouslySetInnerHTML={iconHtml(name)} />
}

/* ---------- Keyboard shortcuts and the tooltip that teaches them (⌘, Ctrl off a Mac, plus one key) ---------- */
const SHIFTED_CODES: Record<string, string> = { "<": "Comma", ">": "Period" }
/** Runs `action` on ⌘/Ctrl (+ ⇧ with `shift`) + `key`, while the calling component is mounted */
export function useShortcut(key: string, action: () => void, { shift = false }: { shift?: boolean } = {}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const hit = e.key.toLowerCase() === key || (shift && SHIFTED_CODES[key] === e.code)
      if (!hit || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey !== shift) return
      e.preventDefault()
      action()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [key, action, shift])
}
/** A frame's shortcuts work with an iframe focused too: ⌘ keys pressed in it are sent on to this window */
export function forwardShortcuts(win: Window | null) {
  if (!win) return () => {}
  const onKey = (e: KeyboardEvent) => {
    if (!(e.metaKey || e.ctrlKey)) return
    const copy = new KeyboardEvent("keydown", { key: e.key, code: e.code, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, cancelable: true })
    if (!window.dispatchEvent(copy)) e.preventDefault()
  }
  win.addEventListener("keydown", onKey)
  return () => win.removeEventListener("keydown", onKey)
}
const KEY_NAMES: Record<string, string> = { ".": "Period", "\\": "Backslash", "<": "Comma", ">": "Period" }
export const ariaShortcut = (key: string, shift = false) => `Meta+${shift ? "Shift+" : ""}${KEY_NAMES[key] ?? key.toUpperCase()}`

/** A pill under (or over) a control naming it and its keys. Decorative: the control's own label carries it */
export function ShortcutTooltip({ label, shortcut, shift = false, align = "start", side = "bottom", className, children }: {
  label: string; shortcut?: string; shift?: boolean; align?: "start" | "end"; side?: "bottom" | "top"; className?: string; children: ReactNode
}) {
  return (
    <span className={`frame-tooltip-anchor ${className ?? ""}`}>
      {children}
      <span className="frame-tooltip" data-align={align} data-side={side} aria-hidden>
        {label}
        {shortcut && <kbd>⌘</kbd>}
        {shortcut && shift && <kbd>⇧</kbd>}
        {shortcut && <kbd>{shortcut.toUpperCase()}</kbd>}
      </span>
    </span>
  )
}

/* ---------- The sidebar's buttons ---------- */
/** Sun / moon: the chrome light or dark (⌘⇧L). The screens keep their own Light / Dark, a choice under the phone */
function AppearanceToggle() {
  const { appearance, toggle } = useAppearance()
  useShortcut("l", toggle, { shift: true })
  const label = appearance === "dark" ? "Light mode" : "Dark mode"
  return (
    <ShortcutTooltip label={label} shortcut="l" shift align="end">
      <button type="button" className="frame-round-button" onClick={toggle} aria-label={label} aria-keyshortcuts={ariaShortcut("l", true)}>
        <Icon name={appearance === "dark" ? "mode-light" : "mode-dark"} />
      </button>
    </ShortcutTooltip>
  )
}
export function SidebarToggle({ className, align = "end" }: { className?: string; align?: "start" | "end" }) {
  const { open, toggle } = useSidebar()
  const label = open ? "Hide sidebar" : "Show sidebar"
  return (
    <ShortcutTooltip label={label} shortcut="." align={align} className={className}>
      <button type="button" className="frame-round-button" onClick={toggle} aria-expanded={open} aria-label={label} aria-keyshortcuts={ariaShortcut(".")}>
        <Icon name="sidebar-left" />
      </button>
    </ShortcutTooltip>
  )
}

/* ---------- The screens, grouped by moment ---------- */
/** The switch between the screens and the iterations: a segmented control with no track, only the one picked filled */
function NavSwitch({ label, switcher }: { label: string; switcher: SideSwitch }) {
  const sides: ["screens" | "iterations", string][] = [["screens", label], ["iterations", "Iterations"]]
  return (
    <div className="frame-nav-switch" role="tablist" aria-label="Sidebar list">
      {sides.map(([side, text]) => (
        <button key={side} type="button" role="tab" className="frame-nav-switch-tab" aria-selected={switcher.side === side} tabIndex={switcher.side === side ? 0 : -1} onClick={() => switcher.onSide(side)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** A moment's screens in the sidebar */
export type SideGroup = { title: string; items: { id: string; label: string }[] }
/** An iteration in the sidebar: its name and a line on what it tries */
export type SideIteration = { id: string; label: string; note?: string; onPick: () => void }
/** The sidebar's second list (Version.sidebarIterations): behind a trackless switch over the label */
export type SideSwitch = {
  side: "screens" | "iterations"
  onSide: (side: "screens" | "iterations") => void
  iterations: SideIteration[]
  /** the one on show, by id */
  current: string | undefined
}
/** The tab's screens, as Leo's groups: each moment folds away; the screen on show is filled. With a switcher, its iterations too */
export function SideNav({ groups, current, onPick, label = "Screens", switcher }: { groups: SideGroup[]; current: string; onPick: (id: string) => void; label?: string; switcher?: SideSwitch }) {
  const [shut, setShut] = useState<Set<string>>(() => new Set())
  // the moment holding the screen on show opens again, wherever the prototype went
  useEffect(() => {
    const g = groups.find((x) => x.items.some((i) => i.id === current))?.title
    if (g) setShut((s) => { if (!s.has(g)) return s; const next = new Set(s); next.delete(g); return next })
  }, [groups, current])
  if (switcher?.side === "iterations") {
    return (
      <>
        <NavSwitch label={label} switcher={switcher} />
        <ul className="frame-items frame-iterations">
          {switcher.iterations.map((it) => (
            <li key={it.id} className="frame-iteration-row">
              <button type="button" className="frame-item frame-iteration" data-iteration={it.id} aria-current={it.id === switcher.current ? "page" : undefined} onClick={it.onPick}>
                <span className="frame-iteration-head">
                  <span className="frame-iteration-label">{it.label}</span>
                </span>
                {it.note && <span className="frame-iteration-note">{it.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      </>
    )
  }
  return (
    <>
      {switcher ? <NavSwitch label={label} switcher={switcher} /> : <div className="frame-nav-label">{label}</div>}
      <div className="frame-groups">
        {groups.map((g) => {
          const open = !shut.has(g.title)
          return (
            <div key={g.title} role="group" aria-label={g.title}>
              <button type="button" className="frame-group-header" aria-expanded={open}
                onClick={() => setShut((s) => { const next = new Set(s); if (next.has(g.title)) next.delete(g.title); else next.add(g.title); return next })}>
                <span className="frame-label">{g.title}</span>
                <Icon name={open ? "chevron-up" : "chevron-down"} />
              </button>
              <ul className="frame-items" hidden={!open}>
                {g.items.map((i) => (
                  <li key={i.id}>
                    <button type="button" className="frame-item" data-nav={i.id} aria-current={i.id === current ? "page" : undefined} onClick={() => onPick(i.id)}>
                      {i.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </>
  )
}

/** The rounds, newest first, as the sidebar's only list (Prototype.sidebar "rounds"): for films, whose screens are moments
    their own timeline already lists */
export function RoundsNav({ rounds, current, onPick, label = "Rounds" }: { rounds: { id: string; label: string }[]; current: string | undefined; onPick: (id: string) => void; label?: string }) {
  return (
    <>
      <div className="frame-nav-label">{label}</div>
      <ul className="frame-items">
        {rounds.map((r) => (
          <li key={r.id}>
            <button type="button" className="frame-item" data-nav={r.id} aria-current={r.id === current ? "page" : undefined} onClick={() => onPick(r.id)}>
              {r.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

/* ---------- The bottom bar's choices: Leo's labelled pills, each a menu opening upward ---------- */
export type PillOption = { id: string; label: string }
/**
 * A labelled pill that opens a menu of choices (Leo's "Version  November 3, 2026 ⌄"). The menu stays in the page while
 * shut, so what's picked can always be read (the comments name a screen's version by it); it pops from the pill, closes
 * on a pick, Esc or a click outside, and ↑ / ↓ move between choices. `name` is the group's name for the comments, if
 * not `label`, the word shown
 */
export function PillMenu({ label, name, options, value, onChange }: { label: string; name?: string; options: PillOption[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()
  const current = options.find((o) => o.id === value) ?? options[0]
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false) } }
    window.addEventListener("pointerdown", onDown)
    window.addEventListener("keydown", onKey, true)
    items.current[Math.max(0, options.indexOf(current))]?.focus()
    return () => { window.removeEventListener("pointerdown", onDown); window.removeEventListener("keydown", onKey, true) }
  }, [open, options, current])
  const step = (from: number, by: number) => items.current[(from + by + options.length) % options.length]?.focus()
  return (
    <div ref={root} role="group" aria-label={name ?? label} className="frame-pill-menu" data-open={open ? "" : undefined}>
      <span className="frame-pill-menu-label">{label}</span>
      <div className="frame-pill-menu-anchor">
        <button type="button" className="frame-pill" aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} aria-label={`${label}: ${current?.label ?? ""}`} onClick={() => setOpen((o) => !o)}>
          {current?.label}
          <Icon name="chevron-down" />
        </button>
        <div id={menuId} role="menu" aria-label={label} className="frame-pill-menu-list">
          {options.map((o, i) => (
            <button key={o.id} ref={(el) => { items.current[i] = el }} type="button" role="menuitemradio" aria-checked={o.id === current?.id} tabIndex={open ? 0 : -1}
              className="frame-pill-menu-item" onClick={() => { onChange(o.id); setOpen(false) }}
              onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); step(i, e.key === "ArrowDown" ? 1 : -1) } }}>
              <span className="frame-pill-menu-text">{o.label}</span>
              <span className="frame-pill-menu-check"><Icon name="checkmark" /></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------- The view switcher: in the phone (a desktop version: in a window), or the screen on its own ---------- */
const VIEWS: Record<"phone" | "desktop", { id: View; label: string; icon: string }[]> = {
  phone: [
    { id: "phone", label: "In a phone", icon: "mobile" },
    { id: "screen", label: "Screen only", icon: "screen" },
  ],
  desktop: [
    { id: "phone", label: "In a window", icon: "laptop" },
    { id: "screen", label: "Screen only", icon: "screen-wide" },
  ],
}
/**
 * `toTwin`: the version has a twin on the other device (Version.twin), so the window and the phone sit side by side
 * before Screen only. Picking the other one moves to its twin, in its window or phone; Screen only keeps the device
 */
export function ViewSwitcher({ device = "phone", toTwin }: { device?: "phone" | "desktop"; toTwin?: () => void }) {
  const { view, set } = useView()
  const segments = toTwin
    ? [
        { key: "desktop", label: "Web, in a window", icon: "laptop", on: view === "phone" && device === "desktop", pick: () => { if (device !== "desktop") toTwin(); set("phone") } },
        { key: "phone", label: "Mobile, in a phone", icon: "mobile", on: view === "phone" && device === "phone", pick: () => { if (device !== "phone") toTwin(); set("phone") } },
        { key: "screen", label: "Screen only", icon: device === "desktop" ? "screen-wide" : "screen", on: view === "screen", pick: () => set("screen") },
      ]
    : VIEWS[device].map((v) => ({ key: v.id, label: v.label, icon: v.icon, on: view === v.id, pick: () => set(v.id) }))
  return (
    <div role="radiogroup" aria-label="View" className="frame-view-switcher">
      {segments.map((v) => (
        <ShortcutTooltip key={v.key} label={v.label} align="end">
          <button type="button" role="radio" aria-checked={v.on} aria-label={v.label} className="frame-view-segment" onClick={v.pick}>
            <Icon name={v.icon} />
          </button>
        </ShortcutTooltip>
      ))}
    </div>
  )
}

/* ---------- Full screen: the panel to the window's edges (⌘\, Esc leaves) ---------- */
const IDLE_MS = 2000
/**
 * Listens in the pages of their own on the stage, the iframes (a desktop version's app, the canvas's cards), as well:
 * the pointer over one moves, and a key goes, in its window, which this one never hears. A page that loads later (or
 * again, in a new window) too, until the returned function is called; another origin's page is out of reach
 */
function inEveryFrame(types: readonly string[], listener: (e: Event) => void) {
  const reach = (el: Element, f: (win: Window) => void) => {
    try {
      if (el instanceof HTMLIFrameElement && el.contentWindow) f(el.contentWindow)
    } catch { /* another origin's page */ }
  }
  const add = (win: Window) => types.forEach((t) => win.addEventListener(t, listener))
  // load doesn't bubble, but a listener capturing on the document hears an iframe's
  const onLoad = (e: Event) => { if (e.target instanceof Element) reach(e.target, add) }
  document.querySelectorAll("iframe").forEach((el) => reach(el, add))
  document.addEventListener("load", onLoad, true)
  return () => {
    document.removeEventListener("load", onLoad, true)
    document.querySelectorAll("iframe").forEach((el) => reach(el, (win) => types.forEach((t) => win.removeEventListener(t, listener))))
  }
}
/** data-stage="full" on <html>, so the frame's CSS can animate it; the controls left step aside when the pointer rests */
function useStageFullScreen() {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    if (full) root.dataset.stage = "full"
    else delete root.dataset.stage
    return () => { delete root.dataset.stage }
  }, [full])
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false)
    window.addEventListener("keydown", onKey)
    // Esc in a page of its own leaves too, unless the page used it (to clear its selection, say): asked once the key
    // has been through all of the page's own listeners
    const inPage = (e: Event) => { if ((e as KeyboardEvent).key === "Escape") setTimeout(() => { if (!e.defaultPrevented) setFull(false) }) }
    const offFrames = inEveryFrame(["keydown"], inPage)
    return () => { window.removeEventListener("keydown", onKey); offFrames() }
  }, [full])
  useEffect(() => {
    if (!full) return
    const root = document.documentElement
    let timer = 0
    const wake = (e?: Event) => {
      // a move of nothing is the page changing under a resting pointer (no instanceof: a page of its own has its own
      // PointerEvent)
      if (e?.type === "pointermove" && (e as PointerEvent).movementX === 0 && (e as PointerEvent).movementY === 0) return
      delete root.dataset.idle
      clearTimeout(timer)
      const focused = document.activeElement
      if (focused?.closest(".frame-full-control") && focused.matches(":focus-visible")) return
      timer = window.setTimeout(() => (root.dataset.idle = "true"), IDLE_MS)
    }
    wake()
    const events = ["pointermove", "pointerdown", "focusin"] as const
    events.forEach((t) => window.addEventListener(t, wake))
    // over a desktop version's page the pointer moves in the page's window: the exit button came back only over its
    // own spot, a sliver of this page (David, Dec 18: "when I expand the canvas, the minimize button disappears")
    const offFrames = inEveryFrame(events, wake)
    return () => { clearTimeout(timer); events.forEach((t) => window.removeEventListener(t, wake)); offFrames(); delete root.dataset.idle }
  }, [full])
  return [full, setFull] as const
}
function FullScreenButton({ full, onToggle }: { full: boolean; onToggle: () => void }) {
  const label = full ? "Exit full screen" : "Full screen"
  return (
    <ShortcutTooltip label={label} shortcut="\" align="end">
      <button type="button" className="frame-round-button" onClick={onToggle} aria-pressed={full} aria-label={label} aria-keyshortcuts={ariaShortcut("\\")}>
        <Icon name={full ? "minimize" : "fullscreen"} />
      </button>
    </ShortcutTooltip>
  )
}

/* ---------- The frame ---------- */
export function Frame({ title, credit, mark = "shapes-filled", nav, navLabel = "Screens", foot, tabs, right, stageClass, views = true, device = "phone", toTwin, fullScreen = true, children }: {
  title: string
  credit?: string
  /** the icon in the sidebar card's top corner, where Leo has his photo */
  mark?: string
  /** the sidebar's list (SideNav), or a note */
  nav?: ReactNode
  /** what the list is, for screen readers */
  navLabel?: string
  /** the sidebar card's foot (Leo's Archive) */
  foot?: ReactNode
  /** the bar's left: the tabs */
  tabs?: ReactNode
  /** the bar's right, before the view switcher and full screen: the tab's own controls, Present, Comment */
  right?: ReactNode
  /** the stage under the bar (a page that draws its own top) */
  stageClass?: string
  /** the view switcher and full screen, where they change something (not on the comments) */
  views?: boolean
  /** what the tab shows its screens on: the view switcher names its views after it */
  device?: "phone" | "desktop"
  /** to the same version on the other device (Version.twin): the view switcher offers both */
  toTwin?: () => void
  fullScreen?: boolean
  children: ReactNode
}) {
  const [full, setFull] = useStageFullScreen()
  const sidebar = useSidebar()
  useShortcut(".", sidebar.toggle)
  useShortcut("\\", useCallback(() => { if (fullScreen) setFull((f) => !f) }, [fullScreen, setFull]))
  // a tab without full screen (the comments) leaves it
  useEffect(() => { if (!fullScreen) setFull(false) }, [fullScreen, setFull])
  return (
    <div className="frame">
      <aside className="frame-sidebar" aria-label="Sidebar">
        <div className="frame-sidebar-inner">
          <div className="frame-sidebar-head">
            <span className="frame-avatar" aria-hidden><Icon name={mark} /></span>
            <div className="frame-sidebar-actions">
              <AppearanceToggle />
              <SidebarToggle />
            </div>
          </div>
          <div className="frame-site-title">{title}</div>
          {credit && <p className="frame-site-credit">{credit}</p>}
          <nav className="frame-nav" aria-label={navLabel}>{nav}</nav>
          {foot}
        </div>
      </aside>
      <main className="frame-panel">
        <div className={`frame-stage${stageClass ? ` ${stageClass}` : ""}`}>{children}</div>
        <div className="frame-bar">
          <div className="frame-stage-controls" style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <SidebarToggle className="frame-panel-toggle" align="start" />
            {tabs}
          </div>
          <div className="frame-bar-right">
            <div className="frame-stage-controls" style={{ display: "flex", alignItems: "center", gap: 8 }}>{right}</div>
            <div className="frame-full-control" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {views && <ViewSwitcher device={device} toTwin={toTwin} />}
              {fullScreen && <FullScreenButton full={full} onToggle={() => setFull((f) => !f)} />}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
