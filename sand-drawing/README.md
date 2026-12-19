# Sand Drawing

Draw in hyper-real, almost-wet sand with your finger. Pull the sea down from the top of the
screen and a wave runs up the beach, washes over what you drew and smooths it away.

One Expo app (SDK 58). It runs in the browser **and** in Expo Go on the iPhone from the same
code. The rendering is plain WebGL2 through `expo-gl`, so the shaders you tune on the web are
exactly the ones the phone runs.

```
npx expo start          # then press w for the browser, or scan the QR with the iPhone camera
```

**Learning how it works:** `npm run learn`, then open http://localhost:4173. It's a field guide
to the shaders, the physics and the design decisions, with five live experiments. The first is a
small teaching shader; the other four run the app's own engine and shaders from `src/engine/`,
with your settings, so they look the way the phone does.

## Share it

The `npx expo start` QR only opens on **your** iPhone: Expo Go on a physical iPhone opens a
development server only when it's signed in to the same Expo account as the computer serving it.
To let anyone try it, publish it instead:

```bash
npx eas-cli@latest init     # once: links the project to your Expo account
npm run share               # each publish: prints the QR and the link
```

Anyone with **Expo Go** from the App Store points their iPhone camera at the QR and taps *Open in
Expo Go*, or taps the `exp://` link if they're already on their phone. They don't need an Expo
account, and your Mac doesn't need to be on. Run `npm run share` again to ship a change; people
get it the next time they open the app. `share.json` is this prototype's entry for the page that
lists them all, and `share.png` is its picture.

## Using it

| | Phone | Browser |
|---|---|---|
| Draw | one finger anywhere; press longer or move slower for a wider, deeper line | drag with the mouse |
| Press a dent | hold a finger still: it keeps sinking | hold the mouse button |
| Draw with the stick | tap the driftwood to pick it up, then draw; its tip rides just above-left of your finger. **Put down** drops it | the same, with the mouse |
| Move the stick | drag it where it lies | drag it |
| Save a picture | the bottom-right button saves the beach to Photos | downloads a JPEG |
| Wave | drag down from the band just below the status bar (where the water is), let go past ~30% or flick | drag down from the top, or a two-finger trackpad swipe, or `W` |
| Full wash | two-finger swipe down anywhere | `W` |
| Clear instantly | panel → Clear | `C` |

Release a pull early and the water slides back, erasing only what it reached.

**The stick.** A piece of bleached driftwood lies at the bottom of the beach. Tap it and it lifts
and turns in your hand; from then on you draw with its tip: a narrow, crisp line that hardly
changes width with pressure (Draw → Stick tip). The tip rides 62 pt up and to the left of your
finger, the way a pencil sits in a right hand, so you can see it cut the sand (near the left edge
it turns so the tip stays on screen). Held, it throws a long golden-hour shadow that starts at
the tip. **Put down** drops it with a little bounce, and it leaves a faint dent where it lay.
Dragged where it lies, it trails behind your finger like a towed log and scuffs a faint track. A
full wash floats it a little way up the beach and back and leaves it dark and wet; idle laps
don't move it. Draw → Stick hides it.

**Light.** Cloud shadows drift over the beach (Light → Clouds, Cloud size, Cloud speed): soft
edged, hundreds of pt across, taking the sun's glints, caustics and glitter with them as they
pass. The water glitters: tiny wavelets flash the sun at you for a blink, carried with the
flow, thickest in the churned-up water behind the edge (Water → Glitter); tilting the phone moves
them.

Drawing pushes sand aside: ridges pile up along both sides of a groove (Draw → Pile-up), a
heap rides in front of your finger and is left where you lift it, and pressing in place pushes
a ring of sand outward. On the phone you feel it: a soft press on touch-down, then a light fizz
of irregular crisp ticks as you drag (finer and denser with the stick), and a slow pulse as a
held finger sinks (Draw → Haptics).

**The water is felt too** (Wave → Haptics): pulling the sea ratchets one tick per 26 pt and
clicks once at the point where letting go becomes a full wash; a wash lets go with a heavy thump,
then a rush that thins out as the run-up slows, one soft beat at the turn and the light fizz of
the backwash, quickest mid-drain, fading as the water reaches the sea. Bigger idle laps tap
softly as they arrive. If the water reaches the line you're drawing you feel a crisp tap, fizz
while it's under the moving water, and a soft beat as it leaves.

