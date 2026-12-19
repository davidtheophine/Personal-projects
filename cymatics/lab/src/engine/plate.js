// A plate: its modes in physical units, coupled to a drive at a point.
//
// The mode shapes depend only on the shape and Poisson's ratio, so they are computed once per
// (model, ν, basis size) and cached. Material, size and thickness only rescale the frequencies:
// ω = Ω √(D/ρh) / a².
//
// Normalisation: every mode has mean φ² = 1 over the plate, so each mode's generalised mass is the
// plate's mass M, and φ at a point is dimensionless and of order 1.
//
// The drive is a shaker under the bolt. Its moving mass sets how the plate loads it:
//   shaker  mass ∞    a stiff shaker. The bolt follows the signal exactly, so the figures form at
//                     the plate's resonances with the bolt held still (the "pinned" set).
//   driver  40 g      a real voice-coil wave driver, loaded by the plate: in between.
//   force   0         a light coil, or a bow: the plate picks its own (free) resonances.
// In every case the signal sets the bolt's acceleration at low frequency; a shaker's suspension
// makes it a 2nd-order high-pass at about 15 Hz, as in a real electrodynamic shaker.
import { beamIntegrals, squareModes } from './ritz.js'
import { basisTables, beamBasis, quadrature } from './beams.js'
import { plateConstants } from './materials.js'
import { circleModeAt, circleModes, projectCircleModes } from './circle.js'
import { sheetBasis, sheetKmax, sheetLevel, sheetLevelFor, sheetModes, sheetN } from './sheet.js'

// mass: the moving mass (kg); hz, zeta: its suspension. A real driver's suspension damping also
// damps the plate wherever the bolt moves, so 'driver' rings a little less than the plate's Q.
export const DRIVERS = {
  shaker: { label: 'Shaker', mass: Infinity, hz: 15, zeta: 0.7 },
  driver: { label: 'Wave driver', mass: 0.04, hz: 15, zeta: 0.15 },
  force: { label: 'Force', mass: 0, hz: 15, zeta: 0 },
}

export const PLATE_DEFAULTS = {
  model: 'real', // 'real' | 'textbook'
  shape: 'square', // 'square' | 'circle' | 'sheet' (one square of an endless sheet, sheet.js)
  bloch: 'together', // a sheet's posts: 'together' | 'rows' | 'checker'
  material: 'steel',
  size: 0.24, // m: side
  thickness: 0.8e-3, // m
  Q: null, // null: the material's
  drive: { at: [0, 0], kind: 'shaker' },
  // several posts on one shaker, through a balanced lever frame (a whiffletree): [{ at, sign }],
  // plate units, sign ±1 (a post wired the other way round). null: one post at drive.at
  posts: null,
  // kg/m² riding on the plate (a liquid layer, engine/liquid.js): it lowers every resonance by
  // √(1 + load/ρh) and changes nothing else (it moves with the plate below its ripples' threshold)
  load: 0,
  pickup: [0.31, 0.17], // where "the plate ringing" is heard
  fmax: 6000, // Hz: the bank stops here (and at what the basis resolves)
  N: null, // basis functions per axis; null: enough for fmax
}

// The rigid modes (Ω = 0) sit on a soft mount, so an off-centre drive can't spin the plate away.
const MOUNT_HZ = 2
const MOUNT_Q = 1.4

/** Highest Ω the Ritz basis of size N resolves to better than ~0.1% (checked in physics-check). */
export function omegaReliable(N) {
  return (0.55 * (N - 1.5) * Math.PI) ** 2
}
function basisSizeFor(omega, model = 'square') {
  const n = Math.sqrt(omega) / ((model === 'circle' ? 0.5 : 0.55) * Math.PI) + 1.5
  for (const N of [24, 32, 40, 48]) if (N >= n) return N
  return 48
}

// ---- the Textbook model: the cos·cos "membrane" formula most web toys use ----

