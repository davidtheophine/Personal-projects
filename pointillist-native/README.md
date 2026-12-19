# Pointillist

See the world through a pointillist lens. The live camera is resolved into a grid of coloured
dabs, each one the average of everything beneath it — so the bigger the dabs, the more the scene
generalises. Take a photo and it saves to your camera roll as the painting, not the photograph.

Runs in **Expo Go** on SDK 58 — the version the App Store's Expo Go runs. No dev build, no native
modules to compile.

```bash
cd pointillist-native
npm install     # first time only
npm start       # prints a QR code — scan it with Expo Go (your own phone; see below for others)
```

## Share it

The `npm start` QR only opens on **your** iPhone: Expo Go on a physical iPhone opens a development
server only when it is signed in to the same Expo account as the computer serving it. To let
anyone try it, publish it instead:

```bash
npx eas-cli@latest init    # once: creates the project on your Expo account
npm run share              # publishes, then prints the QR link to send
```

Then anyone with **Expo Go** from the App Store points their iPhone camera at the QR and taps
*Open in Expo Go*. No account, and your computer does not need to be on. Run `npm run share` again
to ship a change; people get it the next time they open the app. (Android works the same way.)

Each publish also refreshes `share.json` — this prototype's entry for a page that lists all of
them: its name and description (written by hand), plus the QR, a tap-to-open `exp://` link for
someone already on their phone, and the SDK it was published for.

> **Only ever use `npm start` (or `npx expo start`).**
>
> `npx expo run` — and its `run:ios` / `run:android` forms — is a different command that
> compiles a *native* app. It needs Xcode or Android Studio plus CocoaPods, and before it
> fails it will prebuild: generating `ios/` and `android/` directories and rewriting your
> `package.json` and `app.json`. The error it leaves behind is
> `The sandbox is not in sync with the Podfile.lock`, which has nothing to do with this
> project. Nothing here needs a native build.
>
> If you ran it by accident: `git checkout -- package.json app.json && rm -rf ios android`

## Controls

| Control | What it does |
| --- | --- |
| Mode strip (under the shutter) | Paper · Shape · **Size** · Colour · Palette, three at a time in a track that never changes size. Swipe left or right to move one along, with a tick as each passes under the capsule; at either end the capsule slides into the end slot rather than leaving a gap. Swipe up from it, or tap the one in the capsule, to open its sheet; tap another to go to it. It opens on Size, in the middle. |
| Sheet | Takes the strip's place, like the stock camera's Exposure control. For Size, Colour and Palette, drag the ruler, or flick it and let it coast — it always lands exactly on a detent, with a tick for each one it crosses; touch it mid-coast to stop it. For Paper and Shape, tap a choice. The back chevron or a swipe down closes it. |
| **Size** | Dab diameter, 2–40pt. Small reads as a halftone print; large abstracts the scene into blocks of colour. |
| **Colour** | Saturation, 0–2. At `0` you get graphite; at `1` true colour; above that the hues push past life. |
| **Palette** | Quantises each channel to 2–16 levels, the way a painter works from a limited set of mixed pigments. Hard right is continuous. |
| **Shape** | The mark each dab makes — Dot, Square, Triangle. Dots and squares are area-matched so swapping between them changes the mark and not how much ink lands; triangles instead tile (see below). |
| **Paper** | The ground showing through the gaps: Ink or Snow. Black and white is enough — the dabs carry the colour, and every other tone was a tint of one of these. |
| **⟳** (right of the shutter) | Front / back camera, where the stock camera keeps its flip button. Becomes **LIVE** while a camera-roll photo is loaded, which is how you get back to the viewfinder. |
| Dev panel (long-press ⟳) | Orientation calibration, plus the grid size, frame rate and the sampled colour at the centre of frame. |
| Shutter — tap | Saves a frame straight to the camera roll. There is no review step: an impact haptic as the shutter goes, a success tick when the file lands, and you never leave the viewfinder. |
| Shutter — hold | Records a clip for as long as you hold it, up to the length in `CLIP.seconds`. The bar under the shutter shows how much is left; let go to stop early. Also saved straight to the camera roll, as an animated GIF. |
| Circle (left of the shutter) | Opens the camera roll and runs the effect on a still instead of the live camera. Every control keeps working on it, so you can tune the look against a photo you already like. It is shown whole, the way the Photos app shows it — a landscape photo is a band across the screen — and it turns with the phone, so held sideways that photo fills the screen. Saving it keeps just the picture, upright, never the empty paper round it. The circle shows the last photo you brought in, with a spinner while a large original decodes; tap again to pick another. HEIC and sideways-tagged photos are fine — every pick is straightened and re-encoded before it reaches the shader (see AGENTS.md for why that is not optional). |

Everything renders on-device and nothing is uploaded, but note that the shutter writes to your
camera roll immediately — there is no confirmation step to back out of.

Only failures interrupt you. If the roll refuses the write, or Photos access is off, that raises
an alert, because the alternative is a shutter that feels like it works and saves nothing.

## Clips are GIFs, and that is not laziness

Expo Go cannot write a video. `expo-gl` exposes exactly one way to get pixels out —
`takeSnapshotAsync` — and `expo-camera`'s `recordAsync` records the raw camera feed, which has
never been near the shader. So a clip is captured frame by frame and encoded on device as an
animated GIF, which is the only animated container writable from JS that Photos will play.

The cost is in `src/config.js` under `CLIP`: a couple of seconds, 12.5fps, a few hundred pixels
wide, 256 colours. Those are the knobs — `width` drives both the per-frame read-back cost and the
file size. Real 30fps video would mean a dev build and a native encoder, which this project
deliberately does not have.

