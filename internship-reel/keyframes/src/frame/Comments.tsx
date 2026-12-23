import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from "react"
import "./comments.css"
import { Icon } from "./Frame"
import { PROTOTYPE } from "../prototype"
import { commentStore } from "./store"
import { toast } from "./toast"

/**
 * Figma-style comments on every tab, ported from Nicole Tang's tiers prototype for David's prototypes. Press Comment
 * (or C) and click to drop a pin and write a note: on the phone it pins to the component under the click (the part a
 * click would pin to lights up first) and follows it as the screen scrolls; anywhere else it sticks to the panel. A
 * pin drags to another component. Enter posts, and a click away closes a thread. Threads take replies, and can be
 * resolved or deleted. They're kept where store.ts says: the prototype's data/comments.json while the dev server
 * runs (Claude Code reads it), else this browser. The Comments tab lists them all.
 *
 * A comment belongs to one version of a screen: the tab, the screen in it, and the picks in the pills beside the phone.
 * Its pin only shows on that version, as a Figma comment stays on its frame, and Show on page puts the screen back the
 * way it was. A theme-only choice isn't part of the version (a pin shows in light and dark alike), and nor is a choice
 * at its default, so a pin left before a choice was added stays on that choice's default. A desktop version's page,
 * in its iframe, works too: the layer reads its screen, picks and root through the frame (same origin), at the scale
 * the iframe is shown at.
 */
export type Author = { name: string; email?: string }
export type Reply = { id: string; text: string; author: Author; createdAt: number }
/** Where a comment was left */
export type Place = {
  /** The tab (a version's id), and the screen in it ("v1:home") */
  tab: string
  page: string
  /** The screen's name in its sidebar when it was written, and a sheet's if one was open */
  pageTitle: string
  /** The options picked beside the phone: "Layout=Tiles|Theme=Dark", and as words, "Tiles · Dark" */
  version: string
  versionLabel: string
  /** Back to it: the screen's hash, or an iframe's own search and hash */
  href: string
}
export type Comment = Place & {
  id: string
  /**
   * On something on the phone: its path from the phone (tag:nth-child steps), its tag, words and classes to find it
   * again if the screen has moved on, where on it as fractions, and where on the phone as fractions in case it's gone;
   * and `sc`, the point inside the box that scrolls under it (that box's path, and the point in its content in CSS
   * px), so a pin whose thing has gone still moves with the page. Or on the phone as fractions of it; or on the panel,
   * in px from its top left
   */
  anchor:
    | { kind: "el"; index: number; path: string; tag: string; text: string; cls?: string; fx: number; fy: number; px: number; py: number; sc?: { path: string; x: number; y: number } }
    | { kind: "phone"; index: number; fx: number; fy: number }
    | { kind: "main"; x: number; y: number }
  text: string
  author: Author
  createdAt: number
  resolved?: boolean
  replies: Reply[]
}

const OPEN_EVENT = "proto:open-comment"
/** A name typed once, with the first comment (shared by every prototype on this origin) */
const NAME_KEY = "proto-comment-name"
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/* ---------- Storage ---------- */

const byTime = (list: Comment[]) => [...list].sort((a, b) => a.createdAt - b.createdAt)

/** Why a write failed, in words: a fetch that never got an answer means the dev server isn't running */
const whyNot = (e: unknown) => (e instanceof TypeError ? "is the dev server running?" : e instanceof Error ? e.message.replace(/^comments: /, "") : String(e))

/**
 * Every comment on the prototype, read again every 8 seconds and when the window comes back (another tab's), and where
 * they're kept: the prototype's file, or this browser (store.ts)
 */
export function useComments() {
  const [comments, setComments] = useState<Comment[]>([])
  const [loaded, setLoaded] = useState(false)
  const load = useCallback(async () => {
    try {
      setComments(byTime(await commentStore.all()))
    } catch { /* keep what we have */ }
    setLoaded(true)
  }, [])
  useEffect(() => {
    load()
    const id = window.setInterval(load, 8000)
    const onFocus = () => load()
    window.addEventListener("focus", onFocus)
    return () => { window.clearInterval(id); window.removeEventListener("focus", onFocus) }
  }, [load])
  // A write that fails (the dev server stopped, say) keeps the change on show and says so, with a button to send it again
  const save = useCallback(async function save(c: Comment) {
    setComments((list) => byTime([...list.filter((x) => x.id !== c.id), c]))
    try {
      await commentStore.put(c)
    } catch (e) {
      toast(`Comment not saved: ${whyNot(e)}`, () => save(c), "Try again")
    }
  }, [])
  const remove = useCallback(async function remove(id: string) {
    setComments((list) => list.filter((x) => x.id !== id))
    try {
      await commentStore.remove(id)
    } catch (e) {
      toast(`Comment not deleted: ${whyNot(e)}`, () => remove(id), "Try again")
    }
  }, [])
  return { comments, loaded, where: commentStore.where, save, remove }
}

