# Round 2: compose a 17-second snippet for "May to December": MINIMAL AND POWERFUL

## Why there's a round 2
Round 1 was three snippets: Drive (a pop band on piano, pizz and drums), Anthem (an orchestra with pizz and marimba
ostinati) and Clockwork (marimba, harp, glock and a music box in 7/16). Each was about 500 events in 17 s, roughly 30
notes a second. The owner rejected all three, in his words: **"all the music is too silly and shit. I want it to be
minimal and powerful instead."** Busy plucked ostinati, mallets, glock, harp, cute woodwind figures and a stab on
every cut read as silly. Don't do any of that. (Round 1's files are in /tmp/reel-music/round1/. Read them only to see
how the API is used, never for musical ideas.)

The film is a product designer's eight months at Wealthsimple (a fintech), cut like a premium launch ad: 41.5 s,
1920×1080, 30 fps, posted publicly this week. The music must be **original, minimal, powerful, confident and
inspirational**, and **locked to the picture**. It should make the work feel serious and impressive, the way a great
product film's score does: few elements, each one heavy and deliberate. Three composers each write ONE snippet in a
distinct direction (yours is at the end). The owner picks one, and only then is a full track written.

## What minimal and powerful means here (hard rules)
- **Few parts.** At most **3 parts sounding at once before 14.40**, and at most 6 from 14.40. A part is one musical
  line: a piano pulse in octaves is one part, a sustained string chord is one part, a drum groove is one part.
- **Few events.** Aim for **≤ 180 events in the whole 17 s** (round 1 had 500), and ≤ 8 a second anywhere except a
  drum or timpani roll into a hit. Count them and report the count per section.
- **Nothing faster than eighths**, except: closed hats (if your direction has drums), and one roll (timpani, snare or
  cymbal swell) leading into a structural hit.
- **Banned:** pizzicato of any kind (violin-pizz, cello-pizz, bass-pizz), marimba, glock, harp, triangles, log drum,
  music box, flute/clarinet/oboe/bassoon figures, solo-violin melodies, trills, grace notes, arpeggio noodling,
  "cheeky" answers, call-and-response gimmicks, and anything that sounds like a toy or a jingle.
- **Weight lives low:** cellos and basses, low piano octaves, low brass (trombone, tuba, low horns), timpani, the
  concert bass drum (`drum-3/5/7`), the gong, the kick. Open fifths, octaves and unisons, rather than thick, busy
  voicings.
- **Slow harmony:** a handful of chords, changing at most once per one or two shots until the build (11.80). Minor or
  modal colour (Aeolian or Dorian) that turns resolute. A lift into major at 14.40 is optional, but no sugar.
- **Space is part of it:** the open is nearly empty. Leave a breath (a cut-off, 0.15–0.4 s of almost nothing, or only
  a swell rising) right before 14.40, so the landing hits.
- **Dynamics carry the arc,** not more notes: the same few parts get louder, lower and wider.

## What's on screen, 0–17 s (all times film seconds; /tmp/reel-music/times.json has every cue)
- **0–3.4, the open:** a white page with two quiet centred lines of type, "Eight months at Wealthsimple." at 0.30
  and "Designing and building the details." at 1.90. It's calm and expectant.
