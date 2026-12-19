// Every dialled-in value lives here. Iterate in this file.

export const CONFIG = {
  brand: 'FORME',
  season: 'Try-on · Autumn',

  // Rows run across the person at the height of the body part they dress.
  // zone: [top, bottom] of that body part, as a fraction of the person image's
  // height. card: card height as a fraction of the person's height.
  // The engine applies garments in ORDER, so a top always drapes over the
  // trousers' waistband and shoes go on after the trouser hems.
  rows: [
    { id: 'hats', label: 'Hats', zone: [0.04, 0.17], card: 0.15 },
    { id: 'tops', label: 'Tops', zone: [0.17, 0.5], card: 0.24 },
    { id: 'bottoms', label: 'Bottoms', zone: [0.48, 0.88], card: 0.26 },
    { id: 'shoes', label: 'Shoes', zone: [0.86, 0.97], card: 0.14 },
  ],
  order: ['bottoms', 'tops', 'shoes', 'hats'],

  // The stand-in: a render of Ten24's free full-body scan (credit: Ten24).
  standIn: { id: 'standin', src: '/person/standin.png', label: 'Stand-in model' },

  // Free, public AI try-on on Hugging Face. Requests go straight from the
  // visitor's browser, so every visitor uses their own free quota.
  engines: {
    garments: { space: 'fashn-ai/fashn-vton-1.5', steps: 30 }, // tops + bottoms (Apache-2.0 model)
    accessories: { space: 'Qwen/Qwen-Image-Edit-2509', steps: 28 }, // shoes + hats, by instruction
  },

  // Removing Zara's backdrop from product photos (see keyer.js for the terms).
  cutout: { tolerance: 6, soft: 14, step: 7, trim: true },

  // Narrow portrait screens: person height (fraction of the stage) and top offset (px).
  phone: { personHeight: 0.5, top: 58 },

  // A card fades into the body between these distances from the centre
  // (in card widths): fully visible beyond start, gone at end.
  absorb: { start: 0.9, end: 0.35 },

  motion: {
    wipeMs: 720, // the new look sweeping across, in the direction you swiped
    wipeSoftness: 7, // % of the image width the reveal edge feathers over
    settleIdleMs: 140, // no scroll events for this long = the row has settled
  },
}

export const rowById = Object.fromEntries(CONFIG.rows.map((r) => [r.id, r]))
