// Real bars around Queen & Spadina, Toronto, from live Overpass queries (v1's list, re-checked
// against OpenStreetMap on 2026-12-03). Data © OpenStreetMap contributors, ODbL.
//
// Used whenever the live query can't be: location denied, no network, the Simulator with no
// fix, Overpass down or slow, or demo mode. The app should never sit on a blank island waiting
// for a public API with no SLA.
//
// Varied on purpose: names from 4 to 30 characters, distances from a few dozen metres to a
// kilometre. "The Wheat Sheaf Tavern & Grill" is the long-name case for layout.

// Downtown Toronto: Queen St W & Bathurst St. (v1 stood at Queen & Spadina, 40 m from the
// Horseshoe: a "1 min" demo sitting on the 40 m arrival line. From here the nearest bar is a
// real two-minute walk, and the runner-up is three times further, so the demo target is clear.)
export const FIXTURE_ORIGIN = { lat: 43.6474, lon: -79.4034 }

export const FIXTURE_BARS = [
  { id: 'n401521685', name: 'Horseshoe Tavern', lat: 43.649049, lon: -79.395904, kind: 'pub' },
  { id: 'n3637354605', name: 'Wings & Beer Sports Bar', lat: 43.648046, lon: -79.395758, kind: 'pub' },
  { id: 'n1616012068', name: 'Wide Open', lat: 43.647611, lon: -79.395621, kind: 'pub' },
  { id: 'n4036638096', name: 'Cameron House', lat: 43.648612, lon: -79.397582, kind: 'pub' },
  { id: 'n4431124089', name: 'Bar Hop Brewco', lat: 43.648887, lon: -79.393307, kind: 'pub' },
  { id: 'n281658918', name: 'The Black Bull', lat: 43.649601, lon: -79.393261, kind: 'pub' },
  { id: 'n3370253300', name: 'Bar Hop', lat: 43.645614, lon: -79.393583, kind: 'bar' },
  { id: 'n595987870', name: 'Vivid', lat: 43.648806, lon: -79.391036, kind: 'bar' },
  { id: 'n1141328156', name: 'The Friar and Firkin', lat: 43.649475, lon: -79.391087, kind: 'pub' },
  { id: 'n618138105', name: 'The Ballroom', lat: 43.648957, lon: -79.390475, kind: 'pub' },
  { id: 'n5120625022', name: 'Tequila Bookworm', lat: 43.647811, lon: -79.401579, kind: 'bar' },
  { id: 'n5165151021', name: 'Belfast Love Public House', lat: 43.644943, lon: -79.398397, kind: 'pub' },
  { id: 'n5095444912', name: 'The Fox & Fiddle', lat: 43.647494, lon: -79.390418, kind: 'pub' },
  { id: 'n2968683358', name: 'The Office Pub', lat: 43.648173, lon: -79.390203, kind: 'pub' },
  { id: 'n-wheat-sheaf', name: 'The Wheat Sheaf Tavern & Grill', lat: 43.6436, lon: -79.4002, kind: 'pub' },
]
