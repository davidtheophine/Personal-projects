// The film's sounds: every recording it plays, where it comes from, what's cut from it, where its hit is
// (s from the cut's start: what lands on the picture) and, for an instrument, the note it sounds and how
// far off that its recording is (cents, measured). node scripts/film-sounds.mjs fetches them and cuts them
// into film/sounds/ (not in git); sound.js plays them as the score says (score.js; weather.js, the second
// track's). Every one is CC0: the VS Chamber Orchestra: Community Edition (Versilian Studios) and
// Freesound's, credited in film/CREDITS.md.

export const VSCO = {
  repo: 'sgossner/VSCO-2-CE',
  commit: '440300901dfe9275fd84e0b7763af1f8443ae62e',
  credit: 'VS Chamber Orchestra: Community Edition, recorded by Sam Gossner and Simon Dalzell (Versilian Studios)',
  licence: 'CC0 1.0',
}

const RATE = 48000 // what every file is cut to

// --- the instruments (VSCO 2 CE). Its strings are named an octave low (its "C1" cello is C2): `note` here
// is what they sound, measured ---
// the upright piano: a sample every major third (A, C#, F), three dynamics (dyn3 kept for the bass)
const PIANO = [
  // [label, note, cents off it (dyn1, dyn2, dyn3)]
  ['004', 'F1', -4, -7, -6],
  ['006', 'A1', -13, -12, -12],
  ['008', 'C#2', -17, -13, -17],
  ['010', 'F2', -11, -11, -10],
  ['012', 'A2', -11, -13, -6],
  ['014', 'C#3', 1, 6],
  ['016', 'F3', -2, -2],
  ['018', 'A3', 0, -1],
  ['020', 'C#4', 2, 1],
  ['022', 'F4', 1, 2],
  ['024', 'A4', 2, 3],
  ['026', 'C#5', 7, 6],
  ['028', 'F5', 6, 3],
  ['030', 'A5', 8, 8],
  ['032', 'C#6', 16, 17],
  ['034', 'F6', 20, 19],
]
// (the piano's own stretch, its bass a little flat and its top sharp, is how it's tuned: it isn't undone)
const piano = PIANO.flatMap(([label, note, ...c]) =>
  c.map((_, d) => ({
    key: `piano-${d + 1}-${note.replace('#', 's')}`,
    vsco: `Keys/Upright Piano/Player_dyn${d + 1}_rr1_${label}.wav`,
    inst: 'piano',
    layer: d + 1,
    note,
    cents: 0,
    len: note.endsWith('1') || note.endsWith('2') ? 9 : 6.5,
    fade: 1.5,
  })),
)
// the string sections, sustained with vibrato, soft (1) and loud (2: their v2 or v3), and a solo double bass
const string = (inst, path, note, layer, cents) => ({ key: `${inst}-${layer}-${note.replace('#', 's')}`, vsco: path, inst, layer, note, cents, len: 9.5, fade: 1.2 })
const strings = [
  ...[
    ['A#0', 'A#1', 0.5, 0.7],
    ['C1', 'C2', 0.4, -0.7],
    ['D1', 'D2', 7.3, -0.4],
    ['E1', 'E2', -0.8, -0.8],
    ['F#0', 'F#1', -3.1, -0.2],
    ['G0', 'G1', -1.6, 1.0],
  ].flatMap(([l, n, c1, c3]) => [
    string('bass', `Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_${l}_v1_rr1.wav`, n, 1, c1),
    string('bass', `Strings/Solo Contrabass/SusNV/BKCtbss_SusNV_${l}_v3_rr1.wav`, n, 2, c3),
  ]),
  ...[
    ['E1', 'E2', 0.1, -1.5],
    ['G1', 'G2', -2.9, -2.6],
    ['B1', 'B2', 1.8, 1.5],
    ['D2', 'D3', 12.9, -0.5],
    ['F2', 'F3', 1.2, 12.2],
  ].flatMap(([l, n, c1, c3]) => [
    string('cello', `Strings/Cello Section/susvib/susvib_${l}_v1_1.wav`, n, 1, c1),
    string('cello', `Strings/Cello Section/susvib/susvib_${l}_v3_1.wav`, n, 2, c3),
  ]),
  ...[
    ['E2', 'E3', -2.9, 2.4],
    ['G2', 'G3', -2.5, -2.0],
    ['B2', 'B3', -0.2, 1.0],
    ['D3', 'D4', -3.4, -5.4],
    ['F3', 'F4', -1.3, -2.7],
    ['A3', 'A4', 0.4, 1.5],
  ].flatMap(([l, n, c1, c2]) => [
    string('viola', `Strings/Viola Section/susvib/ViolaEns_susvib_${l}_v1_1.wav`, n, 1, c1),
    string('viola', `Strings/Viola Section/susvib/ViolaEns_susvib_${l}_v2_1.wav`, n, 2, c2),
  ]),
  ...[
    ['A2', 'A3', 7.5, -7.0],
    ['B2', 'B3', -8.2, -1.7],
    ['D3', 'D4', -0.2, 4.8],
    ['F#3', 'F#4', 0.2, 1.8],
    ['A3', 'A4', -6.5, -1.6],
    ['C4', 'C5', 1.3, -0.2],
    ['E4', 'E5', 1.2, 0.9],
  ].flatMap(([l, n, c1, c2]) => [
    string('violin', `Strings/Violin Section/susVib/VlnEns_susVib_${l}_v1.wav`, n, 1, c1),
    string('violin', `Strings/Violin Section/susVib/VlnEns_susVib_${l}_v2.wav`, n, 2, c2),
  ]),
]
// the glockenspiel (it sounds an octave over its name, and a little sharp)
const glock = [
  ['G4', 'G5', 18.6],
  ['C5', 'C6', 8.3],
  ['G5', 'G6', 11.9],
  ['C6', 'C7', 15.4],
  ['G6', 'G7', 15.7],
  ['C7', 'C8', 24.4],
].map(([l, n, c]) => ({ key: `glock-${n}`, vsco: `Percussion/Glock/glock_medium_${l}.wav`, inst: 'glock', layer: 1, note: n, cents: c, len: 4.5, fade: 1.2 }))
// --- the second track's (Weather, weather.js): woodwinds, brass, the timpani, a log drum and a triangle.
// The woodwinds and brass are named an octave low too ---
// played: each dynamic recorded a layer (soft to loud), each take of it an rr (taken in turn, so a repeated
// note isn't one recording twice): [label, sounds, { its dynamic: [cents, cents…] }]
const played = (inst, tag, path, rows, len, fade) =>
  rows.flatMap(([l, n, by]) =>
    Object.entries(by).flatMap(([v, cs], layer) =>
      cs.map((c, r) => ({ key: `${tag}-${layer + 1}-${n.replace('#', 's')}-${r + 1}`, vsco: path(l, v, r + 1), inst, layer: layer + 1, rr: r + 1, note: n, cents: c, len: typeof len === 'function' ? len(n) : len, fade })),
    ),
  )
