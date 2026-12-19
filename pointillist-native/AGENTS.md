# Pointillist — notes for whoever works on this next

## Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.
Install packages with `npx expo install <pkg>` so versions stay matched to Expo Go.

Stack is matched to **Expo Go SDK 58** — there is no dev build and there does not need to be:
`expo ~58.0.26`, React Native 0.88, `expo-gl ~58.0.4`, `expo-camera ~58.0.14`, Reanimated 4.7,
Gesture Handler 3.3. Every pin in `package.json` comes from `bundledNativeModules.json` in the
`expo` package — that file is the definition of "what Expo Go 58 ships".

**Each Expo Go build runs exactly one SDK.** The App Store's Expo Go has been 58.x since
2026-10-22, so a project on any other SDK simply will not open in it — for David or anyone he
shares with. When the next SDK lands, upgrade (pin from the new `bundledNativeModules.json`, then
`npm install` on top of the lockfile) rather than expecting the store app to stay put. SDK 58 also
made `File.write()` async (the clip save awaits it).

Gesture Handler 3 marks the `Gesture.Pan()` / `Gesture.Tap()` / `Gesture.Race()` builder that
`ModeStrip` and `PickerSheet` use as deprecated in favour of hooks (`usePanGesture`,
`useCompetingGestures`, …). It still works: v3's `GestureDetector` hands builder gestures to the
legacy detector (`lib/module/v3/detectors/GestureDetector.js`), and there is no runtime warning.
Migrate when the controls are next touched, with a phone to hand — the gestures cannot be driven
in the Simulator.

Two Expo SDK details that are easy to get wrong:

- `MediaLibrary.saveToLibraryAsync` still exists as an export but **throws at runtime**. The
  live API is `MediaLibrary.Asset.create(fileUri)`. Same for `createAssetAsync` and friends —
  see `node_modules/expo-media-library/build/legacyWarnings.js` for the full list.
- `GLView#createCameraTextureAsync` is undocumented but present and working. It needs the
  native camera view to conform to `EXCameraInterface` (iOS) / `CameraViewInterface` (Android);
  `expo-camera`'s `CameraView` does. It must be called *after* `onCameraReady` fires.

## How the effect works

`src/shader/pointillist.js` holds both fragment shaders and is the single source of truth for
the look. The pipeline is two passes, and the split is the whole performance story:

1. **Cell pass** renders one fragment per *dot* into a small off-screen texture, box-averaging
   the camera over that dot's footprint and grading the colour. "Bigger dots = more generalised"
   is literally this average widening.
2. **Dot pass** renders full screen, reads that texture with `NEAREST`, and paints the dabs.

Averaging once per dot instead of once per pixel is what keeps the preview at 60fps and makes
dot size free to change. The grid texture is allocated once at `MIN_DOT_PX` resolution and used
as a sub-rect, so dragging the size slider never reallocates.

## shader-lab/

`npm run lab` → http://localhost:5177/shader-lab/

A browser harness that imports `src/gl/renderer.js` **unmodified** and runs it against a webcam,
a photo, or a procedural scene. This is how the look was tuned and how it should be tuned again —
iterating here takes seconds and needs no device. `src/gl/` and `src/lib/` must therefore stay
free of React Native imports; anything RN-flavoured belongs in `src/config.js` or a component.

The lab's dev server resolves extensionless imports the way Metro does, so `src/` keeps
idiomatic React Native import paths.

## Camera orientation

The camera texture's rotation and mirroring cannot be queried from GL and differ by platform.
Rather than guess, `src/lib/camera-transform.js` enumerates every rotation/flip combination and
the in-app dev panel (long-press the flip button, right of the shutter) cycles them, printing the exact `src/config.js`
line to paste back. If the preview comes up sideways on a device, that is the two-tap fix — not a bug
to debug in the shader.

## Verifying

- `npm run export` must succeed — that is the bundling check.
- Visuals are verified in `shader-lab/` first, then in the iOS Simulator through the dev deep
  links (see "Verifying in the Simulator" below — it has no camera, but stills, the controls and
  captures all work there), then on-device with `npx expo start` and the QR code (add `--tunnel`
  if you are not on the same Wi-Fi).
- GL does not work under remote JS debugging. If the screen is black, check that first.

## The camera view sits under the canvas

