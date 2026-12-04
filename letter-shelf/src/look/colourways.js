// Colourways: for every envelope stock, letter paper and stamp, five colours it really comes in,
// each with the ink (and band, liner or foil) that suits it. The first is always the template
// as it was designed; the rest are alternatives of the same stock, so any of them can be mixed
// with any other part.
//
// A colourway is a patch onto a direction. Light inks don't show on dark paper (ink darkens
// what it's printed on), so a dark colourway prints its words in foil instead.

import { DIRECTIONS, PAPERS, resolve } from './direction.js'
import { resolveEnvelope } from './envelope.js'

// [name, colour, ink, accent (band, liner or foil), extra]
const ENVELOPE = {
  kraft: [
    ['Natural kraft', '#B98B5D', '#1E1A18', '#8A3B2A'],
    ['White kraft', '#EDE4D3', '#2A2420', '#A0463A'],
    ['Dark kraft', '#8A6440', '#15120F', '#E9DDC7'],
    ['Red kraft', '#9E4A35', '#1A0F0C', '#E7D3B8'],
    ['Black kraft', '#2C2925', '#E6DCC8', '#C9A54A', { print: 'foil' }],
  ],
  glassine: [
    ['Clear', '#EEEEE8', '#2B2B2B', '#C8342B', { opacity: 0.6 }],
    ['Frosted', '#F5F5F2', '#2B2B2B', '#C8342B', { opacity: 0.78 }],
    ['Smoke', '#C8CACC', '#1F1F1F', '#3A3A3A', { opacity: 0.62 }],
    ['Sky', '#D6E5F3', '#1E3F5E', '#1F3E8C', { opacity: 0.62 }],
    ['Amber', '#EBD7AE', '#3B2A14', '#8A3B2A', { opacity: 0.64 }],
  ],
  pinkvellum: [
    ['Blush', '#F2B6D4', '#5B2A3A', '#A83E5E', { opacity: 0.74 }],
    ['Lilac', '#D7C4EE', '#3E2F5C', '#6B4FA3', { opacity: 0.74 }],
    ['Mint', '#C3E8D6', '#24483A', '#2E7A5C', { opacity: 0.74 }],
    ['Butter', '#F3E6A4', '#5A4A1A', '#B08A2E', { opacity: 0.74 }],
    ['Sky', '#BCDDF3', '#1E3F5E', '#2B5F94', { opacity: 0.74 }],
  ],
  colour: [
    ['Mint', '#D6EBD6', '#1E3A2F', '#2E6B4A'],
    ['Dove grey', '#DCDCD8', '#2A2A2A', '#5A5A5A'],
    ['Terracotta', '#C8775A', '#2A140C', '#F0DCC8'],
    ['Mustard', '#D9A93E', '#2B220C', '#F3E6C4'],
    ['Navy', '#22304F', '#E9E4DA', '#C9A54A', { print: 'foil' }],
    ['Forest', '#233A2E', '#E9E4DA', '#C9A54A', { print: 'foil' }],
    ['Oxblood', '#4A1E22', '#E9E4DA', '#D4B56A', { print: 'foil' }],
  ],
  aged: [
    ['Cream', '#EEE5D2', '#3B2A1E', '#B23A2A'],
    ['Ivory', '#F2ECDC', '#3B2A1E', '#2B4C8A'],
    ['Buff', '#E3CFA8', '#3A2614', '#7A2E22'],
    ['Grey', '#D9DAD2', '#2B2B28', '#6E2F2A'],
    ['Faded rose', '#EAD7CF', '#4A2A2A', '#8A3B4A'],
  ],
  cotton: [
    ['Natural', '#F7F5EF', '#1F2B3D', '#C9B27A'],
    ['Bright white', '#FCFCFA', '#17171C', '#9A9A9A'],
    ['Ecru', '#EEE4D0', '#3A2A1A', '#9A7B3A'],
    ['Pearl grey', '#E3E2DE', '#26262A', '#8C8C90'],
    ['Soft blue', '#DCE4EC', '#1C2A44', '#4A6A94'],
  ],
  laid: [
    ['Cream', '#F4F1E6', '#1F2A44', '#C23A2C'],
    ['White', '#F8F8F3', '#17171C', '#2B4C8A'],
    ['Sand', '#E8DDC5', '#3A2A1A', '#8A3B2A'],
    ['Pale grey', '#E2E2DC', '#26262A', '#5A5A5A'],
    ['Pale blue', '#DDE4EA', '#1C2A44', '#2B4C8A'],
  ],
  bond: [
    ['White', '#F5F5F2', '#17171C', '#3D2FD9'],
    ['Cream', '#F4EEDC', '#2A241C', '#8A3B2A'],
    ['Pale blue', '#E1E8F0', '#1C2A44', '#2B4C8A'],
    ['Pale pink', '#F2E3E3', '#4A2028', '#A83E5E'],
    ['Pale green', '#E3EEE2', '#1E3A2F', '#2E6B4A'],
  ],
  vellum: [
    ['Airmail white', '#EDF0F2', '#1B2A55', '#1F3E8C', { opacity: 0.9 }],
    ['Pale blue', '#DCE7F3', '#1B2A55', '#1F3E8C', { opacity: 0.9 }],
    ['Pale pink', '#F3E3E6', '#4A2028', '#C8102E', { opacity: 0.9 }],
    ['Pale yellow', '#F4EFD3', '#3A2E10', '#1F3E8C', { opacity: 0.9 }],
    ['Pale green', '#E1EFE2', '#1E3A2F', '#2E6B4A', { opacity: 0.9 }],
  ],
  linen: [
    ['White', '#F5F3EE', '#1C2A4A', '#C9B27A'],
    ['Cream', '#F1EAD9', '#3A2A1A', '#9A7B3A'],
    ['Grey', '#D9D8D4', '#26262A', '#6A6A6A'],
    ['Navy', '#26324F', '#E9E4DA', '#D9CDB4', { print: 'foil' }],
    ['Forest', '#2A3B30', '#E9E4DA', '#C9A54A', { print: 'foil' }],
  ],
  recycled: [
    ['Oatmeal', '#ECE9E1', '#2B2B2B', '#5F6B7B'],
    ['Grey', '#D8D7D1', '#232323', '#5A5A5A'],
    ['Fleck brown', '#D8CBB4', '#2A2018', '#6E4A2A'],
    ['Sage', '#D6DCCE', '#24302A', '#4A6A4A'],
    ['Dusty rose', '#E7D7D2', '#3A2226', '#8A4A50'],
  ],
  washi: [
    ['Natural', '#F2EFE6', '#1E1E1E', '#B3261E'],
    ['Pale indigo', '#D9DFEA', '#1F2E4F', '#2B3F6E'],
    ['Persimmon', '#EFC7A8', '#3A1E10', '#B3261E'],
    ['Matcha', '#DDE3C4', '#2A3420', '#4A5A2A'],
    ['Sumi', '#4E4D4A', '#E9E4DA', '#D9DCE2', { print: 'foil' }],
  ],
  parchment: [
    ['Natural', '#EBDDBE', '#3A2614', '#7A1F1F'],
    ['Light', '#F1E8D2', '#3A2614', '#7A1F1F'],
    ['Dark', '#DCC6A0', '#2A1A0C', '#5A1A14'],
    ['Antique grey', '#D8D2C2', '#2B2620', '#5A3A2A'],
    ['Rose', '#E7D3C4', '#3A1E1A', '#7A2A2A'],
  ],
  blackcard: [
    ['Black', '#1E1E20', '#E8E8EC', '#D9DCE2', { print: 'foil' }],
    ['Charcoal', '#2E3033', '#E8E8EC', '#C9A54A', { print: 'foil' }],
    ['Navy', '#1C2333', '#E8E8EC', '#C9A54A', { print: 'foil' }],
    ['Forest', '#1F2B24', '#E8E8EC', '#B87333', { print: 'foil' }],
    ['Oxblood', '#3A1D20', '#E8E8EC', '#D4B56A', { print: 'foil' }],
  ],
}

