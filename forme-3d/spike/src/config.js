// Every dialled-in value for the spike lives here. Iterate in this file.

export const CONFIG = {
  defaultWear: ['sweater', 'jeans', 'sneaker'],

  // Real Zara colourways (men's knitwear, Nov 2026), sampled from the centre of
  // each product photo. A tint keeps the knit's texture but averages to this.
  zaraKnits: [
    { id: 'ecru', name: 'Regular Fit Knit Sweater, Ecru', hex: '#dacdba', price: 59.9 },
    { id: 'navy', name: 'Basic Turtleneck Jumper, Navy blue', hex: '#202332', price: 59.9 },
    { id: 'marl', name: 'Basic Turtleneck Jumper, Gray marl', hex: '#4e4c4d', price: 59.9 },
    { id: 'brown', name: 'Regular Fit Knit Sweater, Brown marl', hex: '#392e2b', price: 59.9 },
    { id: 'black', name: 'Basic Turtleneck Jumper, Black', hex: '#201f20', price: 59.9 },
  ],

  // The swap seam: a soft lit line that sweeps across the body part in the
  // rail's screen direction, tied to scroll position f (0 = old, 1 = new).
  seam: { dir: [1, 0], width: 0.022, wobble: 0.006, glow: 0.55, glowColor: '#fff2dc', response: 0.55 },

  // Khronos MaterialsVariantsShoe (toe +x). variant: which of its 3 built-in colourways.
  // Size and placement live in placement.js (shared with the fitter). While
  // sneakers are on, the scan is hidden up to a little above their top.
  sneaker: { variant: 0, hideScanAboveTop: 0.025 },
  background: '#ebebea', // Zara's product-photo grey, so photo cards will float on it
  exposure: 1.0,

  light: {
    environment: 0.55,
    key: 2.4,
    keyColor: 0xfff4e8,
    keyPosition: [-1.1, 3.9, 2.3],
    fill: 0.55,
    rim: 1.6,
  },

  skin: {
    parts: ['head', 'armL', 'armR'],
    normalStrength: 1.0,
    normalFlipY: 1, // set to -1 if pores read as bumps instead of dips
    wrap: 0.32, // how far light reaches past the shadow line
    scatter: '#ff9c82', // colour of that wrapped, under-the-skin light
    hairRoughness: 0.82,
    hairLuminance: [0.05, 0.16], // linear luminance: below = hair (matte), above = skin
  },

  contactShadow: { width: 0.75, depth: 0.55 },

  camera: {
    fov: 26, // a short-tele fashion lens: flatters faces, keeps proportions honest
    margin: 1.06,
    wheelZoom: 0.0012,
    minDistance: 0.45,
    maxDistance: 7,
  },

  // Each shot frames a box of the body taken from the scan's landmarks (metres).
  shots: {
    full: { centre: (L) => [0, L.height / 2 + 0.01, 0], height: 1.98, width: 1.1, elevation: 2 },
    head: { centre: (L) => [0, L.head.center[1] + 0.005, 0], height: 0.42, width: 0.34, elevation: 1 },
    torso: { centre: (L) => [0, (L.neckBase[1] + 1.0) / 2 + 0.06, 0], height: 0.82, width: 0.7, elevation: 2 },
    legs: { centre: (L) => [0, 0.55, 0], height: 1.14, width: 0.7, elevation: 6 },
    feet: { centre: (L) => [0, 0.09, 0.03], height: 0.36, width: 0.62, elevation: 14 },
  },

  turntable: {
    radiansPerPixel: 0.0085,
    decayPerSecond: 0.05, // fraction of spin velocity left after one second
  },
}
