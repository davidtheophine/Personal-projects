/**
 * The film's sound effects: every recording it plays, where it comes from, what's cut from it and where its hit is.
 * `node scripts/sfx.mjs` fetches each one, cuts and cleans it, and writes public/media/sfx/<key>.flac (gitignored: the
 * repo is public, and Sonniss's licence allows no resale of the sounds as they are). mix.ts plays them as score.ts
 * says. SOUNDS.md credits them all. Node reads this file as it is (type stripping), so: types and data only.
 *
 * The sources, all free for a public film with no credit owed:
 * - Sonniss #GameAudioGDC bundles (royalty-free, commercial, no attribution; no resale as-is, no AI training): single
 *   files out of the bundle zips on archive.org's copy, item `sonniss.com-gdc-game-audio-bundles`
 * - Freesound, CC0 only: its HQ preview (the original needs a login)
 * - VSCO 2 CE (Versilian Studios, CC0), at a pinned commit
 */

/** The stems, a lane each on the rig */
export type Bus = "touch" | "objects" | "air" | "low" | "room"
export const BUSES: { id: Bus; label: string; note: string }[] = [
  { id: "touch", label: "Touch", note: "fingertips on glass, keys, clicks, switches, ticks" },
  { id: "objects", label: "Objects", note: "the things on screen that make a sound in life: the coin" },
  { id: "air", label: "Air", note: "air moving: real rooms' tails reversed into a cut, a sleeve" },
  { id: "low", label: "Low", note: "the weight under the three big cuts" },
  { id: "room", label: "Room", note: "a quiet room, under everything, out with the picture" },
]

export type Source =
  /** a file in a Sonniss bundle zip on archive.org */
  | { kind: "sonniss"; zip: string; path: string }
  /** a Freesound sound (CC0), its HQ preview */
  | { kind: "freesound"; id: number; uid: number; user: string; title: string }
  /** a VSCO 2 CE file */
  | { kind: "vsco"; path: string }

export type Sound = {
  key: string
  /** what it is, as the rig names it */
  name: string
  bus: Bus
  source: Source
  /** the seconds taken from the source */
  cut: [number, number]
  /** s from the cut's start to what lands on the picture: a hit's peak, a swell's top, a press's click */
  hit: number
  /** clean-up: high-pass and low-pass (Hz) */
  hp?: number
  lp?: number
  /** folded to mono (most foley, placed by the score's pan); stereo otherwise */
  mono?: boolean
  /** played backwards (a ring turned into a swell): `cut` is of the original, `hit` of the reversed cut */
  reverse?: boolean
  /** its left and right swapped (a pass-by recorded going the other way) */
  swap?: boolean
  /** fades at the cut's ends (s) */
  fadeIn?: number
  fade?: number
}

export const RATE = 48000
const ARCHIVE = "sonniss.com-gdc-game-audio-bundles"
const VSCO_COMMIT = "440300901dfe9275fd84e0b7763af1f8443ae62e"

/** Where a source's file is fetched from */
export function urlOf(s: Source) {
  if (s.kind === "sonniss") return `https://archive.org/download/${ARCHIVE}/${encodeURIComponent(s.zip)}/${encodeURIComponent(s.path)}`
  if (s.kind === "freesound") return `https://cdn.freesound.org/previews/${Math.floor(s.id / 1000)}/${s.id}_${s.uid}-hq.ogg`
  return `https://raw.githubusercontent.com/sgossner/VSCO-2-CE/${VSCO_COMMIT}/${s.path.split("/").map(encodeURIComponent).join("/")}`
}

/** Its page, for the credits */
export function pageOf(s: Source) {
  if (s.kind === "sonniss") return `https://archive.org/details/${ARCHIVE}`
  if (s.kind === "freesound") return `https://freesound.org/people/${s.user}/sounds/${s.id}/`
  return "https://github.com/sgossner/VSCO-2-CE"
}

/** The bundle's year, from its zip's name */
const yearOf = (zip: string) => /20\d\d/.exec(zip)?.[0] ?? "2015"

/** Who made it and its licence, in a line */
export function creditOf(s: Source) {
  if (s.kind === "sonniss") return `${s.path.split("/")[0]}, Sonniss GDC ${yearOf(s.zip)} Game Audio Bundle (royalty-free, no attribution required)`
  if (s.kind === "freesound") return `“${s.title}” by ${s.user}, Freesound (CC0 1.0)`
  return "VS Chamber Orchestra: Community Edition, Versilian Studios (CC0 1.0)"
}

