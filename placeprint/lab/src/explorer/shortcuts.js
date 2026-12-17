// DialKit's hold-a-key shortcuts (dialkit.dev), for the lab's own rows: hold a dial's key and
// scroll (or press the arrows) to move it a step at a time; press a switch's key to flip it. The
// key's pill on the row lights while it's held. Nothing fires while you're typing, and the lab's own
// keys are taken (TAKEN: a row asking for one gets no shortcut, and says so in the console).
//
//   useShortcut(sc, { slider(steps) } | { toggle() }) → whether its key is held now
//   sc: 'g', or { key: 'g', mode: 'fine' | 'normal' | 'coarse' } (a step, 1% or 10% of the range;
//       as DialKit's modes: normal is one step)
//   shortcutText(sc, kind) → 'G+Scroll' for a dial, 'G' for a switch
import { useEffect, useRef, useState } from 'react'

// the lab's own: More, Browse, Save, Copy, Hide (and ⌘Z); the arrows walk the library
export const TAKEN = new Set(['v', 'a', 's', 'c', 'h', 'z'])

export const keyOf = (sc) => String((typeof sc === 'string' ? sc : sc && sc.key) || '').toLowerCase()
export const modeOf = (sc) => (sc && typeof sc === 'object' && sc.mode) || 'normal'
export const shortcutText = (sc, kind) => (kind === 'toggle' ? keyOf(sc).toUpperCase() : `${keyOf(sc).toUpperCase()}+Scroll`)

const rows = new Map() // key → { kind, slider(n), toggle(), light(on) }
let held = null
let acc = 0
let users = 0
let stop = null

const typing = () => {
  const el = document.activeElement
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

function listen() {
  const letGo = () => {
    if (held) rows.get(held)?.light(false)
    held = null
    acc = 0
  }
  const down = (e) => {
    if (typing() || e.metaKey || e.ctrlKey || e.altKey) return
    if (held && e.key.startsWith('Arrow')) {
      const r = rows.get(held)
      if (r && r.kind === 'slider') {
        // the arrows move the held dial, not the library
        e.preventDefault()
        e.stopImmediatePropagation()
        r.slider(e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1)
      }
      return
    }
    const k = e.key.toLowerCase()
    const r = rows.get(k)
    if (!r) return
    if (r.kind === 'toggle') {
      if (!e.repeat) r.toggle()
      return
    }
    if (held !== k) {
      letGo()
      held = k
      r.light(true)
    }
  }
  const up = (e) => {
    if (e.key.toLowerCase() === held || e.key === 'Meta') letGo()
  }
  const wheel = (e) => {
    if (!held || typing()) return
    const r = rows.get(held)
    if (!r || r.kind !== 'slider') return
    // the held key's dial has the wheel: not the panel's scroll, nor a stage that zooms with it
    e.preventDefault()
    e.stopPropagation()
    // a mouse wheel's notch is a step; a trackpad's run of small deltas, a step every 24 px
    acc += Math.abs(e.deltaY) >= 40 ? Math.sign(e.deltaY) * 24 : e.deltaY
    const n = Math.trunc(acc / 24)
    if (n) {
      acc -= n * 24
      r.slider(-n) // scrolling up raises it, as in DialKit
    }
  }
  const hidden = () => document.visibilityState === 'hidden' && letGo()
  window.addEventListener('keydown', down, true)
  window.addEventListener('keyup', up, true)
  window.addEventListener('wheel', wheel, { passive: false, capture: true })
  window.addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', hidden)
  return () => {
    window.removeEventListener('keydown', down, true)
    window.removeEventListener('keyup', up, true)
    window.removeEventListener('wheel', wheel, { capture: true })
    window.removeEventListener('blur', letGo)
    document.removeEventListener('visibilitychange', hidden)
    letGo()
  }
}

export function useShortcut(sc, handlers) {
  const k = keyOf(sc)
  const [lit, setLit] = useState(false)
  const h = useRef(handlers)
  h.current = handlers
  useEffect(() => {
    if (!k) return undefined
    if (TAKEN.has(k)) {
      console.warn(`The lab uses ${k.toUpperCase()} itself: this row gets no shortcut`)
      return undefined
    }
    const row = { kind: h.current.toggle ? 'toggle' : 'slider', slider: (n) => h.current.slider?.(n), toggle: () => h.current.toggle?.(), light: setLit }
    rows.set(k, row) // two rows with one key: the last one shown has it
    if (users++ === 0) stop = listen()
    return () => {
      if (rows.get(k) === row) rows.delete(k)
      if (--users === 0) {
        stop?.()
        stop = null
      }
    }
  }, [k])
  return lit
}