/** Cosine basis on ξ ∈ [−½, ½]: φ_n = c_n cos(nπ(ξ + ½)), orthonormal. */
export function cosineBasis(N) {
  const evalAt = (a, xi, out = new Float64Array(3)) => {
    const c = a === 0 ? 1 : Math.SQRT2
    const k = a * Math.PI
    const t = k * (xi + 0.5)
    out[0] = c * Math.cos(t)
    out[1] = -c * k * Math.sin(t)
    out[2] = -c * k * k * Math.cos(t)
    return out
  }
  return { N, kind: 'cosine', eval: evalAt }
}

/**
 * Textbook modes z = cos(nπx)cos(mπy) ± cos(mπx)cos(nπy), with the plate-like law Ω = π²(n² + m²).
 * It is a membrane's shape on a plate's frequency scale: straight lines, no free-edge curl.
 */
export function textbookModes(N) {
  const modes = []
  const r = Math.SQRT1_2
  for (let n = 0; n < N; n++) {
    for (let m = n; m < N; m++) {
      const omega = Math.PI * Math.PI * (n * n + m * m)
      const parity = n % 2 === m % 2 ? (n % 2 ? 'O' : 'E') : 'X'
      if (n === m) {
        const coef = new Float64Array(N * N)
        coef[n * N + n] = 1
        modes.push({ cls: parity === 'E' ? 'A1' : 'B2', omega, coef, nm: [n, m] })
        continue
      }
      for (const sign of [1, -1]) {
        const coef = new Float64Array(N * N)
        coef[n * N + m] = r
        coef[m * N + n] = sign * r
        const cls = parity === 'X' ? 'E' : parity === 'E' ? (sign > 0 ? 'A1' : 'B1') : sign > 0 ? 'B2' : 'A2'
        modes.push({ cls, omega, coef, nm: [n, m] })
      }
    }
  }
  modes.sort((p, q) => p.omega - q.omega)
  modes.forEach((m, i) => (m.index = i))
  return modes
}

// ---- mode sets, cached ----

const sets = new Map()

const isSheet = (model) => model.startsWith('sheet:')
const setKey = (model, nu, N) => (model === 'textbook' || isSheet(model) ? `${model}:${N}` : `${model}:${N}:${nu}`)

/** Highest Ω the circle's projection onto N beam functions draws to within ~2% (physics-check). */
export function omegaReliableCircle(N) {
  return (0.5 * (N - 1.5) * Math.PI) ** 2
}

/** The circle's exact modes, each with its projection onto the beam basis for drawing. */
export function circleSet(nu, N) {
  const basis = beamBasis(N, quadrature(Math.max(64, 2 * N), 16))
  const exact = circleModes(nu, omegaReliableCircle(N))
  const proj = projectCircleModes(exact, basis)
  return exact.map((m, i) => ({ cls: m.cls, omega: m.omega, coef: proj[i].coef, index: m.index, pair: m.pair, exact: m, residual: proj[i].residual }))
}

function finishSet(model, nu, N, modes) {
  let basis
  let omegaMax
  if (isSheet(model)) {
    const bloch = model.slice(6)
    const L = sheetLevel(bloch, N)
    basis = sheetBasis(bloch, L)
    omegaMax = sheetKmax(bloch, L) ** 2
  } else {
    basis = model === 'textbook' ? cosineBasis(N) : beamBasis(N, quadrature(Math.max(64, 2 * N), 16))
    omegaMax = model === 'textbook' ? (Math.PI * (N - 1)) ** 2 : model === 'circle' ? omegaReliableCircle(N) : omegaReliable(N)
  }
  // each mode's non-zero coefficients, for fast sums of shapes
  for (const m of modes) {
    const nz = []
    for (let t = 0; t < m.coef.length; t++) if (m.coef[t] !== 0) nz.push(t)
    m.nz = Int32Array.from(nz)
    m.nzv = Float64Array.from(nz, (t) => m.coef[t])
  }
  const set = { model, N, nu: model === 'textbook' || isSheet(model) ? null : nu, basis, modes, omegaMax }
  sets.set(setKey(model, nu, N), set)
  return set
}

