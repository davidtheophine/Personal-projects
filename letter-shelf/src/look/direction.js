// A "direction" is one complete look for the mail: the paper, its finish, the light on it, the
// type and how it's inked, the stamp, and the layout of the card's face. The studio edits one
// with DialKit; "Send to app" writes it to src/look/active.js, which the app renders.
//
// Papers and finishes are recipes for real stock — starting points that fill in the texture
// numbers — so any paper can be combined with any finish, colour, ink and stamp.
//
// Type is one face, everywhere: Inter — names included (a serif for names was tried, and dropped).

export const TEXT_FONT = 'inter'
export const NAME_FONT = TEXT_FONT
/** The one-face rule over any type, old or new: Inter throughout, the greeting and notes printed
 *  rather than handwritten. */
export function twoFaces(t) {
  return { ...t, face: TEXT_FONT, body: TEXT_FONT, greeting: 'print', notes: 'print' }
}

const paper = (label, o) => ({
  label,
  grain: 0.25,
  tooth: 0.15,
  toothScale: 0.8,
  formation: 0.2,
  fibres: 0.15,
  fibreLength: 1.4,
  fibreAngle: 0,
  fibreAlign: 0.2,
  fibreLight: 0.4,
  laid: 0,
  laidGap: 1.1,
  chain: 0,
  flecks: 0.02,
  linen: 0,
  deckle: 0,
  foxing: 0,
  foxColor: '#A9824F',
  opacity: 1,
  crinkle: 0,
  age: 0, // 0 fresh … yellowed, foxed, its ink faded (a treatment, on any paper)
  ...o,
})

