// The bottle's look: one flat, JSON-safe object (a "design" in the lab's terms).
//
// Shared by the app (Metro) and the lab (Vite): plain JS, no React, no platform code.
// The lab's aspects own groups of these fields; the app bakes one look (DEFAULT_LOOK, or the
// one David saves). Every field has a default here, so a partial look is always valid:
// normalizeLook() fills the gaps and clamps the numbers.

// ---------------------------------------------------------------------------------------------
// Kinds: the template identity. A kind picks the bottle's profile and its glass.
// ---------------------------------------------------------------------------------------------
export const KINDS = {
  longneck: { label: 'Clear longneck', profile: 'longneck', glass: 'flint' },
  tallclear: { label: 'Tall clear', profile: 'tallclear', glass: 'flint' },
  steinie: { label: 'Steinie', profile: 'steinie', glass: 'flint' },
  heritage: { label: 'Heritage ale', profile: 'heritage', glass: 'flint' },
  belgian: { label: 'Belgian', profile: 'belgian', glass: 'flint' },
  euro: { label: 'Euro half-litre', profile: 'euro', glass: 'flint' },
  swingtop: { label: 'Swing-top', profile: 'swingtop', glass: 'flint' },
  greenneck: { label: 'Green longneck', profile: 'longneck', glass: 'green' },
}

// Embossing pressed into the glass: a normal pattern on the outer surface, so it catches the
// light and bends what's behind it, without changing the silhouette.
//   ribs      vertical flutes round the body, like an old soda bottle
//   band      a diamond-knurled band below the shoulder
//   dimples   hobnail: rows of shallow dimples over the body
//   swirl     twisted flutes spiralling up the body and over the shoulder (David's reference)
//   hammered  big soft facets in staggered columns, like hand-beaten glass (his reference)
//   facets    a cut-crystal prism: flat panels round the body with crisp edges between
//   waves     rings round the body that rise and fall, like poured water
// Order matters: the shader takes the index.
export const EMBOSS = {
  none: { label: 'Smooth' },
  ribs: { label: 'Ribbed' },
  band: { label: 'Diamond band' },
  dimples: { label: 'Hobnail' },
  swirl: { label: 'Swirl' },
  hammered: { label: 'Hammered' },
  facets: { label: 'Cut facets' },
  waves: { label: 'Waves' },
}

// Glass: absorption per mm of glass travelled (linear RGB), so the colour grows with thickness.
// Clear "flint" glass is faintly green where it's thick: at the heel and the silhouette.
export const GLASS = {
  flint: { label: 'Clear', absorb: [0.0048, 0.0016, 0.0044] },
  green: { label: 'Green', absorb: [0.15, 0.04, 0.17] },
  amber: { label: 'Amber', absorb: [0.05, 0.14, 0.36] },
}

// Beer: Beer–Lambert absorption per mm (linear RGB) and a little scattering (haze).
// Pale lager through 56 mm of body: about (0.85, 0.55, 0.12) transmitted.
export const BEER = {
  pale: { label: 'Pale lager', absorb: [0.0017, 0.0108, 0.05], scatter: [1.0, 0.86, 0.46] },
  golden: { label: 'Golden', absorb: [0.0021, 0.0135, 0.064], scatter: [1.0, 0.82, 0.4] },
  pils: { label: 'Pilsner', absorb: [0.0013, 0.0082, 0.04], scatter: [1.0, 0.9, 0.55] },
  hazy: { label: 'Hazy wheat', absorb: [0.002, 0.0118, 0.054], scatter: [1.0, 0.88, 0.55] },
}

// Light: the studio rig, symmetric about the lens so every bearing looks right.
//   rim   ring of light behind the bottle: bright edges down both sides (dark-field glass)
//   key   soft ring in front: the long gloss along the body
//   glow  hidden card straight behind: only light through the beer reaches the lens
//   top   a softbox above, the one asymmetric light: its highlight glides as the bottle turns
export const RIGS = {
  studio: { label: 'Studio', warm: [1.0, 0.98, 0.95], card: [1.0, 0.93, 0.8] },
  warm: { label: 'Warm', warm: [1.0, 0.9, 0.78], card: [1.0, 0.9, 0.72] },
  cool: { label: 'Cool', warm: [0.86, 0.94, 1.0], card: [0.95, 0.97, 1.0] },
}

// Caps: crown caps, pressed tin-plate. `metal` 1 is bare brushed metal, 0 a painted cap.
export const CAPS = {
  silver: { label: 'Silver', color: [0.8, 0.81, 0.83], metal: 1 },
  gold: { label: 'Gold', color: [0.86, 0.69, 0.34], metal: 1 },
  black: { label: 'Black', color: [0.035, 0.035, 0.04], metal: 0.35 },
  white: { label: 'White', color: [0.86, 0.86, 0.84], metal: 0.2 },
  navy: { label: 'Navy', color: [0.06, 0.1, 0.24], metal: 0.4 },
  red: { label: 'Red', color: [0.5, 0.05, 0.05], metal: 0.4 },
  green: { label: 'Green', color: [0.05, 0.22, 0.12], metal: 0.4 },
}

