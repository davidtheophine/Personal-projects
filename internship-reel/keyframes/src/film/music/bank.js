// The music's instruments: every recording a track plays, the note it sounds and how far off that its recording
// is (cents, measured), its dynamics (layer) and takes (rr). Ported as it was from the Placeprint film's
// (ushuaia/placeprint/lab/film/sounds.js, its cut files copied into public/media/music/ by
// scripts/music-bank.mjs), with the pizzicato strings and the marimba measured here. All CC0: the VS Chamber
// Orchestra: Community Edition (Versilian Studios); the hall's impulse response from Freesound (CC0).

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

// --- measured here: the sections' pizzicato (soft 1, loud 2, two takes each) and the marimba, each file's pitch
// read from its spectrum and kept only where it's the note it's named (files whose named note was weak or
// another, dropped): [key, instrument, layer, rr, note, cents, len] ---
const PLUCKED = [
  ["bpizz-1-A2-1", "bass-pizz", 1, 1, "A2", 34.6, 2.5],
  ["bpizz-1-A2-2", "bass-pizz", 1, 2, "A2", 29.8, 2.5],
  ["bpizz-1-As1-1", "bass-pizz", 1, 1, "A#1", -11.3, 1.95],
  ["bpizz-1-As1-2", "bass-pizz", 1, 2, "A#1", -7.0, 1.85],
  ["bpizz-1-B3-1", "bass-pizz", 1, 1, "B3", -11.8, 2.0],
  ["bpizz-1-B3-2", "bass-pizz", 1, 2, "B3", -3.6, 1.88],
  ["bpizz-1-C2-1", "bass-pizz", 1, 1, "C2", -20.1, 1.53],
  ["bpizz-1-C2-2", "bass-pizz", 1, 2, "C2", -19.6, 2.3],
  ["bpizz-1-Cs3-1", "bass-pizz", 1, 1, "C#3", -0.5, 2.0],
  ["bpizz-1-Cs3-2", "bass-pizz", 1, 2, "C#3", 4.5, 2.0],
  ["bpizz-1-D2-1", "bass-pizz", 1, 1, "D2", 4.7, 2.5],
  ["bpizz-1-D2-2", "bass-pizz", 1, 2, "D2", -4.2, 2.5],
  ["bpizz-1-E1-2", "bass-pizz", 1, 2, "E1", 62.9, 2.34],
  ["bpizz-1-E2-1", "bass-pizz", 1, 1, "E2", 7.4, 1.67],
  ["bpizz-1-E2-2", "bass-pizz", 1, 2, "E2", 5.0, 1.79],
  ["bpizz-1-E3-1", "bass-pizz", 1, 1, "E3", 0.9, 2.0],
  ["bpizz-1-E3-2", "bass-pizz", 1, 2, "E3", -0.3, 2.0],
  ["bpizz-1-Fs1-1", "bass-pizz", 1, 1, "F#1", 6.8, 1.45],
  ["bpizz-1-Fs1-2", "bass-pizz", 1, 2, "F#1", 16.7, 1.68],
  ["bpizz-1-Fs2-1", "bass-pizz", 1, 1, "F#2", -20.3, 2.5],
  ["bpizz-1-Fs2-2", "bass-pizz", 1, 2, "F#2", -17.4, 2.5],
  ["bpizz-1-G1-1", "bass-pizz", 1, 1, "G1", -27.6, 0.96],
  ["bpizz-1-G1-2", "bass-pizz", 1, 2, "G1", -28.3, 1.36],
  ["bpizz-1-Gs2-1", "bass-pizz", 1, 1, "G#2", -25.3, 2.5],
  ["bpizz-1-Gs2-2", "bass-pizz", 1, 2, "G#2", -16.9, 2.5],
  ["bpizz-1-Gs3-1", "bass-pizz", 1, 1, "G#3", -5.2, 2.0],
  ["bpizz-1-Gs3-2", "bass-pizz", 1, 2, "G#3", 2.7, 1.55],
  ["bpizz-2-As1-1", "bass-pizz", 2, 1, "A#1", -6.0, 2.37],
  ["bpizz-2-As1-2", "bass-pizz", 2, 2, "A#1", -9.3, 2.5],
  ["bpizz-2-C2-1", "bass-pizz", 2, 1, "C2", -29.6, 2.27],
  ["bpizz-2-C2-2", "bass-pizz", 2, 2, "C2", -25.7, 2.18],
  ["bpizz-2-E1-1", "bass-pizz", 2, 1, "E1", 5.8, 2.5],
  ["bpizz-2-E1-2", "bass-pizz", 2, 2, "E1", 11.4, 2.5],
  ["bpizz-2-E2-1", "bass-pizz", 2, 1, "E2", 12.3, 2.5],
  ["bpizz-2-E2-2", "bass-pizz", 2, 2, "E2", 12.8, 2.5],
  ["bpizz-2-Fs1-1", "bass-pizz", 2, 1, "F#1", 0.8, 2.5],
  ["bpizz-2-Fs1-2", "bass-pizz", 2, 2, "F#1", 4.2, 2.5],
  ["bpizz-2-G1-1", "bass-pizz", 2, 1, "G1", -16.1, 2.5],
  ["bpizz-2-G1-2", "bass-pizz", 2, 2, "G1", -13.1, 2.5],
  ["cpizz-1-A3-1", "cello-pizz", 1, 1, "A3", 11.8, 2.0],
  ["cpizz-1-A3-2", "cello-pizz", 1, 2, "A3", -0.5, 2.0],
  ["cpizz-1-B2-1", "cello-pizz", 1, 1, "B2", -19.7, 2.5],
  ["cpizz-1-B2-2", "cello-pizz", 1, 2, "B2", -6.9, 2.5],
  ["cpizz-1-B4-1", "cello-pizz", 1, 1, "B4", -3.4, 2.0],
  ["cpizz-1-B4-2", "cello-pizz", 1, 2, "B4", -2.1, 1.75],
  ["cpizz-1-C2-1", "cello-pizz", 1, 1, "C2", 16.5, 2.5],
  ["cpizz-1-C2-2", "cello-pizz", 1, 2, "C2", 21.9, 2.5],
  ["cpizz-1-C4-1", "cello-pizz", 1, 1, "C4", 0.3, 2.0],
  ["cpizz-1-C4-2", "cello-pizz", 1, 2, "C4", -3.4, 2.0],
  ["cpizz-1-D3-1", "cello-pizz", 1, 1, "D3", 3.4, 2.0],
  ["cpizz-1-D3-2", "cello-pizz", 1, 2, "D3", 14.6, 2.0],
  ["cpizz-1-D5-1", "cello-pizz", 1, 1, "D5", -4.0, 0.93],
  ["cpizz-1-D5-2", "cello-pizz", 1, 2, "D5", -5.0, 1.68],
  ["cpizz-1-E2-1", "cello-pizz", 1, 1, "E2", -28.4, 2.5],
  ["cpizz-1-E2-2", "cello-pizz", 1, 2, "E2", -15.8, 2.5],
  ["cpizz-1-E4-1", "cello-pizz", 1, 1, "E4", -4.0, 1.94],
  ["cpizz-1-E4-2", "cello-pizz", 1, 2, "E4", -6.8, 2.0],
  ["cpizz-1-F3-1", "cello-pizz", 1, 1, "F3", 28.9, 2.0],
  ["cpizz-1-F3-2", "cello-pizz", 1, 2, "F3", 3.3, 1.69],
  ["cpizz-1-F5-1", "cello-pizz", 1, 1, "F5", 26.7, 0.87],
  ["cpizz-1-F5-2", "cello-pizz", 1, 2, "F5", 14.3, 0.91],
  ["cpizz-1-G2-1", "cello-pizz", 1, 1, "G2", 2.3, 2.5],
  ["cpizz-1-G2-2", "cello-pizz", 1, 2, "G2", -3.0, 2.5],
  ["cpizz-1-G4-1", "cello-pizz", 1, 1, "G4", -6.4, 2.0],
  ["cpizz-1-G4-2", "cello-pizz", 1, 2, "G4", 0.9, 2.0],
  ["cpizz-2-A3-1", "cello-pizz", 2, 1, "A3", 6.7, 2.0],
  ["cpizz-2-A3-2", "cello-pizz", 2, 2, "A3", 14.0, 2.0],
  ["cpizz-2-B2-1", "cello-pizz", 2, 1, "B2", -20.1, 2.5],
  ["cpizz-2-B2-2", "cello-pizz", 2, 2, "B2", -13.5, 2.5],
  ["cpizz-2-B4-1", "cello-pizz", 2, 1, "B4", -3.1, 2.0],
  ["cpizz-2-B4-2", "cello-pizz", 2, 2, "B4", 1.2, 1.88],
  ["cpizz-2-C2-2", "cello-pizz", 2, 2, "C2", 11.1, 2.5],
  ["cpizz-2-C4-1", "cello-pizz", 2, 1, "C4", -4.6, 2.0],
  ["cpizz-2-C4-2", "cello-pizz", 2, 2, "C4", -11.5, 2.0],
  ["cpizz-2-D3-1", "cello-pizz", 2, 1, "D3", 11.9, 2.0],
  ["cpizz-2-D3-2", "cello-pizz", 2, 2, "D3", 0.2, 2.0],
  ["cpizz-2-D5-1", "cello-pizz", 2, 1, "D5", 4.6, 1.31],
  ["cpizz-2-D5-2", "cello-pizz", 2, 2, "D5", 14.4, 1.0],
  ["cpizz-2-E2-1", "cello-pizz", 2, 1, "E2", -25.1, 2.5],
  ["cpizz-2-E2-2", "cello-pizz", 2, 2, "E2", -16.7, 2.5],
  ["cpizz-2-E4-1", "cello-pizz", 2, 1, "E4", 2.6, 2.0],
  ["cpizz-2-E4-2", "cello-pizz", 2, 2, "E4", -16.2, 2.0],
  ["cpizz-2-F3-1", "cello-pizz", 2, 1, "F3", 8.0, 1.81],
  ["cpizz-2-F3-2", "cello-pizz", 2, 2, "F3", 37.9, 2.0],
  ["cpizz-2-F5-1", "cello-pizz", 2, 1, "F5", -3.7, 1.01],
  ["cpizz-2-F5-2", "cello-pizz", 2, 2, "F5", 9.8, 1.31],
  ["cpizz-2-G2-1", "cello-pizz", 2, 1, "G2", 2.6, 2.5],
  ["cpizz-2-G2-2", "cello-pizz", 2, 2, "G2", -2.2, 2.5],
  ["cpizz-2-G4-1", "cello-pizz", 2, 1, "G4", 2.7, 2.0],
  ["cpizz-2-G4-2", "cello-pizz", 2, 2, "G4", 3.2, 2.0],
  ["marimba-B3", "marimba", 1, 1, "B3", 2.1, 3.0],
  ["marimba-B5", "marimba", 1, 1, "B5", 0.1, 2.0],
  ["marimba-C3", "marimba", 1, 1, "C3", -5.6, 3.0],
  ["marimba-C5", "marimba", 1, 1, "C5", 4.3, 2.0],
  ["marimba-C7", "marimba", 1, 1, "C7", 0.6, 1.78],
  ["marimba-F2", "marimba", 1, 1, "F2", -3.0, 3.0],
  ["marimba-F4", "marimba", 1, 1, "F4", -0.8, 2.0],
  ["marimba-F6", "marimba", 1, 1, "F6", -2.1, 2.0],
  ["marimba-G3", "marimba", 1, 1, "G3", -4.9, 3.0],
  ["marimba-G5", "marimba", 1, 1, "G5", -2.1, 2.0],
  ["vpizz-1-A3-1", "violin-pizz", 1, 1, "A3", 3.9, 1.25],
  ["vpizz-1-A3-2", "violin-pizz", 1, 2, "A3", -22.5, 1.4],
  ["vpizz-1-A4-1", "violin-pizz", 1, 1, "A4", 0.5, 0.93],
  ["vpizz-1-A4-2", "violin-pizz", 1, 2, "A4", -8.6, 1.02],
  ["vpizz-1-B3-1", "violin-pizz", 1, 1, "B3", -4.5, 0.71],
  ["vpizz-1-B3-2", "violin-pizz", 1, 2, "B3", -16.0, 0.66],
  ["vpizz-1-B5-1", "violin-pizz", 1, 1, "B5", -7.9, 0.5],
  ["vpizz-1-B5-2", "violin-pizz", 1, 2, "B5", -8.4, 0.52],
  ["vpizz-1-C5-1", "violin-pizz", 1, 1, "C5", 18.0, 0.6],
  ["vpizz-1-C5-2", "violin-pizz", 1, 2, "C5", -0.3, 0.7],
  ["vpizz-1-D4-1", "violin-pizz", 1, 1, "D4", 0.8, 1.59],
  ["vpizz-1-D4-2", "violin-pizz", 1, 2, "D4", 6.9, 2.0],
  ["vpizz-1-D6-1", "violin-pizz", 1, 1, "D6", 4.9, 0.7],
  ["vpizz-1-D6-2", "violin-pizz", 1, 2, "D6", 7.2, 0.44],
  ["vpizz-1-E5-1", "violin-pizz", 1, 1, "E5", -15.6, 0.62],
  ["vpizz-1-E5-2", "violin-pizz", 1, 2, "E5", -3.0, 0.85],
  ["vpizz-1-Fs4-1", "violin-pizz", 1, 1, "F#4", -24.8, 1.12],
  ["vpizz-1-Fs4-2", "violin-pizz", 1, 2, "F#4", -14.1, 0.77],
  ["vpizz-1-G3-1", "violin-pizz", 1, 1, "G3", 6.9, 2.0],
  ["vpizz-1-G3-2", "violin-pizz", 1, 2, "G3", -8.2, 2.0],
  ["vpizz-1-G5-1", "violin-pizz", 1, 1, "G5", -6.9, 0.84],
  ["vpizz-1-G5-2", "violin-pizz", 1, 2, "G5", -1.7, 0.47],
  ["vpizz-2-A3-1", "violin-pizz", 2, 1, "A3", -4.4, 1.06],
  ["vpizz-2-A3-2", "violin-pizz", 2, 2, "A3", -4.9, 1.79],
  ["vpizz-2-A4-1", "violin-pizz", 2, 1, "A4", 1.8, 1.1],
  ["vpizz-2-A4-2", "violin-pizz", 2, 2, "A4", 2.0, 1.16],
  ["vpizz-2-B3-1", "violin-pizz", 2, 1, "B3", -8.7, 1.02],
  ["vpizz-2-B3-2", "violin-pizz", 2, 2, "B3", -5.5, 1.66],
  ["vpizz-2-B5-1", "violin-pizz", 2, 1, "B5", 1.3, 0.6],
  ["vpizz-2-B5-2", "violin-pizz", 2, 2, "B5", 0.9, 0.72],
  ["vpizz-2-C5-1", "violin-pizz", 2, 1, "C5", 13.8, 1.05],
  ["vpizz-2-C5-2", "violin-pizz", 2, 2, "C5", 3.7, 1.12],
  ["vpizz-2-D4-1", "violin-pizz", 2, 1, "D4", -26.4, 2.0],
  ["vpizz-2-D4-2", "violin-pizz", 2, 2, "D4", -10.0, 2.0],
  ["vpizz-2-D6-1", "violin-pizz", 2, 1, "D6", -1.9, 0.64],
  ["vpizz-2-D6-2", "violin-pizz", 2, 2, "D6", 16.4, 0.71],
  ["vpizz-2-E5-1", "violin-pizz", 2, 1, "E5", -8.2, 0.83],
  ["vpizz-2-E5-2", "violin-pizz", 2, 2, "E5", -8.3, 0.95],
  ["vpizz-2-Fs4-1", "violin-pizz", 2, 1, "F#4", 5.5, 0.89],
  ["vpizz-2-Fs4-2", "violin-pizz", 2, 2, "F#4", -2.1, 1.0],
  ["vpizz-2-G3-1", "violin-pizz", 2, 1, "G3", 10.0, 2.0],
  ["vpizz-2-G3-2", "violin-pizz", 2, 2, "G3", -1.1, 2.0],
  ["vpizz-2-G5-1", "violin-pizz", 2, 1, "G5", -12.2, 1.04],
  ["vpizz-2-G5-2", "violin-pizz", 2, 2, "G5", 3.0, 0.96],
]
const plucked = PLUCKED.map(([key, inst, layer, rr, note, cents, len]) => ({ key, inst, layer, rr, note, cents, len, fade: 0.3 }))
// the drum kit: CC0 one-shots (Freesound, cut from their HQ previews: /tmp/reel-music/out/SHORTLIST.md has each
// one's source and measurements), each [key, instrument, layer (1 soft, 2 hard), take, length s], played at C4 as recorded
const KIT = [
  ['kick-1-1', 'kick', 1, 1, 0.37],
  ['kick-1-2', 'kick', 1, 2, 0.32],
  ['kick-2-1', 'kick', 2, 1, 0.38],
  ['snare-1-1', 'snare', 1, 1, 0.54],
  ['snare-1-2', 'snare', 1, 2, 0.54],
  ['snare-1-3', 'snare', 1, 3, 0.49],
  ['snare-1-4', 'snare', 1, 4, 0.42],
  ['rim-1-1', 'rim', 1, 1, 0.43],
  ['rim-2-1', 'rimshot', 1, 1, 1.18],
  ['clap-1-1', 'clap', 1, 1, 0.13],
  ['clap-1-2', 'clap', 1, 2, 0.12],
  ['clap-1-3', 'clap', 1, 3, 0.11],
  ['clap-1-4', 'clap', 1, 4, 0.14],
  ['clapgroup-1-1', 'claps', 1, 1, 0.92],
  ['clapgroup-1-2', 'claps', 1, 2, 0.23],
  ['clapgroup-1-3', 'claps', 1, 3, 0.31],
  ['clapgroup-1-4', 'claps', 1, 4, 0.13],
  ['snap-1-1', 'snap', 1, 1, 0.61],
  ['snap-1-2', 'snap', 1, 2, 0.61],
  ['snap-1-3', 'snap', 1, 3, 0.61],
  ['snap-1-4', 'snap', 1, 4, 0.60],
  ['hatc-1-1', 'hatc', 1, 1, 0.53],
  ['hatc-1-2', 'hatc', 1, 2, 0.53],
  ['hatc-2-1', 'hatc', 2, 1, 0.53],
  ['hatc-2-2', 'hatc', 2, 2, 0.35],
  ['hato-1-1', 'hato', 1, 1, 0.90],
  ['hato-1-2', 'hato', 1, 2, 0.95],
  ['hato-2-1', 'hato', 2, 1, 0.94],
  ['hato-2-2', 'hato', 2, 2, 0.77],
  ['hatp-1-1', 'hatp', 1, 1, 0.30],
  ['shaker-1-1', 'shaker', 1, 1, 0.11],
  ['shaker-1-2', 'shaker', 1, 2, 0.16],
  ['shaker-2-1', 'shaker', 2, 1, 0.20],
  ['shaker-2-2', 'shaker', 2, 2, 0.20],
  ['shaker-2-3', 'shaker', 2, 3, 0.10],
  ['ride-1-1', 'ride', 1, 1, 3.50],
  ['ride-2-1', 'ride', 2, 1, 3.51],
]
const drums = KIT.map(([key, inst, layer, rr, len]) => ({ key, inst, layer, rr, note: 'C4', cents: 0, len, fade: 0.02, mono: true }))
// the hall the music sits in: the Knights Hall's impulse response (Freesound, CC0)
const hall = [{ key: 'hall', fs: { id: 423712, uid: 4844309, user: 'johnnyguitar01', title: 'The Knights Hall IR.wav' }, cut: [0, 2.63], mono: false, peak: null, fade: 0.7 }]