export const PAPERS = {
  // smooth office and letter bond
  bond: paper('Bond', { color: '#F5F5F2', fibre: '#E5E2DA', fleck: '#8E877B', grain: 0.22, tooth: 0.1, formation: 0.16 }),
  // cotton laid writing paper: laid ribs, and chain lines every inch
  laid: paper('Cotton laid', { color: '#F4F1E6', fibre: '#E4DCC8', fleck: '#8C7F66', grain: 0.28, tooth: 0.16, formation: 0.28, fibres: 0.2, fibreLength: 1.6, laid: 0.55, laidGap: 1.05, chain: 0.45, flecks: 0.03 }),
  // heavy cotton rag, the stock letterpress is printed on: soft, felted, deckled
  cotton: paper('Cotton rag', { color: '#F7F5EF', fibre: '#E8E2D3', fleck: '#9A9183', grain: 0.32, tooth: 0.34, toothScale: 1.15, formation: 0.2, fibres: 0.32, fibreLength: 1.3, fibreAlign: 0, fibreLight: 0.6, flecks: 0.04, deckle: 0.55 }),
  // brown kraft: long mixed fibres, mottled, specked
  kraft: paper('Kraft', { color: '#B98B5D', fibre: '#8A623D', fleck: '#3E2A19', grain: 0.42, tooth: 0.22, toothScale: 0.85, formation: 0.5, fibres: 0.9, fibreLength: 2.6, fibreAlign: 0.25, fibreLight: 0, flecks: 0.35 }),
  // Japanese kozo washi: long silky strands in a cloudy sheet, deckled
  washi: paper('Washi', { color: '#F2EFE6', fibre: '#E0D8C6', fleck: '#A89E8A', grain: 0.18, tooth: 0.16, toothScale: 1, formation: 0.62, fibres: 1, fibreLength: 7.5, fibreAlign: 0, fibreLight: 0.85, flecks: 0.05, deckle: 0.9 }),
  // airmail onionskin: thin, smooth, cloudy
  vellum: paper('Onionskin', { color: '#EDF0F2', fibre: '#DDE3E7', fleck: '#9AA6AF', grain: 0.12, tooth: 0.04, toothScale: 0.7, formation: 0.36, fibres: 0.06, flecks: 0 }),
  // newsprint: grey, short dark fibres, specks
  newsprint: paper('Newsprint', { color: '#E3E1DA', fibre: '#C9C4B8', fleck: '#5E5A52', grain: 0.55, tooth: 0.12, toothScale: 0.7, formation: 0.3, fibres: 0.6, fibreLength: 1, fibreLight: -0.5, flecks: 0.22 }),
  // recycled: speckled with bits of old print
  recycled: paper('Recycled', { color: '#ECE9E1', fibre: '#D5CFC2', fleck: '#5F6B7B', grain: 0.38, tooth: 0.18, formation: 0.26, fibres: 0.45, fibreLength: 1.2, fibreLight: -0.2, flecks: 0.95 }),
  // linen-finish stationery: a woven emboss
  linen: paper('Linen', { color: '#F5F3EE', fibre: '#E4E0D6', fleck: '#9C968A', grain: 0.2, tooth: 0.08, formation: 0.12, fibres: 0.1, linen: 0.75 }),
  // cold-press watercolour: craters and hills, deckled
  watercolour: paper('Watercolour', { color: '#F8F7F2', fibre: '#E8E5DB', fleck: '#A39C8E', grain: 0.3, tooth: 0.8, toothScale: 2.2, formation: 0.2, fibres: 0.14, flecks: 0.02, deckle: 0.7 }),
  // parchment-style paper: heavily clouded, a few veins
  parchment: paper('Parchment', { color: '#EBDDBE', fibre: '#CDB386', fleck: '#7B6440', grain: 0.32, tooth: 0.14, formation: 0.9, fibres: 0.35, fibreLength: 3, fibreLight: -0.3, flecks: 0.12 }),
  // glassine: translucent, cloudy, softly crinkled
  glassine: paper('Glassine', { color: '#EEEEE8', fibre: '#DCDBD2', fleck: '#B8B4A8', grain: 0.15, tooth: 0.03, toothScale: 0.8, formation: 0.55, fibres: 0.08, fibreLength: 3, flecks: 0, opacity: 0.6, crinkle: 0.22, sheen: 0.34, roughness: 0.4 }),
  // translucent coloured vellum, like the pink envelope
  pinkvellum: paper('Coloured vellum', { color: '#F2B6D4', fibre: '#E9A3C6', fleck: '#C98AAA', grain: 0.12, tooth: 0.03, formation: 0.4, fibres: 0.05, flecks: 0, opacity: 0.74, sheen: 0.22, roughness: 0.5 }),
  // smooth coloured stock (the mint envelope)
  colour: paper('Coloured smooth', { color: '#D6EBD6', fibre: '#C9E0C9', fleck: '#9FB59F', grain: 0.18, tooth: 0.08, formation: 0.1, fibres: 0.06, flecks: 0.01 }),
  // aged cream with foxing
  aged: paper('Aged', { color: '#EEE5D2', fibre: '#DDD0B4', fleck: '#8B7B5E', grain: 0.3, tooth: 0.12, formation: 0.45, fibres: 0.2, flecks: 0.06, foxing: 0.6 }),
  // black card, for foil
  blackcard: paper('Black card', { color: '#1E1E20', fibre: '#2A2A2D', fleck: '#48484C', grain: 0.3, tooth: 0.16, formation: 0.15, fibres: 0.15, fibreLight: 0.15, flecks: 0.04 }),
  // stamp papers: gummed stamp stock, a vintage chalk-surfaced one, photo paper, foil board
  gummed: paper('Stamp paper', { color: '#F7F6F1', fibre: '#E6E3DA', fleck: '#9A958A', grain: 0.14, tooth: 0.06, toothScale: 0.6, formation: 0.12, fibres: 0.05, flecks: 0.01 }),
  chalk: paper('Chalk-surfaced', { color: '#F1EBDC', fibre: '#DED5C0', fleck: '#8F846E', grain: 0.2, tooth: 0.05, toothScale: 0.7, formation: 0.22, fibres: 0.04, flecks: 0.02 }),
  photo: paper('Photo paper', { color: '#FAFAF8', fibre: '#EEEEEA', fleck: '#C9C9C4', grain: 0.05, tooth: 0.01, toothScale: 0.5, formation: 0.03, fibres: 0, flecks: 0 }),
  foilboard: paper('Foil board', { color: '#DCDCDF', fibre: '#D0D0D4', fleck: '#A0A0A6', grain: 0.05, tooth: 0.02, toothScale: 0.6, formation: 0.05, fibres: 0, flecks: 0 }),
}

