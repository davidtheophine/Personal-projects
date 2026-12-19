# Cymatics: notes for agents

A browser prototype that simulates Chladni plates (cymatics) faithfully and lets David explore how
to show them. One Vite app in `lab/`: two labs built on the workbench exploration-lab shell, the
Wall, the Gallery and the Writer:

- the **Pattern Rig** (`lab/rig.html`): how sound becomes a figure, shown in salt or in one of
  David's looks (the Look unit);
- the **Look Lab** (`lab/index.html`): how a figure is shown, grain by grain (below), where the
  looks are explored;
- the **Wall** (`lab/wall.html`, the rig's Patterns | Wall switch): the figure across the whole
  screen, as one plate, an endless sheet or a print of tiles, with what's on the plate (salt,
  mercury, water, caustics);
- the **Gallery** (`lab/gallery.html`): the photographs taken in the rig, as prints;
- the **Writer** (`lab/writer.html`): a turntable that prints the figures into a record's strand,
  frame by frame, as a sound plays, the records floating in a row over it, to play back and delete
  (below).

The plan is `~/.claude/plans/system-instruction-you-are-working-tender-lake.md`. Its frame: **the
plate never lies; the rig chooses what it hears.** The plate and sand physics stay faithful. Every
liberty that makes figures more interesting is a piece of (buildable) gear in the signal chain:

- input gain, compressor and EQ;
- snap or fold the pitch;
- replay as plate notes;
- split into several plates;
- the camera's exposure.

Each one is shown live ("The plate hears: …") and can be heard. Only "Sand speed" and the
"Textbook" cos·cos model are physics liberties, and they're marked. The "Noise cap"
(`design.clarity`) bends only the picture, and is marked as that ("bends the picture",
`pictureLiberties`).

## Rules

- **David's files.** `lab/data/**` (saved looks and patterns, lab state) are his work. Read them;
  never write them by hand. Test with `?scratch` (it uses `.lab/**/scratch/`) and look with
  `?readonly`. The lab only reads its inbox (`.lab/**/inbox.json`), which is Claude's to write.
- **Taste:** read `~/.claude/skills/my-taste/SKILL.md`. In short:
  - no pools of light, radial glows or vignettes;
  - no orange anywhere (UI, inks, focus); the Schematic is blue ↔ white ↔ crimson;
  - no grey uppercase tracked labels;
  - no words cut off.
- **Precision:** every shader is GLSL ES 3.00 with `highp` float, int and sampler. Apple GPUs run
  `mediump` as fp16. Hash with integer PCG, never `fract(sin())`.
- **Never reverse `smoothstep` edges** (`smoothstep(b, a, x)` with b > a). It's undefined in GLSL,
  and iPhone GPUs return garbage. Use `1.0 - smoothstep(a, b, x)`.
- **Determinism:** every random draw is seeded (PCG on the grain index, frame and seed). A
  recording, a pattern and a seed must always give the same image; the website idea depends on it.
- **Public repo:**
  - no audio clips, recordings or third-party assets get committed (`lab/clips/` is gitignored);
  - the lockfile's `resolved` URLs are rewritten from the internal mirror to
    `https://registry.npmjs.org/` before any commit;
  - nothing is committed until David asks.
- **Servers:** headless checks start and stop their own server on a spare port (and Puppeteer's
  headless default `--mute-audio` keeps them silent). David usually runs `cd cymatics/lab && npm run
  dev` himself. When he asks Claude to (2026-12-08), start it detached,
  `(nohup npm run dev > /tmp/cymatics-dev.log 2>&1 &)`, and give him the URL from the log (5190 is
  often another lab's, so it lands on 5191). Localhost URLs in messages are fine (David,
  2026-12-07: "You can always put localhost in messages").
- **Headless Chrome on the Mac GPU:** `headless: 'new'`,
  `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, and a dedicated `userDataDir` under
  `/tmp`. Wait real time, not virtual time. Use `captureBeyondViewport: false`.

## The contract between physics and rendering

**Coordinates:**
- A square plate is ξ = (x, y) ∈ [−½, ½]² in plate units, with the side length *a* in metres.
  Texture uv = ξ + ½.
- A circle uses the same square, with radius ½.

**A plate's basis** (`engine/plate.js` → `render/Field.js`), for square plates and the textbook
model:

```
{ kind: 'square' | 'textbook', N, S: 512,
  basis:  Float32Array(N*S)   basis[b*S + j]  = φ_b(ξ_j),  ξ_j = −½ + (j + ½)/S
  dbasis: Float32Array(N*S)   dbasis[b*S + j] = dφ_b/dξ (per plate unit) }
