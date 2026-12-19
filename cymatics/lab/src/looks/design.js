// The Look Lab's designs: how the salt on the plate is shown, grain by grain (render/Particles.js).
// A look is plain settings (saved, copied, sent by Claude through the inbox); lookOf() turns one
// into what the renderer takes.
//
// After two of David's references (2026-12-09): a dot painting in rings of blues on black, with a
// white band and a few accent dots; and a halo of glitter on a night-blue sky, every particle a
// hard point, the bright ones throwing thin rays out from the middle, their colours parting at the
// tips. He was "especially captivated by the second… the shiny particles… that level of stunning
// detail", so the shiny looks come first. Not the references' disc: the figure is the plate's, and
// its edge dissolves (David: "I don't want the disc shape to be clear").
//
// Position runs through everything: a grain's colour comes from where it lies (in a line or loose,
// near the middle or far, its angle round it, its plate) and so does its glint (the light's angle
// to its facet, from where the light is to where the grain is). No orange anywhere (his rule).
//
// Grounds (David, 2026-12-10: the dark coloured ones "just not all that good-looking", Black kept, and
// "darker material on lighter colors… like how we have for the ink"): Black for light, and three pale
// grounds for paint, where dots in a deep palette (Graphite, Iron, Cobalt) lie dark on them.
import { srgbToLinear } from './colour.js'

/** Palettes, from the loose salt's end to the lines' end (sRGB): dark → bright for light on black, pale →
 *  deep for paint on a light ground. Accents: a few spots in another colour, as a painter's. */
export const PALETTES = {
  moon: { label: 'Moon', swatches: ['#3f5f9e', '#6d8cc8', '#a9bfe8', '#dfe8fa', '#ffffff'] },
  night: {
    label: 'Night',
    swatches: ['#0a1747', '#14307f', '#2350b5', '#3f74d6', '#6f97e8', '#a5bdf4', '#d9e4fc', '#fbfdff'],
    accents: ['#ff6fae', '#8be8ff', '#c49bff', '#e8f08c'],
  },
  silver: { label: 'Silver', swatches: ['#1f2532', '#4b5466', '#8f99ab', '#d2d8e2', '#ffffff'] },
  ice: { label: 'Ice', swatches: ['#062430', '#0b4b5f', '#1d86a0', '#5cc6dc', '#b8eef7', '#f4feff'], accents: ['#c9b6ff', '#ffffff'] },
  lilac: { label: 'Lilac', swatches: ['#1c0f33', '#3b2068', '#6c44a8', '#a17fd8', '#d6c4f4', '#fbf6ff'], accents: ['#ff7fb8', '#7fd8ff'] },
  foil: { label: 'Foil', swatches: ['#ff8fc8', '#c39bff', '#7fb2ff', '#6fe7ff', '#8ff5c8'] },
  inks: { label: 'Three inks', swatches: ['#ff4f9a', '#4a78ff', '#e8eefc'] },
  // paint for the light grounds, pale in the haze, deepest in the lines
  graphite: { label: 'Graphite', swatches: ['#b4b7bd', '#878b93', '#5d6169', '#3a3d44', '#1d1f24'] },
  iron: { label: 'Iron', swatches: ['#5d636c', '#3e434a', '#272a30', '#16181c', '#0a0b0d'] },
  cobalt: { label: 'Cobalt', swatches: ['#c6d4f3', '#8ea7e2', '#5478cb', '#2b4fa8', '#14307c'] },
}

/** The ground the particles lie on: plain, no glow. Black for light; the pale ones for paint. */
export const GROUNDS = {
  black: { label: 'Black', hex: '#050507' },
  paper: { label: 'Paper', hex: '#f3f2ee', light: true }, // the Gallery's Ink prints' cotton
  porcelain: { label: 'Porcelain', hex: '#eceff2', light: true },
  aluminium: { label: 'Aluminium', hex: '#c9cdd2', light: true },
}

export const FORMS = [
  ['spark', 'Sparks'],
  ['dot', 'Dots'],
  ['bead', 'Beads'],
  ['salt', 'Salt'],
]
export const PLACES = [
  ['grains', 'As they lie'],
  ['painted', 'Painted'],
  ['rings', 'In rings'],
]
export const COLOUR_BY = [
  ['lines', 'Lines'],
  ['middle', 'Middle'],
  ['around', 'Around'],
  ['plates', 'Plates'],
]
export const LIGHTS = [
  ['overhead', 'Overhead'],
  ['side', 'Low, side'],
  ['circling', 'Circling'],
]
export const STARS = [
  ['none', 'None'],
  ['rays', 'Rays'],
  ['cross', 'Cross'],
  ['six', 'Six'],
]

