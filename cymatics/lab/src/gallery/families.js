// The Gallery's switch: families of looks, some in several versions (a second row), each named by
// what you see and explained in words under the bar while the pointer is on it.
//
// A look is drawn one of three ways (sourceOf):
//   stored   the rig's own photograph, PNG (salt, sand)
//   print    made here from the photograph's mask, in a worker (prints.js, print/*.js)
//   look     drawn grain by grain by the Look Lab's renderer from the photograph's grains (lookPrint.js)
// and As taken picks, per photograph, the way it was shown when it was taken.
//
//   FAMILIES                [{ key, label, line, versions?: [[key, label, line]…] }]
//   lookIdOf(family, versions)   'salt', 'ink.etching', 'looks.inks', 'taken'…
//   sourceOf(photo, id)     { kind: 'stored' | 'print' | 'look', id, file?, design? } for one photograph
//   familyOf(id)            the family key of a look id
//   fileNameOf(id)          its name in a download: 'salt', 'ink-etching', 'looks-three-inks'
import { RIG_LOOKS, lookDesign } from '../patterns/look.js'

const GRAIN_LOOKS = RIG_LOOKS.filter((l) => l.design)
// what the Gallery adds to a look's words (an older photograph kept no grains: they're rebuilt from it)
const LOOK_NOTES = { silverPlates: ' A photograph from before 10 December kept no plates, so it shows one shade.' }

export const FAMILIES = [
  {
    key: 'taken',
    label: 'As taken',
    line: 'Each photograph as you saw it when you took it: in the rig’s look then (Three inks, Silver…), or as the salt itself.',
  },
  { key: 'salt', label: 'Salt', line: 'White salt on the black steel plate, as it was photographed.' },
  { key: 'sand', label: 'Sand', line: 'The same grains as beach sand on the black plate.' },
  {
    key: 'looks',
    label: 'Looks',
    line: 'Your looks from the Look Lab, as the rig draws them: every grain a dot, coloured by where it lies.',
    versions: GRAIN_LOOKS.map((l) => [l.key, l.label, l.line + (LOOK_NOTES[l.key] ?? '')]),
  },
  {
    key: 'ink',
    label: 'Ink',
    line: 'The figure in ink on white cotton paper.',
    versions: [
      ['etching', 'Etching', 'An etching: the heavy lines bitten deep and printed a velvet blue-black, every loose grain its own crisp dot, the thick ink catching the light on its edge.'],
      ['letterpress', 'Letterpress', 'Letterpress: the figure pressed into thick cotton paper by an inked plate, lit low from one side, the ink a little salty where the press was heavy.'],
      ['marbled', 'Marbled', 'Marbled ink (suminagashi): rings of ink floated out from every line on water and bent by its drift, most faint and a few dark, lifted onto paper.'],
      ['stipple', 'Stipple', 'The first Ink print: every grain a dot of blue-black ink on cotton paper.'],
      ['line', 'Line', 'Clean ink: the heavy salt as solid black shapes and every thread a fine pen line, on white paper.'],
      ['outline', 'Outline', 'The shapes drawn round with a fine pen, hollow, and the threads between them.'],
      ['tattoo', 'Tattoo', 'The figure in hard black tattoo ink on light skin: bold and solid, with no shading.'],
    ],
  },
  {
    key: 'engraving',
    label: 'Engraving',
    line: 'The figure cut in lines with a burin and printed in ink on cotton paper: lines only, swelling where it’s dark.',
    versions: [
      ['banknote', 'Banknote', 'The whole sheet cut in rings round the middle, as a banknote’s portrait is: each ring swells where the salt lies and rides over its piles in relief.'],
      ['hatched', 'Hatched', 'The salt in straight hatching, as wide as the salt is deep, modelled by a light from the top left and cross-hatched in the deepest piles.'],
    ],
  },
  { key: 'cyanotype', label: 'Cyanotype', line: 'A sun print: white where the grains lay, Prussian blue where the light reached the paper.' },
  {
    key: 'mercury',
    label: 'Mercury',
    line: 'The salt as one body of liquid metal: the lines run together where they meet and bead where they thin, every thread round and mirroring a dark studio’s softbox and strip lights.',
  },
  {
    key: 'foil',
    label: 'Foil',
    line: 'The figure hot-foil stamped into black card: the foil sits a hair below the card, its walls catching a softbox at the top left.',
    versions: [
      ['silver', 'Silver', 'Polished silver foil in a dark studio: dark where it faces the room, glittering where its crinkle turns to the lamp.'],
      ['holographic', 'Holographic', 'A rainbow foil: round the lamp’s reflection its light splits into deep pink, lilac, blue, cyan and mint, in bands across the lines.'],
    ],
  },
  {
    key: 'caustics',
    label: 'Caustics',
    line: 'The piles cast in clear glass in sunlight: the light through them gathers on a black floor in bright cords and a fine net, like light on the floor of a pool.',
  },
]

const BY_KEY = Object.fromEntries(FAMILIES.map((f) => [f.key, f]))
export const familyOf = (id) => String(id || '').split('.')[0]
export const familyByKey = (k) => BY_KEY[k] ?? null

/** A look's name in a download, in its words: 'salt', 'ink-etching', 'looks-three-inks'. */
export function fileNameOf(id) {
  const [f, v] = String(id).split('.')
  const version = v && BY_KEY[f]?.versions?.find(([k]) => k === v)
  return [f, version ? version[1] : v]
    .filter(Boolean)
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** The look a family shows, with the version picked for it (or its first). */
export function lookIdOf(family, versions = {}) {
  const f = BY_KEY[family] ?? BY_KEY.salt
  if (!f.versions?.length) return f.key
  const v = f.versions.some(([k]) => k === versions[f.key]) ? versions[f.key] : f.versions[0][0]
  return `${f.key}.${v}`
}

/** How one photograph is drawn in a look. */
export function sourceOf(p, id) {
  if (id === 'taken') {
    const d = p?.design || {}
    if (GRAIN_LOOKS.some((l) => l.key === d.look)) return sourceOf(p, `looks.${d.look}`)
    return sourceOf(p, d.medium === 'sand' ? 'sand' : 'salt')
  }
  if (id === 'salt' || id === 'sand') return { kind: 'stored', id, file: id }
  if (familyOf(id) === 'looks') {
    const key = id.slice(6)
    const design = lookDesign(key)
    // plates side by side are drawn here only as salt (each plate keeps to its own tile in the rig)
    const side = p?.design?.plateView === 'side' && (p.design.plates ?? 1) > 1
    if (!design || side) return { kind: 'stored', id: 'salt', file: 'salt' }
    return { kind: 'look', id, key, design }
  }
  return { kind: 'print', id }
}