- **3.40, a hard cut to the montage** (the music's real entrance): 14 match-cut shots of one iPhone in one place, each
  a different interaction he designed.
  - Cuts: **3.40 4.35 5.25 6.10 6.90 7.70 8.65 9.55 10.40 11.80 12.35 12.85 13.30 13.75**, then **14.40**.
  - Gaps: 0.95 0.90 0.85 0.80 0.80 0.95 0.90 0.85, then 1.40 (one long shot), then 0.55 0.50 0.45 0.45 0.65. The last
    five accelerate into 14.40: the build.
  - Captions: "Swipe actions." 7.82–9.54 and "4× faster to an order." 9.63–11.79.
  - The effects track plays quiet fingertip sounds on each shot's touch: taps at 3.85, 5.43 and 11.80, a press at 4.70
    and 7.90, swipes at 6.31, 8.72, 9.67, 10.20 and 11.20. Leave their 2–6 kHz room. Minimal music does this
    naturally.
- **14.40, the landing:** the montage's last phone cuts to the Mint design system's mark on dark, which flips to paper
  at 14.70. "Worked on Mint, the design system." runs 14.85–16.90. The mark gathers into the "Mint DS" lockup at
  **16.30**, and the camera pushes into the cut at **16.90** to the first component.
  - **14.40 is the biggest moment.** 16.30 is a second lift. 16.90 ends the snippet: land it on one clean hit or a
    held downbeat that rings out, gone by about 17.4.

## Sync: locked, not busy
- **The pulse is the sync.** Use a tempo map (`grid()` in src/film/music/write.ts pins chosen beats to film times;
  each stretch between pins plays at its own steady tempo) so that **every cut 3.40 … 14.40 falls exactly on a beat
  or an eighth of your pulse.** Something in the music starts within ±10 ms of each cut: the pulse's note, a bass note,
  a chord change or a drum. Not a separate stab per cut.
- Keep tempo changes musical: gradual and a few percent, or a deliberate push into the accelerating cuts as the build.
- The accelerating cuts (11.80–13.75) may each get one low, heavy hit (a unison, timpani, a kick); that's the build.
- 3.40, 14.40, 16.30 and 16.90 are structural and must be unmistakable.

## Your tools
- Write ONE file: `src/film/music/tracks/<your key>.ts` in
  /Users/david.theophine/conductor/workspaces/personal-projects/london/internship-reel/keyframes. A stub is there;
  keep its export name, key and name, and set `mood` to one plain line. Don't edit any other project file. If you need
  an engine feature, say so in your report.
- Read these first; they're short:
  - `src/film/music/tracks.ts`: the Track type.
  - `src/film/music/engine.ts`: the events (`MusicEvent`: at, inst+note+vel+dur, or key; pan, send, bus, lp/hp,
    attack, release, env, cents, db, layer, rr).
  - `src/film/music/write.ts`: the helpers (grid, up, noteOf, midi).
- `span: [0, 17]`. The music is levelled automatically to −15 LUFS over the span, so write dynamics with velocity
  (and `db`), not absolute level.
- `sections`: 3–5 clips for the rig's Music lane, each `{ id: "m-<key>-<name>", from, to, label, detail }`. The label
  is short; the detail is one plain line.
- `buses`: the stems you use, as `[bus, label]`. Short plain labels like "Piano", "Low strings", "Brass", "Drums".
- **Instruments:** /tmp/reel-music/INSTRUMENTS.md (recorded notes, layers, release, defaults). All are real CC0
  recordings. Keep every note within ~3 semitones of a recorded note.
  - Strings can be short and heavy: give a sustained note a short `dur` with `attack: 0.005`.
  - Sounds without a note (by key): `drum-3/5/7` (concert bass drum, soft→loud), `swell` / `swell-short` (a suspended
    cymbal rolled to a peak that lands on `at`), `bowed` (a bowed cymbal), `gong`.
- **Drum kit** (CC0 one-shots, bus `drums`, play each at note "C4"):
  - kick, snare, rim (cross-stick), rimshot, clap, claps (a few people), snap, hatc, hato (semi-open), hatp (pedal),
    shaker, ride (bell, rings 3.5 s).
  - kick, snare, the hats, shaker and ride have a soft take (vel < 0.6) and a hard one.
  - At vel 0.85, kick and snare peak a few dB over a forte piano note.
- No synthesizers, no samples of existing songs, no loops.

## Render and check (you can't listen, so measure)
- From the project folder, run `node scripts/music-render.mjs --track <key> --to 17 --sfx` (about 3–10 s). It writes
  `/tmp/reel-music/render/<key>/mix.wav`, a WAV per stem and report.txt. Run it after every change.
- Two measuring tools are ready:
  - `python3 -I /tmp/reel-music/tools/review.py /tmp/reel-music/render/<key> /tmp/reel-music/times.json 17`: an
    onset at every cut (the strongest within ±50 ms; the detector reads about 15 ms early), plus loudness per 0.5 s
    and the low-end share.
  - `python3 -I /tmp/reel-music/tools/lows.py /tmp/reel-music/render/<key> <from> <to>`: which stem owns the low end.
- Put your own scripts in /tmp/reel-music/<key>/tools/. For Python use `python3 -I`, with numpy via
  `import sys; sys.path.append("/Users/david.theophine/Library/Python/3.9/lib/python/site-packages")`. ffmpeg is at
  /opt/homebrew/bin/ffmpeg.
- **What to check:**
  - **Sync:** an onset within ±10 ms at every cut.
  - **Arc:** near-silent open, a hard entrance at 3.4, a build, the breath, then 14.4 the loudest.
  - **Low end:** one owner per moment, no mud.
  - **Limiter:** ≤ 2 dB.
  - **Event count:** ≤ 180 in total.
  - **Parts sounding at once:** ≤ 3 before 14.40.
- **Keep it quick:** at most 3 passes of render, measure and revise. Minimal music needs fewer notes to get right.

## Craft bar
- One idea, stated with conviction: a motif of 2–5 notes, or a single repeated figure that grows. It should feel
  inevitable, not decorated.
- Voice leading a real arranger would write; ranges a real player would play.
- It should sound produced:
  - velocities vary a little (±0.05) inside a part;
  - hits stay exact;
  - panning places the ensemble;
  - sends give it a hall;
  - the low end has one owner.
- Original: no quoting known songs or famous film themes. Premium and restrained: no trailer clichés (no "braaam",
  no constant ticking clock), no corporate pop.

## Report back (≤ 300 words)
- Your key, the tempo map, the harmony and the idea, in a few lines.
- How 3.40, the build, the breath, 14.40, 16.30 and 16.90 land.
- Your measurements: sync summary, loudness arc, limiter, event count per section, maximum parts at once before 14.40.
- Anything you'd want from the engine.
- Anything you're unsure of.