// ---------------------------------------------------------------------------------------------
// The fields, their defaults and ranges.
// ---------------------------------------------------------------------------------------------
export const FIELDS = {
  kind: { def: 'longneck', options: Object.keys(KINDS) },
  glass: { def: 'flint', options: Object.keys(GLASS) },
  glassThickness: { def: 1, min: 0.6, max: 1.6 },
  emboss: { def: 'none', options: Object.keys(EMBOSS) },
  embossDepth: { def: 1, min: 0.3, max: 2.2 }, // past 1 the pattern is bolder than real pressed glass

  beer: { def: 'golden', options: Object.keys(BEER) },
  depth: { def: 1.25, min: 0.5, max: 1.8 }, // absorption multiplier
  haze: { def: 0.04, min: 0, max: 1 },
  fill: { def: 0.87, min: 0.3, max: 0.95 }, // by volume of the cavity: 0.87 is just over the shoulder, as poured

  fizz: { def: 0.6, min: 0, max: 1 }, // bubble strings
  bubbleSize: { def: 1, min: 0.5, max: 1.8 },
  head: { def: 0.45, min: 0, max: 1 }, // the head a still beer wears (1 = ~7 mm)
  foam: { def: 0.6, min: 0, max: 1 }, // how readily motion whips up more

  frost: { def: 0.32, min: 0, max: 1 }, // fine mist on the glass
  beads: { def: 0.7, min: 0, max: 1 }, // condensation beads
  drips: { def: 0.55, min: 0, max: 1 }, // big drops that slide

  rig: { def: 'studio', options: Object.keys(RIGS) },
  key: { def: 1, min: 0, max: 2 },
  rim: { def: 1, min: 0, max: 2 },
  glow: { def: 1, min: 0, max: 2 },
  top: { def: 0.6, min: 0, max: 2 },
  followBottle: { def: false, type: 'bool' }, // the rig turns with the bottle instead

  cap: { def: 'red', options: Object.keys(CAPS) }, // a painted cap reads at island size; silver vanished into the glass lip

  lively: { def: 1, min: 0.6, max: 1.5 }, // slosh frequency scale (1 = a real bottle)
  damping: { def: 0.16, min: 0.04, max: 0.45 },
  spinTurns: { def: 2, min: 1, max: 5 },
}

export const DEFAULT_LOOK = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.def]))

export function normalizeLook(look = {}) {
  const out = { ...DEFAULT_LOOK }
  for (const [k, f] of Object.entries(FIELDS)) {
    const v = look[k]
    if (v === undefined || v === null) continue
    if (f.options) out[k] = f.options.includes(v) ? v : f.def
    else if (f.type === 'bool') out[k] = !!v
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(f.max, Math.max(f.min, v))
  }
  // A kind implies its glass unless the look says otherwise.
  if (look.glass === undefined && look.kind && KINDS[out.kind]) out.glass = KINDS[out.kind].glass
  if (look.name) out.name = String(look.name)
  return out
}

// ---------------------------------------------------------------------------------------------
// Templates (one per kind) and curated looks, inspired by David's four references:
// the ice-cold condensation macro, the sunny splash cup, the green tilted glass, Face ID.
// Every look keeps to his taste: no orange, nothing glowing behind the bottle.
// ---------------------------------------------------------------------------------------------
export const TEMPLATES = [
  // the base: smooth. Every other bottle wears a texture; fills sit just over each shoulder
  { key: 'longneck', label: 'Clear longneck', design: { kind: 'longneck', glass: 'flint', fill: 0.87 } },
  { key: 'tallclear', label: 'Tall clear', design: { kind: 'tallclear', glass: 'flint', emboss: 'swirl', fill: 0.89, frost: 0.45, beer: 'pale' } },
  { key: 'steinie', label: 'Steinie', design: { kind: 'steinie', glass: 'flint', emboss: 'hammered', fill: 0.87, cap: 'gold' } },
  { key: 'heritage', label: 'Heritage ale', design: { kind: 'heritage', glass: 'flint', emboss: 'band', fill: 0.83, beer: 'golden', cap: 'black', frost: 0.45 } },
  { key: 'belgian', label: 'Belgian', design: { kind: 'belgian', glass: 'flint', emboss: 'facets', fill: 0.86, beer: 'hazy', haze: 0.55, cap: 'navy', frost: 0.35 } },
  { key: 'euro', label: 'Euro half-litre', design: { kind: 'euro', glass: 'flint', emboss: 'ribs', fill: 0.88, beer: 'pils', cap: 'white' } },
  { key: 'swingtop', label: 'Swing-top', design: { kind: 'swingtop', glass: 'flint', emboss: 'waves', fill: 0.87, beer: 'golden', cap: 'red', frost: 0.4 } },
  { key: 'greenneck', label: 'Green longneck', design: { kind: 'greenneck', glass: 'green', emboss: 'dimples', fill: 0.87, beer: 'pils', frost: 0.5, cap: 'green' } },
]

