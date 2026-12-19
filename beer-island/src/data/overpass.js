// Nearby bars from OpenStreetMap, via Overpass. Plain JS (no React, no Expo), so Node can run
// it too. overpass.test.mjs covers parseOverpass and the network path (through an injected
// fetch); only a live run proves the servers themselves.
//
// Chosen over Google Places / Foursquare because it needs no API key, no billing account and
// no attribution shim beyond "© OpenStreetMap contributors".
import { LIMIT, rankBars } from './nearby.js'

// Two independent instances: the main one rate-limits, and a dead bar list is a dead prototype.
// (overpass.kumi.systems is now a CNAME of overpass.private.coffee, one server, so listing both
// would only add a wasted request. On 2026-12-03 the main instance was answering 502 or timing
// out and that server was answering "dispatcher not running": the fixtures cover days like that.)
export const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

// Overpass answers 406 to a request with no User-Agent (and, seen 2026-12-03, to curl's
// default one), so native and Node send this one.
// Browsers won't let a page set User-Agent (and the attempt can force a CORS preflight), so the
// web build leaves it out and the browser's own goes instead.
export const USER_AGENT = 'beer-island-prototype/2.0 (+https://www.openstreetmap.org/copyright)'

export const TIMEOUT_MS = 3200 // per endpoint: a healthy Overpass answers in ~1 s; a sick one must not hold the island
// A server that hasn't answered by then gets company: the next mirror starts alongside it, and
// the first good answer wins. (2026-12-10: the main one hung for 8 s while the mirror answered
// in 0.5 s; asking in turn spent 3.2 s of the island's search on the dead one.)
export const HEDGE_MS = 1200
export const DEADLINE_MS = 5500 // for the whole call, so hung mirrors cannot stall the island (fixtures follow)
export const RADII = [1500, 5000] // metres: a walk first; wider only if that found nothing
export const CACHE_MAX_AGE_MS = 15 * 60 * 1000
const CACHE_SIZE = 24
const STALE_WITHIN_M = 1000 // a failed fetch may reuse a cached answer from this close by
const DEDUPE_M = 75 // the same name this close is one place (a pub's node and its building)

// Drinking places are amenity=bar|pub|biergarten. Breweries are tagged craft=brewery, not
// amenity, so they get their own clause. Cafés are one regex away: '^(bar|pub|biergarten|cafe)$'
// (and add 'cafe' to KINDS below).
export const AMENITY_RE = '^(bar|pub|biergarten)$'
const KINDS = new Set(['bar', 'pub', 'biergarten'])

const IS_BROWSER = typeof document !== 'undefined' && typeof navigator !== 'undefined'

/** The Overpass QL for named drinking places within `radius` metres of `origin`. */
export function buildQuery({ lat, lon }, radius = RADII[0]) {
  const around = `(around:${Math.round(radius)},${lat.toFixed(6)},${lon.toFixed(6)})`
  // `out center` is what gives ways (a pub drawn as its building outline) a usable point.
  return `[out:json][timeout:${Math.ceil(TIMEOUT_MS / 1000)}];
(
  node${around}["amenity"~"${AMENITY_RE}"]["name"];
  way${around}["amenity"~"${AMENITY_RE}"]["name"];
  node${around}["craft"="brewery"]["name"];
  way${around}["craft"="brewery"]["name"];
);
out center;`
}

function kindOf(tags) {
  if (KINDS.has(tags.amenity)) return tags.amenity
  if (tags.craft === 'brewery') return 'brewery'
  return null
}

/** One Overpass element as a place { id, name, lat, lon, kind }, or null if it can't be shown. */
function toPlace(el) {
  if (!el || (el.type !== 'node' && el.type !== 'way' && el.type !== 'relation')) return null
  const tags = el.tags || {}
  const name = typeof tags.name === 'string' ? tags.name.trim() : ''
  if (!name) return null // an unnamed pub is no use in the island
  const kind = kindOf(tags)
  if (!kind) return null
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return { id: `${el.type[0]}${el.id}`, name, lat, lon, kind }
}