While you draw, the sea keeps washing in and out at the top, slowly and never quite the same
twice: each wave arrives at its own moment and strength (now and then a set of bigger ones),
pushes the water up the sand, and the water slides back a little past its resting line before
the next one comes (Wave → Idle laps sets how lively it is, Wave → Lap reach how far up the
beach they come). There is only ever one waterline. A full wash flows over the bottom of the
screen, then its momentum carries it all the way back past the line and off the top of the
screen, and the sea slowly washes back in. Holding the sea, the water bulges under your finger,
follows it sideways and keeps sloshing. An arriving wave finds your drawing first: the grooves are low, so water races ahead along
your lines (further the faster the wave is coming) and fills them a moment before the wave
itself takes them. When the water ebbs it drains off the high spots first and lingers in the hollows (ripple
troughs, grooves), so the edge frays as it goes and the foam is dragged back in streaks. After a
wash the beach is exactly as it was before you drew on it: it shines for a moment and is dry
again within the Wet → Dries in time (3 s by default).

The bottom-left button opens the **control panel**: presets (Your tune, which is the default
and was tuned on David's phone, then Golden hour, Dry ripples, Wet shore and Dark wet, matched
to the mood board) and a tab per part of the look: Sand, Wet,
Light, Draw, Wave, Water, Foam, View. Closing the panel logs the values that differ from the
defaults to the Metro terminal as `[sand-params] {...}`; paste them into `PARAMS` in
`src/config.js` to bake them in.

On the phone, tilting it moves the glints and the wet sheen (View → Tilt glints). Shaking it
opens Expo Go's dev menu; that's Expo Go, not the app.

## How it works

The beach is a few textures the GPU rewrites (`src/engine/`):

- **State** (RGBA16F, one texel per pt): the groove being carved (MIN-blended), the
  accumulated height of berms and finished grooves (ADD-blended), how long ago the water left,
  and leftover foam. When a stroke ends, a collapse pass bakes it in, so later strokes cut
  through old berms and push sand into old grooves.
- **Stamps** (`strokes.js`, `stamp` shader): a capsule per finger segment carves the groove;
  a ridge of pushed-up sand runs along both sides through a window that telescopes across
  segments, so berms are seamless. Lifting the finger leaves a small heap ahead of it. Wet sand
  holds crisp walls, dry sand slumps.
- **The sea** (`wave.js`, `swash` shader): one body of water with momentum. Its edge is a row
  of 14 points across the shore, each with a position and a speed, moved by forces (integrated
  at 240 Hz):
  - **On the sand:** gravity down the slope pulls the water back, more the further up it is, so
    a small lap is gentle and a full wash comes back fast; the bed drags on it a little.
  - **Past the resting line:** water running back into the sea is braked hard, then the sea
    refills slowly.
  - **Neighbouring points** pull on each other, so the edge stays smooth and a push spreads.
  - **Waves are pushes:** smooth force pulses at irregular times and strengths, arriving a
    little sooner or later and harder or softer along the shore. A full wash is one big push,
    sized so the water flows past the bottom of the screen. A finger holding the sea is a stiff
    spring to where it's pulled, strongest under the finger.

  Because everything is a force, no speed ever jumps. The shader draws the edge as a smooth
  curve through the points (Catmull-Rom) with small lobes and cusps that slide along the
  shore. What the edge looks like is eased in time per point, never switched on its
  instantaneous speed: whether it's draining, the water lingering in hollows, the size of its
  lobes, how fresh its foam is. The edge is layered like a real swash: a thin glassy lip, a
  strip of clear bubbly water, then a lacy foam band that wanders and breaks along the edge.
  The sim and the render use the same swash function, so the water you see is the water that
  erases.
- **Sim**: a wave is a hard reset. Wherever the water reaches, the sand settles straight back
  to the untouched beach in a fraction of a second (Wave → Erase sets how fast), with nothing
  smeared along with the flow; then it dries evenly. Leftover foam on the sand is off by default
  (Foam → Linger).
- **Derive**: when heights change, it computes slopes, cavity AO and a soft heightfield shadow
  toward the sun, off the per-frame path.
