// Every tunable lives here. The panel is generated from CONTROLS; presets are partial PARAMS.
// Units: pt (React Native points, ~0.18 mm on an iPhone at 1:1), seconds, degrees.

// The defaults are David's tune from the phone (2026-11-07 Metro log, `[sand-params]`), except
// dryTime: 120 s left every wash as a dark patch for two minutes.
export const PARAMS = {
  // Sand
  sandHue: 0.106, // 0 = red, 0.15 = yellow
  sandSat: 0.39,
  sandBright: 0.96,
  grainSize: 1.3, // pt, one grain (~0.25 mm, medium beach sand)
  speckle: 0.39, // dark minerals and bright shell bits
  sparkle: 1.11, // glints off quartz facets
  clumps: 0.21, // mid-scale lumpiness of the surface
  rippleHeight: 24, // pt
  rippleScale: 345, // pt, ripple wavelength
  rippleAngle: 41, // degrees
  // Wet
  wetness: 0.06, // 0 dry, 1 saturated
  seaGradient: 0.48, // extra wetness toward the sea (the top)
  sheen: 0.35, // wet specular + water film
  puddles: 0, // water pooling in the hollows of wet sand
  dryTime: 3, // s until sand the water washed over looks dry again
  // Light
  sunHeight: 25, // degrees above the horizon
  sunDirection: 210, // degrees, 0 = from the right, 90 = from the bottom
  warmth: 0.67, // 0 neutral daylight, 1 deep golden hour
  exposure: 0.82,
  shadowSoftness: 0.5,
  sky: 0.5, // sky fill light
  clouds: 0.35, // how much of the sky is cloud: their shadows drift over the beach
  cloudSize: 760, // pt across a cloud's shadow
  cloudSpeed: 24, // pt/s
  // Draw
  brushSize: 48, // pt, a fingertip at 1:1 (the size at a medium press)
  depth: 14, // pt
  berm: 0.4, // sand pushed up beside the groove, as a fraction of the depth
  crumbs: 0.25,
  pressDeepen: 0.6, // how much a held finger keeps sinking
  pressSize: 0.75, // how much pressing longer or moving slower widens and deepens the line
  drawHaptics: 1, // feel the sand while drawing (iPhone)
  stick: 1, // a piece of driftwood lies on the beach: tap it to draw with it
  stickWidth: 9, // pt, the stick's tip (and so its line)
  // Wave
  reach: 1.4, // a full wash, as a fraction of the distance from the shoreline to the bottom
  waveSpeed: 1.64,
  ragged: 0.71, // how lobed and cusped the front is
  waterDepth: 0.79, // swash sheet thickness
  erase: 1.67, // how hard the water smooths the sand
  idleLaps: 0.68, // the sea keeps running up and back at the top while you draw
  lapReach: 0.6, // how far those idle laps come up the beach (1 = as far as they used to)
  waterHaptics: 1, // feel the water: the pull, the rush, the turn, the fizz of the backwash (iPhone)
  // Water
  clarity: 0.41,
  waterHue: 0.62, // 0.3 green ... 0.62 blue
  turbidity: 1, // churned-up sand and bubbles
  refraction: 1.5,
  caustics: 1,
  glitter: 2,
  // Foam
  foam: 0.7,
  laceScale: 31.5, // pt, size of the foam cells
  rimWidth: 30, // pt, the foam roll along the leading edge
  bubbles: 1,
  linger: 0, // s, how long leftover foam stays on the sand (0 = a wave leaves the beach clean)
  // View
  renderScale: 1,
  tiltGlints: 1,
  cameraHeight: 2000, // pt, virtual camera height for view-dependent sheen
  stats: 0,
}

// The original golden-hour look. The mood-board presets are written on top of this, so they
// look the same whatever the defaults are tuned to.
export const LOOK_BASE = {
  ...PARAMS,
  sandHue: 0.09, sandSat: 0.42, sandBright: 0.76, grainSize: 1.5, speckle: 0.35, sparkle: 0.6,
  clumps: 0.45, rippleHeight: 2.5, rippleScale: 230, rippleAngle: 12,
  wetness: 0.55, seaGradient: 0.35, sheen: 0.6, puddles: 0.5, dryTime: 3,
  sunHeight: 22, sunDirection: 235, warmth: 0.7, exposure: 1.0, shadowSoftness: 0.35, sky: 0.5,
  crumbs: 0.6, reach: 1.12, waveSpeed: 1.0, ragged: 0.55, waterDepth: 1.0, erase: 1.0, idleLaps: 0.5,
  clarity: 0.6, waterHue: 0.5, turbidity: 0.45, refraction: 0.6, caustics: 0.3, glitter: 0.6,
  foam: 0.7, laceScale: 16, rimWidth: 9, bubbles: 0.5, linger: 0, cameraHeight: 700,
}

