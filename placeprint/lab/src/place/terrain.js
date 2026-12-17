// The ground: land height and, in the open sea, the depth of the sea floor, from the free AWS
// Terrain Tiles (Mapzen's Terrarium PNGs: height = R·256 + G + B/256 − 32768 metres). Tiles are
// stitched, then resampled onto the north-up square around the place and lightly smoothed (the raw
// data is ~30 m radar with speckle; contours drawn from it straight look like static).
//
// Lakes and some straits come out flat at the water line (the tiles carry no lake beds).
import { blur, fillHoles, stats } from '../fields/grid.js'
import { decodePNG } from './png.js'
import { getBytes, pool } from './net.js'
import { metresPerPx, pxNear, tilesFor, toLatLon } from './region.js'

const TILE = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`
export const TERRAIN_CREDIT = 'Terrain: Mapzen Terrain Tiles on AWS (SRTM, GMTED, ETOPO1, NED and others)'

// Fiji, either side of the date line, is the one place found where the tiles are wrong. Checked on
// 2026-12-10 against Open-Meteo's Copernicus 90 m heights and NOAA's ETOPO1:
//  · west of the meridian, zoom 8 and finer add land that isn't there, up to 620 m of it: in the
//    strait between Vanua Levu, Rabi and Taveuni at every one of those zooms, and over much of the
//    Koro Sea at zooms 8 and 9. It ends in a straight cliff down the meridian.
//  · east of it, zoom 10 and finer lose most of the land: the eastern half of Taveuni, Qamea,
//    Laucala, islands of the Lau group.
//  · zoom 7 comes from other sources and is right: it keeps all 23 small islands tested (missing at
//    most a point on a coast), where zoom 10 loses Qamea and Laucala whole. Zoom 9 has the heights
//    right where there is land.
// So in this box, land or sea and the sea floor come from zoom 7, and the heights on land from zoom 9
// (or coarser, if the reach asks for it). 39 other island places agree with the finer zooms.
const FIJI = { s: -19.5, n: -15.2, w: 178.6, e: 181.5 } // degrees; east of 180° runs on (181.5 = 178.5° W)
const SURE_Z = 7 // the finest zoom that is right there
const LAND_Z = 9 // the finest zoom whose heights on land are right there

function inFiji(region) {
  const c = region.lon < 0 ? region.lon + 360 : region.lon
  let s = Infinity
  let n = -Infinity
  let w = Infinity
  let e = -Infinity
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const p = toLatLon(region, a * region.half, b * region.half)
    const lon = c + ((((p.lon - region.lon) % 360) + 540) % 360) - 180 // unwrapped next to the centre
    s = Math.min(s, p.lat)
    n = Math.max(n, p.lat)
    w = Math.min(w, lon)
    e = Math.max(e, lon)
  }
  return s < FIJI.n && n > FIJI.s && w < FIJI.e && e > FIJI.w
}

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/** Fiji's ground: land or sea and the sea floor from the sure copy (softened past its pixels), the
 * heights on land from the fine one, eased in over the first 30 m up from the shore */
function mend(fine, sure, n, cell, lat) {
  const f = { n, m: n, data: fine }
  const c = { n, m: n, data: sure }
  fillHoles(f)
  fillHoles(c)
  const soft = blur(c, Math.max(0.7, 0.6 * (metresPerPx(SURE_Z, lat) / cell))).data
  const out = new Float32Array(n * n)
  for (let k = 0; k < out.length; k++) {
    const h = soft[k]
    out[k] = h > 0 && f.data[k] > 0 ? h + (f.data[k] - h) * ease(h / 30) : h
  }
  return out
}

const tileCache = new Map() // url → Promise<Float32Array(256*256)>
async function tileHeights(url) {
  if (!tileCache.has(url)) {
    const p = (async () => {
      const { bytes } = await getBytes(url)
      const img = await decodePNG(bytes)
      const out = new Float32Array(256 * 256)
      const d = img.data
      for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768
      return out
    })()
    tileCache.set(url, p)
    p.catch(() => tileCache.delete(url))
    if (tileCache.size > 400) tileCache.delete(tileCache.keys().next().value)
  }
  return tileCache.get(url)
}

/** a plan's tiles, stitched and resampled onto the region's n × n cells (bilinear; NaN where none) */
async function resample(region, n, { z, x0, y0, nx, ny, tiles }) {
  const W = nx * 256
  const H = ny * 256
  const mosaic = new Float32Array(W * H).fill(NaN)
  await pool(tiles, 6, async (t) => {
    let h
    try {
      h = await tileHeights(TILE(z, t.tx, t.ty))
    } catch {
      return // a missing tile stays a hole, filled from its neighbours later
    }
    for (let r = 0; r < 256; r++) mosaic.set(h.subarray(r * 256, r * 256 + 256), (t.y * 256 + r) * W + t.x * 256)
  })
  // cell centres → lat/lon → mosaic pixels
  const data = new Float32Array(n * n)
  for (let j = 0; j < n; j++) {
    const y = ((j + 0.5) / n * 2 - 1) * region.half
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n * 2 - 1) * region.half
      const ll = toLatLon(region, x, y)
      const [gx, gy] = pxNear(region, ll.lat, ll.lon, z)
      const mx = gx - x0 * 256 - 0.5
      const my = gy - y0 * 256 - 0.5
      const ix = Math.floor(mx)
      const iy = Math.floor(my)
      const tx = mx - ix
      const ty = my - iy
      const at = (a, b) => (a < 0 || b < 0 || a >= W || b >= H ? NaN : mosaic[b * W + a])
      const v00 = at(ix, iy)
      const v10 = at(ix + 1, iy)
      const v01 = at(ix, iy + 1)
      const v11 = at(ix + 1, iy + 1)
      let v = (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty
      if (!Number.isFinite(v)) v = [v00, v10, v01, v11].find(Number.isFinite) ?? NaN
      data[j * n + i] = v
    }
  }
  return data
}

/**
 * Heights over the region, n × n cells. { n, m, data, min, max, lo, hi, mid, z, seaZ (set where the
 * shape of the land came from a coarser zoom: Fiji), metres (per cell), sea (share of cells at or
 * below the water line) }
 */
export async function getTerrain(region, n = 768, { maxTiles } = {}) {
  const cell = (2 * region.half) / n
  const budget = { maxTiles: maxTiles || (n >= 512 ? 36 : 9) }
  let plan = tilesFor(region, cell, budget)
  let data
  let seaZ
  if (plan.z > SURE_Z && inFiji(region)) {
    if (plan.z > LAND_Z) plan = tilesFor(region, cell, { ...budget, maxZoom: LAND_Z })
    const surePlan = tilesFor(region, cell, { ...budget, maxZoom: SURE_Z })
    const [fine, sure] = await Promise.all([resample(region, n, plan), resample(region, n, surePlan)])
    data = mend(fine, sure, n, cell, region.lat)
    seaZ = SURE_Z
  } else data = await resample(region, n, plan)
  const { z } = plan
  const g = { n, m: n, data }
  fillHoles(g)
  // smooth at the scale of the source pixels (more when we're magnifying them)
  const ratio = metresPerPx(z, region.lat) / cell
  const smooth = blur(g, Math.max(0.7, 1.1 * ratio))
  // The tiles' coasts are often stair-stepped (a coarse land mask in one of the sources), and flat
  // ground anywhere (a city, a plain, a valley floor) is mostly the sensor's speckle and the roofs
  // and trees it saw: at a fine interval it draws hundreds of tiny loops. Near the water line, and
  // wherever the ground is flat at the scale of a few hundred metres (under about 2% of rise),
  // take the height from a much softer copy, so the coast is one smooth line and a plain shows its
  // real terraces and valleys; slopes keep their detail.
  const coarse = blur(smooth, Math.max(3, 180 / cell))
  const N = smooth.n
  const C = coarse.data
  for (let j = 0; j < smooth.m; j++) {
    const up = Math.max(0, j - 1) * N
    const down = Math.min(smooth.m - 1, j + 1) * N
    for (let i = 0; i < N; i++) {
      const k = j * N + i
      const h = smooth.data[k]
      const coast = 1 - ease((Math.abs(h) - 2) / 6)
      const gx = (C[j * N + Math.min(N - 1, i + 1)] - C[j * N + Math.max(0, i - 1)]) / (2 * cell)
      const gy = (C[down + i] - C[up + i]) / (2 * cell)
      const flat = 0.9 * (1 - ease((Math.hypot(gx, gy) * 100 - 2) / 6))
      const w = Math.max(coast, flat)
      if (w > 0) smooth.data[k] = h + (C[k] - h) * w
    }
  }
  const s = stats(smooth, [0.02, 0.5, 0.98])
  let sea = 0
  for (let i = 0; i < smooth.data.length; i++) if (smooth.data[i] <= 0.5) sea++
  return { ...smooth, min: s.min, max: s.max, lo: s.p[0], mid: s.p[1], hi: s.p[2], z, seaZ, metres: cell, sea: sea / smooth.data.length }
}

