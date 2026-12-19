// Liquid on the plate: a layer that rides with it, and the ripples it makes when shaken hard enough.
//
// The layer is thin against the plate's own waves (millimetres against centimetres), so below its
// threshold it moves with the plate as one: it only adds its mass (plate.js: a load in kg/m², so
// every resonance sits lower by √(1 + load/ρh)) and its surface stays flat to microns.
//
// Faraday waves: a liquid shaken up and down at f is a pendulum whose gravity is pumped, g(1 − Γ
// cos 2πft), and its surface waves at half the drive grow once Γ passes a threshold. At
// ω_F = πf they have the wavenumber of gravity–capillary waves on a layer of depth d,
//   ω_F² = (g k + (σ/ρ) k³) tanh(k d),
// and they grow where the pumping beats their viscous damping, 2νk² (the Mathieu equation's first
// tongue): Γ_c = 8 ν k ω_F / (g tanh(k d)). Water at a 1 kHz drive: ripples 1.2 mm apart from about
// 13 g; mercury (viscosity a ninth of water's): 1 mm from about 2 g. Lower drives: longer ripples,
// easier (Γ_c goes as f^5/3 where capillarity rules).
//
// Over a plate the drive varies from place to place: the liquid ripples where the plate's peak
// acceleration passes Γ_c and lies still near the nodal lines, so the figure shows as calm lines
// through a rippled surface. Just above the threshold the ripples are orderly (they run along the
// threshold's contour, as waves do along a wall); well above it they turn disordered (spatio-
// temporal chaos). Their steepness grows as the square root of the excess (the instability is a
// pitchfork) and saturates near a quarter (steeper Faraday waves throw droplets).
import { g0 } from './materials.js'

// order: the excess over the threshold (Γ/Γ_c − 1) across which the ripples go from orderly to
// disordered (sooner the thinner the liquid)
export const LIQUIDS = {
  // mercury doesn't wet steel: it pools to about 3.7 mm (2 l_c sin(θ/2), θ ≈ 150°) and no thinner
  mercury: { label: 'Mercury', rho: 13534, sigma: 0.485, nu: 1.15e-7, depthMm: 3.7, steep: 0.26, order: [0.2, 1.2] },
  water: { label: 'Water', rho: 998, sigma: 0.072, nu: 1.0e-6, depthMm: 4, steep: 0.24, order: [0.4, 1.9], n: [1.331, 1.334, 1.338] },
}

/**
 * What's on the plate and how it's lit (the Wall's Medium; the rig's Sand unit picks salt or sand).
 * liquid: which layer (null: grains, salt or sand; grain: which, render/SandShade.js GRAINS), and
 * depthMm if not its own; bow: the silent bow's band (lines across a square) and, for a liquid,
 * how far over its threshold a typical antinode is bowed (the bow keeps drawing: a liquid keeps
 * no figure). Water reads best at low notes (its threshold climbs as f^5/3, its ripples shrink);
 * caustics want a deeper tray (the ripples focus the light past the floor at 4 mm, onto it at 8).
 */
export const MEDIA = {
  salt: { label: 'Salt', liquid: null, shader: 0, grain: 'salt', bow: { lines: [4.5, 7.5] } },
  // quartz sand, tan and pale: grains like the salt's (the Sand unit's dials are the same), only their colour
  // and their duller, rounder faces differ (render/SandShade.js GRAINS)
  sand: { label: 'Sand', liquid: null, shader: 0, grain: 'sand', bow: { lines: [4.5, 7.5] } },
  mercury: { label: 'Mercury', liquid: 'mercury', shader: 1, bow: { lines: [4.5, 7.5], over: 3.2 } },
  water: { label: 'Water', liquid: 'water', shader: 2, bow: { lines: [2.2, 4.0], over: 2.4 } },
  caustics: { label: 'Caustics', liquid: 'water', depthMm: 12, shader: 3, bow: { lines: [3.2, 5.0], over: 2.6 } },
}

export function mediumOf(key) {
  return MEDIA[key] ?? MEDIA.salt
}

/** The layer a medium puts on the plate (its own depth, if it sets one), or null. */
export function liquidOf(medium) {
  const m = typeof medium === 'string' ? mediumOf(medium) : medium
  if (!m?.liquid) return null
  const L = LIQUIDS[m.liquid]
  return m.depthMm ? { ...L, depthMm: m.depthMm } : L
}

/** The layer's mass per area, kg/m² (0 for none). */
export function layerLoad(liquid) {
  return liquid ? (liquid.rho * liquid.depthMm) / 1000 : 0
}

/**
 * Faraday waves at a drive of f Hz: { k (rad/m), lambdaMm, gammaC (peak g), fF (Hz) }.
 */
export function faraday(liquid, f) {
  const wF = Math.PI * Math.max(f, 1)
  const d = liquid.depthMm / 1000
  const s = liquid.sigma / liquid.rho
  // Newton on (g k + s k³) tanh(k d) = ω_F², from the deep capillary guess
  let k = Math.cbrt((wF * wF) / s)
  for (let i = 0; i < 40; i++) {
    const t = Math.tanh(k * d)
    const disp = g0 * k + s * k ** 3
    const F = disp * t - wF * wF
    const dF = (g0 + 3 * s * k * k) * t + disp * d * (1 - t * t)
    const step = F / dF
    k = Math.max(k - step, k * 0.5)
    if (Math.abs(step) < 1e-10 * k) break
  }
  const t = Math.tanh(k * d)
  return { k, lambdaMm: (2 * Math.PI * 1000) / k, gammaC: (8 * liquid.nu * k * wF) / (g0 * t), fF: wF / (2 * Math.PI) }
}

/** The plate's drive frequency in a snapshot { K, idx, C }: its modes' frequencies, weighted by how hard each rings (log mean). */
export function snapHz(plate, snap) {
  if (!snap || !snap.K) return 0
  let w = 0
  let acc = 0
  for (let i = 0; i < snap.K; i++) {
    const e = snap.C[i * snap.K + i]
    const m = plate.modes[snap.idx[i]]
    if (!(e > 0) || !m || m.rigid || !(m.f > 0)) continue
    w += e
    acc += e * Math.log(m.f)
  }
  return w > 0 ? Math.exp(acc / w) : 0
}
