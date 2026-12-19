# Focus grid: handoff for the 3D badges prototype

You're building a grid of David's 3D badges that works like the album grid in
`discovery-native`: an endless honeycomb you drag around, where the badge at the centre of the
screen is in focus (biggest, on top) and the others shrink away from it. This brief is
everything that grid learned over a couple of weeks of tuning on David's iPhone, minus the
parts you don't need (the globe, the region map, the dial, the player's glass morph).

- **The reference:** `discovery-native/` in the personal-projects repo, branch
  `davidtheophine-wealthsimple/spotify-canvas-discovery-issue`, at commit `d72a2b6`. On
  David's Mac it's at `~/conductor/workspaces/personal-projects/jackson/discovery-native`.
  It's Expo SDK 58, React Native 0.88, Reanimated 4.7 with worklets 0.13, Gesture Handler 3.3
  (its legacy `Gesture.*` builder), and React Native Skia 2.14. It runs in Expo Go.
- **`lib/` here** holds the grid's layout and gesture maths as plain modules with no
  dependencies, so you can copy the folder into the badge project as it is. `npm test` runs
  30 tests. `itemLayout` was checked against the original renderer's geometry: identical, to
  the bit, across the whole board.

## 1. The interaction

- **The board:** a full-screen honeycomb on an endless board. It wraps both ways, so a drag
  never hits an edge.
- **Focus:** the badge nearest the screen centre is in focus. It's the largest, drawn last, and
  has a soft shadow.
  - Sizes fall off smoothly with distance (a fisheye).
  - Toward the screen's corners, badges shrink and fade further.
- **Drag:** the board follows the finger 1:1.
- **Flick:** it coasts, then lands with a badge exactly at the centre. It never bounces, and it
  never speeds up after the finger lets go.
- **Touch while it's moving:** it stops where it is, like a scroll view.
- **Tap another badge:** it slides to the centre in about 400 ms with no bounce.
- **Tap the badge in focus:** open it. That part is yours to design.
- **Each change of focus:**
  - One selection haptic, at most one per 40 ms, so a fast flick doesn't queue ticks.
  - The label in a pill at the bottom updates. It pushes in from the way the focus moved: it
    drops in from above after a swipe down and rises from below after a swipe up.
- **On launch:** a radial reveal from the centre, played once. It waits for the badges on
  screen to load, or 1.5 s, whichever comes first.
- **Reduce Motion:**
  - Skip the intro.
  - Tap-to-centre becomes a 160 ms ease-out.
  - Drags and glides stay, because they continue the user's own gesture.
- **Optional, a pinch to zoom:**
  - Zooming in shows fewer, bigger badges; zooming out shows more, smaller ones.
  - It rubber-bands past either end and springs back.
  - Letting go within about ±10% of 1× settles on exactly 1×.

## 2. The model (`lib/lattice.js`, `lib/fisheye.js`, `lib/layout.js`)

**Everything is measured in tiles, not points.** 1 tile is the centre-to-centre spacing of two
neighbours at the centre.
- The pan `(panX, panY)` is the flat point under the screen centre, in tiles.
- Points only come in at the end: `pitch = (focus + spacing) × zoom`.
- That's what lets every look setting, and the zoom, change live without the focused badge
  moving. Keep that property.

**The honeycomb.** Cell `(col, row)` sits at `(col + (row odd ? 0.5 : 0), row × √3/2)`.
- `nearestCell(x, y)` only has to check the two rows around `y`.
- `makeBoard(cols, rows)` refuses an odd row count: the half-tile offset has to line up across
  the wrap.

**The torus.** Every offset from the pan is taken the short way round, with `wrapNear`. The pan
itself is never wrapped: it grows without bound as you swipe, and cells are "unwrapped" too.
`cellIndex(col, row, board)` folds a cell back onto the board, and you map that index to a
badge.

