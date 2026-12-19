// The beer's surface, moved by forces (never set): a lagging bulk plane plus standing waves.
//
// Bottle space, mm, y up the axis. Gravity and accelerations come in as m/s².
//
//   bulk   the mean surface is a plane whose up-normal chases the APPARENT gravity at the beer's
//          centroid (real gravity, minus the phone's own acceleration, plus the needle's
//          centrifugal and angular-acceleration forces). It follows through a damped
//          oscillator whose frequency is a real bottle's first slosh mode, ω² = g·k·tanh(k·h)
//          with k = π / footprint length and h the mean depth. Its offset comes from the
//          exact volume table, so the beer never gains or loses volume.
//   waves  8 standing-wave modes over the surface footprint, cos(nπu)·cos(mπw). Each is a damped
//          oscillator driven toward the least-squares fit of the residual field the bulk plane
//          can't express (the needle's centrifugal and Euler forces vary along the bottle), and
//          kicked when the bulk changes direction sharply, so swings send waves end to end.
//          Modes have zero mean, so they never change the volume. Stepped exactly (oscStep).
//   foam   agitation (wave energy) makes foam, in units of ~6.5 mm of head. Gentle motion
//          barely adds any; keep swinging and it keeps building, past a proper head to far too
//          much (FOAM_MAX fills the neck); still, it collapses over ~8 s, slower while it's
//          still being stirred.
import { FillTable, cavitySlices, segmentArea, solveOffset, totalVolume } from './fillTable.js'
import { clamp, cross, dot, norm, oscStep } from './rng.js'
import { profileOf } from '../profile.js'

export const MODES = [
  [2, 0],
  [3, 0],
  [4, 0],
  [1, 1],
  [0, 2],
  [2, 1],
  [5, 0],
  [1, 2],
]
const K = MODES.length
const G0 = 9.81
const MAX_LEAN = (48 * Math.PI) / 180
export const FOAM_MAX = 5
// Foam follows how much the bottle is being moved ("stir"): how fast it turns, how hard the
// phone is shaken, and the waves it makes. Holding still, or a slow turn while walking, makes
// none; keep swinging and it keeps building.
const FOAM_FROM = 0.2 // stir below this makes no foam
const FOAM_GROW = 2.2 // per second, per unit of stir above FOAM_FROM, at foamRate 1
const FOAM_TAU = 8 // seconds: how fast it settles once the bottle is still
export function stirOf(omegaZ, accel, agit) {
  const a = Math.hypot(accel[0], accel[1], accel[2])
  return Math.abs(omegaZ) / 4 + a / 9 + 2 * agit
}
const COS_LEAN = Math.cos(MAX_LEAN)
const SIN_LEAN = Math.sin(MAX_LEAN)

// Sample points over the footprint for the least-squares fit (u along e1, w along e2).
const GRID = []
for (const u of [0.07, 0.22, 0.37, 0.5, 0.63, 0.78, 0.93]) for (const w of [0.15, 0.5, 0.85]) GRID.push([u, w])

function solve(M, b, n) {
  // Gaussian elimination with partial pivoting, in place.
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[p * n + c])) p = r
    if (p !== c) {
      for (let k = 0; k < n; k++) [M[c * n + k], M[p * n + k]] = [M[p * n + k], M[c * n + k]]
      ;[b[c], b[p]] = [b[p], b[c]]
    }
    const piv = M[c * n + c] || 1e-12
    for (let r = c + 1; r < n; r++) {
      const f = M[r * n + c] / piv
      if (!f) continue
      for (let k = c; k < n; k++) M[r * n + k] -= f * M[c * n + k]
      b[r] -= f * b[c]
    }
  }
  const x = new Float64Array(n)
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < n; k++) s -= M[r * n + k] * x[k]
    x[r] = s / (M[r * n + r] || 1e-12)
  }
  return x
}