/** The modes of a model for Poisson's ratio nu with N basis functions per axis (cached). */
export function modeSet(model, nu, N) {
  const set = sets.get(setKey(model, nu, N))
  if (set) return set
  if (model === 'textbook') return finishSet(model, nu, N, textbookModes(N))
  if (model === 'square') return finishSet(model, nu, N, squareModes(N, nu, beamIntegrals(N)).modes)
  if (model === 'circle') return finishSet(model, nu, N, circleSet(nu, N))
  if (isSheet(model)) {
    const bloch = model.slice(6)
    return finishSet(model, null, N, sheetModes(bloch, sheetLevel(bloch, N)))
  }
  throw new Error(`unknown plate model ${model}`)
}

/** Is this mode set already computed? */
export function hasModeSet(model, nu, N) {
  return sets.has(setKey(model, nu, N))
}

/** Store a mode set computed elsewhere (the modes worker). */
export function adoptModeSet(model, nu, N, modes) {
  return sets.get(setKey(model, nu, N)) ?? finishSet(model, nu, N, modes)
}

/** Which mode set a plate spec needs: { model, nu, N } (a sheet's model is 'sheet:<bloch>'). */
export function modeSetFor(spec) {
  const s = normalizePlate(spec)
  // the bare plate's constants: a load lowers every frequency, so the same basis reaches past fmax
  // less far (the bank stops at what it resolves) and no new mode set is needed
  const pc = plateConstants(s.material, s.size, s.thickness)
  const omega = (2 * Math.PI * s.fmax) / pc.radPerOmega
  if (s.shape === 'sheet') {
    const model = `sheet:${s.bloch}`
    return { model, nu: null, N: s.N ?? sheetN(s.bloch, sheetLevelFor(s.bloch, omega)) }
  }
  const model = s.model === 'textbook' ? 'textbook' : s.shape
  const N = s.N ?? basisSizeFor(omega, model)
  return { model, nu: model === 'textbook' ? null : pc.nu, N }
}

/** Basis tables in the rendering contract's layout (AGENTS.md), cached on the set. */
export function setTables(set, S = 512) {
  if (!set.tables || set.tables.S !== S) {
    set.tables = { kind: set.model === 'textbook' ? 'textbook' : isSheet(set.model) ? 'sheet' : 'square', ...basisTables(set.basis, S) }
  }
  return set.tables
}

/** The basis evaluated at a point, for evaluating many modes there. */
export function pointBasis(basis, x, y) {
  const N = basis.N
  const fx = new Float64Array(N)
  const fy = new Float64Array(N)
  const dx = new Float64Array(N)
  const dy = new Float64Array(N)
  const t = new Float64Array(3)
  for (let a = 0; a < N; a++) {
    basis.eval(a, x, t)
    fx[a] = t[0]
    dx[a] = t[1]
    basis.eval(a, y, t)
    fy[a] = t[0]
    dy[a] = t[1]
  }
  return { N, fx, fy, dx, dy }
}

/** A mode's value at a point from pointBasis. */
export function modeAt(pb, mode) {
  const { N, fx, fy } = pb
  let w = 0
  const { nz, nzv } = mode
  for (let k = 0; k < nz.length; k++) {
    const t = nz[k]
    w += nzv[k] * fx[(t / N) | 0] * fy[t % N]
  }
  return w
}

// ---- the plate ----

export function normalizePlate(spec = {}) {
  const s = { ...PLATE_DEFAULTS, ...spec, drive: { ...PLATE_DEFAULTS.drive, ...(spec.drive || {}) } }
  if (s.model === 'textbook') s.shape = 'square'
  if (s.shape !== 'sheet') s.bloch = PLATE_DEFAULTS.bloch
  return s
}

