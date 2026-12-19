// The presets: David's saved work, each a pattern (how the plate hears) and a look (how it's drawn).
// David, 2026-12-16: "I have some saved presets of views I like, especially with salt… Have the saved
// presets for a reason, because I like those, and I want to see that reflected here as well."
//
// They're copies, not read live from his files (data/** is his, and the site is static):
//   - his rig pattern: the one he tuned and last left the rig on (data/patterns/state.json, 2026-12-11:
//     snapped, four steel plates of 27 cm × 0.6 mm split at 412, 799 and 1,140 Hz, each ringing its
//     loudest note, detail 16, moving salt at 35%), the pattern he watched figures form on and the beats
//     move (David, 2026-12-16: "I had a bunch of tweaked settings… I feel like I've lost a lot of
//     that"). The four looks he saved in the Look Lab (data/looks/saved.json, via patterns/look.js)
//     and Salt all play it, so switching between them changes only the drawing: the sand, the figure
//     and the song carry on (David: "switching between modes shouldn't reset the whole thing");
//   - the two patterns he saved in the rig (data/patterns/saved.json: Snapped on 21 cm aluminium,
//     2026-12-07; Straight on 24 cm steel, 2026-12-09), each on three plates, so moving to or from
//     them sprinkles fresh sand (the plates change), but the picture stays up while it settles.
// Each is written as what differs from Bands (design.js PRESETS[0]). To bring another over, copy its
// difference in.
//
//   SITE_PRESETS       [{ key, label, hint, look, patch }] in the top bar's order (the first opens)
//   presetDesign(key)  the full design for the session
import { PRESETS, normalize } from '../patterns/design.js'

// his rig pattern (data/patterns/state.json current, 2026-12-11), against Bands
const RIG = {
  detail: 16,
  foldLo: 400,
  foldHi: 1600,
  pick: 'loudest',
  plates: 4,
  xoverLo: 412,
  xoverHi: 1140,
  xoverMid: 799,
  sizeCm: 27,
  thicknessMm: 0.6,
  moveLight: 0.35,
}

export const SITE_PRESETS = [
  { key: 'inks', label: 'Three inks', hint: 'Your Three inks look, on your four 27 cm plates', look: 'inks', patch: RIG },
  { key: 'silver', label: 'Silver', hint: 'Your Silver look, on your four 27 cm plates', look: 'silver', patch: RIG },
  { key: 'silverPlates', label: 'Silver by plate', hint: 'Your Silver look, a shade for each of your four plates', look: 'silverPlates', patch: RIG },
  { key: 'night', label: 'Night', hint: 'Your Night look, on your four 27 cm plates', look: 'night', patch: RIG },
  {
    key: 'salt',
    label: 'Salt',
    hint: 'Salt on four steel plates, 27 cm, each ringing its loudest note',
    look: 'salt',
    patch: RIG,
  },
  {
    key: 'aluminium',
    label: 'Salt on aluminium',
    hint: 'Salt on three aluminium plates, 21 cm, snapped to their notes',
    look: 'salt',
    patch: {
      breath: 0.35,
      vibrato: 20,
      bowEvery: 1,
      bowMove: 'blend',
      bowGlide: 3,
      detail: 10.5,
      bowPath: 'leap',
      window: 50,
      outside: 'keep',
      xoverLo: 300,
      xoverHi: 1800,
      material: 'aluminium',
      sizeCm: 21,
      thicknessMm: 1,
      q: 377,
      hop: 0.09,
      drift: 0.1,
      speed: 1,
      clarity: 0,
      moveLight: 1,
    },
  },
]

export const presetOf = (key) => SITE_PRESETS.find((p) => p.key === key) ?? SITE_PRESETS[0]

export const presetDesign = (key) => {
  const p = presetOf(key)
  return normalize({ ...PRESETS[0].design, ...p.patch, look: p.look })
}