/** The papers a stamp is printed on. */
export const STAMP_STOCKS = ['gummed', 'chalk', 'photo', 'foilboard', 'bond', 'laid', 'cotton', 'kraft', 'washi', 'vellum', 'linen', 'aged', 'blackcard']
/** How a stamp's design is printed: flat, raised (engraved intaglio), pressed in, or embossed. */
export const STAMP_PRINTS = { offset: 'Offset (flat)', engraved: 'Engraved (raised ink)', letterpress: 'Letterpress (pressed in)', embossed: 'Embossed' }
const STAMP_RELIEF = { offset: 0, engraved: 0.75, letterpress: -0.85, embossed: 1.35 }

export const FINISHES = {
  matte: { label: 'Uncoated', sheen: 0.1, roughness: 0.85, sparkle: 0 },
  silk: { label: 'Silk coated', sheen: 0.32, roughness: 0.55, sparkle: 0 },
  gloss: { label: 'Gloss coated', sheen: 0.55, roughness: 0.22, sparkle: 0 },
  metallic: { label: 'Metallic (mica)', sheen: 0.5, roughness: 0.45, sparkle: 0.55 },
  pearl: { label: 'Pearlescent', sheen: 0.38, roughness: 0.5, sparkle: 0.3 },
}
const FINISH_CODE = { matte: 0, silk: 1, gloss: 2, metallic: 3, pearl: 4 }

export const INK_STYLES = { print: 'Printed', letterpress: 'Letterpress', foil: 'Hot foil', emboss: 'Blind emboss', typewriter: 'Typewriter' }
const INK_CODE = { print: 0, letterpress: 1, foil: 2, emboss: 3, typewriter: 4 }

export const STAMPS = {
  classic: 'Classic perforated',
  postmarked: 'Postmarked',
  engraved: 'Engraved',
  duotone: 'Modern duotone',
  polaroid: 'Polaroid',
  airmail: 'Airmail label',
  wax: 'Wax seal',
  postage: 'Postage',
  poster: 'Poster',
}
export const PORTRAITS = { color: 'Full colour', mono: 'Mono', duotone: 'Duotone', halftone: 'Halftone', engraving: 'Engraving', riso: 'Riso', cmyk: 'Colour halftone' }
export const LAYOUTS = { letter: 'Letter', envelope: 'Envelope', minimal: 'Minimal' }

const strip = ({ label, ...rest }) => (void label, rest)

export const DEFAULT = {
  name: 'Bond',
  layout: 'letter',
  paper: { kind: 'bond', ...strip(PAPERS.bond) },
  finish: { kind: 'matte', metal: '#C9CCD1', ...strip(FINISHES.matte) },
  light: { angle: 135, height: 42, relief: 1 },
  type: {
    face: NAME_FONT, // the name
    body: TEXT_FONT, // everything else
    hand: 'caveat', // (unused: nothing is handwritten under the two-face rule)
    ink: '#17171C',
    style: 'print',
    scale: 1,
    weight: 600, // the name's
    tracking: 0,
    bleed: 0.15,
    deboss: 0.6,
    foil: '#C9A54A',
    // the letter's kinds of text (typeset.js): its letterhead, how it's greeted, the "Re:"
    // line, how notes and the P.S. are added, the pen's ink and the letterhead's second ink
    letterhead: 'printed',
    greeting: 'print',
    subjectLine: true,
    notes: 'print',
    noteInk: '#2A3F8F',
    ink2: '',
  },
  stamp: {
    design: 'classic',
    portrait: 'duotone',
    palette: 'sender',
    colorA: '#3D2FD9',
    colorB: '#F3EEE4',
    size: 1,
    rotation: -2,
    postmark: false,
    // the stamp's own material: its paper, finish, how it's printed, its age
    stock: 'gummed',
    paperColor: '#F3EEE4', // the stamp paper's colour (a direction's colorB unless it says)
    finish: 'matte',
    sheen: 0.1,
    metal: '#C9A54A',
    print: 'offset',
    age: 0,
  },
  envelope: { stock: 'colour', color: '#D6EBD6', opacity: 1, formation: 0.1, tooth: 0.08, crinkle: 0, foxing: 0, relief: 'emboss', monogram: 'initials', depth: 0.9 },
}

