// The data, checked against the world. Runs in Node on the lab's own modules, fetching the real
// terrain tiles and Open-Meteo (a few MB of tiles and six small elevation calls, about 230 points:
// Open-Meteo counts each point as a call, 600 a minute).
//
//   npm run data-check        (or: node scripts/data-check.mjs)
//
// It checks that the ground matches Open-Meteo's elevation (a different source, Copernicus 90 m) on
// a grid of points in six places, so a flipped or shifted grid can't pass, and that no land is lost
// or made up (Fiji, where the tiles are wrong, twice: see terrain.js); the wind and current
// conventions; that stream lines run along the wind and crowd where it's faster; that the line
// intervals and the layers' cuts stay sensible; the date line (Taveuni, which it crosses); and the
// high latitudes, up to the poles, where the tiles stop.
import { getTerrain } from '../src/place/terrain.js'
import { MAX_LAT, regionOf, tilesFor, toLatLon } from '../src/place/region.js'
import { currentVector, windVector } from '../src/place/weather.js'
import { streamFunction } from '../src/fields/stream.js'
import { nice } from '../src/fields/grid.js'

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN
}
const sd = (a) => {
  const m = a.reduce((x, y) => x + y, 0) / a.length
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length)
}
const pearson = (a, b) => {
  const ma = a.reduce((x, y) => x + y, 0) / a.length
  const mb = b.reduce((x, y) => x + y, 0) / b.length
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return num / Math.sqrt(da * db || 1)
}
const N = 128
const at = (t, i, j) => t.data[j * t.n + i] // row j runs south to north
const cellMetres = (region, i) => ((i + 0.5) / N * 2 - 1) * region.half

