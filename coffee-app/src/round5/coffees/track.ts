import { animate } from "motion/react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { SPRING } from "../kit"

/**
 * The carousel's track: a native horizontal scroll (touch and trackpads scroll and snap it natively), plus a mouse
 * drag that scrolls it too and settles on a card with the kit's spring. A click that ends a drag never picks a card.
 *
 * Every card sits on a slot of `slot` px (his 160 + 16), so the scroll of card i is `slot × i` for both alignments:
 * "start" pads the track 16 at the left (his frame), "center" pads it so the first and last cards can sit centred.
 * It opens on `index`, set before paint, so a still frame shows it there with nothing having run.
 *
 * `pos` is the scroll in cards (2.5 = halfway between the third and fourth); `focus` the card nearest the snap line.
 */
export function useTrack({ count, index, slot, still }: { count: number; index: number; slot: number; still: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState(index)
  const drag = useRef<{ x0: number; s0: number; id: number; moved: boolean; t: number; x: number; v: number } | null>(null)
  const swallow = useRef(false)
  const glide = useRef<{ stop: () => void } | null>(null)

  const max = () => {
    const el = ref.current
    return el ? el.scrollWidth - el.clientWidth : 0
  }
  const leftOf = (i: number) => Math.max(0, Math.min(max(), i * slot))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.scrollLeft = leftOf(index)
    setPos(el.scrollLeft / slot)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setPos(el.scrollLeft / slot))
    }
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      el.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(raf)
    }
  }, [slot])

  /** to card i: the kit's spring (snap off while it runs, so the browser doesn't fight it), or at once when still */
  const to = (i: number) => {
    const el = ref.current
    if (!el) return
    const target = leftOf(Math.max(0, Math.min(count - 1, i)))
    glide.current?.stop()
    if (still || Math.abs(el.scrollLeft - target) < 1) {
      el.scrollLeft = target
      el.style.scrollSnapType = ""
      return
    }
    el.style.scrollSnapType = "none"
    glide.current = animate(el.scrollLeft, target, {
      ...SPRING,
      onUpdate: (v) => (el.scrollLeft = v),
      onComplete: () => {
        el.scrollLeft = target
        el.style.scrollSnapType = ""
      },
    })
  }

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      swallow.current = false
      if (e.pointerType === "touch" || e.button !== 0) return
      const el = ref.current!
      glide.current?.stop()
      drag.current = { x0: e.clientX, s0: el.scrollLeft, id: e.pointerId, moved: false, t: e.timeStamp, x: e.clientX, v: 0 }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current
      const el = ref.current
      if (!d || !el || e.pointerId !== d.id) return
      const dx = e.clientX - d.x0
      if (!d.moved && Math.abs(dx) > 4) {
        d.moved = true
        el.style.scrollSnapType = "none"
        el.setPointerCapture(e.pointerId)
      }
      if (!d.moved) return
      const dt = Math.max(1, e.timeStamp - d.t)
      d.v = 0.8 * ((e.clientX - d.x) / dt) + 0.2 * d.v
      d.t = e.timeStamp
      d.x = e.clientX
      el.scrollLeft = d.s0 - dx
    },
    onPointerUp: () => {
      const d = drag.current
      const el = ref.current
      drag.current = null
      if (!d || !el) return
      if (!d.moved) {
        // a press that stopped a glide: let the browser's snap take it to the nearest card
        el.style.scrollSnapType = ""
        return
      }
      swallow.current = true
      // where a flick would carry it (px/ms × 180 ms), then the nearest card
      const thrown = el.scrollLeft - d.v * 180
      to(Math.round(thrown / slot))
    },
    onPointerCancel: () => {
      drag.current = null
      if (ref.current) ref.current.style.scrollSnapType = ""
    },
    /** a drag's own click: swallowed, so letting go over a card doesn't pick it */
    onClickCapture: (e: React.MouseEvent) => {
      if (swallow.current) {
        e.stopPropagation()
        e.preventDefault()
        swallow.current = false
      }
    },
  }

  return { ref, pos, focus: Math.max(0, Math.min(count - 1, Math.round(pos))), to, handlers }
}