export class Slosh {
  constructor({ kind = 'longneck', fill = 0.72, rng = Math.random } = {}) {
    this.rng = rng
    this.n = [0, 1, 0]
    this.nv = [0, 0, 0]
    this.e1 = [1, 0, 0]
    this.e2 = [0, 0, 1]
    this.d = 0
    this.foot = [0, 1, 0, 1]
    this.a = new Float64Array(K)
    this.av = new Float64Array(K)
    this.target = new Float64Array(K)
    this.omegaK = new Float64Array(K)
    this.ripple = 0
    this.foam = 0
    this.fizzBoost = 0
    this.agitation = 0
    this.meanDepth = 20
    this.centroid = [0, 60, 0]
    this.pivotY = 118
    this.L = 60
    this.prevRate = [0, 0]
    this.prevAn = 0
    this.gN = G0
    this.lively = 1
    this.damping = 0.09
    this.foamRate = 0.5
    this.setGeometry(kind, fill)
  }

  setGeometry(kind, fill) {
    if (kind === this.kind && Math.abs(fill - this.fill) < 1e-4) return
    this.kind = kind
    this.fill = fill
    this.table = FillTable.get(kind, fill)
    this.profile = profileOf(kind)
    this.sl = cavitySlices(kind, 200)
    this.slLive = null
    this.liveKey = null
    if (this.fillLive != null) this.setLiveFill(this.fillLive) // mid-pour: the new bottle's slices
    this.updatePlane()
  }

  // A fill level that's changing (a pour): the plane is solved directly from coarse slices each
  // frame instead of read from the table, which holds one level. null hands back to the table.
  setLiveFill(f) {
    if (f == null) {
      this.fillLive = null
      return
    }
    if (!this.slLive) {
      this.slLive = cavitySlices(this.kind, 72)
      this.vLive = totalVolume(this.slLive)
    }
    this.fillLive = clamp(f, 0.004, 0.98)
  }

  offsetFor(n) {
    if (this.fillLive == null) return this.table.offset(n)
    const c = clamp(n[1], -1, 1)
    // the level moves a little per frame: reuse the solve until it or the tilt has moved
    const key = this.liveKey
    if (key && Math.abs(key[0] - c) < 0.003 && Math.abs(key[1] - this.fillLive) < 0.0015) return key[2]
    const d = solveOffset(this.slLive, Math.acos(c), this.fillLive, this.vLive)
    this.liveKey = [c, this.fillLive, d]
    return d
  }

  // Jump to rest with the surface level under `up` (bottle space).
  reset(up = [0, 1, 0]) {
    norm(up, this.n)
    this.nv = [0, 0, 0]
    this.a.fill(0)
    this.av.fill(0)
    this.foam = 0
    this.ripple = 0
    this.fizzBoost = 0
    this.agitation = 0
    this.updatePlane(true)
  }

  // Plane offset, a stable in-plane basis, the footprint's extents, centroid and mean depth.
  updatePlane(fresh = false) {
    const n = this.n
    this.d = this.offsetFor(n)
    // e1 runs along the bottle (toward the neck) in the surface plane; near upright, where that
    // direction is undefined, carry the previous e1 along instead (no flips, no pops).
    const ax = [-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]]
    const sinPsi = Math.sqrt(Math.max(0, 1 - n[1] * n[1]))
    const prev = this.e1
    const tr = [prev[0] - dot(prev, n) * n[0], prev[1] - dot(prev, n) * n[1], prev[2] - dot(prev, n) * n[2]]
    const trLen = Math.hypot(tr[0], tr[1], tr[2])
    let e1
    if (fresh || trLen < 1e-3) {
      e1 = sinPsi > 1e-3 ? norm(ax) : norm(Math.abs(n[0]) < 0.9 ? cross([0, 0, 1], n) : cross([1, 0, 0], n))
    } else {
      const t = norm(tr)
      const w = clamp((sinPsi - 0.08) / 0.22, 0, 1)
      const axn = sinPsi > 1e-3 ? norm(ax) : t
      e1 = norm([t[0] + (axn[0] - t[0]) * w, t[1] + (axn[1] - t[1]) * w, t[2] + (axn[2] - t[2]) * w])
    }
    // re-orthogonalise against n
    const k = dot(e1, n)
    this.e1 = norm([e1[0] - k * n[0], e1[1] - k * n[1], e1[2] - k * n[2]])
    this.e2 = norm(cross(n, this.e1))