// the bundles' zips on archive.org, by year
const Z = {
  "2015-1": "Sonniss.com - GDC - Game Audio Bundle 1of5.zip",
  "2016-2": "Sonniss.com - GDC 2016- Game Audio Bundle Part 2of6.zip",
  "2017-1": "Sonniss.com - GDC 2017 - Game Audio Bundle Part 1of9.zip",
  "2017-5": "Sonniss.com - GDC 2017 - Game Audio Bundle Part 5of9.zip",
  "2017-8": "Sonniss.com - GDC 2017 - Game Audio Bundle Part 8of9.zip",
  "2018-3": "Sonniss.com - GDC 2018 - Game Audio Bundle Part 3of8.zip",
  "2020-9": "Sonniss.com - GDC 2020 - Game Audio Bundle Part9of14.zip",
  "2020-12": "Sonniss.com - GDC 2020 - Game Audio Bundle Part12of14.zip",
  "2023-2": "Sonniss.com-GDC2023-GameAudioBundle2of14.zip",
  "2023-12": "Sonniss.com-GDC2023-GameAudioBundle12of14.zip",
  "2024-2": "Sonniss.com-GDC2024-GameAudioBundle2of9.zip",
  "2024-6": "Sonniss.com-GDC2024-GameAudioBundle6of9.zip",
  "2024-8": "Sonniss.com-GDC2024-GameAudioBundle8of9.zip",
  "2026-1": "Sonniss.com-GDC2026-GameAudioBundle1of5.zip",
}
const son = (zip: keyof typeof Z, path: string): Source => ({ kind: "sonniss", zip: Z[zip], path })
const fs = (id: number, uid: number, user: string, title: string): Source => ({ kind: "freesound", id, uid, user, title })
const vsco = (path: string): Source => ({ kind: "vsco", path })

const HALL = fs(423712, 4844309, "johnnyguitar01", "The Knights Hall IR.wav")
const CHURCH = fs(585739, 9250976, "Nox_Sound", "IR_Church_Small_5m_Stereo.wav")
const BATHROOM = fs(192296, 3276562, "Ligidium", "Bathroom - 1 - Flattened More.wav")
const COINAGE = son("2018-3", "Sonniss.com - GDC 2018 - Game Audio Bundle Part 3of8/Effectsworks - COINAGE/Coin_Wood_Table_Singles_Drop_Spin_Takes_5.wav")
const SPADE = son("2024-6", "Pole Position - The Metal Hit Sweeteners Library/Spade - HIT - Drumstick - Ring - Mute.wav")
const GLASS = son("2016-2", "George Karagioules - The Source Collection SFX Pack/Wine Glass Hit Higher Pitch.wav")
const CARDS = fs(151177, 2522406, "afleetingspeck", "Plastic Cards (credit, debit, etc).wav")
const TAPS = fs(469297, 5875299, "djf54", "PhoneTaps.wav")
const PRESSES = fs(704862, 2628405, "jentlemen", "Finger Tapping Phone")
const SWIPES = son("2023-2", "Joshua Reinhardt - The Ultimate Phone Bundle/Smartphone_Swipe_Short.wav")
const KNOB = son("2023-12", "Sonic Bat - Videogame Foley Essentials Vol. I/SBvfe1_Plastic Knob C 018.wav")
const TALLY = fs(664698, 5369632, "revdrmr", "Tally Counter.WAV")
const WINDING = son("2023-2", "Justsoundeffects - Clocks and Mechanics/CLOCKMech_Antique Pocket Watch Winding Mechanism 03_JSE_CM_Stereo.wav")
const MOUSE = fs(371223, 4638708, "kintana24", "MAGIC MOUSE.wav")
const LAPTOP = son("2018-3", "Sonniss.com - GDC 2018 - Game Audio Bundle Part 3of8/Hear and Now Sound - Office Equipment and Supplies/Laptop Keyboard 5.wav")
const TOGGLE = fs(556636, 10713160, "cookies+policy", "Toggle switch On Off")
const ROCKER = son("2015-1", "Coll Anderson - House/EFX INT HOUSE Wall Light Switch Close 07.wav")
const PUSH = fs(155013, 1480854, "SpliceSound", "Flat wall light switch, push")

/** takes of one recording: [cut from, to, hit] each, keyed <role>-1, <role>-2… */
const takes = (role: string, name: string, bus: Bus, source: Source, cuts: [number, number, number][], o: Partial<Sound> = {}): Sound[] =>
  cuts.map(([a, b, hit], i) => ({ key: `${role}-${i + 1}`, name, bus, source, cut: [a, b], hit, ...o }))