`CameraView` exists only to feed the GL texture. It is first in document order and the opaque
`GLView` is drawn over it, so its own preview never shows. An earlier version hid it in a host
with an explicit `zIndex`; that zIndex is what destroyed the GL context (see "Never put `zIndex`…"
below), and document order alone is enough. If the viewfinder ever shows a plain camera feed
while captures come out pointillist, the canvas is not on top — fix the order, never with zIndex.

`draw()` clears to the paper colour and still calls `endFrameEXP()` when there is no texture yet,
so the surface stays opaque: a missing camera reads as blank paper, not as a working camera app.

## `gl.drawingBufferWidth` is a trap — take the size from layout

expo-gl sets `drawingBufferWidth`/`drawingBufferHeight` **once**, at context creation, from
`glGetIntegerv(GL_VIEWPORT)` (see `common/EXWebGLRenderer.cpp` and `EXGLNativeContext.cpp`).
They are plain static JS properties and are never updated afterwards.

`onContextCreate` can fire before the `GLView` is laid out, in which case both read `0` — and
they stay `0` for the life of the context. Re-reading them per frame does not help. The result is
a zero-sized grid texture, a zero-sized viewport, a black screen, and `takeSnapshotAsync`
rejecting with `E_GL_INVALID_VIEWPORT` (with no `rect` it snapshots the ambient GL viewport, and
rejects when width or height is 0).

So the surface size is pushed in from React Native layout: `onLayout` on the `GLView`, through
`PixelRatio.getPixelSizeForLayoutSize`, into `renderer.setSize()`. It is held in a ref because
layout and context creation race, and because a context recreation builds a fresh renderer that
needs the size again. Capture passes an explicit `rect`.

## Never put `zIndex` in the view tree around the GLView

React Native implements `zIndex` on iOS by reordering subviews, which calls `removeFromSuperview`.
`expo-gl`'s `GLView.removeFromSuperview` **destroys the GL context** (`GLView.swift`), and
`glContextWillDestroy` runs `deleteViewBuffers()`, zeroing `viewFramebuffer` and `msaaFramebuffer`.
`glContextGetDefaultFramebuffer()` returns `msaaFramebuffer`, so every later
`bindFramebuffer(FRAMEBUFFER, null)` targets a deleted object and `drawGL` presents nothing.

The symptom is deceptive and cost several rounds to find: framebuffers we create ourselves keep
working, so the offscreen cell pass still renders and `readPixels` still returns live camera
colours — the pipeline looks perfectly healthy while nothing ever reaches the screen.

Plain document order already stacks this tree correctly: camera, canvas, the two docks, the sheet.
Leave it that way.

## Orientation: locked to portrait, like the stock camera

The interface is locked to portrait (`ScreenOrientation.lockAsync(PORTRAIT_UP)` at startup), and
the live picture gets no rotation at all. That is not a shortcut — it is the only arrangement that
is right by construction:

- **The camera texture is pinned to the device.** expo-gl's `EXGLCameraObject` sets
  `AVCaptureVideoOrientationPortrait` and `videoMirrored: YES` on its connection *on every frame*
  (`captureOutput:didOutputSampleBuffer:`), and nothing in expo-gl observes rotation. expo-camera's
  rotation coordinator only turns its own preview layer, which this app never shows.
- **So is a portrait-locked screen.** Camera and screen turn together, rigidly, so a transform that
  is right with the phone upright is right however the phone is held — the screen is a window.