/** Who's commenting: a name typed once, with the first comment (there's no sign-in), else the prototype's commenter */
function useAuthor(): [Author | null, (name: string) => void] {
  const [author, setAuthor] = useState<Author | null>(() => {
    const saved = localStorage.getItem(NAME_KEY) || PROTOTYPE.commenter?.trim()
    return saved ? { name: saved } : null
  })
  const setName = (name: string) => { localStorage.setItem(NAME_KEY, name); setAuthor({ name }) }
  return [author, setName]
}

/* ---------- Bits ---------- */

const initials = (name: string) => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")
/** One colour per person, from their name: deep enough for white initials, and no orange */
const HUES = ["#2f5bd3", "#22804a", "#7b45b8", "#b8326a", "#18808c", "#4b5563"]
const colourFor = (name: string) => HUES[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % HUES.length]

export function timeAgo(t: number) {
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return "Just now"
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  return <span className="cm-avatar" style={{ width: size, height: size, background: colourFor(name), fontSize: size * 0.42 }} aria-hidden>{initials(name)}</span>
}

/**
 * A comment and its replies, as a thread (on the pins and on the Comments tab); `head` names where it was left. No close
 * button: over the screen a click anywhere else shuts it, and so does sending a reply (`onSent`); in the Comments tab
 * it simply stays
 */
export function Thread({ c, head, author, onSave, onRemove, onSent, footer }: {
  c: Comment; head: string; author: Author | null; onSave: (c: Comment) => void; onRemove: (id: string) => void; onSent?: () => void; footer?: ReactNode
}) {
  const [reply, setReply] = useState("")
  const mine = !!author && (author.email ? author.email === c.author.email : author.name === c.author.name)
  const send = () => {
    if (!reply.trim() || !author) return
    onSave({ ...c, replies: [...c.replies, { id: newId(), text: reply.trim(), author, createdAt: Date.now() }] })
    setReply("")
    onSent?.()
  }
  return (
    <div className="cm-thread">
      <div className="cm-thread-head">
        <span className="text-xsmall-regular secondary cm-thread-where">{head}</span>
        <span className="cm-thread-actions">
          <button type="button" className="cm-icon-btn" aria-label={c.resolved ? "Reopen" : "Resolve"} title={c.resolved ? "Reopen" : "Resolve"} onClick={() => onSave({ ...c, resolved: !c.resolved })}>
            <Icon name={c.resolved ? "refresh" : "checkmark"} />
          </button>
          {mine && <button type="button" className="cm-icon-btn" aria-label="Delete" title="Delete" onClick={() => onRemove(c.id)}><Icon name="trash" /></button>}
        </span>
      </div>
      {[{ id: c.id, text: c.text, author: c.author, createdAt: c.createdAt }, ...c.replies].map((m) => (
        <div key={m.id} className="cm-message">
          <Avatar name={m.author.name} />
          <div className="cm-message-body">
            <span className="cm-message-meta"><span className="text-small-medium">{m.author.name}</span><span className="text-xsmall-regular secondary">{timeAgo(m.createdAt)}</span></span>
            <span className="text-small-regular cm-text">{m.text}</span>
          </div>
        </div>
      ))}
      {author && (
        <form className="cm-reply" onSubmit={(e) => { e.preventDefault(); send() }}>
          <input className="text-small-regular" placeholder="Reply" aria-label="Reply" value={reply} onChange={(e) => setReply(e.target.value)} />
          <button type="submit" className="cm-send" aria-label="Send reply" disabled={!reply.trim()}><Icon name="arrow-up" /></button>
        </form>
      )}
      {footer}
    </div>
  )
}

/* ---------- Reading the screen on show ---------- */

/**
 * The screen on show: where it is, the panel it's in, and where its phone is, all in this window's coordinates. A page in
 * an iframe has its own: `dx` and `dy` are where the iframe's page starts here, and `k` the scale it's shown at
 */
type Here = { place: Place; area: DOMRect; phones: DOMRect[]; phoneEls: HTMLElement[]; doc: Document; dx: number; dy: number; k: number; view: DOMRect | null }
/** Is a point inside what an iframe shows of its page (its page can be far longer, scrolled under it) */
const inView = (h: Here, x: number, y: number) => !h.view || (x >= h.view.left && x <= h.view.right && y >= h.view.top && y <= h.view.bottom)
type Point = { left: number; top: number }

const OPTION_GROUPS = ".frame-versions [role='group']"
/** What a pin goes on: a phone's screen, or a desktop version's page (its root carries data-proto-screen) */
const CANVAS = ".phone, [data-proto-screen]"
/** The pills are in this page, unless the iframe has its own (a page that's a whole prototype) */
const pillsIn = (doc: Document) => (doc.querySelector(OPTION_GROUPS) ? doc : document)
/**
 * What makes another version of a screen, from the prototype's choices (by the names the pills give their groups):
 * each choice's default, which a version needn't name, and the choices that are only its look
 */