**The fisheye.** For a badge `d` tiles (flat) from the centre:
- **Size:** `focus × zoom × fishScale(d)`, where `fishScale(d) = smallest + (1 − smallest) / (1 + (d / falloff)²)`.
- **Position:** the flat offset × `fishRadius(d) / d` × pitch.
  - `fishRadius` is the integral of the same curve, so badges stay evenly packed as they shrink.
  - For positions, the curve's floor is `max(smallest, 0.4)`, so spacing stops shrinking at 40%
    and small outer badges keep some air around them.
- **Edges:** measure an elliptical screen radius `er`, where 1 is the middle of an edge and
  about 1.41 is a corner. Then `edge = smoothstep(0.72, 1.38, er)`.
  - Size is multiplied by `1 − corners × edge`.
  - Opacity is multiplied by `1 − 0.9 × corners × edge`.
- **Focus:** `d < 0.5`. The shadow weight is `1 − d / 0.6` inside 0.6 tiles.

`itemLayout(col, row, panX, panY, board, view, look, zoom, intro)` does all of that per badge.
It returns `{ x, y, size, opacity, d, focus, shadow }`, or `null` when the badge is off screen
or faded out.

**Taps** go back through the fisheye: `unprojectTap(sx, sy, look, zoom)` gives the flat offset
from the pan, then `nearestCell(panX + dx, panY + dy)` is the badge under the finger.

**David's tuned look for album covers** (iPhone 17 Pro, 402 × 874 pt) is `LOOK` in
`lib/layout.js`:
- focus 182 pt, spacing 16 pt;
- falloff 0.75 tiles;
- smallest 19%, corners 85%;
- spacing floor 0.4.

At that look the screen draws 31 items at 1×, and 109 at 0.6×. Badges have a different visual
weight from flat squares, so expect David to retune this. Build the control panel early
(section 6).

## 3. Gestures and motion

The reference is `discovery-native/src/components/ExploreGrid.jsx`, lines 504–616. The gesture
is `Gesture.Simultaneous(pinch, Gesture.Race(pan, tap))`.

**Shared state:**
- `panX`, `panY`: the current pan.
- `targetX`, `targetY`: where the current glide lands.
- `zoom`.
- A few flags: `wasMoving`, `wasSliding`, `activated`, `tapped`, and `sliding` (the running
  animation is a tap-slide).

**Pan.** `minDistance(8)`.
- **`onBegin` (finger down):**
  1. `moving = isMoving(pan, target, 2 pt / pitch)`.
  2. Remember `wasMoving` and `wasSliding = moving && sliding`.
  3. Cancel both pan animations.
  4. If it wasn't moving, snap the pan to the target exactly, so a resting grid is dead centre
     and not 0.3 pt off.
- **`onStart`:** set `activated`, and `lastX = lastY = 0`.
- **`onUpdate`:** `pan = dragPan(pan, e.translation, last, pitch)`, then `last = e.translation`.
  It steps rather than using the total, so a pinch that changes the pitch mid-drag doesn't
  jump.
- **`onEnd`:** `glide(−e.velocity / pitch)`. The pan moves opposite to the finger.
- **`onFinalize`:** `if (settlesAfterTouch(activated, wasMoving, tapped)) glide(0, 0)`. A touch
  that stopped a glide without dragging still lands on a badge.

**`glide(vx, vy)`:**
1. `target = throwTarget(pan, v, throwSec = 0.2)`.
2. Set `sliding = false`.
3. `pan = withSpring(target, { ...glideSpring(0.2), velocity: v, reduceMotion: ReduceMotion.Never })`.

The spring is critically damped with ω = 2 / throwSec, aimed where the throw coasts. That's what
makes it only ever slow down. Don't swap in Reanimated's default 400 ms spring: on long throws
it visibly speeds up after release.

**Tap.** `maxDuration(250)`, `maxDistance(8)`. In `onEnd`:
- Proceed only if `success && tapSelects(wasMoving, wasSliding)`. A tap that stops a throw only
  stops it.
