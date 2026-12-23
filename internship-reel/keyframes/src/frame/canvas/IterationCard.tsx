import { useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { Device } from "../Device"
import { toast } from "../toast"
import type { Picks, Version } from "../types"
import { copyText, versionPrompt } from "./copy"
import { CARD_HEAD } from "./layout"
import { removeCards } from "./remove"
import type { CanvasItem } from "./store"

/**
 * One of the version's iterations, live beside the prototype: the screen on show with the iteration's picks laid over
 * the version's (a phone at 1:1, or the desktop app in a window). View and click only: comments are off on the board.
 * Open on the stage picks it in its pills and closes the canvas, where comments work as normal; Make it a version
 * copies a prompt for Claude Code. With `focus`, it shows just that component (IterationCrop).
 */
export function IterationCard({ item, version, screen, picks, onPick, onOpen, slug, title, onSize }: {
  item: CanvasItem
  version: Version
  screen: string
  picks: Picks
  onPick: (choice: string, option: string) => void
  /** close the canvas, once its picks are on the stage */
  onOpen: () => void
  slug: string
  /** the prototype's title, for the prompt */
  title: string
  onSize?: (id: string, size: { w: number; h: number }) => void
}) {
  const it = version.iterations?.find((x) => x.id === item.data.iteration)
  if (!it) {
    return (
      <div className="hx-iter is-missing">
        <div className="hx-item-head"><span>An iteration that isn't in the prototype any more</span></div>
        <button type="button" className="hx-pill is-small" onClick={() => removeCards(slug, [item.id])}>Remove</button>
      </div>
    )
  }
  const merged = { ...picks, ...it.picks }
  // the stage already shows it: say so, rather than look like a copy of the prototype
  const onStage = Object.entries(it.picks).every(([k, v]) => picks[k] === v)
  const screens = version.groups.flatMap((g) => g.screens)
  const scr = screens.find((s) => s.id === screen) ?? screens[0]
  const Screen = scr?.component
  const open = () => {
    for (const [k, v] of Object.entries(it.picks)) onPick(k, v)
    onOpen()
  }
  // inside the click: the clipboard needs the gesture
  const asVersion = () => {
    void copyText(versionPrompt(title, version, scr?.id ?? screen, merged, it)).then((ok) => toast(ok ? "Copied. Paste it into Claude Code." : "Couldn't copy: the browser refused the clipboard."))
  }
  const desktop = version.device === "desktop"
  const appSrc = `${version.app ?? "app.html"}?picks=${encodeURIComponent(JSON.stringify(merged))}#${scr?.route ?? "/"}`
  // a crop draws the screen alone (bare): near the screen's corners, its window shows the card's surface, not the bezel
  const phone = (
    <div className="phone-area is-board">
      <Device fixed={1} bare={!!it.focus}>
        <div className="phone" data-theme={merged.theme === "dark" ? "dark" : "light"}>
          {Screen && <Screen picks={merged} go={() => {}} screen={scr.id} follow={() => {}} />}
        </div>
      </Device>
    </div>
  )
  const crop = it.focus
  return (
    <div className={`hx-iter hx-iter-card${crop ? " is-crop" : ""}`} data-iteration={it.id}>
      <div className="hx-item-head hx-iter-head">
        <span className="hx-iter-text">
          <span className="hx-iter-label">{it.label}{onStage && <span className="hx-iter-tag">On the stage now</span>}</span>
          {it.note && <span className="hx-iter-note">{it.note}</span>}
        </span>
        <span className="hx-iter-actions">
          <button type="button" className="hx-pill is-small is-primary hx-iter-open" onClick={open}>{crop ? "Open" : "Open on the stage"}</button>
          {!crop && <button type="button" className="hx-pill is-small hx-iter-version" onClick={asVersion}>Make it a version</button>}
          <button type="button" className="hx-pill is-small hx-iter-remove" title="Off this canvas (it stays in the prototype)" onClick={() => removeCards(slug, [item.id])}>Remove</button>
        </span>
      </div>
      {crop ? (
        <IterationCrop key={`${it.id}|${JSON.stringify(merged)}`} selector={crop} label={it.label} onSize={(sz) => onSize?.(item.id, sz)} frameSrc={desktop ? appSrc : null}>
          {!desktop && phone}
        </IterationCrop>
      ) : (
        <div className="hx-item-body hx-iter-body">
          {desktop ? (
            // the same browser window as the app on the board, so both lay out at the same size
            <div className="hx-iter-window">
              <div className="browser">
                <div className="browser-bar" aria-hidden><span className="browser-lights"><i /><i /><i /></span><span className="browser-address">{`${version.address ?? ""}${scr?.route ?? "/"}`}</span></div>
                <iframe className="browser-page" title={it.label} src={appSrc} />
              </div>
            </div>
          ) : phone}
        </div>
      )}
    </div>
  )
}

/** Room around a cropped component, so it sits on its page's surface */
const CROP_PAD = 16
/** A crop's width before it's measured, and the narrowest it's shown */
const CROP_MIN_W = 220
/** A desktop app's page is drawn this wide for its crop, as on the board */
const DESK_W = 1280
type Box = { x: number; y: number; w: number; h: number }

/**
 * An iteration of one component (`focus`, Claude Code's variants: David, Dec 3, "Claude Code should also be able to put
 * it directly on the canvas"): the screen drawn with its picks (a phone in this page, or the app in an iframe), through
 * a window onto just the component at its own size. Measured once it's there, and again whenever it changes size (a
 * row opened in it), so the window stays on it; its size goes up to the board's layout
 */
function IterationCrop({ selector, label, frameSrc, onSize, children }: { selector: string; label: string; frameSrc: string | null; onSize: (s: { w: number; h: number }) => void; children?: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [missing, setMissing] = useState(false)
  const [frameH, setFrameH] = useState(900)
  const report = useRef("")
  const screen = useRef<Box | null>(null)
  const settle = (b: Box | null) => {
    if (!b) return
    const r = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) }
    setBox((was) => (was && Math.abs(was.x - r.x) < 1 && Math.abs(was.y - r.y) < 1 && Math.abs(was.w - r.w) < 1 && Math.abs(was.h - r.h) < 1 ? was : r))
    const size = { w: Math.max(CROP_MIN_W, r.w + 2 * CROP_PAD), h: CARD_HEAD + r.h + 2 * CROP_PAD }
    const k = `${size.w}x${size.h}`
    if (k !== report.current) {
      report.current = k
      onSize(size)
    }
  }
  // where the component is, in the drawn screen's own px
  const measure = (): Box | null => {
    if (frameSrc) {
      let doc: Document | null = null
      try {
        doc = frame.current?.contentDocument ?? null
      } catch {
        return null
      }
      let el: Element | null = null
      try {
        el = doc?.querySelector(selector) ?? null
      } catch {
        return null
      }
      if (!el || !doc?.defaultView) return null
      const r = el.getBoundingClientRect()
      return { x: r.left + doc.defaultView.scrollX, y: r.top + doc.defaultView.scrollY, w: r.width, h: r.height }
    }
    const root = inner.current
    let el: Element | null = null
    try {
      el = root?.querySelector(selector) ?? null
    } catch {
      return null
    }
    if (!root || !el) return null
    const rr = root.getBoundingClientRect(), r = el.getBoundingClientRect()
    const k = rr.width / (root.offsetWidth || rr.width || 1)
    // the window stays inside the phone's screen: its room around the component never takes in the bezel
    const sc = root.querySelector(".phone")?.getBoundingClientRect()
    if (sc) screen.current = { x: (sc.left - rr.left) / k, y: (sc.top - rr.top) / k, w: sc.width / k, h: sc.height / k }
    return { x: (r.left - rr.left) / k, y: (r.top - rr.top) / k, w: r.width / k, h: r.height / k }
  }
  // a phone's screen is in this page: measured once it's laid out, then as it changes
  useLayoutEffect(() => {
    if (frameSrc) return
    let raf = 0, tries = 0
    const look = () => {
      const b = measure()
      if (b) {
        settle(b)
        setMissing(false)
      } else if (tries++ < 90) raf = requestAnimationFrame(look)
      else setMissing(true)
    }
    look()
    const ro = new ResizeObserver(() => settle(measure()))
    if (inner.current) ro.observe(inner.current)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [selector, frameSrc])
  // the app: looked for once its page is in, until its component renders, then watched
  const loaded = () => {
    const w = frame.current?.contentWindow as (Window & typeof globalThis) | null
    let tries = 0
    const look = () => {
      const b = measure()
      if (!b) {
        if (tries++ < 50) window.setTimeout(look, 200)
        else setMissing(true)
        return
      }
      setMissing(false)
      if (b.y + b.h + CROP_PAD > frameH) setFrameH(Math.min(6000, Math.ceil(b.y + b.h + CROP_PAD + 40)))
      settle(b)
      try {
        const el = frame.current?.contentDocument?.querySelector(selector)
        if (el && w?.ResizeObserver) new w.ResizeObserver(() => settle(measure())).observe(el)
      } catch {
        /* its page went */
      }
    }
    look()
  }
  // the component with its room around it, kept a px inside the phone's screen when it's a phone's (at its very edge,
  // the black border's antialiasing shows through the screen's clip)
  const sc = screen.current
  const lo = { x: sc ? sc.x + 1 : 0, y: sc ? sc.y + 1 : 0 }
  const at = box ? { x: Math.max(lo.x, box.x - CROP_PAD), y: Math.max(lo.y, box.y - CROP_PAD) } : { x: 0, y: 0 }
  const right = box ? (sc ? Math.min(sc.x + sc.w - 1, box.x + box.w + CROP_PAD) : box.x + box.w + CROP_PAD) : 0
  const bottom = box ? (sc ? Math.min(sc.y + sc.h - 1, box.y + box.h + CROP_PAD) : box.y + box.h + CROP_PAD) : 0
  const size = box ? { w: Math.max(CROP_MIN_W, right - at.x), h: bottom - at.y } : { w: CROP_MIN_W, h: 160 }
  return (
    <div className="hx-item-body hx-iter-body hx-iter-crop" style={{ width: size.w, height: size.h }}>
      {missing && <p className="hx-iter-missing-part">There's no <code>{selector}</code> on this screen for {label}.</p>}
      <div ref={inner} className="hx-iter-crop-in" style={{ translate: `${-Math.round(at.x)}px ${-Math.round(at.y)}px`, visibility: box ? "visible" : "hidden" }}>
        {frameSrc ? <iframe ref={frame} className="hx-iter-crop-page" title={label} src={frameSrc} onLoad={loaded} style={{ width: DESK_W, height: frameH }} /> : children}
      </div>
    </div>
  )
}