/** Every sound, picked from the sourcing shortlists (measured: format, bandwidth, noise floor, onset, tail, pitch) */
export const SOUNDS: Sound[] = [
  // --- touch: a fingertip on an iPhone's glass, a firmer press, a swipe's friction to its lift-off ---
  ...takes("tap", "Tap: a fingertip on an iPhone", "touch", TAPS, [[0.3823, 0.4316, 0.0076], [1.4525, 1.4915, 0.0064], [2.3252, 2.422, 0.006], [3.134, 3.23, 0.006], [6.3928, 6.49, 0.0061], [7.3224, 7.418, 0.006]], { mono: true, hp: 150, fadeIn: 0.002, fade: 0.01 }),
  ...takes("press", "Press: a finger held on a phone", "touch", PRESSES, [[0.6031, 0.7016, 0.0072], [4.7644, 4.8548, 0.0073]], { hp: 250, fade: 0.015 }),
  ...takes("slide", "Swipe: a fingertip across a phone", "touch", SWIPES, [[3.057, 3.44, 0.1204], [4.253, 4.64, 0.1364], [14.624, 15.02, 0.1149], [18.041, 18.43, 0.1245], [19.251, 19.68, 0.1235]], { mono: true, fadeIn: 0.004, fade: 0.03 }),
  // ticks: a plastic knob's detents; a 1902 tally counter's wheel; a pocket watch wound
  ...takes("tick", "Tick: a small knob's detent", "touch", KNOB, [[0.0241, 0.064, 0.0061], [0.202, 0.2397, 0.0062], [0.258, 0.298, 0.0054], [0.346, 0.386, 0.0055], [0.498, 0.538, 0.0059], [0.6404, 0.68, 0.0061]], { fade: 0.008 }),
  ...takes("count", "Count: a tally counter's wheel", "touch", TALLY, [[3.1421, 3.1951, 0.008], [5.986, 6.0313, 0.005], [11.7247, 11.7747, 0.007], [28.648, 28.7097, 0.006], [30.0543, 30.1099, 0.009], [33.184, 33.2705, 0.008], [33.346, 33.3993, 0.006]], { fadeIn: 0.002, fade: 0.01 }),
  ...takes("ratchet", "Roll: a pocket watch wound", "touch", WINDING, [[12.5219, 12.9007, 0.2379], [13.1646, 13.6299, 0.0118], [0.1893, 0.7013, 0.049]], { mono: true, fade: 0.03 }),
  { key: "spill", name: "Letters falling: small pieces on wood", bus: "touch", source: fs(264604, 2476748, "mateusboga", "Pieces falling on wood table"), cut: [6.3945, 6.8], hit: 0.0114, fadeIn: 0.004, fade: 0.05 },
  // the desk: a mouse's click, a laptop's keys
  ...takes("trackpad", "Click: a Magic Mouse", "touch", MOUSE, [[0.3266, 0.391, 0.0075], [1.3562, 1.4214, 0.007]], { mono: true, fade: 0.01 }),
  ...takes("key", "Key: a laptop's keyboard", "touch", LAPTOP, [[13.747, 13.819, 0.0076], [8.474, 8.5458, 0.0083], [15.828, 15.9134, 0.0078], [2.661, 2.7248, 0.0082], [7.96, 8.0233, 0.0076], [15.5433, 15.651, 0.0074]], { mono: true, hp: 200, fade: 0.015 }),
  // the controls Mint's parts imitate: a slide toggle, a wall rocker, a phone key, a flat push switch
  ...takes("switch-on", "Switch: a small slide toggle", "touch", TOGGLE, [[0.0756, 0.1776, 0.0106], [0.4634, 0.589, 0.011]], { hp: 100, fade: 0.015 }),
  { key: "theme-on", name: "Theme: a wall rocker, on", bus: "touch", source: ROCKER, cut: [3.4728, 3.5599], hit: 0.0066, mono: true, fade: 0.015 },
  { key: "theme-off", name: "Theme: a wall rocker, off", bus: "touch", source: ROCKER, cut: [4.429, 4.538], hit: 0.0106, mono: true, fade: 0.015 },
  { key: "button-1", name: "Key: a flip phone's, pressed", bus: "touch", source: son("2023-2", "Joshua Reinhardt - The Ultimate Phone Bundle/Flip_Phone_Keypad_0_Zero.wav"), cut: [1.1738, 1.41], hit: 0.0127, mono: true, fade: 0.02 },
  ...takes("click", "Click: a flat switch pushed", "touch", PUSH, [[2.3327, 2.4196, 0.0094], [7.1711, 7.2442, 0.0062]], { fade: 0.015 }),

  // --- the room: a quiet flat, real, 41.5 s of it ---
  { key: "room", name: "Room tone: a quiet living room", bus: "room", source: son("2024-8", "Systematic Sound - General Ambience Series - Quiet Rooms 01/AMBRoom_Quiet Room Flat C Livingroom 02_SYSO_SYSO0013.wav"), cut: [40, 81.5], hit: 0, hp: 150, fadeIn: 0.5, fade: 0.5 },
  // the small room on the sends: a bathroom's response (a clap, denoised)
  { key: "room-ir", name: "Room: a small bathroom's response", bus: "room", source: BATHROOM, cut: [0, 1.0], hit: 0, fade: 0.1 },

  // --- air: real rooms' tails played backwards (breaths into the cut), cloth; no whooshes ---
  { key: "swell-hall", name: "Breath in: a hall's tail, reversed", bus: "air", source: HALL, cut: [0.025, 0.925], hit: 0.9, reverse: true, fadeIn: 0.15, fade: 0.06 },
  { key: "swell-church", name: "Breath in: a small church's tail, reversed", bus: "air", source: CHURCH, cut: [0.008, 0.71], hit: 0.702, reverse: true, hp: 150, fadeIn: 0.15, fade: 0.004 },
  { key: "swell-bath", name: "Breath in: a bathroom's tail, reversed", bus: "air", source: BATHROOM, cut: [0.012, 0.612], hit: 0.6, reverse: true, fade: 0.004 },
  { key: "air-up", name: "Air up: a skater's sleeve", bus: "air", source: son("2017-1", "Sonniss.com - GDC 2017 - Game Audio Bundle Part 1of9/Articulated Sounds - Ice Skating/ICE Skater cloth move 10.wav"), cut: [0.1, 0.8], hit: 0.453, hp: 120, fadeIn: 0.004 },

  // --- low: a concert bass drum, felt; struck harder for Mint, hardest for the end (the onset on the frame) ---
  { key: "sub-1", name: "Thump: a concert bass drum", bus: "low", source: vsco("Percussion/BDrumNewhit_v5_rr1_Sum.wav"), cut: [0, 1.35], hit: 0.001, fadeIn: 0.002, fade: 0.3 },
  { key: "impact-1", name: "Weight: the bass drum, harder", bus: "low", source: vsco("Percussion/BDrumNewhit_v6_rr2_Sum.wav"), cut: [0, 1.6], hit: 0.001, fadeIn: 0.002, fade: 0.4 },
  { key: "impact-2", name: "Weight: the bass drum, hardest", bus: "low", source: vsco("Percussion/BDrumNewhit_v7_rr2_Sum.wav"), cut: [0, 1.5], hit: 0.001, fadeIn: 0.002, fade: 0.4 },

  // --- objects: the coin ---
  // (a 96 kHz recording's clean ting: its partials 4.4, 6.9 and 9.9 kHz, beating slowly as it turns; cut before the
  // hand catches it, so it rings out into the room instead. The first pick's ring was a thin 8.7 kHz ping over hiss)
  { key: "coin-flick", name: "Coin: flicked off a thumbnail, ringing", bus: "objects", source: fs(425130, 144433, "sorce", "coin,flip,toss,ring,metal,flick,catch.wav"), cut: [19.639, 20.07], hit: 0.007, hp: 250, mono: true, fade: 0.14 },
  { key: "coin-land", name: "Coin: landing on wood", bus: "objects", source: COINAGE, cut: [1.557, 1.672], hit: 0.006, mono: true, fade: 0.02 },
  { key: "coin-hop", name: "Coin: its second touch", bus: "objects", source: COINAGE, cut: [1.673, 1.745], hit: 0.004, mono: true, fade: 0.015 },
  { key: "coin-settle", name: "Coin: spinning down on its rim", bus: "objects", source: COINAGE, cut: [3.84, 4.56], hit: 0.575, mono: true, fadeIn: 0.03, fade: 0.05 },

  // --- objects: the badges, each its metal ---
  { key: "badge-gold", name: "Gold: a small brass bell", bus: "objects", source: fs(331676, 1433145, "nicola_ariutti", "brass_bell_01_take7"), cut: [0.222, 1.384], hit: 0.002, fadeIn: 0.001, fade: 0.4 },
  { key: "badge-rhodium", name: "Rhodium: a spade, ringing", bus: "objects", source: SPADE, cut: [2.347, 2.847], hit: 0.006, mono: true, fade: 0.15 },
  { key: "badge-gunmetal-1", name: "Gunmetal: thick iron", bus: "objects", source: son("2024-6", "Pole Position - The Metal Hit Sweeteners Library/Iron - Thick - HIT - Hammer.wav"), cut: [1.8, 2.25], hit: 0.006, mono: true, fade: 0.12 },
  { key: "badge-black", name: "Black and silver: the spade, muted", bus: "objects", source: SPADE, cut: [4.41, 4.76], hit: 0.032, mono: true, fade: 0.1 },
  { key: "badge-platinum", name: "Platinum: an anvil, struck softly", bus: "objects", source: vsco("Percussion/Anvil_Hit1_v2_Sum.wav"), cut: [0, 0.9], hit: 0, mono: true, fade: 0.3 },

  // --- objects: light on metal and glass, and the 35 ---
  { key: "shimmer-1", name: "Light on steel: a cymbal, bowed", bus: "objects", source: son("2020-12", "Soundopolis - Bowed Cymbal 2 HD/Bowed Cymbal 2_Highs_Fienup_005.wav"), cut: [0.62, 1.5], hit: 0.28, fadeIn: 0.08, fade: 0.25 },
  { key: "glint-1", name: "Glint: a wine glass, struck", bus: "objects", source: GLASS, cut: [2.996, 3.296], hit: 0.006, fade: 0.08 },
  { key: "glint-2", name: "Glint: a wine glass, struck", bus: "objects", source: GLASS, cut: [0.213, 0.513], hit: 0.006, fade: 0.08 },
  { key: "ting-35", name: "35: a glockenspiel's G", bus: "objects", source: vsco("Percussion/Glock/glock_medium_G6.wav"), cut: [0, 2.0], hit: 0.007, fade: 1.2 },

  // --- objects: paper, a printer, sparks, cards, wood, the board ---
  { key: "receipt", name: "Receipt: a cash register printing one", bus: "objects", source: son("2017-8", "Sonniss.com - GDC 2017 - Game Audio Bundle Part 8of9/The Soundcatcher - Electric Cash Register/Cash Register_SANYO ECR 335_Bon_Print_2_2.wav"), cut: [0.17, 1.1], hit: 0.0206, hp: 150, mono: true, fadeIn: 0.004, fade: 0.08 },
  { key: "laser", name: "Laser: arc-weld sparks", bus: "objects", source: son("2018-3", "Sonniss.com - GDC 2018 - Game Audio Bundle Part 3of8/Hear and Now Sound - High Voltage Electricity - The Essential Collection/Arc Weld Electrical Sparks 3.wav"), cut: [11.5, 12.0], hit: 0.329, hp: 300, fadeIn: 0.01, fade: 0.05 },
  { key: "card-flick-1", name: "Card: a plastic card flicked", bus: "objects", source: CARDS, cut: [2.386, 2.526], hit: 0.009, fade: 0.02 },
  { key: "paper-snap", name: "Paper: a page turned, short", bus: "objects", source: son("2020-9", "SmartSoundFX - User Interaction/ORGANIC Paper Book Page Turn Short 02.wav"), cut: [0.2, 0.51], hit: 0.157, mono: true, fadeIn: 0.04, fade: 0.05 },
  { key: "cards-tuck", name: "Cards: picked up together", bus: "objects", source: son("2026-1", "344 Audio - Casino Cards Vol. 1/GAMECas_Pick Up Multiple Cards At Once 5_344 Audio_Casino Cards Vol 1.wav"), cut: [0, 0.375], hit: 0.248, fade: 0.04 },
  { key: "wood-tap", name: "Wood: a piece dropped", bus: "objects", source: son("2024-2", "InMotionAudio - Wood/WOODImpt_Drops20_InMotionAudio_Wood.wav"), cut: [0, 0.4], hit: 0.048, fade: 0.08 },
  { key: "split-flap", name: "Split-flap board: a flurry", bus: "objects", source: fs(261244, 2736862, "ngruber", "Split Flap Display"), cut: [37.888, 38.47], hit: 0.104, hp: 150, fadeIn: 0.01, fade: 0.08 },
]

export const SOUND = new Map(SOUNDS.map((s) => [s.key, s]))
