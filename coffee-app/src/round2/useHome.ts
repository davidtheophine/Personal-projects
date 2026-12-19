import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BAGS, BAG_ORDER, SPEED, STAGES, strengthWord } from "../brew/data"
import type { Bag, BagId, Level, Stage } from "../brew/types"
import type { HomeState, Sheet } from "./types"

/**
 * Home's model, shared by every round-2 direction: the machine's state, the coffee in it with its preset, the brew,
 * the sheets and the scanner. A direction only draws it. `still` freezes it where it starts (frames, screenshots).
 */

/** How much each cup is: the brew sheet's "amount" */
export const CUP_SIZES = [
  { id: "small", label: "Small", ml: 180 },
  { id: "mug", label: "Mug", ml: 250 },
  { id: "large", label: "Large", ml: 350 },
] as const
export type CupSize = (typeof CUP_SIZES)[number]

/** The grind, coarse to fine as the machine names it */
export const GRINDS = ["Fine", "Medium-fine", "Medium", "Medium-coarse", "Coarse"] as const

/** A coffee's preset: what scanning its bag set. The settings sheet nudges it; Reset goes back to the coffee's own */
export type Preset = {
  /** 0 brighter – 1 richer; 0.5 is the coffee's own balance */
  taste: number
  tempC: number
  /** water per gram of coffee: 16.5 means 1:16.5 */
  ratio: number
  grind: (typeof GRINDS)[number]
  bloomS: number
}

export type Home = {
  /** what the machine is doing now */
  phase: HomeState
  /** the coffee in the machine, and the others he has */
  bag: Bag
  coffees: Bag[]
  setBag: (id: BagId) => void

  /** the preset in use (the coffee's own, or nudged), and the coffee's own to compare with */
  preset: Preset
  own: Preset
  changed: boolean
  tasteWord: string
  setPreset: (p: Partial<Preset>) => void
  resetPreset: () => void
  /** "Balanced · 94 °C · 1:16.5": the settings sheet's line when it's down */
  presetLine: string

  /** the brew sheet: how many cups, and how much each */
  cups: number
  setCups: (n: number) => void
  size: CupSize
  setSize: (id: CupSize["id"]) => void
  /** cups × size, in ml */
  volumeMl: number
  /** how many cups of this size the water in the tank makes */
  waterCups: number
  /** why Brew can't run now, or null: "Add water to brew 2 cups" */
  blocked: string | null

  /** while brewing: 0–1, the stage ("Blooming"), "Pour 2 of 4", "2:48", "9:44" */
  progress: number
  stage: Stage
  stageDetail: string
  timeLeft: string
  readyAt: string
  start: () => void
  stop: () => void
  /** Ready to pour → Ready ("Done", or the carafe is lifted) */
  finish: () => void

  /** the tank and the hopper, in cups (of the size picked) */
  water: Level
  beans: Level
  refill: () => void
  /** the next scheduled brew, if any */
  schedule: { label: string; time: string; cups: number } | null

  /** offline: trying again */
  reconnecting: boolean
  retry: () => void

  /** which sheet is open over Home */
  sheet: Sheet
  open: (s: Exclude<Sheet, null>) => void
  close: () => void

  /** the scanner: aiming at the bag, reading it, found it */
  scan: { step: "aim" | "reading" | "found"; found: Bag }
  capture: () => void
  /** use the coffee the scan found: it goes in the machine, with its preset */
  useFound: () => void
}

