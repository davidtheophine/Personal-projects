# Discovery (full-page) — handoff brief

Handoff from the Island DJ prototype (`island-dj-native/`, Expo Go SDK 57) to a new
full-page discovery prototype. This folder is reserved for it. Read all of this before
writing code. The Island DJ code it builds on is in this branch at `island-dj-native/`.
That copy is identical to where the last workspace left off, including the album grid,
real covers, iTunes audio previews and the latest audio/zoom fixes.

## The idea (the user's words)

> Now I want to use a similar idea and make it a full-page mobile discovery design.
> Essentially there would be a full-page view of this kind of grid and you can navigate
> through it not by moving your finger but by swiping around and whatever. The album is
> in the center. That tile would be the focused one.
>
> At the bottom while it's in this explore grid mode, there's a glassy FAB that is
> displaying the genre and the track name or the artist. When the user taps on it, it
> plays the song in a very Spotify kind of player page view. If the user pinches to zoom
> out, then we go back into the genre exploring view.

"This kind of grid" means the infinite album-cover grid in
`island-dj-native/src/components/AlbumGrid.jsx`. "The genre exploring view" means the
2D genre-plane shader in `island-dj-native/src/components/GenreField.jsx`.

## How to read it: three levels

```
Genre map  ⇄  Explore grid  ⇄  Player
 (pinch out ↑ / spread or tap ↓)   (tap the FAB → / swipe down or pinch out ←)
```

- **Explore grid (home).** A full-screen infinite grid of album covers. You swipe it
  directly, with momentum. When it settles, one tile sits exactly in the centre and is
  the focused album.
- **Glass FAB.** A floating glass pill at the bottom that always shows the focused
  album's genre and "Song · Artist". Tap it to play the song and open the player.
- **Player.** A full-screen Spotify-style Now Playing page. Swipe down or pinch out to
  fold it back into the FAB; the audio keeps playing. Skip and back stay within the genre.
- **Genre map.** Pinch out on the grid to zoom out to the four-quadrant genre plane
  (shader + crosshair). Spread or tap there to zoom back into the grid at that genre.

This is a different interaction from the Island version. There, the finger was a
cursor and a magnify lens followed it. Here, the content follows the finger and
focus is whatever sits in the centre.

## Recommended v1

The user prefers you make the calls, list them as assumptions, and get something
running fast. Each item below is one constant or one line to change. Put the
tunables in `src/config.js`.

### Platform and setup
- **Native-first: Expo Go, same stack as `island-dj-native`.** This is all about touch
  feel (momentum, pinch, haptics, glass), and every core piece already exists in native.
