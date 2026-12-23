# Compose a 17-second snippet for "May to December" — a product designer's showreel

The film: 41.5 s, 1920×1080, 30 fps. A product designer's eight months at Wealthsimple (a fintech), cut like a premium
launch ad. It's posted publicly this week. The owner wants music that is **original, upbeat, fairly fast-paced and
inspirational** ("really show how I am impressive here and how my work is actually great"), **synced to the picture a
lot**, so the film feels cohesive. Three composers each write ONE snippet in a distinct mood. The owner listens to all three,
picks a direction, and only then is a full track written. So this snippet must sell its mood, land every hit, and
sound like a finished, produced record. It must not sound like a sketch.

## What's on screen, 0 – 17 s (all times film seconds; read /tmp/reel-music/times.json for every cue)
- **0 – 3.4, the open:** a white page with two quiet centred lines of type. "Eight months at Wealthsimple." comes in at 0.30
  and "Designing and building the details." at 1.90. It feels calm, expectant and confident, like the moment before something starts.
- **3.40, hard cut to the montage** (the music's real entrance). This is 14 match-cut shots of one iPhone in one place,
  each a different interaction he designed. Cuts at **3.40 4.35 5.25 6.10 6.90 7.70 8.65 9.55 10.40 11.80 12.35 12.85 13.30
  13.75**, then **14.40**. Captions: "Swipe actions." 7.82–9.54; "4× faster to an order." 9.63–11.79. Each shot has its
  own touch (a finger tap at 3.85, a press at 4.70, a tap at 5.43, swipes at 6.31, 8.72, 9.67, 10.20, 11.20, a press at
  7.90, a tap at 11.80). The effects track plays those touches as quiet fingertip sounds; leave them room. The cuts gaps
  are 0.95 0.90 0.85 0.80 0.80 0.95 0.90 0.85 | 1.40 (one long shot, the "swipe up to sell") | 0.55 0.50 0.45 0.45 0.65.
  The last five cuts **accelerate** into 14.40: a build.
- **14.40, the landing:** the montage's last phone cuts to the Mint design system's mark on dark, then flips to paper at
  14.70. "Worked on Mint, the design system." 14.85–16.90. The mark gathers into the "Mint DS" lockup at **16.30**, the
  camera pushing into the cut at **16.90** (to the first component). **14.40 is the biggest moment of the snippet.**
  16.30 is a second lift, and 16.90 is the snippet's end. Land it with a button, or a downbeat that rings out briefly (fading by ~17.4).

## Sync (the owner's main ask)
- **Every cut 3.40 … 14.40 is heard:** a note, a chord change, a stab, a drum hit, a figure starting. Some event in the music
  starts within ±10 ms of it. Not every cut needs the whole band, but the ear should feel the picture is cut to the music.
- No constant tempo fits the cuts (they drift up to 70 ms against any grid). Use a **tempo map**: `grid()` in
  src/film/music/write.ts pins chosen beats to film times, and each stretch between pins plays at its own steady tempo.
  Pin the cuts to beats (e.g. each ~0.9 s shot = 2 beats, the 1.40 shot = 3, the fast ones = 1 each), and keep the tempo
  changes musical: gradual, a few %, or deliberate (a push into the accelerating cuts reads as a build). Alternatively,
  keep a steady tempo and land the cuts as syncopations or stabs, if your style suits it. It's your call, but the cuts must land.
- 3.40 (the entrance), 14.40 (the landing), 16.30 and 16.90 are structural and must be unmistakable.

## Your tools
- Write ONE file: `src/film/music/tracks/<your key>.ts` in /Users/david.theophine/conductor/workspaces/personal-projects/london/internship-reel/keyframes
  (a stub is there; keep its export name, key and name). Don't edit any other file in the project. If you need an engine
  feature, say so in your final report instead. The Track type is in `src/film/music/tracks.ts`, the events
  (`MusicEvent`: at, inst+note+vel+dur, or key; pan, send, bus, lp/hp, attack, release, env, cents, db, layer, rr) in
  `src/film/music/engine.ts`, and the helpers (grid, up, noteOf, midi) in `src/film/music/write.ts`. Read those three
  first; they're short.
- `span: [0, 17]`. The music is levelled automatically to −15 LUFS over the span, so write its dynamics with velocity
  (and `db`), not absolute level.
- `sections`: 3–6 clips for the rig's Music lane, each `{ id: "m-<key>-<name>", from, to, label, detail }`. The label is short
  ("Intro", "Groove", "Lift", "Landing", "Lockup"), the detail one plain line on what the music does there.
- `buses`: the stems your events use, as `[bus, label]` (the instruments' default buses are in the table: piano,
  strings, perc, winds, brass, harp, solo; drums will be `drums`). You may set `bus` per event to split a stem.
- The instruments: /tmp/reel-music/INSTRUMENTS.md (recorded notes, layers, release, defaults). All are real CC0
  recordings (VS Chamber Orchestra CE): an upright piano, string sections (sustained, tremolo, and pizzicato for violins,
  cellos, basses), a solo violin, harp, marimba, glockenspiel, flute, oboe, clarinet, bassoon, horn, trumpet (harmon-muted),
  trombone, tuba, timpani (+ rolls), a log drum, triangles, a concert bass drum, a suspended cymbal swell and a gong.
- **A drum kit is being sourced right now** (CC0 one-shots), as instruments `kick`, `snare`, `rim`, `clap`, `snap`,
  `hatc` (closed hat), `hato` (open hat) and `shaker`, each played with `note: "C4"` (as recorded; another note pitches
  it), `vel` picking soft/hard, takes alternating by themselves, on the bus `drums`. You can write those parts now: until the files
  arrive the engine skips them and the render report lists them as "NOT RECORDED YET". You'll be told when they're in; then
  re-render.
- **No synthesizers, no samples of existing songs, no loops.** Every sound is a recorded instrument played by your notes.

## Render and check (you can't listen, so measure)
- `node scripts/music-render.mjs --track <key> --to 17 --sfx` (from the project folder) takes about 3–10 s. It writes
  `/tmp/reel-music/render/<key>/mix.wav`, a WAV per stem (`music-<bus>.wav`, `touch.wav` for the effects) and report.txt
  (levels, true peak, limiter). Run it after every change.
- Check with ffmpeg (/opt/homebrew/bin/ffmpeg: ebur128, astats, showspectrumpic) and Python
  (`python3 -I`, numpy via `import sys; sys.path.append("/Users/david.theophine/Library/Python/3.9/lib/python/site-packages")`).
  Put scripts in /tmp/reel-music/<key>/tools/.
  - **Sync:** an onset at every cut, ±10 ms, read from the stems.
  - **Arc:** short-term loudness over time (quiet open, entrance at 3.4, build, the biggest at 14.4).
  - **Balance:** no bass mud (energy under 120 Hz controlled), no harshness, and the touch effects not masked. Keep the band
    around their 2–6 kHz clicks from being a wall at the same moments.
  - **Peaks:** the limiter should take ≤ 2 dB; if it takes more, a part is too spiky.
- Sanity: every note inside its instrument's recorded range (INSTRUMENTS.md), no impossible parts (a tuba playing 16ths at
  the top of its range, a horn in fast runs), and voice leading a real arranger would write.

## Craft bar
- Write a **real song**: a memorable motif (4–8 notes) stated, varied and landed on 14.40; a chord progression with
  voice leading and inversions (not just I–V–vi–IV in root position); a groove; and an arc of layers entering (every 2–4 s
  something new) so 3.4 → 14.4 keeps rising.
- It's original: no quoting known songs, no famous film motifs.
- It sounds produced: velocity varies (humanise ±0.08), a little push/pull off the grid where it's not a hit (±5 ms;
  hits stay exact), parts that breathe, panning that places the ensemble, sends that give it a room, and a low end with one owner.
- It's premium and restrained: tasteful, not cheesy, not "epic trailer" cliché, not corporate-ukulele.

## Report back (≤ 350 words)
Your track's key, tempo map, harmony and motif in a few lines; how each structural moment lands; your measurements
(sync table summary, loudness arc, limiter); anything you'd want from the engine; and anything you're unsure of.
