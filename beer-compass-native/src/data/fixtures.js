// Real bars, from a live Overpass query centred on Queen & Spadina in Toronto.
//
// Used whenever the live query can't be: location permission denied, no network, a
// simulator with no GPS, or Overpass being slow. The app should never sit on a blank
// screen waiting for a public API with no SLA.
//
// Regenerate with:  node ../beer-compass/scripts/probe-bars.mjs --fixtures

export const FIXTURE_ORIGIN = { lat: 43.6487, lon: -79.396 }

export const FIXTURE_BARS = [
  { id: 'n401521685', name: 'Horseshoe Tavern', lat: 43.649049, lon: -79.395904, kind: 'pub' },
  { id: 'n3637354605', name: 'Wings & Beer Sports Bar', lat: 43.648046, lon: -79.395758, kind: 'pub' },
  { id: 'n1616012068', name: 'Wide Open', lat: 43.647611, lon: -79.395621, kind: 'pub' },
  { id: 'n4036638096', name: 'Cameron House', lat: 43.648612, lon: -79.397582, kind: 'pub' },
  { id: 'n4431124089', name: 'Bar Hop Brewco', lat: 43.648887, lon: -79.393307, kind: 'pub' },
  { id: 'n281658918', name: 'The Black Bull', lat: 43.649601, lon: -79.393261, kind: 'pub', patio: true },
  { id: 'n3370253300', name: 'Bar Hop', lat: 43.645614, lon: -79.393583, kind: 'bar', patio: true },
  { id: 'n595987870', name: 'Vivid', lat: 43.648806, lon: -79.391036, kind: 'bar' },
  { id: 'n1141328156', name: 'The Friar and Firkin', lat: 43.649475, lon: -79.391087, kind: 'pub', patio: true },
  { id: 'n618138105', name: 'The Ballroom', lat: 43.648957, lon: -79.390475, kind: 'pub' },
  { id: 'n5120625022', name: 'Tequila Bookworm', lat: 43.647811, lon: -79.401579, kind: 'bar' },
  { id: 'n5165151021', name: 'Belfast Love Public House', lat: 43.644943, lon: -79.398397, kind: 'pub' },
  { id: 'n5095444912', name: 'The Fox & Fiddle', lat: 43.647494, lon: -79.390418, kind: 'pub', patio: true },
  { id: 'n2968683358', name: 'The Office Pub', lat: 43.648173, lon: -79.390203, kind: 'pub' },
]
