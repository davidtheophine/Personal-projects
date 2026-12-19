// Where the beer's surface sits, for any tilt, by VOLUME (not by a bounding box: a tilted bottle
// would look brim-full). The cavity is a surface of revolution, so the plane offset only depends
// on the angle ψ between the surface's up-normal and the bottle's axis. We solve it exactly per
// degree once (a disc-segment integral, bisected) and interpolate between degrees at runtime, so
// the level never steps (v1 cached whole degrees without interpolating, and it jumped).
//
// Convention: bottle space in mm, y up the axis. With up-normal n, a point p is in the beer when
// dot(p, n) < d.
import { innerRadius, profileOf } from '../profile.js'

const SLICES = 240

// Area of the part of a disc of radius R with x < c.
export function segmentArea(R, c) {
  if (c <= -R) return 0
  if (c >= R) return Math.PI * R * R
  return R * R * Math.acos(-c / R) + c * Math.sqrt(R * R - c * c)
}

// Cavity slices: [y, r] at slice centres, plus the slice height. Memoised per (kind, n): they
// are only ever read, and switching bottles on the phone shouldn't rebuild them.
const SLICE_MEMO = new Map()
export function cavitySlices(kind, n = SLICES) {
  const key = `${kind}:${n}`
  let sl = SLICE_MEMO.get(key)
  if (!sl) {
    sl = buildSlices(kind, n)
    SLICE_MEMO.set(key, sl)
  }
  return sl
}
function buildSlices(kind, n) {
  const p = profileOf(kind)
  const h = (p.cavityY1 - p.cavityY0) / n
  const ys = new Float64Array(n)
  const rs = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    ys[i] = p.cavityY0 + (i + 0.5) * h
    rs[i] = innerRadius(p, ys[i])
  }
  return { ys, rs, h, n }
}

// Volume below the plane dot(p, (sinψ, cosψ, 0)) = d.
export function volumeBelow(sl, psi, d) {
  const s = Math.sin(psi)
  const c = Math.cos(psi)
  let v = 0
  for (let i = 0; i < sl.n; i++) {
    const y = sl.ys[i]
    const R = sl.rs[i]
    if (R <= 0) continue
    if (Math.abs(s) < 1e-7) {
      // level surface: the slice is full below it, partly full where the plane cuts it
      const cut = c > 0 ? (d / c - (y - sl.h / 2)) / sl.h : ((y + sl.h / 2) - d / c) / sl.h
      v += Math.PI * R * R * Math.min(1, Math.max(0, cut))
    } else {
      v += segmentArea(R, (d - y * c) / s)
    }
  }
  return v * sl.h
}

export function totalVolume(sl) {
  let v = 0
  for (let i = 0; i < sl.n; i++) v += Math.PI * sl.rs[i] * sl.rs[i]
  return v * sl.h
}

function dRange(sl, psi) {
  const s = Math.sin(psi)
  const c = Math.cos(psi)
  let lo = Infinity
  let hi = -Infinity
  for (let i = 0; i < sl.n; i++) {
    const a = sl.ys[i] * c
    const b = sl.rs[i] * Math.abs(s)
    lo = Math.min(lo, a - b)
    hi = Math.max(hi, a + b)
  }
  return [lo - 0.5, hi + 0.5]
}

// Exact solve (bisection): the plane offset that holds `fill` of the cavity's volume.
export function solveOffset(sl, psi, fill, vTotal = totalVolume(sl)) {
  const target = Math.min(1, Math.max(0, fill)) * vTotal
  let [lo, hi] = dRange(sl, psi)
  for (let k = 0; k < 34; k++) {
    const mid = 0.5 * (lo + hi)
    if (volumeBelow(sl, psi, mid) < target) lo = mid
    else hi = mid
  }
  return 0.5 * (lo + hi)
}

// Built tables, per (kind, fill): a table takes ~100 ms to build in an interpreter (Hermes), so
// a bottle swap reuses one instead (FillTable.get). Tables are read-only once built.
const TABLE_MEMO = new Map()

export class FillTable {
  static get(kind, fill) {
    const key = `${kind}:${fill.toFixed(4)}`
    let t = TABLE_MEMO.get(key)
    if (!t) {
      t = new FillTable(kind, fill)
      TABLE_MEMO.set(key, t)
    }
    return t
  }

  constructor(kind, fill, steps = 181) {
    this.kind = kind
    this.fill = fill
    this.sl = cavitySlices(kind)
    this.vTotal = totalVolume(this.sl)
    this.steps = steps
    this.table = new Float64Array(steps)
    for (let i = 0; i < steps; i++) {
      this.table[i] = solveOffset(this.sl, (Math.PI * i) / (steps - 1), fill, this.vTotal)
    }
  }

  // Plane offset for up-normal n (bottle space, unit). Interpolated between whole degrees.
  offset(n) {
    const c = Math.max(-1, Math.min(1, n[1]))
    const psi = Math.acos(c)
    const f = (psi / Math.PI) * (this.steps - 1)
    const i = Math.min(this.steps - 2, Math.floor(f))
    const t = f - i
    return this.table[i] * (1 - t) + this.table[i + 1] * t
  }
}
