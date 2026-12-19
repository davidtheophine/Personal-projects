# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

Stack is matched to **Expo Go SDK 58** (Skia is bundled in Expo Go — no dev build):
`expo ~58`, `react-native 0.88`, `@shopify/react-native-skia 2.14.0`,
`react-native-reanimated 4.7.1` + `react-native-worklets 0.13.0` (babel plugin, must be
LAST), and `react-native-gesture-handler ~3.3`. Gesture-handler 3 still accepts the v2
`Gesture.*` builder as a legacy API (every gesture here uses it); new code can use the v3
hooks. Install packages with `npx expo install <pkg>` so versions stay matched to Expo Go,
then check `npm ls expo-asset` shows a single 58.x copy.

Skia 2.x requires shader uniforms + animation to run on the UI thread via reanimated
(`useClock` + `useDerivedValue`). Verify bundling with `npm run export`, but that only
proves it compiles: look at it in the iOS Simulator too. `src/dev/devLinks.js` lets
`xcrun simctl openurl` open a state without taps (`/--/?island=grid&mode=genre&panel=closed`).
Gestures, haptics and audio still need a real iPhone.

The polished web original lives in the sibling `island-dj/` (Vite + React + WebGL + DialKit).

## Holds

- One hold everywhere: `HOLD_MS` (300) and `HOLD_SLOP` (14 pt) in `src/config.js`.
- **The compact island** opens on a tap, or on a hold while the finger is still down, the way the real Dynamic Island expands.
  - Presses land on a hit pad (`COMPACT_HIT` in `DynamicIsland.jsx`) that's taller than the pill. On an iPhone the camera hole sits in the middle of the pill and can't feel touch.
- **In the album grid,** a resting finger is a hold, never a drag.
  - The edge auto-scroll waits until the finger has drifted past `HOLD_SLOP`. The edge bands cover the top and bottom rows, so otherwise a hold there slides the board away before it can zoom.

## Sharing it: a published update, never the dev-server QR

- **Why not the `npm start` QR.** On a physical iPhone, Expo Go opens a project from a
  **development server** only when it's signed in to the same Expo account as the Expo CLI
  serving it (docs.expo.dev/troubleshooting/expo-go-sign-in-required). So that QR works on
  David's phone and nobody else's iPhone, and `--tunnel` doesn't change that. Published
  updates are exempt, which is the route.
- **`npm run share`** (`scripts/share.mjs`) publishes an EAS Update to the `preview` channel
  and prints a qr.expo.dev QR plus the `exp://u.expo.dev/…` link it encodes. Anyone with the
  App Store's Expo Go can open it: no account, nothing running on David's Mac. Republishing
  to `preview` is how changes reach people.
- **One-time setup:** `npx eas-cli@latest init` (David runs it; it acts on his Expo account)
  writes `extra.eas.projectId`. The share script then writes `updates.url`.
- **Why the `sdkVersion` runtime policy.** Expo Go loads only updates whose runtime version is
  its own SDK runtime, `exposdk:58.0.0`. `"runtimeVersion": { "policy": "sdkVersion" }`
  resolves to exactly that and follows future SDK upgrades. `eas update:configure` writes the
  `appVersion` policy instead, and Expo Go refuses those updates, so don't run it as is.
- **Each Expo Go build runs one SDK.** The App Store's is 58.x; after an SDK upgrade,
  republish, and the update only opens in the matching Expo Go.
- Published bundles are production builds: `__DEV__` is false, so the dev deep links are
  inert there.
- `share.json` is this prototype's entry for the page listing all prototypes. `name`,
  `tagline`, `description`, `needs` and `webUrl` are written by hand; the script fills `sdk`,
  `runtimeVersion`, `channel`, `projectId`, `expoGoUrl`, `qr` and `publishedAt` on every
  publish.
- After any install, make sure every `resolved` URL in `package-lock.json` points at
  `https://registry.npmjs.org/`. If your npm goes through a private mirror, rewrite those
  hosts before committing: the repo is public and nobody else can reach the mirror.
