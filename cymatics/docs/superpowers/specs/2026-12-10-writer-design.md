# The Writer: a machine that prints the plate's figures onto film as a sound plays

Status: approved by David in conversation, 2026-12-10 ("sounds good"). Uncommitted, like the rest of
`cymatics/` (nothing is committed until he asks).

## Intent

David's idea: a "writer" version of the cymatics rig. You play a clip (or speak), and a machine shows
that your sound is being recorded. At the same time it shows the live figures, and a strip moves in one
direction through the machine, the figures very visibly printed onto it. When you stop, the strip is
kept as an object, a roll of film. Pressing the roll unfolds it while it plays: each panel shows its
pattern with a slight waveform under it, a vertical line marks the play point, you can grab the film
and drag it to scrub back and forth, and selecting a frame clips it with a small animation.

Why: the rig's figures change constantly and are gone a moment later. The film keeps each moment
still, makes "record and print in one direction" visible to people, and gives them something to keep.
Later, downloads hang off it: one frame, several frames joined into one image, the whole roll as a
video "like a videotape". His words: "I want to really nail the interaction because I'm not sure
about this thing just yet." This is a lab to find out whether the interaction works.

## Goals

- Record from a file (it plays out loud and drives the plate) or the mic.
- The plate is visible and live inside a 3D machine. Film runs right to left at a constant speed
  under it. A sound strip is written the instant the sound happens, and each frame's picture is
  printed as its 1.5 s closes.
- Stop rewinds the film into its canister and ejects it onto the desk, where it is saved.
- Tap a canister to play it: the film pulls out across the desk past a fixed playhead while the sound
  plays. Grab and drag to scrub, with the sound following the hand, backwards too. Tap a frame to
  clip it into a tray.
- Print in whatever look the user is in (Salt, or one of his four looks), with the choice offered in
  the Writer (David, 2026-12-10: "print in whatever mode the user is in… give the user the choice").

## Non-goals (for now)

- Downloads of any kind (frame PNG, joined strip, video).
- Choosing a print style (Cyanotype, Ink, Lumen, Riso) for a roll. Each frame keeps a mask so it can
  come later.
- Re-showing a finished roll in a different particle look.
- Phones and his website. Desktop Chrome on his Mac first.
- Physical buttons on the 3D machine. The controls are a small DOM dock first.

## Anti-goals

- A toy-looking machine (primitive shapes in flat colours, a shiny-plastic look). Craft goes where the
  eye goes: the plate, the film, the canister.
- Pools of light, glows, vignettes, bloom (my-taste). The record lamp is a real lamp, not a glow.
- Orange anywhere. Grey uppercase tracked labels. Words cut off.
- A cluttered dock. One main action plus what matters now, words on hover (minimal-controls).
- A film that disagrees with the plate: the print must be the plate's own picture in its own look.
- Mixed metaphors. One machine: a film camera that records sound.

## Constraints

- One Vite app in `cymatics/lab/`, one `THREE.WebGLRenderer` for the page (`render/Engine.js`,
  antialias off, `autoClear` off, `NoToneMapping`, sRGB output). three 0.187 is installed; its
  `examples/jsm` (RoomEnvironment, RoundedBoxGeometry) are available. No new packages (public npm is
  blocked on this Mac).
- GLSL ES 3.00 with highp everything, integer PCG hashes, never reversed `smoothstep` edges.
- David's files: read `data/patterns/state.json` (the rig's open pattern) and never write it. The
  rolls are his work too: they live in `data/writer/` (gitignored: they hold his audio), deletes go to
  a trash, tests use `?scratch`.
- Public repo: no audio, rolls or third-party assets committed.
- He runs `npm run dev` (port 5191) himself; headless checks start and stop their own server.
- The mic hears the room only. With his Bluetooth headphones, "play a clip" means File….

## Approaches considered

1. **One film machine (chosen).** Borrow 35 mm film's conventions throughout: frames with sprocket
   holes and frame numbers, a sound strip running alongside the pictures (the optical soundtrack),
   a canister, rewinding after the roll, an editor pulling film by hand over a sound reader to hear
   it. Every feature he described has a film counterpart, so the metaphor never breaks.