- Set `tapped`, then find the cell via `unprojectTap`.
- **If it's the centre:** open.
- **Otherwise:** set `target` to that cell, `sliding = true`, and
  `pan = withSpring(target, { duration: 400, dampingRatio: 1 })`, or a 160 ms ease-out with
  Reduce Motion on.

**Pinch** (optional), about the screen centre where the focus always is:
- `onStart`: `zoomFrom = unstretchZoom(zoom)`.
- `onUpdate`: `zoom = stretchZoom(zoomFrom × e.scale)`.
- `onEnd`: `withSpring(settleZoom(zoom), { duration: 380, dampingRatio: 1 })`.

Zooming out shows more of the board, so check the sizing in section 5 before allowing it.

**Focus tracking.** A `useAnimatedReaction` on `nearestCell(panX, panY)`. When the cell changes
and its badge differs, `scheduleOnRN(onFocus, badge, focusStep(prev, cell, board))`. That is
the only per-change hop to React; nothing reaches React per frame.

**On the React side, `onFocus`:**
- Set the label through `trailingThrottle(setLabel, 120)`. A fast swipe rolls through labels
  without queueing them, and always ends on the settled badge.
- Fire `Haptics.selectionAsync()`, at most once per 40 ms.
- No tick at launch.

**The label.** `discovery-native/src/components/FocusLabel.jsx`:
- **Slots:** three rotating slots, so a new label can take over mid-push.
- **The push:** the old label leaves in 100 ms. The new one waits 50 ms, then slides 10 pt
  into place over 200 ms with `Easing.bezier(0.23, 1, 0.32, 1)`.
- **Second line:** it follows 40 ms behind.
- **The pill:** it never changes size; long text ends in an ellipsis.

## 4. Rendering 3D badges: decide this first

The album grid draws everything in one React Native Skia canvas. It re-records a `Picture` on
the UI thread each frame (`ExploreGrid.jsx` line 431), with one prebuilt paint per cover and
nothing allocated per item. An earlier version used one Animated.View per tile; it moved to
Skia to draw every cover through a shader in one canvas. For 3D badges you have two real options.

**Option A: live 3D.** Recommended if the badges should look 3D: catch the light, turn, tilt.
- **Stack:** three.js through `@react-three/fiber/native` on `expo-gl`. It runs in Expo Go;
  David's Beer Compass prototype proved it.
  - Use one `<Canvas>` with an **orthographic camera** where 1 unit = 1 pt, so `itemLayout`'s
    points drop straight in.
  - Each badge is a `<group>` whose position and scale you set **imperatively in `useFrame`**
    from `itemLayout`. Never through React state.
  - Hide what `itemLayout` returns null for.
- **Threads:** R3F's frame loop runs on the JS thread, so keep the gesture state there too.
  - Use RNGH handlers with `.runOnJS(true)` writing plain refs.
  - Animate glides and tap-slides with `lib/spring.js`: `stepSpring` with `omega = 2 / 0.2`
    for a glide, `omegaFor(0.4)` for a tap. It's exact at any frame time and has the same
    no-overshoot curve as `glideSpring`.
  - Reading Reanimated shared values from `useFrame` crosses to the UI thread every frame.
    Keeping the state on the JS thread avoids that.
- **Draw order:** put the focused badge slightly nearer the camera (z) and it draws on top for
  free.
- **Fading on black:** dim the material's colour toward black instead of using opacity.
  Transparency in three.js means sorting and overdraw; on a black background, dimming looks
  identical.
- **Life:** give the focused badge an idle motion, such as a slow ±10–15° yaw, a tilt with the
  drag velocity, or gyro parallax. That's where 3D earns its keep.
- **Budget:** 30–40 badges on screen is fine on David's A19 if each is light (say under 10k
  triangles, 512–1024 px textures). If there are many more, draw the small outer ones as
  sprites or low-poly stand-ins.
- **Lighting:** for metallic or glossy badges, use `RoomEnvironment` through `PMREMGenerator`.
  It's an environment map with no file to load.