// letter papers: [name, paper colour, ink, pen]
const PAPER = {
  bond: [
    ['White', '#F5F5F2', '#17171C', '#2A3F8F'],
    ['Cream', '#F4EEDC', '#2A241C', '#2A3F8F'],
    ['Pale blue', '#E6ECF2', '#1C2A44', '#1C2A44'],
    ['Grey', '#E4E4E0', '#1A1A1A', '#2A3F8F'],
    ['Pale pink', '#F3E6E4', '#3A1E24', '#6B2033'],
  ],
  laid: [
    ['Cream', '#F4F1E6', '#1F2A44', '#1F2A44'],
    ['White', '#F8F8F3', '#17171C', '#2A3F8F'],
    ['Blue-grey', '#E2E6EA', '#1C2A44', '#1C2A44'],
    ['Sand', '#ECE2CC', '#3A2A1A', '#3A2A1A'],
    ['Pale green', '#E4ECE0', '#1E3A2F', '#1E3A2F'],
  ],
  cotton: [
    ['Natural', '#F7F5EF', '#25303F', '#25303F'],
    ['Bright white', '#FCFCFA', '#17171C', '#2A3F8F'],
    ['Ecru', '#EFE6D3', '#3A2A1A', '#3A2A1A'],
    ['Grey', '#E6E5E1', '#26262A', '#26262A'],
    ['Blush', '#F3E5E1', '#3A1E24', '#6B2033'],
  ],
  kraft: [
    ['Natural kraft', '#B98B5D', '#1E1A18', '#1E1A18'],
    ['White kraft', '#EDE4D3', '#2A2420', '#2A2420'],
    ['Light kraft', '#CFAE85', '#1E1A18', '#1E1A18'],
    ['Grey board', '#BDB8AE', '#1A1A1A', '#1A1A1A'],
    ['Red kraft', '#B0644A', '#140C0A', '#140C0A'],
  ],
  washi: [
    ['Natural', '#F2EFE6', '#151515', '#151515'],
    ['Pale indigo', '#E1E5EE', '#1F2E4F', '#1F2E4F'],
    ['Persimmon', '#F3E0D0', '#3A1E10', '#3A1E10'],
    ['Matcha', '#E6EAD6', '#2A3420', '#2A3420'],
    ['Grey', '#E4E3DE', '#1A1A1A', '#1A1A1A'],
  ],
  vellum: [
    ['Airmail white', '#EDF0F2', '#1B2A55', '#1B2A55'],
    ['Pale blue', '#DFE8F3', '#1B2A55', '#1B2A55'],
    ['Pale pink', '#F3E5E8', '#4A2028', '#4A2028'],
    ['Pale yellow', '#F4F0D8', '#3A2E10', '#3A2E10'],
    ['Pale green', '#E4F0E5', '#1E3A2F', '#1E3A2F'],
  ],
  newsprint: [
    ['Newsprint', '#E3E1DA', '#1A1A1A', '#1A1A1A'],
    ['White', '#EFEDE7', '#1A1A1A', '#1A1A1A'],
    ['Salmon', '#F2D9C4', '#1A1A1A', '#1A1A1A'],
    ['Grey', '#D9D7D0', '#141414', '#141414'],
    ['Yellowed', '#E6DCC0', '#2A2214', '#2A2214'],
  ],
  recycled: [
    ['Oatmeal', '#ECE9E1', '#2B2B2B', '#2A3F8F'],
    ['Grey', '#DEDDD7', '#232323', '#232323'],
    ['Fleck brown', '#DDD1BC', '#2A2018', '#2A2018'],
    ['Sage', '#DCE1D4', '#24302A', '#24302A'],
    ['Dusty rose', '#EADCD7', '#3A2226', '#3A2226'],
  ],
  linen: [
    ['White', '#F5F3EE', '#1C2A4A', '#1C2A4A'],
    ['Cream', '#F1EAD9', '#3A2A1A', '#3A2A1A'],
    ['Grey', '#E2E1DD', '#26262A', '#26262A'],
    ['Pale blue', '#E3E8EF', '#1C2A4A', '#1C2A4A'],
    ['Pale green', '#E4EBE2', '#1E3A2F', '#1E3A2F'],
  ],
  watercolour: [
    ['White', '#F8F7F2', '#2C3A4F', '#2C3A4F'],
    ['Cream', '#F3EDDD', '#3A2A1A', '#3A2A1A'],
    ['Pale grey', '#E8E8E4', '#26262A', '#26262A'],
    ['Pale blue', '#E4EAF1', '#1F2E4F', '#1F2E4F'],
    ['Pale rose', '#F3E4E1', '#4A2028', '#4A2028'],
  ],
  parchment: [
    ['Natural', '#EBDDBE', '#3A2614', '#3A2614'],
    ['Light', '#F1E8D2', '#3A2614', '#3A2614'],
    ['Dark', '#DCC6A0', '#2A1A0C', '#2A1A0C'],
    ['Antique grey', '#DDD7C8', '#2B2620', '#2B2620'],
    ['Rose', '#EBD9CC', '#3A1E1A', '#3A1E1A'],
  ],
  glassine: [
    ['Clear', '#EEEEE8', '#2B2B2B', '#2B2B2B'],
    ['Frosted', '#F5F5F2', '#2B2B2B', '#2B2B2B'],
    ['Smoke', '#D2D4D6', '#1F1F1F', '#1F1F1F'],
    ['Sky', '#DCE8F4', '#1E3F5E', '#1E3F5E'],
    ['Amber', '#EEDDBB', '#3B2A14', '#3B2A14'],
  ],
  pinkvellum: [
    ['Blush', '#F2B6D4', '#5B2A3A', '#5B2A3A'],
    ['Lilac', '#DCCBF0', '#3E2F5C', '#3E2F5C'],
    ['Mint', '#C9EBDA', '#24483A', '#24483A'],
    ['Butter', '#F4E8AE', '#5A4A1A', '#5A4A1A'],
    ['Sky', '#C3E0F4', '#1E3F5E', '#1E3F5E'],
  ],
  colour: [
    ['Mint', '#D6EBD6', '#1E3A2F', '#1E3A2F'],
    ['Dove', '#E0E0DC', '#2A2A2A', '#2A2A2A'],
    ['Pale terracotta', '#EBCDBC', '#3A1E14', '#3A1E14'],
    ['Butter', '#F2E8BE', '#3A2E10', '#3A2E10'],
    ['Sky', '#D9E7F2', '#1C2A44', '#1C2A44'],
  ],
  aged: [
    ['Cream', '#EEE5D2', '#3B2A1E', '#3B2A1E'],
    ['Ivory', '#F2ECDC', '#3B2A1E', '#3B2A1E'],
    ['Buff', '#E5D4B2', '#3A2614', '#3A2614'],
    ['Grey', '#DDDED7', '#2B2B28', '#2B2B28'],
    ['Faded rose', '#ECDCD4', '#4A2A2A', '#4A2A2A'],
  ],
  blackcard: [
    ['Black', '#1E1E20', '#E8E8EC', '#D9DCE2', { style: 'foil', foil: '#D9DCE2' }],
    ['Charcoal', '#2E3033', '#E8E8EC', '#C9A54A', { style: 'foil', foil: '#C9A54A' }],
    ['Navy', '#1C2333', '#E8E8EC', '#C9A54A', { style: 'foil', foil: '#C9A54A' }],
    ['Forest', '#1F2B24', '#E8E8EC', '#B87333', { style: 'foil', foil: '#B87333' }],
    ['Oxblood', '#3A1D20', '#E8E8EC', '#D4B56A', { style: 'foil', foil: '#D4B56A' }],
  ],
}