export type VersionRules = { defaults: Record<string, string>; themeOnly: string[] }
/** The options picked beside the phone, as the version of the screen */
function versionOf(doc: Document) {
  const picked = [...pillsIn(doc).querySelectorAll<HTMLElement>(OPTION_GROUPS)].flatMap((g) => {
    const on = g.querySelector<HTMLElement>("button[aria-pressed='true'], [role='menuitemradio'][aria-checked='true']")
    return on ? [[g.getAttribute("aria-label") ?? "", on.textContent?.trim() ?? ""] as const] : []
  })
  return { version: picked.map(([g, v]) => `${g}=${v}`).join("|"), versionLabel: picked.map(([, v]) => v).join(" · ") }
}
/** Pick a version's options again (the prototype keeps them in its state, not in its address); one it doesn't name, its default */
function applyVersion(doc: Document, version: string, rules: VersionRules) {
  const pairs = version.split("|").filter(Boolean)
  for (const [group, label] of Object.entries(rules.defaults)) if (!pairs.some((p) => p.split("=")[0] === group)) pairs.push(`${group}=${label}`)
  for (const pair of pairs) {
    const [group, label] = pair.split("=")
    // read afresh each time: a pick can redraw the pills
    const g = [...pillsIn(doc).querySelectorAll<HTMLElement>(OPTION_GROUPS)].find((el) => el.getAttribute("aria-label") === group)
    const b = g && [...g.querySelectorAll<HTMLButtonElement>("button[aria-pressed], [role='menuitemradio']")].find((el) => el.textContent?.trim() === label)
    if (b && b.getAttribute("aria-pressed") !== "true" && b.getAttribute("aria-checked") !== "true") b.click()
  }
}

/** What pins go on in a page: its phones and its app's root; or what the frame says */
type Roots = (doc: Document) => HTMLElement[]
function readHereIn(tab: string, frame: HTMLIFrameElement | null, roots?: Roots): Here | null {
  const body = document.querySelector<HTMLElement>(".frame-stage")
  if (!body) return null
  let doc = document, dx = 0, dy = 0, k = 1, view: DOMRect | null = null, id = window.location.hash.slice(1), href = window.location.hash
  if (frame) {
    let win: (Window & { __cur?: string }) | null = null
    try { win = frame.contentWindow as (Window & { __cur?: string }) | null } catch { return null }
    if (!win || !frame.contentDocument) return null
    doc = frame.contentDocument
    const r = frame.getBoundingClientRect()
    // an iframe in the phone is scaled with it: its page's px are k of this window's
    k = frame.offsetWidth ? r.width / frame.offsetWidth : 1
    dx = r.left + frame.clientLeft * k
    dy = r.top + frame.clientTop * k
    view = new DOMRect(dx, dy, frame.clientWidth * k, frame.clientHeight * k)
    id = win.__cur ?? win.location.hash.slice(1)
    // a desktop version's page: back to it is its screen, as on a phone tab
    href = win.__cur ? `#${win.__cur}` : win.location.search + win.location.hash
  }
  // the sidebar marks the screen; a sheet open on top of it is named too
  const marked = doc.querySelector<HTMLElement>(".frame-item[aria-current='page']") ?? document.querySelector<HTMLElement>(".frame-sidebar .frame-item[aria-current='page']")
  const label = marked?.textContent?.trim() ?? ""
  const markedId = marked?.getAttribute("data-nav")
  const sheet = markedId && markedId !== id ? doc.querySelector<HTMLElement>(".phone [role='dialog']")?.getAttribute("aria-label") : null
  const phoneEls = roots && frame ? roots(doc) : [...doc.querySelectorAll<HTMLElement>(CANVAS)]
  const phones = phoneEls.map((p) => {
    const r = p.getBoundingClientRect()
    return new DOMRect(dx + r.left * k, dy + r.top * k, r.width * k, r.height * k)
  })
  const key = id || label || "start"
  return { doc, dx, dy, k, view, area: body.getBoundingClientRect(), phones, phoneEls, place: { tab, page: `${tab}:${key}`, pageTitle: [label || key, sheet].filter(Boolean).join(" · "), href, ...versionOf(doc) } }
}

