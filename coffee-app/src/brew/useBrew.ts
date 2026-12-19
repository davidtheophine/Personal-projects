import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { MACHINE, SPEED, STAGES, BREWING_STARTS_AT, strengthWord } from "./data"
import type { Brew, Phase, StateId } from "./types"

const TOTAL = STAGES.reduce((s, x) => s + x.seconds, 0)
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

function stageAt(progress: number) {
  let t = progress * TOTAL
  for (const s of STAGES) {
    if (t <= s.seconds) {
      const detail = s.id === "pour" ? `Pour ${Math.min(4, Math.floor((t / s.seconds) * 4) + 1)} of 4` : s.label
      return { stage: s, detail }
    }
    t -= s.seconds
  }
  const last = STAGES[STAGES.length - 1]
  return { stage: last, detail: last.label }
}

/**
 * The brew, simulated: the State pill sets where it starts; Brew runs Ready → Brewing (the real stages, SPEED times
 * faster) → Done ("Ready to pour"). `still` freezes it where it starts, for the board's frames and screenshots.
 */
export function useBrew(initial: StateId, opts: { still?: boolean } = {}): Brew {
  const [phase, setPhase] = useState<Phase>(initial)
  const [progress, setProgress] = useState(initial === "brewing" ? BREWING_STARTS_AT : 0)
  const [cups, setCups] = useState(2)
  const [strength, setStrength] = useState(0.5)
  const [water, setWater] = useState(MACHINE[initial].water)
  const raf = useRef(0)

  useEffect(() => {
    if (phase !== "brewing" || opts.still) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setProgress((p) => {
        const next = Math.min(1, p + (dt * SPEED) / TOTAL)
        if (next >= 1) setPhase("done")
        return next
      })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [phase, opts.still])

  const blocked = water.cups < cups ? `Add water to brew ${cups} cups` : null
  const start = useCallback(() => {
    if (blocked) return
    setProgress(0)
    setPhase("brewing")
  }, [blocked])
  const stop = useCallback(() => {
    setPhase("ready")
    setProgress(0)
  }, [])
  const refill = useCallback(() => {
    setWater(MACHINE.ready.water)
    setPhase((p) => (p === "water" ? "ready" : p))
  }, [])

  return useMemo(() => {
    const { stage, detail } = stageAt(progress)
    const secondsLeft = Math.max(0, Math.round(TOTAL * (1 - progress)))
    return {
      phase: phase === "water" && !blocked ? "ready" : phase,
      progress: phase === "done" ? 1 : progress,
      stage,
      stageDetail: detail,
      secondsLeft,
      timeLeft: fmt(secondsLeft),
      cups,
      strength,
      strengthWord: strengthWord(strength),
      setCups: (n: number) => setCups(Math.max(1, Math.min(8, n))),
      setStrength: (v: number) => setStrength(Math.max(0, Math.min(1, v))),
      start,
      stop,
      refill,
      blocked,
      machine: { ...MACHINE[initial], water },
    }
  }, [phase, progress, cups, strength, start, stop, refill, blocked, water, initial])
}

/** The machine as it is: the pill's state, with the water the brew has now */
export { MACHINE }