const dir = (name, o) => ({
  name,
  layout: o.layout ?? 'letter',
  paper: { kind: o.paper, ...strip(PAPERS[o.paper]), ...(o.paperOver || {}) },
  finish: { kind: o.finish ?? 'matte', metal: '#C9CCD1', ...strip(FINISHES[o.finish ?? 'matte']), ...(o.finishOver || {}) },
  light: { ...DEFAULT.light, ...(o.light || {}) },
  type: twoFaces({ ...DEFAULT.type, ...o.type, face: NAME_FONT }),
  stamp: { ...DEFAULT.stamp, paperColor: o.stamp?.colorB ?? DEFAULT.stamp.paperColor, ...o.stamp },
  envelope: envelopeFor(o.envelope),
})

// The envelope a direction comes in (envelope.js has the defaults; `enabled` is the studio's
// view, not part of the look). A stock brings its own recipe: colour, opacity, texture.
function envelopeFor(o = {}) {
  const r = PAPERS[o.stock ?? 'colour']
  return { stock: 'colour', color: r.color, opacity: r.opacity ?? 1, formation: r.formation, tooth: r.tooth, crinkle: r.crinkle ?? 0, foxing: r.foxing ?? 0, ...o }
}

/**
 * Named directions — each a whole stationery set: the letter, the envelope it comes in and the
 * stamp on it, every part its own material. The first ones are combinations that mix
 * materials across the three parts; the rest start from one paper.
 */
