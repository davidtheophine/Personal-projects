// The label designs, and which bar gets which.
//
// Real beer labels aren't one thing, so neither are these: Corona is painted straight onto
// clear glass, Heineken and Stella are opaque paper with the beer showing above and below.
// Having both makes the bottle read as a real object rather than a single template with the
// text swapped.
//
// The artwork lives in assets/label-<id>.png and carries only the chrome — border, crest,
// supporting type — leaving a blank zone where the bar's name is drawn at runtime as text
// geometry. See labelText.js for why the name can't be baked.
import { BOTTLE, LABEL } from './config.js'

/**
 * `nameCentreV` is where the blank zone sits in the texture, 0 at the label's bottom edge
 * and 1 at the top — matching LatheGeometry's v, which runs along the profile.
 * `maxArcDeg` is how far round the bottle the name may run before it curves out of sight.
 */
export const DESIGNS = [
  {
    id: 'cerveza',
    ink: '#0e2a5f',
    nameCentreV: 0.525,
    maxArcDeg: 68,
    size: 0.055,
    minSize: 0.03,
    maxLines: 2,
  },
  {
    id: 'lager',
    ink: '#fcfaf6',
    nameCentreV: 0.52,
    maxArcDeg: 62,
    size: 0.05,
    minSize: 0.028,
    maxLines: 2,
  },
  {
    id: 'abbey',
    ink: '#1a2340',
    nameCentreV: 0.485,
    maxArcDeg: 58,
    size: 0.048,
    minSize: 0.027,
    maxLines: 2,
  },
  {
    id: 'stout',
    ink: '#ecd79a',
    nameCentreV: 0.515,
    maxArcDeg: 62,
    size: 0.05,
    minSize: 0.028,
    maxLines: 2,
  },
]

const BY_ID = Object.fromEntries(DESIGNS.map((d) => [d.id, d]))

/**
 * Pick a design for a bar. Deterministic on its id, so the same pub always gets the same
 * "brand" however many times you come back to it — the alternative is a bottle that
 * redesigns itself on every render, which immediately reads as a gimmick.
 */
export function designForBar(bar) {
  if (!bar) return DESIGNS[0]
  const key = String(bar.id ?? bar.name ?? '')
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return DESIGNS[Math.abs(hash) % DESIGNS.length]
}

export function designById(id) {
  return BY_ID[id] ?? DESIGNS[0]
}

/** Local y of a design's name block, and the radius to wrap it onto. */
export function namePlacement(design) {
  const bottom = LABEL.bottom * BOTTLE.height
  const top = LABEL.top * BOTTLE.height
  return {
    centreY: bottom + design.nameCentreV * (top - bottom),
    // the body is a straight cylinder through the whole label band
    radius: BOTTLE.bodyRadius + BOTTLE.wall * 0.2,
    maxWidth: (BOTTLE.bodyRadius + BOTTLE.wall * 0.2) * (design.maxArcDeg * Math.PI) / 180,
  }
}
