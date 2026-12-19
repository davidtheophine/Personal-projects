// A tiny mutable store for the live settings. The GL loop reads `values` every frame (no React
// re-render involved); the panel writes through `set` and subscribes for its readouts.
import { CONTROLS } from '../config.js'

const DERIVE_KEYS = CONTROLS.filter((c) => c.derive).map((c) => c.key)

export function createParams(defaults) {
  const values = { ...defaults }
  const listeners = new Set()
  let version = 0
  let deriveVersion = 0

  const notify = (key) => {
    version++
    if (key === '*' || DERIVE_KEYS.includes(key)) deriveVersion++
    for (const fn of listeners) fn(key)
  }

  return {
    values,
    defaults,
    get version() {
      return version
    },
    // bumps only when a setting that reshapes the terrain or its shadows changes
    get deriveVersion() {
      return deriveVersion
    },
    set(key, value) {
      if (values[key] === value) return
      values[key] = value
      notify(key)
    },
    // apply a preset (or any partial set) on top of the defaults
    apply(partial, { fromDefaults = true } = {}) {
      if (fromDefaults) Object.assign(values, defaults)
      Object.assign(values, partial)
      notify('*')
    },
    reset() {
      Object.assign(values, defaults)
      notify('*')
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    // the values that differ from the defaults, for pasting back into config.js
    diff() {
      const out = {}
      for (const k of Object.keys(values)) if (values[k] !== defaults[k]) out[k] = values[k]
      return out
    },
  }
}
