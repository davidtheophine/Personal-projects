// Every tunable in the scene, in one place. The web lab (../../beer-compass) exposes these
// as DialKit dials; the winning values get baked back in here and shipped to the phone.

// Bottle proportions, from a real 355ml Corona: 235mm tall, 62mm body, 26mm neck.
// Normalised so the bottle is `height` units tall with its base at local y = 0.
export const BOTTLE = {
  height: 2.0,
  bodyRadius: 0.264, //  62mm / 235mm * 2
  neckRadius: 0.112, //  26mm / 235mm * 2
  lipRadius: 0.126,
  wall: 0.02, // glass thickness
  shoulderStart: 1.02, // y where the straight body stops (51% up, like a Corona)
  shoulderEnd: 1.3, // y where the long neck begins
  lipStart: 1.88,
  heel: 0.055, // height of the rounded-in base
  radialSegments: 72,
  profileSamples: 64,
}

export const LIQUID = {
  // Fraction of the cavity's VOLUME, not its height — the neck holds almost nothing, so
  // 0.7 by volume only reaches the top of the body, which is exactly where the label is and
  // therefore the worst possible place to hide the waterline. 0.86 puts the surface in the
  // clear glass of the shoulder (about y 1.18), where the taper makes the ellipse read.
  fill: 0.86,
  // Beer-Lambert absorption per unit path length. `tint` is the INCIDENT light, not the
  // beer's colour — the amber comes out of the absorption. Calibrated so that at the
  // body's inner diameter (~0.49 units) a lager transmits roughly R 95% / G 80% / B 15%.
  // Keeping green high is what makes it read golden-yellow; drop it and it turns orange.
  absorb: [0.11, 0.46, 3.9],
  tint: '#fff3d4',
  brightness: 0.98,
  steps: 20, // interior raymarch steps
  // surface
  waveAmp: 0.012,
  waveFreq: 9.0,
  waveSpeed: 2.2,
  surfaceGlow: 0.42,
  foam: 0.92,
  foamDepth: 0.13, // how thick the head reads, in scene units below the surface
  bubbles: 0.9,
  caustics: 0.14,
  depthGain: 0.6, // extra absorption with depth, so the bottom is richer than the top
}

export const GLASS = {
  tint: '#cfe3d2', // clear glass has a faint green cast
  fresnel: 2.4, // fresnel exponent
  fresnelGain: 0.85,
  reflect: 0.72,
  rimGain: 0.5,
  thickness: 0.55, // how dark the glass goes where the view runs along the wall
  reflectAlpha: 0.75, // how much a highlight makes the glass opaque (so it shows on black)
  refract: 0.06, // how far the refracted env sample is offset
  ior: 1.5,
  specular: 1.35,
}

export const LABEL = {
  // Fractions of BOTTLE.height. The body label sits low, like a Corona's, which also keeps
  // clear glass above it for the waterline to show in.
  bottom: 0.27,
  top: 0.52,
  lift: 0.0015, // printed ON the glass, not a paper wrap standing off it
  neckBottom: 1.63,
  neckTop: 1.82,
}

// The bottle IS the needle: it lies in the screen plane and swings there, so that its neck
// points at the target. `pitch` tips its long axis slightly out of that plane, toward the
// viewer at the neck end — without it the bottle reads as a flat icon rather than an
// object. `spin` is the spring that chases the target bearing.
export const NEEDLE = {
  pitch: 14,
  spin: { stiffness: 120, damping: 16, mass: 1 },
}

export const CAMERA = {
  fov: 38,
  // z is derived per-frame by Needle via fitDistance; only x/y are fixed here.
  compass: [0, 0.05, 0],
  insideDistance: 0.52, // camera z at full dive — close enough that beer fills the frame
  zoomMs: 700,
}

export const SLOSH = {
  // damped spring on the surface normal, driven by the bottle's angular acceleration
  stiffness: 42,
  damping: 7.5,
  drive: 0.085, // how hard angular acceleration tips the surface
  gravityDrive: 0.05, // ...and how hard tilting the phone does
  maxTilt: 0.5, // radians, clamp so it can never tip past the neck
  rippleDecay: 1.9,
  rippleDrive: 0.5,
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
