// Finding a place by name (Open-Meteo's geocoder, from GeoNames) and naming a place you're standing
// in (BigDataCloud's free reverse geocoder, the one Current Rothko uses).
import { getJSON } from './net.js'

const placeFrom = (r) => ({
  name: r.name,
  admin: r.admin1 || '',
  country: r.country || '',
  lat: Math.round(r.latitude * 1e4) / 1e4,
  lon: Math.round(r.longitude * 1e4) / 1e4,
  tz: r.timezone || 'GMT',
})

/** "Paris, Texas" → places named Paris, the ones in Texas first */
export async function searchPlaces(query) {
  const [name, ...rest] = query.split(',').map((s) => s.trim())
  if (!name || name.length < 2) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`
  const r = await getJSON(url, { timeout: 10000 })
  const found = (r.results || []).map(placeFrom)
  const hint = rest.join(' ').toLowerCase()
  if (!hint) return found
  const score = (p) => (`${p.admin} ${p.country}`.toLowerCase().includes(hint) ? 1 : 0)
  return found.map((p, i) => ({ p, i, s: score(p) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.p)
}

/** the place at a point: its neighbourhood or town, region and country */
export async function nameOf(lat, lon) {
  const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
  const r = await getJSON(url, { timeout: 10000 })
  return {
    name: r.locality || r.city || r.principalSubdivision || 'Here',
    admin: r.principalSubdivision || '',
    country: r.countryName || '',
    lat: Math.round(lat * 1e4) / 1e4,
    lon: Math.round(lon * 1e4) / 1e4,
    tz: 'GMT',
  }
}

/** "Ushuaia · Tierra del Fuego, Argentina" */
export const placeLine = (p) => [p.name, [p.admin, p.country].filter((x) => x && x !== p.name).join(', ')].filter(Boolean).join(' · ')
