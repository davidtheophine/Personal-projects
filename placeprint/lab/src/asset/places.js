// The example places: each template's own, and the ones the Sheet shows a look on. Their weather is
// baked into public/examples/<id>-<reach>.json (scripts/bake-examples.mjs), so the templates, the
// Sheet and the thumbnails draw at once without asking Open-Meteo for anything; the ground comes
// from the tiles (cached).
export const PLACES = {
  ushuaia: { name: 'Ushuaia', admin: 'Tierra del Fuego', country: 'Argentina', lat: -54.8019, lon: -68.303, tz: 'America/Argentina/Ushuaia' },
  fuji: { name: 'Mount Fuji', admin: 'Shizuoka', country: 'Japan', lat: 35.3606, lon: 138.7274, tz: 'Asia/Tokyo' },
  vancouver: { name: 'Vancouver', admin: 'British Columbia', country: 'Canada', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver' },
  canyon: { name: 'Grand Canyon', admin: 'Arizona', country: 'United States', lat: 36.0998, lon: -112.1124, tz: 'America/Phoenix' },
  tokyo: { name: 'Tokyo', admin: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
  toronto: { name: 'Toronto', admin: 'Ontario', country: 'Canada', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' },
  merzouga: { name: 'Merzouga', admin: 'Drâa-Tafilalet', country: 'Morocco', lat: 31.1, lon: -4.0, tz: 'Africa/Casablanca' },
  azores: { name: 'Ponta Delgada', admin: 'Azores', country: 'Portugal', lat: 37.7412, lon: -25.6756, tz: 'Atlantic/Azores' },
  tromso: { name: 'Tromsø', admin: 'Troms', country: 'Norway', lat: 69.6492, lon: 18.9553, tz: 'Europe/Oslo' },
  suva: { name: 'Suva', admin: 'Central', country: 'Fiji', lat: -18.1416, lon: 178.4419, tz: 'Pacific/Fiji' },
  everest: { name: 'Mount Everest', admin: 'Khumbu', country: 'Nepal', lat: 27.9881, lon: 86.925, tz: 'Asia/Kathmandu' },
}

// what's baked: every place at City; a few at the other reaches the templates and Sheets use
export const BAKED = {
  city: Object.keys(PLACES),
  region: ['fuji', 'everest', 'vancouver', 'azores', 'canyon', 'tromso', 'ushuaia'],
  sky: ['vancouver', 'tokyo', 'tromso', 'suva', 'azores', 'merzouga'],
  walk: ['vancouver', 'tokyo', 'canyon', 'everest', 'suva', 'toronto'],
}

export const exampleId = (id, reach) => `${id}-${reach}`
export const idOfPlace = (p) => Object.keys(PLACES).find((k) => Math.abs(PLACES[k].lat - p.lat) < 1e-3 && Math.abs(PLACES[k].lon - p.lon) < 1e-3) || null

const loaded = new Map()
/** the baked example (place, reach, snap), or null */
export function example(id, reach) {
  const key = exampleId(id, reach)
  if (!loaded.has(key)) {
    const p = fetch(`/examples/${key}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    loaded.set(key, p)
  }
  return loaded.get(key)
}

/** six other places for the Sheet, baked at this reach (or City), never the one in the middle */
export function sheetPlaces(reach, place) {
  const here = place ? idOfPlace(place) : null
  const list = (BAKED[reach] || BAKED.city).filter((id) => id !== here)
  const more = BAKED.city.filter((id) => id !== here && !list.includes(id))
  return [...list, ...more].slice(0, 6).map((id) => ({ id, reach: (BAKED[reach] || []).includes(id) ? reach : 'city' }))
}
