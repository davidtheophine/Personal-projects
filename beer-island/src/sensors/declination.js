// Magnetic declination from the World Magnetic Model 2025 (WMM2025, valid 2025.0-2030.0), so a
// magnetic heading can be turned into a true one. iOS only reports trueHeading when location
// updates run on the same CLLocationManager as the heading; expo-location's heading watcher
// runs its own, so in practice the heading arrives magnetic, while bar bearings are true. Without
// this the needle points ~10 deg off in Toronto and ~13 deg the other way in Calgary.
//
// Coefficients: NOAA/NCEI WMM2025 (public domain). Evaluation adapted from the MIT-licensed
// `magvar` package by Darren Yeates (github.com/dpyeates/magvar), trimmed to declination.

const EPOCH = 2025.0
const MAX_N = 12
const G = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-29351.8, -1410.8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-2556.6, 2951.1, 1649.3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1361.0, -2404.1, 1243.8, 453.6, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [895.0, 799.5, 55.7, -281.1, 12.1, 0, 0, 0, 0, 0, 0, 0, 0],
  [-233.2, 368.9, 187.2, -138.7, -142.0, 20.9, 0, 0, 0, 0, 0, 0, 0],
  [64.4, 63.8, 76.9, -115.7, -40.9, 14.9, -60.7, 0, 0, 0, 0, 0, 0],
  [79.5, -77.0, -8.8, 59.3, 15.8, 2.5, -11.1, 14.2, 0, 0, 0, 0, 0],
  [23.2, 10.8, -17.5, 2.0, -21.7, 16.9, 15.0, -16.8, 0.9, 0, 0, 0, 0],
  [4.6, 7.8, 3.0, -0.2, -2.5, -13.1, 2.4, 8.6, -8.7, -12.9, 0, 0, 0],
  [-1.3, -6.4, 0.2, 2.0, -1.0, -0.6, -0.9, 1.5, 0.9, -2.7, -3.9, 0, 0],
  [2.9, -1.5, -2.5, 2.4, -0.6, -0.1, -0.6, -0.1, 1.1, -1.0, -0.2, 2.6, 0],
  [-2.0, -0.2, 0.3, 1.2, -1.3, 0.6, 0.6, 0.5, -0.1, -0.4, -0.2, -1.3, -0.7]
]
const H = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 4545.4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -3133.6, -815.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -56.6, 237.5, -549.5, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 278.6, -133.9, 212.0, -375.6, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 45.4, 220.2, -122.9, 43.0, 106.1, 0, 0, 0, 0, 0, 0, 0],
  [0, -18.4, 16.8, 48.8, -59.8, 10.9, 72.7, 0, 0, 0, 0, 0, 0],
  [0, -48.9, -14.4, -1.0, 23.4, -7.4, -25.1, -2.3, 0, 0, 0, 0, 0],
  [0, 7.1, -12.6, 11.4, -9.7, 12.7, 0.7, -5.2, 3.9, 0, 0, 0, 0],
  [0, -24.8, 12.2, 8.3, -3.3, -5.2, 7.2, -0.6, 0.8, 10.0, 0, 0, 0],
  [0, 3.3, 0.0, 2.4, 5.3, -9.1, 0.4, -4.2, -3.8, 0.9, -9.1, 0, 0],
  [0, 0, 2.9, -0.6, 0.2, 0.5, -0.3, -1.2, -1.7, -2.9, -1.8, -2.3, 0],
  [0, -1.3, 0.7, 1.0, -1.4, 0.0, 0.6, -0.1, 0.8, 0.1, -1.0, 0.1, 0.2]
]
const GT = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [12.0, 9.7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-11.6, -5.2, -8.0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-1.3, -4.2, 0.4, -15.6, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [-1.6, -2.4, -6.0, 5.6, -7.0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0.6, 1.4, 0.0, 0.6, 2.2, 0.9, 0, 0, 0, 0, 0, 0, 0],
  [-0.2, -0.4, 0.9, 1.2, -0.9, 0.3, 0.9, 0, 0, 0, 0, 0, 0],
  [-0, -0.1, -0.1, 0.5, -0.1, -0.8, -0.8, 0.8, 0, 0, 0, 0, 0],
  [-0.1, 0.2, 0.0, 0.5, -0.1, 0.3, 0.2, -0, 0.2, 0, 0, 0, 0],
  [-0, -0.1, 0.1, 0.3, -0.3, 0, 0.3, -0.1, 0.1, -0.1, 0, 0, 0],
  [0.1, 0.0, 0.1, 0.1, -0, -0.3, 0, -0.1, -0.1, -0, -0, 0, 0],
  [0, -0, 0, 0, 0, -0.1, 0, -0, -0.1, -0.1, -0.1, -0.1, 0],
  [0, 0, -0, -0, -0, -0, 0.1, -0, 0, 0, -0.1, -0, -0.1]
]
const HT = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -21.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -27.7, -12.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 4.0, -0.3, -4.1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -1.1, 4.1, 1.6, -4.4, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, -0.5, 2.2, 0.4, 1.7, 1.9, 0, 0, 0, 0, 0, 0, 0],
  [0, 0.3, -1.6, -0.4, 0.9, 0.7, 0.9, 0, 0, 0, 0, 0, 0],
  [0, 0.6, 0.5, -0.8, 0.0, -1.0, 0.6, -0.2, 0, 0, 0, 0, 0],
  [0, -0.2, 0.5, -0.4, 0.4, -0.5, -0.6, 0.3, 0.2, 0, 0, 0, 0],
  [0, -0.3, 0.3, -0.3, 0.3, 0.2, -0.1, -0.2, 0.4, 0.1, 0, 0, 0],
  [0, 0, -0, -0.2, 0.1, -0.1, 0.1, 0.0, -0.1, 0.2, -0, 0, 0],
  [0, -0, 0.1, -0, 0.1, -0, -0, 0.1, -0, 0, 0, 0, 0],
  [0, -0, 0, -0.1, 0.1, -0, -0, -0, 0, -0, -0, 0, -0.1]
]