// stamps: [name, ink (colour A), its paper, extra]
const STAMP_INKS = [
  ['Ultramarine', '#3D2FD9', '#F3EEE4'],
  ['Vermilion', '#D6452B', '#F3EEE4'],
  ['Forest', '#2F5D46', '#F1EEE2'],
  ['Black', '#1A1A1A', '#F7F7F4'],
  ['Plum', '#6B2D5C', '#F4E6EC'],
]
const STAMP = {
  wax: [
    ['Sealing red', '#B3261E'],
    ['Bottle green', '#2E5D3A'],
    ['Midnight', '#1F2A4A'],
    ['Black', '#1A1A1A'],
    ['Old gold', '#B8914A'],
  ],
  airmail: [
    ['Air blue', '#1F3E8C'],
    ['Navy', '#1B2A55'],
    ['Green', '#2E6B4A'],
    ['Black', '#1A1A1A'],
    ['Burgundy', '#7A1F2E'],
  ],
  polaroid: [
    ['Colour', '#1C2A4A', '#FFFFFF', { portrait: 'color' }],
    ['Black and white', '#1A1A1A', '#FFFFFF', { portrait: 'mono' }],
    ['Blue', '#2B4C8A', '#F2F4F7', { portrait: 'duotone' }],
    ['Red', '#B3261E', '#F7EEEA', { portrait: 'duotone' }],
    ['Sepia', '#6E4A2A', '#F3EADB', { portrait: 'duotone' }],
  ],
}

