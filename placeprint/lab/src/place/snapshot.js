// A moment at a place: everything the prints are made from. Fetching (the air, the sea, the column
// above) happens here, once per place and reach, for the next 48 hours; the design then carries a
// compact copy of just the hour it shows (a few KB), so a saved print keeps its moment. The ground
// is re-fetched from tiles (cached) whenever it's needed, since it doesn't change.
import { getTerrain } from './terrain.js'
import { getAir, getColumn, getSea, HOURS } from './weather.js'
import { regionOf, reachOf, toLatLon } from './region.js'
import { idbGet, idbSet } from './idb.js'

const FRESH = 45 * 60 * 1000 // a fetch of "now" is good for 45 minutes
const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null)
const r0 = (v) => (Number.isFinite(v) ? Math.round(v) : null)
const ROUND = { t: r1, ws: r1, wd: r0, wg: r1, cc: r0, pp: r0, pr: r1, pm: r1, wc: r0, wh: r1, wp: r1, sh: r1, cv: r1, cd: r0, st: r1, sl: r1, rh: r0, z: r0 }

export const placeKey = (place, reach) => `${place.lat.toFixed(4)},${place.lon.toFixed(4)}|${reach}`

// --- the ground ---
const terrains = new Map() // key|n → Promise<terrain>
const GROUND_V = 4 // bump when the ground's making changes (its cached copies are then left behind)
export function terrainFor(place, reach, n = 768) {
  const key = `g${GROUND_V}|${placeKey(place, reach)}|${n}`
  if (!terrains.has(key)) {
    const p = (async () => {
      const hit = await idbGet('terrain', key)
      if (hit && hit.data && hit.data.length === n * n) return hit
      const t = await getTerrain(regionOf(place.lat, place.lon, reach), n)
      idbSet('terrain', key, t)
      return t
    })()
    terrains.set(key, p)
    p.catch(() => terrains.delete(key))
    if (terrains.size > 40) terrains.delete(terrains.keys().next().value)
  }
  return terrains.get(key)
}

// --- the air, the sea and the column, for 48 hours ---
const moments = new Map()
/** → { place, reach, fetchedAt, air, sea, col } (full hourly series) */
export async function momentsFor(place, reach, { fresh = false, onStatus } = {}) {
  const key = placeKey(place, reach)
  const now = Date.now()
  const mem = moments.get(key)
  if (mem && !fresh && now - mem.fetchedAt < FRESH) return mem
  if (!fresh) {
    const hit = await idbGet('moments', key)
    if (hit && now - hit.fetchedAt < FRESH) {
      moments.set(key, hit)
      return hit
    }
  }
  const region = regionOf(place.lat, place.lon, reach)
  const g = reachOf(reach).grid
  onStatus && onStatus('Fetching the wind, rain and cloud…')
  const groundP = terrainFor(place, reach, 128).catch(() => null)
  const [air, col] = await Promise.all([getAir(region, g), getColumn(place.lat, place.lon)])
  let sea = null
  const ground = await groundP
  if (ground && ground.sea > 0.01) {
    onStatus && onStatus('Fetching the waves and currents…')
    const isSea = (i) => {
      const x = (i % g) / Math.max(1, g - 1)
      const y = Math.floor(i / g) / Math.max(1, g - 1)
      const cx = Math.min(ground.n - 1, Math.floor(x * ground.n))
      const cy = Math.min(ground.m - 1, Math.floor(y * ground.m))
      return ground.data[cy * ground.n + cx] <= 0.5
    }
    try {
      sea = await getSea(region, g, isSea)
    } catch {
      sea = null // the sea is extra: a print still works without it
    }
  }
  const out = { place, reach, fetchedAt: now, air, sea, col }
  moments.set(key, out)
  idbSet('moments', key, out)
  return out
}

/** the compact snapshot of one hour (k = 0 is the hour the data was fetched in) */
export function snapAt(m, k = 0) {
  const H = m.air.hours.length
  const h = Math.max(0, Math.min(H - 1, k))
  const g = m.air.g
  const P = g * g
  const pick = (vars, count, hi) => {
    const out = {}
    for (const [key, a] of Object.entries(vars)) out[key] = Array.from(a.subarray(hi * count, hi * count + count), ROUND[key] || r1)
    return out
  }
  const snap = { v: 1, base: m.air.hours[0], at: m.air.hours[h], hour: h, g, air: pick(m.air.vars, P, h), sea: null, col: null }
  if (m.sea) {
    const hs = Math.min(m.sea.hours.length - 1, h)
    snap.sea = pick(m.sea.vars, P, hs)
  }
  if (m.col) {
    const L = m.col.levels.length
    const hc = Math.min(m.col.hours.length - 1, h)
    snap.col = { lv: m.col.levels, ...pick(m.col.vars, L, hc), ground: r0(m.col.ground) }
  }
  return snap
}

export const hoursAvailable = () => HOURS - 1

/** where a grid point of a snapshot is on the ground */
export const snapPoint = (place, reach, g, i) => {
  const region = regionOf(place.lat, place.lon, reach)
  const x = g === 1 ? 0 : ((i % g) / (g - 1) * 2 - 1) * region.half
  const y = g === 1 ? 0 : (Math.floor(i / g) / (g - 1) * 2 - 1) * region.half
  return toLatLon(region, x, y)
}
