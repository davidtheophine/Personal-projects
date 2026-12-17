// From a moment (the design's snapshot) and the ground to the fields the shaders draw: the wind as a
// vector field and its stream function, temperature, cloud, chance of rain, gusts, and over the sea
// the currents (with their own stream function) and the waves. Plus the readings at the place, in
// words and numbers, for the legend.
import { fromPoints, stats } from './grid.js'
import { streamFunction } from './stream.js'
import { currentVector, windVector, WMO } from '../place/weather.js'
import { regionOf } from '../place/region.js'

export const FIELD = 128 // cells across the weather fields (they're smooth: the models are km-scale)

const cache = new Map()

export function buildFields(terrain, snap, place, reach) {
  const key = `${place.lat},${place.lon}|${reach}|${snap.at}|${snap.g}|${terrain.n}`
  if (cache.has(key)) return cache.get(key)
  const region = regionOf(place.lat, place.lon, reach)
  const n = FIELD
  const cell = (2 * region.half) / n
  const g = snap.g
  const A = snap.air
  const P = g * g

  // the wind: vectors at the points (m/s), smooth fields, the stream function
  const uP = new Array(P)
  const vP = new Array(P)
  for (let i = 0; i < P; i++) {
    const w = windVector((A.ws[i] ?? NaN) / 3.6, A.wd[i] ?? NaN)
    uP[i] = w.u
    vP[i] = w.v
  }
  const U = fromPoints(uP, g, n)
  const V = fromPoints(vP, g, n)
  const psi = streamFunction(U.data, V.data, n, cell)
  const T = fromPoints(A.t, g, n)
  const C = fromPoints(A.cc, g, n)
  const R = fromPoints(A.pp, g, n)
  const PR = fromPoints(A.pr, g, n)
  const GU = fromPoints(A.wg, g, n)

  // the sea: currents (they're given as where they flow to) and waves, only where it's sea
  let sea = null
  if (snap.sea && snap.sea.wh && snap.sea.wh.some((x) => x != null)) {
    const S = snap.sea
    const cu = new Array(P)
    const cv = new Array(P)
    for (let i = 0; i < P; i++) {
      const c = currentVector((S.cv[i] ?? NaN) / 3.6, S.cd[i] ?? NaN)
      cu[i] = c.u
      cv[i] = c.v
    }
    const CU = fromPoints(cu, g, n)
    const CV = fromPoints(cv, g, n)
    const WH = fromPoints(S.wh, g, n)
    const WP = fromPoints(S.wp, g, n)
    const ST = fromPoints(S.st, g, n)
    // the sea mask from the ground, at the weather fields' size
    const mask = new Uint8Array(n * n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const tx = Math.min(terrain.n - 1, Math.floor(((x + 0.5) / n) * terrain.n))
        const ty = Math.min(terrain.m - 1, Math.floor(((y + 0.5) / n) * terrain.m))
        mask[y * n + x] = terrain.data[ty * terrain.n + tx] <= 0.5 ? 1 : 0
      }
    const psiSea = streamFunction(CU.data, CV.data, n, cell, { mask })
    sea = { CU, CV, WH, WP, ST, psi: psiSea, mask }
  }

  // packed for the GPU: wind (u, v, ψ, gust), sky (temperature, cloud, chance of rain, rain), sea (u, v, ψ, waves)
  const wind = new Float32Array(n * n * 4)
  const sky = new Float32Array(n * n * 4)
  const water = new Float32Array(n * n * 4)
  for (let k = 0; k < n * n; k++) {
    wind[k * 4] = U.data[k]
    wind[k * 4 + 1] = V.data[k]
    wind[k * 4 + 2] = psi[k]
    wind[k * 4 + 3] = GU.data[k]
    sky[k * 4] = T.data[k]
    sky[k * 4 + 1] = C.data[k]
    sky[k * 4 + 2] = R.data[k]
    sky[k * 4 + 3] = PR.data[k]
    if (sea) {
      water[k * 4] = sea.CU.data[k]
      water[k * 4 + 1] = sea.CV.data[k]
      water[k * 4 + 2] = sea.psi[k]
      water[k * 4 + 3] = sea.mask[k] ? sea.WH.data[k] : 0
    }
  }

  // numbers for intervals, colour ranges and the words
  const speed = new Float32Array(n * n)
  let mu = 0
  let mv = 0
  for (let k = 0; k < n * n; k++) {
    speed[k] = Math.hypot(U.data[k], V.data[k])
    mu += U.data[k]
    mv += V.data[k]
  }
  mu /= n * n
  mv /= n * n
  const sp = stats({ n, m: n, data: speed })
  const ts = stats(T)
  const ps = stats({ n, m: n, data: psi }, [0.01, 0.5, 0.99])
  const c = Math.floor(n / 2) * n + Math.floor(n / 2)
  const centrePoint = Math.floor(g / 2) * g + Math.floor(g / 2)
  const readings = {
    temp: T.data[c],
    wind: speed[c] * 3.6,
    windFrom: (((Math.atan2(-U.data[c], -V.data[c]) * 180) / Math.PI) % 360 + 360) % 360,
    gust: GU.data[c],
    cloud: C.data[c],
    rainChance: R.data[c],
    rain: PR.data[c],
    pressure: A.pm[centrePoint] ?? A.pm.find((x) => x != null),
    weather: WMO[A.wc[centrePoint]] ?? WMO[A.wc.find((x) => x != null)] ?? '',
    code: A.wc[centrePoint] ?? A.wc.find((x) => x != null) ?? null,
  }
  if (sea) {
    let wh = 0
    let wp = 0
    let st = 0
    let cs = 0
    let ct = 0
    let cnt = 0
    for (let k = 0; k < n * n; k++)
      if (sea.mask[k]) {
        wh += sea.WH.data[k]
        wp += sea.WP.data[k]
        st += sea.ST.data[k]
        cs += Math.hypot(sea.CU.data[k], sea.CV.data[k])
        cnt++
      }
    if (cnt) {
      let cu = 0
      let cv = 0
      for (let k = 0; k < n * n; k++)
        if (sea.mask[k]) {
          cu += sea.CU.data[k]
          cv += sea.CV.data[k]
        }
      ct = (((Math.atan2(cu, cv) * 180) / Math.PI) % 360 + 360) % 360
      Object.assign(readings, { waves: wh / cnt, wavePeriod: wp / cnt, seaTemp: st / cnt, current: (cs / cnt) * 3.6, currentTo: ct })
    }
  }
  const out = {
    n,
    cell,
    wind,
    sky,
    water,
    hasSea: !!sea,
    seaShare: terrain.sea,
    windMean: Math.hypot(mu, mv),
    windDir: Math.atan2(mv, mu), // the way it blows (radians, from east)
    speed: { min: sp.min, max: sp.max, mid: sp.p[1] },
    temp: { min: ts.min, max: ts.max, mid: ts.p[1] },
    psi: { lo: ps.p[0], hi: ps.p[2] },
    psiSeaRange: sea ? (() => {
      const s = stats({ n, m: n, data: sea.psi.filter((_, k) => sea.mask[k]) }, [0.01, 0.99])
      return Math.max(1e-6, s.p[1] - s.p[0])
    })() : 0,
    readings,
  }
  cache.set(key, out)
  if (cache.size > 30) cache.delete(cache.keys().next().value)
  return out
}
