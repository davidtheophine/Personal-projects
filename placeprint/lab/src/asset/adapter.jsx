// Placeprint Lab: artworks made from a place's ground and weather: fine strands combed along the
// wind over the place's colours. The templates are variations of it (he dropped Contour on
// 2026-12-14 to keep to the strands). Every number on a print is real: the ground from the Terrain Tiles, the
// weather from Open-Meteo, the light from the sun or moon at that moment.
//
// The guide to this file's shape: the exploration-lab skill's reference/adapter.md.
import { useEffect, useRef, useState } from 'react'
import './fonts.css'
import './asset.css'
import { Text } from '../explorer/dials.jsx'
import { Rows as LabRows } from '../lab/Panel.jsx'
import { RAMPS, YOU_FOR, rampsFor } from '../render/params.js'
import { aspectOf, keyOf, rng, suggestFromLooks, withAspect } from '../lab/vary.js'
import Stage, { Print } from './Stage.jsx'
import PlacePanel from './PlacePanel.jsx'
import { FACES, FONTS, faceOf } from './type.js'
import { ARRANGE, BIG, COMPOSED, PIECES, STRENGTH, arrangeOf, bigOf, blendOf, sizesOf, smallOf } from './words.jsx'
import { SizeRow } from './Sizes.jsx'
import { example, PLACES } from './places.js'
import { REACHES } from '../place/region.js'
import { LOOKS, STRAND_INKS } from './looks.js'