**And the texture is a mirror image — this was the real bug all along.** `videoMirrored = YES` is
set for the back camera too, so the picture must be mirrored back (`mirrorFor` in `App.js`,
`CAMERA_TEXTURE_MIRRORED` in `src/config.js`). Held upright a mirror image looks fine; only text
gives it away. But in a mirror, rotation runs backwards: turn the phone a quarter turn and the
picture turns half a turn. That one fact produced every report — "upside down when I turn it",
then "mirrored text and it flips" — and every sign flip and rotation offset aimed at it, because
no rotation can undo a reflection. `node scripts/check-orientation.mjs` models the whole path
with the real `cameraTransform` and prints, for each way the phone can be held, what you would
see; run it after touching orientation. The front camera is left mirrored on purpose (a selfie
view, like the stock camera's), which behaves like a real mirror and stays upright too.

The earlier design unlocked the interface and rotated the picture back by the device angle. That
needs the handedness of the composition (the base transform has a flip, so a rotation after it runs
backwards) and the platform's meaning of `LANDSCAPE_LEFT`, neither observable from JS; it came out
upside down three times running. Do not reintroduce it. (With the interface pinned and that
compensation still keyed off orientation events, it was also wrong — every "upside down" report
came from the compensation, never from the pinned view.)

**A still from the camera roll is the exception: it turns.** It is not pinned to the device, so it
is shown the way the Photos app shows a picture — fitted whole inside the screen (`fit:
'contain'` in `fitScale`, `src/lib/camera-transform.js`; never cropped), and turned to stay upright
as the phone turns, so a landscape photo is a band across the screen held upright and fills it
held sideways. Its turn is `rot = turn` (`scripts/check-orientation.mjs` proves it, and shows the
opposite sign upside down), eased over `STILL_TURN_MS` with the fit blended between the two
quarter turns (`turnStillTo` / `composeOrientation`). Where the picture does not reach, the dab
pass leaves bare paper: `DOT_FRAG` gets the same `uCamXform`/`uCamCenter` as the cell pass and
skips any dab whose centre falls off the image. The render loop keeps composing a turning still
until it has been drawn settled — keyed on that, not a time window, which a slow frame overshoots.

What does turn, from the accelerometer (`turnFromGravity` in `App.js`, via `expo-sensors`):

- the two small buttons beside the shutter rotate to stay upright (the strip and sheet do not —
  David asked for the selector to stay as it is);
- photos and clips are turned upright as they are saved (`ImageManipulator.rotate` for a photo,
  `rotateFrame` in `src/lib/frames.js` for each clip frame), by how the phone was held at the shutter.
  A still is first cropped to the picture (`pictureRect`; the manipulator's `crop`, or
  `cropFrame` per clip frame), so the bare paper a fitted still leaves round itself never reaches
  the camera roll. `capture` and `startClip` snap a still that is mid-turn to its settled pose
  first, so the crop is an upright rectangle. `scripts/check-orientation.mjs` checks this too: it
  saves a still at every hold through the app's own helpers and checks the file is upright and
  contains only the picture.

The axes, from source: expo-sensors passes CoreMotion's acceleration straight through on iOS
(`AccelerometerModule.swift`) — x right, y towards the top of the phone, gravity included, so
upright reads y ≈ -1 and the right edge pointing down reads x ≈ +1 (phone turned clockwise). On
Android it reports the upward reaction instead (`AccelerometerModule.kt`), so the signs flip. The
Simulator has no accelerometer: `?turn=90` (or -90, 180, 0, off) on the dev deep link stands in,
and `?turnMs=12000` slows a still's turn down enough to screenshot it mid-way (the Simulator's
software GL takes seconds a frame, so a real-speed turn is never seen there).

## Recording: there is no video in Expo Go

Worth knowing before anyone tries to "just add video". `GLView` has one output,
`takeSnapshotAsync`, and no frame stream. `expo-camera`'s `recordAsync` does write a real MP4,
but of the untouched camera feed — none of the shader. There is no video-texture API either, so
recording first and filtering afterwards is not open to us. A clip is therefore captured a frame
at a time off the GL surface and encoded as an animated GIF in JS (`src/lib/gif.js`, using
`gifenc` — `gif.js` is the better-known library and is unusable here because it needs Web
Workers and a canvas).

Three things in that path are easy to get wrong:

**Read back a small target, not the screen.** `readPixels` stalls the pipeline in proportion to
the area read, so `grabFrame` renders the dab pass into its own few-hundred-pixel framebuffer
instead. This is free to do correctly because every dab dimension derives from `uResolution`:
a smaller target is the same print, rendered smaller. The grid itself stays keyed to the
on-screen size so a recorded frame holds exactly the dabs the preview shows.

**The clip's aspect must match the GL surface.** The grid is computed from the screen, so giving
the clip target a different aspect stretches the cells — in a landscape canvas with a portrait
clip target, the dabs end up 8px wide on a 26px vertical pitch and the frame is nearly all
paper. `applyClipSize` in `App.js` derives the height from the surface aspect for this reason.

**`readPixels` hands back rows bottom-up.** `grabFrame` flips them before returning, so callers
get top-down data. Skip it and the clip is vertically mirrored against the preview while every
still frame still looks plausible on its own.

