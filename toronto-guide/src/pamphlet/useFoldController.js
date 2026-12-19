import { useCallback, useEffect, useRef } from 'react'
import { DETENTS, DRAG, PROGRESS_MAX, STAGE_AXIS } from '../guideConfig.js'

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)

// Grab-and-commit folding, like opening a paper map. Pointer-down grabs the
// current fold; the drag opens it (pull sideways for the accordion, down for the
// vertical); release past 50% completes it, otherwise it springs back. The
// spring itself lives in the PaperSheet frame loop; this hook owns input, the
// snap target, and the window hooks.
export function useFoldController() {
  const progress = useRef(0) // displayed P
  const vel = useRef(0) // spring velocity (P/s)
  const target = useRef(0) // where a release commits to
  const dragging = useRef(false)
  const grab = useRef({ x: 0, y: 0, base: 0 })

  const onMove = useCallback((e) => {
    if (!dragging.current) return
    const dx = e.clientX - grab.current.x
    const dy = e.clientY - grab.current.y
    const base = grab.current.base
    const proj = (axis) => (axis === 'x' ? dx : dy) // advance dir: right / down
    let p = base
    if (base < PROGRESS_MAX) p += clamp01(proj(STAGE_AXIS[base]) / DRAG.pxPerStage)
    if (base > 0) p -= clamp01(-proj(STAGE_AXIS[base - 1]) / DRAG.pxPerStage)
    progress.current = clamp(p, 0, PROGRESS_MAX)
  }, [])

  const onUp = useCallback(() => {
    if (!dragging.current) return
    dragging.current = false
    const base = grab.current.base
    const p = progress.current
    let tgt = base
    if (p >= base + DRAG.commit && base < PROGRESS_MAX) tgt = base + 1
    else if (p <= base - DRAG.commit && base > 0) tgt = base - 1
    target.current = tgt
    vel.current = 0
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }, [onMove])

  const onPointerDown = useCallback(
    (e) => {
      e.stopPropagation()
      dragging.current = true
      grab.current = {
        x: e.clientX ?? e.nativeEvent?.clientX ?? 0,
        y: e.clientY ?? e.nativeEvent?.clientY ?? 0,
        base: Math.round(progress.current),
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onUp)
    },
    [onMove, onUp],
  )

  useEffect(() => {
    const f = new URLSearchParams(location.search).get('fold')
    if (f != null && DETENTS[f] != null) {
      progress.current = DETENTS[f]
      target.current = DETENTS[f]
    }
    window.__setFold = (p) => {
      const v = clamp(Number(p) || 0, 0, PROGRESS_MAX)
      progress.current = v
      target.current = v
      vel.current = 0
    }
    window.__foldTo = (name) => {
      if (DETENTS[name] != null) target.current = DETENTS[name]
    }
    window.__foldProgress = () => progress.current
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      delete window.__setFold
      delete window.__foldTo
      delete window.__foldProgress
    }
  }, [onMove, onUp])

  return { progress, vel, target, dragging, onPointerDown }
}