```

**What a plate is doing, per frame:**

```
{ K, N, shapes: Float32Array(K*N*N) }   W_k[a*N + b]
```

- Each shape is u_k(x, y) = Σ_ab W_k[a][b] φ_a(x) φ_b(y), in units of g, an acceleration amplitude.
- **V = Σ_k u_k²** is the mean-square acceleration in g², so the peak Γ ≈ √(2V). Grains hop where
  Γ > 1.
- Shapes 0 and 1 are the dominant pair. At strobe phase φ the plate's instantaneous acceleration
  is u(φ) = √2 (u₀ cos φ + u₁ sin φ). The Schematic shows that.

**The field texture** (one per plate, F×F, float): R = V, G = ∂V/∂x, B = ∂V/∂y,
A = Σ_k |∇u_k|². The plate means come from the Field's own reduction (`field.textures.stats`,
`field.readStats()`), not a mip: the signed gradients average to about zero in a mip. Line spacing
comes from k_eff² = mean(A) / mean(R).

**The grain state** (two float textures, ping-ponged together through MRT):
- `pos = (x, y, hop, id)`, with id = plate + 16·species (species 0 = sand, 1 = powder);
- `vel = (vx, vy, vz, seed)`.

Each plate's grains are a contiguous range of texels.

**The splat atlas** (`grains.textures.density` and `.trail`, half float): one T×T tile per plate,
T = the splat size for one plate and half of it for two or more, so the cost stays flat. R =
resting sand, G = moving sand, B = powder, A = a seed sum for glints. Address it with
`SPLAT_LAYOUT` (`render/shaders/grains.glsl.js`).

**Drive level and line width:** with the 1 g threshold, louder means thinner lines. Around a peak
Γ of 3 the quiet zone is wide and figures look fuzzy; a peak Γ in the tens gives textbook-thin
lines. The rig's "plate g" is the rms over the plate: 4 g rms is a peak Γ of roughly 15–25.

**Legibility** (`grains.measure()`): the share of the sand that has gathered (above 1.5× the
plate's mean), times the share of that gathered area whose edges run one way (lines, not dots,
crossings or haze), by area so a heavy pile where lines meet the edge doesn't outweigh the lines.
An even sprinkle is 0, clean rings and arcs about 0.9, a ring of dashes about 0.45, a figure
mid-change about 0.1.

## The Pattern Rig's dock and shell (`lab/src/patterns/`, `lab/src/lab/`)

David trimmed these on 2026-12-06. The minimal-controls rule reaches the rig too: docks and rows
hold what he uses, and depth stays in the unit panels.

- **The sound:** Mic and File… only (`RigStage.jsx` Transport).
  - The test signals (Voice, Chord, Drums, Sweep, Tone) stay in code for the checks
    (`session.play('signal', name)`, shot.mjs `play:voice`).
  - The Voice & room unit that shapes those test sounds (and nothing else: never the mic or a
    file) is off the controls too (David, 2026-12-07, once he knew). `VOICE_ASPECT` in
    `adapter.jsx` brings it back.
  - The session still synthesises a hidden Voice clip at the start, as the thumbnails' moment.
    `session.shownClip()` keeps it out of the timeline and the clock.
- **Play/pause (space):** resumes a file where it was, otherwise starts the mic
  (`session.toggle()`). It never falls back to the hidden clip.
- **Bluetooth headphones** (David listens on Sony WH-1000XM5s; checked 2026-12-08):
  - the Mic is the Mac's own microphone (getUserMedia, the default input, all processing off), so
    it hears the room: music playing on the Mac into headphones never reaches it;
  - a file plays through the graph, and the picture runs ahead of the ear by the output's delay.
    Chrome reports `outputLatency` 0.216 s on the XM5s (`baseLatency` 0.006). Nothing compensates
    yet: `AudioIn` times a file from `ctx.currentTime`. Measure with an AudioContext in headless
    Chrome launched with `ignoreDefaultArgs: ['--mute-audio']` (silence only).
- **No Hear menu** (David, 2026-12-07: "a useless control"). A file plays out loud as itself, the
  mic never (it would feed back): `AudioIn.hear` defaults to `'you'`, and `setHear` still takes the
  rest for the checks.
- **The timeline has two drawings, Score (the default) and Ribbon, in four looks: Chart (the
  default), Edge, Silk and Grain**, switched by the words in its top-right corner (`tlMode`,
  localStorage `cym.timeline`, `window.__timeline.set('ribbon')`; `tlLook`, `cym.timelineLook2`,
  a new key so Chart showed once over an earlier pick, `window.__timeline.setLook('silk')`).
  **The Chart** (David, 2026-12-07: "sharper and more like the charts here… like a technical
  drawing", with "horizontal guidelines in the back" and "white vertical lines to mark the key
  points in the tune"; his references: a line chart with a solid and a dashed series and a ringed
  focus point, a stock chart's thin white line on a dot grid; `LOOKS.chart`, `chartColumn`):
  - lines only, no light: the tune is one line along the band's middle, white where the tracker
    hears a pitch, a thinner grey where it doesn't (it holds its height), dotted in a silence. The
    band is flat (cup 0) and drawn as its two edges, the near one solid and the far one dashed (the
    hidden-line convention), so each twist is an X through the tune. Dashes follow each line's
    length (`this.arc`, `dashRun`), unbroken from column to column;
  - its grid (`drawChartGrid`, the overlay, behind the strip): a hairline at each C, named in a
    26 px margin at the left (`AXIS_W`, `plotX0()`: the plot and a click's time start after it), F#
    dotted between, traced along the window each strip column was drawn on (`strip.los/his`,
    `pitchY`); upright hairlines every second (`gridStep`: fewer on a long file, ≥ 40 px apart).
    The Ribbon has no pitch axis: a dashed middle line, no margin;
  - **the mic's window is fixed in the Chart** (`chartWindow`: the voice in view's clipRange, ends
    on whole semitones), re-ranged only when the voice leaves it or it's an octave too wide (at most
    every 0.6 s), and the ring is redrawn on the new one, so the note lines stay straight. The other
    looks still follow the voice (τ 4 s);
  - key points (`drawKeyPoint`): each held note that gets a name has a ring on the tune where it
    starts (`strip.ycs`) and a white hairline from it down through the plates' rows, fading; the
    name sits just right of it, over the crest, or under the band where the corner's switches hold
    the top. At least 44 px between key points; the unplayed part of a file at 0.62.
  **The sharp looks** (David, 2026-12-07: the grains "look very smudgy… let's try a sharper look",
  with references of translucent ribbons, "sharp edges and tasteful gradients that fade away";
  `LOOKS` in grainWave.js): the band is a sheet of 96 strands across plus its two rims, each strand a
  run through every device column from its height at the column's left edge to its right edge,
  added in floats and toned 1 − e^−v into the strip's ImageData. A column is drawn once the next
  column's shape is known (one column late; the newest is blank), so a clip and the mic's ring tile
  with no seams. The band is cupped across (`cup`), so a twist folds it into a crease instead of
  pinching it; the face is lit from its near edge and fades into the dark (`fade`, longer for a
  harmonic-rich sound), and its light gathers where it last turned (`strike`, τ 0.5 s). Edge: crisp
  1.3 px rims, a short fade. Silk: softer, rounder folds, both rims. The plates' rows are hairlines
  in these looks. A quick look harness outside the repo: `/tmp/cym-sharp/harness.mjs <look> <mode>`
  renders a synthetic phrase through a stub canvas (12 ms a strip), `topng.py` makes the PNG.
  David, 2026-12-07: the ribbon "looks super repetitive"; its waves were a clock, not the sound.
  **The Score** (`scoreColumn` in grainWave.js, `strip.mode = 'score'`) reads every shape off the
  sound:
  - **height is the tune.** The band's middle rides log pitch (a median of three); a file on its own
    10th–90th centile ±2 semitones (at least 18, `clipRange`), the mic on an 18-semitone window
    whose centre follows the voice (τ 4 s). It holds where a sound has no pitch;
  - **thickness is the loudness**, with the mic's gain slowed to τ 20 s, floored at 0.5;
  - **it twists at onsets** (the beats, a new note held ≥ 60 ms, a sound out of a quiet; ≥ 0.2 s
    apart, `TWIST_GAP`): half a turn in 0.28 s, so it passes edge-on (a crease) and lies face-on
    while a note holds, swaying ±0.3 rad over 2.6 s. An onset mid-twist carries the turn on from
    where it is (`st.from`), so busy music keeps it turning (0.16 s twists read as a jagged comb
    on drums);
  - **the plates' rows** under it (`drawPlateRows`, one per plate, the first at the bottom): grains
    where that plate's rms is over 0.1 g, as bright as its figure's readability against the best in
    view, cubed. They come from `lanes.plateG` / `plateLeg` (session.tick, view.measure's
    `legibilityPlates`), so a clip's fill in as it plays. Absolute legibility doesn't transfer
    between presets (the default 0.3–0.75, Lace 0.07–0.2), hence relative;
  - a speech test for the mic: `say -o /tmp/cym-wav/speech.wav --data-format=LEI16@48000 "…"`.
  **The Ribbon** is the earlier drawing, below.
- **The Ribbon: the sound only, in grains** (`patterns/grainWave.js`, after David's stipple
  waveform references, 2026-12-07; the spectrogram before it "looks a bit like an X-ray"). It's a
  band of grains in 3D, seen from a little above, turning as it runs (his second round: "too
  faint… always showing the smaller hills"; "almost like a 3D space within those particles";
  "make each of these waves wider"):
  - **its height** is the loudness through a ^0.75 curve. On the mic it's measured against fixed
    levels (−48 to −6 dBFS), then an automatic gain lets the loudest of the last few seconds fill
    the lane (a peak decaying with τ 5 s, floored at 0.3 so a quiet room stays a wire). A file is
    measured against its own peak, 36 dB down;
  - **its waves** are long and slow, λ = 96·√(220/f) px (44–180), so an octave up is 1/√2 as
    long. The band turns once every 1.15 λ;
  - **its width** is the harmonics (a bright vowel fans it out, u keeps it slim). A grain at place
    d ∈ [−1, 1] across it sits at y = yc + d·width·cos(turn), and its nearness is
    0.5 + 0.5·d·sin(turn): near grains are bigger and brighter, far ones small and dim;
  - **what it's drawn with:** surface grains; nine threads, the harmonics 1–9, each as strong as
    its harmonic; a sparse curtain from the near edge to the middle; mist; and dust for noise
    (1 − the pitch tracker's clarity; all of an unpitched sound). Silence is a faint dotted wire;
  - **its light** is 14 steps of white (`BRIGHTS`), mostly dark, with a few sparkles. A held note
    glows, brightest as it's named;
  - **the held notes are named over their crests** (`heldNotes`: at least 0.12 s within half a
    semitone). The pitch tracker (MPM) is monophonic, so a chord gets one name or none;
  - **it's drawn column by column** into a `GrainStrip` canvas: a clip's once, the mic's as a ring
    that only gains its newest columns. It scrolls rather than boils, because the seeds are the
    column along the sound;
  - **a file:** click to go there, drag to loop a part, double-click to loop it all. The played
    part is bright, the rest at 0.55. **The mic:** its last 12 s, newest at the right;
  - the plate's lanes (Shaking, Readable, Moving), the pitch, the beats and the ruler sit behind
    `PLATE_LANES`, which is off. The session still measures them.
- **"The plate hears: …" reserves its own room** (`--hears-h`), so the plate's caption never runs
  into it. The room only grows while a pattern plays, so the plate doesn't jump.
- **Record is off** (`RECORDING` in `session.js`). It will come back as a download:
  - a take is kept as a WAV (`recordingUrl`), and never becomes the clip or plays;
  - it used to loop, which is why stopping the mic mid-take left the plate dancing to the take
    after the music had stopped.
- **No suggestions row** (`suggestions: false` in the adapter, which the shell supports). A batch
  Claude writes to the inbox still shows as that row, "from Claude", until it's hidden.
- **Copy** (C), beside Save in the shell, puts the pattern's name and every setting (JSON) on the
  clipboard, for David to paste to Claude. Read it as his "this is what I like".
- **If the salt still moves after the music stops,** the room is louder than "Silence below"
  (the noise gate, Sound, −60 dB by default). Auto then rides the room noise up to +30 dB, about
  0.3–0.8 g rms at −58 to −52 dBFS.
- **Plain words for the two controls David didn't understand** (2026-12-07):
  - the gate is labelled "Silence below", with a live line under it ("Your sound now: −48 dB,
    heard", from the snapshot's `stats.input` and `stats.gate`);
  - Split's crossover, "Split at", is one bar in numbered parts, one per plate, low to high
    (`Cuts` in `explorer/dials.jsx`). David, 2026-12-07: with four plates the old two-handle range
    "only shows the 3 segments and it's not intuitive". Each part is as wide as its share of the
    pitch (log). Dragging the groove between two parts moves that cut, and it pushes its
    neighbours along, keeping a whole tone (`CUT_GAP` 1.12) between cuts and from the bar's ends.
    After Fold the bar spans the fold band, otherwise 80 Hz–5 kHz. The line under it says what
    each plate hears (`hears(cuts, band)`), "nothing" included;
  - the cuts are `xoverLo`, `xoverHi` and, for four plates, `xoverMid` (0: half-way in pitch),
    read by `engine/crossover.js` for the rig and the twin (rig-check 4c). Two plates split
    half-way between the outer pair, and dragging their one cut keeps the pair's spread. A new
    number of plates, split, pitch or fold band keeps the cuts, unless a plate would hear nothing:
    then they're spread evenly (`fitCuts` in `adapter.jsx`);
  - under Plate notes the crossover does nothing (each plate rings a rung of its own), so it's
    hidden, and a line says why.

## Presets (`design.js PRESETS`, the top of the controls)

Five looks, plus Custom (whatever David sets). They must stay distinctly different ("sometimes I'm
not sure if I'm making a measurable difference").

**The base (2026-12-07):** they share his favourite, the template he saved: `BASE_LIVE`, snap with
Drop, three plates by band (500 and 1,600 Hz) in one exposure, a force at the centre, live shutter,
steel 24 cm, salt. He liked how it "forms a lot more patterns. It's live and seems synced to the
audio". He disliked its noise under sound, so its sand gathers quicker and scatters less: hop 0.065
and drift 0.15, and a noise cap of 0.4. On top: sand speed 1.6 (a marked liberty), so a figure forms
before the next one comes, and Moving salt at 35% (below).

**Snap and Fold, never Plate notes** (David, the evening of 2026-12-07). Four of the first five were
Plate notes, and they were "moving really slowly… don't update with the beats of the music, and
don't feel synced". Snap, Fold and Fold-then-snap hear every partial with its own loudness, so the
figures change with the harmony and the bass, and pulse with the beats.

**What he ruled out**, so don't bring them back as presets:
- long exposure;
- a figure per beat that holds too long (old Lace's 2 s holds);
- figures that aren't centred (old Flow, off-centre);
- rings (old Rings: "not a big fan… just drop it");
- side by side as the look (old Bands). He wants the plates in one exposure;
- Plate notes as the mapping: too slow, not synced.

**Why snap draws dots and fold stays crisp.** A plate ringing several notes at once rings a mixture,
and a mixture's nodal set is points, so its salt draws dots and dashes. Snap moves every partial
onto a resonance, so they all ring at full strength: the most mixed. Fold alone keeps the plate's
own selectivity (steel's Q is 800): the partial nearest a resonance rings far louder than the rest,
so one shape dominates. Fine figures (a high band, a big plate) show a mixture worst: Lace on Fold
or Fold-then-snap stayed specks at every setting tried, until each plate rang only its loudest.

**Two cures for the noise:**
- **Each plate: Its loudest** (Pitch, `pick: 'loudest'`, shown with Snap or Fold). Each plate rings
  only the loudest partial in its band: one clean shape at a time, changing whenever the loudest
  note does, still pulsing with its loudness. A liberty of the sound, in the honesty line.
  - `pitchRig.js`: `keepLoudest()` keeps the loudest per group, with 2 dB of hysteresis (`1.26×`),
    and silences the rest.
  - Split by band, the groups are the bands themselves (`bandCuts`, the split's cuts;
    `assignBands()`), with no crossover (`rigChain.js` `loudBands`).
  - The twin's `rigPartials` does the same for the thumbnails. rig-check 4b covers it.
- **Moving salt** (Camera, `moveLight`, 0.1–1; 1, off, by default). David's idea: "maybe when they
  move, they get a bit less bright, so it doesn't feel as noisy". A liberty of the picture
  (`pictureLiberties`).
  - In `sand.glsl.js` the grains in flight are dimmed by k and their glints by k².
  - Resting salt is dimmed by the same factor where the trail is mostly moving (`calm`, from
    G/(R+G) through smoothstep 0.05–0.6), so a beat reads as a soft shimmer and the lines it
    settles into shine.
  - Photographs never dim (`photo.js`, `moveLight: 1`).
  - The presets use 35%, Bands 45%: at 30% Bands went too dark on big hits.

**The five** (change and legibility on Claude's test song, below; the old Plate-notes Lace scored
2.3 and 0.14):
- **Bands** (1.7, 0.32): `BASE_LIVE` as it is, his template: snapped, every note at once, Moving
  salt 45%. The busiest.
- **Lace** (1.7, 0.19): four plates on steel 30 cm, Fold-then-snap into 1.6–3.4 kHz (±300 cents,
  Keep), each its loudest, cuts at 1,900 and 2,870 Hz, Detail 12.5. Crisp fine lace that keeps
  moving.
- **Weave** (3.4, 0.34): four plates on 27 cm, Fold into 400–1,600 Hz unsnapped, each its loudest,
  cuts at 560 and 1,140 Hz, Detail 8. It changes the most.
- **Duet** (1.4, 0.39): two plates, Fold-then-snap into 300–1,200 Hz (±60 cents, the rest
  dropped), each its loudest, cut at 600 Hz, Detail 7.
- **Bold** (1.5, 0.39): steel 30 cm × 1.2 mm in sand, Fold into 200–900 Hz, each its loudest, cuts
  at 330 and 545 Hz, Detail 4.5.

Each preset's silent bow (Motion) keeps its old Detail, so the idle look between songs stays
(glide 1.5 s, rest 1.5 s).

Details:

- **Plate notes** (a Pitch mode, still in the templates) is a three-output harmoniser
  (`engine/pitchRig.js NoteRig`).
  - Each plate sits on a neighbouring rung of the bow's ladder at Detail (`spreadRungs`), and
    crossfades over the glide.
  - "Hold each" (`noteHoldS`, 0–6 s) rests each figure after its crossfade (`restS = hold + glide`).
    Notes in between are skipped; a fresh note after silence plays at once.
  - rig-check 3b and 3c cover it.
- **Auto** may ride the amp down to −80 dB (`AUTO_DOWN`, `rigChain.js`). At −50 the old
  Plate-notes Lace shook 7–12 g against its 5.
- **Sand** (`SandShade.js` grain `sand`, Medium "Sand"; it was "golden sand" until David found it
  "too yellow", 2026-12-07) is beach sand: a mix of tan grains and pale quartz ones. Through AgX
  they light at about (196, 180, 150) and (200, 194, 176): hue 39–44°, HSL S 0.18–0.33. That's
  under the lab-check's orange rule (hue 15–45° only counts above S 0.45). To tune it, emulate AgX
  in Python first.
- **Measuring a preset** (Claude's harness, outside the repo; never commit audio):
  - the song: `/tmp/cym-wav/song.mjs` renders 8 bars at 112 bpm (Am F C G: drums, bass, plucked
    chords and the lab's sung phrase) from `src/audio/signals.js` to a 17 s 48 kHz 16-bit WAV;
  - `/tmp/cym-dev/measure.mjs '<json [[name, preset, patch], …]>' <outdir> <N>` plays it from the
    start under each candidate through shot.mjs and prints `__rig.change` (the figure's distance
    per second), `__rig.legibility`, each plate's g (10th, 50th, 90th centiles) and the
    resonances, with two shots each;
  - a plate's crop in a 2880×1800 shot of the default layout: (888, 183), 934 px square.

## The Look Lab (`lab/src/looks/`, `render/Particles.js`, `render/shaders/particles.glsl.js`)

Built 2026-12-09 from two of David's references, a dot painting in rings of blues and a glitter
halo on a night-blue sky. He was "especially captivated by the second… that level of stunning
detail", so **Halo** is the default template. Its picture is "I don't want the disc shape to be
clear": no plate is drawn and its edge dissolves (`edge`, ragged, 0.12 plate units). It plays the
pattern open in the rig (the rig's state file, or the first preset), on the shell with
`suggestions: false`; `window.__lookView` and `window.__looks` are there for the checks, and
`__lookView.perf(true)` / `.perfStats()` time it.

- **Passes** into one half-float target, then a resolve (paint over the ground, a spill across
  channels, a soft knee at 0.82, sRGB): BODY (each spark, dot or bead), CORE (a glint's hard point,
  its colours a hair apart toward the edge), SPIKE (rays: thin quads, six vertices a spike).
- **Where a grain lies** (Spot): `h`, the pile's height under it ÷ an even sprinkle's (SandShade's
  height pass), and `on` = smoothstep(1.2, 4, h), loose 0 to a line 1; where it is; moving or not.
  Colour follows the lines, the middle, the angle round it, or its plate.
- **Sparks are points, never a density** (the first try added light per grain and blew the lines
  into a white fur). Each is a peak (`POINT_PEAK` 1 at 0 EV, σ 0.6 px), about `POINTS_PER_PX` 0.045
  per device px² where salt lies evenly (fewer when bigger), and a smaller share of a thick pile's
  grains is drawn (share ∝ h^−0.41, `CROWD`), so a line is denser in points with dark between.
  Brightness has a long tail, (0.06 + 3u⁶)/0.49, 50× from the faintest to the brightest
  (Sparkle mixes it in).
- **Rays are what made it read like his halo**: zoomed in, every bright point in it throws a
  hairline outward whose colour runs along its length. Every spark brighter than `RAY_FROM` (1.5,
  about the brightest sixth of a line's) and every glint has one, as long as it is bright on a log
  scale, short in the middle and long at the edge and out into the dark (`0.15 + 0.85 (r/½)^1.5`),
  a third as long inward. Its root is `RAY_LIGHT` 0.07 × the point, so the points outshine the rays,
  and its colour goes from the point's own into the foil hues, squared (deep), from a place of its
  own: pink, lilac, blue, cyan, mint, never orange. Cross and Six are on the brightest only (2×).
- **Glints**: each grain has a facet (slope σ 0.35, re-drawn as it hops); the share that glints is
  set for `120 + 2400·shine²` in the picture, and a lamp off to one side keeps as many, gathered
  toward it.
- **Templates**: Halo, Starlight (silver crosses, a low side light), Glitter (foil round the
  middle, a circling light, six-point stars), Dot painting (painted lattice), Beads (glass, lilac in
  two bands), Three inks (a plate each), Graphite, Iron and Porcelain (dark paint on the pale
  grounds, below), Salt (the rig's photograph, to compare).
- **Grounds** (`design.js GROUNDS`; David, 2026-12-10: Night, Ink and Plum were "just not all that
  good-looking", Black is "pretty good", and he asked for "darker material on lighter colors… like
  how we have for the ink"):
  - Black, for light; Paper (#F3F2EE, the Ink print's cotton), Porcelain (#ECEFF2) and Aluminium
    (#C9CDD2), for paint (`light: true`). A look on an old ground opens on Black (`normalize`).
  - The resolve paints dots and beads over the ground (paint + ground × (1 − a)), so they lie dark
    on a pale one, with no shader change. Sparks, glints and rays are added light: on a pale ground
    they show only where they lie on dark paint (Iron's glints on its filings), never on the bare
    ground.
  - The paint palettes run pale (the loose salt) to deep (the lines): Graphite, Iron and Cobalt.
  - Graphite is a pencil drawing on Paper with a few silvery glints; Iron is filings on Aluminium,
    with sharp glints and small crosses; Porcelain is a cobalt dot painting on Porcelain.
  - On a pale ground the caption turns to ink (`.look-stage.on-pale`, `LookStage.jsx`).
- **Speed** (M5 Pro, 2880×1800, 1M grains): 60 fps, the frame 10.7 ms synced (p95 12.4); the
  particles' passes about 4.4 ms by timer query (inflated on Metal).
- **The shell's library header**: with sibling labs, their links share the first row (they don't
  fit beside the tools) and the tools sit by the title (`x-float-titlerow`). Five fit at the
  library's default 252 px (3 px a side); a narrower library wraps them onto a second row, so no
  name is ever cut off.

### His looks in the Pattern Rig (the Look unit, 2026-12-10)

David: "port the looks I've made onto the main pattern side. Keep the looks for later exploration
with different materials." So the rig shows its Sand view in his looks, and the Look Lab stays as it
is, to explore further (mercury, water and so on, later).

- **`patterns/look.js` holds copies** of his four saved looks (`data/looks/saved.json`, read
  only): Three inks, Silver, Silver by plate and Night, plus Salt (the rig's own picture). They're
  copies, not read live from his file, so the Look Lab can keep changing. To bring another over,
  copy its design in.
- **`design.look`** (default `'inks'`, his newest) is the Look unit: the first folder, one Pick.
  It's `keep: true`, so presets, templates and saved picks keep the look you're in. The shell now
  matches a saved pattern ignoring kept aspects (`savedKeys` in `lab/Lab.jsx`), so a saved one still
  shows as saved in another look.
- **The view** (`patterns/view.js drawLook`): `render/Particles.js` on the rig's plate square
  (fit × the element's shorter side, as the salt's), painted on the rig's ground (Dark, Grey or
  Light; the looks were made on black, so Dark is closest). Live, it draws over the whole canvas,
  and the Schematic draws over its own rectangle after it. A still or a long exposure goes through
  the camera in a frame 0.3 of the plate's side past it, and a new look starts the exposure again.
  All the plates are drawn in one exposure, even with Side by side.
- **The rig's Brightness adds to the look's own** (−2 EV in all four), so at the rig's 0 EV they're
  exactly as saved. At −2 EV no rays show: a glint's light (2.2 × 2^EV) stays under `RAY_FROM`
  1.5. Raise Brightness to about +2 to bring them in.
- **The noise cap and Moving salt** are the salt picture's. In a look the Camera unit hides them
  (a line says what the look does instead), and the honesty line's "bends the picture" names the
  look and its own dimmer ("drawn in Night, moving salt dimmed to 55%").
- **Photograph still keeps the salt** (`photo.js` shoots through `drawSand`), and since
  2026-12-10 the grains too, so the Gallery's As taken and Looks show it in the look (below). The
  Wall plays in salt. The library's thumbnails are the CPU twin's, so they don't change with the
  look.
- **Speed** (M5 Pro, 2880×1800, three plates on Bands): 60 fps both ways; the frame 10.1 ms synced
  in Night against 8.3 ms in Salt; the particles' passes about 5 ms by timer query.

## Photograph and the Gallery (`patterns/photo.js`, `lab/gallery.html`, `src/gallery/`)

- **Photograph** (the dock, or P) develops the figure before it shoots, a marked liberty of the
  picture. David's word, 2026-12-07: "it shouldn't just be a live photograph that's then
  completely cleaned up… it should look like a very crisp pattern that emerges". His references
  were crisp idle lace and ordered photos at full detail.
  1. `grains.save()` keeps the sand as it lay (state and trail, copied on the GPU).
  2. Each plate gets only its **dominant** shape (`view.shapes[p]`, the shapes its field was last
     given; `dominantOnly`). The mixture's nodal set is points, so developing on the full mix
     makes dots.
  3. That shape is scaled so a quiet band of 0.01 × the mean V surrounds the nodal lines.
  4. Salt already lying in a line stays put: it's **pinned** if the saved trail is above 2.5× an
     even sprinkle (`uPinMap`, `uPinAt` in STEP_FS). So the photo keeps the pattern you saw, and
     completes it.
  5. The rest settles: 150 steps at hop 0.02 and drift 0.3, then 30 tighten steps (threshold 0,
     hop × 0.2) so no grains stop at the quiet band's edges ("rails"), then 20 at rest. It's
     splatted every 2 steps (`DEVELOP` in photo.js).
  6. It shoots a 2048 px square (plates side by side get the same area), splatted at a 2048
     atlas (`grains.withSplat`), full-bleed: the plate's face fills the frame edge to edge. No
     salt in flight shows (`flight: 0`).
  7. The sand and the fields are restored (`undevelop`). The stage never shows the develop
     (`view.hold`).
  - It saves salt, sand and a mask (R coverage, G the plate, B powder), each with a 640 px `-s`
    copy for the grid. The noise cap is at least 0.25 (0.5 if nothing was developed).
  - Since 2026-12-10 it also keeps `grains.bin`: every grain where the develop left it, x and y as
    Uint16 pairs ((x + ½) × 65535) in texel order, about 4 MB (`Grains.readPositions()`, before
    `undevelop`). The entry gets `v: 2` and `grains: { size, plates: [{ share, powder }], file }`,
    so each grain keeps its plate. `Grains.load(positions)` puts them back on the GPU. A dev server
    from before takes only PNGs, and then the Gallery rebuilds the grains from the mask.
  - `window.__photo.compare([...])` takes several photos of one held moment (`develop: false`
    shoots the sand as it lies), for the checks.
- **The files are David's**, and gitignored: `data/patterns/photos.json` and
  `data/patterns/photos/<id>/*` (the PNGs, and `grains.bin` on newer ones). His older photos are
  undeveloped, and they stay as they are.
  - `vite-lab-files.js` serves them: GET; POST with `{ add }` or `{ restore }`; PUT; DELETE. A PUT
    of `grains.bin` must be 4 bytes a grain (at most 64 MB), and a GET serves it as
    application/octet-stream.
  - Delete moves the images to `.lab/patterns/photo-trash/<id>-<time>`. Undo (10 s, or ⌘Z)
    restores the newest. Scratch runs use `scratch-photo-trash`.
- **The Gallery** is a contact sheet of justified rows.
  - **Why it looks like this:** David, 2026-12-10, liked Salt, Sand and Ink and found Cyanotype
    "incredible". Lumen read as a variant of Cyanotype and Riso as "scattered", so both are gone (an
    old pick of either shows Salt). He asked for more ways to look, "even more beautiful and even
    more intricate": an engraving, something metallic, liquid metal "like mercury", and light and
    caustics.
  - **The bar** (`families.js`, the one list) has the families: As taken · Salt · Sand · Looks ·
    Ink · Engraving · Cyanotype · Mercury · Foil · Caustics.
    - Under it is a second row, with a family's versions. The row is kept even when a family has
      none, so the grid never moves.
    - Each family and version is explained in words under the bar while the pointer is on it.
    - The family and each one's version are kept in localStorage (`cymatics.gallery`).
  - **As taken:** each photograph as it was seen, in the rig's look then (`design.look`), else salt
    or sand.
  - **Salt** and **Sand** are the stored PNGs.
  - **Looks** (Three inks · Silver · Silver by plate · Night) are `RIG_LOOKS`, drawn grain by grain
    by the Look Lab's renderer (`lookPrint.js`).
    - It draws on one never-shown WebGL context and reads each picture back to a PNG, full-bleed at
      2048 px; the grid's are the same, made small.
    - It uses the photograph's `grains.bin`. An older photograph's grains are rebuilt from its mask
      in a worker (`print/grains.js`: the coverage inverted where the salt is thin, the rest of the
      million in the lines as deep as their pile), all on one plate, so Silver by plate shows one
      shade there.
    - A look ported to the rig later shows up by itself.
  - **The prints** are made from the mask (`prints.js`: `printOf(mask, kind)`, one file per family
    in `print/`).
    - They share the fields in `print/fields.js`: the coverage, the footprint, exact distance
      transforms in and out, and the pile at its angle of repose.
    - They're plain JS, so they run in a pool of up to 3 workers (`printWorker.js`, `printer.js`:
      big first, newest first, the last 8 big ones kept) and in Node.
    - Every size scales with `px = W / 2048`, so a small print looks like its big one. Fine lines on
      a small print are cut at 2× and shrunk (`twice`), the engravings' at least 3 px apart.
    - A big print takes 0.8–2 s and a small one 0.1–0.4 s (Caustics is the slowest). None has orange.
  - **Ink** (on cotton paper):
    - **Etching** (the default): the heavy lines bitten deep and printed velvet blue-black, each
      loose grain its own dot, the ink's edge catching a raking light.
    - **Letterpress**: pressed into thick cotton under a low side light.
    - **Marbled** (suminagashi): rings floated out from every line and bent by the water's drift.
    - **Stipple**: the first Ink print, kept to compare.
  - **Engraving** (burin lines only):
    - **Banknote**: the whole sheet cut in rings round the middle that swell where the salt lies.
    - **Hatched**: straight hatching as wide as the salt is deep, cross-hatched in the deepest piles.
  - **Cyanotype**: unchanged.
  - **Mercury**, the salt as one body of liquid metal:
    - the coverage is blurred and cut, so lines fuse where they meet and bead where they thin;
    - each thread is round from its spine (where the inside distance stops climbing), and pools up
      to 64 px across stay round;
    - it's a mirror (Fresnel F0 0.75) of a dark studio: a rectangular softbox, a graded wall and
      two strip lights.
  - **Foil**, hot-foil stamped into black card with 1–2 px walls:
    - **Silver** glitters where its crinkle turns to the lamp;
    - **Holographic** takes its hue from the reflection's angle round the lamp (deep pink, lilac,
      blue, cyan, mint), in bands across the lines.
  - **Caustics**: the piles cast in clear glass under sunlight from above, onto a near-black floor.
    - The glass is two layered lenses: the pile, and the plate's fine grain.
    - Each lens is scaled so its focus is set against its curvature's 90th centile.
    - The light is splatted forward on an adaptive sub-grid (1–3 rays a side by the slope's
      change), in five hues that sum to white.
    - It's toned 1 − e^−v. A four-pass blur keeps a faint outline from showing round the threads.
  - **The viewer** has ←/→, Download PNG (`cymatics-<name>-<family>[-<version>]-YYYYMMDD-HHMM.png`),
    Delete and Esc.
  - **For the checks:** `window.__gallery` has `look('ink.marbled' | 'looks.silver' | 'taken')`,
    `open(i)`, `close()`, `items()` and `hint(text)`. Look with `gallery.html?readonly`.
  - **Claude's harness** is outside the repo and only reads his masks.
    `/tmp/cym-prints/render.mjs <kinds> <ids|all> <small|big|both>` renders prints in Node, with
    timings and the orange share, and `variants.mjs` tries options side by side.

## The Writer (`lab/writer.html`, `lab/src/writer/`)

David's idea (2026-12-10): "a user can play an audio clip and it writes or prints these patterns in
real time onto a strip of paper that's moving almost like a roll of film". Since 2026-12-14 (v7) it's
vinyl: records float in a row over a turntable that writes them and reads them, and since that
afternoon (v9) the turntable is a column after the Sony PS-F9, holding the record upright, facing you;
since that evening (v10) the column is brushed aluminium with keys and a glass display, its head on a
rail at the record's left, seen face on as it prints; and since 2026-12-15 (v11) the records are a cover
flow of 3D objects, the machine comes in five finishes, and its head sits on the record, printing at the
middle of its top edge. Record onto the
blank and the plate is printed into the record's one strand, frame by frame, as it turns; Stop and it
goes back into the row as a record; play one and the turntable reads it while the plate re-performs
its sound. **Downloads aren't built yet** ("let's not worry about the downloading part just yet").

**His redirects, in order**, so don't undo them:
- the paper Writer (v1–v6, 2026-12-10/11): it prints in the look you're in (Salt or one of his
  looks, `RIG_LOOKS`), never a fixed print; the device: "Don't add details for the sake of it…
  utility must match function", no wordmark, engraving, ticks, grille or screws, Dieter Rams;
  bead-blasted metal; the background not too bright; "more of a wow factor";
- the vinyl Writer (2026-12-14): records "floating in the air", browsed left and right, that "turn
  and spin a little" as the row moves; blank and written ones; press one and it zooms in; recording
  prints the patterns onto "an individual strand on that vinyl" while it rotates; on Stop the record
  zooms back into the row; playback on "a premium turntable" seen from above, a laser head whose
  glass shows the pattern it's scanning, zoomed so the record's curve fills half the screen;
  "premium", "an easy mental model" of sound made physical;
- then: "I don't mind having the same machine for read and write. It would just be cool to show
  that"; "some sort of spark every time something gets written"; "that movement light as the
  music's playing on the head and as it's getting printed"; reading must move ("Otherwise, it just
  looks like static patterns"); "a cleaner zoom-in and zoom-out… view the individual strands and how
  it's being printed while the record's turning";
- then: "I don't like the waveforms… it looks a bit like scratches on the disc… just do it as a
  string of the same pattern, like a ring of the same pattern… actively printing frame by frame, and
  it's a whole list. Then we can get all the particle movements as well, along with the beats". So
  **no lines on the strand**: only frames, one after another;
- then (v8): close in, "I can see the pattern screen in focus, along with the reader and the writer";
  a first try with a wood-finish plinth he found "really cheap and unrealistic… too shiny and doesn't
  reflect light well. Wood doesn't really look like that… the machinery and components feel a bit odd
  and poorly designed… blocky, and obviously computer-generated". His references: a minimal light-grey
  deck (black textured platter rim, an aluminium bar, acrylic), a bent brushed-aluminium one, and the
  Sony PS-F9, a vertical turntable: "especially the vertical one… Maybe that fits our form factor
  better… You could have the screen directly on that vertical space". So the machine is **upright**,
  in **few materials, each with a job** (matte powder coat, satin metal, black rubber; polish only on
  the small turned spindle), and **no wood** (Claude's research on premium decks, kept outside the
  repo: wood only ever as one strip where the mechanism lives, and it read fake);
- then (v9), of v8's upright arched panel: "I don't like how this looks. can we make it look more like
  the vertical Sony device?" So the machine is the PS-F9's **column** (`turntable.js`, below);
- then (v10), "really frustrated with how unpolished it is": (1) seen from the side, the patterns and
  their printing weren't the focus: "I want it to be in focus so I can see the visualizations take
  place and then get printed onto the actual vinyl"; (2) the row's records spun round their centres:
  "I want them to turn on the other axes, on their vertical axes, when I move it, so they're almost
  flipping but not really"; (3) printing and playing weren't visually appealing; (4) "the device
  itself looks like it's made of plastic… make it have some sort of texture… there are buttons on
  there, different material, and a bit of glass"; (5) "Maybe the vertical glass thing can have a
  waveform happening vertically, but there are also the patterns going on". So: the close view is
  **face on** at the head, whose own screen shows the plate beside the frames it prints; the row's
  records **yaw only** (`Sway`); the column is **brushed aluminium** with three keys and a tall
  **glass display** (the plate at its foot, the sound's waveform rising over it: on the device's glass,
  never on the record);
- then (v11, 2026-12-15): "I don't like how flat the records look… be 3D objects. Ideally, I would want
  the one in the center to be the focused one, so it's completely flat, while the other ones are almost
  stacked and turn vertically… as you move them, the one in focus should always turn to face"; "explore
  some color there. It doesn't just have to be white… some more tasteful buttons"; "we're seeing the
  pattern twice. Maybe the display is a better place to have the waveforms, maybe even vertically,
  whereas the one on the head could be the one that we're displaying… the pattern needs to be in focus
  more". So: a **cover flow** (`slot`, no more `Sway`), a wider lens on the row, a rounded rim bead on
  every record; five **finishes** switched in the dock; round keys of turned metal; the tall glass **all
  waveform**, and the plate on the head's 4 cm screen alone;
- then (v11b): "make the head that prints onto the vinyl actually overlap the vinyl? I don't like how
  it's toward the side and then, I guess, printing into the vinyl… overlap the vinyl at one point, and
  then we can focus on that, perhaps to show it being printed". So the head **sits on the record**, its
  print point on its top edge: each frame comes out from under that edge as it's printed, and the close
  view centres on the point. After the review (his takes run 22–67 s, the outermost turns, where a head
  reaching in from the side hung 81% past the rim), it's **centred on the point**: 60% of it over the
  record at the first turn, all of it from a minute in. The column's side then leaves room for its
  right half only down to R_IN 8.25, so **a record holds 2 min** (from 2.5).

The versions he saw before are in `lab/.lab/`: `writer-v1-desk/` … `writer-v5-film/`,
`writer-v6-paper/` (the paper Writer with its Rolls, as it was on the morning of 2026-12-14, its
`src-writer/` and checks), `writer-v7-score/` (the Score line along the strand that he called
scratches), `writer-v7-vinyl/` (the flat turntable seen from above, the one he approved before
asking for the upright one), `writer-v8-upright/` (the arched upright panel he didn't like, with its
checks and two shots), `writer-v9-column/` (the white column seen from the side, its head on a rod
under the spindle, with its checks) and `writer-v10-brushed/` (the brushed column with three brushed keys
in a graphite panel, the plate at the tall glass's foot, the head beside the record with its laser
across to the spot, the row's `Sway`; its checks and three shots).

**The strand and its frames** (`groove.js`; the record's own frame is (x, −z) round the spindle):
- one spiral from R_OUT 14.2 cm to R_IN 8.25 cm (where the column's side leaves room for the head's
  right half), a lane (LANE) 1.0 cm a turn, written and read at a constant surface speed, SPEED
  3.4 cm/s: a record holds 2 min (CAPACITY 123.4 s, LENGTH 420 cm, 5.95 turns, 2.3–3.9 rpm) and a
  minute writes half of it (a take stops itself at the run-out). The head stays on one radius line, straight
  left of the spindle (`HEAD_ANGLE` π, 9 o'clock), and the record turns clockwise under it
  (`platterAngle(s)`), so the frames just written rise up the record. The strand starts on the label
  at the head's angle (`STRAND_START` = `HEAD_ANGLE`), so a record seated at its start stands upright,
  as it does in the row; `record.js`'s GLSL `strandAt` takes the same constant (the page check runs
  both and compares them);
- every PITCH 1.0 cm of strand is a frame: a print of the plate TILE 0.9 cm square and a hairline of
  groove before the next, one every FRAME_T 0.294 s (3.4 a second), so the sand's movement and the
  beats run along it. `tileAt`, `tileStart`, `tileEnd`, `tilesFor(duration)`;
- `layersFor(entry)` gives the picture each frame shows: a take printed frame by frame has a picture
  a frame; an older roll (a picture a figure, at its `cuts`) repeats each picture along the frames
  its figure held, a ring of the same pattern (his three rolls from 2026-12-11 play like that).

**The files:**
- `Writer.jsx` the page and its dock (the states are in its header: the row, a blank on the
  turntable, recording, playing), the pointer (drag or flick the row, click a record to focus it,
  the focused one to open it; on the machine the record key records and stops, play plays the seated
  record or pauses and resumes, eject brings it home, each explained on hover; in a take, a scroll or a
  pinch out, or the dock's Whole machine, shows the whole machine with the waveform rising up its tall
  glass, and one back in, or Close in, returns to the head: `deck.frame()`) and the keys; in the row and
  with a blank seated, the dock's finish swatches (the column's colour as it renders: the pointer on one
  shows it on the machine and says what it is, off them the kept one comes back, a click keeps it, in
  localStorage `cymatics.writer` with the look; `window.__writer.finish(key?)`);
- `WriterView.js` the rig's simulation (RigView, unchanged) and the plate drawn each frame into a
  1024 px picture in the Writer's look (`FRAME_PX`): the head's glass shows it exactly, and so does
  the frame being printed;
- `scene.js` the scene: the column turntable on a charcoal felt sweep under one soft key light, the
  row over it, the sparks; its framings, each one eased move: `'row'` (the records at eye level, the
  column's top and its round window under them, through a wider lens, `ROW_FOV` 30° against the
  machine's 18°, gliding with the camera, so a turned record's near edge stands bigger than its far
  one; as far back as the last of each stack needs to be whole, its near edge measured where it stands),
  `'deck'` (the machine face on, a little from the left and above, a record standing in it, the
  rail and head included), `'close'` (face on at the print point, `CLOSE` az +3°, el 6°, 17.5 cm wide,
  from 6 cm under the spot (room for the awake dock under the head's screen) to 5.4 cm over it, its
  middle 0.6 cm right of it: the point in the middle,
  the head on the record straight under it with the plate on its screen and its slit under the spot,
  the frames coming out from under its edge and rising up the record, curving right); and the output pass (4× multisampled half float, AgX
  where lit, image surfaces passed through). Every record pose is `{ x, y, z, yaw, tilt, spin }`; seated in the machine it's tilt
  π/2, facing +z (`platterPose`), so its strand's frame is the world's (x, y);
- `turntable.js` the machine, after the PS-F9 (`HUB`, the record's middle, seated; `DECK.bounds`, its
  box with a record standing in it, the rail included): a narrow column (11 cm, an arch round the hub)
  of brushed aluminium on a graphite plinth with two rubber feet. It's two halves with a slot between
  them: a record slides down into it from above, a polished spindle comes out of the graphite hub
  behind it through its hole, and it turns there, held at its middle only. Cut through the front half
  (`holedSlab`): a round window over the label (a polished bezel, a ring of opaque black glass, a
  polished trim round the clear middle, `WIN.glass` 4.3 cm so the label's name and day stay clear); a
  tall glass, the display: the waveform rising its whole height (`t.scope`; the pattern is the head's
  alone); and under it three round keys of turned metal standing a hair proud of the face (`KEYS`: a
  polished chamfer round each dished top, a hairline gap round its foot): record (its red light a dot
  in it), play (▶ lit blue while a record plays), eject. Its metals take one of the `FINISHES`
  (`t.setFinish`). The head rides a satin aluminium rail out of the column's left side, under the hub,
  and **sits on the record** (`DECK.head`, its edges in cm from the print point): one graphite body
  round the rail, a hair in front of the record's face, the print point (the spot: red to write, pale
  to read) in the middle of its top edge, so each frame comes out from under that edge as it's printed;
  its 4 cm screen on its face straight under the point (`t.glass`, `DECK.screen`: the plate it's
  printing or reading, live); a slit as wide as the lane in the lip between them, lit with the laser,
  as bright as the sound. Centred, at least half of it is over the record from the first turn (all of
  it from a minute in); the column's side leaves room for its right half down to R_IN; parked
  (`HEAD_PARK` 17.8) it's off the record. `t.headBox` (`headBox(spot)`) is its box from the record's
  face out to its front, which the sparks keep out of. It casts its shadow down and to the right, away
  from what it prints. `soft.js`
  makes the rounded parts: outlines (`roundedRect`, `stadium`, `arched`)
  extruded with filleted edges (`softSlab`, or `holedSlab` with windows);
- `scope.js` the tall glass's waveform: 96 rows, 24 a second, each its slice's min…max of
  `session.audio.waveform()` as a hairline (the newest at the bottom, rising and fading), an automatic
  gain on a 3 s peak (floored at 0.02, so a quiet room stays a dotted spine), held while nothing
  sounds;
- `record.js` a record: the face is an image surface (alpha 0): the strand's frames (`uTiles`, a
  texel a frame giving its picture's layer), the lands between turns (averaged once a lane is a few
  pixels, so it never shimmers), the hot trail while writing (the frame just printed tinted the
  laser's colour, cooling over `HOT` 1.5 cm) and a scan line while reading; the label (the clearest
  frame round in the middle, the name on the arc above, as big as fits in 150° and never past it,
  `fitArc`; the length and day below). Over it the lacquer, a physical material added in its own
  tone mapping, its anisotropy along the radius (the bow-tie streaks of a real record), reflecting a
  dark studio of its own (`space.js vinylStudio`). Its rim is a rounded bead (`RIM`, `rimGeometry`: a
  lathe with exact normals) a hair proud of both faces, so it catches a line of light and the record
  reads as an object. `PrintSet`: a record's frames on the GPU, 128 px
  RGBA8 layers with their mips (`PRINT_PX`), at most the GPU's layers; `PrintSet.copyOf(set, n)`;
- `carousel.js` the row: drag, flick and settle (`Row`), and a cover flow (`slot(o)`, v11): the record
  in focus square to you and 12 cm forward, the rest almost stacked either side (6 cm apart, 27 cm from
  the focus to the first), each turned 69° toward the middle (`SIDE_YAW`), its turn and place eased by
  its distance from the focus, so the one coming into focus turns to face you and none passes through
  its neighbour. Past the fourth either side (`VISIBLE`) a record tucks straight back behind the last
  (`TUCK` 6 cm) and is hidden only once it's covered, so none pops in or out of the picture. They never
  spin round their centres: labels stay level in the row;
- `deck.js` everything else: the states (row, loading, ready, arming, recording, stopping, opening,
  playing, paused, ended, unloading), the flights (a record comes straight down out of the row into
  the column's slot, the spindle comes out, and it slides back onto it; home it slides forward off the
  spindle and rises straight back into the row), the row lifting out of the picture while the camera
  is on the machine, the head's glides, Record, Stop, Play, Back, Delete and Undo, the sparks (they
  skate along the record's face from the spot), the waveform's feed, and `layersOf(entry)`;
- `recorder.js` a take: the clock (`clock.js`), the frames (each live while the head is in it, fixed
  as it leaves: copied into the recorder's own set, `TILES` layers, reused take after take, and read
  back as a 256 px PNG, `PNG_PX`), the clearest frame kept whole for the label, and at Stop the
  take's own set cut to size;
- `sparks.js` crisp white hairlines from the laser's spot, gone within half a second: a few for
  every frame printed (more the louder), a burst on every beat (`session.beat`), fewer and smaller
  while reading; none flies into the head (`burst`'s `avoid`, the head's box): launched down at it, a
  spark glances up off its top, and one that would still reach it ends where it lands, fading;
  `S.at(j, a)` is the shader's path in JS;
- `space.js` the felt (a sweep: the floor curving up into a wall, so no horizon shows behind the
  machine), the key light, and the two studios the metal and the records reflect;
  `materials.js` (with the machine's `FINISHES`: Silver first, as v10 was, then Graphite, Cobalt, Sage
  and Oxblood, each recolouring the column, the plinth and head, the keys and their ink, the rail),
  `shapes.js`, `softShadows.js` (PCSS) as before;
- `tape.js`, `tape-worklet.js`, `tapeCore.js` a record's sound: an AudioWorklet that plays, holds or
  seeks (critically damped, 30 ms); `clock.js` the audio clock between its steps;
- `rolls.js` the records through the dev server.

**Playing:** a written record plays as soon as it's opened. The tape's node goes to the rig's
session (`session.playNode(node, label)`, a source of kind `'tape'`), so the plate hears it as a
file: the glass and the frame under the head show the sound live, beats and all, while the record
turns as it was written. It plays in the look it was written in (`session.setDesign`), and Back
brings the page's look back. `session.pause()` disconnects a tape as it does the mic.

**The records are David's** (his recordings, so `data/writer/` is gitignored):
`data/writer/rolls.json` and `data/writer/rolls/<id>/`: `f0000.png…` (a frame each, 256 px; his older
rolls: a figure each, 1024 px, with `m0000.png…` masks), `figure.png` (the label's, 1024 px) and
`audio.<ext>`, served by `vite-lab-files.js` at `/__lab/writer/rolls`: GET the index; POST
`{ add }`, `{ update: { id, … } }` or `{ restore }` (an undone delete); PUT and GET a record's file;
DELETE moves its folder to `.lab/writer/roll-trash/`. An entry is `{ id, name, recordedAt, duration,
frames, frameT, framePx, figure, clear, look, source, audio, pattern, clips }` (older ones: `frameS`
and `cuts` instead of `frameT`). `?scratch` uses `.lab/writer/scratch/` and `scratch-roll-trash`;
`?readonly` writes nothing. To look at his records safely, copy them into scratch first.

**For the checks:** `window.__writer` has `state()`, `recState()`, `record()`, `recordFile(url,
name?)`, `stop()`, `take()`, `records()`, `open(id?)`, `back()`, `toggle()`, `focus()`, `go(i)`,
`remove(id)`, `undo()`, `trash()`, `point('key' | 'play' | 'eject' | 'glass' | 'focus' | 'spot')`, `look(key)`, `wake()`,
`hint(text)`, `finish(key?)` and the `recorder`, `deck` and `view`; `window.__writerView` is the view.
- `npm run writer-check` runs groove (the strand and its frames; a record seated at its start
  upright), row (the drag and the cover flow: square in focus, the stacks turned 60–75° and even, a
  clear gap, no record through its neighbour; by projection with the row's camera at 16:10 and 21:9, the
  last of each stack whole in the picture and a record hidden only where nothing of it shows), rim (the bead's profile and normals), finish (each
  whole, never orange, the ink readable, all different, Silver first), head (on the record at the print
  point, its screen under the edge, clear of the column, at least half of it over the record at every
  radius of a take, parked off the record), sparks (none into the head, still a burst), scope (the
  waveform's rows; the Whole machine hint names only the sound), rolls, tape, clock and clip in Node, and share (a look's dot share), page, record
  and play in headless Chrome.
- The page group checks that the record's GLSL finds the strand where `groove.js` does (48 points on
  a float target), the first-preset fallback, that the machine stands under the record in focus, the
  deck and close framings (the record and the whole machine on the page; close in, the spot well
  inside, the head's screen whole and at least 12% of the picture's height, the head on the record at
  the print point (under it the head, over it the record), the dock, awake, clear of the head's
  screen, nothing that casts a shadow between the
  frame coming out from under the head and the key light), that the record, play and eject keys pick
  as themselves, that a blank seats upright and the record in focus faces you square, the tall glass
  all waveform and the head's screen big even on the whole machine, the finish swatches (hover shows,
  leaving restores, a click keeps),
  every look in the glass and the labels' names. Record also scrolls out mid-take: the whole machine,
  the waveform rising up the tall glass in the picture, and back in. Play also checks that space plays
  a record seated on the turntable. Record checks that every frame the head has left is printed,
  the burst in its test tone changes the frames, a spark for every frame and none into the head, the take's files and
  entry, Delete and Undo, and a take under 2 s thrown away. Play seeds a record printed frame by
  frame and an older one and plays both: their looks, the tape driving every plate, the scan line,
  the live frame, pause, the end and Back.
- **record and play wipe `.lab/writer/scratch/` first**, so seed any scratch records you want to look
  at after them (`shot.mjs --keep-scratch` keeps them between shots). They also set the rig's scratch
  pattern to the Bench (`TEMPLATES[0]`).

**What bit, so it doesn't again:**
- three's anisotropy is in `lights_physical_fragment`, which isn't expanded when `onBeforeCompile`
  runs: a replace on its code silently did nothing until the chunk was expanded first. The lacquer
  logs a patch that missed;
- black records read grey: they mirrored the machine's studio (its white card and the panel over the
  camera). They reflect a dark studio of their own;
- the sparks' shaders need `precision highp int` as well;
- a frame a picture needs memory: 505 frames at 256 px with mips is about 180 MB on the GPU, so they
  are 128 px there (the close view samples that mip of the live picture anyway), 256 px on disk;
- `copyTextureToTexture` can't create its target: `initRenderTarget` first (black frames);
- PMREM's default far plane (100) clipped the studio's panels: 1000;
- AgX drifts a bright red toward salmon, so the key's light is an image surface;
- wool hardly mirrors: the felt read mid-grey until `specularIntensity: 0.2`;
- PCSS reads three's basic shadow map, which draws the faces turned away from the light: close a body
  (the key has a back) or set `shadowSide` to `DoubleSide`;
- `currentTime` moves in audio blocks and a read mid-render is a quantum or two short: `clock.js`
  runs on from the output timestamp (the clock group pins it);
- start the audio with `session.start()`, never `session.audio.ensure()`, or the rig never gets its
  plates and nothing drives the plate;
- the worklet's reports cross the tape's commands in flight: commands carry a `seq` and older
  reports are ignored;
- Chrome gives a clicked button the keyboard's focus: the dock's `onMouseDown` prevents that;
- in a check, a fetch that 404s on purpose shows up as a console error; `sc.project()` returns
  `[x, y]`;
- recording the page's motion with CDP's screencast: dpr 1 and a rAF loop running;
- a checksum of his data only compares with one made by the same command (`find`'s order);
- a `LatheGeometry` profile must run from the back to the front (radius, z, then `rotateX(π/2)`), or
  its normals face inward and the part lights black;
- on light paint an added red reads pink: a light that must read red (the slit) sits on a dark slot;
- three's `ExtrudeGeometry` has a normal per face, so a bevel shows its facets: `smoothNormals` shares
  them by position across edges gentler than 45°;
- clear glass (`lensMaterial`) over an image surface adds its reflection in display values, so it
  hardly shows: glass that must read as glass over the label is opaque and lit (the round window's
  black ring, `blackGlass`);
- the strand's start is in two places, `groove.js` and `record.js`'s GLSL: move one and the page
  check's comparison fails until the other follows;
- the head casts no shadow: the key light comes from its side of the spot, and its shadow dimmed the
  frame being printed to 40% (the page check casts rays from that frame to the light);
- `deck.view` is the WriterView: a getter of that name on the deck made its constructor throw (the
  page never loaded); the camera's framing is `deck.framing`;
- smoked glass over an image surface multiplies the colour and leaves alpha alone (`tintMaterial`),
  so what's behind it still passes through the output exactly;
- `outlinePlane` fans its triangles from the outline's origin: an outline that doesn't hold (0, 0) fills
  the space between (the eject key's bar drew as a trapezoid). Build it about its own middle, then
  translate the geometry;
- compare colours in sRGB (`getRGB({}, THREE.SRGBColorSpace)`): linear values crowd the dark ones
  together;
- anodised colours render about two stops lighter than their hex in the studio: pick them dark, and give
  the dock its swatch as rendered (`swatch`);
- a record's outer edge is `RECORD_R` (the rim bead's round reaches it); `RIM.r0` is where the bead
  leaves the faces. An occlusion test that lets the records in front cover only r0 finds a sliver of one
  exactly behind still "showing";
- the stacks' turned records stand their near edges 8 cm nearer than the row's target: a width fitted
  in the target plane cut the last of a stack at 16:10 (measure it where that edge stands);
- a bare `import('three')` doesn't resolve inside `page.evaluate`: use the objects' own methods
  (`geometry.boundingBox.clone().applyMatrix4(…)`, `new V()` from the camera position's constructor).

## The Wall (`lab/src/wall/`)

`view.js` is its GPU view, `Wall.jsx` its dock. **The dock is minimal, on David's word
(2026-12-06): "reduce bloat… only show me things that are relevant, and explain them."** One row:
Start mic, the layout (Plates · Quilt · Grid · Mirror · Swirl · Drift · Random), Zoom, Noise cap,
and Patterns | Wall.

**Plates is the default** (David, 2026-12-07: "designs based off of the three-panel layout… as
intricate patterns as we are seeing in the pattern view"):
- every square is the rig's picture: all its plates in one exposure, lightened together
  (`uTogether` in `sand.glsl.js`);
- each square is cropped to the plate's face (`uCrop`), so the squares meet;
- the squares are mirrored at every seam.
Quilt is the older print: the plates take turns, square by square. Both are `tiles: 'print'`
(`PLATE_LAYOUTS`, `effective()`, `wallSpec`). The settings are at `VERSION 4`. Each control's words show over the picture while the pointer is on it (`HINTS`), and the
dock (and the pointer) fades after 2.6 s of stillness. No test sounds, bow stepper, pattern picker,
tiles, media, views, Sprinkle, Hide or honesty text here: the rig has all of those. The Wall plays
the pattern open in the rig. Keys: space toggles the mic, ← → step the silent bow.

The view still does plates, prints, the liquids and the schematic. Headless checks reach them, and
the dock's states, with `window.__wall.set({ tiles, medium, view, … })`, `.wake()` and
`.hint(text)` (shot.mjs `wall:{json}`, `eval:`). Wake the dock and wait out its 420 ms fade
before a shot: a backdrop blur under a fading parent doesn't render.

**Tiles:**
- `plate`: one plate, as in the rig, above the dock.
- `sheet`: the plate is a sheet (`engine/sheet.js`), one square of an endless plate welded edge
  to edge. The repeating unit is a block of C×C squares with a post under each square, placed by a
  layout (`LAYOUTS`, the dock's Posts) and wired by a rule (together, rows, checker, mixed):
  - `lattice`, "Grid" (block 1): every post at its centre, every square alike;
  - `mirror`, "Mirror" (block 2, the default): each post off its centre toward the corner it
    shares, mirrored at every seam (a kaleidoscope);
  - `pinwheel`, "Swirl" (block 2): offsets turned a quarter more each square, round the block's
    middle;
  - `drift`, "Drift" (block 4): offsets in one slow sine across the block;
  - `wild`, "Random" (block 4): seeded random offsets, the labyrinth (the "worms" David disliked
    as a default).
  The ordered offset is `postShift(wander)` (up to 0.3 of a square), wild's `postReach(wander)`.
  The screen's centre sits on a corner where four squares meet (an even block's middle).
  physics-check 18 proves the symmetries (mirror, quarter turn, neither for wild).
  One shaker drives the posts through a lever frame (a whiffletree), so it stays one exact
  drive; a shell of plane waves with one |k| is one mode (`plate.js makePlate`). The posts reach
  the shaders as `uPosts[64]` (16 per plate, plate units) and `uBlocks` (C per plate), set by
  `grains.setPosts` / `schematic.setPosts`.
- `print`: the plate's photo, square by square, by rule (mirror, repeat, turn, scatter, diamond).

**The noise cap** (`clarity` 0–1; the Wall's own setting, default 0.6, salt only; the rig's
Camera "Noise cap", default off). In `sand.glsl.js`, resting salt whose smoothed pile height
(`uHeight`) is near an even sprinkle's (`uMeanH`, `SandShade.meanHeights`) fades out, with
`smoothstep(1.5c, 1.5c + 0.5 + c, h / mean)`, and salt in flight thins by (1 − c)³. The grains
move exactly as before; only the photo leaves them out. Compare on a frozen frame
(`eval:window.__wallView.grains.step=function(){}`), since the sand moves between shots.

**The mic:** `patterns/LiveMic.jsx` (Start mic, then a red dot and Stop mic; Record beside it once
`RECORDING` is on) is the rig's bare-mode corner (H, via the Stage's `bare` prop) and the Wall
dock's first control. The Wall keeps `layout`, `cells` (2–16 squares across, default 4) and `clarity` in
localStorage (`v: 3`); settings from before v2 take the new layout and zoom.

**The latent figure:** no view ever opens empty.
- A silent bow (`engine/bow.js`) holds the plate at one of its resonances whenever no sound
  has it: the frequency twin's steady state, only not played (the honesty line says so).
- Under salt it draws for 6 s, then eases far below 1 g so the figure keeps. `patterns/latent.js`
  runs its first 2.5 s of sand hidden, then fades the canvas in on a figure already lying there.
- Fresh sand only when the sprinkle key (plates | powder | shape) changes.

## What's on the plate (`engine/liquid.js`)

`MEDIA`: salt, mercury, water, caustics (water on white enamel, 12 mm deep, lit from overhead).
`LIQUIDS` holds the physical constants. The physics, all checked in `physics-check`:

- **Mass:** a layer rides with the plate below its threshold, so it only adds its mass.
  `plateSpecs` puts `load` (kg/m²) in the spec, `makePlate` adds it to ρh, and every note drops
  by √(1 + load/ρh). The mode set is built from the bare plate (`modeSetFor`): the shapes don't
  change.
- **Faraday ripples:** at half the drive, with k from the gravity–capillary dispersion on a layer
  of depth d. They grow where the plate's peak acceleration Γ passes Γ_c = 8νkω_F/(g tanh kd) and
  lie still near the nodal lines.
  - Just over the threshold they run along its contour, and well over it they turn disordered
    (`order`: the excess range for that).
  - Their steepness goes as √(excess) (`steep`).
- **The drive frequency** for the ripples: the bow's note, or the snapshot's modes weighted by how
  hard they ring (`snapHz`, `session.driveHz`).

**Rendering:**
- `render/shaders/sand.glsl.js` builds two programs from one source with `#define LIQUID 0/1`
  (`SAND_FS`, `SAND_LIQUID_FS`), so salt carries none of the liquid code.
- `SandShade` shares one uniform set between the two passes and picks by `params.medium`:
  - `uMedium`: 0 salt, 1 mercury, 2 water, 3 caustics;
  - `uFaraday[p]`: (k rad/mm, Γ_c in g, steepness, capillary length mm);
  - `uLiquidMm`, `uTime`;
  - `uDisperse`: 1 − 1/n per RGB channel;
  - `uOrder`.
- Under a liquid the grains don't step (the salt rests); the field still updates.
- How each medium is lit:
  - **Mercury:** a mirror of a soft panel with key and fill strips (no glow).
  - **Water:** black steel under a ring light round the lens; each ripple draws it where its slope
    reflects it.
  - **Caustics:** the floor lit through the surface, I = 1/|det(I + aH)| with a = depth·(1 − 1/n).

**Levels:**
- **The bow under a liquid keeps drawing, lightly.** A liquid keeps no figure. Its level puts a
  typical antinode (Γ's 90th centile, `peakGamma`) at `MEDIA[…].bow.over` × Γ_c.
  `session.resumeBow()` bows again once a paused sound has rung down.
- **The ridden amp under a sound** (`view.js`): a liquid's threshold is nothing like salt's 1 g.
  The view rides the amp the same way as the bow, on the sound's typical level over 1.5 s (a hand on
  the fader, not a limiter), at most 30 dB either way.
  - The shader gets Γ_c / amp: the plate is linear, so this is exactly a level.
  - The honesty line says "the amp ridden N dB up for the water".
- Snapshots carry the plate set they were made on (`set`); the session drops one still in flight
  from the last set (its mode indices are the old plates').

**Speed (M5 Pro, 2880×1800):**
- The Sheet: salt about 14 ms a frame; the liquids 10–13 ms.
- Three plates under water on the Plate view: about 10 ms.

## Scripts

- `node scripts/shot.mjs --page wall --steps 'wall:{"tiles":"plate","medium":"water"}; wait:6000; shot:name'`
  - The steps are split on `;`, so `eval:` code must not contain one.
  - `play:mic` clicks Mic, as audio needs a gesture. It needs `--mic`: Chrome's fake mic, a 20 ms
    400 Hz beep twice a second, which leaves round heaps rather than lines.
  - `play:voice` and the other test signals play from code.
  - `file:<abs path>` opens a sound file, as File… would.
  - `--mic-file <abs .wav>` sings a file into the fake mic instead (looped, 16-bit PCM), for the
    live timeline with real notes. To make one from the test voice, write a small Node script
    outside the repo that renders `src/audio/signals.js voice()` to a 48 kHz 16-bit WAV in
    `/tmp`. Claude's was `/tmp/cym-wav/make.mjs`: the phrase twice with a 1.2 s gap, 12.6 s.
    Never commit audio.
  - Crops of a 2880×1800 shot: the timeline is about (570, 1495)–(2145, 1755) in the default
    layout. The Split and Sound panels are on the right, from x ≈ 2200.
  - `preset:<label>`, `goto:<page>` (still on scratch), `downloads:<dir>`, `hover:<sel>|<text>` and
    `drag:<sel>|<n>|<dx>` (drag the n-th match dx CSS px: `drag:.dk-cut|1|-40` moves Split at's
    second cut).
    Hover hints vanish in headless shots, so use the pages' `hint` hooks for those.
  - `--max <s>` caps the whole run (default 480).
- `npm run physics-check` covers:
  - the rig's processors (`rig-check.mjs`: snap, fold, plate notes, the splits, auto, 4b each
    plate its loudest, 4c four plates on three cuts);
  - the plate, the bank, the twin and FDTD;
  - the liquid layer's load;
  - the Faraday numbers against hand values and the f^5/3 law;
  - the sheet's plane waves;
  - a 2×2 block on its lever frame against one square.
- `npm run check` drives the labs on scratch files.
