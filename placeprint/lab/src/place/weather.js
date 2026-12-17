// The air and the sea around a place, from Open-Meteo (free, no key; CC BY 4.0, credited on the
// prints): a grid of points over the square, hour by hour for the next 48 hours, plus the column
// of air straight above the place, from the ground to the jet stream. One request each.
//
// Open-Meteo counts every point of a grid as a call (600 a minute, 10,000 a day per visitor), so
// grids stay small: the models are 1.5–25 km across anyway.
import { getJSON } from './net.js'
import { gridPoints } from './region.js'

export const WEATHER_CREDIT = 'Weather: Open-Meteo.com (CC BY 4.0)'
export const HOURS = 49 // now and the next 48

// short names in the snapshot → Open-Meteo's
export const AIR = { t: 'temperature_2m', ws: 'wind_speed_10m', wd: 'wind_direction_10m', wg: 'wind_gusts_10m', cc: 'cloud_cover', pp: 'precipitation_probability', pr: 'precipitation', pm: 'pressure_msl', wc: 'weather_code' }
export const SEA = { wh: 'wave_height', wd: 'wave_direction', wp: 'wave_period', sh: 'swell_wave_height', cv: 'ocean_current_velocity', cd: 'ocean_current_direction', st: 'sea_surface_temperature', sl: 'sea_level_height_msl' }
export const LEVELS = [1000, 950, 900, 850, 800, 700, 600, 500, 400, 300, 250, 200, 150]
export const COLUMN = { t: 'temperature', rh: 'relative_humidity', cc: 'cloud_cover', ws: 'wind_speed', wd: 'wind_direction', z: 'geopotential_height' }

const coords = (pts) => `latitude=${pts.map((p) => p.lat.toFixed(4)).join(',')}&longitude=${pts.map((p) => p.lon.toFixed(4)).join(',')}`
const asList = (r) => (Array.isArray(r) ? r : [r])

/** hourly series for many points → { hours: [unix s], vars: { key: Float32Array(hours × points) } } (hour-major) */
function collect(list, names, count) {
  const first = list.find((x) => x && x.hourly && x.hourly.time)
  if (!first) throw new Error('no hourly data came back')
  const hours = first.hourly.time.slice(0, HOURS)
  const H = hours.length
  const vars = {}
  for (const [k, name] of Object.entries(names)) {
    const a = new Float32Array(H * count).fill(NaN)
    list.forEach((r, p) => {
      const s = r && r.hourly && r.hourly[name]
      if (!s) return
      for (let h = 0; h < H; h++) a[h * count + p] = s[h] == null ? NaN : s[h]
    })
    vars[k] = a
  }
  return { hours, vars }
}

/** the air over the region: a g × g grid (rows south to north) */
export async function getAir(region, g) {
  const pts = gridPoints(region, g)
  const url = `https://api.open-meteo.com/v1/forecast?${coords(pts)}&hourly=${Object.values(AIR).join(',')}&forecast_hours=${HOURS}&timeformat=unixtime&timezone=GMT&wind_speed_unit=kmh`
  const list = asList(await getJSON(url))
  return { g, ...collect(list, AIR, pts.length) }
}

/** the sea over the region, only at the grid points that are sea (by the terrain), others empty */
export async function getSea(region, g, isSea) {
  const pts = gridPoints(region, g)
  const idx = pts.map((_, i) => i).filter((i) => isSea(i))
  if (!idx.length) return null
  const url = `https://marine-api.open-meteo.com/v1/marine?${coords(idx.map((i) => pts[i]))}&hourly=${Object.values(SEA).join(',')}&forecast_hours=${HOURS}&timeformat=unixtime&timezone=GMT`
  const list = asList(await getJSON(url))
  const got = collect(list, SEA, idx.length)
  // spread back onto the full grid (land stays NaN)
  const H = got.hours.length
  const vars = {}
  for (const [k, a] of Object.entries(got.vars)) {
    const full = new Float32Array(H * pts.length).fill(NaN)
    for (let h = 0; h < H; h++) idx.forEach((p, q) => (full[h * pts.length + p] = a[h * idx.length + q]))
    vars[k] = full
  }
  return { g, hours: got.hours, vars, points: idx.length }
}

/** the column of air above the place: each pressure level's wind, temperature, humidity, cloud and real height */
export async function getColumn(lat, lon) {
  const names = []
  for (const lv of LEVELS) for (const v of Object.values(COLUMN)) names.push(`${v}_${lv}hPa`)
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=${names.join(',')}&forecast_hours=${HOURS}&timeformat=unixtime&timezone=GMT&wind_speed_unit=kmh`
  const r = await getJSON(url)
  const hours = r.hourly.time.slice(0, HOURS)
  const vars = {}
  for (const [k, v] of Object.entries(COLUMN)) {
    const a = new Float32Array(hours.length * LEVELS.length).fill(NaN)
    LEVELS.forEach((lv, li) => {
      const s = r.hourly[`${v}_${lv}hPa`] || []
      for (let h = 0; h < hours.length; h++) a[h * LEVELS.length + li] = s[h] == null ? NaN : s[h]
    })
    vars[k] = a
  }
  return { hours, levels: LEVELS, vars, ground: r.elevation }
}

// --- the meteorological conventions, in one place ---
/** wind "from" direction (° from north) and speed → the way it blows: { u east, v north } in the speed's units */
export const windVector = (speed, fromDeg) => {
  const a = (fromDeg * Math.PI) / 180
  return { u: -speed * Math.sin(a), v: -speed * Math.cos(a) }
}
/** ocean currents are given as the direction they flow TOWARDS */
export const currentVector = (speed, towardsDeg) => {
  const a = (towardsDeg * Math.PI) / 180
  return { u: speed * Math.sin(a), v: speed * Math.cos(a) }
}

// WMO weather codes, in words for the legend and the label
export const WMO = {
  0: 'clear',
  1: 'mostly clear',
  2: 'partly cloudy',
  3: 'overcast',
  45: 'fog',
  48: 'freezing fog',
  51: 'light drizzle',
  53: 'drizzle',
  55: 'heavy drizzle',
  56: 'freezing drizzle',
  57: 'freezing drizzle',
  61: 'light rain',
  63: 'rain',
  65: 'heavy rain',
  66: 'freezing rain',
  67: 'freezing rain',
  71: 'light snow',
  73: 'snow',
  75: 'heavy snow',
  77: 'snow grains',
  80: 'showers',
  81: 'showers',
  82: 'violent showers',
  85: 'snow showers',
  86: 'heavy snow showers',
  95: 'thunderstorm',
  96: 'thunderstorm with hail',
  99: 'thunderstorm with hail',
}
