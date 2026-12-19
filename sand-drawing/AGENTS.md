# Notes for agents

Stack: Expo Go **SDK 58**, no dev build. `expo-gl ~58.0.3` (compiled into Expo Go), RN 0.88,
React 19.3, RNGH 3.3 (v3 hooks: `useManualGesture`), Reanimated 4.7.1 + worklets 0.13 (babel
plugin last), expo-sensors, expo-haptics, expo-media-library 58 (its default export is the new
API: `Asset.create`, `requestPermissionsAsync(true)`; the legacy functions throw). Web:
react-native-web 0.21 + react-dom 19.3. expo-updates 58 is there only so `npm run share` can
publish (see "Sharing it").

## Rules

- **Pin to SDK 58's `expo/bundledNativeModules.json`.** On David's Mac the npm registry is an
  internal mirror with `min-release-age=5`; never re-resolve the tree from scratch. The
  lockfile's `resolved` URLs point at the mirror: before committing, rewrite them to
  `https://registry.npmjs.org/`.
- **One engine, two hosts.** `src/engine/` is plain JS over a WebGL2 context (the browser's or
  expo-gl's). Keep React and platform code out of it, and don't use anything expo-gl lacks:
  no `getParameter` on hot paths (native throws for most enums), no `texSubImage2D(null)`,
  readback only as RGBA/UNSIGNED_BYTE.
- **Uniforms:** expo-gl turns a `null` location into location 0, which overwrites some other
  uniform. `Program.set` only sets uniforms it found at link time; keep it that way.
  `getUniformLocation` is a blocking round trip natively, so look locations up once.
- **Precision:** Apple runs `mediump` as fp16. Every shader starts with the headers in
  `shaders/common.glsl.js` (highp float, int, sampler2D); hash with integer PCG, never
  `fract(sin())`. `npm run check` lints this.
- **The sea is one waterline with momentum** (`Sea` in `wave.js`): forces only, never set a
  position or speed directly (that's a jump). Keep `Sea.sample` and the shader's `catmull` the
  same curve. The shader may only use per-point state that changes smoothly in time (y, speed,
  freshness, shift, ebb, hold, lobes): switching the edge's look on its instantaneous speed or
  position made a fast wash jump. `edge-trace.mjs` measures it.
- **Never reverse `smoothstep` edges** (`smoothstep(b, a, x)` with b > a, or `smoothstep(k, 0.0, x)`).
  It's undefined in GLSL: browsers (ANGLE/SwiftShader) compute the inverted ramp, but David's
  iPhone (GLES 3.0 over Metal, A19) returned garbage, which showed up as dark spots that grew
  with every wave. Use `smoothfall(a, b, x)` from `common.glsl.js`. `npm run check` lints it.
- **GL state:** every pass goes through `pass()` in `gl.js`, which sets target, viewport,
  blend and colour mask explicitly. A leaked colorMask also masks `clear()` and leaves alpha 0;
  in dev the backdrop behind the GL view is magenta so that shows instead of black.
- **Frame pacing:** `frame()` calls `gl.flushEXP()` first on native. `endFrameEXP` queues
  work without limit, and the blocking flush is the backpressure. It's not a deadlock when the
  iOS Simulator sits in it; the simulator's GLES is a software renderer and simply slow.
- **Coordinates:** pt, origin top-left, y down. Every offscreen texture has row 0 = top of the
  beach; only `PRESENT_FS` flips onto the screen (GL's default framebuffer is bottom-up).
- **Web-only code** (wheel, keys) lives in `*.web.js`, with a native stub beside it.
- **`webglContextAttributes` must be a stable object.** expo-gl's web GLView recreates the
  context when that prop changes identity.

## Where things are

| | |
|---|---|
| `src/config.js` | every tunable (`PARAMS`), the panel schema (`CONTROLS`), `PRESETS`, sea band, gesture timings |
| `src/engine/SandEngine.js` | resources, passes, frame loop, probe, capture |
| `src/engine/shaders/` | `common` (hash/noise/voronoi), `swash` (wave shape, shared), `passes` (stamp, collapse, bake, sim, derive, present), `render` (the look) |
| `src/engine/wave.js` | the sea: one waterline of 14 points moved by forces (tested) |
| `src/engine/stick.js` | the driftwood stick: pose, pick up / put down, held tip offset, towing, floating (tested) |
| `src/engine/strokes.js` | finger samples to stamp primitives (tested) |
| `src/lib/gestures.js` | draw vs pull vs two-finger vs stick tap/drag router (tested) |
| `src/lib/fizz.js`, `drawHaptics.js`, `waterHaptics.js` | haptic patterns against a `{ tick, impact }` player (tested); `haptics.js` is the expo-haptics player |
| `src/lib/savePhoto.js` / `.web.js` | Save to Photos (expo-gl snapshot of the render target + media library) / JPEG download |
| `src/components/` | GL view + gesture, panel, diagnostics, the on-beach buttons (Save, Put down) |
| `scripts/share.mjs`, `share.json`, `share.png` | `npm run share`: publish for Expo Go and refresh the prototypes-page entry (see "Sharing it") |
| `learn/` | "How the sand works", an explainer page styled after davidtheophine.com (its bottom nav is a rebuild of the site's "island"). `npm run learn` serves it on :4173 and maps `/src/`, so `real.js` runs the real `SandEngine` in experiments 2–5; `engine.learn` drives the shader's `u_learn` grain-layer switches (always `[1,1,1,1]` in the app). `demos.js` holds the teaching shader (experiment 1) and the island |

## Verify

1. `npm run check`
2. `npx expo start --port 8099`, then `npm run shot -- --url "http://localhost:8099/?demo=sun"`
   (add `--wave`, `--pull 330`, `--draw`, `?wave=0.3`, `?preset=...`)
3. Motion: `node scripts/edge-trace.mjs --why` (idle laps should show ~0 pops and well under
   1 snap per point per minute; see the README)
4. `npx expo export --platform ios`
5. iOS Simulator with Expo Go 58: `exp://127.0.0.1:8099/--/?demo=sun&p=renderScale:0.25`
6. The phone is the real GL gate: the `[probe]` line in Metro (16F, blend) and, for pixels,
   `npm run frames` plus panel → Send (dev builds only: `DEV.sendFrame`).

## Sharing it: a published update, never the dev-server QR

On a physical iPhone, Expo Go opens a project from a **development server** only when it's
signed in to the same Expo account as the Expo CLI serving it
(docs.expo.dev/troubleshooting/expo-go-sign-in-required). So the `npx expo start` QR works on
David's phone and nobody else's iPhone, and `--tunnel` doesn't change that. Simulators, Android
and **published updates** are exempt, and a published update is the route:

- `npm run share` (`scripts/share.mjs`) publishes an EAS Update to the `preview` channel
  (`eas update --channel preview --environment preview`; `--environment` is required from SDK
  55) and prints a qr.expo.dev link plus the `exp://u.expo.dev/…` link it encodes. Anyone with the
  App Store's Expo Go scans the QR with the Camera and the app opens: no Expo account, nothing
  running on David's Mac. Republishing to `preview` is how changes reach people.
- One-time setup: `npx eas-cli@latest init` creates the project on David's Expo account and writes
  `extra.eas.projectId`; the script then writes `updates.url`. Both EAS commands act on his
  account, so he runs them himself; agents prepare everything else.
- **The runtime version must be Expo Go's own.** Expo Go loads only updates whose runtime version
  is its SDK runtime, `exposdk:58.0.0`. `"runtimeVersion": { "policy": "sdkVersion" }` resolves
  to exactly that (`@expo/config-plugins`, `utils/Updates.js`) and follows every SDK upgrade.
  `eas update:configure` writes the `appVersion` policy, and Expo Go refuses those updates, so
  never run it as is or let it rewrite this.
- **One SDK per Expo Go.** The App Store's Expo Go runs exactly one SDK (58.0.5 since
  2026-10-22; check with `curl -s "https://itunes.apple.com/lookup?id=982107779"`). When it moves
  to 59, upgrade this project, then republish; an update only opens in the matching Expo Go.
- **Expo Go-only code.** Every native module must be one Expo Go ships
  (`expo/bundledNativeModules.json`). Anything needing a development build can't be shared this
  way.
- A published bundle is a production build: `__DEV__` is false, so the magenta backdrop and the
  panel's Send button are off, and JS runs faster than it does from Metro. Dev links still parse
  (they aren't gated on `__DEV__`), but the share link carries none, so friends start on a clean
  beach. `npx expo start --no-dev --minify` serves the same production bundle for a Simulator
  check.
- `share.json` is this prototype's entry for the page listing all of them. `name`, `tagline`,
  `description`, `needs` and `webUrl` are written by hand; the script rewrites `sdk`,
  `runtimeVersion`, `channel`, `projectId`, `expoGoUrl`, `qr` and `publishedAt` on every
  publish. `share.png` is a portrait Simulator screenshot (`?demo=sun`).
