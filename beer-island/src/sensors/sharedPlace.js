// Where the bars are being measured from ({ lat, lon }), published by useNearbyBars, so
// useHeading can turn a magnetic heading into a true one with the local declination (WMM2025).
// Null until a position (or the fixture origin) is known.
export const sharedPlace = { current: null }