const A = 6378.137 // WGS84 semi-major axis (km)
const B = 6356.7523142 // semi-minor axis (km)
const R0 = 6371.2 // reference radius (km)

const zeros = () => Array.from({ length: MAX_N + 1 }, () => new Array(MAX_N + 1).fill(0))
const root = new Array(MAX_N + 1).fill(0)
const roots = Array.from({ length: MAX_N + 1 }, () => Array.from({ length: MAX_N + 1 }, () => [0, 0]))
for (let n = 2; n <= MAX_N; n++) root[n] = Math.sqrt((2 * n - 1) / (2 * n))
for (let m = 0; m <= MAX_N; m++) {
  for (let n = Math.max(m + 1, 2); n <= MAX_N; n++) {
    roots[m][n][0] = Math.sqrt((n - 1) * (n - 1) - m * m)
    roots[m][n][1] = 1 / Math.sqrt(n * n - m * m)
  }
}

export function decimalYear(date = new Date()) {
  const y = date.getUTCFullYear()
  const start = Date.UTC(y, 0, 1)
  const end = Date.UTC(y + 1, 0, 1)
  return y + (date.getTime() - start) / (end - start)
}

// Declination in degrees, east positive: true heading = magnetic heading + declination.
export function declination(latitude, longitude, opts) {
  const altitudeKm = (opts && opts.altitudeKm) || 0
  const year = opts && Number.isFinite(opts.year) ? opts.year : decimalYear()
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return 0
  const t = Math.min(Math.max(year, EPOCH), EPOCH + 5) - EPOCH
  const gnm = zeros()
  const hnm = zeros()
  for (let n = 1; n <= MAX_N; n++) {
    for (let m = 0; m <= n; m++) {
      gnm[n][m] = G[n][m] + t * GT[n][m]
      hnm[n][m] = H[n][m] + t * HT[n][m]
    }
  }
  const lat = (latitude * Math.PI) / 180
  const lon = (longitude * Math.PI) / 180
  const sinLat = Math.sin(lat)
  const cosLat = Math.cos(lat)
  const alt = altitudeKm
  const sr = Math.sqrt(A * A * cosLat * cosLat + B * B * sinLat * sinLat)
  const theta = Math.atan2(cosLat * (alt * sr + A * A), sinLat * (alt * sr + B * B))
  const r = Math.sqrt(alt * alt + 2 * alt * sr + (A ** 4 - (A ** 4 - B ** 4) * sinLat * sinLat) / (A * A - (A * A - B * B) * sinLat * sinLat))
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  const invS = 1 / (s + (s === 0 ? 1e-8 : 0))
  const P = zeros()
  const DP = zeros()
  P[0][0] = 1
  P[1][1] = s
  DP[1][1] = c
  P[1][0] = c
  DP[1][0] = -s
  for (let n = 2; n <= MAX_N; n++) {
    P[n][n] = P[n - 1][n - 1] * s * root[n]
    DP[n][n] = (DP[n - 1][n - 1] * s + P[n - 1][n - 1] * c) * root[n]
  }
  for (let m = 0; m <= MAX_N; m++) {
    for (let n = Math.max(m + 1, 2); n <= MAX_N; n++) {
      P[n][m] = (P[n - 1][m] * c * (2 * n - 1) - P[n - 2][m] * roots[m][n][0]) * roots[m][n][1]
      DP[n][m] = ((DP[n - 1][m] * c - P[n - 1][m] * s) * (2 * n - 1) - DP[n - 2][m] * roots[m][n][0]) * roots[m][n][1]
    }
  }
  let BR = 0
  let BT = 0
  let BP = 0
  const fn0 = R0 / r
  let fn = fn0 * fn0
  for (let n = 1; n <= MAX_N; n++) {
    let c1 = 0
    let c2 = 0
    let c3 = 0
    for (let m = 0; m <= n; m++) {
      const sm = Math.sin(m * lon)
      const cm = Math.cos(m * lon)
      const tmp = gnm[n][m] * cm + hnm[n][m] * sm
      c1 += tmp * P[n][m]
      c2 += tmp * DP[n][m]
      c3 += m * (gnm[n][m] * sm - hnm[n][m] * cm) * P[n][m]
    }
    fn *= fn0
    BR += (n + 1) * c1 * fn
    BT -= c2 * fn
    BP += c3 * fn * invS
  }
  const psi = theta - (Math.PI / 2 - lat)
  const x = -BT * Math.cos(psi) - BR * Math.sin(psi)
  const y = BP
  return x !== 0 || y !== 0 ? (Math.atan2(y, x) * 180) / Math.PI : 0
}