And one in the encoder: build the GIF palette from **whole frames**, not from every Nth pixel.
The image is a regular grid of dabs, so a stride sharing a factor with the cell size samples one
phase of that grid forever — sampling the gaps collapsed a 256-colour request to 2.

## Camera roll stills: normalise before GL, always

This is why picked photos came out black, confirmed in the Simulator. Asked for `quality: 1`,
`expo-image-picker` takes its fast path (`ios/MediaHandler.swift`: no editing, `quality >= 1`,
`preferredAssetRepresentationMode` defaulting to `.current`) and **copies the library's original
file**, so a photo from an iPhone arrives as HEIC. expo-gl decodes with stb_image compiled
`STBI_ONLY_JPEG` / `STBI_ONLY_PNG` (`common/EXGLImageUtils.cpp`), so the decode returns null and
the 6-argument `texImage2D` uploads an empty texture without an error. The result is black dabs
on the Ink paper, and every control appears dead because black on black never changes. The
dev-panel probe reads `0 · 0 · 0`, while the roll button's thumbnail shows the photo fine (React
Native's image view decodes HEIC; expo-gl does not).

The fast path also does not apply EXIF orientation: the file is the original bytes, and an
original can be stored sideways with an orientation tag that stb ignores. (Earlier notes here
claimed the picker calls `fixOrientation()`; that is true of its other paths, not this one.)

So `loadStill` in `App.js` always runs the pick through `expo-image-manipulator` first. Decoding
there applies EXIF orientation; the size is then measured from that upright bitmap — never
trusted from the picker — and capped at `MAX_PHOTO_PX`, and the result is re-encoded as JPEG. The
manipulator's native handles are `release()`d afterwards (a decoded 48MP original is the biggest
allocation in the app), the previous still's texture is deleted, and a second pick cannot start
while one is decoding. Do not "optimise" the normalisation away for files that look like JPEGs.

What stays true of stb: it takes only a `localUri` on the **`file://`** scheme (anything else is a
null bitmap, so `App.js` asserts it), and it returns rows top-down, so uploading with
`UNPACK_FLIP_Y_WEBGL` off lands the top row at v = 0 — exactly what `shader-lab/` does with a DOM
image, which is why `PHOTO_ORIENTATION = { rot: 0, flipY: true }` is the known-good pair.

## One GLView, one context

expo-gl calls `onContextCreate` **once per GLView**: `GLView.swift` clears `onSurfaceCreate` after
the first call. It only runs again if the view itself is remounted, with a brand-new context, and
then everything built on the old one — the renderer, the camera texture, a picked still — has to
be rebuilt, which `onContextCreate` does (the still from `photoRef`, its file URI and aspect).
Never hand a texture handle across a context boundary.

The system photo picker does **not** destroy the context. It presents as a page sheet
(`presentationStyle` defaults to `.automatic`, `ios/ImagePickerOptions.swift`), so the GLView never
leaves the window. An earlier note here said otherwise, and a fix built on it could never have run.

## Do not put a backtick in the shader source