2. A strip-chart recorder or seismograph (pens on moving grid paper). Clear "writing", but there's no
   natural "roll you keep and unroll to play", and figures as pen marks fight the plate's look.
3. A receipt or thermal printer. A strong "printing" read, but office-like, no playback object, and
   the printed paper would disagree with the plate's dark looks.

## The design

### The page

- `lab/writer.html` (`<html data-lab="patterns">`, so `ROUTES.state` reads the rig's state like the
  Wall) → `src/writer/main.jsx` → `Writer.jsx`. It's added to vite.config's inputs and to the sibling
  links of the rig, the Look Lab and the Wall ("Writer").
- It reads the rig's open pattern (read only, as the Wall does), normalises it, and gives it to the
  shared `session`. The Writer keeps its own look pick in localStorage (`cymatics.writer`), starting
  from the rig's `design.look`.
- The plate's simulation is the rig's: `patterns/view.js RigView` is exported and its `frame()` is
  split into `simulate(dt)` (plates, shapes, sand steps, splat, measure: no drawing) and `paint()`
  (the rig's drawing, unchanged), with no change in behaviour. `measure()` returns its promise.
  `WriterView extends RigView` overrides `frame()`: simulate, draw the plate's picture into a texture,
  then draw the 3D scene.
- The presettle's hidden canvas (latent.js fades the whole canvas in) is fine: the machine appears
  with the first figure already lying on the plate.

### Rendering

- The 3D scene renders into a 4× MSAA half-float target, then one output pass writes the canvas:
  AgX (the shaders' `agx` in `common.glsl.js`) and sRGB.
- **Image surfaces stay exact.** The plate's face and the film's pictures and sound strip must look
  exactly like the rig. Their materials write alpha 0 into the scene target (lit materials write 1),
  and the output pass skips the tone curve where alpha is 0 (a mix by alpha, so MSAA edges blend). A
  lit image (film bending round a roller) is shaded by a factor ≤ 1 in its own shader, so it stays in
  range.
- Light: RoomEnvironment through PMREM for reflections (low intensity), one soft key light from the
  front left with PCF-soft shadows falling on the desk. No vignette, no spot, no bloom.
- Camera: perspective, a long lens (fov about 26°), from the front and above (about 55°). Two
  framings, Machine and Desk, with a 0.9 s eased glide between them. No orbit.

### The machine (world units: cm)

- A low deck about 64 × 6 × 32 cm: brushed aluminium top (a procedural streak map for roughness and
  anisotropy), black anodised sides, rounded edges. It stands on a plain light grey desk that takes
  its shadow (one constant, `DESK`).
- Back centre: the steel plate, 24 cm square (the simulation's plate), set in a shallow recess, face
  up. Its face shows the live picture; its thin edges are lit steel.
- Along the front, right to left: the canister in its cradle (lying on its side, axis front to back,
  the film leaving through its lips), a guide roller, the **sound head** (a small block with a slit:
  the sound strip is written exactly there), the **gate** (a bridge over the film with a window one
  frame long, immediately left of the sound head), a second roller, and the **take-up spool** (a
  flanged reel; its wound film is a black cylinder whose radius grows with the film on it, r = √(r₀² +
  L·t/π); it turns at the film's speed).
- A small red record lamp beside the gate (a lit jewel lamp while recording, nothing more).

### The film

- Black film base, 8 cm wide. Across it, far edge to near edge: sprocket row (0.8 cm, rounded
  rectangular holes cut through so the desk shows), the picture (5.4 cm square), a 0.15 cm gap, the
  sound strip (0.9 cm), the near sprocket row (0.8 cm). Frame pitch 5.8 cm along the film (picture
  plus a 0.4 cm frame line). A blank leader (one frame and a half) before frame 1, and a short trailer.
- Frame numbers in the far sprocket row between holes, a small mono face (from a digit atlas), with
  the clip's name every eighth frame, as edge print.
- The sound strip is a variable-area track: a white band symmetric about the strip's centre line, its
  half-height the sound's amplitude for that column (the peak of |x| over the column's time, with a
  gentle ^0.6 so quiet speech still shows). It's drawn from an envelope texture, so its edges are
  crisp at any zoom. Unwritten film there is plain black.
- The picture is the frame's texture: one layer per frame of a `WebGLArrayRenderTarget` (512 px
  square, RGBA8), sampled as a `sampler2DArray` by frame index. A frame not yet printed is plain
  film black. A just-printed frame develops in over 0.35 s (its picture fades up from black).
- Geometry: one ribbon mesh along the current film path (rollers as arcs, the desk as a straight
  run), rebuilt on the CPU each frame (a few hundred segments). Each vertex carries its distance
  along the path; the shader maps it to film coordinate s = distance + offset, so the film moves by
  changing one uniform. Film wound on a spool or inside the canister isn't drawn as ribbon: the spool
  shows a cylinder, the canister is closed.

### Recording

- **Time is length.** s at the sound head = leader + v·t, with v = pitch / 1.5 s (3.87 cm/s) and t
  the recording clock (`ctx.currentTime` since the start). The gate holds frame k exactly at
  t = (k + 1)·1.5 s, and that's when frame k is printed.
- **Which picture:** the clearest figure the plate made during that frame's 1.5 s. The rig measures
  legibility every 10 frames (async readback). Each time a measure resolves above the slot's best so
  far, the plate's current picture (in the current look, at frame size) is drawn into a scratch
  target, with its mask beside it. At the slot's end the best one is copied into frame k's layer. If
  nothing was measured, the picture at the slot's end is used.
- **The look:** Salt draws through `SandShade` (`drawSand`, with the plate's face edge to edge, as
  Photograph frames it); a look draws through `Particles.render` into the target at the frame's own
  size. Particles places sparks per px² but draws every grain of a dot look (all four of his looks
  are dots), so a frame drawn smaller than the rig's plate would crowd its dots and fill the dark in.
  `Particles.render` gets a `share` option (default 1, so the rig and the Look Lab don't change) that
  draws only that share of the grains, chosen by a hash of the grain index. The Writer passes
  share = min(1, (side / 900 device px)²), so a frame keeps the dots-per-pixel of the rig's plate. Switching the look mid-recording
  changes the plate and every frame printed after it.
- **The sound strip** is written from real samples: a file from the clip's samples at the session's
  position, the mic from the recorder's chunks as they arrive (`audio.recChunks`). 48 columns per
  frame.
- **Sources:** Record (the mic: `session.play('mic')` then `session.record()`), and File… (decode and
  play once, not looped: a `once` option in `session.play('file', …)` that reaches `useBuffer`). A
  file's end stops the recording by itself. Under 2 s of recording is discarded with a line saying so.
- Each frame's picture and mask are read back asynchronously as soon as they're printed and encoded
  to PNG in the background, so Stop has little left to do.

### Stop, rewind, eject

- Stop ends the sound, then the machine rewinds: the film runs back right through the gate into the
  canister in about 1.6 s (eased), frames whizzing back past the plate, the spool spinning back.
- Then the canister lifts out of its cradle and moves in an arc down to the right end of the rack in
  front of the machine (the rack slides left one place to make room), and sets down. A fresh canister drops into the cradle and its
  leader threads through to the spool.
- Meanwhile the roll is saved: the index entry, every frame and mask PNG, and the audio (a file's own
  bytes, or the mic take as a WAV).

### The desk and its rolls

- Saved rolls lie on their sides in a **rack along the desk in front of the machine**, round ends
  toward the camera, the leader's tongue out of each one's lips, newest at the right (by the cradle).
  About eleven fit across the deck's width. They rise no higher than the deck, so they never hide the
  film path from the camera. With more, the rack slides: drag it sideways or use the wheel over it.
  This keeps the Machine framing tight on the machine (the plate about 430 px wide on a 1440 px
  screen, close to its size in the rig, a printed frame about 95 px).
- Each canister has a wrapped paper label, black on white in the manner of a film stock label: the
  clip's name large (Oswald), its length, date and look small (IBM Plex Mono).
- Hovering a canister lifts it a few millimetres and shows its name in the dock's words line.

### Playback

- Tap a canister: the camera glides to the Desk framing, a close view of the desk in front of the rack
  (about 30 cm across, so a frame is about 300 px); the canister moves there and lies at the right of
  the view; the film shoots out leftward in about 0.8 s until frame 1's start sits under
  the playhead; then the sound starts. The playhead is a fixed white hairline across the film at the
  view's centre, with a small reader block above the film where the line is.
- While playing, the film slides left at v; the next frames lie between the playhead and the
  canister, the played ones go off to the left. At the end it stops with the last frame past the
  playhead.
- **Scrub:** press on the film and drag. The film follows the pointer one to one along the desk (the
  grabbed point stays under the pointer). The sound follows the film, forwards and backwards, its
  speed and pitch the hand's speed, like pulling tape over a head. On release it coasts briefly to
  play speed if it was playing, or stops if paused. It can't be dragged past either end (a short
  rubber band).
- Space plays and pauses. Back (or Esc) rewinds the film into the canister and returns it to its
  place in the row; the camera glides back to the machine.
- **The tape's sound:** an AudioWorklet (`writer-tape`) on the session's AudioContext holding the
  roll's decoded audio (all channels). Playing, it advances at rate 1 and reports its position about
  60 times a second; the film's position comes from it. Scrubbing, the main thread sends the film's
  position and the worklet follows it with a critically damped filter (about 30 ms), reading the
  samples with linear interpolation at that signed speed.

### Clipping

- A tap on a frame's picture (a press that moves under 4 px and lifts within 300 ms) clips it: two
  hairline cuts cross the film at the frame's edges, then a copy of the frame lifts off toward the
  camera with a slight curl and flies to the clips tray, a strip of joined frames lying on the desk
  along the bottom of the view.
- The film keeps its frame (a clip is a copy). The clipped frame gets a small punched notch in its
  near edge, an editor's mark.
- Tapping a clip in the tray sends it back (it flies home and the notch closes). The roll's clips are
  saved with it (`clips: [frame numbers]`).
- No downloads yet.

### Controls

- One dock at the bottom centre, in the Wall's style: words over the picture on hover, fading after
  2.6 s still.
  - Ready: **Record** · **File…** · the Look (Salt · Three inks · Silver · Silver by plate · Night).
  - Recording: **Stop** · the time · the Look.
  - Playing: **Play/Pause** · the time · **Back**.
- Keys: space (record/stop at the machine, play/pause on the desk), Esc (back).

### Saved rolls (dev server routes, `vite-lab-files.js`)

- `GET /__lab/writer/rolls` → `{ note, updatedAt, items: [entry…] }`, newest first.
- `POST /__lab/writer/rolls` with `{ add }`, `{ update }` (clips) or `{ restore }`.
- `PUT|GET /__lab/writer/rolls/<id>/<file>` for `f0000.png`… (pictures), `m0000.png`… (masks),
  `audio.<wav|mp3|m4a|aac|ogg|flac|webm|opus>`.
- `DELETE /__lab/writer/rolls/<id>` moves its folder to `.lab/writer/roll-trash/` (no delete button
  in v1: it exists for the checks and later).
- `?scratch` uses `.lab/writer/scratch/`. `data/writer/` is added to `.gitignore`.
- Entry: `{ id, name, recordedAt, duration, frameS: 1.5, frames, framePx: 512, look, source: 'file'|'mic',
  audio: 'audio.mp3', pattern: <pattern name>, clips: [] }`.

### Hooks for the checks

`window.__writer`: `state()` ('ready' | 'recording' | 'rewinding' | 'playing' | …), `record()`,
`recordFile(url)`, `stop()`, `rolls()`, `open(id)`, `seek(t)`, `scrubTo(t)`, `clip(k)`, `look(key)`.
`scripts/shot.mjs` learns `--page writer`.

## Redirect (David, 2026-12-10, during the build)

Two rulings from David replace parts of the design above. Where they conflict, this section wins.

**1. The strip faces you.** "It would be facing the user, and the strip would be almost the same size
as the plate… The plate would be the frame that's being printed in, and all you see is this thing,
the strip, moving toward the left." The desk machine looked "a bit too flat and a bit too much like a
chemistry lab item… The quality of the 3D item itself needs to look more premium."

- One head-on view replaces the desk, the deck and the two framings. The film runs across the screen
  facing the camera, its pictures about the rig's plate size (about half the window's height). A
  long lens, a few degrees above, no orbit.
- The centre frame sits in the **gate**: a machined black anodised aperture plate in front of the
  film, with a picture window, a slit over the sound strip, polished chamfers, screws and the record
  lamp. Through the window the frame shows the **live plate**.
- **Film-camera motion.** The strip holds still while the frame in the gate is exposed, and the
  sound is written under it. When the frame is done, a shutter closes, the frame keeps its picture,
  and the strip pulls one frame to the left. Printed frames go left, and fresh film comes in from the
  right.
- A plain pale wall a few cm behind catches the film's soft shadow, with light through the sprocket
  holes. No desk, no glow, no vignette.
- Frames are 1024 px: the live plate's own size. A frame's picture is a copy of the live picture at
  its clearest moment, so the printed frame is exactly what the gate showed. Only the frames near the
  gate are kept on the GPU (a ring of layers). Every picture and mask is kept as a PNG.
- Saving, the rolls and playback move into this view. The gate is the playhead, and you drag the
  film to scrub.

**2. A frame only when the figure changes.** "It doesn't have to be every single frame. Let's just
print patterns that change significantly, so we're not printing the exact thing… But of course, the
audio needs to be of the whole thing… That is something we're doing consciously so that it is more
visually appealing to look at."

- A frame holds for as long as the plate keeps its figure, and at least 1.5 s. When a new, settled
  figure differs clearly from the frame's, the frame is printed and the strip pulls. The comparison
  is between the sand's block maps (the rig's legibility pass already makes them), as a correlation.
