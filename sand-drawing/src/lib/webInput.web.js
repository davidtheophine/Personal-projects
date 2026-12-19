// Web-only shortcuts. A trackpad two-finger swipe arrives as wheel events (with natural
// scrolling, fingers moving down give deltaY < 0); either direction past a threshold sends one
// full wash per gesture. W = wave, C = clear.
export function attachWebInput(getEngine) {
  let acc = 0
  let lastT = 0
  let cooldownUntil = 0
  const onWheel = (e) => {
    if (e.target && e.target.closest && e.target.closest('[data-panel]')) return
    e.preventDefault()
    const now = performance.now()
    if (now < cooldownUntil) return
    if (now - lastT > 250) acc = 0
    lastT = now
    acc += Math.abs(e.deltaY)
    if (acc > 140) {
      const engine = getEngine()
      if (engine) engine.triggerWave(900)
      acc = 0
      cooldownUntil = now + 1200
    }
  }
  const onKey = (e) => {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return
    const engine = getEngine()
    if (!engine) return
    if (e.key === 'w' || e.key === 'W') engine.triggerWave(0)
    if (e.key === 'c' || e.key === 'C') engine.clear()
  }
  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('keydown', onKey)
  return () => {
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('keydown', onKey)
  }
}
