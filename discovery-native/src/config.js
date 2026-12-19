// Tuned shader/grid params (baked from the web app's DialKit-tuned defaults).
export const DEFAULT_PARAMS = {
  effect: 'Metaballs', // merged blobs; each blob is a centre→edge radial gradient
  effectAmount: 0.9,
  baseRadius: 0.96,
  dominance: 1.1,
  blobOpacity: 0.34,
  flow: 0.09,
  sat: 1.2,
  bright: 0.6,
  cursorSize: 0.17,
  cursorShadow: 0.06,
  halo: 0.0,
  haloRadius: 0.03,
  haloWidth: 0.015,
  grain: 0.0,
  dotScale: 13,
  dotOpacity: 0.37,
  vignette: 0.0,
  dotGlowRadius: 0.14,
  dotGlowBoost: 1.0,
  // exact colours from Figma frame 631-142151 — each metaball is a radial
  // gradient: colX = centre (blob core), edgeX = rim.
  baseColor: '#062712',
  colTR: '#CCD823', // Pop (top-right — Frank Ocean)
  edgeTR: '#41C77D',
  colTL: '#0E629A', // Jazz (top-left)
  edgeTL: '#61C592',
  colBL: '#02D9FF', // Electronic (bottom-left)
  edgeBL: '#303B9F',
  colBR: '#681DC4', // Rock (bottom-right)
  edgeBR: '#49B1CD',
}