const BASE = {
  kind: 'halo',
  // Particles
  form: 'spark', // 'spark' | 'dot' | 'bead' | 'salt' (the rig's photograph)
  place: 'grains', // dots and beads: 'grains' (where each grain lies) | 'painted' | 'rings'
  size: 0.6, // px on a plate 600 px wide: a spark's width, a dot's diameter
  drawn: 1, // dots and beads where the grains lie: one in this many is drawn (sparks thin themselves)
  spacing: 9, // painted, in rings: dot to dot, px on a 600 px plate
  vary: 0.9, // sparks: how unevenly bright (0 all alike)
  smear: 0.6, // sparks: drawn out along the rays from the middle (0 round)
  moving: 0.55, // a hopping grain's brightness against a still one's
  edge: 'dissolve', // 'plate' (its square shows) | 'dissolve' (grains thin out toward it)
  // Colour
  colourBy: 'lines', // 'lines' | 'middle' | 'around' | 'plates'
  palette: 'moon',
  bands: 1, // the palette repeats this many times
  mix: 0.12, // each grain's own step along the palette
  accents: 0, // the share of grains in an accent colour
  loose: 0.35, // loose salt's brightness against a line's (or its share of the dots)
  // Shine
  shine: 0.55, // how many grains catch the light
  light: 'overhead', // 'overhead' | 'side' | 'circling'
  star: 'rays', // 'none' | 'rays' | 'cross' | 'six'
  starLen: 100, // a bright point's spike, px on a 600 px plate (rays: at the plate's edge)
  prism: 0.6, // the colours parting in the glints
  // Picture
  ground: 'black',
  ev: 0, // brightness, stops
}

const T = (kind, o) => ({ ...BASE, kind, ...o })

/** The looks to start from, the shiny ones first. Each a coherent look, distinctly its own. */
export const TEMPLATES = [
  {
    key: 'halo',
    label: 'Halo',
    line: 'Glitter on black: every grain a hard point, most dim, a few bright; the glints throw thin rays out from the middle, their colours parting at the tips.',
    design: T('halo', {}),
  },
  {
    key: 'starlight',
    label: 'Starlight',
    line: 'Silver points on black under a low light from one side, so one side of the figure sparkles most; each glint a four-point star, as through a star filter.',
    design: T('starlight', { size: 0.7, vary: 0.85, smear: 0, palette: 'silver', loose: 0.16, shine: 0.45, light: 'side', star: 'cross', starLen: 30, prism: 0.3, ground: 'black' }),
  },
  {
    key: 'glitter',
    label: 'Glitter',
    line: 'Holographic glitter: the colour turns round the middle, a light circles the plate, and the grains it passes flash six-point stars in foil colours.',
    design: T('glitter', { size: 0.8, vary: 0.6, smear: 0, colourBy: 'around', palette: 'foil', mix: 0.08, loose: 0.3, shine: 0.8, light: 'circling', star: 'six', starLen: 18, prism: 1, ground: 'black' }),
  },
  {
    key: 'painting',
    label: 'Dot painting',
    line: 'A dot painting: one dot of paint per spot, never touching, white in the lines and deepening to navy away from them, with a few dots of pink, cyan, lilac and lime.',
    design: T('painting', { form: 'dot', place: 'painted', size: 7.6, spacing: 9, colourBy: 'lines', palette: 'night', mix: 0.35, accents: 0.035, loose: 0.35, shine: 0, star: 'none', ground: 'black' }),
  },
  {
    key: 'beads',
    label: 'Beads',
    line: 'Glass beads where the grains lie, lilac to white out from the middle in two bands, a light circling so their highlights turn and a few catch it.',
    design: T('beads', { form: 'bead', place: 'grains', drawn: 40, size: 5, colourBy: 'middle', palette: 'lilac', bands: 2, mix: 0.2, accents: 0.02, loose: 0.3, shine: 0.35, light: 'circling', star: 'cross', starLen: 14, prism: 0.4, ground: 'black' }),
  },
  {
    key: 'inks',
    label: 'Three inks',
    line: 'Each plate in its own ink, pink, blue and white, their figures laid over each other in one exposure.',
    design: T('inks', { form: 'dot', place: 'grains', drawn: 20, size: 2.6, colourBy: 'plates', palette: 'inks', mix: 0, loose: 0.3, shine: 0, star: 'none', ground: 'black' }),
  },
  {
    key: 'graphite',
    label: 'Graphite',
    line: 'Graphite on paper: the figure in small dots of pencil lead, darkest where the salt lies thickest and pale in the haze, a few grains catching a low light from the side, as a pencil line shines.',
    design: T('graphite', { form: 'dot', place: 'grains', drawn: 6, size: 1.6, colourBy: 'lines', palette: 'graphite', mix: 0.3, loose: 0.45, shine: 0.25, light: 'side', star: 'none', prism: 0, moving: 0.6, ground: 'paper' }),
  },
  {
    key: 'iron',
    label: 'Iron',
    line: 'Iron filings on aluminium: near-black grains crowding into the lines, a few of them catching the light in small crosses.',
    design: T('iron', { form: 'dot', place: 'grains', drawn: 4, size: 1.4, colourBy: 'lines', palette: 'iron', mix: 0.2, loose: 0.55, shine: 0.5, light: 'overhead', star: 'cross', starLen: 10, prism: 0, moving: 0.6, ground: 'aluminium' }),
  },
  {
    key: 'porcelain',
    label: 'Porcelain',
    line: 'Cobalt on porcelain: a painter’s dots, one per spot and never touching, pale blue in the haze and deepening to cobalt in the lines, like blue-and-white china.',
    design: T('porcelain', { form: 'dot', place: 'painted', size: 6.4, spacing: 8, colourBy: 'lines', palette: 'cobalt', mix: 0.3, accents: 0, loose: 0.35, shine: 0, star: 'none', ground: 'porcelain' }),
  },
  {
    key: 'salt',
    label: 'Salt',
    line: 'The Pattern Rig’s photograph of the salt on its steel plate, to compare.',
    design: T('salt', { form: 'salt', ground: 'black' }),
  },
]

