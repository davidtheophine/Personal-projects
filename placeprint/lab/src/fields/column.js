// The column of air straight above the place (Open-Meteo's pressure levels, from the ground to the
// jet stream): what the prints read from it.

/**
 * The level (m) where the air above the place goes below freezing, from its column (every level,
 * the ones under the model's ground included: there they're the free air over the valleys). If
 * even the lowest is below freezing, it's carried down at the usual 6.5 °C a kilometre (and the
 * sea is the floor). null if unknown.
 */
export function freezingLevel(col) {
  if (!col || !col.t || !col.z) return null
  const pts = []
  for (let i = 0; i < col.t.length; i++) if (col.t[i] != null && col.z[i] != null) pts.push([col.z[i], col.t[i]])
  pts.sort((a, b) => a[0] - b[0])
  if (!pts.length) return null
  if (pts[0][1] <= 0) return Math.max(0, pts[0][0] + pts[0][1] / 0.0065)
  for (let i = 1; i < pts.length; i++)
    if (pts[i][1] <= 0) {
      const [z0, t0] = pts[i - 1]
      const [z1, t1] = pts[i]
      return z0 + ((z1 - z0) * t0) / (t0 - t1)
    }
  return null
}
