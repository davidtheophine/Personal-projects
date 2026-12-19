// How the Pattern Rig shows its sand (the Look unit, design.look): the salt as a camera sees it
// (SandShade, what Photograph keeps), or one of David's looks from the Look Lab, every grain drawn
// as a dot coloured by where it lies (render/Particles.js, the Look Lab's renderer).
//
// The looks are copies of the four he saved in the Look Lab (data/looks/saved.json, 2026-12-09/10,
// newest first). David, 2026-12-10: "port the looks I've made onto the main pattern side. Keep the
// looks for later exploration with different materials." So the rig keeps them as they are here,
// while the Look Lab goes on exploring; to bring another over, copy its design in.
//
//   RIG_LOOKS               [{ key, label, line, design? }]: 'salt' has no design
//   lookDesign(key)         the Look Lab design for a look, or null for salt
import { normalize } from '../looks/design.js'

export const RIG_LOOKS = [
  {
    key: 'salt',
    label: 'Salt',
    line: 'The salt (or sand) on its plate as a camera sees it, lit from one side. What Photograph keeps.',
  },
  {
    key: 'inks',
    label: 'Three inks',
    line: 'Every other grain a dot: white in the lines, blue and pink in the loose salt, each grain a step of its own.',
    design: { kind: 'painting', form: 'dot', place: 'grains', size: 0.5, drawn: 2, spacing: 9, vary: 0.9, smear: 0.6, moving: 0.3, edge: 'plate', colourBy: 'lines', palette: 'inks', bands: 1, mix: 1, accents: 0.1, loose: 0.74, shine: 1, light: 'overhead', star: 'rays', starLen: 160, prism: 1, ground: 'black', ev: -2 },
  },
  {
    key: 'silver',
    label: 'Silver',
    line: 'Every other grain a dot in silver: white in the lines, greying away from them.',
    design: { kind: 'painting', form: 'dot', place: 'grains', size: 0.5, drawn: 2, spacing: 9, vary: 0.9, smear: 0.6, moving: 0.3, edge: 'plate', colourBy: 'lines', palette: 'silver', bands: 1, mix: 1, accents: 0.1, loose: 0.74, shine: 1, light: 'overhead', star: 'rays', starLen: 160, prism: 1, ground: 'black', ev: -2 },
  },
  {
    key: 'silverPlates',
    label: 'Silver by plate',
    line: 'Every grain a dot, each plate its own shade of silver, the plates laid over each other.',
    design: { kind: 'painting', form: 'dot', place: 'grains', size: 0.5, drawn: 1, spacing: 9, vary: 0.9, smear: 0.6, moving: 0.4, edge: 'plate', colourBy: 'plates', palette: 'silver', bands: 1, mix: 0.95, accents: 0.1, loose: 0.74, shine: 1, light: 'overhead', star: 'rays', starLen: 100, prism: 0.9, ground: 'black', ev: -2 },
  },
  {
    key: 'night',
    label: 'Night',
    line: 'Every grain a dot, white in the lines deepening to navy, one in ten pink, cyan, lilac or lime.',
    design: { kind: 'painting', form: 'dot', place: 'grains', size: 0.5, drawn: 1, spacing: 9, vary: 0.9, smear: 0.6, moving: 0.55, edge: 'plate', colourBy: 'lines', palette: 'night', bands: 1, mix: 0.95, accents: 0.1, loose: 0.74, shine: 1, light: 'overhead', star: 'rays', starLen: 100, prism: 0.9, ground: 'black', ev: -2 },
  },
]

export const LOOK_KEYS = RIG_LOOKS.map((l) => l.key)
const BY_KEY = Object.fromEntries(RIG_LOOKS.map((l) => [l.key, l]))
const DESIGNS = Object.fromEntries(RIG_LOOKS.filter((l) => l.design).map((l) => [l.key, normalize(l.design)]))

export const rigLook = (key) => BY_KEY[key] ?? BY_KEY.salt

/** The Look Lab design for a look (looks/design.js), or null for the salt. */
export const lookDesign = (key) => DESIGNS[key] ?? null
