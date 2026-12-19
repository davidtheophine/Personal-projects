# Notes for agents

Beer Island (Beer Compass v2): an ice-cold beer bottle in the Dynamic Island that points to the
nearest bar. The flow: the app starts on David's lock screen (Apple's iPhone 17 Black wallpaper,
`assets/wallpaper.jpg`, `src/phone/wallpapers.js`)
→ the beer button where his flashlight is → the island extends from the pill into a circle (or,
switched, Face ID's card), the empty bottle appears on a faint compass, beer pours in while it
races round searching, then it winds down onto the bar like a spun bottle → the bottle is a compass needle, the compass card turns
with the heading, and the beer sloshes with the phone's real gravity → swipe the island
sideways for the next nearest bar, each in its own bottle design (`src/phone/pages.js`) → the
beer again, a tap on the island or a tap outside it closes it back into the hardware pill and
ends the beer (`MINIMIZE` 'close'; 'compact' brings back the Live Activity pill, whose code is
all still there). Our Control Center is still reachable with a pull from mid-screen (its beer
opens the island too).

It starts on the lock screen (`START_STATE` 'home' in `src/phone/config.js`) on David's call
(2026-12-09). The circle (`SHAPE`) is the default; the lock screen's Circle | Card capsule
switches it, and its eye hides every prototype control (H on the web, `?clean=1`).

Stack: Expo Go **SDK 58**, no dev build. expo 58.0.26, RN 0.88.1, React 19.3, Reanimated 4.7.1 +
worklets 0.13 (babel plugin last), Gesture Handler 3.3 (the legacy `Gesture.*` builder works),
expo-gl 58.0.4, expo-sensors, expo-location, expo-haptics, expo-blur, expo-glass-effect,
expo-symbols, react-native-svg, three 0.187 (plain three.js, no react-three-fiber).
Web: react-native-web 0.21 + react-dom 19.3 (`npx expo start --web`).

## Layout

| | |
|---|---|
| `src/engine/` | the bottle: plain JS over a WebGL2 context, shared with the lab. No React, no RN imports. |
| `src/engine/look.js` | the look schema (fields, defaults, kinds, curated looks) |
| `src/engine/BottleEngine.js` | renderer + scene + physics; the API below |
| `src/phone/` | the RN shell: stage, Control Center, Dynamic Island, the GL host, compact pill |
| `src/phone/islandGeometry.js` | every on-screen number for the island (plain JS; the lab draws the same island) |
| `src/sensors/` | heading (gyro + compass), motion, web fallbacks; README.md says why |
| `src/data/` | Overpass client, fixtures, geo |
| `src/dev/` | dev links (`__DEV__` only), fps overlay |
| `lab/` | the exploration lab (Vite + React DOM), from the workbench's exploration-lab skill. Imports `../src/engine`. |
| `scripts/` | `serve.mjs` + `bench.html` (engine stills in Chrome), `shot.mjs`, `verify-bundle.mjs`, `sim.sh` |

## The engine API (shared by the app and the lab)

```js
import { BottleEngine } from './src/engine/BottleEngine'
const engine = new BottleEngine({ gl, canvas, width, height, look, native })
// gl: a WebGL2 context (expo-gl's, or a browser canvas's). canvas: the real canvas on web, omit natively.
// width/height: drawing-buffer PIXELS. native: true inside Expo Go (calls flushEXP/endFrameEXP).
engine.setSize(width, height)        // pixels
engine.setLook(look)                 // a (partial) design from look.js
engine.setPose({ gravity, userAccel, rotationRate }) // device frame, m/s² and rad/s; see below
engine.setTarget(angle, carry)       // needle target: radians CLOCKWISE from screen-up (neck up = 0); carry (optional):
                                     // radians the phone turned under the bottle since the last call (from the gyro),
                                     // which the needle is carried back by at once (it holds its direction in the world)
engine.snapNeedle(angle)             // jump there (stills, tests)
engine.trigger(name, opts)           // 'search' {speed, ramp}: turn until the bar is known; 'windDown' {turns, seconds}:
                                     // slow from that speed onto the bearing like a spun bottle, always forward,
                                     // holding the bearing as the phone turns (the intro's landing); 'settle': ease onto it
                                     // (capped speed, the short way when it's far); 'spin': land on it spinning;
                                     // 'pour' {seconds, hold}: empty the bottle and pour it full ('pourGo' starts
                                     // a held pour); 'shake' | 'arrive' | 'depart'
engine.on('tick' | 'land' | 'filled' | 'arrived' | 'pop' | 'facing' | 'quality', fn)  // spin ticks every 45°, landing, the pour done, arrival, facing the bar; quality changes
engine.frame(dt)                     // step physics (seconds) and draw one frame
engine.renderStill({ t, seed })      // deterministic frame for stills and thumbnails
engine.setQuality(q, auto)           // 0.5..1; auto (default on) steps down after slow frames
engine.prepare(look)                 // warm a design for a later setLook: fill table, meshes, programs (true if it did work)
engine.nudge([ax, ay, az], seconds)  // a short shove of the bottle (device frame, m/s²): the beer surges
engine.setTextBand(px, strength)     // words over the bottom px of the view: the bottle eases down under them
engine.isCalm()                      // needle landed, beer still: the host may drop to 30 fps
engine.dispose()
```

**Device frame** (same as iOS CoreMotion and the screen): x right, y toward the top of the
phone, z out of the screen toward the viewer. `gravity` is the gravity vector itself, so phone
upright = `[0, -9.81, 0]`, phone flat face-up = `[0, 0, -9.81]`.

## Rules (each one cost a debugging round somewhere in this repo)

- **The needle's heading is the screen's top edge laid flat, and the gyro carries it**
  (`src/sensors/README.md`, "Heading"). The bottle is drawn against the screen's top edge, so a
  turn of the phone in your hand must turn it back across the screen: never correct the heading
  to "the way you're facing" (it was, until 2026-12-16, and the bottle turned with the phone:
  David, "sometimes I rotate it enough and it doesn't adjust"). Each frame the needle is carried
  by the gyro's turn (`nav.frame()` → `engine.setTarget(target, carry)`), so it holds still in
  the world instead of chasing the phone on its spring; the compass only corrects it, slowly, while
  the phone is still. The circle's compass card is set from the same heading every frame.

- **Pin to SDK 58's `node_modules/expo/bundledNativeModules.json`.** The npm registry here is an
  internal mirror with `min-release-age=5`: never re-resolve the tree from scratch, never use
  `npx expo install --fix`. Before committing, rewrite the lockfile's `resolved` URLs to
  `https://registry.npmjs.org/` (`grep -c reposerver package-lock.json` must be 0).
- **three on expo-gl:** create the renderer with a fake canvas whose `getContext()` returns the
  expo-gl context (as react-three-fiber does), never `context: gl` (some expo-gl builds report
  WebGL2 as WebGL1 and three refuses it). Size in pixels at pixel ratio 1. `endFrameEXP()` after
  each render; `flushEXP()` first, for backpressure. Upload DataTextures whole (expo-gl's
  `pixelStorei` ignores most parameters, so partial updates land on the wrong texels).
- **Metro redirects bare `three` to `build/three.module.js`** (`metro.config.js`): three's CJS
  entry calls `process.emitWarning`, which Hermes lacks. `npm run verify` checks the bundle.
- **Never put `zIndex` in the view tree around a GLView.** On iOS it reorders subviews and expo-gl
  destroys its context; the symptom is a GL view that silently presents nothing. Stack by
  document order. Mount the GLView once and never unmount it per state.
- **GLView size comes from `onLayout`** via `PixelRatio.getPixelSizeForLayoutSize`:
  `drawingBufferWidth` is set once at context creation and can stay 0.
- **Uniforms:** GLES 3.0 guarantees only 224 fragment vec4s, and the Mac browser allows far more,
  so a fat shader links in Chrome and fails on the phone. Particles live in
  small uniform arrays, and the profile is a baked const array (const arrays cost no uniforms);
  `npm test` counts uniforms.
- **GLSL:** highp everywhere; never reverse `smoothstep` edges (`smoothstep(b, a, x)` with b > a is
  undefined: fine in Chrome, garbage on iPhone GPUs). Use `smoothfall(a, b, x)`. Don't write
  `#version` in shader sources: three adds its own header (`glslVersion: THREE.GLSL3`).
- **No orange anywhere in the UI**, no glows or vignettes behind things (David's taste). The
  island is pure black.
- **Warm a bottle before swapping to it, and draw it once.** A first swap costs a fill table
  (~100 ms in Hermes), the meshes, and the shader. Compiling isn't enough: Metal (ANGLE in Chrome,
  and iOS's GL) builds a pipeline the first time a program draws (~200 ms), so `prepare()` draws
  each one into a 1-px scissor of the bottle's real target and then redraws the frame. It also
  keeps a material per program, or three destroys the program with the last material using it.
  IslandCompass warms the pages' looks in the background while the island is closed or calm.
- **A page swaps the moment it's out of sight**, not when its slide ends (a
  `useAnimatedReaction` on `pageX` past `PAGER.goneAt`): waiting for the slide's end left the
  island empty for ~125 ms.
- **The status bar is the phone's own.** Neither `wallpaper.jpg` nor `home.png` (his old home screen, still the Bottle Lab's) has one baked in (it doubled up with the
  real one on David's phone; the original is in `.context/backups/`). Phone.jsx shows the real
  one on the home screen and over the open island, and hides it while our Control Center is out
  (it draws its own status row) and behind the compact pill (which reaches under the signal
  bars).
- **The Control Center is David's own** (`ccLayout.js`, measured from his 2026-12-04
  screenshot): one status row, Messages, Focus + Timer, the round buttons, the beer left of the
  flashlight. Only the beer acts; every tile answers a press like Liquid Glass (`PRESS`).
  Glyphs SF Symbols can't draw the way his phone does (the network globe, vehicle cues) are
  vectors on both platforms; `cut` elements are carved out with an SVG mask.