const winds = [
  // the clarinet, short (its pitch read as it speaks: a staccato note is mostly its start) and held
  ...played('clarinet', 'clar', (l, v, r) => `Woodwinds/Clarinet/stac/DCClar_stac_${l}_${v}_rr${r}_sum.wav`, [
    ['A#2', 'A#3', { v1: [-38.2, -38.2], v2: [-38.2, -38.2] }], ['D3', 'D4', { v1: [-17.1, -17.1], v2: [-17.1, -17.1] }], ['F3', 'F4', { v1: [-14.5, -14.5], v2: [-14.5, -14.5] }],
    ['A#3', 'A#4', { v1: [-7.1, -7.1], v2: [-7.1, -7.1] }], ['D4', 'D5', { v1: [-20.3, -20.3], v2: [-20.3, -20.3] }], ['F4', 'F5', { v1: [-20.0, -20.0], v2: [-20.0, -20.0] }],
    ['A#4', 'A#5', { v1: [-17.2, -17.2], v2: [-17.2, -17.2] }],
  ], 0.8, 0.15),
  ...played('clarinet-long', 'clarl', (l, v) => `Woodwinds/Clarinet/susLong/DCClar_susLong_${l}_${v}_rr1_sum.wav`, [
    ['D3', 'D4', { v1: [2.4], v2: [4.6] }], ['F3', 'F4', { v1: [1.0], v2: [5.9] }], ['A#3', 'A#4', { v1: [4.4], v2: [2.9] }],
    ['D4', 'D5', { v1: [3.3], v2: [3.7] }], ['F4', 'F5', { v1: [1.6], v2: [6.1] }], ['A#4', 'A#5', { v1: [3.3], v2: [5.2] }],
  ], 8, 1.5),
  // the flute, short and held (held without vibrato)
  ...played('flute', 'fl', (l, v, r) => `Woodwinds/Flute/stac/LDFlute_stac_${l}_${v}_rr${r}.wav`, [
    ['A3', 'A4', { v1: [-0.1, -0.1], v2: [-0.1, -0.1] }], ['C4', 'C5', { v1: [-1.3, -1.3], v2: [-1.3, -1.3] }], ['E4', 'E5', { v1: [-7.6, -7.6], v2: [-7.6, -7.6] }],
    ['A4', 'A5', { v1: [-6.4, -6.4], v2: [-6.4, -6.4] }], ['C5', 'C6', { v1: [2.2, 2.2], v2: [2.2, 2.2] }], ['E5', 'E6', { v1: [-9.6, -9.6], v2: [-9.6, -9.6] }],
    ['A5', 'A6', { v1: [-1.5, -1.5], v2: [-1.5, -1.5] }], ['C6', 'C7', { v1: [-1.7, -1.7], v2: [-1.7, -1.7] }],
  ], 1.3, 0.4),
  ...played('flute-long', 'fll', (l, v) => `Woodwinds/Flute/susNV/LDFlute_susNV_${l}_${v}_1.wav`, [
    ['C4', 'C5', { v1: [-0.1], v3: [-0.1] }], ['E4', 'E5', { v1: [-0.2], v3: [-0.0] }], ['A4', 'A5', { v1: [-2.1], v3: [-0.0] }],
    ['C5', 'C6', { v1: [0.0], v2: [-0.1] }], ['E5', 'E6', { v1: [0.4], v2: [-0.1] }],
  ], 8, 1.5),
  // the bassoon, held
  ...played('bassoon', 'bsn', (l, v) => `Woodwinds/Bassoon/sus/PSBassoon_${l}_${v}_1.wav`, [
    ['A#0', 'A#1', { v1: [0.2], v2: [-0.2] }], ['C#1', 'C#2', { v1: [-0.6], v2: [0.3] }], ['F1', 'F2', { v1: [0.5], v2: [0.4] }],
    ['A1', 'A2', { v1: [-2.0], v2: [-1.7] }], ['A#1', 'A#2', { v1: [-0.9], v2: [-0.0] }], ['C2', 'C3', { v1: [-0.2], v2: [0.0] }],
    ['G2', 'G3', { v1: [0.7], v2: [1.2] }], ['C3', 'C4', { v1: [0.5], v2: [0.1] }],
  ], 7, 1.5),
]
const brass = [
  // the horn, held, three dynamics (its lowest A and G left out: out of tune; its top only soft)
  ...played('horn', 'hn', (l, v) => `Brass/F Horn/sus/MOHorn_sus_${l}_${v}_1.wav`, [
    ['C1', 'C2', { v1: [-7.9], v2: [-2.5], v3: [-1.4] }], ['D#1', 'D#2', { v1: [-11.3], v2: [-4.9], v3: [4.2] }], ['A#1', 'A#2', { v1: [9.0], v2: [-5.9], v3: [-7.3] }],
    ['D2', 'D3', { v1: [8.7], v2: [-9.7], v3: [-3.0] }], ['F2', 'F3', { v1: [-5.3], v2: [-13.5], v3: [-12.5] }], ['A2', 'A3', { v1: [-4.7], v2: [-0.2], v3: [-4.3] }],
    ['C3', 'C4', { v1: [-1.7], v2: [-5.9], v3: [-2.9] }], ['D4', 'D5', { v1: [0.9] }], ['F4', 'F5', { v1: [0.4] }],
  ], 8, 1.5),
  // the trumpet in a harmon mute, held
  ...played('trumpet', 'tpt', (l, v) => `Brass/Trumpet/harmonM-sus/Sum_SHTrumpet_harmonM-sus_${l}_${v}_rr1.wav`, [
    ['A#2', 'A#3', { v1: [-1.5], v3: [-6.0] }], ['C3', 'C4', { v1: [-5.3], v3: [7.8] }], ['D#3', 'D#4', { v1: [-4.1], v3: [0.8] }],
    ['G#3', 'G#4', { v1: [-1.1], v3: [-0.2] }], ['A#3', 'A#4', { v1: [-1.8], v3: [3.0] }], ['D4', 'D5', { v1: [-4.7], v3: [1.6] }],
    ['F4', 'F5', { v1: [10.4], v3: [-0.2] }], ['A4', 'A5', { v1: [5.4], v3: [4.2] }],
  ], 6, 1.5),
  // the tenor trombone and the tuba, held
  ...played('trombone', 'tbn', (l, v) => `Brass/Tenor Trombone/sus/tenortbn_sus_${l}_${v}_1.wav`, [
    ['A#0', 'A#1', { v1: [0.9], v2: [-0.1] }], ['C#1', 'C#2', { v1: [0.3], v2: [1.4] }], ['D#1', 'D#2', { v1: [8.1], v2: [1.3] }],
    ['F1', 'F2', { v1: [0.5], v2: [0.0] }], ['A#1', 'A#2', { v1: [-1.7], v2: [0.2] }], ['D2', 'D3', { v1: [-0.1], v2: [-1.0] }],
    ['F2', 'F3', { v1: [0.1], v2: [-0.1] }], ['C3', 'C4', { v1: [1.4], v2: [-1.3] }], ['C#3', 'C#4', { v1: [0.2], v2: [0.1] }],
    ['D#3', 'D#4', { v1: [-0.1], v2: [0.0] }], ['F3', 'F4', { v1: [0.9], v2: [-0.2] }],
  ], 7, 1.5),
  ...played('tuba', 'tba', (l, v) => `Brass/Tuba/sus/Tuba3_sus_${l}_${v}_rr1_Mid.wav`, [
    ['A#0', 'A#1', { v1: [-6.9], v2: [6.6] }], ['D#1', 'D#2', { v1: [6.7], v2: [7.5] }], ['F1', 'F2', { v1: [-12.7], v2: [0.4] }],
    ['A#1', 'A#2', { v1: [-7.1], v2: [5.6] }], ['D2', 'D3', { v1: [-1.7], v2: [-7.8] }], ['F2', 'F3', { v1: [0.6], v2: [-4.2] }],
    ['A#2', 'A#3', { v1: [-5.0], v2: [11.5] }], ['D3', 'D4', { v1: [-2.8] }],
  ], 7, 1.5),
]
// the timpani: five drums, each struck soft and loud two ways, and rolled. A drum sounds its principal
// tone (measured: the strongest partial near its fundamental, its fifth above it): [drum, note, cents]
const DRUMS = [[1, 'F2', 47], [2, 'B2', -30], [3, 'C#3', 47], [4, 'E3', 44], [5, 'G3', -42]]
const timpani = [
  ...DRUMS.flatMap(([d, n, c]) =>
    ['v1', 'v3'].flatMap((v, layer) =>
      [1, 2].map((r) => ({ key: `timp-${layer + 1}-${d}-${r}`, vsco: `Percussion/Timpani/Timpani${d}_Hit_${v}_rr${r}_Sum.wav`, inst: 'timpani', layer: layer + 1, rr: r, note: n, cents: c, len: 6, fade: 2 })),
    ),
  ),
  // (rolled, a drum sounds a little higher than struck: its rolls measured on their own)
  ...[
    [1, 'F#2', 6, 58],
    [2, 'C3', -65, -39],
    [3, 'C#3', 42, 42],
    [4, 'E3', 14, 63],
  ].flatMap(([d, n, ...cs]) => cs.map((c, layer) => ({ key: `roll-${layer + 1}-${d}`, vsco: `Percussion/Timpani/Rolls/Timpani${d}_Roll_${layer ? 'v5' : 'v3'}_rr1_Sum.wav`, inst: 'timp-roll', layer: layer + 1, note: n, cents: c, len: 6, fade: 0.3 }))),
]
// a log drum (the high one: a clean E flat), soft to loud, two ways each
const logdrum = [1, 2, 3].flatMap((v) =>
  [1, 2].map((r) => ({ key: `log-${v}-${r}`, vsco: `Percussion/LogDrumHi_MedM_v${v}_rr${r}_Sum.wav`, inst: 'logdrum', layer: v, rr: r, note: 'D#3', cents: [5, 2, -3][v - 1], len: 1.5, fade: 0.4 })),
)
// a triangle struck (hit: where it rings from), and rolled
const triangle = [
  { key: 'tri-1', vsco: 'VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_pp.wav', hit: 0.058, len: 5, fade: 2 },
  { key: 'tri-2', vsco: 'VSCO 1 Percussion/varMetal/triangle/3/triangle3_hit_p.wav', hit: 0.033, len: 4, fade: 1.5 },
  { key: 'tri-3', vsco: 'VSCO 1 Percussion/varMetal/triangle/3/triangle3_hit_mp.wav', hit: 0.011, len: 5, fade: 2 },
  { key: 'tri-4', vsco: 'VSCO 1 Percussion/varMetal/triangle/4/triangle4_hit_mp.wav', hit: 0.051, len: 5, fade: 2 },
  { key: 'tri-roll', vsco: 'VSCO 1 Percussion/varMetal/triangle/3/triangle3_roll.wav', hit: 0.04, len: 8, fade: 1 },
]