    // Footprint: where the plane cuts each slice's disc.
    const sl = this.sl
    const hs = Math.hypot(n[0], n[2])
    let s0 = Infinity
    let s1 = -Infinity
    let t0 = Infinity
    let t1 = -Infinity
    let vol = 0
    let cx = 0
    let cy = 0
    let cz = 0
    let area = 0
    const ux = hs > 1e-6 ? n[0] / hs : 1
    const uz = hs > 1e-6 ? n[2] / hs : 0
    for (let i = 0; i < sl.n; i++) {
      const y = sl.ys[i]
      const R = sl.rs[i]
      if (R <= 0) continue
      if (hs < 1e-5) {
        // level surface: full discs below it
        if (y * n[1] < this.d) {
          const A = Math.PI * R * R
          vol += A
          cy += A * y
        }
        continue
      }
      const dist = (this.d - n[1] * y) / hs
      const A = segmentArea(R, dist)
      if (A > 0) {
        const c = Math.abs(dist) < R ? (-(2 / 3) * Math.pow(R * R - dist * dist, 1.5)) / A : 0
        vol += A
        cx += A * ux * c
        cy += A * y
        cz += A * uz * c
      }
      if (Math.abs(dist) < R) {
        const hl = Math.sqrt(R * R - dist * dist)
        area += (2 * hl * sl.h) / hs
        for (const sg of [-1, 1]) {
          const px = ux * dist + sg * hl * -uz
          const pz = uz * dist + sg * hl * ux
          const P = [px, y, pz]
          const s = dot(P, this.e1)
          const t = dot(P, this.e2)
          if (s < s0) s0 = s
          if (s > s1) s1 = s
          if (t < t0) t0 = t
          if (t > t1) t1 = t
        }
      }
    }
    // Near level, a tilted plane only crosses a slice or two, so its measured footprint is
    // unreliable: blend toward the disc at the surface height (exact when level).
    const ys = Math.abs(n[1]) > 1e-3 ? this.d / n[1] : this.centroid[1]
    const R = Math.max(2, this.radiusAt(ys))
    const sc = this.e1[1] * ys
    const tc = this.e2[1] * ys
    const lvl = [sc - R, 2 * R, tc - R, 2 * R]
    let gen = [s0, s1 - s0, t0, t1 - t0]
    if (!Number.isFinite(s0) || !Number.isFinite(t0) || gen[1] < 2 || gen[3] < 2) gen = lvl
    const w = clamp((hs - 0.08) / 0.14, 0, 1)
    const wb = w * w * (3 - 2 * w)
    const foot = [0, 1, 2, 3].map((i) => lvl[i] + (gen[i] - lvl[i]) * wb)
    if (hs < 1e-5) area = Math.PI * R * R
    else area = area * wb + Math.PI * R * R * (1 - wb)
    if (vol > 0) this.centroid = [cx / vol, cy / vol, cz / vol]
    vol *= sl.h
    this.foot = [foot[0], Math.max(2, foot[1]), foot[2], Math.max(2, foot[3])]
    this.meanDepth = clamp(vol / Math.max(area, 1), 2, 200)
  }

  radiusAt(y) {
    const sl = this.sl
    const f = (y - sl.ys[0]) / sl.h
    const i = clamp(Math.round(f), 0, sl.n - 1)
    return sl.rs[i]
  }

  // Apparent gravity (m/s², bottle space) at a point p (mm).
  geff(p, inp) {
    const rx = (p[0] - 0) * 0.001
    const ry = (p[1] - this.pivotY) * 0.001
    const w = inp.omegaZ
    const al = inp.alphaZ
    const g = inp.gravity
    const a = inp.accel
    return [
      g[0] + w * w * rx + al * ry - a[0],
      g[1] + w * w * ry - al * rx - a[1],
      g[2] - a[2],
    ]
  }

  // One step. input: { gravity: [m/s²] bottle space, accel: phone linear accel (m/s², bottle
  // space), omegaZ, alphaZ: the bottle's angular velocity/acceleration about z (rad/s, rad/s²) }
  step(dt, input) {
    const n = this.n
    const ge = this.geff(this.centroid, input)
    const gN = Math.hypot(ge[0], ge[1], ge[2])
    this.gN = gN
    if (gN > 0.4) {
      const tgt = [-ge[0] / gN, -ge[1] / gN, -ge[2] / gN]
      // frequency from the footprint length in the direction the surface needs to tilt
      const dev = [tgt[0] - n[0], tgt[1] - n[1], tgt[2] - n[2]]
      const dl = Math.hypot(dev[0], dev[1], dev[2])
      if (dl > 1e-4) {
        const w = Math.abs(dot(dev, this.e1)) / dl
        this.L = this.foot[3] + (this.foot[1] - this.foot[3]) * w
      }
      const kk = Math.PI / Math.max(0.004, this.L * 0.001)
      const h = this.meanDepth * 0.001
      const om = this.lively * Math.sqrt(gN * kk * Math.tanh(kk * h))
      for (let i = 0; i < 3; i++) {
        const r = oscStep(n[i], this.nv[i], tgt[i], om, this.damping, dt)
        n[i] = r[0]
        this.nv[i] = r[1]
      }
      norm(n, n)
      const vn = dot(this.nv, n)
      for (let i = 0; i < 3; i++) this.nv[i] -= vn * n[i]
      // never lean more than MAX_LEAN from true gravity's up: a real surface can't overturn here
      const g0 = input.gravity
      const gl = Math.hypot(g0[0], g0[1], g0[2])
      if (gl > 0.5) {
        const up = [-g0[0] / gl, -g0[1] / gl, -g0[2] / gl]
        const c = dot(n, up)
        if (c < COS_LEAN) {
          // pull n back onto the cone around `up`
          const perp = [n[0] - c * up[0], n[1] - c * up[1], n[2] - c * up[2]]
          const pl = Math.hypot(perp[0], perp[1], perp[2]) || 1
          for (let i = 0; i < 3; i++) n[i] = up[i] * COS_LEAN + (perp[i] / pl) * SIN_LEAN
          for (let i = 0; i < 3; i++) this.nv[i] *= 0.5
        }
      }
    }
    this.updatePlane()

    // Residual field over the footprint → least-squares mode targets.
    const [s0, sL, t0, tL] = this.foot
    const M = new Float64Array(K * K)
    const b = new Float64Array(K)
    const gc = this.geff(this.centroid, input)
    for (const [u, w] of GRID) {
      const s = s0 + u * sL
      const t = t0 + w * tL
      const p = [
        n[0] * this.d + this.e1[0] * s + this.e2[0] * t,
        n[1] * this.d + this.e1[1] * s + this.e2[1] * t,
        n[2] * this.d + this.e1[2] * s + this.e2[2] * t,
      ]
      const gp = this.geff(p, input)
      const r = [gp[0] - gc[0], gp[1] - gc[1], gp[2] - gc[2]]
      // equilibrium slope = tangential apparent gravity / normal gravity (dimensionless)
      const Ss = dot(r, this.e1) / Math.max(gN, 1)
      const St = dot(r, this.e2) / Math.max(gN, 1)
      const ds = new Float64Array(K)
      const dt2 = new Float64Array(K)
      for (let k = 0; k < K; k++) {
        const [mn, mm] = MODES[k]
        ds[k] = ((-mn * Math.PI) / sL) * Math.sin(mn * Math.PI * u) * Math.cos(mm * Math.PI * w)
        dt2[k] = Math.cos(mn * Math.PI * u) * ((-mm * Math.PI) / tL) * Math.sin(mm * Math.PI * w)
      }
      for (let j = 0; j < K; j++) {
        b[j] += ds[j] * Ss + dt2[j] * St
        for (let k = 0; k < K; k++) M[j * K + k] += ds[j] * ds[k] + dt2[j] * dt2[k]
      }
    }
    let tr = 0
    for (let k = 0; k < K; k++) tr += M[k * K + k]
    const lam = 1e-3 * (tr / K) + 1e-9
    for (let k = 0; k < K; k++) M[k * K + k] += lam
    const A = solve(M, b, K)

    // Mode dynamics, plus kicks when the bulk changes direction.
    const rate = [dot(this.nv, this.e1), dot(this.nv, this.e2)]
    const dRs = rate[0] - this.prevRate[0]
    const dRt = rate[1] - this.prevRate[1]
    this.prevRate = rate
    const an = dot(input.accel, n)
    const dAn = an - this.prevAn
    this.prevAn = an
    const hM = this.meanDepth * 0.001
    const cap = 0.2 * Math.min(sL, tL, this.meanDepth * 2.2)
    let E = 0
    for (let k = 0; k < K; k++) {
      const [mn, mm] = MODES[k]
      const kap = Math.PI * Math.hypot(mn / (sL * 0.001), mm / (tL * 0.001))
      const om = this.lively * Math.sqrt(Math.max(gN, 0.5) * kap * Math.tanh(kap * hM))
      this.omegaK[k] = om
      const zeta = Math.min(0.9, this.damping * (1 + 0.3 * k))
      this.target[k] = clamp(A[k], -cap, cap)
      const kick = (x) => clamp(x, -70, 70)
      if (k === 1) this.av[k] += kick(0.19 * dRs * sL)
      if (k === 0) this.av[k] += kick(0.07 * Math.abs(dRs) * sL)
      if (k === 6) this.av[k] += kick(0.04 * dRs * sL)
      if (k === 5) this.av[k] += kick(0.07 * dRt * tL)
      if (k === 3) this.av[k] += kick(0.04 * dRt * sL)
      if (k >= 4) this.av[k] += (this.rng() - 0.5) * Math.min(4, Math.abs(dAn)) * 6
      const r = oscStep(this.a[k], this.av[k], this.target[k], om, zeta, dt)
      this.a[k] = clamp(r[0], -cap, cap)
      this.av[k] = r[1]
      const ex = this.a[k] - this.target[k]
      E += 0.5 * (this.av[k] * this.av[k] + om * om * ex * ex)
    }
    const nvl = Math.hypot(this.nv[0], this.nv[1], this.nv[2])
    E += 0.5 * (nvl * this.L) ** 2 * 0.25
    const agit = E / (E + 60000)
    this.agitation = agit
    this.ripple = clamp(this.ripple * Math.exp(-dt / 0.7) + dt * (agit * 0.45 + Math.min(4, Math.abs(dAn)) * 0.05), 0, 0.3)
    // smoothed over ~0.6 s, so a swing's turnarounds (when it's briefly still) don't count
    const st = stirOf(input.omegaZ, input.accel, agit) * (input.stirScale ?? 1)
    this.stir = (this.stir ?? 0) + (st - (this.stir ?? 0)) * (1 - Math.exp(-dt / 0.6))
    const grow = this.foamRate * FOAM_GROW * Math.max(0, this.stir - FOAM_FROM)
    const tau = FOAM_TAU * (1 + 4 * this.stir) // foam that's still being stirred doesn't settle
    this.foam = clamp(this.foam + dt * (grow - this.foam / tau), 0, FOAM_MAX)
    this.fizzBoost = clamp(this.fizzBoost * Math.exp(-dt / 2.5) + dt * agit * 0.8, 0, 1)
  }

  shake(strength = 1) {
    for (let k = 0; k < K; k++) this.av[k] += (this.rng() - 0.5) * 420 * strength
    for (let i = 0; i < 3; i++) this.nv[i] += (this.rng() - 0.5) * 9 * strength
    this.foam = clamp(this.foam + (0.6 + 0.6 * this.foamRate) * strength, 0, FOAM_MAX)
    this.fizzBoost = 1
    this.ripple = 0.35
  }

  // Surface height (mm, along n) at a point in the plane: the same function as the shader's.
  heightAt(s, t) {
    const [s0, sL, t0, tL] = this.foot
    const u = (s - s0) / sL
    const w = (t - t0) / tL
    let h = 0
    for (let k = 0; k < K; k++) {
      const [mn, mm] = MODES[k]
      h += this.a[k] * Math.cos(mn * Math.PI * u) * Math.cos(mm * Math.PI * w)
    }
    return h
  }
}