const wordsOf = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)
/** The steps from the phone down to what was clicked: tag:nth-child, so the same screen finds it again */
function pathTo(el: Element, root: Element) {
  const steps: string[] = []
  for (let n: Element | null = el; n && n !== root; n = n.parentElement) {
    const up: Element | null = n.parentElement
    if (!up) break
    steps.unshift(`${n.tagName.toLowerCase()}:nth-child(${[...up.children].indexOf(n) + 1})`)
  }
  return steps.join(" > ")
}
/** What a click on the phone lands on: the topmost thing under it, or the nearest box around an icon or a sliver */
function targetAt(here: Here, i: number, x: number, y: number): Element | null {
  const phone = here.phoneEls[i]
  let el = here.doc.elementsFromPoint((x - here.dx) / here.k, (y - here.dy) / here.k).find((n) => n !== phone && phone.contains(n)) ?? null
  // out of an icon (an SVG's parts, in whichever frame) or a sliver, to the box around it
  while (el && el !== phone && ("ownerSVGElement" in el || el.getBoundingClientRect().width * el.getBoundingClientRect().height < 160)) el = el.parentElement
  return el && el !== phone ? el : null
}
type ElAnchor = Extract<Comment["anchor"], { kind: "el" }>
const classesOf = (el: Element) => (typeof el.className === "string" ? el.className : el.getAttribute("class") ?? "").trim()
function byPath(path: string, phone: HTMLElement): Element | null {
  if (!path) return null
  try { return phone.querySelector(`:scope > ${path}`) } catch { return null }
}
/**
 * The thing a pin was put on, on this screen now: where it was if it still says the same; else the same words wherever
 * they went; else what's in its place, if it's the same kind of thing (its words edited since, a copy change)
 */
function findTarget(anchor: ElAnchor, phone: HTMLElement): Element | null {
  const there = byPath(anchor.path, phone)
  if (there && (!anchor.text || wordsOf(there) === anchor.text)) return there
  if (anchor.text) {
    const same = [...phone.querySelectorAll(anchor.tag)].find((n) => wordsOf(n) === anchor.text)
    if (same) return same
  }
  if (there && there.tagName.toLowerCase() === anchor.tag && (anchor.cls === undefined || classesOf(there) === anchor.cls)) return there
  return null
}
/** The box that scrolls under a thing (a page, a sheet, a carousel), up to the phone; the thing itself if it scrolls */
function scrollerOf(el: Element, phone: Element): HTMLElement | null {
  for (let n: Element | null = el; n && n !== phone; n = n.parentElement) {
    const o = getComputedStyle(n)
    // (no instanceof: an iframe's elements are its own window's, not this one's)
    if (/(auto|scroll)/.test(o.overflowY + o.overflowX) && "scrollTop" in n) return n as HTMLElement
  }
  return null
}
/** A point in a scrolling box's content, on screen now: it moves as the box scrolls (CSS px, so any scale of the phone) */
function scrollPoint(sc: NonNullable<ElAnchor["sc"]>, phone: HTMLElement) {
  const box = byPath(sc.path, phone) as HTMLElement | null
  if (!box || !("offsetWidth" in box)) return null
  const r = box.getBoundingClientRect(), k = r.width / (box.offsetWidth || r.width || 1)
  return { x: r.left + (sc.x - box.scrollLeft) * k, y: r.top + (sc.y - box.scrollTop) * k, box }
}
/** Is a point inside everything that clips the thing it's on (a scrolling page, a carousel), up to the phone */
function shown(el: Element, phone: Element, x: number, y: number) {
  for (let n: Element | null = el.parentElement; n && n !== phone; n = n.parentElement) {
    const o = getComputedStyle(n)
    if (o.overflowX === "visible" && o.overflowY === "visible") continue
    const r = n.getBoundingClientRect()
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false
  }
  return true
}

