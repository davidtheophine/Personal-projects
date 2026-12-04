// The tuning panel's Envelopes: each category's mail in its own envelope (By category, the default:
// config.js CATEGORIES), every envelope its own (Mixed, as the shelf deals them), or every envelope
// in the stack the same type. Each type is one of the studio's looks
// ([direction, colourway]: look/looks.js), named as the studio names it, with the colour its chip
// shows: the envelope's own stock colour (a test keeps the two in step). Plain data, so config.js
// can list them without importing the look code.
export const ENVELOPE_TYPES = [
  { key: 'category', label: 'By category', look: 'category', swatch: null },
  { key: 'mixed', label: 'Mixed', look: null, swatch: null },
  // the aged cream stock with a red border round its flap (Studio Mono's, in the mix)
  { key: 'archive', label: 'Archive', look: ['archive', 0], swatch: '#EEE5D2' },
  // amber glassine, its gold foil showing through (Northgrid's, in the mix)
  { key: 'amberGlassine', label: 'Amber glassine', look: ['glassineGold', 4], swatch: '#EBD7AE' },
  // kraft, pressed and postmarked
  { key: 'parcelPost', label: 'Parcel post', look: ['parcelPost', 0], swatch: '#B98B5D' },
  // pink vellum, the letter seen through it
  { key: 'blushVellum', label: 'Blush vellum', look: ['blushVellum', 0], swatch: '#F2B6D4' },
  // the same vellum, sky blue
  { key: 'skyVellum', label: 'Sky vellum', look: ['blushVellum', 4], swatch: '#BCDDF3' },
  // grey glassine
  { key: 'smokeGlassine', label: 'Smoke glassine', look: ['glassineGold', 2], swatch: '#C8CACC' },
]