- **The circle island is three black pieces** (DynamicIsland): the necks (an SVG path,
  `islandShape.bridgePath`, redrawn every frame of the morph through `useAnimatedProps`; it works
  on iOS Fabric and the web), the body (the circle; it clips the bottle's GL view, which is the
  card's same view moved and reframed: `engine.setFrame({ span, pivot: 'optical' })`), and the
  pill part on top (it holds the compact row). The bottle turns about its squint centre, not its
  middle (`opticalPivot`, `OPTICAL_K`). Nothing is printed outside the island (David: "labels
  can't appear outside the dynamic island"): the circle's only words are the distance, one straight
  line at the dial's foot (`DialText`, `dialFit.js`; David: "straight and not curved to the dial"), in the band between the bottle's reach (`CIRCLE.reach`) and the
  compass ring (raised a tad on his word, so the cap's tip can graze it pointing straight down).
  `islandShape.test.mjs` holds those clearances. Bars come from Overpass with a hedge: the
  mirror starts alongside a server that's been quiet 1.2 s (`HEDGE_MS`); Metro logs
  `[beer] bars: live…` or `the bundled Toronto bars (reason)`.
- **The wallpaper is pale where the clock and status bar sit**, so they take a dark ink
  (`WALLPAPER.ink`, status bar 'dark'), and the lock screen's quick buttons use smoky glass
  (`<Glass dark />`) so their white glyphs read. Apple's wallpaper is in the repo with David's
  OK (2026-12-09).
- **On the web, a bare react-native-svg `<Svg>` paints under a sibling's backdrop blur** (it
  isn't positioned): wrap glyphs that sit over `Glass` in a View. And SVG text needs an explicit
  `fontFamily` there (a browser's default is a serif); on iOS it's SF by default.
- **Tap-outside lives in Phone, not the island**: a full-screen backdrop rendered under the
  lock screen's buttons, so the beer stays pressable while the island is open; a tap on the
  island itself is a Tap raced with the pager's Pan. In the circle, the bottle, the compass and
  the distance ride the drop (scale with its radius, follow its centre), so they come out of
  the pill on open and go back in on close instead of being cropped by the shrinking clip.
- **The entrance is a sequence** (Phone.jsx + DynamicIsland, timed by `INTRO`): closeCC(then)
  runs `then` once Control Center has faded (`CC_SLIDE.goneAt`, a reaction on `lift`), and only
  then does the island open. Its card hugs the bottle (`OPEN.hugHeight`) while there are no
  words. The bottle is emptied under the black at the start (`pour` with `hold`, and a frame
  drawn at once, or a slow GPU reveals a stale full one), poured at the reveal (`pourGo`), and
  wound down onto the bar (`windDown`, `INTRO.landTurns`/`landS`) once both 'filled' and the bar are in; 'land' grows the card down to the words. Dev
  links (`?state=open`) skip it; `?tap=beer` runs it.
- **Control Center slides a quarter of the screen and fades** (`lift`). Glass can't fade, so
  the glass reaction drops it at `CC_SLIDE.glassOffAt`, before the fade begins.
- **Warming waits for quiet.** No warm-up while the Control Center is up (the beer tap must
  answer at once), and none at all on a software GL: the Simulator compiles each bottle on the
  CPU (~30 s each, which froze the app).
- **Web-only code** lives in `*.web.js` beside a native stub.
- **Web: every `<Image>` gets `draggable={false}`**, and the root has `userSelect: 'none'`.
  Otherwise a mouse drag starts the browser's own image drag and the pan never fires. A
  two-finger trackpad swipe arrives as `wheel` events (`WEB_WHEEL` in `config.js`).
- **`webglContextAttributes` must be a stable object** (expo-gl's web GLView recreates the
  context when that prop changes identity).

## Verify

1. `npm test` (node --test: physics, geo, heading, shader lint)
2. Engine stills on the Mac GPU: `npm run bench` (static server), then `npm run shot -- ...`
3. `npx expo export --platform ios` and `npm run verify`
4. iOS Simulator: its own device "Beer Island (iPhone 17 Pro)" with Expo Go 58, Metro on a spare
   port (never 8081): `CI=1 npx expo start --port 8095`, then dev links
   `exp://127.0.0.1:8095/--/?state=...`. CI=1 doesn't watch files: restart Metro after edits.
   The Simulator's GL is a CPU renderer, so heavy frames are slow; pass `renderScale`.
5. Stop your Metro and shut the Simulator down when done. Don't print localhost/exp URLs to David.