const percussion = [
  // the concert bass drum, soft to loud
  { key: 'drum-3', vsco: 'Percussion/BDrumNewhit_v3_rr1_Sum.wav', len: 3.5, fade: 1 },
  { key: 'drum-5', vsco: 'Percussion/BDrumNewhit_v5_rr1_Sum.wav', len: 3.5, fade: 1 },
  { key: 'drum-7', vsco: 'Percussion/BDrumNewhit_v7_rr1_Sum.wav', len: 4.5, fade: 1.5 },
  // a suspended cymbal rolled up to a crash (its peak is the hit), and bowed
  { key: 'swell', vsco: 'Percussion/susCymb1-cresc-Median_v1.wav', len: 3.7, hit: 3.58, fade: 0.1 },
  { key: 'swell-short', vsco: 'Percussion/susCymb1-cresc-Short_v1.wav', len: 1.3, hit: 1.157, fade: 0.1 },
  { key: 'bowed', vsco: 'Percussion/susCymb1-bow-1.wav', len: 9, hit: 1.6, fade: 2.5 },
  { key: 'gong', vsco: 'Percussion/gongHit_p.wav', len: 9, fade: 4 },
]

// --- more of VSCO 2 CE, for the tracks still being written: the concert harp, the string sections
// bowed tremolo, a solo violin (sustained with vibrato, soft and loud) and the oboe (held). The sections
// and the oboe are named an octave low; the solo violin as it sounds. Tunings measured, each take ---
const octOf = (n) => Number(n.slice(-1))
// the concert harp, a string every third (mf; its ends f or mp, as recorded), a little flat: [note, dynamic, cents]
const harp = [
  ['E1', 'f', -21.3], ['G1', 'mp', -28.7], ['B1', 'mf', -17.2], ['D2', 'mf', -9.7], ['F2', 'mf', -9.0], ['A2', 'mf', -8.3],
  ['C3', 'mf', -2.5], ['E3', 'mf', -5.6], ['G3', 'mf', -8.3], ['B3', 'mf', -12.0], ['D4', 'mf', -13.7], ['F4', 'mf', -1.3],
  ['A4', 'mf', -10.7], ['C5', 'mf', -11.2], ['E5', 'mf', -12.3], ['G5', 'mf', -6.1], ['B5', 'mf', -8.7], ['D6', 'mf', -9.2],
  ['F6', 'mf', -5.9], ['A6', 'mf', -16.6], ['B6', 'mf', -8.7], ['D7', 'f', -8.1], ['F7', 'f', -30.5],
].map(([n, dyn, c]) => ({ key: `harp-${n}`, vsco: `Strings/Harp/KSHarp_${n}_${dyn}.wav`, inst: 'harp', layer: 1, note: n, cents: c, len: octOf(n) < 4 ? 5 : 3.5, fade: 1.5 }))
// a table of takes: [label, sounds, layer, cents] (a note's takes in the same layer are its rr, in turn)
const takes = (inst, tag, path, rows, len, fade) => {
  const seen = {}
  return rows.map(([l, n, layer, c]) => {
    const rr = (seen[`${n} ${layer}`] = (seen[`${n} ${layer}`] || 0) + 1)
    return { key: `${tag}-${layer}-${n.replace('#', 's')}-${rr}`, vsco: path(l, layer, rr), inst, layer, rr, note: n, cents: c, len, fade }
  })
}
const more = [
  ...takes('violin-trem', 'vlntr', (l, v) => `Strings/Violin Section/Trem/VlnEns_Trem_${l}_v${v}.wav`, [
    ['A2', 'A3', 1, 13.8], ['A2', 'A3', 2, -9.3], ['B2', 'B3', 1, 15.8], ['B2', 'B3', 2, 19.8], ['G2', 'G3', 1, 12.9],
    ['G2', 'G3', 2, 9.9], ['A3', 'A4', 1, -12.5], ['A3', 'A4', 2, -3.1], ['D3', 'D4', 1, -20.8], ['D3', 'D4', 2, 5.7],
    ['F#3', 'F#4', 1, 8.0], ['B4', 'B5', 1, -5.2], ['B4', 'B5', 2, -3.6], ['C4', 'C5', 1, 7.6], ['C4', 'C5', 2, -0.9],
    ['E4', 'E5', 1, 5.3], ['E4', 'E5', 2, -2.8], ['G4', 'G5', 1, -4.9], ['G4', 'G5', 2, -1.0], ['D5', 'D6', 1, 7.7],
    ['D5', 'D6', 2, 2.0],
  ], 7, 1.5),
  ...takes('viola-trem', 'vlatr', (l, v) => `Strings/Viola Section/trem/Violas_trem_${l}_v${v}_rr1.wav`, [
    ['B2', 'B3', 1, 21.9], ['B2', 'B3', 2, 6.4], ['C2', 'C3', 1, -24.1], ['C2', 'C3', 2, 7.2], ['E2', 'E3', 1, 1.6],
    ['E2', 'E3', 2, 13.1], ['G2', 'G3', 1, -0.1], ['G2', 'G3', 2, 1.9], ['A3', 'A4', 1, -10.3], ['A3', 'A4', 2, 1.6],
    ['D3', 'D4', 1, -27.7], ['D3', 'D4', 2, -2.1], ['F3', 'F4', 1, -3.0], ['F3', 'F4', 2, -4.6], ['B4', 'B5', 1, 3.4],
    ['B4', 'B5', 2, -2.8], ['C4', 'C5', 1, 0.7], ['C4', 'C5', 2, 1.4], ['E4', 'E5', 1, 7.0], ['E4', 'E5', 2, -12.2],
    ['G4', 'G5', 1, 18.7], ['G4', 'G5', 2, 1.5], ['D5', 'D6', 1, -18.3], ['D5', 'D6', 2, 10.6],
  ], 7, 1.5),
  ...takes('cello-trem', 'vctr', (l, v) => `Strings/Cello Section/trem/trem_${l}_v${v}_1.wav`, [
    ['B1', 'B2', 1, -5.8], ['C1', 'C2', 2, -8.1], ['E1', 'E2', 1, -2.9], ['E1', 'E2', 2, -12.7], ['G1', 'G2', 1, -19.7],
    ['G1', 'G2', 2, -12.7], ['A2', 'A3', 1, -3.7], ['A2', 'A3', 2, -0.6], ['B2', 'B3', 2, 26.2], ['D2', 'D3', 1, 16.2],
    ['D2', 'D3', 2, -4.7], ['F2', 'F3', 1, -10.0], ['F2', 'F3', 2, -2.9], ['B3', 'B4', 1, -7.1], ['B3', 'B4', 2, 4.1],
    ['C3', 'C4', 1, -9.5], ['C3', 'C4', 2, -3.4], ['E3', 'E4', 1, -0.6], ['E3', 'E4', 2, 17.4], ['G3', 'G4', 1, -3.9],
    ['G3', 'G4', 2, 2.7], ['D4', 'D5', 1, -10.8], ['D4', 'D5', 2, -3.3], ['F4', 'F5', 1, -3.2], ['F4', 'F5', 2, 10.5],
  ], 6.5, 1.5),
  ...takes('solo-violin', 'svln', (l, v) => `Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_${l}_${v === 1 ? 'p' : 'f'}.wav`, [
    ['A3', 'A3', 1, 2.4], ['A3', 'A3', 2, 2.1], ['G3', 'G3', 1, -3.9], ['G3', 'G3', 2, -1.9], ['A4', 'A4', 1, -1.8],
    ['A4', 'A4', 2, 4.8], ['C4', 'C4', 1, 15.2], ['C4', 'C4', 2, -3.5], ['E4', 'E4', 1, 6.3], ['E4', 'E4', 2, 4.2],
    ['G4', 'G4', 1, -5.3], ['G4', 'G4', 2, -8.4], ['A5', 'A5', 1, -3.2], ['A5', 'A5', 2, 8.7], ['C5', 'C5', 1, -0.1],
    ['C5', 'C5', 2, -4.4], ['E5', 'E5', 1, 7.4], ['E5', 'E5', 2, 7.9], ['G5', 'G5', 1, -4.2], ['G5', 'G5', 2, 4.9],
    ['A6', 'A6', 1, -8.2], ['A6', 'A6', 2, 5.4], ['C6', 'C6', 1, -1.4], ['C6', 'C6', 2, -0.7], ['E6', 'E6', 1, 10.7],
    ['E6', 'E6', 2, 8.4], ['G6', 'G6', 1, 0.1], ['G6', 'G6', 2, 15.4], ['C7', 'C7', 1, 5.7], ['C7', 'C7', 2, -39.2],
  ], 9, 1.5),
  ...takes('oboe', 'ob', (l, v) => `Woodwinds/Oboe/Sus/Oboe_Sus_${l}_v${v === 1 ? 1 : 3}_Main.wav`, [
    ['A#2', 'A#3', 1, 1.6], ['A#2', 'A#3', 2, 2.1], ['A#3', 'A#4', 1, -4.8], ['A#3', 'A#4', 2, -1.5], ['D3', 'D4', 1, -0.2],
    ['D3', 'D4', 2, 3.4], ['F3', 'F4', 1, -6.2], ['F3', 'F4', 2, 4.1], ['A#4', 'A#5', 1, 5.3], ['A#4', 'A#5', 2, -0.4],
    ['D4', 'D5', 1, -3.1], ['D4', 'D5', 2, 2.3], ['F4', 'F5', 1, 1.5], ['F4', 'F5', 2, 3.2], ['D5', 'D6', 1, -2.8],
    ['D5', 'D6', 2, 1.4], ['F5', 'F6', 1, 3.0], ['F5', 'F6', 2, -0.3],
  ], 8, 1.5),
]