export const LOOKS = [
  // each one differs in something you can see at 2.7 cm
  { name: 'Ice cold', beer: 'pale', frost: 0.8, beads: 0.85, drips: 0.65, fizz: 0.6, rig: 'studio', key: 1, rim: 1.1, glow: 1, top: 0.6, cap: 'silver', emboss: 'none' },
  { name: 'Fresh from the cooler', beer: 'pils', frost: 1, beads: 0.95, drips: 0.9, fizz: 0.65, rig: 'cool', key: 0.9, rim: 1.25, glow: 0.95, top: 0.5, cap: 'white', emboss: 'none' },
  { name: 'Dry and crisp', beer: 'pils', frost: 0, beads: 0.08, drips: 0, fizz: 0.85, rig: 'studio', key: 1.25, rim: 1.35, glow: 1, top: 0.5, cap: 'black', emboss: 'none' },
  { name: 'Golden hour', beer: 'golden', depth: 1.25, haze: 0.15, frost: 0.2, beads: 0.5, drips: 0.35, rig: 'warm', key: 1.15, rim: 0.85, glow: 1.3, top: 1, cap: 'gold', emboss: 'none' },
  { name: 'Hazy afternoon', beer: 'hazy', haze: 0.85, depth: 0.9, frost: 0.35, beads: 0.5, fizz: 0.35, rig: 'warm', glow: 1.15, cap: 'navy', emboss: 'none' },
  { name: 'Just opened', fill: 0.93, head: 0.9, fizz: 1, bubbleSize: 1.2, foam: 0.8, frost: 0.55, beads: 0.65, cap: 'white', emboss: 'none' },
  { name: 'Last sip', fill: 0.32, fizz: 0.3, foam: 0.25, frost: 0.3, beads: 0.4, drips: 0.25, cap: 'red', emboss: 'none' },
  { name: 'Night bar', beer: 'golden', rig: 'cool', key: 0.5, rim: 1.7, glow: 0.85, top: 0.2, frost: 0.4, beads: 0.55, cap: 'black', emboss: 'none' },
  { name: 'Shaken', foam: 1, head: 1, fizz: 1, bubbleSize: 1.5, lively: 1.2, damping: 0.1, frost: 0.5, cap: 'silver', emboss: 'none' },
  { name: 'Soda fountain', beer: 'pale', frost: 0.15, beads: 0.4, drips: 0.3, emboss: 'dimples', cap: 'red', rig: 'studio', key: 1.25 },
  { name: 'Ribbed pilsner', beer: 'pils', haze: 0.05, fizz: 0.85, bubbleSize: 0.8, frost: 0.25, beads: 0.35, cap: 'green', emboss: 'ribs' },
  { name: 'Knurled ale', beer: 'golden', depth: 1.15, frost: 0.3, beads: 0.45, emboss: 'band', cap: 'black', rig: 'warm', glow: 1.1 },
  // bolder than real glass: textures pushed past what a mould would press
  { name: 'Spun crystal', beer: 'pils', haze: 0.03, emboss: 'swirl', embossDepth: 1.6, frost: 0.12, beads: 0.3, drips: 0.2, rig: 'cool', rim: 1.4, key: 1.15, cap: 'silver' },
  { name: 'Hand-beaten', beer: 'golden', depth: 1.35, emboss: 'hammered', embossDepth: 1.4, frost: 0.2, beads: 0.4, rig: 'warm', glow: 1.2, top: 0.9, cap: 'gold' },
  { name: 'Cut glass', beer: 'pale', emboss: 'facets', embossDepth: 1.7, frost: 0.05, beads: 0.15, drips: 0.1, rim: 1.6, key: 1.3, glow: 1.05, cap: 'black' },
  { name: 'Rain on the window', beer: 'pils', emboss: 'waves', embossDepth: 1.3, frost: 0.55, beads: 0.8, drips: 0.8, rig: 'cool', cap: 'white' },
]

export function lookName(d) {
  const look = normalizeLook(d)
  const kind = KINDS[look.kind]?.label ?? 'Bottle'
  const beer = BEER[look.beer]?.label ?? ''
  const glass = look.emboss !== 'none' ? EMBOSS[look.emboss].label : look.frost > 0.7 ? 'Ice cold' : look.frost > 0.35 ? 'Cold' : 'Dry glass'
  return `${kind} · ${beer} · ${glass}`
}