// "The Fox & Fiddle" and "Fox and Fiddle" are one name. Only spaces and punctuation are folded,
// so names in any script survive intact.
const normName = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[\s!-/:-@[-`{-~’‘“”–—]+/g, ' ')
    .trim()
    .replace(/^the /, '')

// Cheap metres between two nearby points (equirectangular): enough for a 75 m test.
function nearM(a, b) {
  const kx = 111320 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180))
  return Math.hypot((a.lat - b.lat) * 110540, (a.lon - b.lon) * kx)
}

/**
 * Every usable place in an Overpass response, deduplicated (unranked). A brewpub is often a
 * POI node AND a building way, or a craft=brewery AND an amenity=pub: keep one, preferring a
 * drinking amenity over a brewery and a node over a way.
 */
export function placesFromOverpass(json) {
  const elements = Array.isArray(json?.elements) ? json.elements : []
  const places = elements.map(toPlace).filter(Boolean)
  const rank = (p) => (p.kind === 'brewery' ? 2 : 0) + (p.id[0] === 'n' ? 0 : 1)
  places.sort((a, b) => rank(a) - rank(b))
  const kept = []
  for (const p of places) {
    const key = normName(p.name)
    if (!kept.some((k) => normName(k.name) === key && nearM(k, p) < DEDUPE_M)) kept.push(p)
  }
  return kept
}

/**
 * Pure: an Overpass JSON response as the app's bars, nearest `limit` to `origin`:
 * [{ id, name, lat, lon, distance, bearing, kind }], unnamed places dropped.
 */
export function parseOverpass(json, origin, { limit = LIMIT } = {}) {
  return rankBars(placesFromOverpass(json), origin, limit)
}

// ---------------------------------------------------------------------------------------------
// The network, with a per-endpoint timeout and an in-memory last-good cache
// ---------------------------------------------------------------------------------------------

const cache = new Map() // key -> { at, origin, places }
const cacheKey = ({ lat, lon }) => `${lat.toFixed(3)},${lon.toFixed(3)}` // ~110 m cells

function remember(origin, places, at) {
  const key = cacheKey(origin)
  cache.delete(key)
  cache.set(key, { at, origin, places })
  while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
}

function closestCached(origin, withinM) {
  let best = null
  for (const entry of cache.values()) {
    const d = nearM(entry.origin, origin)
    if (d <= withinM && (!best || d < best.d)) best = { d, entry }
  }
  return best?.entry ?? null
}

/** Forget every cached answer (tests, or a manual refresh). */
export function clearOverpassCache() {
  cache.clear()
}

const abortError = () => Object.assign(new Error('Aborted'), { name: 'AbortError' })

// The useful line of an error body. Overpass reports errors as an HTML page even for
// [out:json] ("<strong>Error</strong>: runtime error: ..."), or as an XML <remark>; anything
// else gets its tags stripped.
function gist(text) {
  if (typeof text !== 'string' || !text) return ''
  const m = text.match(/Error\s*<\/strong>\s*:\s*([\s\S]*?)<\/p>/i) ?? text.match(/<remark>\s*([\s\S]*?)\s*<\/remark>/i)
  const s = (m?.[1] ?? text.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()
  return s ? `: ${s.slice(0, 140)}` : ''
}

async function postQuery(endpoint, query, { signal, timeoutMs, fetchImpl }) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener?.('abort', onAbort)
  try {
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Accept: 'application/json',
    }
    if (!IS_BROWSER) headers['User-Agent'] = USER_AGENT
    // URLSearchParams.toString() is incomplete on some React Native versions: encode by hand.
    const body = `data=${encodeURIComponent(query)}`
    const res = await fetchImpl(endpoint, { method: 'POST', headers, body, signal: ctrl.signal })
    const text = await res.text()
    if (!res.ok) throw new Error(`HTTP ${res.status}${gist(text)}`)
    let json
    try {
      json = JSON.parse(text)
    } catch {
      throw new Error(`not JSON${gist(text)}`)
    }
    // A busy server can answer 200 with a "runtime error" remark and no elements.
    if (typeof json?.remark === 'string' && /error|timed out|out of memory/i.test(json.remark)) {
      throw new Error(json.remark.slice(0, 120))
    }
    if (!Array.isArray(json?.elements)) throw new Error('no elements')
    return json
  } catch (err) {
    if (signal?.aborted) throw abortError()
    if (ctrl.signal.aborted) throw new Error(`timed out after ${timeoutMs} ms`)
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener?.('abort', onAbort)
  }
}

const host = (endpoint) => endpoint.replace(/^https?:\/\/([^/]+).*$/, '$1')

// One query to the endpoints in turn, each starting as soon as the one before has failed or
// has been quiet for `hedgeMs`; the first good answer wins and the rest are cancelled. Resolves
// null when every one failed (their reasons are pushed onto `errors`).
function firstAnswer(endpoints, query, { signal, timeoutMs, hedgeMs, deadline, deadlineMs, fetchImpl, errors }) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const ctrls = []
    let next = 0
    let pending = 0
    let done = false
    let hedge = null
    const finish = (settle, value) => {
      if (done) return
      done = true
      clearTimeout(hedge)
      signal?.removeEventListener?.('abort', onAbort)
      for (const c of ctrls) c.abort()
      settle(value)
    }
    const onAbort = () => finish(reject, abortError())
    signal?.addEventListener?.('abort', onAbort)
    const launch = () => {
      clearTimeout(hedge)
      if (done) return
      const left = deadline - Date.now()
      if (next < endpoints.length && left < 250) {
        errors.push(`out of time after ${deadlineMs} ms`)
        next = endpoints.length
      }
      if (next >= endpoints.length) {
        if (!pending) finish(resolve, null)
        return
      }
      const endpoint = endpoints[next++]
      const ctrl = new AbortController()
      ctrls.push(ctrl)
      pending++
      postQuery(endpoint, query, { signal: ctrl.signal, timeoutMs: Math.min(timeoutMs, left), fetchImpl }).then(
        (json) => finish(resolve, json),
        (err) => {
          pending--
          if (done) return
          errors.push(`${host(endpoint)}: ${err?.message ?? err}`)
          launch()
        },
      )
      if (next < endpoints.length) hedge = setTimeout(launch, hedgeMs)
    }
    launch()
  })
}

/**
 * Live nearby bars, nearest first.
 *
 *   source 'overpass'  a fresh answer (possibly [] if there's genuinely nothing within 5 km)
 *   source 'cache'     a recent answer for this spot, or, when every endpoint failed, the last
 *                      good answer from within 1 km
 *
 * Throws when every endpoint failed (or `deadlineMs` ran out) and nothing is cached: the caller
 * falls back to fixtures. Throws with name 'AbortError' when `signal` aborts.
 *
 * @returns {Promise<{ bars: Array, source: 'overpass' | 'cache' }>}
 */
export async function fetchNearbyBars(
  origin,
  {
    signal,
    limit = LIMIT,
    radii = RADII,
    endpoints = ENDPOINTS,
    timeoutMs = TIMEOUT_MS,
    hedgeMs = HEDGE_MS,
    deadlineMs = DEADLINE_MS,
    maxAgeMs = CACHE_MAX_AGE_MS,
    fetch: fetchImpl = globalThis.fetch,
    now = Date.now,
  } = {},
) {
  const fresh = cache.get(cacheKey(origin))
  if (fresh && now() - fresh.at < maxAgeMs) {
    return { bars: rankBars(fresh.places, origin, limit), source: 'cache' }
  }

  const deadline = Date.now() + deadlineMs
  const errors = []
  for (const radius of radii) {
    const query = buildQuery(origin, radius)
    const json = await firstAnswer(endpoints, query, { signal, timeoutMs, hedgeMs, deadline, deadlineMs, fetchImpl, errors })
    if (!json) break // every mirror failed: don't hammer them with the wider radius too
    const places = placesFromOverpass(json)
    if (places.length || radius === radii[radii.length - 1]) {
      remember(origin, places, now())
      return { bars: rankBars(places, origin, limit), source: 'overpass' }
    }
    // an empty answer is a real answer: widen the circle
  }

  const stale = closestCached(origin, STALE_WITHIN_M)
  if (stale) return { bars: rankBars(stale.places, origin, limit), source: 'cache' }
  throw new Error(`Overpass unavailable (${errors.join('; ')})`)
}