export const SOUNDS = [...piano, ...strings, ...glock, ...percussion.map((p) => ({ mono: false, ...p })), ...winds, ...brass, ...timpani, ...logdrum, ...triangle.map((p) => ({ mono: false, ...p })), ...harp, ...more, ...plucked, ...drums, ...hall]
export { RATE }

// the notes, as numbers (C4 = 60)
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export function midiOf(note) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(note)
  if (!m) throw new Error(`not a note: ${note}`)
  return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1)
}

// --- the instruments: how loud a note is at a velocity (0..1: its loudest 400 ms, K-weighted LUFS, as the
// recording is heard alone, before the master), which recorded layer plays it, how it's let go (s), how much of it
// goes to the hall, where it sits, which stem it's on, and where in its attack it's heard to start (onset: the
// fraction of its first peak it's reached there; 0.1 unless said). From the Placeprint film's sound.js ---
const bowed = { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.55 ? 1 : 2), attack: 0.06, release: 0.45, send: 0.35, bus: 'strings' }
export const INST = {
  piano: { lufs: (v) => -38 + 20 * v, layer: (v) => (v < 0.45 ? 1 : v < 0.75 ? 2 : 3), release: 0.3, send: 0.25, pan: 0, bus: 'piano', lp: (v) => 2000 * 2 ** (3 * v) },
  violin: { ...bowed, pan: -0.3 },
  viola: { ...bowed, pan: -0.1 },
  cello: { ...bowed, pan: 0.25 },
  bass: { ...bowed, lufs: (v) => -36 + 16 * v, send: 0.25, pan: 0.1 },
  glock: { lufs: (v) => -36 + 16 * v, layer: () => 1, release: 1.2, send: 0.5, pan: 0.15, bus: 'perc' },
  // (Weather's: seated as an orchestra's, seen from the hall: the flutes and clarinets left of the middle,
  // the bassoon right of it, the horns left, the trumpet in the middle, the trombone and tuba right, the
  // timpani at the back, the log drum and the triangle with the percussion, right. A wind's or a brass
  // note speaks over tens of ms: it's heard from about a third of its peak, and that's put on the beat)
  clarinet: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.1, send: 0.32, pan: -0.08, onset: 0.3, bus: 'winds' },
  'clarinet-long': { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.4, send: 0.35, pan: -0.08, onset: 0.3, bus: 'winds' },
  flute: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.12, send: 0.35, pan: -0.18, onset: 0.3, bus: 'winds' },
  'flute-long': { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.08, release: 0.5, send: 0.38, pan: -0.18, onset: 0.3, bus: 'winds' },
  bassoon: { lufs: (v) => -39 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.04, release: 0.35, send: 0.3, pan: 0.12, onset: 0.3, bus: 'winds' },
  horn: { lufs: (v) => -38 + 18 * v, layer: (v) => (v < 0.35 ? 1 : v < 0.65 ? 2 : 3), attack: 0.05, release: 0.6, send: 0.42, pan: -0.3, onset: 0.3, bus: 'brass' },
  trumpet: { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.03, release: 0.35, send: 0.38, pan: 0.04, onset: 0.3, bus: 'brass' },
  trombone: { lufs: (v) => -38 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.04, release: 0.5, send: 0.38, pan: 0.26, onset: 0.3, bus: 'brass' },
  tuba: { lufs: (v) => -37 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.5, send: 0.3, pan: 0.34, onset: 0.3, bus: 'brass' },
  timpani: { lufs: (v) => -37 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 1, send: 0.35, pan: -0.06, bus: 'perc' },
  'timp-roll': { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.5 ? 1 : 2), release: 0.05, send: 0.35, pan: -0.06, bus: 'perc' },
  logdrum: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.35 ? 1 : v < 0.65 ? 2 : 3), release: 0.2, send: 0.3, pan: 0.2, bus: 'perc' },
  // (and the rest of what's recorded: the harp across from the violins, soft notes darker as a finger's
  // are; the sections bowed tremolo, seated as they are bowed; a solo violin a little left of the middle;
  // the oboe beside the flutes)
  harp: { lufs: (v) => -40 + 18 * v, layer: () => 1, release: 0.5, send: 0.35, pan: 0.22, bus: 'harp', lp: (v) => 3000 * 2 ** (2 * v) },
  'violin-trem': { ...bowed, attack: 0.08, pan: -0.3 },
  'viola-trem': { ...bowed, attack: 0.08, pan: -0.1 },
  'cello-trem': { ...bowed, attack: 0.08, pan: 0.25 },
  'solo-violin': { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.55 ? 1 : 2), attack: 0.08, release: 0.5, send: 0.4, pan: -0.12, bus: 'solo', onset: 0.3 },
  oboe: { lufs: (v) => -40 + 18 * v, layer: (v) => (v < 0.5 ? 1 : 2), attack: 0.05, release: 0.4, send: 0.35, pan: -0.02, bus: 'winds', onset: 0.3 },
}
// (and here: the sections plucked, seated as they bow; the marimba with the percussion)
const pizz = { lufs: (v) => -38 + 16 * v, layer: (v) => (v < 0.55 ? 1 : 2), release: 0.12, send: 0.3, bus: 'strings' }
Object.assign(INST, {
  'violin-pizz': { ...pizz, pan: -0.3 },
  'cello-pizz': { ...pizz, pan: 0.25 },
  'bass-pizz': { ...pizz, lufs: (v) => -36 + 16 * v, send: 0.22, pan: 0.1 },
  marimba: { lufs: (v) => -38 + 18 * v, layer: () => 1, release: 0.35, send: 0.3, pan: 0.12, bus: 'perc' },
})