// --- 1. the ground matches another source, the right way round ---
const PLACES = {
  // name: [lat, lon, reach, points across]
  Vancouver: [49.2827, -123.1207, 'city', 5],
  Everest: [27.9881, 86.925, 'city', 5],
  Ushuaia: [-54.8019, -68.303, 'city', 5],
  Tromsø: [69.6492, 18.9553, 'city', 5],
  Taveuni: [-16.8, 179.99, 'city', 9], // the 180th meridian runs across the island
  Levuka: [-17.68, 178.83, 'region', 7], // Ovalau, by the Koro Sea, where zoom 8 makes up land
}
const elevation = async (cells) => {
  const url = `https://api.open-meteo.com/v1/elevation?latitude=${cells.map((c) => c.lat.toFixed(5)).join(',')}&longitude=${cells.map((c) => c.lon.toFixed(5)).join(',')}`
  for (let tries = 0; ; tries++) {
    const j = await (await fetch(url)).json()
    if (j.elevation) return j.elevation
    if (tries) throw new Error(`Open-Meteo elevation: ${j.reason || 'no answer'}`)
    console.log(`     (Open-Meteo says "${j.reason}": waiting a minute)`)
    await new Promise((ok) => setTimeout(ok, 61000))
  }
}
const terrains = {}
for (const [name, [lat, lon, reach, across]] of Object.entries(PLACES)) {
  const region = regionOf(lat, lon, reach)
  const t = await getTerrain(region, N)
  terrains[name] = { t, region }
  const cells = []
  const fs = Array.from({ length: across }, (_, k) => 0.1 + (0.8 * k) / (across - 1))
  for (const fj of fs)
    for (const fi of fs) {
      const i = Math.round(fi * (N - 1))
      const j = Math.round(fj * (N - 1))
      cells.push({ i, j, ...toLatLon(region, cellMetres(region, i), cellMetres(region, j)) })
    }
  const theirs = await elevation(cells)
  // land the tiles lost: theirs stands well above the water, ours is sea (one point may be a coast)
  const theirLand = cells.map((c, k) => [at(t, c.i, c.j), theirs[k]]).filter(([, b]) => b > 20)
  const lost = theirLand.filter(([a]) => !(a > 0)).length
  check(lost <= Math.max(1, 0.1 * theirLand.length), `${name}: no land is missing (${lost} of ${theirLand.length} of Open-Meteo's land points are sea in ours)`)
  // and land they made up: theirs is the sea (exactly 0 there), ours stands well above it
  const theirSea = cells.map((c, k) => [at(t, c.i, c.j), theirs[k]]).filter(([, b]) => b === 0)
  const madeUp = theirSea.filter(([a]) => a > 20).length
  check(madeUp <= Math.max(1, 0.1 * theirSea.length), `${name}: no land is made up (${madeUp} of ${theirSea.length} of Open-Meteo's sea points are land in ours)`)
  // the heights, on land only: their sea is 0, ours is the sea floor where the tiles have it
  const pairs = cells.map((c, k) => [at(t, c.i, c.j), theirs[k]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && a > 1 && b > 1)
  const ours = pairs.map((p) => p[0])
  const ref = pairs.map((p) => p[1])
  const diff = median(pairs.map(([a, b]) => Math.abs(a - b)))
  const spread = ref.length > 2 ? sd(ref) : 0
  const allowed = 25 + 0.15 * spread
  if (pairs.length < 4) {
    check(false, `${name}: too few land points to compare (${pairs.length})`)
    continue
  }
  const corr = spread > 40 ? pearson(ours, ref) : 1
  check(diff <= allowed, `${name}: the ground is within ${Math.round(diff)} m of Open-Meteo's (median of ${pairs.length} points, allowed ${Math.round(allowed)})`)
  if (spread > 40) check(corr > 0.9, `${name}: and rises and falls in the same places (correlation ${corr.toFixed(3)}), so north is up and east is right`)
}

// --- 2. the conventions ---
const near = (a, b) => Math.abs(a - b) < 1e-9
let w = windVector(10, 0)
check(near(w.u, 0) && near(w.v, -10), 'a wind from the north blows south')
w = windVector(10, 90)
check(near(w.u, -10) && near(w.v, 0), 'a wind from the east blows west')
w = windVector(10, 270)
check(near(w.u, 10) && near(w.v, 0), 'a wind from the west blows east')
const c = currentVector(1, 90)
check(near(c.u, 1) && near(c.v, 0), 'a current given as 90° flows east (currents say where they go)')

// --- 3. stream lines run along the wind, and crowd where it's faster ---
// |cos| between ∇ψ and the wind → how far the lines turn from the wind, in degrees
const deg = (c) => ((Math.asin(Math.min(1, c)) * 180) / Math.PI).toFixed(2)
function alongness(u, v, n, cell) {
  const psi = streamFunction(u, v, n, cell)
  let worst = 0
  let ratio = 0
  let k = 0
  for (let y = 2; y < n - 2; y++)
    for (let x = 2; x < n - 2; x++) {
      const i = y * n + x
      const gx = (psi[i + 1] - psi[i - 1]) / (2 * cell)
      const gy = (psi[i + n] - psi[i - n]) / (2 * cell)
      const g = Math.hypot(gx, gy)
      const s = Math.hypot(u[i], v[i])
      if (s < 1e-6 || g < 1e-9) continue
      worst = Math.max(worst, Math.abs(gx * u[i] + gy * v[i]) / (g * s)) // |cos| between ∇ψ and the wind: 0 when the lines run along it
      ratio += g / s // |∇ψ| is the speed: lines closer where faster
      k++
    }
  return { worst, ratio: ratio / k }
}
{
  const n = 40
  const cell = 2000
  const u = new Float32Array(n * n)
  const v = new Float32Array(n * n)
  const sw = windVector(12, 225)
  u.fill(sw.u)
  v.fill(sw.v)
  let a = alongness(u, v, n, cell)
  check(a.worst < 0.02, `a steady south-westerly: the lines run along it (worst misalignment ${deg(a.worst)}°)`)
  check(Math.abs(a.ratio - 1) < 0.02, `and their spacing says its speed (|∇ψ| / speed = ${a.ratio.toFixed(3)})`)
  // a whirl: solid rotation about the centre; its lines are circles
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const k = y * n + x
      const dx = (x - (n - 1) / 2) * cell
      const dy = (y - (n - 1) / 2) * cell
      u[k] = -dy * 2e-4
      v[k] = dx * 2e-4
    }
  a = alongness(u, v, n, cell)
  check(a.worst < 0.05 && Math.abs(a.ratio - 1) < 0.05, `a whirl: the lines go round with it (worst misalignment ${deg(a.worst)}°), closer where faster (|∇ψ| / speed = ${a.ratio.toFixed(3)})`)
}

