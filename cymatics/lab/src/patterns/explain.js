// What every control in the Pattern Rig does: what it is, what it does to the picture, and whether
// it's the real plate, real gear, or a liberty (kind: real | gear | sound | photo | physics | view).
// The rig shows these on hover (a card beside the panel) and, with the panel's ?, one line under
// each control (short, or the picture line).
export const EXPLAIN = {
  // --- Look ---
  look: {
    title: 'Look',
    kind: 'photo',
    what: 'How the sand is shown. Salt is the salt as a camera sees it, on its plate. The others are your looks from the Look Lab: every grain (or every other one) drawn as a dot, its colour from where it lies, white where the salt has gathered into a line and darker in the loose salt. The plate and the sand move exactly as they would; only the picture changes, and the honesty line says so.',
    picture: 'The figure is the same in every look; only how it’s drawn changes. Each was made on black, so the Dark ground shows it as it was made. Photograph still keeps the salt.',
    short: 'Salt as it is, or one of your looks from the Look Lab.',
  },

  // --- Voice & room: the test sounds ---
  testSound: {
    title: 'Play',
    kind: 'sound',
    what: 'A test sound, made here and the same every time, so you can compare patterns on one sound: a sung phrase (Voice, sung by the singer below), a chord, a drum loop, a sweep from low to high, or one steady tone. Space pauses it; Mic and File… in the timeline play your own.',
    picture: 'Voice is the closest to singing into the mic. Chord shows how notes at once mix on one plate; Sweep walks through every figure the plate has; Tone holds one.',
    short: 'Compare patterns on the same sound, every time.',
  },
  voiceRange: {
    title: 'Singer',
    kind: 'sound',
    what: 'Who sings the test phrase: a bass (an octave down, 110–165 Hz), a tenor (220–330 Hz), an alto (a fifth up) or a soprano (an octave up), each with the vocal tract to match (higher voices, higher formants). A voice is never one frequency: it is its pitch and every multiple of it, the harmonics, up to several kHz.',
    picture: 'Low voices put many harmonics close together, so several land near the plate’s resonances at once: busier, more tangled figures. High voices have few, far apart: most notes miss, and a note that hits draws one clean figure.',
    short: 'Low: many harmonics, busy figures. High: few, cleaner hits.',
  },
  vowel: {
    title: 'Vowel',
    kind: 'sound',
    what: 'The shape of the mouth and throat: it boosts the harmonics near its resonances (the formants) and quietens the rest. At one pitch, a and i are different sounds because different harmonics are loud.',
    picture: 'The vowel picks which of the plate’s resonances ring hardest, so the same note draws a different figure on a different vowel. u is dark (its low harmonics): bold figures. i has a strong formant near 2.3 kHz: fine lace. Its own: the figure changes with every vowel of the phrase.',
    short: 'Same note, different vowel, different figure: u bold, i lace.',
  },
  breath: {
    title: 'Breath',
    kind: 'sound',
    what: 'How much of the voice is air: noise through the same vowel shape, as in a breathy or whispered voice. 15% is a clear voice; 100% is nearly a whisper.',
    picture: 'Noise rings every resonance a little at once, so the salt can’t settle anywhere for long: lines soften, a haze of moving grains lies over the figure, and a whisper draws almost nothing.',
    short: 'More breath: softer lines under a haze of moving salt.',
  },
  vibrato: {
    title: 'Vibrato',
    kind: 'sound',
    what: 'How far the pitch swings either side of each note, 5.6 times a second, once the note has settled.',
    picture: 'The harmonics sweep back and forth across the plate’s narrow resonances, catching them and losing them, so the figure pulses and shimmers in time with the vibrato. None: steadier, but a note that misses keeps missing.',
    short: 'Wider: the figure pulses with the voice.',
  },
  press: {
    title: 'Press',
    kind: 'sound',
    what: 'How the vocal folds close: soft and round (a gentle, flowing voice, the harmonics falling off fast) to pressed and bright (a tight, edgy one, strong high harmonics).',
    picture: 'Pressed rings the plate’s higher resonances: finer, busier figures. Soft leaves mostly the lowest harmonics: fewer, bolder lines.',
    short: 'Pressed: finer figures. Soft: bolder ones.',
  },
  room: {
    title: 'Room',
    kind: 'sound',
    what: 'What a microphone in the room would hear under the test sound, the silences too: mains hum (60 Hz and its harmonics, a fridge’s drone), a fan, traffic through a window, or a café (other people talking, cups). On the mic, the room is your own.',
    picture: 'Hum is a few low notes all the time: if one sits near a resonance, a faint figure of its own stays under everything. A fan is noise: a haze. Traffic rumbles and swells. A café is other voices: other harmonics, so a busy, shifting clutter under the singer’s figure, and something drawing even in the silences.',
    short: 'Something is always shaking the plate, even in the silences.',
  },
  roomDb: {
    title: 'Room level',
    kind: 'sound',
    what: 'How far the room is under the sound, in decibels: 40 is a quiet room, 12 is a loud bar.',
    picture: 'Louder: the room’s own figure (or haze) shows through more, and in the silences it is all there is; with the Auto amp, the amp turns it up in the gaps.',
    short: 'Louder: the room shows through, in the gaps most of all.',
  },

  // --- Sound: how hard the sound shakes the plate ---
  levelMode: {
    title: 'Amp',
    kind: 'gear',
    what: 'How the shaker under the plate is driven. Fixed: a set gain, so loud passages shake hard and quiet ones barely move the salt. Auto: an accelerometer on the plate rides the gain so the plate shakes at a target, whatever comes in (it rises over 2 s and cuts in 0.5 s).',
    picture: 'Fixed keeps the music’s dynamics: figures bloom on loud notes and fade on quiet ones. Auto keeps a figure drawing all the time.',
    short: 'Fixed keeps the dynamics; Auto keeps a figure drawing.',
  },
  target: {
    title: 'Shake at',
    kind: 'gear',
    what: 'The shaking Auto holds the plate at: the rms acceleration over the plate, in g. Salt hops wherever the plate’s acceleration beats gravity, 1 g.',
    picture: 'Higher: more of the plate throws the salt, so the lines come out thinner and sharper, and they gather faster. Lower: wide, soft bands; below about 1 g nothing moves.',
    short: 'Higher: thinner, sharper lines. Lower: wide soft bands.',
  },
  level: {
    title: 'Shake',
    kind: 'gear',
    what: 'With a fixed amp: how hard a full-scale sound shakes the drive point, in g.',
    picture: 'Louder means thinner, sharper lines; quiet passages draw only if they’re loud enough to pass 1 g somewhere.',
    short: 'Louder: thinner lines. Quiet passages may not draw at all.',
  },
  gainDb: {
    title: 'Input',
    kind: 'gear',
    what: 'How loud your sound comes in, before the compressor. With a fixed amp it scales the shaking too; with Auto the amp takes it back out.',
    picture: 'Mostly how hard the compressor works: more input, more evened out.',
  },
  compress: {
    title: 'Even out',
    kind: 'gear',
    what: 'A compressor: the loud parts are turned down toward the quiet ones. It has no make-up gain, so it lowers the level too: raise Input, or use the Auto amp.',
    picture: 'Quiet passages still draw and loud ones stop scattering the salt, so a figure lasts through a phrase instead of flashing on its peaks.',
    short: 'Figures last through a phrase instead of flashing on peaks.',
  },
  tiltDb: {
    title: 'Tone',
    kind: 'gear',
    what: 'A tilt EQ about 1 kHz: bass up and treble down, or the other way.',
    picture: 'Treble rings the plate’s higher resonances, which draw more, finer lines; bass favours the bold, simple figures.',
    short: 'Treble: finer figures. Bass: bolder ones.',
  },
  gateDb: {
    title: 'Silence below',
    kind: 'gear',
    what: 'A noise gate: sound quieter than this never reaches the plate, so it counts as silence. It’s there for the room (a hum, a fan, traffic): without it the Auto amp turns the room up until it shakes the plate, and the salt jiggles in every pause. The line under it says how loud your sound is now, and whether it’s heard.',
    picture: 'Set it just above your room while you’re quiet: too high and soft singing is cut off; too low and the room’s hum shakes the salt between phrases.',
    short: 'Quieter than this is silence: the room can’t shake the salt.',
  },

  // --- Motion: what the plate does while no sound has it ---
  bow: {
    title: 'Bow',
    kind: 'real',
    what: 'While no sound has the plate, a silent bow holds it at one of its own resonances, as Chladni did with a violin bow in 1787. Hold: one figure, then the bow eases off so the figure keeps. Walk: it moves on to another resonance, again and again. Nothing is played, and the honesty line says so.',
    picture: 'Walk keeps the salt moving: each figure gathers, holds a moment, then pours into the next. Hold draws one figure and stops.',
    short: 'Walk keeps the salt flowing from figure to figure.',
  },
  bowMove: {
    title: 'Moves on',
    kind: 'real',
    what: 'How the walk gets from one resonance to the next. Jump: the bow lifts and lands on the next note at once. Glide: its pitch slides to the next note, so for a while the plate rings between two resonances, a shape of its own made of both (an amp rides the level there, where the plate answers much more weakly). Blend: two bows at once, one fading out as the other fades in.',
    picture: 'Jump: the old figure breaks up and the salt finds the new one by itself, in a second or two. Glide: the lines bend, slide and reconnect, one figure turning into the next. Blend: the old lines dissolve while the new ones form; half-way, the salt gathers where both figures are still, often a lattice of dots.',
    short: 'Jump: breaks and reforms. Glide: lines bend into the next. Blend: one dissolves into the next.',
  },
  bowGlide: {
    title: 'Change takes',
    kind: 'real',
    what: 'How long a glide or a blend takes, from one resonance to the next.',
    picture: 'Short: quick morphs that the salt can barely follow, so it smears. Long (10 s and more): the salt keeps up the whole way, and you see every shape in between, slowly, as a figure of its own.',
    short: 'Long: every in-between shape, slowly. Short: a quick smear.',
  },
  bowEvery: {
    title: 'Rests',
    kind: 'real',
    what: 'How long the walk stays on each resonance before it moves on (with Jump, how often it jumps). Salt takes 1–3 s to gather into a figure. With Glide or Blend it can be 0: the plate never rests.',
    picture: 'Short or none: the salt is always on the move, figures half-formed and flowing into each other. Long: each figure sharpens fully before the next.',
    short: 'Short: always flowing. Long: each figure sharpens first.',
  },
  detail: {
    title: 'Detail',
    kind: 'real',
    what: 'Which resonances the bow plays: those drawing about this many lines across the plate. More lines means a higher note (line spacing goes as 1/√f), so the plate’s size and thickness set which notes these are.',
    picture: 'Low: bold crosses and rings. High: lace, many fine lines; they gather quickly but need the salt spread thinner.',
    short: 'Low: bold figures. High: lace.',
  },
  bowPath: {
    title: 'Order',
    kind: 'real',
    what: 'Up and down: neighbouring resonances in turn, turning at the ends. Leaps: a shuffled order, the same shuffle every time.',
    picture: 'Up and down morphs gently between related figures; Leaps jumps between unrelated ones.',
  },

  // --- Pitch: which notes reach the plate ---
  pitch: {
    title: 'Pitch',
    kind: 'sound',
    what: 'What the rig does to the notes before the plate hears them. A 24 cm steel plate has a figure every 340 Hz or so, each only a few Hz wide, so a sung note lands on one less than 3% of the time. Plate notes replays the melody on the resonances the silent bow plays (Motion’s Detail); on several plates each rings a neighbouring one, as the bow does.',
    picture: 'Straight is honest and mostly blurry; Snap and Plate notes give a clean figure for every note, at the cost of the tune. Plate notes on three plates draws the idle figures, walked by your melody.',
    short: 'What reaches the plate: your notes, or notes moved onto its resonances.',
  },
  window: {
    title: 'Snap within',
    kind: 'sound',
    what: 'How far a partial may move to reach a resonance, in cents (100 to a semitone).',
    picture: 'Wider: more notes land on a figure, and the sound drifts out of tune. Narrower: only near misses snap; the rest stay blends.',
  },
  outside: {
    title: 'Beyond it',
    kind: 'sound',
    what: 'A partial too far from any resonance is kept as it is, or dropped.',
    picture: 'Drop: only clean figures, with stillness between them. Keep: blends fill the gaps.',
  },
  pick: {
    title: 'Each plate',
    kind: 'sound',
    what: 'What each plate rings of what reaches it. All it hears: every partial in its band, so a chord or a voice’s harmonics ring several of its resonances at once. Its loudest: only the loudest partial in its band (a tone follower per plate), at that partial’s own loudness, so it still pulses with the beats.',
    picture: 'All it hears: several shapes at once, and salt can only rest where all of them are still, so it gathers in dots and dashes. Its loudest: one shape at a time, so clean lines (fine lace on a fine plate), changing whenever the loudest note does.',
    short: 'Its loudest: one clean figure at a time, still moving with the music.',
  },
  foldBand: {
    title: 'Fold into',
    kind: 'sound',
    what: 'The band every note is folded into, an octave at a time; it spans at least an octave.',
    picture: 'Choose the band where this plate’s figures look best: higher draws finer figures, lower bolder ones.',
  },
  notesRange: {
    title: 'Your voice',
    kind: 'sound',
    what: 'The part of your range that is mapped onto the plate’s resonances, low to high.',
    picture: 'Narrow: a small step in the melody leaps across several figures. Wide: the melody moves gently between neighbours.',
  },

  noteHoldS: {
    title: 'Hold each',
    kind: 'sound',
    what: 'With Plate notes: how long each figure rests on the plate, once its crossfade (Glide) is done, before the next note may move it, as the silent bow rests on each. A note sung during the rest waits, and the newest one waiting plays when it ends; notes in between are skipped. After a silence, the first note plays at once.',
    picture: 'Longer: every figure has time to gather into its finest lines, as the silent bow’s do (it rests 2 s on each), and the plate follows the melody more slowly. Every note: quick melodies keep the salt moving, so the lines never finish.',
    real: 'Salt takes one to three seconds to gather into a figure; a sung note lasts a quarter to half a second.',
    short: 'Longer: the figures finish, as the idle bow’s do; quick notes skipped.',
  },
  glideMs: {
    title: 'Glide',
    kind: 'sound',
    what: 'How long a moved note takes to slide to its new pitch: an autotune’s retune speed (or a synth’s portamento). At once, each new note jumps straight onto its resonance. Longer, the pitch slides there, passing between resonances where the plate answers weakly; with the Auto amp, the amp rides up to keep it shaking (over a couple of seconds). With Plate notes it’s a crossfade instead, like the bow’s Blend: the old resonance fades as the new one rings up.',
    picture: 'At once: each note snaps to its figure and the salt jumps after it. Longer: figures melt from one into the next with every change of note, and quick runs of notes blur into one moving shape.',
    short: 'Longer: each note’s figure melts into the next.',
  },

  // --- Split: one plate, or several in one photo ---
  split: {
    title: 'Plates',
    kind: 'photo',
    what: 'One plate hears everything; or a crossover (By band) or a note tracker (By note) sends parts of the sound to separate copies of the plate, photographed together. With Plate notes (Pitch) there’s nothing to split: each plate rings its own resonance.',
    picture: 'On one plate a chord blurs into dots, honestly; split, each part draws its own clean figure and they overlap.',
    short: 'Split: each part draws its own figure, overlapping in one photo.',
  },
  plates: {
    title: 'How many',
    kind: 'photo',
    what: 'Two to four plates, each a copy of the plate below.',
    picture: 'More plates, more layers; past three the photo gets busy.',
  },
  xover: {
    title: 'Split at',
    kind: 'photo',
    what: 'Where the crossover cuts the sound between the plates, low to high. The row is in parts, one per plate, numbered from the lowest, each as wide as its share of the pitch: drag a boundary to move that cut, or click to move the nearest one there. Plate 1 hears below the first cut, the last plate above the last. A voice’s notes sit low (about 100–500 Hz), its overtones above them up to several kHz. After Fold every note lies inside the fold band, so the row spans just that band.',
    picture: 'Move the cuts to choose what each plate draws: the melody on the first, the overtones on the others. The line under it says what each plate hears.',
    short: 'One part per plate, low to high: drag a boundary to move that cut.',
  },
  plateView: {
    title: 'Shown',
    kind: 'photo',
    what: 'All the plates in one exposure (each plate’s salt lightens the same picture), or side by side.',
    picture: 'One exposure layers them; side by side shows which part drew which figure.',
  },

  // --- Plate: the plate itself ---
  model: {
    title: 'Model',
    kind: 'physics',
    what: 'The real plate: a thin plate with free edges (Kirchhoff), its modes solved, driven at one point from below. Textbook: the cos·cos formula most web toys use, which is a drum skin’s.',
    picture: 'Textbook draws straight, ruled lines and has no idea which note makes which figure. It’s here only to compare.',
  },
  shape: {
    title: 'Shape',
    kind: 'real',
    what: 'A square plate or a disc.',
    picture: 'A disc driven at its centre can only draw rings; off-centre it draws spokes and curls.',
  },
  material: {
    title: 'Material',
    kind: 'real',
    what: 'Stiffness and density set where the resonances fall; each material rings for its own time (Q).',
    picture: 'Brass packs the figures closer together than steel and rings warmer; glass rings softly.',
  },
  sizeCm: {
    title: 'Size',
    kind: 'real',
    what: 'The plate’s side (a disc’s diameter).',
    picture: 'Bigger: the figures sit closer together in pitch, so more notes land on one, and every note draws more lines.',
    short: 'Bigger: more figures, more lines per note.',
  },
  thicknessMm: {
    title: 'Thickness',
    kind: 'real',
    what: 'The plate’s thickness.',
    picture: 'Thinner works like bigger: denser figures, more lines per note. Thicker: fewer, bolder figures, further apart.',
    short: 'Thinner: denser figures. Thicker: bolder, fewer.',
  },
  q: {
    title: 'Ring',
    kind: 'real',
    what: 'How long the plate rings after it’s struck (its Q). The notch marks the material’s own.',
    picture: 'Lower: each resonance is wider, so more notes catch one, but neighbours blend into softer lines. Higher: crisp lines, but a note has to land exactly.',
    short: 'Lower: more notes catch a figure, softer. Higher: crisp, exacting.',
  },
  drive: {
    title: 'Driven at',
    kind: 'real',
    what: 'Where the shaker meets the plate.',
    picture: 'At the centre only the symmetric figures appear, about one in eight: mandalas. Off it, the plate shows its other figures too, many more of them, flowing and less regular.',
    short: 'Centre: mandalas. Off it: many more figures, less regular.',
  },
  driver: {
    title: 'Driven by',
    kind: 'real',
    what: 'A shaker holds the drive point to the signal; a wave driver is a speaker coil with its own mass and spring; a force pushes without holding.',
    picture: 'Subtle: which resonances come out strongest, and how big the still spot around the drive point is.',
  },

  // --- Sand: what's on the plate ---
  medium: {
    title: 'Grains',
    kind: 'real',
    what: 'What’s sprinkled on the plate. Salt: clear cubes, white, with flat faces that glint. Sand: rounded quartz, frosted by the sea, tan grains among pale ones, like a dry beach. Both hop, drift and pile the same way here (the dials below), so only the look changes.',
    picture: 'White lines on the black plate, or pale sand ones: the sand is softer, its glints duller and broader.',
    short: 'White salt, or sand on the black plate.',
  },
  threshold: {
    title: 'Hops above',
    kind: 'real',
    what: 'A grain leaves the plate when the plate drops away faster than gravity: 1 g, the notch. Fine powders creep a little below it, on the air.',
    picture: 'Lower: more of the plate moves the salt, so the lines are thinner. Higher: wide still bands.',
  },
  hop: {
    title: 'Bounce',
    kind: 'real',
    what: 'How far a grain flies on each hop.',
    picture: 'Bigger: figures gather faster but the lines are fuzzier. Smaller: slow and crisp.',
  },
  drift: {
    title: 'Pull',
    kind: 'real',
    what: 'How strongly the shaking pushes grains toward the still lines.',
    picture: 'More: lines gather quickly and pack tight. Less: a soft haze lingers between them.',
  },
  repose: {
    title: 'Pile angle',
    kind: 'real',
    what: 'How steep a ridge of salt can heap before it slides; salt’s is about 32°.',
    picture: 'Lower: ridges slump into wide, flat lines. Higher: tall, narrow ridges that cast shadows.',
  },
  powder: {
    title: 'Powder',
    kind: 'real',
    what: 'A share of fine powder mixed in. Air currents carry it to the loudest spots, as Faraday saw with lycopodium in 1831.',
    picture: 'Soft heaps at the antinodes, between the salt’s lines: the figure’s negative.',
  },
  beatThrow: {
    title: 'Taps on beats',
    kind: 'gear',
    what: 'A tap on the plate at every beat throws the salt up.',
    picture: 'The figure re-forms on each beat, so you can see the rhythm. Too much and nothing settles.',
  },

  // --- Camera ---
  shutter: {
    title: 'Shutter',
    kind: 'photo',
    what: 'Live: what the plate does now. Per beat: a still, held until the next beat. Long: one long exposure.',
    picture: 'Long turns a walk or a melody into one intricate picture: the salt’s paths add up.',
  },
  exposureS: {
    title: 'Exposure',
    kind: 'photo',
    what: 'How long a long exposure lasts.',
    picture: 'Longer: more of the sound in one image, smoother and denser. Shorter: closer to live.',
  },
  ev: {
    title: 'Brightness',
    kind: 'view',
    what: 'The camera’s exposure, in stops.',
    picture: 'Only how bright the photo is.',
  },
  clarity: {
    title: 'Noise cap',
    kind: 'photo',
    what: 'While the sound changes faster than salt can follow, the plate is mostly salt on its way somewhere: hopping, or lying spread no thicker than it was sprinkled. The cap fades that from the photo (and most of the salt in flight), so only what has gathered into lines shows. The grains still move as they would; only the photo leaves some out, and the honesty line says so.',
    picture: 'Off: every grain, haze and all. Around 60: the haze goes, lines that are forming come in as they gather. Full: only well-drawn lines.',
  },
  moveLight: {
    title: 'Moving salt',
    kind: 'photo',
    what: 'How bright the salt is while it hops, against the salt lying still; where the salt keeps hopping, the grains that touch down between hops are dimmed with it. A camera with a slower shutter does something like this (a grain that moves during the exposure smears into a faint streak, one lying still stays sharp), but here it’s a dimmer, not a blur, so it’s marked as bending the picture.',
    picture: 'Lower: the dancing salt becomes a soft shimmer and the lines it settles into shine, brightening as they form, so a busy sound reads less like noise. Full: every grain as bright as the rest.',
    short: 'Dims the dancing salt, so the settled lines shine.',
  },
  speed: {
    title: 'Sand speed',
    kind: 'physics',
    what: 'Salt that settles this many times faster than real. The one control here that bends the physics; the honesty line says so.',
    picture: 'Figures form in a fraction of the time, so fast music can draw. The salt’s motion looks less like salt.',
  },

  // --- the dock ---
  photograph: {
    title: 'Photograph',
    kind: 'photo',
    what: 'A photograph of the figure, into the Gallery (P, even with the panels hidden). It’s developed first, on a copy of the sand: each plate keeps ringing its loudest shape of this moment until the loose salt and the salt in the air have settled onto its lines, and the salt that already lay in a line stays where it is. So the haze turns into the figure it was becoming, instead of being rubbed out. The plate’s face fills the picture, and it’s kept as salt and as sand, and ready to print.',
    picture: 'The stage’s sand isn’t touched; the Gallery gets the developed figure, 2048 px a side. It’s a liberty of the picture: a real plate would need those few seconds held on one note.',
  },
  source: {
    title: 'Sound',
    kind: 'gear',
    what: 'What plays into the rig: the mic (your voice, or whatever the room plays) or a sound file of yours. Play and pause (space) go on with the file, or else the mic.',
  },
  hear: {
    title: 'Hear',
    kind: 'view',
    what: 'What the speakers play: nothing; your sound; what the plate hears, after the rig; or the plate ringing (a driven plate with a pickup is a plate reverb, so it’s also an ear test of the physics). With the mic, use headphones.',
    picture: 'Only what you hear; the picture is the same.',
  },
}