const DRAFT = "__draft"
/** What a click (or a drop) at a point pins to: the thing under it on a phone, with where in its page; else the panel */
function anchorAt(here: Here, x: number, y: number): Comment["anchor"] {
  const i = inView(here, x, y) ? here.phones.findIndex((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) : -1
  if (i < 0) return { kind: "main", x: x - here.area.left, y: y - here.area.top }
  const pr = here.phones[i], px = (x - pr.left) / pr.width, py = (y - pr.top) / pr.height
  const phone = here.phoneEls[i]
  const el = targetAt(here, i, x, y)
  if (!el) return { kind: "phone", index: i, fx: px, fy: py }
  const r = el.getBoundingClientRect(), lx = (x - here.dx) / here.k, ly = (y - here.dy) / here.k
  const anchor: ElAnchor = { kind: "el", index: i, path: pathTo(el, phone), tag: el.tagName.toLowerCase(), text: wordsOf(el), cls: classesOf(el), fx: (lx - r.left) / r.width, fy: (ly - r.top) / r.height, px, py }
  const box = scrollerOf(el, phone)
  if (box) {
    const b = box.getBoundingClientRect(), k = b.width / (box.offsetWidth || b.width || 1)
    anchor.sc = { path: pathTo(box, phone), x: (lx - b.left) / k + box.scrollLeft, y: (ly - b.top) / k + box.scrollTop }
  }
  return anchor
}
/** The box of what a click at a point would pin to, in this window's coordinates (comment mode lights it) */
function targetBox(here: Here, x: number, y: number): DOMRect | null {
  const i = inView(here, x, y) ? here.phones.findIndex((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) : -1
  if (i < 0) return null
  const el = targetAt(here, i, x, y)
  if (!el) return null
  const r = el.getBoundingClientRect(), pr = here.phones[i], k = here.k
  // only what's on the phone: a long page's thing cut to its window, and to what an iframe shows of its page
  const v = here.view
  const left = Math.max(here.dx + r.left * k, pr.left, v?.left ?? -Infinity), top = Math.max(here.dy + r.top * k, pr.top, v?.top ?? -Infinity)
  const right = Math.min(here.dx + r.right * k, pr.right, v?.right ?? Infinity), bottom = Math.min(here.dy + r.bottom * k, pr.bottom, v?.bottom ?? Infinity)
  return right > left && bottom > top ? new DOMRect(left, top, right - left, bottom - top) : null
}

/** Where a pin goes on screen right now, or null if what it's on isn't showing */
function pinPosition(anchor: Comment["anchor"], here: Here): Point | null {
  const a = here.area
  if (anchor.kind === "el") {
    const phone = here.phoneEls[anchor.index], pr = here.phones[anchor.index]
    if (!phone || !pr) return null
    const el = anchor.sc && anchor.sc.path === anchor.path ? null : findTarget(anchor, phone)
    let x: number, y: number, clip: Element
    if (el) {
      const r = el.getBoundingClientRect()
      x = r.left + anchor.fx * r.width
      y = r.top + anchor.fy * r.height
      clip = el
    } else {
      const sp = anchor.sc ? scrollPoint(anchor.sc, phone) : null
      // nothing left to go by: where it was on the phone
      if (!sp) { const at = { left: pr.left + anchor.px * pr.width, top: pr.top + anchor.py * pr.height }; return inView(here, at.left, at.top) ? at : null }
      const b = sp.box.getBoundingClientRect()
      if (sp.x < b.left || sp.x > b.right || sp.y < b.top || sp.y > b.bottom) return null
      x = sp.x
      y = sp.y
      clip = sp.box
    }
    const p = { left: here.dx + x * here.k, top: here.dy + y * here.k }
    if (p.left < pr.left || p.left > pr.right || p.top < pr.top || p.top > pr.bottom || !inView(here, p.left, p.top) || !shown(clip, phone, x, y)) return null
    return p
  }
  if (anchor.kind === "phone") {
    const r = here.phones[anchor.index]
    if (!r) return null
    const p = { left: r.left + anchor.fx * r.width, top: r.top + anchor.fy * r.height }
    return p.left < a.left || p.left > a.right || p.top < a.top || p.top > a.bottom || !inView(here, p.left, p.top) ? null : p
  }
  return { left: a.left + anchor.x, top: a.top + anchor.y }
}
/** The version a pin is on, as its key: the picks that aren't theme-only or their choice's default, in any order */
const versionKey = (version: string, rules: VersionRules) => version.split("|").filter((p) => {
  if (!p) return false
  const [group, value] = p.split("=")
  return !rules.themeOnly.includes(group) && rules.defaults[group] !== value
}).sort().join("|")
const at = (c: Comment, p: Place, rules: VersionRules) => c.page === p.page && versionKey(c.version, rules) === versionKey(p.version, rules)

/* ---------- The layer on every tab ---------- */

/**
 * The pins, the thread that's open and the composer, over the tab's panel. `mode` is comment mode (the Comment
 * button in the tabs, or C): a clear sheet over the panel catches the click that places a pin. `onCount` hears how
 * many open comments this screen has, for the button. `stamp` changes with the screen and its picks: the layer reads
 * them off the page, so it reads again once they're drawn, before the pins are seen on the old version
 */
export function CommentLayer({ tab, frame, rules, stamp, comments, save, remove, mode, setMode, onCount, roots }: {
  tab: string; frame: RefObject<HTMLIFrameElement | null>; rules: VersionRules; stamp?: string; comments: Comment[]; save: (c: Comment) => void; remove: (id: string) => void
  mode: boolean; setMode: (m: boolean | ((m: boolean) => boolean)) => void; onCount: (n: number) => void
  /** what pins go on in the iframe's page, if not its phones and its `data-proto-screen` root */
  roots?: Roots
}) {
  const rootsNow = useRef(roots)
  rootsNow.current = roots
  const readHere = (t: string, f: HTMLIFrameElement | null) => readHereIn(t, f, rootsNow.current)
  const [author, setName] = useAuthor()
  const [draft, setDraft] = useState<{ anchor: Comment["anchor"]; place: Place; text: string; name: string } | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [, setTick] = useState(0)
  useLayoutEffect(() => { setTick((n) => n + 1) }, [stamp])
  // Show on page: the comment to open once its screen and version are on show
  const pending = useRef<{ id: string; tries: number; picked: boolean } | null>(null)
  const latest = useRef(comments)
  latest.current = comments
  const rulesNow = useRef(rules)
  rulesNow.current = rules

  // C toggles comment mode (not while typing); Escape backs out. In a frame too, so it works with the frame focused
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // (no instanceof: a field in the iframe's page is its own window's Element, not this one's)
      const t = e.target as Element | null
      const typing = !!t?.closest?.("input, textarea, select, [contenteditable]")
      if (e.key === "Escape") { setDraft(null); setOpenId(null); setMode(false) }
      else if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "c" || e.key === "C")) setMode((m) => !m)
    }
    let frameDoc: Document | null = null
    // Pins follow the page as it scrolls, resizes or rearranges, and the frame as it moves on
    let raf = 0
    const bump = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setTick((n) => n + 1)) }
    const tick = () => {
      const d = frame.current?.contentDocument ?? null
      if (d !== frameDoc) {
        frameDoc?.removeEventListener("keydown", onKey)
        frameDoc?.removeEventListener("scroll", bump, true)
        frameDoc = d
        frameDoc?.addEventListener("keydown", onKey)
        frameDoc?.addEventListener("scroll", bump, true)
      }
      const p = pending.current
      if (p) {
        const c = latest.current.find((x) => x.id === p.id)
        const here = readHere(tab, frame.current)
        if (!c || ++p.tries > 20) pending.current = null
        else if (here && here.place.page === c.page) {
          if (at(c, here.place, rulesNow.current)) { setOpenId(c.id); pending.current = null }
          else if (!p.picked) { applyVersion(here.doc, c.version, rulesNow.current); p.picked = true }
        }
      }
      bump()
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("scroll", bump, true)
    window.addEventListener("resize", bump)
    const id = window.setInterval(tick, 400)
    tick()
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("scroll", bump, true)
      window.removeEventListener("resize", bump)
      frameDoc?.removeEventListener("keydown", onKey)
      frameDoc?.removeEventListener("scroll", bump, true)
      window.clearInterval(id)
      cancelAnimationFrame(raf)
    }
  }, [tab, frame, setMode])

  // The Comments tab can open one: it switches tab and screen, then asks for the thread
  useEffect(() => {
    const onOpen = (e: Event) => { pending.current = { id: (e as CustomEvent<string>).detail, tries: 0, picked: false }; setMode(false) }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [setMode])

  const here = readHere(tab, frame.current)
  const placeKey = here ? `${here.place.page}|${versionKey(here.place.version, rules)}` : ""
  // Another screen, or another version of it, starts with nothing open (another theme keeps what's open)
  useEffect(() => {
    setDraft(null)
    setOpenId((id) => {
      const c = latest.current.find((x) => x.id === id)
      const h = readHere(tab, frame.current)
      return c && h && at(c, h.place, rulesNow.current) ? id : null
    })
  }, [placeKey, tab, frame])

  useEffect(() => {
    if (!openId) return
    const away = (e: Event) => {
      const t = e.target as Element | null
      if (t && t.closest && t.closest(".cm-popover, .cm-pin")) return
      setOpenId(null)
    }
    const doc = frame.current?.contentDocument ?? null
    window.addEventListener("pointerdown", away, true)
    doc?.addEventListener("pointerdown", away, true)
    return () => { window.removeEventListener("pointerdown", away, true); doc?.removeEventListener("pointerdown", away, true) }
  }, [openId, frame])

  const mine = here ? comments.filter((c) => at(c, here.place, rules)) : []
  const visible = mine.filter((c) => !c.resolved || c.id === openId)
  const count = mine.filter((c) => !c.resolved).length
  useEffect(() => { onCount(count) }, [count, onCount])

  const place = (e: ReactMouseEvent) => {
    if (!here) return
    setOpenId(null)
    setHover(null)
    setDraft({ anchor: anchorAt(here, e.clientX, e.clientY), place: here.place, text: "", name: author?.name ?? "" })
  }
  // Dragging a pin: it follows the pointer, the thing under its tip lights up, and on letting go it pins
  // there. A press that doesn't move is a click: its thread opens or shuts
  const grab = useRef<{ id: string; x0: number; y0: number; ox: number; oy: number; moved: boolean } | null>(null)
  const [drag, setDrag] = useState<{ id: string; left: number; top: number } | null>(null)
  const onPinDown = (id: string, tip: Point) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { id, x0: e.clientX, y0: e.clientY, ox: tip.left - e.clientX, oy: tip.top - e.clientY, moved: false }
  }
  const onPinMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = grab.current
    if (!g || (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 4)) return
    g.moved = true
    const left = e.clientX + g.ox, top = e.clientY + g.oy
    setDrag({ id: g.id, left, top })
    setHover(here ? targetBox(here, left, top) : null)
  }
  const onPinUp = (onClick: () => void) => (e: ReactPointerEvent<HTMLElement>) => {
    const g = grab.current
    grab.current = null
    setDrag(null)
    setHover(null)
    if (!g) return
    if (!g.moved) { onClick(); return }
    const left = e.clientX + g.ox, top = e.clientY + g.oy, a = here?.area
    // let go outside the panel: it stays where it was
    if (!here || !a || left < a.left || left > a.right || top < a.top || top > a.bottom) return
    const anchor = anchorAt(here, left, top)
    if (g.id === DRAFT) setDraft((d) => (d ? { ...d, anchor } : d))
    else {
      const c = latest.current.find((x) => x.id === g.id)
      if (c) save({ ...c, anchor })
    }
  }
  const onPinCancel = () => { grab.current = null; setDrag(null); setHover(null) }
  // what a click would pin to, lit while comment mode is on
  const [hover, setHover] = useState<DOMRect | null>(null)

  const post = () => {
    if (!draft || !draft.text.trim()) return
    const who = author ?? (draft.name.trim() ? { name: draft.name.trim() } : null)
    if (!who) return
    if (!author) setName(who.name)
    const c: Comment = { id: newId(), ...draft.place, anchor: draft.anchor, text: draft.text.trim(), author: who, createdAt: Date.now(), replies: [] }
    save(c)
    setDraft(null)
    setOpenId(null)
    setMode(false)
  }

  if (!here) return null
  const draftAt = draft ? pinPosition(draft.anchor, here) : null
  const draftPos = drag?.id === DRAFT ? drag : draftAt
  const open = visible.find((c) => c.id === openId)
  const openPos = open ? pinPosition(open.anchor, here) : null
  const where = (c: Comment) => [c.pageTitle, c.versionLabel, onWhat(c.anchor)].filter(Boolean).join(" · ")

  return (
    <>
      {mode && (
        <div className="cm-catcher" style={{ left: here.area.left, top: here.area.top, width: here.area.width, height: here.area.height }} onClick={place}
          onPointerMove={(e) => setHover(targetBox(here, e.clientX, e.clientY))} onPointerLeave={() => setHover(null)} aria-label="Click to place a comment" />
      )}
      {/* a little room round it, so the outline doesn't cut into its words */}
      {hover && <span className="cm-target" style={{ left: hover.left - 3, top: hover.top - 3, width: hover.width + 6, height: hover.height + 6 }} aria-hidden />}

      {visible.map((c) => {
        const at0 = pinPosition(c.anchor, here)
        const p = drag?.id === c.id ? drag : at0
        if (!p || !at0) return null
        const n = mine.indexOf(c) + 1
        const toggle = () => { setDraft(null); setOpenId(c.id === openId ? null : c.id) }
        return (
          <button key={c.id} type="button" className={`cm-pin${c.id === openId ? " is-open" : ""}${c.resolved ? " is-resolved" : ""}${drag?.id === c.id ? " is-dragging" : ""}`}
            style={{ left: p.left, top: p.top, background: colourFor(c.author.name) }} title="Drag to move it"
            aria-label={`Comment ${n} by ${c.author.name}`} onPointerDown={onPinDown(c.id, at0)} onPointerMove={onPinMove} onPointerUp={onPinUp(toggle)} onPointerCancel={onPinCancel}
            // the keyboard's Enter or Space; a pointer's press is handled as it lets go
            onClick={(e) => { if (e.detail === 0) toggle() }}>
            {initials(c.author.name)}
            {c.replies.length > 0 && <span className="cm-pin-count">{c.replies.length + 1}</span>}
          </button>
        )
      })}

      {open && openPos && (
        <div className="cm-popover" style={popoverStyle(openPos)}>
          <Thread c={open} head={where(open)} author={author} onSave={save} onRemove={(id) => { remove(id); setOpenId(null) }} onSent={() => setOpenId(null)} />
        </div>
      )}

      {draft && draftPos && (
        <>
          <span className={`cm-pin is-draft${drag?.id === DRAFT ? " is-dragging" : ""}`} style={{ left: draftPos.left, top: draftPos.top }} aria-hidden
            onPointerDown={draftAt ? onPinDown(DRAFT, draftAt) : undefined} onPointerMove={onPinMove} onPointerUp={onPinUp(() => {})} onPointerCancel={onPinCancel}>{author ? initials(author.name) : "+"}</span>
          <form className="cm-popover cm-composer" style={popoverStyle(draftPos)} onSubmit={(e) => { e.preventDefault(); post() }}>
            <span className="text-xsmall-regular secondary cm-thread-where">{[draft.place.pageTitle, draft.place.versionLabel].filter(Boolean).join(" · ")}</span>
            {!author && (
              <input className="text-small-regular cm-name" placeholder="Your name" aria-label="Your name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            )}
            <textarea autoFocus className="text-small-regular" placeholder="Add a comment" aria-label="Comment" rows={3} value={draft.text}
              onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); post() } }} />
            <div className="cm-composer-actions">
              <button type="button" className="cm-button text-small-medium" onClick={() => setDraft(null)}>Cancel</button>
              <button type="submit" className="cm-post text-small-medium" disabled={!draft.text.trim() || (!author && !draft.name.trim())}>Post</button>
            </div>
          </form>
        </>
      )}
    </>
  )
}