- **Now on SDK 58** (upgraded on 2026-10-30, because the user's Expo Go is SDK 58).
  - Versions: React Native 0.88, React 19.3, Reanimated 4.7.1, worklets 0.13,
    gesture-handler 3.3, Skia 2.14.
  - Read https://docs.expo.dev/versions/v58.0.0/ before using any API.
  - Gesture-handler 3 still supports the v2 `Gesture.*` builder as a legacy API, and
    `ExploreGrid` uses it. New gestures can use the v3 hooks instead (`usePanGesture`,
    `useCompetingGestures`, and so on). `island-dj-native/` is still on SDK 57.
- **Seed by copying.** Copy `island-dj-native/` → `discovery-native/` without
  `node_modules`, `dist` or `.expo`. Rename `name`/`slug` in `app.json` and
  `package.json`. Keep `plugins: ["expo-image", "expo-audio"]`.
- **Dependencies.** If `npm install` fails in a fresh worktree, clone an existing
  install instead: `cp -cR island-dj-native/node_modules discovery-native/`. The
  `package.json` files are identical, so this is valid.
- **Real full-screen layout.** Use `useWindowDimensions` plus
  `react-native-safe-area-context` insets. Don't use Island DJ's fixed 402×874 stage
  with `transform: scale`. The grid is full-bleed; the FAB and labels respect the
  safe areas.

### Explore grid: swipe, momentum, centre focus
> **Superseded (2026-10-31), at the user's request (Apple Watch app-grid reference):** the
> grid is now a **honeycomb of round covers seen through a fisheye**. The centre cover is
> the largest; sizes fall off radially, smallest in the corners.
> - The maths is in `src/lib/fisheye.js`. Scale is `min + (1-min)/(1+(d/falloff)²)`, and
>   positions are pulled in by its integral, so covers stay packed as they shrink.
> - The honeycomb lattice and nearest-cell snapping are in `src/lib/board.js`, on a 16×18
>   torus (nearly square in tiles, 16 × 15.6, so it wraps evenly round the globe). Positions
>   are in tiles, so size, spacing and zoom can change live. One album per cell, no repeats.
> - Taps are run back through the globe and the fisheye to find the cover under the finger.
> - **Control panel (2026-10-31, user request).** The top-left button opens live sliders
>   for every knob; they're `TUNING` and `TUNING_CONTROLS` in `src/config.js`.
>   - **Grid:** focus size, spacing, falloff, smallest and corners (and the Square tiles
>     toggle). The defaults are the user's picks: focus 182pt, spacing 16pt, falloff 0.75 tiles,
>     smallest 19% and corners 85% (both 2026-11-03; smallest was 31%).
>   - **Grow into player:** speed, bounce and squaring.
>   - The sliders write one shared value on the UI thread. Closing the panel logs the
>     current values to Metro, ready to bake in as the new defaults.
>   - Spacing stops shrinking at `FISHEYE.spacingFloor`, so small outer covers get room
>     instead of crowding in.
> - **The grow into the player** uses `src/lib/morph.js`. The corners square off across the
>   whole grow (gently at both ends; Squaring biases it later), with a lifting shadow
>   mid-flight. It starts from the centre cover's size at the current zoom. (Superseded
>   2026-11-03: it used to stay round, then square off with continuous iOS corners in 40% of
>   the grow; see "rounds into its orb" below.)
> - **Pinch zoom and the globe (2026-10-31, user request).** One `zoom` shared value (App),
>   1 = the tuned look, from `ZOOM.min` 0.2 to `ZOOM.max` 2 (`src/config.js`).
>   - **In:** everything scales up; at 2× the cover in focus about fills the screen width
>     (7 covers on screen, against 31 at 1×).
>   - **Out:** everything shrinks while the plane curves onto a sphere centred on the cover
>     in focus, and the fisheye relaxes to even sizes. At 0.2× it's a globe, about 181pt in
>     radius, of about 170 covers: squashed edge-on and shaded toward the horizon. Dragging
>     spins it (the covers flow over the sphere under your finger), and throws coast twice
>     as long there (`SNAP.globe`), so a flick spins it like a maps globe.
>   - The maths is in `src/lib/globe.js`: `zoomShape` (how curved, how relaxed),
>     `unproject` (taps) and the pinch's rubber band. `tileStyle` does the projection: a
>     cover's fisheye distance becomes an angle round the sphere, drawn at ρ·sin, squashed
>     by cos along its ray (rotate, scaleX, rotate back), hidden past the horizon.
>   - The sphere's radius puts the board's wrap seam just behind the horizon, so the globe
>     can spin forever without showing it. On the way there, covers fade out by flat
>     distance from the centre (`ZOOM.fadeFrom`/`fadeTo`), before they reach the seam.
>   - Past either end the pinch stretches with resistance and springs back; let go within
>     about 10% of 1× and it settles on exactly 1× (`ZOOM.detent`). The pinch runs alongside
>     the pan, and drags step by the finger's movement since the last sample, so a pinch
>     mid-drag keeps the content under the finger.
>   - Dev link for screenshots: `?zoom=0.2` (combine with `&player=0.45`).
>
> - **Glass-ball covers (2026-10-31, user request; reference photo of a clear glass ball).**
>   Every cover is drawn inside a glass ball. The grid is now one Skia canvas: a picture
>   re-recorded on the UI thread each frame from `tileGeometry` (`src/lib/tileStyle.js`),
>   drawing each cover through `src/shader/glassBall.sksl.js`. The ball magnifies the middle
>   and squeezes the art toward the rim, with colour fringes there, a Fresnel rim mirroring a
>   soft studio (bright floor, lit horizon, soft box), a glint and edge darkening. Even black
>   covers keep an outline on the black grid. Tunable from the control panel's Glass tab;
>   Chromatic is the colour split as a fraction of the refraction, so it keeps its balance
>   when Refraction changes.
>   - Covers load once as Skia images (`useCoverPaints.js`): bundled ones (300px) and the rest
>     at Spotify's 300px size (`ab67616d00001e02…`), so 288 stay light on the GPU; the player
>     still uses the 640px art. One paint per cover, built once, drawn in the ball's own units
>     (the canvas moves and scales to each cover), so nothing is allocated per cover per frame.
>   - `npm run check` compiles both shaders with CanvasKit (Skia's own SkSL compiler, from
>     `node_modules/canvaskit-wasm`) and checks a ball with the glass off draws its cover
>     untouched.
>   - **Square tiles** (the Grid tab's Shape choice, `TUNING.shape`: Circles, the default,
>     Squares, or By zoom; user requests, 2026-11-03/04): each cover a rounded square of glass instead of a ball, through the
>     same shader with its `corner` uniform (`GLASS.tileCorner` 0.42): flat in the middle, so the
>     whole cover shows unbent, curving down at the edge with the ball's rim, reflections and
>     glint. 88% of the ball's width (`GLASS.tileFit`), about its area, so the honeycomb's rows,
>     only 87% of a tile apart, stay clear of each other. The player grows out of the tile
>     (`startShape` in Player.jsx, `coverMorph`'s `startRound`), matching it pixel for pixel at
>     open = 0. **By zoom** keeps balls close up and turns them into tiles as you zoom out (from
>     the globe curvature `GLASS.shapeFrom` 0.1 to `shapeTo` 0.9), all tiles on the globe. A
>     cover's glass shape is baked into its paint, so it goes in 12 steps (`LEVELS` in
>     `lib/coverShape.js`, a paint per step per cover, published with the Shape they were built
>     for so outline and glass always match), while the width eases straight through. Dev links
>     `?tiles` / `?shape=square`, `?shape=zoom`.
>   - **The grow into the player keeps the glass** (user report: closing "renders flat and then
>     the whole refraction glass kicks in"). The player's cover draws the grid's own Skia image
>     through the same shader with an `amount` uniform: 1 = the grid's ball, 0 = plain art.
>     `glassAmount` (`morph.js`) thins it while the cover is still round and reaches 0 before
>     the corners square off, then the 640px art fades in over it (same picture, sharper).
>     Closing runs it backwards, so the art swells into the ball it lands as. Verified: the
>     player held at open = 0 matches the grid pixel for pixel (mean difference 0.3/255).
>   - **The cover rounds into its orb without jumping (2026-11-03, user report: closing "jumps
>     between square and circle").** Three causes, all fixed:
>     - The corner radius was an animated RN `borderRadius`, which Reanimated applies on a
>       slower path than `transform`: burst frames showed it lagging the size by most of the
>       grow, so a full glass ball sat in a near-square clip. Now the player's cover is drawn
>       entirely in its own Skia canvas (`ArtSlot` in `Player.jsx`): clip, glass, the 640px art
>       (loaded as Skia images, `useSharpArt`) and the shadow, from the same values in the same
>       frame. Every strip slot keeps its canvas, so a skip never waits on a new one.
>     - iOS continuous corners snap from a circle to a squircle as the radius drops below ~49%
>       of the side (held frames at 0.37 vs 0.40). Plain circular corners now.
>     - The squaring sat in 40% of the grow, the fast middle of the close spring. It now spans
>       the whole grow (worst 5% step 0.08 of the shape, was ~0.2), and the glass overlaps it:
>       the shader's `corner` uniform makes the lens a rounded square (a ball at 1, a glass
>       tile with a flat middle below), always matching the clip; at 1 it matches the old ball
>       to 1/255. A pinch let go carries its speed into the close, and the grid's own centre
>       cover only shows in the last 4% (`HANDOFF` in ExploreGrid), so nothing peeks out.
>     Dev link `?morphdemo` opens and closes the player every 1.6s, for bursts.
> - **A readable map (2026-11-02, user request; made an explorer, not a tracker, 2026-11-03).**
>   - **Region names** fade in over their clusters as you zoom out (0.85× → 0.55×), like
>     country names on a maps globe, and fade at the horizon, the screen's edges and away from
>     the FAB and the status bar. `scripts/build-regions.mjs` names them: every genre
>     joins a family by name, and each family's biggest patch of neighbouring cells becomes a
>     region labelled at its middle (nudged so no two collide) → `src/data/regions.generated.js`.
>     It also gives each region a `home` (the patch cell nearest its label) and writes `DIAL`.
>   - **An explorer, not a tracker** (the user's call, 2026-11-03): nothing records what you've
>     played. The listening history, its sample, the explored counts ("8 of 28") and the warm
>     tint on explored names were all removed (they're in git history before `6820bc6`).
>   - **Close up nothing is marked** (the user's call): the glass stays clear.
>   - **No lights** (the user's call, 2026-11-03): the globe is evenly lit, nothing dims or
>     glows. (Lights, which lit what you'd heard and then the region in front, and the Map tab's
>     Dim, Glow and Patch sliders are in git history up to `2493415`.)
>   - **On the globe the FAB is a region dial** (below 0.5× zoom), modelled on the Camera app's
>     mode dial: the region in front of you sits on a pane of glass, and its map neighbours sit
>     on the bare black surface either side, dimmer, fading out further off. The glass is the
>     FAB's own, with the same frost and fill (the FAB tab's sliders drive both; the user asked
>     for one treatment): zooming out, the FAB's pane shrinks (`FAB.dialSpring`) to one fixed size,
>     the FAB's height and as wide as the widest name plus the FAB's padding; zooming in, it grows
>     back. On the globe it never resizes (user report, 2026-11-03: resizing it as the dial stepped
>     to a wider name left it blank on the phone), so every name sits in the same slot and a long
>     one takes two lines ("Regional / Mexican", `FAB.dialSplit`; `dialFace.js`). The glass is
>     drawn on whole pixels. The grid's canvas draws it all (`focusRect`, `drawPill`, then
>     `drawDial` on top, like the FAB's label).
>     `RegionDial.jsx` is only its touch surface. (A clear, barely filled version with the names
>     under the glass, refracting at the rim, was tried and dropped the same day: it didn't match
>     the FAB, and on the phone it sometimes vanished.) The one in the
>     glass is always the active one: a swipe steps a name per 34pt of travel (a flick, one more),
>     press-and-hold (a tap of haptics) scrubs; each name slides into the glass as the globe turns
>     to that region's home (`spinTo`, `EXPLORE.spin`). Tap a side name
>     to go there. Spinning the globe by hand turns the dial with it. `DIAL` is the shortest loop
>     through the regions that goes once round the globe west to east (Held-Karp in
>     build-regions), so dial neighbours are map neighbours. On the globe the haptic ticks per
>     region, not per cover. VoiceOver: an adjustable control. Dev links `?focus=bebop` starts
>     over a genre, `?zoom=0.2&dialdemo` steps the dial every 1.6s, `?zoomdemo` zooms out and
>     back every 2.4s.
>   - **Swipe hint** (the FAB tab's Swipe hint toggle, `TUNING.dialHint`, on by default; user
>     request: no icon, only something that shows when you try): a finger on the dial lights up
>     the neighbours, the names follow the finger up to 6pt between steps, with resistance, and
>     each time you arrive on the globe they nudge 12pt toward the next region and spring back
>     (not with Reduce Motion). All in `RegionDial.jsx` (`lean`, `touch`), drawn by `drawDial`.
>   - **The canvas paints its own ground** (`GROUND`, the app background) before anything else,
>     so the glass always frosts something; below the globe it used to sit over pixels the
>     canvas never drew.
>   - **The FAB's glass runs in points** (`drawPill`), so it frosts a 1× copy of what's behind
>     (Skia carries only translation through a runtime image filter); nothing sits under it to
>     show that, since the text is drawn over the glass. For a day (b90fa6f to 27147a3) it ran in
>     device pixels by counter-scaling the canvas, and on the phone it kept vanishing (whole pill,
>     text left behind, persisting across zoom). The cause was a name clash in the frame worklet:
>     the local `px` is the pan (tiles), and it shadowed the pixel density the glass pass was
>     meant to get, so the glass was scaled by how far you'd panned. Near the start (pan 13.5) it
>     rendered, at 4.5×; after spinning the globe the pan could reach 0 (infinite scale), go
>     negative (mirrored) or grow huge (a backdrop texture past the GPU's limits), and the glass
>     failed until the pan wandered back. Reproduced on the simulator by starting a lap of the
>     board away (`?laps=-1`, same view, different pan); fixed by dropping the scale entirely.
>     The shader's `unit` uniform (1 in points) is left from then.
>   - **Region names are printed on the globe**, like a globe's country names: every letter is
>     its own outline (SF, via Skia), placed each frame through the covers' own fisheye and globe
>     projection with that spot's local stretch and turn (`drawLabels` in ExploreGrid), so a
>     name bends over the sphere, squashes toward the horizon and swings round as you spin it.
>     Tracked white capitals sized by region, with a soft dark halo; just the names.
> - **Not done yet (from the 2026-10-31 motion audit):** skip/back swaps the player's title
>   with a blink (`Player.jsx`, `textIn`); the player background crossfades both ways at once,
>   so the grid shows through mid-skip; skip cuts the player art instantly (`transition={0}`);
>   the 1× zoom detent has no haptic.
>
> The swipe, glide and snap mechanics below still apply.

- **Reuse from `AlbumGrid.jsx`:**
  - torus wrap math (each tile's position is wrapped `mod boardW/boardH` in its worklet);
  - `genreForCell` (sheared assignment, so no adjacent duplicates even across the wrap);
  - `initialPan` (open centred on the current album);
  - the Tile split into `sizeStyle` (layout, recomputed only when size changes) and
    `dynStyle` (per-frame transform only);
  - the centre vignette;
  - the radial intro, played once per session.
- **Tile size.** About 3 columns visible: pitch ≈ 128pt, tile = pitch − gap.
- **Board size.** 12×7 is too short vertically at this size, so grow the rows
  (e.g. 12×10). All tiles stay mounted so covers never swap (no flash).
- **Pan.** `Gesture.Pan()` with content following the finger 1:1:
  `panX = startX − translationX`.
- **Release.** Project the throw with UIScrollView-style deceleration: projected pan
  ≈ `pan − velocity × 0.5s`. Round it to the pan that puts the nearest tile's centre
  at the screen centre, then `withSpring(target, { velocity, ...SNAP_SPRING })`. The
  spring carries the gesture's velocity, so the throw flows into the snap. No clamping
  (it's a torus).
- **Focus visuals.** Same Gaussian falloff as the Island lens, but measured from the
  **screen centre** instead of the finger: `e = exp(−d²/R²)` → scale `1 + e·FOCUS`,
  plus shadow and zIndex. The neighbours fall off radially.
- **Focus changes.** A `useAnimatedReaction` computes the centre cell index. When the
  index changes, `runOnJS(onFocus)(idx)` fires one `Haptics.selectionAsync()` and
  updates the FAB label. Only on change, never per frame.
- **Taps.** Tapping a non-centre tile springs it to the centre. Tapping the centre tile
  does the same as tapping the FAB.
- **Start state.** Open on Frank Ocean · White Ferrari (`INITIAL_CURSOR`), paused.

### Glass FAB
- **Glass.** Use `expo-glass-effect` (`GlassView`, iOS 26 Liquid Glass; check
  availability and the v58 API). Fall back to `expo-blur` `BlurView` (`tint="dark"`).
  Both are in SDK 58's bundled modules and are installed at `~58.0.5`, the versions in
  `node_modules/expo/bundledNativeModules.json`.
- **Content.**
  - Line 1: genre (semibold).
  - Line 2: `Song · Artist` (grey `#9a9a9f`).
  - Optional small cover thumb.
  - A `Waveform` while audio is playing.
- **Label changes** crossfade quickly (around 120ms) when focus changes.
- **Tap.** Plays the focused track and morphs the FAB into the player. Use one
  spring-driven `open` progress (0→1) that interpolates
  left/top/width/height/borderRadius. This is the same pattern as `DynamicIsland.jsx`
  and is interruptible.

### Player page (Spotify-style)
- **Reference.** The user's screenshot of Spotify's Now Playing screen is the target
  look. It isn't in the repo (it contains album art). Top to bottom:
  - Header: chevron-down on the left, the context title centred (the genre name, where
    Spotify shows "Liked Songs"), ••• on the right.
  - A large square cover, full width inside about 20pt margins.
  - Title (bold, about 24pt) and artist (grey), left-aligned, with a green "liked" check
    on the right.
  - A thin scrubber with a white thumb: elapsed time on the left, remaining (−m:ss) on
    the right.
  - Shuffle · prev · a large white play/pause circle · next · repeat.
  - A bottom row: the output device in green · share · queue.
  - A "Lyrics" card peeking up from the bottom edge (decorative in v1).
- **Background.** A solid colour taken from the cover, darkening slightly toward the
  bottom (in the screenshot, the cover's green).
  - Compute the colours once at build time (e.g. a small Python/PIL script over
    `assets/covers/*.jpg`) into `src/data/coverColors.generated.js`.
  - Draw the gradient with Skia's `LinearGradient`. Skia is already installed, so no
    new dependency.
- **Scrubber.** A real 0:30 scrubber driven by expo-audio status. Add a small progress
  subscription to `AudioEngine`: the active player's `playbackStatusUpdate` gives
  `currentTime`/`duration`. Draggable to seek.
- **Prev/next stay within the genre** (the user's call).
  - Every Noise has one song per genre, so skip and back go to the *most similar* genre:
    the neighbouring album along the board row. The board is laid out by genre map
    position (`stepAlong` in `src/lib/tracks.js`).
  - Recentre the grid on the new album, so the grid has moved when you come back.
  - More songs per genre would need each genre's Every Noise page (many artists each).
    See question 4.
- **Back to the grid:** swipe down (Pan on translationY, velocity-aware) or **pinch
  out** (the user's call).
  - Both reverse the morph back into the FAB, and the audio continues.
  - Pinch out means "one level up", the same gesture that takes the grid up to the genre
    map. See question 5.

### Pinch out to the genre map (semantic zoom)
> **Superseded (2026-10-31), at the user's request:** pinching out now curves the grid into
> a globe of every genre (see the explore grid above) instead of crossfading to the genre
> map. If the genre map comes back, it could sit beyond the globe or be its own mode.

- **Gesture.** `Gesture.Simultaneous(pan, pinch)`. While pinching, set
  `pitch = basePitch × scale`, anchored at the focal point. That's the same anchor math
  as the Island long-press zoom: `pan' = (focal + pan) × P' / P − focal`.
- **Release.** Scale below about 0.6 commits; otherwise spring back. On commit, the
  tiles keep shrinking and fading while the full-screen `GenreField` fades and zooms in,
  with the reticle at the focused album's genre `(x, y)` from `GENRE_POINTS`.
- **In the genre map.** Use the existing drag-the-reticle interaction, the nearest-genre
  label and the haptic on each genre change (see the reaction in `island-dj-native/App.js`).
- **Back to the grid.** Spreading or tapping zooms back in, centred on that genre's
  album (the `initialPan` logic).
- **Done (2026-10-31): the board is laid out by genre.** Each cell holds a different
  album, placed by its genre's position on the Every Noise map (see "The catalogue"
  below), so zooming out has spatial meaning. The genre map for M3 should plot `x`/`y`
  from the catalogue, which is Every Noise's map, rather than the old four-quadrant
  plane.

### Audio
- **Reuse** `src/audio/audio.js` (`AudioEngine`: two-player crossfade,
  `play`/`stop`/`toggle`/`prepare`) and `AudioProvider.jsx` as-is. The previews are
  30s iTunes clips from `src/data/previews.generated.js`.
- **Browsing is silent**, with haptics only. Preload the focused tile's clip once it
  settles, with a debounce of around 140ms. Never preload on every crossed cell (see
  lesson 3).
- **FAB tap** calls `audio.play(idx)`. The player's play/pause calls `audio.toggle(idx)`.
  Nothing autoplays at launch.
- **To ask the user:** should the focused tile auto-preview after a short dwell? (The
  Island version made long-press the play gesture.)

## Reuse map (`island-dj-native/` → `discovery-native/`)

| As-is | Adapt | Drop |
|---|---|---|
| `src/data/genres.js`, `covers.generated.js`, `previews.generated.js`, `assets/covers/*` | `AlbumGrid.jsx` → `ExploreGrid.jsx` (swipe + snap + centre focus) | `DynamicIsland.jsx`, `CompactContent.jsx`, `GridScreen.jsx` |
| `src/audio/audio.js`, `AudioProvider.jsx` | `GenreField.jsx` → full-screen genre map | `ExpandedContent.jsx` (use it only as a scrubber/transport styling reference) |
| `src/shader/genreField.js`, `src/config.js`, `src/lib/mapping.js` | `App.js` → full-screen root: mode `'grid' \| 'genre'` + player overlay | `SegmentedControl.jsx`, `ControlPanel.jsx` (keep `Slider.jsx` if you want dev sliders) |
| `CoverPreloader.jsx`, `Waveform.jsx`, `babel.config.js` | `DynamicIsland.jsx` → reference for the single-progress morph + spring constants | `assets/home.png`, `album.png`, `grid-icon.png` |

## Lessons learned (each one cost a round with the user)

1. **Images: use `expo-image`** with `cachePolicy="memory-disk"` and `transition={0}`,
   and keep `CoverPreloader` mounted at the root. In Expo Go, React Native's core
   `<Image>` re-fetched every cover from Metro on each mount. That showed as row-by-row
   loading and a full reload on every reopen.
2. **Don't swap a working image path for a rendering refactor you can't verify.** A
   stack of absolutely-filled covers once rendered blank on device, and the user lost
   their album art.
3. **Audio (`expo-audio`) has three proven failure modes:**
   - `play()` before a remote clip has loaded doesn't reliably start. That's why
     `_startWhenReady` waits for `isLoaded`.
   - `seekTo` can throw on a clip that hasn't loaded, which skipped `play()` when both
     were in one `try`. Guard each call separately and call `play` first.
   - Back-to-back `replace()` calls thrash the loader, and the next play is silent.
     That's why preloads are debounced.

   One bug is still open: after navigating far across the grid, a long-press was
   sometimes silent. The debounced-preload fix is unconfirmed on device.
4. **The catalogue (2026-10-31)** comes from `scripts/build-catalogue.mjs`, using no
   credentials. It's 288 albums, one per board cell:
   - the 48 curated in `src/data/curated.js`: covers bundled, iTunes previews;
   - plus 240 genres sampled evenly across **Every Noise at Once** (everynoise.com),
     the map behind Spotify's "The Sound of Everything" playlist, which the user asked
     for. That map has one track per genre; the sample takes the most prominent genre
     in each of 20 × 12 equal-count regions.
   - Each track's title, artist, 640px cover URL and 30s preview come from its public
     Spotify embed page. The covers are hotlinked (cached by expo-image), not committed.
   - All 288 are laid out by map position: 24 rows by y, each sorted by x.
   - Then run `scripts/cover-colors.py` for the player colours.
5. **The old fetch scripts are gone.** They used Spotify Client Credentials and iTunes,
   and would overwrite the generated files. The curated covers are already in
   `assets/covers`. Never paste credentials into chat.
6. **Skia/SkSL.** `fragCoord` is top-down (no y-flip). Shader compile failures can't be
   caught headlessly: `GenreField` falls back to a flat `#062712` fill on device. Drive
   uniforms on the UI thread (`useClock` + `useDerivedValue`).
7. **Reanimated 4.** `react-native-worklets/plugin` must be the **last** Babel plugin.
   Keep per-frame work transform-only; split layout styles from per-frame styles.
8. **Installs.** On SDK 57, `npx expo install` once hoisted a wrong-major transitive
   dependency (`expo-asset@58`) and broke Metro.
   - On SDK 58, `expo-asset` and `expo-font` are direct dependencies. `expo-doctor`
     requires them as peers of `expo-audio` and `@expo/vector-icons`, and listing them
     directly pins the top-level copy.
   - After any install, check `npm ls expo-asset`, then run `npx expo-doctor`.
9. **Motion taste.** The user wants Apple-like springs:
   - a lively open (`{ stiffness: 300, damping: 24 }`);
   - a critically damped close with no overshoot (`{ stiffness: 300, damping: 35 }`);
   - interruptible, single-progress morphs.

   Small fades of about 150–180ms. Respect reduced motion.
10. **Gesture claiming.** Interactive surfaces need `Gesture.Race(Pan, Tap)` so taps
    don't fall through to background "tap to dismiss" handlers.
11. **Look at it before handing it over.** A clean `npm run export` and the bundle
    smoke test only prove it compiles. M1 passed both and still rendered a black screen
    on the phone (see lesson 12). Screenshot the real app on the iOS Simulator instead:
    1. Get the simulator build of Expo Go for this SDK from
       `https://api.expo.dev/v2/versions/latest` (`sdkVersions["58.0.0"].iosClientUrl`).
       Extract it and `xcrun simctl install <udid> <Expo Go.app>`.
    2. Start Metro on a spare port and run `xcrun simctl openurl <udid> exp://127.0.0.1:<port>`.
    3. Before the first launch, skip Expo Go's onboarding sheets with
       `xcrun simctl spawn <udid> defaults write host.exp.Exponent EXDevMenuIsOnboardingFinished -bool true`,
       then the same for `ExpoGoOnboardingFinished`.
    4. Take the screenshot with `xcrun simctl io <udid> screenshot out.png`.

    Feel (gestures, haptics) is still judged on the user's iPhone. After each change,
    give the user a short feel-check list naming the knobs.
12. **React Native removes APIs silently.** `StyleSheet.absoluteFillObject` no longer
    exists, and spreading it is `{...undefined}`. The grid collapsed to zero height and
    rendered black, and the label lost its centring. Use `StyleSheet.absoluteFill`.
    `src/stylesheet.test.mjs` (`npm run check`) fails if the app uses any `StyleSheet`
    member the installed React Native doesn't export.
13. **Restart Metro after any install or upgrade.** A server started before a dependency
    change keeps serving the old module paths, for example "Unable to resolve module
    …/metro-runtime/…/empty-module.js". Stop it and run `npx expo start --clear`.

## Milestones (each one feel-testable on device)

- **M1. Built on 2026-10-27; waiting on the on-device feel check.**
  - Seed `discovery-native/`.
  - Full-screen explore grid: swipe with momentum, snap to centre, focused centre tile,
    a haptic per focus change.
  - A plain FAB showing genre and "Song · Artist".
  - As built:
    - `src/components/ExploreGrid.jsx` and `src/components/FocusLabel.jsx`. The pure
      logic is tested with `npm run check`:
      - grid maths in `src/lib/board.js`;
      - touch decisions in `src/lib/touch.js`;
      - tile styling in `src/lib/tileStyle.js`;
      - the label throttle in `src/lib/throttle.js`.
    - All tunables are in `src/config.js` (`GRID`, `FOCUS`, `SNAP`, `TAP`, `HAPTICS`,
      `FAB`).
    - Gestures are `Gesture.Race(pan, tap)`.
      - A touch on a moving grid stops it.
      - A quick tap slides the tapped tile to the centre. That works on a resting grid,
        and while another tapped tile is still sliding in (the newer tap wins).
      - A gap under `TAP.restPx` counts as resting.
    - Hidden tiles all return one shared `PARKED` style object, so Reanimated skips
      their updates.
    - The label changes at most once per `FAB.fadeMs` and always ends on the settled
      album, so fast swipes can't stack crossfading labels. Haptics stay one per focus
      change.
    - Release projects the throw (`velocity × SNAP.throw`), rounds to the nearest tile
      and rides a critically damped spring with ω = 2 / throw. That pairing starts at
      the release speed and only slows down. Keep it if you change the throw.
- **M2.**
  - Glass FAB. Reworked on 2026-10-31 at the user's request ("the FAB is expanding too fast…
    keep it at one size"):
    - **One fixed size** (`FAB.width` 272pt, `fabRect` in `src/lib/fab.js`). A long label ends
      in an ellipsis; only the text moves.
    - **The glass is a shader**, not a system view: the explore grid draws it in its Skia
      canvas as a backdrop pass over the covers (`src/shader/glassPill.sksl.js`). It's clear
      in the middle, bends the covers under its rounded rim with a faint colour split, is
      frosted and filled in toward a dark grey for legibility, and catches a hairline of
      light. It works on any iOS (no Liquid Glass needed). The control panel keeps
      `Glass.jsx` (frosted).
    - **Tunable:** the control panel's FAB tab sets its Frost (blur) and Opacity (fill). On
      that tab the panel sits above the pill and the FAB stays up, so you see what you tune
      (`fabAway` in App; dev link `?panel=FAB`). The panel's tabs: Grid, Grow, Glass, FAB.
    - **The label** (`FocusLabel.jsx`) comes in from the way the focus moved on the board
      (`focusStep` in `board.js`): drops in from above after a swipe down, rises from below
      after a swipe up; left and right count as up and down in reading order. 10pt slide,
      220ms strong ease-out, the second line 40ms behind, the old label leaving the same way in
      140ms. Interruptible (three rotating slots). Reduce Motion: crossfade only. Dev link
      `?labeldemo` drives it in the simulator.
    - **Close up it's a control** (2026-11-03): it gives to 0.97 under the finger and leans up
      to 8pt the way it's dragged (the glass and the label together: `fabPress`, `fabDX/DY`).
      Swipe it up, down, left or right and the grid glides off that way, as if flicked (the
      board moves with the finger), 1.5 to 7.5 tiles, setting off at the swipe's speed; tap it
      and it goes any way (`SHUFFLE`, `shuffleTarget` in board.js, tested). It used to pass
      taps through to the cover under it, which always moved you down. Dev link `?shuffledemo`
      swipes it up, right, down, left, then taps. On the globe it's the region dial (above).
  - **Player built on 2026-10-31, with simulated playback (no audio yet), as the user
    asked. Waiting on the on-device feel check.**
    - **Opening:** tap the centre cover. `Player.jsx`'s cover is that cover, grown. One
      `open` value (0 to 1, spring) moves it from the round grid cover to the square art,
      while the gradient sheet fades in and the grid sinks back.
    - **Closing:** pinch the art in to fold it back (`PLAYER.pinchCommit`), or tap the
      chevron.
    - **Playback:** simulated on the UI thread (`useFrameCallback` in `App.js`), with a
      draggable scrubber.
    - **Next and previous slide the art** along a strip (the cover leaves left, the next comes in
      from the right; reversed for previous); swipe the art sideways to do it by hand (a flick,
      or a drag past a quarter of the way). The title and genre don't animate: they switch to
      the new song the moment you skip (user request, 2026-11-03; they used to fade and slide
      in after the art landed, which read as slow). The strip re-centres in the
      frame the song changes, so nothing jumps; the background fades the new colour in over the
      old, so it never dips. Dev link `?player&skipdemo` presses next every 1.6s.
    - **Skip and previous:** they go to the neighbouring genre along the board row
      (`src/lib/tracks.js`). Previous restarts the song after 3s. At the end of a song,
      the next one along plays.
    - **The grid follows skips:** while the player is up, the grid jumps to the new
      album behind it.
    - **Closing doesn't stop the song**, as in Spotify.
    - **Background colours:** taken from the covers by `scripts/cover-colors.py`.
    - **Remaining:** wire up real audio (`src/audio/` is ready), and swipe-down to close
      if wanted.
- **M3.** Changed by the user (2026-10-31): pinch zoom in and out of the grid, out to a
  globe. **Built, simulator-checked; waiting on the on-device feel check** (simctl can't
  pinch). The genre-blocked board is done too (the catalogue).
- **M4.** Polish:
  - match Figma frames if the user has any;
  - motion and haptics tuning;
  - interrupting gestures mid-spring;
  - reduced motion.

## Questions for the user (genuine forks; don't block M1 on them)

1. Are there Figma frames for the grid, FAB or player? Earlier screens were matched
   pixel-for-pixel to the user's Figma.
2. Should the focused tile auto-preview audio after a dwell, or stay silent until the
   FAB is tapped?
3. Should the board be grouped by genre (recommended, so zooming makes sense spatially)
   or stay fully scattered?
4. Skip/back "within the genre": the neighbouring (most similar) genre, which is the
   current choice, or more songs from the exact same genre (fetch each genre's Every
   Noise page)?
5. Pinch out on the player: back to the explore grid (the assumption) or straight to the
   genre map?

## Running and verification

```bash
cd discovery-native
npm run export              # must print "Exported: dist"
npx expo start --port 8099  # bundle smoke test, then in another shell:
curl -s -o /tmp/b.js -w "%{http_code} %{size_download}\n" \
  "http://localhost:8099/index.bundle?platform=ios&dev=true&hot=false"
grep -c '"type":"TransformError"' /tmp/b.js   # must be 0
npx expo start              # on device: scan the QR with the iPhone Camera → Expo Go (--tunnel off Wi-Fi)
```

Expect HTTP 200 and a multi-MB body. Don't grep the bundle for "Unable to resolve
module": React Native bundles that string as a LogBox template, so it gives false
positives.