// --- 4. intervals stay sensible ---
for (const [name, { t }] of Object.entries(terrains)) {
  const range = Math.max(4, t.hi - t.lo)
  const interval = nice(Math.max(0.5, range / 90))
  const lines = range / interval
  check(interval >= 0.5 && lines <= 140, `${name}: Contour's interval is ${interval} m (${Math.round(lines)} lines over ${Math.round(range)} m)`)
}

// --- 5. the date line ---
{
  const { t, region } = terrains.Taveuni
  const west = toLatLon(region, -region.half, 0)
  const east = toLatLon(region, region.half, 0)
  check(west.lon > 179 && east.lon < -179, `the square wraps the date line (west edge ${west.lon.toFixed(3)}°, east edge ${east.lon.toFixed(3)}°)`)
  const plan = tilesFor(region, (2 * region.half) / N, { maxTiles: 9 })
  const xs = new Set(plan.tiles.map((x) => x.tx))
  const last = 2 ** plan.z - 1
  check(xs.has(0) && xs.has(last), `its tiles come from both ends of the map (columns ${[...xs].sort((a, b) => a - b).join(', ')} at zoom ${plan.z}; drawn from zoom ${t.z}${t.seaZ ? `, with the land's shape and the sea floor from zoom ${t.seaZ}: the tiles are wrong around here` : ''})`)
  check(t.data.every(Number.isFinite), 'no holes in the ground across it')
  // the column where the meridian crosses (0.01° east of the centre): is the ground continuous there?
  const RAD = Math.PI / 180
  const xMeridian = (180 - region.lon) * RAD * 6371008.8 * Math.cos(region.lat * RAD)
  const cross = Math.round((xMeridian / (2 * region.half) + 0.5) * N)
  // On the rows where the island stands (on either side), the step across the meridian should look
  // like the steps beside it: a cut, a lost half or a misplaced tile shows as a cliff there.
  const rows = Array.from({ length: N }, (_, j) => j).filter((j) => at(t, cross - 1, j) > 5 || at(t, cross, j) > 5)
  const step = (i) => median(rows.map((j) => Math.abs(at(t, i + 1, j) - at(t, i, j))))
  const seam = step(cross - 1)
  const beside = median([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map((d) => step(cross - 1 + d)))
  check(rows.length > 10 && seam <= 1.6 * beside + 2, `the ground runs on across the meridian (a step of ${seam.toFixed(1)} m there, ${beside.toFixed(1)} m beside it, over ${rows.length} rows of island)`)
  let landW = 0
  let landE = 0
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) if (at(t, i, j) > 50) i < cross ? landW++ : landE++
  check(landW > 50 && landE > 50, `Taveuni stands on both sides of it (${landW} and ${landE} cells above 50 m)`)
}

// --- 6. the high latitudes and the poles ---
{
  const { region } = terrains.Tromsø
  const a = toLatLon(region, region.half, region.half)
  const b = toLatLon(region, -region.half, region.half)
  const kmAcross = (a.lon - b.lon) * (Math.PI / 180) * 6371.0088 * Math.cos(a.lat * (Math.PI / 180))
  check(Math.abs(kmAcross - 30) < 0.5, `at 69.6° N the square is still 30 km across (${kmAcross.toFixed(2)} km at its north edge)`)
  for (const lat of [84.9, 88, -89.5]) {
    let t = null
    let err = null
    try {
      t = await getTerrain(regionOf(lat, 20, 'city'), 64)
    } catch (e) {
      err = e
    }
    check(!err && t && t.data.every(Number.isFinite), `at ${lat}° the ground still draws (tiles stop at ±${MAX_LAT.toFixed(2)}°)${err ? `: ${err.message}` : ''}`)
  }
}

console.log(`\n${fails ? `${fails} failed` : 'all passed'}`)
process.exit(fails ? 1 : 0)