/** What a pin is on, in a few words ("on “Lowest margin rate”"), if it's on something with words */
const onWhat = (anchor: Comment["anchor"]) => (anchor.kind === "el" && anchor.text ? `on “${anchor.text.length > 32 ? `${anchor.text.slice(0, 31)}…` : anchor.text}”` : "")

/** The thread opens beside its pin, flipping left or up when it would run off the window */
function popoverStyle(p: Point): CSSProperties {
  const W = 300, H = 300
  const left = p.left + 20 + W > window.innerWidth - 12 ? p.left - W - 12 : p.left + 20
  const top = Math.min(Math.max(12, p.top - 20), window.innerHeight - H - 12)
  return { left, top, width: W }
}

/** Ask the comment layer to open a thread (after the Comments tab switches to its screen) */
export function openComment(id: string) {
  window.setTimeout(() => window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id })), 350)
}

/** The Comment button, one of the frame's pills in its bar: comment mode, and how many open comments this screen has */
export function CommentToggle({ on, count, onClick }: { on: boolean; count: number; onClick: () => void }) {
  return (
    <button type="button" className={`frame-tab cm-toggle${on ? " is-on" : ""}`} aria-pressed={on} onClick={onClick}>
      <Icon name="messages" size={12} />
      {on ? "Click to comment" : "Comment"}
      {!on && count > 0 && <span className="frame-count cm-toggle-count">{count}</span>}
      <kbd className="frame-kbd cm-kbd">C</kbd>
    </button>
  )
}