- **Models:** load GLBs with `useLoader(GLTFLoader, require('./badge.glb'))`. Add `glb` and
  `gltf` to Metro's `assetExts`.
- **Battery:** consider `frameloop="demand"` with `invalidate()` on every change, so a resting
  grid doesn't render.

**Option B: sprites.** Pre-render each badge offline to a PNG with transparency, at a couple of
sizes, or as a few yaw angles in a sprite sheet. You can use three.js in headless Chrome. Then
the album grid's Skia renderer carries over almost unchanged: swap the glass-ball paint for a
plain image paint. This is the fastest route and is proven on device, but the badges are only
pictures of 3D.

A good hybrid is sprites for everything, plus one live 3D model of the focused badge laid
exactly over its sprite. Lessons from the album grid's open animation apply to that kind of
handover:
- Match the shape exactly at the handover moment.
- Hide the grid's own copy only once the two coincide.
- Animate shape changes inside the renderer, never with a React Native `borderRadius`
  (trap 2).

## 5. Board size and repeats

The board must be larger than what the screen shows, or the same badge appears twice at once.
At the tuned look on a 402 × 874 pt phone, the screen shows about this much of the flat board,
before adding a tile of margin for half-visible badges:
- **At 1×:** 2.7 tiles wide × 7.9 tiles tall.
- **At 0.6×:** 5.5 × 15.1.

So, at 1× with no zoom-out:
- **One badge per cell:** you need at least 4 columns and 12 rows (rows even, 12 × 0.866 ≈
  10.4 tiles tall). That's at least 48 cells. With 48 or more badges, size the board to the
  set, padding with placeholders if needed.
- **Fewer badges than that:** repeats are unavoidable on a torus. Spread the copies with a
  shear, and assert `minRepeatDistance(board, itemAt)` is more than about 9 tiles (test it).
  Or skip wrapping: clamp the pan to a finite board with a rubber band at the edges. For a small
  set that may simply feel better. Ask David.
- **Zoom-out:** allowing it more than doubles both numbers, so cap the zoom-out for small sets.
- **Neighbours:** with one badge per cell, lay the set out so similar badges sit together. The
  album board was built in genre-map order by a script, so neighbours were related.

## 6. Pieces worth carrying over as they are

**A live control panel. David tunes on his phone; budget for it from day one.**
- One `tuning` shared value holds every number: look, motion, materials.
- A `TUNING_CONTROLS` list of sliders, toggles and choices renders a tabbed panel from a button
  in the top-left.
- Closing the panel logs `[tuning] {…}` to Metro, so his values can be baked in as defaults.
- References: `discovery-native/src/components/TuningPanel.jsx`, `TuningSlider.jsx` (its
  `TuningToggle` and `TuningChoice` too), and `config.js` lines 85–130.

**Dev links for every state you need to see.** `exp://127.0.0.1:<port>/--/?zoom=0.6` and
similar.
- Read them with `Linking.getInitialURL()` in a `__DEV__`-only effect (`App.js` line 247).
- Add demo loops that drive the interaction on a timer (`?shuffledemo`, `?dialdemo`) so the
  simulator can capture motion.
- Add a `?laps=N` link that shifts the start pan by whole laps of the board: same screen,
  different pan. It catches anything that depends on the raw pan (trap 4).

**`trailingThrottle`** is in `lib/` for the label.

## 7. Traps that cost real rounds

1. **Never `setState` per frame.** Keep shared values and refs, and do one `scheduleOnRN` only
   when something changes (the focus, a picked badge). Reanimated: `.get()` and `.set()`,
   `scheduleOnRN` from `react-native-worklets`, not `runOnJS`.
2. **A Reanimated-animated `borderRadius` lags the transform by many frames.** It goes through a
   slower path than `transform` and `opacity`. A circle-to-square grow showed a near-square clip
   around a full-size ball. Animate shapes inside your renderer. Also, iOS
   `borderCurve: 'continuous'` snaps from a circle to a squircle near radius = half the side:
   use circular corners for anything that morphs.