const RANGES = {
  size: [0.5, 12],
  drawn: [1, 256],
  spacing: [4, 24],
  vary: [0, 1],
  smear: [0, 6],
  moving: [0.1, 1],
  bands: [1, 8],
  mix: [0, 1],
  accents: [0, 0.1],
  loose: [0, 1],
  shine: [0, 1],
  starLen: [4, 160],
  prism: [0, 1],
  ev: [-2, 2],
}
const ENUMS = {
  form: FORMS.map((x) => x[0]),
  place: PLACES.map((x) => x[0]),
  colourBy: COLOUR_BY.map((x) => x[0]),
  light: LIGHTS.map((x) => x[0]),
  star: STARS.map((x) => x[0]),
  edge: ['plate', 'dissolve'],
  palette: Object.keys(PALETTES),
  ground: Object.keys(GROUNDS),
}

/** Fill in a look from a saved file or the inbox: defaults for anything missing, in range. */
export function normalize(d) {
  const out = { ...BASE, ...(d || {}) }
  for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = Number(out[k])
    out[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : BASE[k]
  }
  for (const [k, list] of Object.entries(ENUMS)) if (!list.includes(out[k])) out[k] = BASE[k]
  if (!TEMPLATES.some((t) => t.key === out.kind)) out.kind = BASE.kind
  return out
}

const same = (a, b) => Object.keys(BASE).every((k) => a[k] === b[k])
const FORM_WORDS = { spark: 'Sparks', dot: 'Dots', bead: 'Beads', salt: 'Salt' }
const STAR_WORDS = { none: '', rays: 'rays', cross: 'cross stars', six: 'six-point stars' }
const BY_WORDS = { lines: 'by the lines', middle: 'from the middle', around: 'round the middle', plates: 'by plate' }

/** A look's name: its template's, while it is one; otherwise what it is. */
export function nameOf(d) {
  const t = TEMPLATES.find((x) => same(x.design, d))
  if (t) return t.label
  if (d.form === 'salt') return 'Salt'
  const form = d.form === 'dot' && d.place === 'painted' ? 'Painted dots' : d.form === 'dot' && d.place === 'rings' ? 'Dots in rings' : FORM_WORDS[d.form]
  const parts = [form, PALETTES[d.palette]?.label, BY_WORDS[d.colourBy]]
  if (d.shine > 0 && d.star !== 'none') parts.push(STAR_WORDS[d.star])
  return parts.filter(Boolean).join(' · ')
}

const hexes = (list) => (list || []).map(srgbToLinear)
const EDGE = 0.12 // the dissolve: plate units in from the edge

/** What the renderer takes (render/Particles.js) for a look. */
export function lookOf(d) {
  const P = PALETTES[d.palette] ?? PALETTES.moon
  return {
    form: d.form,
    place: d.place,
    size: d.size,
    stride: Math.max(1, Math.round(d.drawn)),
    spacing: d.spacing,
    vary: d.vary,
    smear: d.star === 'rays' ? d.smear : d.smear * 0.5,
    moveDim: d.moving,
    edge: d.edge === 'dissolve' ? EDGE : 0,
    colourBy: d.colourBy,
    palette: hexes(P.swatches),
    accent: hexes(P.accents),
    accents: d.accents,
    bands: d.bands,
    mix: d.mix,
    loose: d.loose,
    shine: d.shine,
    light: d.light,
    star: d.star,
    starLen: d.starLen,
    starTurn: 12,
    prism: d.prism,
    beadShine: 0.85,
    ev: d.ev,
    ground: srgbToLinear(GROUNDS[d.ground]?.hex ?? '#050507'),
    gather: [1.2, 4],
  }
}

/** The ground's CSS colour, for the stage behind the canvas. */
export const groundHex = (d) => GROUNDS[d.ground]?.hex ?? '#050507'
