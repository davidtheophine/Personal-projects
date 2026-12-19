// Plate materials. SI units throughout.
//
// Q is the plate's resonance quality factor as mounted on a bolt with sand on it: lower than the
// metal's own (steel alone rings for thousands of cycles), and the dial in the rig shows it against
// these "real" values.

export const g0 = 9.80665

export const MATERIALS = {
  steel: { label: 'Steel', E: 200e9, rho: 7850, nu: 0.3, Q: 800 },
  brass: { label: 'Brass', E: 105e9, rho: 8500, nu: 0.34, Q: 300 },
  aluminium: { label: 'Aluminium', E: 69e9, rho: 2700, nu: 0.33, Q: 600 },
  glass: { label: 'Glass', E: 70e9, rho: 2500, nu: 0.22, Q: 400 },
}

/**
 * The constants of a plate of side (or diameter) a and thickness h, carrying load kg/m² that moves
 * with it (a liquid layer: engine/liquid.js; it adds mass, not stiffness).
 * radPerOmega turns Leissa's frequency parameter Ω = ω a² √(ρh/D) into ω (rad/s).
 */
export function plateConstants(material, a, h, load = 0) {
  const m = typeof material === 'string' ? MATERIALS[material] : material
  if (!m) throw new Error(`unknown material ${material}`)
  const D = (m.E * h ** 3) / (12 * (1 - m.nu * m.nu))
  const rhoH = m.rho * h + Math.max(0, load || 0)
  const c = Math.sqrt(D / rhoH) // m²/s
  return { ...m, a, h, D, rhoH, radPerOmega: c / (a * a), hzPerOmega: c / (2 * Math.PI * a * a) }
}
