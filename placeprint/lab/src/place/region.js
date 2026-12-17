// The patch of ground around a place: a square, north up, measured in metres from the place.
// x runs east, y runs north. Every field (height, wind, rain…) is a grid over this square, so the
// treatments can mix them freely. Conversions to latitude/longitude and to web-map tiles live here,
// including the date line (longitudes wrap) and the poles (tiles stop at ±85.05°).

export const EARTH = 6371008.8 // mean radius, m
const RAD = Math.PI / 180
export const MAX_LAT = 85.05112878

// how far around the place each reach goes: half the side of the square, in metres
export const REACHES = {
  walk: { label: 'Walk', km: 3, grid: 4 },
  city: { label: 'City', km: 15, grid: 6 },
  region: { label: 'Region', km: 60, grid: 8 },
  sky: { label: 'Sky', km: 250, grid: 10 },
}
export const reachOf = (key) => REACHES[key] || REACHES.city

export const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180

/** the square around a place: { lat, lon, half (m) } */
export function regionOf(lat, lon, reachKey) {
  return { lat, lon, half: reachOf(reachKey).km * 1000 }
}

/** metres east/north of the centre → { lat, lon } (a local flat-earth step, exact enough at 250 km) */
export function toLatLon(region, x, y) {
  const lat = region.lat + (y / EARTH) / RAD
  const c = Math.max(0.01, Math.cos(lat * RAD))
  return { lat: Math.max(-89.9, Math.min(89.9, lat)), lon: wrapLon(region.lon + (x / (EARTH * c)) / RAD) }
}

/** field uv (0..1 across the square, v up = north) → metres from the centre */
export const uvToMetres = (region, u, v) => [(u * 2 - 1) * region.half, (v * 2 - 1) * region.half]

// --- web-map tiles (Web Mercator, 256 px) ---
export const tileSpanPx = (z) => 256 * 2 ** z
/** lat/lon → global pixel at zoom z (x wraps; y clamps at ±85.05°) */
export function lonLatToPx(lon, lat, z) {
  const n = tileSpanPx(z)
  const la = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * RAD
  const x = ((wrapLon(lon) + 180) / 360) * n
  const y = ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n
  return [x, y]
}
/** metres on the ground per tile pixel at zoom z and latitude lat */
export const metresPerPx = (z, lat) => (2 * Math.PI * EARTH * Math.cos(Math.max(-MAX_LAT, Math.min(MAX_LAT, lat)) * RAD)) / tileSpanPx(z)

/**
 * The tiles that cover the square, at the zoom that gives about `metresWanted` per pixel without
 * fetching more than `maxTiles`. → { z, x0, y0, nx, ny, tiles: [{ x, y, tx, ty }] } where (x, y) is
 * the tile's place in the mosaic and tx wraps round the date line.
 */
export function tilesFor(region, metresWanted, { maxZoom = 13, minZoom = 1, maxTiles = 30 } = {}) {
  const lat = region.lat
  let z = maxZoom
  while (z > minZoom && metresPerPx(z, lat) < metresWanted * 0.55) z--
  for (; z >= minZoom; z--) {
    const span = boundsPx(region, z)
    const nx = Math.floor(span.x1 / 256) - Math.floor(span.x0 / 256) + 1
    const ny = Math.floor(span.y1 / 256) - Math.floor(span.y0 / 256) + 1
    if (nx * ny <= maxTiles || z === minZoom) {
      const x0 = Math.floor(span.x0 / 256)
      const y0 = Math.floor(span.y0 / 256)
      const count = 2 ** z
      const tiles = []
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const ty = y0 + j
          if (ty < 0 || ty >= count) continue
          tiles.push({ x: i, y: j, tx: (((x0 + i) % count) + count) % count, ty })
        }
      return { z, x0, y0, nx, ny, tiles }
    }
  }
  throw new Error('no zoom fits')
}

/** the square's extent in global pixels at zoom z (unwrapped: x may run past the date line) */
function boundsPx(region, z) {
  const n = tileSpanPx(z)
  const [cx] = lonLatToPx(region.lon, region.lat, z)
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i <= 8; i++) {
      const m = toLatLon(region, (i / 4 - 1) * region.half, (j / 4 - 1) * region.half)
      let [x, y] = lonLatToPx(m.lon, m.lat, z)
      if (x - cx > n / 2) x -= n // keep the patch in one piece across the date line
      if (cx - x > n / 2) x += n
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  return { x0, x1, y0, y1 }
}

/** global pixel of a ground point, unwrapped next to the centre (for sampling a mosaic) */
export function pxNear(region, lat, lon, z) {
  const n = tileSpanPx(z)
  const [cx] = lonLatToPx(region.lon, region.lat, z)
  let [x, y] = lonLatToPx(lon, lat, z)
  if (x - cx > n / 2) x -= n
  if (cx - x > n / 2) x += n
  return [x, y]
}

/** points for a weather grid: g × g over the square, rows from south to north */
export function gridPoints(region, g) {
  const pts = []
  for (let j = 0; j < g; j++)
    for (let i = 0; i < g; i++) {
      const x = g === 1 ? 0 : (i / (g - 1) * 2 - 1) * region.half
      const y = g === 1 ? 0 : (j / (g - 1) * 2 - 1) * region.half
      pts.push(toLatLon(region, x, y))
    }
  return pts
}

/** compass words for a bearing (degrees from north) */
export function compass(deg) {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
  return names[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]
}

/** 49.2827, -123.1207 → 49°16′58″N 123°07′15″W */
export function dms(lat, lon) {
  const one = (v, pos, neg) => {
    const a = Math.abs(v)
    let d = Math.floor(a)
    let m = Math.floor((a - d) * 60)
    let s = Math.round(((a - d) * 60 - m) * 60)
    if (s === 60) {
      s = 0
      m += 1
    }
    if (m === 60) {
      m = 0
      d += 1
    }
    return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″${v >= 0 ? pos : neg}`
  }
  return `${one(lat, 'N', 'S')} ${one(lon, 'E', 'W')}`
}