const near = (a, b, t = 30) => {
  const h = (x) => x.replace('#', '').toLowerCase()
  if (!a || !b) return false
  const pa = h(a)
  const pb = h(b)
  let d = 0
  for (let i = 0; i < 6; i += 2) d += Math.abs(parseInt(pa.slice(i, i + 2), 16) - parseInt(pb.slice(i, i + 2), 16))
  return d < t
}

// the template as designed first, then the stock's own colourways that aren't the same colour
const fiveOf = (own, list) => {
  const out = [own]
  for (const w of list) if (out.length < 5 && !near(w.color, own.color, 14)) out.push(w)
  for (const w of list) if (out.length < 5 && !out.includes(w)) out.push(w)
  return out
}

/** An envelope template's five colourways: { name, color, accent, patch } (patch: onto `envelope`). */
export function envelopeColourways(direction) {
  const e = resolveEnvelope(direction)
  const own = { name: 'As designed', color: e.color, accent: e.trimWidth > 0 ? e.trim : e.lined ? e.liner : e.relief === 'foil' || e.print === 'foil' ? e.foil || resolve(direction).type.foil : e.ink || resolve(direction).type.ink, patch: {} }
  const list = (ENVELOPE[e.stock] || ENVELOPE.colour).map(([name, color, ink, accent, extra = {}]) => {
    const patch = { color, ink, ...extra }
    if (e.trimWidth > 0) patch.trim = accent
    if (e.lined) patch.liner = accent
    if (e.relief === 'foil' || extra.print === 'foil') patch.foil = accent
    if (extra.print === 'foil' && e.relief === 'print') patch.relief = 'foil'
    return { name, color, accent, patch }
  })
  return fiveOf(own, list)
}

