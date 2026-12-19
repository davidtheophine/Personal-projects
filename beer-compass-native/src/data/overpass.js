// Nearby bars from OpenStreetMap, via Overpass.
//
// Chosen over Google Places / Foursquare because it needs no API key, no billing account
// and no attribution shim — which for a prototype that may never leave one phone is the
// whole ballgame.
import { distanceMetres } from '../lib/geo.js'
import { FIXTURE_BARS, FIXTURE_ORIGIN } from './fixtures.js'

// Two mirrors: the main instance rate-limits, and a dead bar list is a dead prototype.
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

const AMENITIES = '^(bar|pub|biergarten)$'

function query({ lat, lon }, radius) {
  // `out center` is what gives ways (a pub occupying a building outline) a usable point.
  return `[out:json][timeout:25];
(
  node(around:${radius},${lat},${lon})["amenity"~"${AMENITIES}"];
  way(around:${radius},${lat},${lon})["amenity"~"${AMENITIES}"];
);
out center 80;`
}

function toBar(el, origin) {
  const tags = el.tags || {}
  if (!tags.name) return null // an unnamed pub is no use on a card
  const lat = el.lat ?? el.center?.lat
  const lon = el.lon ?? el.center?.lon
  if (typeof lat !== 'number' || typeof lon !== 'number') return null
  const point = { lat, lon }
  return {
    id: `${el.type?.[0] ?? 'n'}${el.id}`,
    name: tags.name,
    lat,
    lon,
    kind: tags.amenity,
    cuisine: tags.cuisine,
    patio: tags.outdoor_seating === 'yes' || tags.outdoor_seating === 'only',
    metres: distanceMetres(origin, point),
  }
}

/** Decorate and sort a bar list against a position. */
function rankBars(bars, origin, limit) {
  return bars
    .map((b) => ({ ...b, metres: distanceMetres(origin, b) }))
    .sort((a, b) => a.metres - b.metres)
    .slice(0, limit)
}

/** The offline list, ranked from wherever the user actually is. */
export function fixtureBars(origin = FIXTURE_ORIGIN, limit = 12) {
  return rankBars(FIXTURE_BARS, origin, limit)
}

/**
 * Live nearby bars. Never throws and never returns empty: on any failure it falls back to
 * the bundled fixtures so the compass always has something to point at.
 *
 * @returns {Promise<{ bars: Array, source: 'overpass' | 'fixtures' }>}
 */
export async function fetchNearbyBars(origin, { radius = 1500, limit = 12, signal } = {}) {
  const body = new URLSearchParams({ data: query(origin, radius) }).toString()

  for (const endpoint of ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        // Overpass answers 406 to a request with no User-Agent. React Native lets us set
        // one; browsers quietly drop the attempt and send their own, which is fine.
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'beer-compass-prototype/0.1',
        },
        body,
        signal,
      })
      if (!res.ok) continue
      const json = await res.json()
      const bars = (json.elements || [])
        .map((el) => toBar(el, origin))
        .filter(Boolean)
        .sort((a, b) => a.metres - b.metres)
        .slice(0, limit)
      if (bars.length) return { bars, source: 'overpass' }
    } catch {
      // try the next mirror, then the fixtures
    }
  }

  return { bars: fixtureBars(origin, limit), source: 'fixtures' }
}
