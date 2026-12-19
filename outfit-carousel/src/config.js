// Single source of truth for every dialled-in value. Iterate here, not in the
// components -- the whole point is that feel lives in one file.

export const BRAND = 'FORME'
export const SEASON = 'Autumn Collection'

export const PALETTE = {
  bg: '#efeae2',
  ink: '#1a1712',
  muted: '#9a9287',
  accent: '#a8583c',
  card: '#f6f3ee',
}

export const STAGE = {
  radius: 1.48,       // encloses the figure: figure half-height must stay under this
  fadeWidth: 0.90,    // distance outside the radius over which an item ghosts out
  ghostOpacity: 0.13, // never fully invisible -- you must see what's coming
  leanAmount: 0.16,   // how far an approaching item leans toward the body
  growAmount: 0.14,   // and how much it grows, telegraphing "about to be worn"
}

export const RAIL = {
  spacing: 2.20,      // >= STAGE.radius + cardHeight/2, or the vertical rail collides with the figure
  cardWidth: 1.15,
  cardHeight: 1.30,
  hoverToleranceDeg: 30, // half-width of a rail's hover wedge
  dimOpacity: 0.34,      // inactive rails recede
  dimScale: 0.93,
}

// Four full axes through the origin, exactly as sketched. Each rail's items sit
// on BOTH sides of the stage, because the selected item is the one at the origin
// and the rest of the collection falls either side of it.
export const RAILS = [
  { id: 'tops',    angle: 0,   label: 'Tops',     z: 0.30 },
  { id: 'head',    angle: 45,  label: 'Headwear', z: 0.45 },
  { id: 'bottoms', angle: 90,  label: 'Bottoms',  z: 0.15 },
  { id: 'feet',    angle: 135, label: 'Footwear', z: 0.00 },
]

// Z order of worn layers on the figure, back to front.
export const WORN_ORDER = ['feet', 'bottoms', 'tops', 'head']

// Bounce ONLY where the user's own gesture threw it. That is the whole rule.
export const SPRING = {
  rail:      { zeta: 0.85, response: 0.35 }, // momentum preceded it
  garment:   { zeta: 1.0,  response: 0.30 }, // it wasn't thrown -- no overshoot
  highlight: { zeta: 1.0,  response: 0.25 },
  camera:    { zeta: 1.0,  response: 0.50 },
}

// Read once at load. Reduced motion is a GENTLER equivalent, not an absence:
// rails still scroll (that is the function, not decoration), but overshoot,
// parallax and speed-stretch all go away.
export const A11Y = {
  reduced: typeof matchMedia !== 'undefined'
    && matchMedia('(prefers-reduced-motion: reduce)').matches,
}

export const MOTION = {
  // Apple's scroll deceleration. project() is scale-invariant -- project(v*k)/k
  // == project(v) -- so this works unchanged in item-index units: 0.998 means
  // "half a second of travel at release velocity", about 5 items on a hard flick.
  // (0.99 would give ~1 item, which reads as the rail refusing to be thrown.)
  decel: 0.998,
  maxFlingItems: 6,   // a clamp is a cleaner limiter for a discrete rail than detuning decel
  dragThreshold: 9,   // px of hysteresis before a drag commits
  wheelEndMs: 100,    // trackpad wheel arrives with its own momentum
  stretchK: 0.030,    // speed stretch along the rail axis
  parallax: 0.30,
  orbitClamp: 0.20,   // radians -- keep the spoke layout legible
  slowScale: 0.25,    // ?slow
  worldPerPx: 0.0073, // overwritten from the live camera on mount
}

// Where each worn layer sits on the figure, in figure-local world units.
// Tuned by screenshot -- see scripts/shot.mjs.
export const ANCHORS = {
  tops:    { y: 0.19,  scale: 1.89 },
  bottoms: { y: -0.72, scale: 1.81 },
  head:    { y: 1.30,  scale: 1.12 },
  feet:    { y: -1.27, scale: 1.43 },
}

export const FIGURE = { width: 3.4, height: 3.4, y: -0.06 }

export const CAMERA = { fov: 30, frameWidth: 13.2, frameHeight: 8.6, margin: 1.03 }

// Critically damp everything when reduced motion is requested.
export const springFor = (name) =>
  A11Y.reduced ? { ...SPRING[name], zeta: 1.0 } : SPRING[name]