- **Render**: per-grain shading (each grain a lit dome, which is what gives sand its salt and
  pepper), mid-scale lumps, wet darkening, water film and puddles, glints, crumbs on the
  berms. Then the water (refraction, turbidity, rippled sky reflection, caustics, glitter), the
  foam (a sheet full of bubble holes, banded along the edge), the stick on top, and a neutral
  tone map.
  - *Cloud shadows* are thresholded noise drifting with the wind; they scale the direct sun
    everywhere it's used (sand, glints, caustics, glitter, foam).
  - *Glitter* is one candidate facet per 1.9 pt cell, carried with the water: a gaussian random
    tilt (choppier where the water is churned up) on top of the ripple normal, re-rolled every
    0.1-0.3 s, flashing when it lines the sun up with the eye.
  - *The stick* (`stick.js`, pure and tested) is an axis from tip to butt with heights, drawn as
    a tapered, bowed capsule with a cylinder normal, bleached wood with fibres raised in a
    normal map, and warm light bounced up from the sand. Its shadow is exact: the ray from each
    bit of sand toward the sun against the axis (closest approach of two lines), with a penumbra
    that widens with height.
- **Haptics** (`src/lib/`): `fizz.js` is the light fizz (a Poisson train of selection ticks, never
  closer than 18 ms); `drawHaptics.js` drives it by travel, `waterHaptics.js` reads the wave
  timeline every frame. Both are pure and tested against a fake Taptic Engine.
- **Save to Photos**: expo-gl's `takeSnapshotAsync` reads the engine's offscreen render target
  (so the buttons aren't in it) into a JPEG, `expo-media-library`'s `Asset.create` adds it with
  add-only access. On the web, `savePhoto.web.js` reads the target back and downloads it.

## Verifying changes

```
npm run check                      # unit tests + shader lint
npm run shot -- --url "http://localhost:8081/?demo=sun"          # headless browser still
node scripts/edge-trace.mjs --url "http://localhost:8081/" --why  # how smoothly the edge moves
npx expo export --platform ios     # bundles cleanly
```

`scripts/edge-trace.mjs` steps the sea by hand at 60 Hz in the browser and reads the real
shader's water edge along the whole shore every step (`engine.traceEdges`), for the idle laps,
a wash, a pull and a short pull. It reports snaps (the edge changing speed by more than 60 pt/s
from one frame to the next), pops (jumps), the biggest change and how far the laps reach;
`--why` says what the sea was doing at the snaps (0 idle, 1 held, 2 a wash running up, 4
washing back), `--where` shows the worst ones. A full wash accelerates and brakes hard, so it
shows snaps even when smooth: watch its pops and `d2max`.

`scripts/shot.mjs` drives headless Chrome (software WebGL2) at phone size. It fails on any
shader or console error or a blank frame. Options: `--dpr 3`, `--draw` (scribbles with the
mouse), `--wave` (presses W), `--pull 330` (drags the sea down), `--seq "1,3,6"` (more shots
after N seconds), `--stick` (taps the stick and writes with it; the shot is mid-stroke),
`--putdown`, `--drag` (drags the lying stick by one end), `--save` (presses Save and writes the
JPEG it made next to the shot).

**Dev links** work in the browser (`?…`) and in Expo Go
(`exp://<host>:<port>/--/?demo=sun&wave=0.3`):

| | |
|---|---|
| `demo=sun` | trace the demo drawing at launch |
| `wave=0.3` | freeze a full wash at 30% of its timeline (no erasing) |
| `preset=dry` | `golden`, `dry`, `wetshore`, `darkwet` |
| `p=wetness:0.9,sunHeight:40` | set any params |
| `panel&tab=Wet` | open the panel on a tab |
| `stats` | fps and the GPU probe |
| `slowmo=0.25` | run the sea in slow motion (`node scripts/film.mjs` films it frame by frame) |
| `stick=held` | start with the stick in hand |
| `save` | save a photo once the first frames are drawn; logs `[sand] saved photo` to Metro |

**Seeing the phone's real frames:** run `npm run frames` on the Mac, then panel → Send. The
phone posts what its GPU drew to `../.context/phone/` as PNGs (it must be on the same Wi-Fi,
not `--tunnel`).

**iOS Simulator:** its OpenGL ES is Apple's *software* renderer, so a full-resolution frame of
this shader takes a long time. Screenshot it at `?p=renderScale:0.25`. A magenta screen in a
dev build means the GL view isn't presenting (the magenta backdrop sits behind it on purpose).
