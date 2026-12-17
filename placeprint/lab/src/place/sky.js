// Where the sun and the moon are, seen from a place at a moment: the light the prints are lit by.
// The usual low-precision almanac formulas (good to a fraction of a degree), computed here so no
// service is needed. Azimuths are degrees from north, clockwise; heights are degrees above the
// horizon.

const RAD = Math.PI / 180
const DAY = 86400000
const J1970 = 2440588
const J2000 = 2451545
const E = RAD * 23.4397 // the tilt of the earth

const toDays = (ms) => ms / DAY - 0.5 + J1970 - J2000
const rightAscension = (l, b) => Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l))
const declination = (l, b) => Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l))
const azimuthOf = (H, phi, dec) => Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) // from south
const altitudeOf = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
const sidereal = (d, lw) => RAD * (280.16 + 360.9856235 * d) - lw

function sunCoords(d) {
  const M = RAD * (357.5291 + 0.98560028 * d)
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  const L = M + C + RAD * 102.9372 + Math.PI
  return { dec: declination(L, 0), ra: rightAscension(L, 0), lon: L }
}

function moonCoords(d) {
  const L = RAD * (218.316 + 13.176396 * d)
  const M = RAD * (134.963 + 13.064993 * d)
  const F = RAD * (93.272 + 13.22935 * d)
  const l = L + RAD * 6.289 * Math.sin(M)
  const b = RAD * 5.128 * Math.sin(F)
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * Math.cos(M) }
}

const fromNorth = (azFromSouth) => ((azFromSouth / RAD + 180) % 360 + 360) % 360

/** { sun: { az, alt }, moon: { az, alt, lit (0–1 of the disc), waxing } } at time ms */
export function skyAt(lat, lon, ms) {
  const lw = RAD * -lon
  const phi = RAD * lat
  const d = toDays(ms)
  const s = sunCoords(d)
  const Hs = sidereal(d, lw) - s.ra
  const m = moonCoords(d)
  const Hm = sidereal(d, lw) - m.ra
  let altM = altitudeOf(Hm, phi, m.dec)
  altM += RAD * (0.017 / Math.tan(altM + (RAD * 10.26) / (altM + RAD * 5.1))) // refraction
  // how much of the moon is lit
  const sdist = 149598000
  const phiA = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra))
  const inc = Math.atan2(sdist * Math.sin(phiA), m.dist - sdist * Math.cos(phiA))
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra))
  return {
    sun: { az: fromNorth(azimuthOf(Hs, phi, s.dec)), alt: altitudeOf(Hs, phi, s.dec) / RAD },
    moon: { az: fromNorth(azimuthOf(Hm, phi, m.dec)), alt: altM / RAD, lit: (1 + Math.cos(inc)) / 2, waxing: angle < 0 },
  }
}

/**
 * The light a print is lit by at that moment: the sun when it's up (or in twilight), else the moon
 * when it's up, else the dim glow of the night sky. { from: 'sun'|'moon'|'night', az, alt, power,
 * warmth (0 cool … 1 warm), words }
 */
export function lightAt(lat, lon, ms) {
  const { sun, moon } = skyAt(lat, lon, ms)
  if (sun.alt > -4) {
    const power = 0.55 + 0.45 * Math.min(1, Math.max(0, (sun.alt + 4) / 14))
    const warmth = Math.max(0, Math.min(1, 1 - (sun.alt + 2) / 22))
    return { from: 'sun', az: sun.az, alt: Math.max(sun.alt, 2), power, warmth, words: sun.alt < 0 ? 'the sun just below the horizon' : `the sun ${Math.round(sun.alt)}° up` }
  }
  if (moon.alt > 0) {
    const power = 0.4 + 0.4 * moon.lit
    return { from: 'moon', az: moon.az, alt: Math.max(moon.alt, 3), power, warmth: 0, words: `the moon ${Math.round(moon.alt)}° up, ${Math.round(moon.lit * 100)}% lit` }
  }
  return { from: 'night', az: sun.az, alt: 35, power: 0.32, warmth: 0, words: 'a moonless night sky' }
}