/** A letter paper's five colourways: { name, color, accent, patch } (patch: { paper, type }). */
export function paperColourways(direction) {
  const d = resolve(direction)
  const own = { name: 'As designed', color: d.paper.color, accent: d.type.ink, patch: {} }
  const recipe = PAPERS[d.paper.kind] || PAPERS.bond
  const rel = (target, sample) => {
    // keep the recipe's fibre and specks in step with the new colour
    const t = target.replace('#', '')
    const b = recipe.color.replace('#', '')
    const sm = sample.replace('#', '')
    let out = '#'
    for (let i = 0; i < 6; i += 2) {
      const tb = parseInt(b.slice(i, i + 2), 16)
      const k = tb > 4 ? parseInt(sm.slice(i, i + 2), 16) / tb : 1
      out += Math.round(Math.min(255, parseInt(t.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')
    }
    return out
  }
  const list = (PAPER[d.paper.kind] || PAPER.bond).map(([name, color, ink, pen, extra = {}]) => ({
    name,
    color,
    accent: ink,
    patch: { paper: { color, fibre: rel(color, recipe.fibre), fleck: rel(color, recipe.fleck) }, type: { ink, noteInk: pen, ...extra } },
  }))
  return fiveOf(own, list)
}

/** A stamp's five colourways: { name, color, accent, patch } (patch: onto `stamp`). */
export function stampColourways(direction) {
  const s = resolve(direction).stamp
  const own = { name: s.palette === 'sender' ? 'Each sender’s colour' : 'As designed', color: s.palette === 'sender' ? '#8A8A8A' : s.colorA, accent: s.paperColor || s.colorB, patch: {} }
  const raw = STAMP[s.design] || STAMP_INKS
  const list = raw.map(([name, ink, paper, extra = {}]) => ({
    name,
    color: ink,
    accent: paper || s.paperColor || s.colorB,
    patch: { palette: 'fixed', colorA: ink, ...(paper ? { colorB: paper, paperColor: paper } : {}), ...extra },
  }))
  return fiveOf(own, list)
}

/** A direction with one part in one of its colourways. */
export function withColourway(direction, part, index) {
  const ways = part === 'envelope' ? envelopeColourways(direction) : part === 'letter' ? paperColourways(direction) : stampColourways(direction)
  const w = ways[index]
  if (!w || index === 0) return direction
  if (part === 'envelope') return { ...direction, envelope: { ...resolveEnvelope(direction), ...w.patch } }
  if (part === 'letter') {
    const d = resolve(direction)
    return { ...direction, paper: { ...d.paper, ...w.patch.paper }, type: { ...d.type, ...w.patch.type } }
  }
  const d = resolve(direction)
  return { ...direction, stamp: { ...d.stamp, ...w.patch } }
}

/** Every named direction's parts have five colourways (the check the tests make). */
export function allColourways() {
  return Object.entries(DIRECTIONS).map(([key, dir]) => ({ key, envelope: envelopeColourways(dir), letter: paperColourways(dir), stamp: stampColourways(dir) }))
}
