// The inks by name (the swatches, and the names in nameOf), and the curated looks: whole
// combinations that already look good, per treatment. Suggestions are made from these, never from
// random dials. No orange anywhere: not as an ink, a paper or a ramp.

// the strands' light tone: what each strand leans to over the colours under it
export const STRAND_INKS = { White: '#FFFFFF', Paper: '#F6F2EA', Lilac: '#D9CCFF', Ice: '#D6E8FF', Blush: '#FFE3EF', Navy: '#141A3D', Plum: '#2A1D45', Black: '#101114' }


export const nameOfHex = (table, hex) => (Object.entries(table).find(([, h]) => h.toLowerCase() === String(hex || '').toLowerCase()) || [null])[0]

export const LOOKS = {
  // each a whole combination: colours and what they mean, how the height shows, how you're marked,
  // how sharp the strands are and how many shine
  strands: [
    { name: 'Aurora', ramp: 'aurora', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'starglass', face: 'glyphic', arrange: 'monument', big: 'none', sheen: 0.6 },
    { name: 'Opal', ramp: 'opal', ink: STRAND_INKS.White, colour: 'winds', height: 'shimmer', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'sentence', sheen: 0.7, crisp: 0.55, glints: 0.6 },
    { name: 'Prism', ramp: 'prism', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'sparkle', face: 'glyphic', arrange: 'foot', big: 'tr', sheen: 0.65, crisp: 0.75 },
    { name: 'Bloom', ramp: 'bloom', ink: STRAND_INKS.Blush, colour: 'winds', height: 'frost', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'spine', sheen: 0.6 },
    { name: 'Reef', ramp: 'reef', ink: STRAND_INKS.White, colour: 'winds', height: 'lines', you: 'starglass', face: 'glyphic', arrange: 'numeral', big: 'none', sheen: 0.55, crisp: 0.5 },
    { name: 'Nacre', ramp: 'nacre', ink: STRAND_INKS.Navy, colour: 'height', height: 'shimmer', you: 'dew', face: 'glyphic', big: 'none', arrange: 'corners', sheen: 0.5, glints: 0.35 },
    { name: 'Lagoon', ramp: 'lagoon', ink: STRAND_INKS.White, colour: 'height', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'horizon', sheen: 0.6 },
    { name: 'Iris', ramp: 'iris', ink: STRAND_INKS.White, colour: 'warmth', height: 'frost', you: 'holo', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.6 },
    { name: 'Berry', ramp: 'berry', ink: STRAND_INKS.Blush, colour: 'winds', height: 'raised', you: 'starglass', face: 'glyphic', arrange: 'foot', big: 'tl', sheen: 0.6 },
    { name: 'Lacquer', ramp: 'lacquer', ink: STRAND_INKS.Lilac, colour: 'height', height: 'lines', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'banner', sheen: 0.9, crisp: 0.85, glints: 0.8 },
    { name: 'Midnight', ramp: 'midnight', ink: STRAND_INKS.Ice, colour: 'winds', height: 'frost', you: 'starglass', face: 'glyphic', arrange: 'monument', big: 'none', sheen: 0.85, glints: 0.7 },
    { name: 'Tide', ramp: 'tide', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.45 },
    { name: 'Glacier', ramp: 'glacier', ink: STRAND_INKS.White, colour: 'height', height: 'frost', you: 'sparkle', face: 'glyphic', arrange: 'weather', big: 'none', sheen: 0.55 },
    { name: 'Dusk', ramp: 'dusk', ink: STRAND_INKS.Blush, colour: 'warmth', height: 'shimmer', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'masthead', sheen: 0.55 },
    { name: 'Ink', ramp: 'ink', ink: STRAND_INKS.White, colour: 'height', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'centre', sheen: 0.7, crisp: 0.9, glints: 0.7 },
    // more colour directions
    { name: 'Frost', ramp: 'frost', ink: STRAND_INKS.Navy, colour: 'height', height: 'lines', you: 'dew', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.55 },
    { name: 'Indigo', ramp: 'indigo', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'starglass', face: 'glyphic', arrange: 'foot', big: 'tl', sheen: 0.60 },
    { name: 'Heather', ramp: 'heather', ink: STRAND_INKS.Blush, colour: 'warmth', height: 'raised', you: 'holo', face: 'glyphic', big: 'none', arrange: 'split', sheen: 0.65 },
    { name: 'Mint', ramp: 'mint', ink: STRAND_INKS.White, colour: 'height', height: 'frost', you: 'starglass', face: 'glyphic', arrange: 'foot', big: 'tr', sheen: 0.70 },
    { name: 'Storm', ramp: 'storm', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'spine', sheen: 0.55 },
    { name: 'Cobalt', ramp: 'cobalt', ink: STRAND_INKS.White, colour: 'warmth', height: 'shimmer', you: 'starglass', face: 'glyphic', arrange: 'corners', big: 'none', sheen: 0.60 },
    { name: 'Orchid', ramp: 'orchid', ink: STRAND_INKS.Blush, colour: 'height', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'masthead', sheen: 0.65 },
    { name: 'Sakura', ramp: 'sakura', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', you: 'sparkle', face: 'glyphic', big: 'none', arrange: 'weather', sheen: 0.70 },
    { name: 'Abyss', ramp: 'abyss', ink: STRAND_INKS.Ice, colour: 'height', height: 'lines', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'banner', sheen: 0.55 },
    { name: 'Pearl', ramp: 'pearl', ink: STRAND_INKS.Navy, colour: 'height', height: 'shimmer', you: 'starglass', face: 'glyphic', arrange: 'sentence', big: 'none', sheen: 0.60 },
    { name: 'Violet ice', ramp: 'violetice', ink: STRAND_INKS.White, colour: 'all', height: 'raised', you: 'dew', face: 'glyphic', big: 'none', arrange: 'split', sheen: 0.65 },
    { name: 'Emerald', ramp: 'emerald', ink: STRAND_INKS.Paper, colour: 'height', height: 'raised', you: 'starglass', face: 'glyphic', arrange: 'foot', big: 'tr', sheen: 0.70 },
    { name: 'Rosewood', ramp: 'rosewood', ink: STRAND_INKS.Blush, colour: 'warmth', height: 'raised', you: 'holo', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.55 },
    { name: 'Slate rose', ramp: 'slaterose', ink: STRAND_INKS.White, colour: 'all', height: 'frost', you: 'starglass', face: 'glyphic', arrange: 'foot', big: 'br', bigSize: 1.1, sheen: 0.60 },
    { name: 'Teal & plum', ramp: 'tealplum', ink: STRAND_INKS.White, colour: 'winds', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'masthead', sheen: 0.65 },
    { name: 'Polar', ramp: 'polar', ink: STRAND_INKS.White, colour: 'height', height: 'frost', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'centre', sheen: 0.70 },
    { name: 'Lavender', ramp: 'lavender', ink: STRAND_INKS.White, colour: 'warmth', height: 'shimmer', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.55 },
    { name: 'Sea glass', ramp: 'seaglass', ink: STRAND_INKS.Paper, colour: 'all', height: 'raised', you: 'sparkle', face: 'glyphic', arrange: 'foot', big: 'tl', sheen: 0.60 },
    { name: 'Graphite', ramp: 'graphite', ink: STRAND_INKS.Ice, colour: 'height', height: 'raised', you: 'starglass', face: 'glyphic', big: 'none', arrange: 'horizon', sheen: 0.65 },
    { name: 'Neon night', ramp: 'neonnight', ink: STRAND_INKS.White, colour: 'winds', height: 'raised', you: 'starglass', face: 'glyphic', arrange: 'numeral', big: 'none', sheen: 0.70 },
    { name: 'White', ramp: 'paper', ink: STRAND_INKS.Navy, colour: 'height', height: 'lines', you: 'dew', face: 'glyphic', big: 'none', arrange: 'foot', sheen: 0.35 },
  ],
}