// (and the drum kit, on its own stem, seen from the hall as the orchestra is: the hats right of the middle, the ride
// and the shaker left; kick, snare and claps in the middle, nearly dry; a soft or hard take by velocity. A drum's
// 400 ms loudness undersells a short hit, so they're set lower than a held note: at 0.85 the kick and snare peak a
// few dB over a piano's forte, the short accents (rim, claps, snaps, shaker) about level with it)
const kit = (lufs, pan, send, layer = (v) => (v < 0.6 ? 1 : 2)) => ({ lufs, layer, release: 0.08, send, pan, bus: 'drums' })
Object.assign(INST, {
  kick: kit((v) => -39 + 16 * v, 0, 0.05),
  snare: kit((v) => -41.5 + 16 * v, 0.02, 0.18),
  rim: kit((v) => -48 + 16 * v, 0.04, 0.15, () => 1),
  rimshot: kit((v) => -44 + 16 * v, 0.04, 0.18, () => 1),
  clap: kit((v) => -47 + 16 * v, 0, 0.22, () => 1),
  claps: kit((v) => -45 + 16 * v, 0, 0.25, () => 1),
  snap: kit((v) => -49 + 16 * v, -0.12, 0.22, () => 1),
  hatc: kit((v) => -46 + 16 * v, 0.22, 0.08),
  hato: kit((v) => -45 + 16 * v, 0.22, 0.1),
  hatp: kit((v) => -48 + 16 * v, 0.22, 0.06, () => 1),
  shaker: kit((v) => -51 + 16 * v, -0.32, 0.12),
  ride: kit((v) => -44 + 14 * v, -0.28, 0.15),
})