export const DIRECTIONS = {
  // cotton rag letterpressed in navy, in glassine, with an engraved stamp on gold foil board
  glassineGold: dir('Glassine & gold', {
    layout: 'letter',
    paper: 'cotton',
    paperOver: { color: '#F8F6F0' },
    light: { angle: 140, height: 32, relief: 1.25 },
    type: { face: 'fraunces', body: 'fraunces', hand: 'mrssaintdelafield', ink: '#1F2B3D', style: 'letterpress', weight: 500, bleed: 0.3, deboss: 0.9 , letterhead: 'monogram', greeting: 'hand', noteInk: '#1F2B3D' },
    stamp: { design: 'engraved', portrait: 'engraving', palette: 'fixed', colorA: '#2A2416', colorB: '#E6D3A0', size: 1.08, rotation: 0, stock: 'foilboard', paperColor: '#E2CE95', finish: 'metallic', sheen: 0.5, metal: '#C9A54A', print: 'engraved' },
    envelope: { stock: 'glassine', flap: 'euro', monogram: 'name', relief: 'print', gum: 0.15 },
  }),
  // navy envelope lined in gold tissue, its address in gold foil; cream laid letter; a chalky
  // engraved stamp
  midnight: dir('Midnight & gold leaf', {
    layout: 'letter',
    paper: 'laid',
    light: { angle: 135, height: 34, relief: 1.1 },
    type: { face: 'ebgaramond', body: 'ebgaramond', hand: 'homemadeapple', ink: '#1C2740', scale: 1.04, weight: 500, bleed: 0.2, foil: '#D4B56A' , letterhead: 'printed', greeting: 'hand', noteInk: '#1C2740', ink2: '#9A7B3A' },
    stamp: { design: 'classic', portrait: 'duotone', palette: 'fixed', colorA: '#1C2740', colorB: '#EFE6D2', rotation: -1.5, stock: 'chalk', print: 'engraved', age: 0.15 },
    envelope: { stock: 'colour', color: '#1E2944', formation: 0.16, tooth: 0.1, flap: 'euro', lined: true, liner: '#C9B27A', monogram: 'initials', relief: 'foil', foil: '#D4B56A', print: 'foil', finish: 'silk', sheen: 0.22, gum: 0.2 },
  }),
  // pearl-white letter in rose ink, a blush vellum envelope, a pearlescent duotone stamp
  blushVellum: dir('Blush vellum', {
    layout: 'minimal',
    paper: 'bond',
    paperOver: { color: '#FBFAF8', tooth: 0.06, fibres: 0.05 },
    finish: 'pearl',
    light: { angle: 130, height: 38, relief: 1.2 },
    type: { face: 'dmserifdisplay', body: 'fraunces', hand: 'mrssaintdelafield', ink: '#5B2A3A', weight: 400, bleed: 0.15 , letterhead: 'printed', greeting: 'hand', noteInk: '#5B2A3A' },
    stamp: { design: 'duotone', portrait: 'duotone', palette: 'fixed', colorA: '#A83E5E', colorB: '#F7E3EA', rotation: 0, stock: 'photo', finish: 'pearl', sheen: 0.38 },
    envelope: { stock: 'pinkvellum', flap: 'rounded', monogram: 'none', relief: 'print', ink: '#5B2A3A', gum: 0.12 },
  }),
  // a recycled letter typed out, in a debossed kraft envelope with backstamps, sealed in wax
  parcelPost: dir('Parcel post', {
    layout: 'envelope',
    paper: 'recycled',
    light: { angle: 120, height: 34, relief: 1.15 },
    type: { face: 'specialelite', body: 'specialelite', hand: 'reeniebeanie', ink: '#2A211C', style: 'typewriter', weight: 400, bleed: 0.55 , letterhead: 'none', greeting: 'print', noteInk: '#4A4643' },
    stamp: { design: 'wax', portrait: 'engraving', palette: 'fixed', colorA: '#6E1C1C', colorB: '#E9DDC7', rotation: 0 },
    envelope: { stock: 'kraft', relief: 'deboss', depth: 1.15, monogram: 'initials', print: 'typewriter', ink: '#1E1A18', gum: 0.45, postmarks: true },
  }),
  // everything old: an aged laid letter in faded sepia, the red-banded envelope, a worn stamp
  archive: dir('Archive', {
    layout: 'letter',
    paper: 'laid',
    paperOver: { age: 0.55 },
    light: { angle: 125, height: 32, relief: 1.1 },
    type: { face: 'ebgaramond', body: 'ebgaramond', hand: 'homemadeapple', ink: '#3B2A1E', scale: 1.04, weight: 500, bleed: 0.3 , letterhead: 'printed', greeting: 'hand', noteInk: '#3B2A1E', ink2: '#7A3B2A' },
    stamp: { design: 'postmarked', portrait: 'engraving', palette: 'fixed', colorA: '#5C3A21', colorB: '#EADCC0', rotation: 2, postmark: true, stock: 'chalk', print: 'engraved', age: 0.7 },
    envelope: { stock: 'aged', flap: 'rounded', trim: '#B23A2A', trimWidth: 9, monogram: 'none', relief: 'print', postmarks: true, age: 0.45, gum: 0.35 },
  }),
  // a crisp letter in green-black, a mint envelope with a blind emboss, a copper foil stamp
  copper: dir('Mint & copper', {
    layout: 'letter',
    paper: 'bond',
    paperOver: { color: '#F6F7F3' },
    light: { angle: 135, height: 40, relief: 1 },
    type: { face: 'inter', body: 'inter', hand: 'caveat', ink: '#1E3A2F', weight: 600 , letterhead: 'printed', greeting: 'print', noteInk: '#1E3A2F', ink2: '#B87333' },
    stamp: { design: 'classic', portrait: 'mono', palette: 'fixed', colorA: '#2E2A26', colorB: '#E9C6A5', rotation: -2, stock: 'foilboard', paperColor: '#D9B08C', finish: 'metallic', sheen: 0.5, metal: '#B87333', print: 'embossed' },
    envelope: { stock: 'colour', color: '#CFE5D3', relief: 'emboss', depth: 1.0, monogram: 'initials', gum: 0.25 },
  }),
  bond: { ...DEFAULT },
  kraft: dir('Kraft parcel', {
    layout: 'envelope',
    paper: 'kraft',
    light: { angle: 120, height: 34, relief: 1.2 },
    type: { face: 'specialelite', body: 'specialelite', hand: 'reeniebeanie', ink: '#1E1A18', style: 'typewriter', weight: 400, bleed: 0.55 , letterhead: 'none', greeting: 'print', noteInk: '#4A4643' },
    stamp: { design: 'postmarked', portrait: 'halftone', palette: 'fixed', colorA: '#2B2420', colorB: '#E9DDC7', size: 1.05, rotation: 3, postmark: true },
    envelope: { stock: 'kraft', relief: 'deboss', depth: 1.15, monogram: 'initials', gum: 0.45, postmarks: true },
  }),
  airmail: dir('Airmail', {
    layout: 'envelope',
    paper: 'vellum',
    finish: 'silk',
    finishOver: { sheen: 0.14 },
    light: { relief: 0.8 },
    type: { face: 'ibmplexmono', body: 'ibmplexmono', hand: 'homemadeapple', ink: '#1B2A55', scale: 0.94, weight: 500, bleed: 0.1 , letterhead: 'printed', greeting: 'hand', noteInk: '#1B2A55' },
    stamp: { design: 'airmail', portrait: 'duotone', palette: 'fixed', colorA: '#1F3E8C', colorB: '#F2F4F7', rotation: 0, postmark: true },
    envelope: { stock: 'vellum', opacity: 0.9, flap: 'straight', trim: '#1F3E8C', trimWidth: 5, monogram: 'none', relief: 'print', gum: 0.2, postmarks: true },
  }),
  letterpress: dir('Letterpress', {
    layout: 'minimal',
    paper: 'cotton',
    light: { angle: 145, height: 30, relief: 1.3 },
    type: { face: 'fraunces', body: 'fraunces', hand: 'mrssaintdelafield', ink: '#25303F', style: 'letterpress', weight: 500, bleed: 0.3, deboss: 0.9 , letterhead: 'monogram', greeting: 'hand', noteInk: '#25303F' },
    stamp: { design: 'engraved', portrait: 'engraving', palette: 'sender', colorA: '#25303F', colorB: '#F4F1EA', size: 1.1, rotation: 0 },
    envelope: { stock: 'cotton', color: '#F6F3EC', flap: 'square', monogram: 'name', relief: 'deboss', depth: 1.05, gum: 0.25 },
  }),
  washi: dir('Washi', {
    layout: 'minimal',
    paper: 'washi',
    light: { angle: 125, height: 38 },
    type: { face: 'instrumentserif', body: 'instrumentserif', hand: 'caveat', ink: '#151515', scale: 1.08, weight: 400, bleed: 0.35 , letterhead: 'none', greeting: 'hand', subjectLine: false, noteInk: '#1E1E1E' },
    stamp: { design: 'wax', portrait: 'mono', palette: 'fixed', colorA: '#B3261E', colorB: '#F3F0E7', rotation: 0 },
    envelope: { stock: 'glassine', flap: 'euro', monogram: 'name', relief: 'print', backPrint: false, gum: 0.15 },
  }),
  laid: dir('Cotton laid', {
    layout: 'letter',
    paper: 'laid',
    light: { angle: 130, height: 34, relief: 1.1 },
    type: { face: 'ebgaramond', body: 'ebgaramond', hand: 'homemadeapple', ink: '#1F2A44', scale: 1.04, weight: 500, bleed: 0.2 , letterhead: 'printed', greeting: 'hand', noteInk: '#1F2A44' },
    stamp: { design: 'classic', portrait: 'duotone', palette: 'sender', size: 1, rotation: -1.5, postmark: true },
    envelope: { stock: 'aged', flap: 'rounded', trim: '#C23A2C', trimWidth: 9, monogram: 'none', relief: 'print', gum: 0.35, postmarks: true },
  }),
  silver: dir('Silver foil', {
    layout: 'minimal',
    paper: 'blackcard',
    light: { angle: 130, height: 40 },
    type: { face: 'spacegrotesk', body: 'spacegrotesk', hand: 'caveat', ink: '#E8E8EC', style: 'foil', weight: 500, tracking: 0.01, bleed: 0, deboss: 0.7, foil: '#D9DCE2' },
    stamp: { design: 'duotone', portrait: 'mono', palette: 'fixed', colorA: '#1A1A1D', colorB: '#D9DCE2', rotation: 0 },
    envelope: { stock: 'blackcard', flap: 'euro', monogram: 'initials', relief: 'foil', print: 'foil', foil: '#D9DCE2', depth: 0.9, gum: 0.1 },
  }),
  shimmer: dir('Pearl shimmer', {
    layout: 'minimal',
    paper: 'bond',
    paperOver: { color: '#F7F6F3', tooth: 0.06, fibres: 0.05 },
    finish: 'pearl',
    light: { angle: 130, height: 38, relief: 1.2 },
    type: { face: 'dmserifdisplay', body: 'fraunces', hand: 'mrssaintdelafield', ink: '#3A3530', style: 'emboss', weight: 400, deboss: 1.1 },
    stamp: { design: 'classic', portrait: 'mono', palette: 'fixed', colorA: '#3A3530', colorB: '#F7F6F3', rotation: 0 },
    envelope: { stock: 'pinkvellum', flap: 'rounded', monogram: 'none', relief: 'print', gum: 0.12 },
  }),
  linen: dir('Linen & navy', {
    layout: 'letter',
    paper: 'linen',
    finish: 'silk',
    finishOver: { sheen: 0.14 },
    light: { angle: 140, height: 36, relief: 1.1 },
    type: { face: 'librecaslontext', body: 'librecaslontext', hand: 'homemadeapple', ink: '#1C2A4A', scale: 0.96, weight: 600 },
    stamp: { design: 'polaroid', portrait: 'color', palette: 'fixed', colorA: '#1C2A4A', colorB: '#FFFFFF', size: 1.05, rotation: 4 },
    envelope: { stock: 'colour', color: '#24324F', formation: 0.16, tooth: 0.1, flap: 'euro', lined: true, liner: '#D9CDB4', monogram: 'initials', relief: 'foil', print: 'foil', foil: '#D4B56A', gum: 0.2 },
  }),
  newsprint: dir('Newsprint', {
    layout: 'letter',
    paper: 'newsprint',
    light: { relief: 0.8 },
    type: { face: 'oswald', body: 'ebgaramond', hand: 'reeniebeanie', ink: '#1A1A1A', weight: 500, tracking: 0.02, bleed: 0.45 },
    stamp: { design: 'classic', portrait: 'halftone', palette: 'fixed', colorA: '#1A1A1A', colorB: '#E4E2DB', rotation: -1, postmark: true },
    envelope: { stock: 'recycled', flap: 'straight', monogram: 'name', relief: 'print', backPrint: false, gum: 0.4, postmarks: true },
  }),
  parchment: dir('Parchment & wax', {
    layout: 'envelope',
    paper: 'parchment',
    light: { angle: 120, height: 32 },
    type: { face: 'ebgaramond', body: 'ebgaramond', hand: 'mrssaintdelafield', ink: '#3A2614', scale: 1.04, weight: 500, bleed: 0.3 , letterhead: 'monogram', greeting: 'hand', noteInk: '#3A2614' },
    stamp: { design: 'wax', portrait: 'engraving', palette: 'fixed', colorA: '#7A1F1F', colorB: '#EADCBD', rotation: 0 },
    envelope: { stock: 'aged', flap: 'rounded', foxing: 0.45, monogram: 'initials', relief: 'deboss', depth: 1.0, gum: 0.3 },
  }),
  gold: dir('Gold foil on cotton', {
    layout: 'minimal',
    paper: 'cotton',
    paperOver: { color: '#FBFAF6' },
    light: { angle: 130, height: 36, relief: 1.2 },
    type: { face: 'dmserifdisplay', body: 'ebgaramond', hand: 'mrssaintdelafield', ink: '#2A2418', style: 'foil', scale: 1.04, weight: 400, bleed: 0, deboss: 0.8, foil: '#C9A54A' , letterhead: 'monogram', greeting: 'hand', noteInk: '#2A2418' },
    stamp: { design: 'classic', portrait: 'duotone', palette: 'fixed', colorA: '#8A6A1F', colorB: '#FBF4E2', rotation: 0 },
    envelope: { stock: 'cotton', color: '#FBFAF6', flap: 'euro', lined: true, liner: '#C9B27A', monogram: 'initials', relief: 'foil', gum: 0.2 },
  }),
  watercolour: dir('Watercolour', {
    layout: 'letter',
    paper: 'watercolour',
    light: { angle: 125, height: 30, relief: 1.1 },
    type: { face: 'instrumentserif', body: 'instrumentserif', hand: 'caveat', ink: '#2C3A4F', scale: 1.06, weight: 400, bleed: 0.6 , letterhead: 'none', greeting: 'hand', subjectLine: false, noteInk: '#2C3A4F' },
    stamp: { design: 'polaroid', portrait: 'color', palette: 'fixed', rotation: -5 },
    envelope: { stock: 'colour', color: '#E9D8CB', formation: 0.18, tooth: 0.12, flap: 'rounded', monogram: 'initials', relief: 'emboss', depth: 1.0, gum: 0.25 },
  }),
}

