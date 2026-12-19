# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

Stack is matched to **Expo Go SDK 57** (no dev build). 3D is real three.js on `expo-gl`,
which is compiled into the Expo Go binary:
`expo ~57.0.24`, `expo-gl ~57.0.2`, `three 0.186.0`, `@react-three/fiber 9.8.0`,
`react-native-reanimated 4.5.1` + `react-native-worklets 0.10.1` (babel plugin, must be
LAST), `react-native-gesture-handler 2.32.0`, `expo-location ~57.0.16`, `expo-sensors`,
`expo-haptics`.

## Rules that will bite you

- **Pin exactly.** react, react-native, reanimated, worklets, gesture-handler and
  safe-area-context must match the versions compiled into Expo Go. The registry will serve
  newer ones and they will break it. Do not widen these to `^`.
- **Do not use `expo-three`.** On SDK 57 it throws at runtime — it imports
  `readAsStringAsync` from `expo-file-system`'s root entry, which is now a deprecation stub.
  `@react-three/fiber/native` drives `expo-gl` directly and already handles this.
- **Do not use the `sdk-57` dist-tag**, and expect very recent versions to 404: `~/.npmrc`
  sets `min-release-age=5`. `npx expo install --fix` and `expo-doctor` may fail for this
  reason alone.
- After any install, run `npm ls expo-gl expo-location expo-asset expo-sensors three` and
  confirm every Expo package is 57.x. `npx expo install` has hoisted an SDK-58 transitive
  into an SDK-57 app before and broken Metro. Pin via `overrides` if it happens.
- **`metro.config.js` redirects `three` to `build/three.module.js`. Don't remove it.**
  three is ESM-only from 0.186; its package `main` still points at `build/three.cjs`, which
  is now *only* a deprecation shim calling `process.emitWarning` — a Node API Hermes does
  not have. @react-three/fiber's published bundle does `require("three")`, so without the
  redirect the app dies on its first require with `undefined is not a function`.
- **`expo export` cannot catch that class of bug.** It proves every module *resolves*; it
  never *evaluates* one, so a module whose top level throws on Hermes bundles perfectly and
  then red-screens on the device. `npm run verify` exports AND scans the artifact for the
  known landmines. Use it, not bare `export`.
- **expo-gl does not work with remote JS debugging enabled.** If the canvas is black, check
  that first.
- three cannot run inside a Reanimated worklet, so the GL render loop is on the JS thread.
  Sensors write to plain refs for the scene; shared values are for the RN overlays.
- WebGL2 is a runtime decision — read `gl.supportsWebGL2`, don't assume.

## Two traps inside the scene itself

**Anything textured in the liquid's volume must use a 3D noise field (`fbm3`/`hash3`), not
2D noise on the surface-plane coordinates.** The 2D shortcut is cheaper and it is broken:
the tangent basis is derived from the surface normal, so which of its axes means "across
the screen" flips as the bottle rotates, and the midpoint of a chord through a cylinder
lies on the axis plane for every pixel, so one axis is always near constant. Noise cells
then stretch into bars right across the bottle. Foam, caustics and bubbles each hit this
separately before the cause was obvious. The surface *wave* is the one legitimate 2D user —
it genuinely lives on that plane.

**`ShapeGeometry` is indexed.** The label's text geometry concatenates several of them; call
`.toNonIndexed()` first. Copying raw position arrays without carrying the index over builds
triangles from consecutive vertices instead of the real triangulation, and the glyphs come
out as a few stray slivers rather than letters.

## Scene code is shared with the web lab

`src/scene/` is the **source of truth** and is also consumed by the sibling `beer-compass/`
Vite lab via a Vite alias (Metro can't resolve outside its own project root, so the shared
code has to live here and the lab reaches in — the reverse of `island-dj`).

**Nothing in `src/scene/` may use drei, `Environment`, PMREM, postprocessing or render
targets.** Lighting is plain three lights plus a procedurally baked matcap. The moment the
scene depends on something expo-gl can't do, the lab stops predicting what the phone shows,
and the lab existing is the only reason this doesn't turn into twenty blind on-device
tuning rounds.

## Verify

`npm run export` must print `Exported: dist` (bundling smoke test). Visuals: the web lab
(`cd ../beer-compass && npm run dev`, `npm run shot`). Feel: on-device only —
`npx expo start`, scan the QR (add `--tunnel` off Wi-Fi).