`src/shader/pointillist.js` holds the GLSL in JS template literals. A stray backtick in a GLSL
comment closes the literal and the module fails to parse — and because the lab imports it, the
whole page dies silently with `window.__labState` undefined rather than a shader error. If the
lab suddenly has no globals, run
`node -e "import('<abs path>/src/shader/pointillist.js').catch(e => console.log(e.message))"`
before suspecting the shader itself. Writing these files from a script is where it creeps in:
an escaped `` \` `` inside a JS template literal in the generator becomes a real backtick in the
output.

## The render loop: nothing per frame but the frame

The loop in `App.js` runs on the JS thread — expo-gl's GL calls are JS — and that thread also
drives React and every JS gesture handler. Two things it used to do every frame made the controls
feel broken:

- **A blocking read.** `renderer.probe()` is a `readPixels`, which waits for the GL thread to finish
  the frame. It ran every frame, for a header chip showing the centre colour.
- **A whole-screen re-render.** Sensor noise changes that colour nearly every frame, so its
  `setState` re-rendered the screen at frame rate. Each render handed the controls new inline
  callbacks, which rebuilt the old mode strip's `PanResponder` mid-swipe (its accumulated `dy`
  restarted at zero, so "swipe up" almost never completed) and re-applied a ScrollView's
  `contentOffset` mid-deceleration (a jump, a double haptic, the wrong label lit).

The probe now lives in the dev panel, sampled with its stats about once a second and only while
the panel is open. Keep anything per-frame out of React state, and keep props handed to gesture
components stable (`useCallback`, module-scope constants).

**But the probe was also the loop's only backpressure.** `endFrameEXP` only queues work for the GL
thread (`common/EXWebGLMethodsDraw.cpp`); nothing in a frame waits for it. Take the blocking read
away and a GPU slower than `requestAnimationFrame` lets the queue — and the delay between moving a
control and seeing it — grow without bound. So every drawn frame starts with one blocking
`gl.flushEXP()`, which keeps JS at most a frame ahead of the GL thread. Do not remove it.

Related: expo-gl skips its flush while the app is inactive (`ios/EXGLContext.mm`), so a blocking GL
call then would hold JS until the app comes back. The loop pauses on `AppState` for that reason —
which narrows the window rather than closing it: native resigns active before JS hears about it,
so a frame already in flight can still wait until the app is active again, when the backlog
drains. That recovers on its own; it is not a deadlock.

A still is drawn only when something it depends on changes — anything that writes `stateRef` sets
`dirtyRef` — while the camera is drawn every frame. And the GLView has `msaaSamples={0}`: the
whole effect is one full-screen triangle whose edges are off screen, so expo-gl's default 4x MSAA
only bought a resolve every frame (the shader antialiases the dab edges itself). Captures were
checked after that change: `takeSnapshotAsync` still returns the full surface.

## Controls run on the UI thread

`ModeStrip.jsx` and `PickerSheet.jsx` use Reanimated 4 and Gesture Handler (both ship in Expo Go,
at the versions in `package.json`). The finger and every animation stay in shared values on the UI
thread, so they keep up however busy the GL loop keeps JS. JS hears only about discrete events,
through `useAnimatedReaction` + `scheduleOnRN`: a label crossing the strip's capsule, a detent
crossed on the ruler (at most once a frame, only while it moves), a committed choice. Those write
`stateRef`, which the GL loop reads next frame. Never use `PanResponder` here, and never
`setState` from a gesture callback.

Traps already hit with worklets: a helper must be declared *above* the worklet that calls it (they
capture at definition time; Node hoists, the UI thread does not), and default parameters are not
captured — apply defaults in the body (`src/components/motion.js`).

The strip and sheet share one place at the bottom. One shared value, `open`, drives the swap: the
strip fades, the sheet rises from below the screen edge, and in portrait the shutter row lifts by
exactly the overlap. Only transforms and opacity animate.

The strip is a fixed track of three equal slots (each as wide as the longest label needs), so it is
one size and always full. In the middle of the list the labels slide under a still capsule; at
either end the row stops and the capsule moves into the end slot, so there is never an empty slot
beside the first or last mode. Both come from one continuous value, `s`, through
`windowStart` — keep it that way, or a drag stutters where scrolling hands over to the capsule.
SIZE sits in the middle of `MODES` and is where the app opens, so the strip starts full.

The strip keeps its own committed index on the UI thread (`committed` in `ModeStrip.jsx`), and
every gesture measures from that, never from `x` — `x` is often still springing, and an origin read
from it let a quick second swipe land without committing, leaving the strip and the app on
different parameters. The layout is one tree for both orientations (styles change, parents do
not): a rotation that swapped parents remounted the strip mid-gesture, and with the sheet open it
recreated the strip's glass at opacity 0 (see "Glass" below).

Known limitation: dragging the dial or the strip while holding the shutter to record ends the
clip. When any Gesture Handler gesture activates, its root recognizer cancels every JS touch
(`RNGestureHandlerManager.mm`), and the shutter is a React Native `Pressable`, so it gets
`onPressOut`. The fix is a shutter hold built as a Gesture Handler long-press that runs
simultaneously with the dial and strip — natural to do when the controls move to v3 hooks.

## Glass: never fade a pane in from nothing

A visual-effect view (`Glass`, i.e. Liquid Glass or the blur fallback) that is first put on screen
inside a container at opacity 0 never renders its material: the picker sheet, mounted hidden and
faded in, came up as bare text over the picture. A pane that was first shown at full opacity can
fade out and back without harm — the strip does. So the sheet never changes opacity; it is
parked below the screen at full opacity and slides up.

The glass is also always smoked (`tint` defaults to a translucent near-black in `Glass.jsx`):
every label on it is white, and untinted Liquid Glass goes light over a light picture (Snow paper,
a bright sky) until the labels vanish.

## Verifying in the Simulator, which has no camera

The iOS Simulator runs Expo Go and this app, but it has no camera, so a still is the only way to
see the shader there — and `xcrun simctl` cannot tap. `src/dev/devLinks.js` therefore takes
dev-only deep links that run the real code paths:

    xcrun simctl openurl <udid> "exp://127.0.0.1:<port>/--/?still=fixture:<name>"

`still` feeds a file through the same `loadStill` a pick uses (`raw=1` skips normalisation, to
reproduce the black-HEIC failure); `mode`, `sheet=open`, `size`, `colour`, `palette`, `paper`,
`dev=open` and `capture=1` set state and press the shutter. A capture is a real save: grant
Photos first (`xcrun simctl privacy <udid> grant photos-add host.exp.Exponent`), and the newest
file in the Simulator's `…/data/Media/DCIM/100APPLE/` is what landed in the camera roll — open
it to check a save's crop and turn, not just the screen. Fixtures go in the experience's scoped
cache directory, which the app logs on launch as `[pointillist] dev cache …`. The Simulator ships
sample photos in `…/data/Media/DCIM/100APPLE/`, including a real iPhone HEIC. Keep fixtures out of
the repo; it is public.

Practicalities: start Metro with `CI=1 npx expo start --port <spare>` (never 8081, which may be
another project's), and restart it after every edit, because CI mode does not watch files. The
Simulator's GL is a CPU renderer ("Apple Software Renderer" in the `[pointillist] GL` dev log), so
give a still a few seconds before a screenshot. Its `MAX_TEXTURE_SIZE` is 4096, so a raw 12MP
original (4288px wide) uploads as nothing there and only there — the normalised path caps stills
at `MAX_PHOTO_PX` and never sends one. Gestures and haptics still need a phone (or Maestro).

## `StyleSheet.absoluteFillObject` does not exist on this React Native

React Native exports `StyleSheet.absoluteFill` only (0.86, and still 0.88). Spreading `absoluteFillObject` spreads
`undefined`, silently: the "Developing the clip…" overlay sat in normal flow at the top of the
screen because of it. Use `...StyleSheet.absoluteFill`.

## Sharing it: a published update, never the dev-server QR

On a physical iPhone, Expo Go opens a project from a **development server** only when it is
signed in to the same Expo account as the Expo CLI serving it
(docs.expo.dev/troubleshooting/expo-go-sign-in-required). So the QR from `npm start` works for
David's phone and nobody else's iPhone, and `--tunnel` does not change that. Android, simulators and
**published updates** are exempt — which is the route:

- `npm run share` (`scripts/share.mjs`) publishes an EAS Update to the `preview` channel and prints
  a qr.expo.dev link. Anyone with the App Store's Expo Go scans it with the Camera and the app
  opens: no account, nothing running on David's Mac. Republishing to `preview` is how changes
  reach people.
- One-time setup: `npx eas-cli@latest init` creates the project on David's Expo account and writes
  `extra.eas.projectId`; the script then writes `updates.url`.
- **The runtime version must be Expo Go's own.** `"runtimeVersion": { "policy": "sdkVersion" }`
  resolves to `exposdk:58.0.0` (`@expo/config-plugins`, `utils/Updates.js`), the string Expo Go
  accepts, and moves with each SDK upgrade. `eas update:configure` defaults to the `appVersion`
  policy, and Expo Go refuses those updates ("Updates published with the runtimeVersion field can't
  be loaded in Expo Go", docs.expo.dev/build/updates) — never let it rewrite this.
- Published bundles are production builds: `__DEV__` is false, so the dev deep links and dev logs
  are inert, and JS runs faster than it does from Metro.
- `share.json` is the entry for a page listing all the prototypes. `name`, `tagline`,
  `description` and `needs` are written by hand; the script rewrites `sdk`, `runtimeVersion`,
  `projectId`, `qr`, `expoGoUrl` and `publishedAt` on every publish. `expoGoUrl`
  (`exp://u.expo.dev/<id>?runtime-version=…&channel-name=preview`) is what qr.expo.dev returns for
  Expo Go with `format=url` — the link to use where the visitor is already on their phone.
- Expo Go only runs the SDK it was built for, so after an SDK upgrade, republish — and the update
  only opens in the matching store Expo Go.