const TOTAL = STAGES.reduce((s, x) => s + x.seconds, 0)
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
/** the phone's clock reads 9:41; the brew is ready that many seconds later */
const clockAfter = (s: number) => {
  const m = 9 * 60 + 41 + Math.round(s / 60)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`
}
const ownPreset = (b: Bag): Preset => ({
  taste: 0.5,
  tempC: b.recipe.tempC,
  ratio: Number(b.recipe.ratio.split(":")[1]),
  grind: (GRINDS as readonly string[]).includes(b.recipe.grind) ? (b.recipe.grind as Preset["grind"]) : "Medium",
  bloomS: b.recipe.bloomS,
})
const same = (a: Preset, b: Preset) => a.taste === b.taste && a.tempC === b.tempC && a.ratio === b.ratio && a.grind === b.grind && a.bloomS === b.bloomS

function stageAt(progress: number) {
  let t = progress * TOTAL
  for (const s of STAGES) {
    if (t <= s.seconds) return { stage: s, detail: s.id === "pour" ? `Pour ${Math.min(4, Math.floor((t / s.seconds) * 4) + 1)} of 4` : s.label }
    t -= s.seconds
  }
  const last = STAGES[STAGES.length - 1]
  return { stage: last, detail: last.label }
}

/**
 * Where each state starts: litres in the tank, grams in the hopper, how far the brew is. For Brewing they're the levels
 * before this brew (it's 42% through: the tank shows 0.6 L, the hopper 88 g); for Ready to pour, the levels after it.
 */
const START: Record<HomeState, { water: number; beans: number; progress: number }> = {
  ready: { water: 1.1, beans: 96, progress: 0 },
  water: { water: 0.3, beans: 96, progress: 0 },
  brewing: { water: 0.8, beans: 118, progress: 0.42 },
  done: { water: 0.6, beans: 81, progress: 1 },
  offline: { water: 1.1, beans: 96, progress: 0 },
}
/** The machine grinds while it heats: the first stage's share of a brew */
const GRIND_END = STAGES[0].seconds / STAGES.reduce((n, x) => n + x.seconds, 0)

export function useHome(state: HomeState, bag0: Bag, opts: { still?: boolean; sheet?: Sheet; onSheet?: (s: Sheet) => void; scanStep?: "aim" | "reading" | "found" } = {}): Home {
  const { still, onSheet } = opts
  const [phase, setPhase] = useState<HomeState>(state)
  const [bagId, setBagId] = useState<BagId>(bag0.id)
  const bag = BAGS[bagId]
  const [preset, setPresetState] = useState<Preset>(() => ownPreset(bag0))
  const [cups, setCupsState] = useState(2)
  const [sizeId, setSizeId] = useState<CupSize["id"]>("mug")
  const [progress, setProgress] = useState(START[state].progress)
  const [waterL, setWaterL] = useState(START[state].water)
  const [beansG, setBeansG] = useState(START[state].beans)
  const [reconnecting, setReconnecting] = useState(false)
  const [sheet, setSheet] = useState<Sheet>(opts.sheet ?? null)
  const [scanStep, setScanStep] = useState<"aim" | "reading" | "found">(opts.scanStep ?? "aim")
  const raf = useRef(0)
  const timers = useRef<number[]>([])
  /** the brew under way: its water (L) and its dose (g), taken from the tank and hopper as it runs */
  const brew = useRef({ waterL: 0.5, doseG: 500 / ownPreset(bag0).ratio })
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn: () => void, ms: number) => {
    if (still) return
    timers.current.push(window.setTimeout(fn, ms))
  }

  // the brew runs (SPEED times faster than life)
  useEffect(() => {
    if (phase !== "brewing" || still) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setProgress((p) => {
        const next = Math.min(1, p + (dt * SPEED) / TOTAL)
        if (next >= 1 && p < 1) {
          // it's poured: the water and the dose are gone for good (Done doesn't take them again)
          const { waterL: w, doseG } = brew.current
          setWaterL((x) => Math.max(0, x - w))
          setBeansG((g) => Math.max(0, g - doseG))
          setPhase("done")
        }
        return next
      })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [phase, still])

  const size = CUP_SIZES.find((s) => s.id === sizeId) ?? CUP_SIZES[1]
  const volumeMl = cups * size.ml
  // while it brews, the tank empties into the carafe, and the hopper gives up the dose as it grinds (while it heats)
  const ground = Math.min(1, progress / GRIND_END)
  const waterNow = phase === "brewing" ? Math.max(0, waterL - brew.current.waterL * progress) : waterL
  const beansNow = phase === "brewing" ? Math.max(0, beansG - brew.current.doseG * ground) : beansG
  const waterCups = Math.floor((waterNow * 1000 + 1e-6) / size.ml)
  const blocked = phase === "offline" ? "The machine is offline" : waterCups < cups ? `Add water to brew ${cups} ${cups === 1 ? "cup" : "cups"}` : null
  const own = useMemo(() => ownPreset(bag), [bag])

  const openSheet = useCallback(
    (s: Exclude<Sheet, null>) => {
      if (s === "scan") setScanStep("aim")
      setSheet(s)
      onSheet?.(s)
    },
    [onSheet],
  )
  const close = useCallback(() => {
    setSheet(null)
    onSheet?.(null)
  }, [onSheet])

  // the coffee the scanner finds: the next one that isn't in the machine
  const found = BAGS[BAG_ORDER[(BAG_ORDER.indexOf(bagId) + 1) % BAG_ORDER.length]]

  return useMemo<Home>(() => {
    const { stage, detail } = stageAt(progress)
    const secondsLeft = Math.max(0, Math.round(TOTAL * (1 - progress)))
    const level = (now: number, capacity: number, unit: "L" | "g", perCup: number, lowBelow: number): Level => ({ now, capacity, unit, cups: Math.floor((now + 1e-6) / perCup), low: now < lowBelow })
    const tasteWord = strengthWord(preset.taste)
    return {
      phase: phase === "water" && waterCups >= cups ? "ready" : phase === "ready" && waterCups < cups ? "water" : phase,
      bag,
      coffees: BAG_ORDER.map((id) => BAGS[id]),
      setBag: (id) => {
        setBagId(id)
        setPresetState(ownPreset(BAGS[id]))
      },
      preset,
      own,
      changed: !same(preset, own),
      tasteWord,
      setPreset: (p) => setPresetState((x) => ({ ...x, ...p, taste: Math.max(0, Math.min(1, p.taste ?? x.taste)) })),
      resetPreset: () => setPresetState(own),
      presetLine: `${tasteWord} · ${preset.tempC} °C · 1:${preset.ratio}`,
      cups,
      setCups: (n) => setCupsState(Math.max(1, Math.min(8, Math.round(n)))),
      size,
      setSize: setSizeId,
      volumeMl,
      waterCups,
      blocked,
      progress: phase === "done" ? 1 : progress,
      stage,
      stageDetail: detail,
      timeLeft: fmt(secondsLeft),
      readyAt: clockAfter(secondsLeft),
      start: () => {
        if (blocked) return
        brew.current = { waterL: volumeMl / 1000, doseG: volumeMl / preset.ratio }
        setProgress(0)
        setPhase("brewing")
        setSheet(null)
        onSheet?.(null)
      },
      stop: () => {
        // what it used before you stopped it stays used
        setWaterL(waterNow)
        setBeansG(beansNow)
        setPhase("ready")
        setProgress(0)
      },
      finish: () => {
        setProgress(0)
        setPhase("ready")
      },
      water: level(waterNow, 1.5, "L", size.ml / 1000, (size.ml * 2) / 1000),
      beans: level(beansNow, 300, "g", size.ml / preset.ratio, 30),
      refill: () => {
        setWaterL(1.5)
        setPhase((p) => (p === "water" ? "ready" : p))
      },
      schedule: { label: "Tomorrow", time: "7:00", cups: 2 },
      reconnecting,
      retry: () => {
        setReconnecting(true)
        later(() => {
          setReconnecting(false)
          setPhase("ready")
        }, 1400)
      },
      sheet,
      open: openSheet,
      close,
      scan: { step: scanStep, found },
      capture: () => {
        setScanStep("reading")
        later(() => setScanStep("found"), 1300)
      },
      useFound: () => {
        setBagId(found.id)
        setPresetState(ownPreset(found))
        setSheet(null)
        onSheet?.(null)
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, bag, preset, own, cups, size, volumeMl, waterCups, waterNow, beansNow, blocked, progress, reconnecting, sheet, scanStep, found, openSheet, close])
}

/** A frame's still: the scanner at a step (aim, reading, found), for the canvas */
export type ScanStep = Home["scan"]["step"]