/* ---------- The Comments tab ---------- */

export function CommentsPage({ comments, loaded, where, save, remove, onGo, tabs }: {
  comments: Comment[]; loaded: boolean; where: "file" | "browser"; save: (c: Comment) => void; remove: (id: string) => void; onGo: (c: Comment) => void; tabs: { id: string; label: string }[]
}) {
  const [author] = useAuthor()
  const [show, setShow] = useState<"open" | "resolved" | "all">("open")
  const list = comments.filter((c) => show === "all" || (show === "resolved" ? c.resolved : !c.resolved)).sort((a, b) => b.createdAt - a.createdAt)
  // Grouped by screen, the screen with the newest comment first
  const groups = [...new Set(list.map((c) => c.page))].map((page) => ({ page, items: list.filter((c) => c.page === page) }))
  const tabLabel = (id: string) => tabs.find((t) => t.id === id)?.label ?? id
  return (
    <div className="cm-shell">
      <div className="cm-page">
        <header className="cm-page-head">
          <h1>Comments</h1>
          <div role="group" aria-label="Show" className="cm-filter">
            {([["open", "Open"], ["resolved", "Resolved"], ["all", "All"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={show === id} className="text-small-medium" onClick={() => setShow(id)}>
                {label} <span className="secondary">{comments.filter((c) => id === "all" || (id === "resolved" ? c.resolved : !c.resolved)).length}</span>
              </button>
            ))}
          </div>
          {/* a build has no dev server to keep them in the prototype's file (store.ts) */}
          {where === "browser" && <p className="text-small-regular secondary cm-where">Kept in this browser only: comments go to the prototype’s file while its dev server runs.</p>}
        </header>
        {!loaded ? <p className="text-small-regular secondary">Loading comments…</p>
          : groups.length === 0 ? <p className="text-small-regular secondary">No {show === "all" ? "" : `${show} `}comments yet. Press Comment, or C, on any screen to leave one.</p>
          : groups.map((g) => (
            <section key={g.page} className="cm-page-group" aria-label={g.items[0].pageTitle}>
              <h2 className="cm-page-title"><span className="secondary">{tabLabel(g.items[0].tab)}</span> {g.items[0].pageTitle}</h2>
              <ul className="cm-page-list">
                {g.items.map((c) => (
                  <li key={c.id} className={`cm-card${c.resolved ? " is-resolved" : ""}`}>
                    <Thread c={c} head={[c.versionLabel || "Default", onWhat(c.anchor)].filter(Boolean).join(" · ")} author={author} onSave={save} onRemove={remove}
                      footer={<button type="button" className="cm-button text-small-medium cm-go" onClick={() => onGo(c)}>Show on page</button>} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </div>
  )
}