Turn the phone sideways and it behaves like the stock camera: the screen layout stays put — so the
shutter sits under your right thumb, the strip beside it — and the picture stays upright, because
the camera and the screen turn together. Only the two small buttons beside the shutter turn to
stay upright, and photos and clips are saved the right way up for how you held the phone. (The
interface is locked to portrait on purpose; AGENTS.md has why rotating it was a dead end.)

## The controls

Two pieces, both modelled on the stock camera, and both running entirely on the UI thread
(Reanimated + Gesture Handler, which ship with Expo Go).

`ModeStrip` is the parameter selector: labels slide under a capsule that never moves, so whatever
you are about to adjust is always in the same place and the gesture needs no aiming. The capsule
fits itself to the label it holds, and the yellow follows the capsule as the labels pass under it.

`PickerSheet` is the value control — a ruler of detents under a fixed needle, like the camera's
Exposure dial. It snaps rather than running continuously, because every parameter here is
already quantised (dab size to half a point, palette to whole levels), so a smooth drag would
only invent values that get rounded away. Snapping makes the step visible and gives the haptic
something true to fire on. Release projects where a flick was heading and hands the finger's
velocity to a spring that lands on that detent, so a flick coasts across many steps.

Neither re-renders React while it moves. The finger and the motion live in shared values on the
UI thread; JS hears only about a detent crossed or a choice made, and writes it into `stateRef`
for the next frame. That matters because the GL loop also runs on the JS thread. Add a parameter
by adding it to `MODES` in `src/config.js` and giving `applyMode` in `App.js` a line to write
it. `STRIP` and `PICKER` in the same file hold the feel: label spacing, tick spacing.

If you build another dragging control here, build it the same way — `Gesture.Pan()` and
`translationX`, never `PanResponder` and never `nativeEvent.locationX` (measured against
whichever view the touch *hit*, which collapsed an older slider to the same wrong value every time
it was grabbed).

## Tuning the look

`npm run lab` opens a browser harness at http://localhost:5177/shader-lab/ that runs the *same*
renderer against your webcam, a photo, or a procedural test scene. Fixed constants (dot fill,
grid stagger, jitter, tonal swell) live in `LOOK` in `src/config.js`.

Worth trying: `stagger: 0.5` turns the square grid into brickwork rows, which reads more like
hand-placed dabs and less like a print screen.

### Triangles tile; dots and squares do not

Dots and squares are area-matched to each other, so switching between them changes the mark and
not the amount of ink. Triangles ignore that rule. Area-matched, each one sits islanded in its
cell with a wide inverted-triangle gap, which reads as a dot screen made of triangles rather than
as triangles. They are instead sized to tile — alternating point-up and point-down, each base
spanning two cells, so neighbours share a whole edge.

Tiling exactly is not enough on its own. Two triangles meeting on a shared edge both sit at half
coverage there, because the antialias straddles the boundary, and the dab pass keeps the greater
of the two — so the paper stays half visible and every edge draws a pale seam. `BLEED` in the
shader grows them past an exact fit so the overlap outruns the antialias.

## Layout

```
App.js                        screen, permissions, render loop, capture
src/shader/pointillist.js     both fragment shaders — the look lives here
src/gl/renderer.js            program/FBO setup and the two-pass draw
src/lib/camera-transform.js   screen space -> camera uv (rotation, mirror, cover / contain fit)
src/lib/gif.js                frames -> animated GIF, for clips
src/lib/frames.js             crop and turn RGBA frames (clips, and the orientation check)
src/config.js                 parameter ranges, fixed look constants, papers, shapes
src/components/               ModeStrip, PickerSheet, ShutterButton, RollButton, FlipButton, Glass, DevPanel
src/components/motion.js      flick projection and rubber-banding, as UI-thread worklets
src/dev/devLinks.js           dev-only deep links that drive the Simulator (see AGENTS.md)
shader-lab/                   browser harness running the same renderer
```

`src/gl/` and `src/lib/` are free of React Native imports so the lab can load them directly.

## If the preview comes up sideways

The camera texture's orientation differs by platform and cannot be queried from GL. Long-press
**⟳** (right of the shutter) to open the dev panel, tap *Orientation* until it looks right,
and paste the printed values into `DEFAULT_ORIENTATION` / `CAMERA_TEXTURE_ASPECT` in
`src/config.js`. The panel also toggles snapshot flip, grid stagger, and shows dot count and fps.

## Running it on another machine

The code lives on the `pointillist-camera-app` branch of
[davidtheophine/Personal-projects](https://github.com/davidtheophine/Personal-projects). You need
Node and the **Expo Go** app on your phone — nothing else. No Xcode, no Android Studio.

```bash
git clone https://github.com/davidtheophine/Personal-projects.git
cd Personal-projects
git checkout pointillist-camera-app
cd pointillist-native
npm install
npx expo start
```

Scan the QR code with the iOS camera app, or from inside Expo Go on Android. The phone and the
computer have to be on the same Wi-Fi; if they are not, use `npx expo start --tunnel`.

`npm install` is only needed the first time, and after anyone changes `package.json`.

## Saving your work back

```bash
git pull                      # get anyone else's changes first
git add -A                    # stage everything you changed
git commit -m "what you did"  # record it locally
git push                      # send it to GitHub
```

`git status` shows what has changed, `git log --oneline` shows recent commits. If `git push`
complains that the branch has no upstream, it will print the exact command to run — copy it.
