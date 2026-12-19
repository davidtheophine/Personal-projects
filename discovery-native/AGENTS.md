# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

Full-page album discovery prototype: a full-screen swipe grid of album covers with a
centre-focused tile, a FAB label, a Spotify-style player and a pinch-out genre map.
Read `HANDOFF.md` first — it has the plan, milestones and lessons learned.

Stack is matched to **Expo Go SDK 58** (Skia is bundled in Expo Go — no dev build):
`expo ~58`, `react-native 0.88`, `@shopify/react-native-skia 2.14.0`,
`react-native-reanimated 4.7.1` + `react-native-worklets 0.13.0` (babel plugin, must be
LAST), and `react-native-gesture-handler ~3.3`. Gesture-handler 3 still accepts the v2
`Gesture.*` builder as a legacy API (the explore grid uses it); new code can use the v3
hooks. Install packages with `npx expo install <pkg>` so versions stay matched to Expo Go,
then check `npm ls expo-asset` shows a single 58.x copy and run `npx expo-doctor`.

Skia 2.x requires shader uniforms + animation to run on the UI thread via reanimated
(`useClock` + `useDerivedValue`). Verify with `npm run check` (pure grid maths) and
`npm run export`; visuals are verified on-device (`npx expo start`, scan the QR — add
`--tunnel` off-Wi-Fi).

This app was seeded from the sibling `island-dj-native/` (the Dynamic Island version),
which stays as the reference for the album grid, audio engine and genre-map shader.

## Sharing it: a published update, never the dev-server QR

- **Why not the dev-server QR.** On a physical iPhone, Expo Go opens a project from a
  development server only when it is signed in to the same Expo account as the Expo CLI serving
  it (docs.expo.dev/troubleshooting/expo-go-sign-in-required). So the `npm start` QR opens on
  David's phone and nobody else's iPhone, and `--tunnel` doesn't change that. Published updates
  are exempt, so they're the route.
- **`npm run share`** (`scripts/share.mjs`) publishes an EAS Update to the `preview` channel, then
  prints a qr.expo.dev QR link and the `exp://u.expo.dev/…` link it encodes. Anyone with the App
  Store's Expo Go can open it, with no Expo account and nothing running on David's Mac.
  Republishing to `preview` is how changes reach people.
- **`share.json`** is this project's entry for David's page of prototypes. `name`, `tagline`,
  `description`, `needs` and `webUrl` are written by hand; the share script fills the rest on
  every publish. There's no `share.png`: every screen shows album art, and the repo is public.
- **One-time setup:** `npx eas-cli@latest init` creates the project on David's Expo account and
  writes `extra.eas.projectId`; the share script then writes `updates.url`. David runs both EAS
  commands himself, since they act on his account.
- **Why the sdkVersion policy.** Expo Go loads only updates whose runtime version is its own SDK's
  runtime. `"runtimeVersion": { "policy": "sdkVersion" }` resolves to exactly that,
  `exposdk:58.0.0`, and follows each SDK upgrade. Never run `eas update:configure` as is: it
  switches to the `appVersion` policy, and Expo Go refuses those updates.
- **The App Store's Expo Go runs one SDK** (58 as of 2026-11-26). Check it with
  `curl -s "https://itunes.apple.com/lookup?id=982107779" | grep -o '"version":"[^"]*"'`. When it
  moves on, upgrade the project before publishing again, or the link stops opening.
- **`expo-updates` must be installed at the SDK's version**, since `eas update` needs it. It's
  pinned to 58.0.18, the installed SDK's own pin (`node_modules/expo/bundledNativeModules.json`).
  `npx expo install` asked for 58.0.23, which this Mac's npm mirror hides for its first 5 days.
- **Published bundles are production builds:** `__DEV__` is false, so the dev deep links in
  `App.js` do nothing. Every native module must be one Expo Go ships (bundledNativeModules.json);
  anything that needs a development build can't be shared this way.
