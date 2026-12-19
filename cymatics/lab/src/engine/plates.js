// Plates for the app: mode sets come from a worker the first time a (model, ν, N) is needed, then
// every plate with those modes (any size, thickness or drive) builds instantly.
import { adoptModeSet, hasModeSet, makePlate, modeSet, modeSetFor } from './plate.js'

// two workers: discs (seconds of work: projecting Bessel modes onto the square basis) and the rest,
// so a disc never holds up a square plate
const workers = {}
let nextId = 1
const pending = new Map()
const inflight = new Map()

function getWorker(model) {
  const lane = model === 'circle' ? 'circle' : 'main'
  if (!workers[lane]) {
    const w = new Worker(new URL('./modes-worker.js', import.meta.url), { type: 'module' })
    w.onmessage = (e) => {
      const { id, modes, error } = e.data
      const p = pending.get(id)
      pending.delete(id)
      if (error) p?.reject(new Error(error))
      else p?.resolve(modes)
    }
    workers[lane] = w
  }
  return workers[lane]
}

function ensureSet({ model, nu, N }) {
  if (hasModeSet(model, nu, N)) return Promise.resolve()
  // a sheet's modes are plane waves: listing them takes a millisecond, so no worker
  if (model.startsWith('sheet:')) {
    modeSet(model, nu, N)
    return Promise.resolve()
  }
  const key = `${model}:${nu}:${N}`
  if (!inflight.has(key)) {
    const id = nextId++
    const job = new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
      .then((modes) => {
        adoptModeSet(model, nu, N, modes)
        inflight.delete(key)
      })
      .catch((err) => {
        inflight.delete(key)
        throw err
      })
    inflight.set(key, job)
    getWorker(model).postMessage({ id, model, nu, N })
  }
  return inflight.get(key)
}

/** A plate for a spec (plate.js PLATE_DEFAULTS), its modes computed off the main thread if new. */
export async function getPlate(spec) {
  await ensureSet(modeSetFor(spec))
  return makePlate(spec)
}

/** Warm the worker up with the mode sets a list of specs will need. */
export function prefetchPlates(specs) {
  return Promise.all(specs.map((s) => ensureSet(modeSetFor(s)).catch(() => {})))
}