// Panel schema. `derive: true` marks settings that change the terrain or its shadows.
export const CONTROLS = [
  { section: 'Sand', key: 'sandHue', label: 'Hue', min: 0.02, max: 0.14, step: 0.002, unit: '' },
  { section: 'Sand', key: 'sandSat', label: 'Saturation', min: 0, max: 0.9, step: 0.01, unit: '%' },
  { section: 'Sand', key: 'sandBright', label: 'Brightness', min: 0.2, max: 1, step: 0.01, unit: '%' },
  { section: 'Sand', key: 'grainSize', label: 'Grain size', min: 0.6, max: 4, step: 0.05, unit: 'pt' },
  { section: 'Sand', key: 'speckle', label: 'Speckle', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Sand', key: 'sparkle', label: 'Sparkle', min: 0, max: 2, step: 0.01, unit: '' },
  { section: 'Sand', key: 'clumps', label: 'Clumps', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Sand', key: 'rippleHeight', label: 'Ripples', min: 0, max: 24, step: 0.1, unit: 'pt', derive: true },
  { section: 'Sand', key: 'rippleScale', label: 'Ripple size', min: 60, max: 600, step: 5, unit: 'pt', derive: true },
  { section: 'Sand', key: 'rippleAngle', label: 'Ripple angle', min: -90, max: 90, step: 1, unit: '°', derive: true },

  { section: 'Wet', key: 'wetness', label: 'Wetness', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wet', key: 'seaGradient', label: 'Toward sea', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wet', key: 'sheen', label: 'Sheen', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wet', key: 'puddles', label: 'Puddles', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wet', key: 'dryTime', label: 'Dries in', min: 2, max: 60, step: 0.5, unit: 's' },

  { section: 'Light', key: 'sunHeight', label: 'Sun height', min: 5, max: 85, step: 1, unit: '°', derive: true },
  { section: 'Light', key: 'sunDirection', label: 'Sun from', min: 0, max: 360, step: 1, unit: '°', derive: true },
  { section: 'Light', key: 'warmth', label: 'Warmth', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Light', key: 'exposure', label: 'Exposure', min: 0.3, max: 2.5, step: 0.01, unit: '' },
  { section: 'Light', key: 'shadowSoftness', label: 'Soft shadow', min: 0, max: 1, step: 0.01, unit: '%', derive: true },
  { section: 'Light', key: 'sky', label: 'Sky fill', min: 0, max: 1.5, step: 0.01, unit: '' },
  { section: 'Light', key: 'clouds', label: 'Clouds', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Light', key: 'cloudSize', label: 'Cloud size', min: 250, max: 2500, step: 10, unit: 'pt' },
  { section: 'Light', key: 'cloudSpeed', label: 'Cloud speed', min: 0, max: 120, step: 1, unit: 'pt/s' },

  { section: 'Draw', key: 'brushSize', label: 'Brush size', min: 12, max: 120, step: 1, unit: 'pt' },
  { section: 'Draw', key: 'pressSize', label: 'Press → size', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Draw', key: 'depth', label: 'Depth', min: 2, max: 30, step: 0.5, unit: 'pt' },
  { section: 'Draw', key: 'berm', label: 'Pile-up', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Draw', key: 'crumbs', label: 'Crumbs', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Draw', key: 'pressDeepen', label: 'Press sink', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Draw', key: 'stickWidth', label: 'Stick tip', min: 4, max: 20, step: 0.5, unit: 'pt' },
  { section: 'Draw', key: 'stick', label: 'Stick', type: 'toggle' },
  { section: 'Draw', key: 'drawHaptics', label: 'Haptics', type: 'toggle' },

  { section: 'Wave', key: 'reach', label: 'Reach', min: 0.3, max: 1.4, step: 0.01, unit: '%' },
  { section: 'Wave', key: 'waveSpeed', label: 'Speed', min: 0.4, max: 2, step: 0.01, unit: '×' },
  { section: 'Wave', key: 'ragged', label: 'Ragged edge', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wave', key: 'waterDepth', label: 'Water depth', min: 0.2, max: 2, step: 0.01, unit: '×' },
  { section: 'Wave', key: 'erase', label: 'Erase', min: 0.2, max: 2, step: 0.01, unit: '×' },
  { section: 'Wave', key: 'idleLaps', label: 'Idle laps', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Wave', key: 'lapReach', label: 'Lap reach', min: 0.15, max: 1.5, step: 0.01, unit: '×' },
  { section: 'Wave', key: 'waterHaptics', label: 'Haptics', type: 'toggle' },

  { section: 'Water', key: 'clarity', label: 'Clarity', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Water', key: 'waterHue', label: 'Tint', min: 0.3, max: 0.66, step: 0.005, unit: '' },
  { section: 'Water', key: 'turbidity', label: 'Turbidity', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Water', key: 'refraction', label: 'Refraction', min: 0, max: 1.5, step: 0.01, unit: '' },
  { section: 'Water', key: 'caustics', label: 'Caustics', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Water', key: 'glitter', label: 'Glitter', min: 0, max: 2, step: 0.01, unit: '' },

  { section: 'Foam', key: 'foam', label: 'Amount', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Foam', key: 'laceScale', label: 'Lace size', min: 6, max: 48, step: 0.5, unit: 'pt' },
  { section: 'Foam', key: 'rimWidth', label: 'Rim', min: 2, max: 30, step: 0.5, unit: 'pt' },
  { section: 'Foam', key: 'bubbles', label: 'Bubbles', min: 0, max: 1, step: 0.01, unit: '%' },
  { section: 'Foam', key: 'linger', label: 'Linger', min: 0, max: 30, step: 0.5, unit: 's' },

  { section: 'View', key: 'renderScale', label: 'Resolution', min: 0.5, max: 1, step: 0.05, unit: '%' },
  { section: 'View', key: 'cameraHeight', label: 'Camera', min: 200, max: 2000, step: 10, unit: 'pt' },
  { section: 'View', key: 'tiltGlints', label: 'Tilt glints', type: 'toggle' },
  { section: 'View', key: 'stats', label: 'Stats', type: 'toggle' },
]

export const SECTIONS = [...new Set(CONTROLS.map((c) => c.section))]

// Looks. `values` are complete: "Your tune" is PARAMS; the mood-board looks sit on LOOK_BASE.
const look = (partial) => ({ ...LOOK_BASE, ...partial })
export const PRESETS = [
  { id: 'yours', label: 'Your tune', values: { ...PARAMS } },
  { id: 'golden', label: 'Golden hour', values: look({}) },
  {
    id: 'dry',
    label: 'Dry ripples',
    values: look({
      sandHue: 0.104, sandSat: 0.4, sandBright: 0.84, grainSize: 1.3, speckle: 0.22, sparkle: 0.85,
      clumps: 0.3, rippleHeight: 16, rippleScale: 150, rippleAngle: -38,
      wetness: 0.06, seaGradient: 0.12, sheen: 0.1, puddles: 0,
      sunHeight: 26, sunDirection: 210, warmth: 0.5, exposure: 1.05, shadowSoftness: 0.5, clouds: 0.2,
      crumbs: 0.25, idleLaps: 0.3,
    }),
  },
  {
    id: 'wetshore',
    label: 'Wet shore',
    values: look({
      sandHue: 0.075, sandSat: 0.5, sandBright: 0.58, speckle: 0.4, sparkle: 0.7,
      rippleHeight: 1.2, rippleScale: 140, rippleAngle: 4,
      wetness: 0.82, seaGradient: 0.3, sheen: 0.8, puddles: 0.7,
      sunHeight: 32, sunDirection: 250, warmth: 0.45, sky: 0.65,
      foam: 0.85, idleLaps: 0.75, turbidity: 0.45,
    }),
  },
  {
    id: 'darkwet',
    label: 'Dark wet',
    values: look({
      sandHue: 0.068, sandSat: 0.36, sandBright: 0.4, speckle: 0.6, sparkle: 1.25, grainSize: 1.35,
      rippleHeight: 0.6, wetness: 0.95, seaGradient: 0.1, sheen: 0.9, puddles: 0.6,
      sunHeight: 58, sunDirection: 260, warmth: 0.15, exposure: 1.15, sky: 0.9, shadowSoftness: 0.6, clouds: 0.55,
      foam: 0.8, clarity: 0.45, waterHue: 0.5, turbidity: 0.3,
    }),
  },
]

// The sea band: touches that start here pull the water instead of drawing. It sits below the
// status bar because iOS keeps swipes from the very top edge for Notification/Control Center.
export const SEA = {
  bandHeight: 110, // pt, below the top safe-area inset
  shoreOffset: 62, // pt below the inset where the idle waterline rests
}

export const GESTURE = {
  holdMs: 70, // a stroke waits this long so a late second finger can't leave a mark
  twoFingerDistance: 60, // pt both fingers must travel down for a full wash
}

// Dev-only helpers. The magenta backdrop sits behind the GL view; if it ever shows, a pass
// left alpha below 1 (a leaked colorMask, usually). A published update (npm run share) is a
// production build: __DEV__ is false there, so these are off for the people it's shared with.
const isDev = typeof __DEV__ !== 'undefined' && __DEV__
export const DEV = {
  backdrop: isDev ? '#ff00ff' : '#1a120b',
  sendFrame: isDev, // the panel's Send button posts to scripts/phone-frames.mjs on the Mac serving Metro
}
