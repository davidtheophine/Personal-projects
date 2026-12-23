/**
 * An iPhone 17 around the screen: the frame David's Mockup Studio draws (device.css), scaled as a whole to fit the
 * panel, so the screen always keeps the phone's own 402 × 874 shape instead of being cut shorter. Never above 1:1, but
 * in full screen, where it grows into the window as Leo's stage does.
 * `bare` (the view switcher's Screen only): the body clips in to the display's corners (public/frame.css) and the
 * screen grows into the room it leaves, both riding the frame's spring.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import "./device.css"

/** The body around the 402 × 874 screen: 14.5 of black border and rail on every side */
const DEVICE = { w: 431, h: 903 }
const SCREEN = { w: 402, h: 874 }
const RIM = 14.5
/** Room kept clear around the phone inside the panel: the bars float over its top and foot (Leo's 64; 32 in full screen) */
const PAD = 64
const PAD_FULL = 32
/** Back and Next under the phone, with the gap above them */
export const NAV_BUTTONS_H = 52

const isFull = () => document.documentElement.dataset.stage === "full"

/**
 * `below`: room to keep under the phone, for what sits there (Back and Next). `fixed`: a scale set from outside (the
 * canvas, src/frame/canvas/, which zooms the phone itself), instead of fitting the panel
 */
export function Device({ children, below = 0, bare = false, fixed }: { children: ReactNode; below?: number; bare?: boolean; fixed?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [fitted, setScale] = useState(1)
  // on the canvas the board zooms the phone, so it holds a scale of its own instead of fitting the panel
  const scale = fixed ?? fitted
  const [full, setFull] = useState(isFull)
  // the view changing: the box and the scale ride the spring for one move (not while the panel itself resizes)
  const [morph, setMorph] = useState(false)
  const firstBare = useRef(true)
  useEffect(() => {
    if (firstBare.current) { firstBare.current = false; return }
    setMorph(true)
    const t = window.setTimeout(() => setMorph(false), 450)
    return () => window.clearTimeout(t)
  }, [bare, full])
  useEffect(() => {
    const observer = new MutationObserver(() => setFull(isFull()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-stage"] })
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const area = ref.current?.closest(".phone-area")
    if (!area || fixed !== undefined) return
    const size = bare ? SCREEN : DEVICE
    const fit = () => {
      const r = area.getBoundingClientRect(), pad = full ? PAD_FULL : PAD
      // in full screen Back and Next step aside with the other controls, so the phone has the room
      setScale(Math.max(0.2, Math.min(full ? 1.6 : 1, (r.height - 2 * pad - (full ? 0 : below)) / size.h, (r.width - 2 * pad) / size.w)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    return () => observer.disconnect()
  }, [below, bare, full, fixed])
  const size = bare ? SCREEN : DEVICE
  const shift = bare ? -RIM : 0
  return (
    <div ref={ref} className={`device-fit${bare ? " is-bare" : ""}${morph ? " is-morph" : ""}`} style={{ width: size.w * scale, height: size.h * scale }}>
      <div className="device" style={{ transform: `scale(${scale}) translate(${shift}px, ${shift}px)` }}>
        <span className="device-btn is-left is-action" aria-hidden />
        <span className="device-btn is-left is-volume-up" aria-hidden />
        <span className="device-btn is-left is-volume-down" aria-hidden />
        <span className="device-btn is-right is-side" aria-hidden />
        <span className="device-btn is-right is-camera" aria-hidden />
        <div className="device-body">
          <div className="device-bezel">
            {children}
            <span className="device-island" aria-hidden />
          </div>
        </div>
      </div>
    </div>
  )
}
