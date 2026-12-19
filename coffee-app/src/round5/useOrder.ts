import { useEffect, useRef, useState } from "react"
import { START_LIBRARY, START_MACHINE, START_ORDER } from "./data"
import type { MachineState, Order, Tune, View } from "./types"

/**
 * Round 4's state: the order being made, the machine, the view on show (and the views before it, for a back key), the
 * brew's progress, the last taste check, the tastes asked of each coffee, and the coffees you have. Brew starts
 * brewing now (or schedules it, if the order has a time); brewing runs to Ready in a quickened ~12 s, using a cup's
 * water and beans per cup. Frozen (`still`) nothing runs.
 */
export function useOrder({ view: startView, order: startOrder, machine: startMachine, progress: startProgress = 0.42, rating: startRating = null, tune: startTune, library: startLibrary, from, still, onView }: {
  view: View
  order?: Partial<Order>
  machine?: Partial<MachineState>
  progress?: number
  rating?: number | null
  tune?: Record<string, Tune>
  library?: string[]
  /** the view a back key returns to from the first view (a page opened from somewhere), if not Home */
  from?: View
  still: boolean
  onView?: (v: View) => void
}) {
  const [view, setView] = useState<View>(startView)
  // the view the menu is open over (Home, or a brew going on): drawn under it, and where closing it returns
  const [under, setUnder] = useState<View>(startView === "menu" ? (from ?? "home") : "home")
  const [order, setOrder] = useState<Order>({ ...START_ORDER, ...startOrder, levels: { ...START_ORDER.levels, ...startOrder?.levels } })
  const [machine, setMachineState] = useState<MachineState>({ ...START_MACHINE, ...startMachine })
  const [progress, setProgress] = useState(startView === "brewing" || startView === "descale-run" || startView === "lock-brewing" ? (still ? startProgress : 0) : 0)
  const [rating, setRating] = useState<number | null>(startRating)
  const [tune, setTuneState] = useState<Record<string, Tune>>(startTune ?? {})
  const [library, setLibrary] = useState<string[]>(startLibrary ?? START_LIBRARY)
  // the views before this one, for back(); a first view opened from somewhere starts with where it came from
  const trail = useRef<View[]>(from ? [from] : [])
  const onViewRef = useRef(onView)
  onViewRef.current = onView

  const show = (v: View) => {
    setView(v)
    onViewRef.current?.(v)
  }
  const go = (v: View) => {
    if (v === view) return
    // going Home starts the trail afresh; otherwise this view is where back() returns to. The menu is never returned
    // to: a page opened from it goes back to Home, as Wealthsimple's do (the menu is over Home)
    const here: View = view === "menu" ? "home" : view
    if (v === "menu") setUnder(here)
    trail.current = v === "home" ? [] : [...trail.current.filter((x) => x !== v && x !== "menu"), ...(here === v ? [] : [here])].slice(-12)
    show(v)
  }
  const back = () => {
    const prev = trail.current.pop()
    show(prev ?? "home")
  }

  useEffect(() => {
    // a brew runs on while the menu is open over it
    if (still || !(view === "brewing" || (view === "menu" && under === "brewing"))) return
    let raf = 0
    const t0 = performance.now() - progress * 12000
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 12000)
      setProgress(p)
      if (p >= 1) {
        setMachineState((m) => ({ ...m, water: Math.max(0, m.water - order.cups), beans: Math.max(0, m.beans - order.cups), descaleIn: Math.max(0, m.descaleIn - 1) }))
        if (view === "brewing") go("done")
        else setUnder("done")
      } else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, still, under])

  return {
    view,
    under,
    order,
    machine,
    progress,
    rating,
    tune,
    library,
    go,
    back,
    set: (patch: Partial<Order>) => setOrder((o) => ({ ...o, ...patch, levels: { ...o.levels, ...patch.levels } })),
    setMachine: (patch: Partial<MachineState>) => setMachineState((m) => ({ ...m, ...patch })),
    rate: (x: number | null) => setRating(x),
    setTune: (coffee: string, t: Tune) => setTuneState((all) => ({ ...all, [coffee]: { ...all[coffee], ...t } })),
    addCoffee: (id: string) => setLibrary((l) => (l.includes(id) ? l : [...l, id])),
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