// The genre tile is a small icon — a touch more vibrant, finer dots, no dot-glow.
export const TILE_PARAMS = {
  ...DEFAULT_PARAMS,
  dotScale: 27,
  dotOpacity: 0.14,
  sat: 1.2,
  bright: 0.95,
  blobOpacity: 0.72,
  dominance: 1.2,
  cursorSize: 0.22,
  cursorShadow: 0,
  vignette: 0.25,
  flow: 0.03,
  grain: 0.0,
  dotGlowBoost: 0,
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

// ── Explore grid ──
// A honeycomb of round covers seen through a fisheye (Apple Watch-style): the cover in focus
// at the centre is the largest, and sizes fall off radially, smallest in the corners.
// The look is tuned live from the control panel (see TUNING below).
export const GRID = {
  base: 260, // covers are drawn at this size and scaled down (the largest focus size)
  background: '#000',
  introMs: 700, // radial reveal from the centre, once per launch
  introWaitMs: 1500, // longest wait for the on-screen covers before revealing anyway
}

export const FISHEYE = {
  // Spacing shrinks outward with the covers, but never below this fraction of the
  // spacing at the centre. Small outer covers get room around them instead of crowding in.
  spacingFloor: 0.4,
}

// Toward the screen edges covers shrink and fade further (by TUNING.corners), measured as an
// elliptical screen radius: 1 = the middle of an edge, about 1.41 = a corner.
export const EDGE = { start: 0.72, end: 1.38 }

export const FOCUS = {
  shadow: 0.45, // shadow opacity under the cover in focus
}

// Live settings, all adjustable from the control panel (sliders read and write these on the
// UI thread). Size falloff, in tiles from the centre: scale = smallest + (1 - smallest) /
// (1 + (d / falloff)^2). Positions follow the same curve, so covers stay evenly spaced.
export const TUNING = {
  focus: 182, // pt, diameter of the cover in focus
  spacing: 16, // pt, gap around the cover in focus (it shrinks outward with the covers)
  falloff: 0.75, // tiles: how far out covers stay big (lower = smaller sooner)
  smallest: 0.19, // the far covers' size, as a fraction of the focus size
  corners: 0.85, // extra shrink and fade toward the corners
  shape: 'circle', // the covers: 'circle' (glass balls), 'square' (glass tiles) or 'zoom' (balls close up, tiles zoomed out; lib/coverShape.js)
  // the circle-to-square grow into the player
  morphMs: 560,
  bounce: 0.8, // spring damping ratio: 1 = no overshoot, lower = bouncier
  squaring: 0.55, // when the circle squares off: 0 = at once, 1 = only at the very end
  // the glass ball each cover sits in (src/shader/glassBall.sksl.js)
  ior: 1.09, // how strongly the ball bends the cover (1 = flat glass)
  aberration: 0.03, // chromatic aberration: how far the colours split in that bend, as a fraction of it
  fresnel: 0.52, // how strongly the rim mirrors the room around it
  glint: 0.23, // the light's specular glint
  depth: 0.53, // darkening toward the rim, where the glass is thickest
  // the FAB's pane of glass (src/shader/glassPill.sksl.js)
  fabFrost: 5, // pt: blur of the covers seen through the pill
  fabOpacity: 0.38, // how much the glass fills in (0 = clear, 1 = solid), so the label stays legible
  dialHint: 1, // on the globe, the region dial shows it can be swiped (1 = on, 0 = off; see RegionDial)
}

export const TUNING_CONTROLS = [
  { section: 'Grid', key: 'focus', label: 'Focus size', min: 120, max: 260, step: 1, unit: 'pt' },
  { section: 'Grid', key: 'spacing', label: 'Spacing', min: 4, max: 60, step: 1, unit: 'pt' },
  { section: 'Grid', key: 'falloff', label: 'Falloff', min: 0.5, max: 3, step: 0.05, unit: 'tiles' },
  { section: 'Grid', key: 'smallest', label: 'Smallest', min: 0.15, max: 0.8, step: 0.01, unit: '%' },
  { section: 'Grid', key: 'corners', label: 'Corners', min: 0, max: 0.85, step: 0.01, unit: '%' },
  { section: 'Grid', key: 'shape', label: 'Shape', type: 'choice', options: [['circle', 'Circles'], ['square', 'Squares'], ['zoom', 'By zoom']] },
  { section: 'Grow', key: 'morphMs', label: 'Speed', min: 250, max: 1000, step: 10, unit: 'ms' },
  { section: 'Grow', key: 'bounce', label: 'Bounce', min: 0.5, max: 1, step: 0.01, unit: 'damping' },
  { section: 'Grow', key: 'squaring', label: 'Squaring', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Glass', key: 'ior', label: 'Refraction', min: 1, max: 1.9, step: 0.01, unit: '' },
  { section: 'Glass', key: 'aberration', label: 'Chromatic', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Glass', key: 'fresnel', label: 'Rim', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Glass', key: 'glint', label: 'Glint', min: 0, max: 1.5, step: 0.01, unit: '' },
  { section: 'Glass', key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'FAB', key: 'fabFrost', label: 'Frost', min: 0, max: 16, step: 0.5, unit: 'pt' },
  { section: 'FAB', key: 'fabOpacity', label: 'Opacity', min: 0, max: 0.9, step: 0.01, unit: '%' },
  { section: 'FAB', key: 'dialHint', label: 'Swipe hint', type: 'toggle' },
]

// Pinch to zoom. 1 = the TUNING look above. Zooming in scales everything up; zooming out
// shrinks it while the plane curves onto a sphere and the fisheye relaxes, until at `min` the
// grid is a globe of evenly sized covers you can spin like a maps app.
export const ZOOM = {
  min: 0.2, // the globe is complete here
  max: 2, // the cover in focus about fills the screen width
  over: 0.35, // rubber-band stiffness past either end (lower = stiffer)
  detent: 0.1, // a pinch let go within this of 1× (in log zoom, about ±10%) settles on exactly 1×
  spring: { duration: 380, dampingRatio: 1 }, // settling back inside the range (or onto 1×)
  seamMargin: 0.6, // tiles: how far behind the globe's horizon the board's wrap seam sits
  // covers fade out from this fraction of the board's half-width (in flat tiles from the
  // centre) to nothing at fadeTo, so the wrap seam never shows on the way to the globe
  fadeFrom: 0.75,
  fadeTo: 0.9,
}

// The map, zoomed out: region names fade in over the globe, and the FAB turns from the genre in
// focus into a dial of the regions.
export const EXPLORE = {
  labelsFrom: 0.75, // region names start to fade in at this zoom...
  labelsAt: 0.5, // ...and are fully in by this one
  globeIn: 0.5, // the FAB turns into the region dial below this zoom...
  globeOut: 0.6, // ...and back to the genre above this one (a gap, so it doesn't flicker)
  spin: { duration: 700, dampingRatio: 1 }, // the globe turning to a region picked on the dial
}

// Tap the FAB, close up, and the grid glides off somewhere else, a random way and a random
// distance; swipe it and it glides off the way you swiped.
export const SHUFFLE = {
  near: 1.5, // tiles: the shortest jump (past the covers next door)...
  far: 7.5, // ...and the longest (most of the way round the board)
  ms: 420, // the glide's length: this...
  msPerTile: 55, // ...plus this per tile travelled, so a long jump doesn't blur
  spread: Math.PI / 9, // a swipe's way, give or take half of this (radians), so it doesn't run down one line
  maxSpeed: 20, // tiles/s: the most of a swipe's speed the glide sets off with
}

export const SNAP = {
  throw: 0.2, // s — a flick coasts release velocity × throw, then lands on the nearest tile
  globe: 2, // throws coast this many times longer on the globe, so a flick spins it
}

export const TAP = {
  slop: 8, // pt the finger may move and still count as a tap (also where a drag starts)
  restPx: 2, // a spring this close to landing reads as resting: touching it doesn't count as stopping it
  maxMs: 250,
  spring: { duration: 400, dampingRatio: 1 }, // a tapped tile slides to the centre
  reducedMs: 160, // the same move with Reduce Motion on (ease-out)
}

export const HAPTICS = {
  minGapMs: 40, // at most one focus tick per 40 ms
}

export const FAB = {
  width: 272, // pt: the pill keeps one size; a longer label ends in an ellipsis
  height: 56,
  paddingX: 20,
  sideMargin: 32, // the pill never gets closer than this to the screen edges
  bottomGap: 12, // space above the home indicator
  labelMs: 120, // a new label at most this often while swiping (it always ends on the settled album)
  pushPt: 10, // a new label rises or drops this far into place, and the old one leaves the same way
  exitMs: 100, // the old label leaves fast (strong ease-out)...
  enterDelayMs: 50, // ...the new one starts once it's mostly gone, so the two never double up...
  enterMs: 200, // ...and settles in...
  staggerMs: 40, // ...its second line a beat behind the first
  pressScale: 0.97, // the pill gives a little under the finger...
  lean: 8, // pt: ...and leans at most this far the way it's swiped
  swipeMin: 14, // pt: a touch that travels this far (or flicks) is a swipe, not a tap
  dialGap: 34, // pt between the region dial's name slots (room either side of the focus glass)
  dialSplit: 80, // pt: a name wider than this takes two lines on the dial (Regional Mexican)
  dialLine: 18, // pt between those two lines
  dialSpring: { duration: 400, dampingRatio: 1 }, // the FAB's glass shrinking to the dial's focus glass, and back
}

// ── Glass ──
// The covers are drawn inside glass balls and the FAB is a pane of glass over them that bends
// what passes under its rim (both are Skia shaders, in src/shader/). The balls' look is tunable
// from the control panel's Glass tab (TUNING above); the rest is here.
export const GLASS = {
  light: [-0.45, -0.65], // where the light is, on screen (x right, y down, -1..1): the glint sits up-left
  pillBezel: 14, // pt: how far in from its edge the pill's rim curves
  pillBend: 10, // pt: how far the rim pulls the view inward at the very edge
  pillAberration: 0.25, // the colour split of that bend (its frost and opacity are in TUNING)
  dialReach: 170, // pt from the middle: the region dial's names on the bare surface fade out by here
  // a cover as a square tile (TUNING.shape): a rounded square of glass, flat in the middle and
  // curving down at its edge like the ball's rim (glassBall.sksl.js's `corner`)
  tileCorner: 0.42, // its corner radius, as a fraction of half its width
  tileFit: 0.88, // its width against the ball's: about the ball's area, and clear of the next row
  shapeFrom: 0.1, // with Shape 'By zoom', covers start squaring off as the grid curves past here
  shapeTo: 0.9, // (zoomShape's g: 0 flat … 1 the globe), and are tiles from here on
  loading: '#1c1c1e', // a cover's disc until its image arrives
}

// ── Player ──
export const PLAYER = {
  // the grow and shrink springs come from TUNING (morphMs, bounce); the shrink never bounces
  reducedMs: 220, // Reduce Motion: the player fades in place instead
  corner: 8, // the full-size art's corner radius
  pinchGain: 1.6, // how fast a pinch-in folds the player back toward the grid
  pinchCommit: 0.82, // release below this pinch scale (or pinch in quickly) to close
  margin: 24, // cover and controls inset from the screen sides
  green: '#1ED760',
}