// --- what's recorded (Freesound, CC0): [id, its user's id, its user, its title] ---
const fs = (key, [id, uid, user, title], o = {}) => ({ key, fs: { id, uid, user, title }, mono: true, peak: -3, ...o })
const NOTEBOOK = [320148, 140737, 'OwlStorm', 'Paper Sketchbook Page Flips 1']
const NOTEBOOK2 = [320149, 140737, 'OwlStorm', 'Paper Sketchbook Page Flips 2']
const SHEETS = [450803, 612689, 'kyles', 'paper sheets flip through turn page nice various.wav']
const CARDS = [319154, 2727906, 'cmorris035', 'Index Card Flips (handle business paper mvmt) 02.wav']
const foley = [
  // a sketchbook's pages turned: whole turns for the slow cuts (hit: the page landing)
  fs('turn-1', NOTEBOOK, { cut: [6.8, 7.7], hit: 0.461 }),
  fs('turn-2', NOTEBOOK2, { cut: [3.05, 4.4], hit: 0.803 }),
  fs('turn-3', NOTEBOOK, { cut: [4.2, 5.6], hit: 0.949 }),
  fs('turn-4', NOTEBOOK2, { cut: [0.3, 1.7], hit: 0.621 }),
  // sheets turned, for the eighths
  fs('sheet-1', SHEETS, { cut: [8.6, 9.4], hit: 0.697, hp: 250 }),
  fs('sheet-2', SHEETS, { cut: [11.8, 12.6], hit: 0.744, hp: 250 }),
  fs('sheet-3', SHEETS, { cut: [20.35, 21.1], hit: 0.654, hp: 250 }),
  fs('sheet-4', SHEETS, { cut: [16.9, 17.7], hit: 0.788, hp: 250 }),
  // index cards flicked, for the sixteenths (a hum under them is cut away)
  ...[
    [0.36, 0.62, 0.168],
    [2.41, 2.7, 0.096],
    [9.38, 9.58, 0.121],
    [11.12, 11.34, 0.128],
    [12.7, 13.0, 0.197],
    [13.23, 13.4, 0.067],
    [18.54, 18.86, 0.084],
    [22.71, 23.03, 0.205],
  ].map(([a, b, hit], i) => fs(`card-${i + 1}`, CARDS, { cut: [a, b], hit, hp: 600 })),
  // paper slid: a sheet across a table (hit: where it stops), and an envelope
  fs('slide', [464302, 775844, 'eyesonlegs', 'PaperSlide.wav'], { cut: [0, 1.64], hit: 1.14, hp: 200 }),
  fs('slip', [444431, 8522109, 'MTJohnson', 'Sliding Envelope.wav'], { cut: [0.1, 1.0], hit: 0.377, hp: 200, peak: -6 }),
  // the print, pressed: a rubber stamp; and a book closed, as the stack does
  fs('stamp', [470710, 9906084, 'I.fekry', 'traditional stamp.wav'], { cut: [0.3, 1.59], hit: 0.262 }),
  fs('close', [235588, 3396115, 'tcrocker68', 'Book_Closing.wav'], { cut: [0.2, 0.97], hit: 0.273, hp: 60 }),
  // air: a stick swung, a long woosh, a low one
  fs('swish', [352719, 6513636, 'Dalesome', 'Woosh (stick swung in the air)'], { cut: [0, 0.56], hit: 0.149, hp: 120 }),
  fs('woosh', [683096, 6253486, 'florianreichelt', 'Woosh'], { cut: [0, 1.72], hit: 0.958, hp: 80, mono: false }),
  fs('low-woosh', [243400, 4146245, 'freakinbehemoth', 'woosh.wav'], { cut: [0.2, 1.32], hit: 0.503, hp: 40 }),
  // the wind: a gust (hit: its height), a breeze, and an Aeolian harp, the wind sounding its wires
  fs('gust', [146932, 1274078, 'crashoverride6', 'Wind Gust'], { cut: [0, 7.7], hit: 2.255, hp: 70, mono: false }),
  fs('breeze', [181801, 3153523, 'keweldog', 'breeze.wav'], { cut: [4, 16], hp: 150, mono: false, fade: 1 }),
  fs('harp', [147260, 1661766, 'felix.blume', 'Aeolian wind harp sounding in Elqui Valley (Chile)'], { cut: [55, 67], hp: 380, mono: false, fade: 1, fadeIn: 0.5 }),
  // grains, as the plaster rises
  fs('grains', [326304, 3271346, 'Wagna', 'sandfall5.wav'], { cut: [0, 4.46], hp: 900, mono: false, fade: 1.5 }),
  // a hall, for the reverb (its impulse response)
  fs('hall', [423712, 4844309, 'johnnyguitar01', 'The Knights Hall IR.wav'], { cut: [0, 2.63], mono: false, peak: null, fade: 0.7 }),
]

export const SOUNDS = [...piano, ...strings, ...glock, ...percussion.map((p) => ({ mono: false, ...p })), ...winds, ...brass, ...timpani, ...logdrum, ...triangle.map((p) => ({ mono: false, ...p })), ...harp, ...more, ...foley]
export { RATE }

// the notes, as numbers (C4 = 60)
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export function midiOf(note) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(note)
  if (!m) throw new Error(`not a note: ${note}`)
  return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1)
}