const hexRGB = (hex) => {
  const h = hex.replace('#', '')
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6)
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
}
export { hexRGB }

/** Fill any gaps from the defaults, so an older or partial direction still renders. */
export function resolve(d0) {
  const d = d0 || {}
  const kind = d.paper?.kind && PAPERS[d.paper.kind] ? d.paper.kind : DEFAULT.paper.kind
  const fkind = d.finish?.kind && FINISHES[d.finish.kind] ? d.finish.kind : DEFAULT.finish.kind
  return {
    name: d.name ?? DEFAULT.name,
    layout: d.layout ?? DEFAULT.layout,
    paper: { ...strip(PAPERS[kind]), ...(d.paper || {}), kind },
    finish: { metal: DEFAULT.finish.metal, ...strip(FINISHES[fkind]), ...(d.finish || {}), kind: fkind },
    light: { ...DEFAULT.light, ...(d.light || {}) },
    type: twoFaces({ ...DEFAULT.type, ...(d.type || {}) }),
    stamp: { ...DEFAULT.stamp, ...(d.stamp || {}) },
  }
}

/** The material shader's values for a direction (see material.js UNIFORMS). */
// Age: paper yellows toward this, and its fibres toward the second.
const AGED = [0.89, 0.81, 0.64]
const AGED_FIBRE = [0.8, 0.7, 0.52]
const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)