3. **Name clashes in long frame worklets.** In the album grid, a local `px` (the pan) shadowed
   the screen's pixel density. The glass was scaled by how far you'd panned and vanished after
   spinning around. Name things for what they are (`panX`, `density`).
4. **The pan is unbounded.** Anything computed from the raw pan, rather than `wrapNear`
   offsets, can break after a lot of swiping: precision, scale, negative values. Test at shifted
   laps.
5. **Metro started with `CI=1` doesn't watch files.** Screenshots after an edit silently show
   the old bundle. Restart Metro after every edit, and grep the served bundle for a string from
   your change before trusting a screenshot. After any dependency change, use
   `npx expo start --clear`.
6. **`three@0.186` crashes Hermes on first require.** Its CommonJS entry is a shim that calls
   `process.emitWarning`, which Hermes lacks. Fix it in `metro.config.js`: `resolveRequest`
   redirects bare `three` to `three/build/three.module.js`, which also guarantees one copy.
7. **`expo export` only proves modules resolve, not that they run.** A top-level throw exports
   cleanly and red-screens on device. Screenshot on the simulator before saying something works.
   An undefined style spread once gave David a black screen that every build check passed.
8. **iPhone GPUs and shader undefined behaviour.** `smoothstep(edge0, edge1, x)` with
   edge0 ≥ edge1 is undefined. It looks right in browsers and the simulator, and renders garbage
   on iPhone GPUs. Write `1.0 − smoothstep(a, b, x)` and lint for it. Treat any shader UB as a
   phone-only bug.
9. **expo-gl on the iOS Simulator is a CPU renderer.** Shaders compile and render correctly but
   slowly. Use about 0.25–0.3 render scale and wait 40–60 s for a screenshot there. Do real
   visual checks in a browser: expo-gl runs the same GLSL on the web, and headless Chrome with
   the Mac's GPU can screenshot it.
10. **Installs on David's Mac.** npm goes through a mirror that hides releases younger than 5
    days. Never re-resolve a lockfile from scratch. Install with `npx expo install` and pin
    versions. `expo install` once pulled a transitive dependency to the wrong major
    (expo-asset@58 in an SDK 57 app): pin it via `overrides`.
11. **The repo is public.** Don't commit the badge assets unless David says they can be
    published. Gitignore the asset folder and make it re-fetchable. Don't commit lockfile URLs
    that point at the internal mirror.
12. **Haptics need a visual partner.** Fire them in the same frame as the visual, one per user
    action, and never as the only feedback.

## 8. Checking your work

- **Pure maths:** unit tests in Node, like `lib/`.
- **UI:** the iOS Simulator with Expo Go.
  - `xcrun simctl openurl <udid> exp://127.0.0.1:<port>/--/?<dev link>`, wait, then
    `xcrun simctl io <udid> screenshot`.
  - For motion, grab bursts of screenshots in a loop while a demo link runs. You get about 3–5
    frames a second, enough to catch mid-animation frames.
- **Gestures and haptics can't be tested in the simulator.** Say so, and list what David should
  try on his phone: a slow drag, a flick, interrupting a glide, tapping while it slides.

## 9. Working with David

- He wants things on his phone and a verdict, not a menu of options. When a skill or plan step
  only produces documents, build the thing anyway.
- He tests on an iPhone 17 Pro in Expo Go, SDK 58. He judges by feel and look, and tunes with
  the panel. Make every number reachable.
- Report in plain language: what changed, what you checked and how, what only his phone can
  tell. Commit as you go if he's said to; signing goes through 1Password and may need him to
  unlock it.

## 10. A first milestone that would land well

1. A badge-free version of this exact grid: discs for each badge (its name and colour), the full
   interaction, label, haptics, dev links, and the control panel with section 2's look.
   Screenshot it.
2. Then the badges in the chosen renderer. Retune the look with David.
3. Then the badge in focus: idle motion, and what tapping it opens.