// what every strands print starts from, before its template's look
const STRANDS = { lines: 460, weight: 1, ground: 0.25, smear: 0.45, crisp: 0.6, glints: 0.5, polish: 0.7, dashes: true, index: true, height: 'raised', you: 'starglass', big: 'none', bigSize: 1 }
// his three saved looks (2026-12-14) share these: many fine strands, a gentle texture, the name and
// the weather on one line, and the star in glass
const HIS = { lines: 800, weight: 0.6, ground: 0.44, smear: 0.6, crisp: 0.5, glints: 0.65, polish: 0.55, height: 'raised', you: 'starglass', arrange: 'split' }
// the templates: variations of the strands, each at a place that suits it (baked, so they draw at once)
const TEMPLATES = {
  fine: { label: 'Fine', place: 'vancouver', reach: 'region', look: { ...HIS, ramp: 'emerald', ink: STRAND_INKS.Paper, colour: 'height', sheen: 0.7 } },
  deep: { label: 'Deep', place: 'vancouver', reach: 'city', look: { ...HIS, ramp: 'abyss', ink: STRAND_INKS.Ice, colour: 'height', sheen: 0.55 } },
  frost: { label: 'Frost', place: 'everest', reach: 'region', look: { ...HIS, ramp: 'lagoon', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', sheen: 0.25 } },
  polished: { label: 'Polished', place: 'tromso', reach: 'region', look: { lines: 420, weight: 0.8, ground: 0.3, crisp: 0.75, glints: 0.5, polish: 1, ramp: 'storm', ink: STRAND_INKS.White, colour: 'height', sheen: 0.8, arrange: 'foot', big: 'tr', bigSize: 1 } },
  fibre: { label: 'Fibre', place: 'ushuaia', reach: 'region', look: { lines: 600, weight: 1.3, smear: 0.35, crisp: 0.35, glints: 0.4, polish: 0.1, ramp: 'bloom', ink: STRAND_INKS.Blush, colour: 'all', sheen: 0.55 } },
  satin: { label: 'Satin', place: 'azores', reach: 'region', look: { lines: 900, weight: 0.35, smear: 0.85, crisp: 0.2, glints: 0.2, polish: 0.8, ramp: 'pearl', ink: STRAND_INKS.Navy, colour: 'height', height: 'shimmer', sheen: 0.7 } },
  numeral: { label: 'Big number', place: 'toronto', reach: 'city', look: { ...HIS, ramp: 'midnight', ink: STRAND_INKS.Ice, colour: 'winds', arrange: 'foot', big: 'br', bigSize: 1.2, sheen: 0.7 } },
}
const COMMON = { light: 'sky', title: '', small: 'weather', arrange: 'foot' }

const baked = Object.fromEntries(await Promise.all(Object.entries(TEMPLATES).map(async ([key, t]) => [key, await example(t.place, t.reach)])))
function designFor(key) {
  const t = TEMPLATES[key] || TEMPLATES.fine
  const ex = baked[key]
  return { kind: 'strands', tpl: key, ...COMMON, ...STRANDS, ...t.look, place: ex ? ex.place : PLACES[t.place], reach: t.reach, ...(ex ? { snap: ex.snap } : {}) }
}
const tplOf = (d) => (d && TEMPLATES[d.tpl] ? d.tpl : 'fine')

// --- the choices, each with a line on what it is (a picker shows it under the name) ---
const RAMP_NOTES = {
  aurora: 'Indigo through violet to pink',
  lagoon: 'Ultramarine through turquoise to mint',
  iris: 'Indigo to pale lilac',
  berry: 'Aubergine through magenta to pink',
  lacquer: 'Black to deep violet',
  midnight: 'Black to night blue',
  tide: 'Navy through sky blue to a rose top',
  glacier: 'Navy to pale ice',
  dusk: 'Night violet to pale pink',
  moss: 'Forest to sage',
  sea: 'Deep sea to pale green',
  dune: 'Warm grey to bone',
  ink: 'Black through greys to white',
  rose: 'Plum to pale rose',
  mineral: 'Slate to pale green-grey',
  paper: 'White on white',
  opal: 'Navy through blue and aqua to lilac and blush',
  prism: 'Indigo, violet, magenta, sky blue, mint white',
  bloom: 'Aubergine through orchid and pink to ice',
  nacre: 'Periwinkle, lilac, pink and mint: mother of pearl',
  reef: 'Deep sea through teal and aqua to blush',
  frost: 'Pale ice to white',
  indigo: 'Ink blue to pale periwinkle',
  heather: 'Aubergine through mauve to pale lilac',
  mint: 'Deep teal through jade to mint',
  storm: 'Slate greys to cloud white',
  cobalt: 'Deep cobalt to sky',
  orchid: 'Plum through orchid to pale pink',
  sakura: 'Rose through blossom to white',
  abyss: 'Black to deep sea blue',
  pearl: 'Greys with the faintest colour, as pearl',
  violetice: 'Violet to ice',
  emerald: 'Forest to pale emerald',
  rosewood: 'Dark wine through rose to blush',
  slaterose: 'Slate through dusty mauve to rose white',
  tealplum: 'Teal into blue into plum',
  polar: 'Polar night to snow',
  lavender: 'Violet to lavender white',
  seaglass: 'Bottle green to frosted glass',
  graphite: 'Black to graphite grey',
  neonnight: 'Night to violet, magenta and cyan',
}
const rampChoices = () => rampsFor('strands').map(([k, label]) => [k, label, RAMP_NOTES[k]])
const FACE_NOTES = {
  glyphic: 'Faculty Glyphic: carved, with a hand in it',
  didone: 'High-contrast serif, a museum poster',
  grotesk: 'A plain sans, a modern travel poster',
  condensed: 'Tall and narrow, in capitals',
  typewriter: 'Typed, as on a survey sheet',
  mono: 'Even-width capitals, a chart’s legend',
}
const rampName = (k, fallback = 'tide') => (RAMPS[k] || RAMPS[fallback]).label
const pct = (v) => `${Math.round((v ?? 0) * 100)}%`

// --- the folders' rows, per treatment (each row's id says what explains it: `strands.lines`) ---
const LINES = {
  strands: [
    { type: 'slider', key: 'lines', label: 'Strands', min: 150, max: 1000, step: 10, format: (v) => `~${Math.round(v)}`, shortcut: 't' },
    { type: 'slider', key: 'crisp', label: 'Sharp', min: 0, max: 1, step: 0.05, format: pct, half: true },
    { type: 'slider', key: 'polish', label: 'Polish', min: 0, max: 1, step: 0.05, format: pct, half: true },
    { type: 'slider', key: 'glints', label: 'Bright', min: 0, max: 1, step: 0.05, format: pct, half: true },
    { type: 'slider', key: 'smear', label: 'Combing', min: 0, max: 1, step: 0.05, format: pct, half: true },
    { type: 'slider', key: 'weight', label: 'Texture', min: 0, max: 2, step: 0.05, half: true },
    { type: 'toggles', key: 'weather', items: [{ key: 'dashes', label: 'Rain breaks the strands', default: true, shortcut: 'r' }, { key: 'index', label: 'Gusts fray the strands', default: true, shortcut: 'f' }] },
  ],
}
// how the height shows on Strands, besides the colours (and the hills pushing the strands aside)
const HEIGHT_SHOWS = [
  ['raised', 'Raised', 'The strands stand out more the higher the ground'],
  ['frost', 'Frost', 'White strands above the freezing level'],
  ['lines', 'Height lines', 'A few fine threads along the ground’s shape'],
  ['shimmer', 'Shimmer', 'The shine turns colour with the height'],
  ['relief', 'Light on the slopes', 'The light falls on the big slopes'],
  ['none', 'Colour only', 'Only the colours show it'],
]
const HEIGHT = [
  { type: 'slider', key: 'ground', label: 'Ground', min: 0, max: 1, step: 0.02, shortcut: 'g' },
  { type: 'choices', key: 'height', label: 'Shows as', options: HEIGHT_SHOWS, show: 'live' },
]
// what the colours under the strands mean
const COLOUR_MEANS = [
  ['height', 'The height', 'Low to high ground'],
  ['warmth', 'The warmth', 'Cold to warm air'],
  ['winds', 'Warm & cold air', 'The height, tinted where the wind brings warmer or colder air'],
  ['all', 'All of it', 'The height and the warmth, the air the wind brings, the rain'],
]
// how you're marked: the place is the print's middle (with Here, it's where you are)
const YOU_MARKS = {
  sparkle: ['A sparkle', 'A small silver star, cut so its facets catch the light'],
  starglass: ['A star in glass', 'A glass bead with a little star caught inside it'],
  lens: ['A glass lens', 'A disc of glass: the strands under it seen larger, its edge catching the light'],
  dew: ['A dew drop', 'A drop of water resting on the strands, bending them, bright where it gathers the light'],
  holo: ['A hologram', 'Foil in the shape of a star, its colour turning with the strands round it'],
  prism: ['A prism', 'The light through the middle split into colour across the strands'],
  none: ['No mark', 'Just the middle of the print'],
}
const youChoices = (kind) => YOU_FOR[kind].map((k) => [k, ...YOU_MARKS[k]])
const YOU = {
  // each mark close up on the print, drawn larger than it is so it reads in a tile (youScale is
  // only ever on a tile's design, never saved)
  strands: [{ type: 'choices', key: 'you', label: 'Mark', options: youChoices('strands'), show: 'live', zoom: 6, aspect: 1, tile: (d, v) => ({ ...d, you: v, youScale: 4 }) }],
}
const INKSETS = {
  strands: [
    { type: 'choices', key: 'ramp', label: 'Colours', options: rampChoices(), show: 'live', shuffle: true, badge: (k) => <Bands stops={(RAMPS[k] || RAMPS.aurora).stops} /> },
    { type: 'choices', key: 'colour', label: 'Colour means', options: COLOUR_MEANS, show: 'live' },
    { type: 'colour', key: 'ink', label: 'Strands', inks: STRAND_INKS },
  ],
}
const LIGHT = [
  { type: 'segmented', key: 'light', label: 'Light', options: [['sky', 'The sky then'], ['studio', 'A lamp']] },
  { type: 'slider', key: 'sheen', label: 'Shine', min: 0, max: 1.2, step: 0.05, format: pct, shortcut: 'i' },
]
const TYPE = [
  {
    type: 'choices',
    key: 'face',
    label: 'Face',
    options: Object.entries(FACES).map(([k, f]) => [k, f.label, FACE_NOTES[k]]),
    default: 'glyphic',
    aspect: 1,
    preview: (k) => (
      <span className="dk-sample" style={{ fontFamily: `'${FACES[k].family}'`, fontWeight: FACES[k].weight }}>
        {FACES[k].upper ? 'AB' : 'Ag'}
      </span>
    ),
  },
  // how the words meet the print: plus-lighter (they take its colour) or plain ink
  { type: 'segmented', key: 'blend', label: 'Blend', options: [['plus', 'Plus lighter'], ['normal', 'Normal']], default: 'plus' },
  { type: 'slider', key: 'inkStrength', label: 'Strength', min: 0, max: 1, step: 0.05, format: pct, default: STRENGTH, mark: STRENGTH },
]
const LAYOUT = [
  { type: 'choices', key: 'arrange', label: 'Layout', options: Object.entries(ARRANGE).map(([k, [label, note]]) => [k, label, note]), show: 'live' },
  {
    type: 'choices',
    key: 'big',
    label: 'Big temperature',
    options: Object.entries(BIG).map(([k, [label, note]]) => [k, label, note]),
    // the print, with a place for it in each corner and at the top and foot; the middle is the mark's
    cells: ['tl', 'tc', 'tr', null, null, null, 'bl', 'bc', 'br'],
    cols: 3,
    aspect: 2 / 3,
    off: 'none',
    decor: { 4: <StarMark /> },
    when: (d) => !COMPOSED.has(arrangeOf(d)),
  },
]
const WORDS = [
  { type: 'text', key: 'title', label: 'Name', placeholder: (d) => (d.place ? d.place.name : 'The place’s name') },
  { type: 'choices', key: 'small', label: 'Under the name', options: [['weather', 'The weather'], ['full', 'Everything'], ['none', 'Nothing']], show: 'chips' },
  // each piece's size: a chip for each piece the print has (or click it on the print), and its dial
  { type: 'sizes', key: 'sizes' },
]

// What every control does, for its card on hover (and with ?, the short line under it). Keyed by
// the row's id: the design's key, or `<treatment>.<key>` where a key means something different on
// each treatment. real: where the number comes from.
const EXPLAIN = {
  'place.find': { title: 'Place', what: 'Type a town, a mountain or an island and pick it from the list, or My location for where you are (the browser asks first). Picking one fetches its weather and locks Place, so every template shows it.', short: 'Type a place, or use My location', real: 'Names from Open-Meteo’s geocoder; where you are, named by BigDataCloud.' },
  reach: { title: 'Reach', what: 'How much ground round the place the print takes in: a walk (6 km across), a city (30 km), a region (120 km), or the view from the sky (500 km).', short: 'How much ground round the place', real: 'The ground comes from the Terrain Tiles at the zoom that fits.' },
  hour: { title: 'Hour', what: 'Which hour’s weather: now, or up to two days ahead from the forecast. A print from earlier keeps its own hour (then) until you move this.', short: 'Now, or up to two days ahead', real: 'Open-Meteo’s hourly forecast: the wind, the temperature, the cloud and the chance of rain.' },

  'strands.lines': { title: 'Strands', what: 'About how many strands run across the print. Closer in, finer strands grow between them, so up close it’s still a field of strands.', short: 'How many strands across', real: 'They run along the wind at that hour, closer where it’s faster (Open-Meteo, 10 m up).' },
  'strands.ground': { title: 'Ground', what: 'How far the hills push the strands aside. At 0 the strands follow the wind alone; higher, they swing round the high ground, so the land shows through them.', short: 'How far the hills push them aside' },
  'strands.height': { title: 'Shows as', what: 'How the height of the ground shows, besides the colours. Raised: the higher the ground, the more each strand stands out, satin over the sea and deep threads on the mountains. Frost: the strands turn white, a thread at a time, above the freezing level at that hour. Height lines: a few fine threads along the ground’s big shapes. Shimmer: the shine turns from cyan through violet to pink as the ground climbs. Light on the slopes: the light falls on the big slopes under the strands.', short: 'Raised, frost, height lines, shimmer…', real: 'The ground from the Terrain Tiles; the freezing level from Open-Meteo’s pressure levels.' },
  'strands.smear': { title: 'Combing', what: 'How far the colours underneath are combed along the strands: none leaves the map sharp, more drags it out along the wind like brushed silk.', short: 'How far the colours are combed along' },
  'strands.weight': { title: 'Texture', what: 'How much each strand stands out from the next: at 0 a smooth sheen, higher every strand its own tone.', short: 'How much each strand stands out' },
  'strands.crisp': { title: 'Sharpness', what: 'How sharp the strands are. Soft, they’re fine hairlines blending into a sheen; sharp, each is a round thread, lit on one side, with a fine dark gap beside it and a line of light along it.', short: 'Soft hairlines, or crisp round threads' },
  'strands.polish': { title: 'Polish', what: 'How finished the strands are. Low, they’re fibre: each its own shade, coming and going. High, they’re brushed metal: unbroken, a broad streak of light across them, and the light coming back in the colour of the metal.', short: 'From fibre to brushed metal' },
  'strands.glints': { title: 'Bright strands', what: 'How many strands catch the light more than the rest: none, the odd bright one (like a scratch on lacquer catching a lamp), or many. They’re brightest where the shine is.', short: 'How many strands catch the light most' },
  'strands.you': { title: 'Mark', what: 'Every print is centred on its place, and with My location that’s where you are. The mark is a small thing in the print, lit by its light and coloured by what’s round it: a silver sparkle, a star in a glass bead, a glass lens or a dew drop the strands are seen through, a hologram foil, or a prism splitting the light.', short: 'What marks the middle (you, with My location)' },
  'strands.dashes': { title: 'Rain breaks the strands', what: 'Where rain is likely, the strands come and go in shorter runs. Off, they run on whatever the forecast says.', short: 'Shorter strands where rain is likely', real: 'The chance of rain at that hour, from Open-Meteo.' },
  'strands.index': { title: 'Gusts fray the strands', what: 'Where the gusts outrun the wind, the strands waver along their length, more the gustier it is.', short: 'Strands waver where it gusts', real: 'The gusts at that hour, against the wind, from Open-Meteo.' },
  'strands.ramp': { title: 'Colours', what: 'The colours of the map under the strands, from the lowest ground to the highest (or from the coldest air to the warmest).', short: 'The map’s colours, low to high' },
  'strands.colour': { title: 'Colour means', what: 'What the colours under the strands say. The height of the ground; how warm the air is; the height tinted pink where the wind brings warmer air and blue where it brings colder; or all of it at once: the height and the warmth, the air the wind brings, and deeper colours where rain is likely. The colours are mixed by eye (in OKLab), so their middles stay bright.', short: 'The height, the warmth, warm & cold air, or all', real: 'The temperature 2 m up and the wind 10 m up, from Open-Meteo: warmer or colder air is the wind carrying the temperature across the ground (counted at sea level, so air going up a hill isn’t called colder).' },
  'strands.ink': { title: 'Strands', what: 'The tone the strands lean to over the colours under them: white for a bright sheen, a dark ink for a deep one.', short: 'The tone the strands lean to' },
  light: { title: 'Light', what: 'Where the light comes from: the real sun or moon at that place and hour (a night print is lit by the moon), or a lamp to the north-west, the same on every print.', short: 'The sun or moon then, or a lamp', real: 'Where the sun and moon stood in that sky, worked out for that hour.' },
  sheen: { title: 'Shine', what: 'How much the lines catch the light: matt at 0, glossier higher. Under a clear sky the highlight is sharp; under cloud it spreads.', short: 'How much they catch the light', real: 'The cloud cover at that hour sets how sharp the highlight is.' },
  face: { title: 'Face', what: 'The name’s typeface. The small print stays a plain sans and the numbers mono, whatever this is.', short: 'The name’s typeface' },
  title: { title: 'Name', what: 'The big name on the print. Left empty, it’s the place’s own name.', short: 'The big name (empty: the place’s)', kind: 'kept' },
  arrange: { title: 'Layout', what: 'How the place and its weather are set. The first four place the name (at the foot, on one line with the weather, centred, across the top) and work with the big temperature. The rest are whole compositions in the same faces: Monument, Horizon, Spine, Sentence, Corners, Numeral, Banner and Weather first.', short: 'How the words are set' },
  big: { title: 'Big temperature', what: 'The temperature set big, in any corner, or centred at the top or the foot, with the wind under it. The name keeps out of its way.', short: 'Where the big temperature goes', real: 'The temperature 2 m up at the place, from Open-Meteo.' },
  blend: { title: 'Blend', what: 'How the words meet the print. Plus lighter: white words add light to the colours under them, so they’re the print’s own colour made lighter, and still read; on a pale print, dark words take light away instead (plus-darker). Normal: plain white or black ink, let through just enough to read.', short: 'Words in the print’s colour, or plain ink' },
  inkStrength: { title: 'Strength', what: 'How strongly the words show. At 0 they’re the least that reads (3.4:1 for the name and the big number, 4.5:1 for the small print), so the most of the print’s colour comes through; at 100% they’re solid. The same for every word on the print.', short: 'From the least that reads to solid' },
  size: { title: 'Size', what: 'Click any of the words on the print (or its chip here) to size that piece: the name, the temperature, the sky, the small print. 100% is as the layout sets it. Each grows only as far as it stays on the page, clear of the other words and the mark; a long sentence runs on under the mark. The temperature beside the name grows as a step from it (twice the name to start with).', short: 'Click words on the print to size them' },
  'size.dial': { title: 'Size', what: 'The picked piece’s size. 100% is as the layout sets it; the dial stops where the piece would leave the page or meet the other words or the mark. Escape, or a click off the words, lets the piece go.', short: 'Its size (100%: as laid out)' },
  'size.pop': { title: 'Size', what: 'The size of the words you clicked. 100% is as the layout sets it; the dial stops where they would leave the page or meet the other words or the mark. Escape, or a click off the words, lets them go.', short: 'Its size (100%: as laid out)' },
  small: { title: 'Under the name', what: 'What’s printed under the name: one line of the weather (the temperature and the wind at the place), everything (where it is, the hour, and which number makes which line), or nothing.', short: 'The weather, everything, or nothing', real: 'The temperature 2 m up and the wind 10 m up at the place, from Open-Meteo.' },
}

// a text row that keeps what's typed to itself and hands it on after a short pause, so typing is
// instant and the print (and every thumbnail made from it) redraws once per pause, not per key
function NameRow({ id, label, value, placeholder, onChange }) {
  const v = value ?? ''
  const [text, setText] = useState(v)
  const sent = useRef(v)
  const send = useRef(onChange)
  send.current = onChange
  useEffect(() => {
    // changed from outside (undo, a template, a suggestion): show it
    if (v !== sent.current) {
      sent.current = v
      setText(v)
    }
  }, [v])
  useEffect(() => {
    if (text === sent.current) return undefined
    const t = setTimeout(() => {
      sent.current = text
      send.current(text)
    }, 160)
    return () => clearTimeout(t)
  }, [text])
  return <Text id={id} label={label} value={text} placeholder={placeholder} onChange={setText} />
}

// a folder's rows: the lab's controls (../lab/Panel.jsx), with the name row of our own (it keeps
// every letter when typed fast); prefix: the treatment, where a key means something of its own
function Rows({ list, design, update, prefix }) {
  const own = (c, id) => (c.type === 'text' ? <NameRow key={id} id={id} label={c.label} value={design[c.key]} placeholder={c.placeholder && c.placeholder(design)} onChange={(x) => update({ [c.key]: x })} /> : c.type === 'sizes' ? <SizeRow key={id} design={design} update={update} /> : null)
  return <LabRows list={list} design={design} update={update} prefix={prefix} own={own} />
}
// a colourway's palette, along the foot of its tile
function Bands({ stops }) {
  return stops.map((c, i) => <i key={i} style={{ background: c }} />)
}
// the mark in the middle of the print, on the big temperature's grid (no option goes there)
function StarMark() {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0.6 C5.4 3.6 6.4 4.6 9.4 5 C6.4 5.4 5.4 6.4 5 9.4 C4.6 6.4 3.6 5.4 0.6 5 C3.6 4.6 4.6 3.6 5 0.6Z" fill="currentColor" />
    </svg>
  )
}

// --- the folders' titles: a few words for what each holds, so the chain reads with them shut ---
const linesSummary = (d) => `~${Math.round(d.lines)} strands, ${pct(d.crisp ?? 0.6)} sharp`
const inksSummary = (d) => `${rampName(d.ramp, 'aurora')}, ${((COLOUR_MEANS.find(([k]) => k === d.colour) || COLOUR_MEANS[0])[1]).toLowerCase()}`
const layoutSummary = (d) => {
  const b = bigOf(d)
  return b === 'none' || COMPOSED.has(arrangeOf(d)) ? ARRANGE[arrangeOf(d)][0] : `Big temperature, ${BIG[b][0].toLowerCase()}`
}

// the pieces set at a size of their own, in a few words (", name 120%")
const sizesSummary = (d) => {
  const S = sizesOf(d)
  // (the sky has its own line only in Weather first; the temperature's size is the Layout folder's)
  const set = Object.keys(PIECES).filter((k) => k !== 'big' && (k !== 'head' || arrangeOf(d) === 'weather') && Math.abs(S[k] - 1) > 0.005)
  return set.length ? `, ${set.map((k) => `${PIECES[k].label.replace(/^The /, '')} ${Math.round(S[k] * 100)}%`).join(', ')}` : ''
}

const nameOf = (d) => {
  const where = (d.title && d.title.trim()) || (d.place && d.place.name) || 'Somewhere'
  return `${TEMPLATES[tplOf(d)].label} · ${where} · ${rampName(d.ramp, 'aurora')}`
}

// --- suggestions, from near to further: first the curated looks (on whatever isn't locked), then
// three in eight from the other templates, each in one of the looks, with what's locked coming along ---
const LOOKS_NOW = (LOOKS.strands || []).map(({ name, ...look }) => look)
function suggest(design, { locks, n, saved }) {
  const aspects = adapter.aspects
  const seed = Date.now()
  const near = suggestFromLooks(design, { aspects, looks: LOOKS_NOW, locks, saved, n, seed })
  const far = []
  const r = rng(seed + 1)
  const keep = (d) => {
    let x = d
    for (const a of aspects) if (locks[a.key] || a.stay) x = withAspect(x, a, aspectOf(design, a))
    return x
  }
  const from = Object.keys(TEMPLATES).filter((k) => k !== tplOf(design)).map((k) => designFor(k))
  for (let i = from.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[from[i], from[j]] = [from[j], from[i]]
  }
  for (const d0 of from) {
    const d = keep(d0)
    far.push(r() < 0.5 ? d : suggestFromLooks(d, { aspects, looks: LOOKS_NOW, locks, n: 1, seed: Math.floor(r() * 1e9) })[0] || d)
  }
  const want = Math.round(n * 0.375)
  const out = []
  const seen = new Set([keyOf(design)])
  const add = (d) => {
    const k = keyOf(d)
    if (out.length >= n || seen.has(k)) return
    seen.add(k)
    out.push(d)
  }
  near.slice(0, n - want).forEach(add)
  far.forEach(add)
  near.slice(n - want).forEach(add)
  return out
}

const adapter = {
  name: 'Placeprint Lab',
  noun: 'print',
  // the tiles are the prints' shape (width ÷ height): every print is 2:3
  thumbAspect: 2 / 3,
  explain: EXPLAIN,
  explainTags: { kept: 'Suggestions leave it' },

  aspects: [
    {
      key: 'place',
      label: 'Place',
      vary: false,
      stay: true, // a place you found stays when you switch templates (a saved one brings its own)
      fields: ['place', 'reach', 'snap'],
      summary: (d) => (d.place ? `${d.place.name} · ${(REACHES[d.reach] || REACHES.city).label}` : 'nowhere yet'),
      render: ({ design, update, lock }) => <PlacePanel design={design} update={update} lock={lock} />,
    },
    {
      key: 'lines',
      label: 'Lines',
      fields: ['lines', 'weight', 'smear', 'crisp', 'polish', 'glints', 'index', 'dashes'],
      summary: linesSummary,
      render: ({ design, update }) => <Rows list={LINES[design.kind] || []} prefix={design.kind} design={design} update={update} />,
    },
    {
      key: 'height',
      label: 'Height',
      fields: ['ground', 'height'],
      when: (d) => d.kind === 'strands',
      summary: (d) => `${(HEIGHT_SHOWS.find(([k]) => k === (d.height || 'raised')) || HEIGHT_SHOWS[0])[1]}, ground ${pct(d.ground)}`,
      render: ({ design, update }) => <Rows list={HEIGHT} prefix="strands" design={design} update={update} />,
    },
    {
      key: 'inks',
      label: 'Inks',
      variants: true,
      fields: ['paper', 'ink', 'accent', 'ramp', 'colour'],
      summary: inksSummary,
      render: ({ design, update }) => <Rows list={INKSETS[design.kind] || []} prefix={design.kind} design={design} update={update} />,
    },
    {
      key: 'you',
      label: 'You',
      fields: ['you'],
      summary: (d) => {
        const list = YOU_FOR[d.kind] || YOU_FOR.strands
        return YOU_MARKS[list.includes(d.you) ? d.you : list[0]][0]
      },
      render: ({ design, update }) => <Rows list={YOU[design.kind] || YOU.strands} prefix={design.kind} design={design} update={update} />,
    },
    {
      key: 'light',
      label: 'Light',
      fields: ['light', 'sheen'],
      summary: (d) => `${d.light === 'studio' ? 'A lamp' : 'The sky then'}, shine ${pct(d.sheen)}`,
      render: ({ design, update }) => <Rows list={LIGHT} design={design} update={update} />,
    },
    {
      key: 'type',
      label: 'Type',
      fields: ['face', 'blend', 'inkStrength'],
      summary: (d) => `${faceOf(d.face).label}, ${blendOf(d) === 'plus' ? 'plus lighter' : 'plain ink'}`,
      render: ({ design, update }) => <Rows list={TYPE} design={design} update={update} />,
    },
    {
      key: 'layout',
      label: 'Layout',
      fields: ['arrange', 'big', 'bigSize'],
      summary: layoutSummary,
      render: ({ design, update }) => <Rows list={LAYOUT} design={design} update={update} />,
    },
    {
      key: 'words',
      label: 'Words',
      vary: false,
      fields: ['title', 'small', 'legend', 'nameSize', 'headSize', 'smallSize'],
      summary: (d) => `${(d.title && d.title.trim()) || (d.place ? d.place.name : 'the place’s name')}${smallOf(d) === 'none' ? ', nothing under it' : smallOf(d) === 'full' ? ', everything under it' : ', the weather under it'}${sizesSummary(d)}`,
      render: ({ design, update }) => <Rows list={WORDS} design={design} update={update} />,
    },
  ],

  templates: () => Object.entries(TEMPLATES).map(([key, t]) => ({ key, label: t.label, design: designFor(key) })),
  templateKeyOf: tplOf,
  looks: [],
  // a folder's Looks strip: these, with their names (the suggestions draw from them too)
  variantLooks: LOOKS.strands || [],
  suggest,

  // a design from anywhere (the saved file, the inbox) with what's missing filled in from its template
  normalize: (d) => {
    // a kind the lab no longer has (Contour, Air, Strata, the View…) becomes the first template,
    // keeping only its place and name; a strands print from before the templates is Fine's
    const known = d && d.kind === 'strands'
    const base = designFor(known ? tplOf(d) : 'fine')
    const from = known ? d : d ? { place: d.place, reach: d.reach, snap: d.snap, title: d.title } : {}
    const out = { ...base, ...Object.fromEntries(Object.entries(from).filter(([, v]) => v !== undefined)), kind: 'strands', tpl: known ? tplOf(d) : 'fine' }
    if (!from.place) Object.assign(out, { place: base.place, reach: base.reach, snap: base.snap })
    if (from.place && !from.snap) delete out.snap // fetched live for its place
    return out
  },
  nameOf,

  // small: a tile in a strip (drawn smaller); zoom: a close-up of the middle (the mark)
  Thumb: ({ design, small, zoom, at }) => <Print design={design} w={small ? 96 : 220} n={256} view={zoom ? { x: at ? at[0] : 0.5, y: at ? at[1] : 0.5, zoom } : null} className="pp-thumb" />,
  views: [
    ['alone', 'Alone'],
    ['in-use', 'In use'],
    ['sheet', 'Sheet'],
  ],
  Stage,

  ready: () => Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`))),
}
export default adapter
