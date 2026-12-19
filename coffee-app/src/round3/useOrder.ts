import { useEffect, useRef, useState } from "react"
import { START_ORDER } from "./data"
import type { Order, View } from "./types"

/**
 * Round 3's state: the order being made, the view on show, and the brew's progress. Brew starts brewing now (or
 * schedules it, if the order has a time); brewing runs to Ready in a quickened ~12 s. Frozen (`still`) nothing runs.
 */
export function useOrder({ view: startView, order: startOrder, progress: startProgress = 0.42, still, onView }: {
  view: View
  order?: Partial<Order>
  progress?: number
  still: boolean
  onView?: (v: View) => void
}) {
  const [view, setView] = useState<View>(startView)
  const [order, setOrder] = useState<Order>({ ...START_ORDER, ...startOrder, levels: { ...START_ORDER.levels, ...startOrder?.levels } })
  const [progress, setProgress] = useState(startView === "brewing" ? (still ? startProgress : 0) : 0)
  const onViewRef = useRef(onView)
  onViewRef.current = onView

  const go = (v: View) => {
    setView(v)
    onViewRef.current?.(v)
  }

  useEffect(() => {
    if (still || view !== "brewing") return
    let raf = 0
    const t0 = performance.now() - progress * 12000
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 12000)
      setProgress(p)
      if (p >= 1) go("done")
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still])

  return {
    view,
    order,
    progress,
    go,
    set: (patch: Partial<Order>) => setOrder((o) => ({ ...o, ...patch, levels: { ...o.levels, ...patch.levels } })),
    brew: () => {
      setProgress(0)
      go(order.when ? "scheduled" : "brewing")
    },
    stop: () => {
      setProgress(0)
      go("sentence")
    },
  }
}