export function materialValues(direction, W = 350, L = 480) {
  const d = resolve(direction)
  const p = d.paper
  const f = d.finish
  const age = Math.min(1, Math.max(0, p.age ?? 0))
  const az = (d.light.angle * Math.PI) / 180
  const el = (d.light.height * Math.PI) / 180
  return {
    sheetSize: [W, L],
    paperA: mix3(hexRGB(p.color), AGED, 0.34 * age),
    paperB: mix3(hexRGB(p.fibre), AGED_FIBRE, 0.3 * age),
    fleckC: hexRGB(p.fleck),
    grain: p.grain,
    tooth: p.tooth,
    toothScale: p.toothScale,
    formation: p.formation,
    fibres: p.fibres,
    fibreLen: p.fibreLength,
    fibreAngle: p.fibreAngle,
    fibreAlign: p.fibreAlign,
    fibreLight: p.fibreLight,
    laid: p.laid,
    laidGap: p.laidGap,
    chain: p.chain,
    flecks: p.flecks,
    linen: p.linen,
    deckle: p.deckle,
    foxing: Math.max(p.foxing ?? 0, 0.8 * age),
    inkFade: 0.3 * age,
    foxC: hexRGB(p.foxColor ?? '#A9824F'),
    opacity: p.opacity ?? 1,
    crinkle: p.crinkle ?? 0,
    relief: d.light.relief,
    lightDir: [Math.cos(az) * Math.cos(el), -Math.sin(az) * Math.cos(el), Math.sin(el)],
    // a lamp a little way off: the side toward it a few percent brighter than the far side
    falloff: d.light.falloff ?? 0.045,
    finish: FINISH_CODE[f.kind] ?? 0,
    sheen: f.sheen,
    rough: f.roughness,
    sparkle: f.sparkle,
    metalC: hexRGB(f.metal),
    inkMode: INK_CODE[d.type.style] ?? 0,
    inkBleed: d.type.bleed,
    deboss: d.type.deboss,
    foilC: hexRGB(d.type.foil),
  }
}

/**
 * The stamp as a piece of paper of its own (material.js, maskByInk): its stock, finish, print
 * and age, lit by the direction's light. Its design is the ink; engraved and letterpress
 * stamps take their relief from how dark the print is (the emboss layer).
 */
export function stampValues(direction, w, h) {
  const d = resolve(direction)
  const s = d.stamp
  const kind = PAPERS[s.stock] ? s.stock : 'gummed'
  const fkind = FINISHES[s.finish] ? s.finish : 'matte'
  const { label, ...recipe } = PAPERS[kind]
  void label
  const v = materialValues(
    {
      ...d,
      paper: { ...recipe, kind, color: s.paperColor || recipe.color, deckle: 0, opacity: 1, crinkle: 0, laid: recipe.laid * 0.6, age: s.age ?? 0 },
      finish: { kind: fkind, ...strip(FINISHES[fkind]), sheen: s.sheen ?? FINISHES[fkind].sheen, metal: s.metal || d.finish.metal },
      type: { ...d.type, style: 'print', bleed: s.inkBleed ?? 0.25 },
    },
    w,
    h,
  )
  return { ...v, reliefDepth: STAMP_RELIEF[s.print] ?? 0, maskByInk: 1 }
}