- A frame's picture is the clearest moment of its own figure. In its first 1.5 s any clearer figure
  may take its place.
- The sound is whole. Each frame's sound strip covers the whole time its figure held, fitted to the
  frame's width: written as a sweep over its first 1.5 s, then squeezed as the frame holds longer.
- A take keeps its frames' start times (`cuts`), so playback can hold each frame for its own time
  and map the film back to the sound.

## Calls I made (David can redirect any)

- Frame = 1.5 s. Frames 512 px. Film black, 8 cm wide, 5.4 cm square pictures.
- The clearest figure of each frame's 1.5 s, not the figure at the instant it closes.
- Desk light grey; deck brushed aluminium and black, after a Nagra or Braun reel-to-reel.
- Fixed camera with two framings, no orbit, no pointer parallax.
- Controls in a DOM dock rather than on the machine.
- Rolls lie in a sliding rack in front of the machine (the builder check showed a row beside it
  would halve the plate on screen); the clips tray runs along the bottom of the Desk view.
- Under 2 s of recording is thrown away.

## Left to the builder

Exact proportions, radii, colours of metals, easing curves and timings within the ranges above, the
digit atlas, the ribbon's segment count, how the array target grows for a long mic recording
(double and copy), and how the frame PNGs are queued.

## Verification

- `npm run check` and `npm run physics-check` still pass (the RigView split must not change the rig).
- Headless shots (`node scripts/shot.mjs --page writer`, Mac GPU) of: ready; recording a synthetic
  song at 3 s, 9 s and 20 s; rewinding; the ejected roll on the desk; playback at start, middle and
  end; mid-scrub; a clip flying and in the tray; every look. Zoomed crops of a frame, the sound strip
  and the canister label. Look for clipped, blank or misaligned parts, overlaps and orange.
- The sound strip lines up with its frame (a click at a known time lands in the right frame).
- The scrub sound is heard forwards and backwards (an offline render of the worklet with a recorded
  drag path, checked for direction and speed).