/**
 * Build a plate from a spec (see PLATE_DEFAULTS). Returns
 * { spec, model, set, N, pc, M, Q, modes, residual, driver, fmax, omegaCut, posts }
 * where modes are the modes the drive couples to, up to fmax, each
 * { index, cls, omega, w, f, Q, phi0, phiPick, nz, nzv, coef }.
 *
 * Posts: a whiffletree shares the shaker's force equally between P posts (a post wired the other
 * way round gets it reversed), and its input moves with the posts' mean, w0 = (1/P) Σ s_j w(p_j).
 * By virtual work that is one drive whose coupling to mode m is d_m = (1/P) Σ s_j φ_m(p_j): the
 * bank and the shaker's constraint stay as they are, with phi0 = d_m.
 *
 * Shells: on a sheet, the modes with the same Ω (a shell) ring alike under one drive, so they are
 * one mode: phi0 = ‖d‖ over the shell and the shape ψ = Σ (d_m/‖d‖) φ_m (still mean ψ² = 1). Exact,
 * and a block's thousands of plane waves become a few hundred modes.
 */
export function makePlate(spec) {
  const s = normalizePlate(spec)
  const pc = plateConstants(s.material, s.size, s.thickness, s.load)
  const { model, nu, N } = modeSetFor(s)
  const area = model === 'circle' ? Math.PI / 4 : 1 // plate units (a sheet: one square)
  const M = pc.rhoH * s.size * s.size * area
  const omegaWanted = (2 * Math.PI * s.fmax) / pc.radPerOmega
  const set = modeSet(model, nu, N)
  const omegaCut = Math.min(omegaWanted, set.omegaMax)
  const Q = s.Q ?? pc.Q
  const posts = (s.posts?.length ? s.posts : [{ at: s.drive.at, sign: 1 }]).map((p) => ({ at: [p.at[0], p.at[1]], sign: p.sign < 0 ? -1 : 1 }))
  const P = posts.length
  const pbs = posts.map((p) => pointBasis(set.basis, p.at[0], p.at[1]))
  const pp = pointBasis(set.basis, s.pickup[0], s.pickup[1])

  // the circle couples through its exact modes; the others through their coefficients
  const at = (m, pbx, pt) => (m.exact ? circleModeAt(m.exact, pt[0], pt[1]) : modeAt(pbx, m))
  // d_m: the lever frame's coupling to each mode
  let maxPhi = 0
  const phis = set.modes.map((m) => {
    if (m.omega > set.omegaMax) return 0
    let d = 0
    for (let j = 0; j < P; j++) d += posts[j].sign * at(m, pbs[j], posts[j].at)
    d /= P
    maxPhi = Math.max(maxPhi, Math.abs(d))
    return d
  })
  const eps = 1e-7 * maxPhi

  // the modes as the bank sees them: a sheet's shells merged (above), the rest one by one
  const coupled = []
  if (isSheet(model)) {
    const shells = new Map()
    set.modes.forEach((m, i) => {
      if (m.omega > set.omegaMax || Math.abs(phis[i]) < eps) return
      let g = shells.get(m.shell)
      if (!g) shells.set(m.shell, (g = { omega: m.omega, list: [] }))
      g.list.push(i)
    })
    let index = 0
    for (const [shell, g] of [...shells].sort((a, b) => a[1].omega - b[1].omega)) {
      const norm = Math.sqrt(g.list.reduce((t, i) => t + phis[i] * phis[i], 0))
      if (norm < eps) continue
      const coef = new Float64Array(set.N * set.N)
      for (const i of g.list) {
        const m = set.modes[i]
        for (let k = 0; k < m.nz.length; k++) coef[m.nz[k]] += (phis[i] / norm) * m.nzv[k]
      }
      const nz = []
      for (let t = 0; t < coef.length; t++) if (coef[t] !== 0) nz.push(t)
      const first = set.modes[g.list[0]]
      coupled.push({ index: index++, cls: 'shell', omega: g.omega, phi0: norm, coef, nz: Int32Array.from(nz), nzv: Float64Array.from(nz, (t) => coef[t]), nm: first.nm, shell, size: g.list.length })
    }
  } else {
    set.modes.forEach((m, i) => {
      if (m.omega > set.omegaMax || Math.abs(phis[i]) < eps) return
      coupled.push({ ...m, phi0: phis[i] })
    })
  }

  const modes = []
  let residual = 0
  for (const m of coupled) {
    const rigid = m.omega === 0
    const w = rigid ? 2 * Math.PI * MOUNT_HZ : m.omega * pc.radPerOmega
    if (m.omega <= omegaCut) {
      modes.push({
        index: m.index,
        cls: m.cls,
        omega: m.omega,
        w,
        f: w / (2 * Math.PI),
        Q: rigid ? MOUNT_Q : Q,
        rigid,
        phi0: m.phi0,
        phiPick: at(m, pp, s.pickup),
        nm: m.nm ?? (m.exact ? [m.exact.n, m.exact.s] : undefined),
        coef: m.coef,
        nz: m.nz,
        nzv: m.nzv,
        ...(m.shell !== undefined ? { shell: m.shell, size: m.size } : {}),
      })
    } else {
      residual += (m.phi0 * m.phi0) / (M * w * w) // the static give of the modes above fmax
    }
  }
  // ... and of the ones beyond the basis, from the plate's modal density dN/dΩ = area/4π (per
  // unit mean φ², which is what mean-square normalisation gives). Several posts: the high modes'
  // values at posts far apart (in wavelengths) are uncorrelated, so the mean d² is 1/P of one post's
  residual += area / (4 * Math.PI * M * pc.radPerOmega ** 2 * set.omegaMax * P)

  // The driver: m ẅ0 + c ẇ0 + k w0 = F_s − F, with k = mω_s², c = 2ζ_sω_s m, and the amplifier's force
  // F_s = (m + M)·a_s so that at low frequency the bolt moves at a_s whatever the driver. Divided
  // by (m + M): μ(ẅ0 + 2ζ_sω_s ẇ0 + ω_s² w0) + κF = a_s, μ = m/(m + M), κ = 1/(m + M).
  const kind = DRIVERS[s.drive.kind] ?? DRIVERS.shaker
  const mass = s.drive.mass ?? kind.mass
  const driver = {
    kind: s.drive.kind,
    mass,
    mu: mass === Infinity ? 1 : mass / (mass + M),
    kappa: mass === Infinity ? 0 : 1 / (mass + M),
    ws: 2 * Math.PI * kind.hz,
    zs: kind.zeta,
  }
  return {
    spec: s,
    model,
    shape: model === 'circle' ? 'circle' : isSheet(model) ? 'sheet' : 'square',
    bloch: isSheet(model) ? s.bloch : null,
    set,
    N,
    pc,
    M,
    Q,
    modes,
    residual,
    driver,
    omegaCut,
    fmax: (omegaCut * pc.radPerOmega) / (2 * Math.PI),
    posts,
  }
}

/** The arrays the modal bank needs (plain typed arrays, to post to the audio worklet). */
export function bankSpec(plate) {
  const n = plate.modes.length
  const spec = {
    n,
    w: new Float64Array(n),
    zeta: new Float64Array(n),
    phi0: new Float64Array(n),
    phiPick: new Float64Array(n),
    M: plate.M,
    R: plate.residual,
    ...plate.driver,
  }
  plate.modes.forEach((m, i) => {
    spec.w[i] = m.w
    spec.zeta[i] = 1 / (2 * m.Q)
    spec.phi0[i] = m.phi0
    spec.phiPick[i] = m.phiPick
  })
  delete spec.kind
  return spec
}
