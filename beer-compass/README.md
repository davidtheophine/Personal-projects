# Beer Compass — shader lab

The web rig for the bottle and its liquid shader. Nothing here ships; it exists so the
scene can be *seen* while it's being built.

```
npm run dev     # http://localhost:5173
npm test        # the pure maths from the native app's src/lib
npm run shot    # headless screenshot via the system Chrome
```

## Why it exists

The scene runs on `expo-gl` inside Expo Go, and Expo Go can't be screenshotted headlessly —
a broken shader there just silently renders nothing, on a device you have to pick up. The
sibling prototype in this repo went through twenty rounds of that. Since the scene is plain
three.js and R3F v9 runs on the web too, the same code can render in a browser, where a
still can be captured and looked at in seconds.

The whole value of that depends on the lab being *faithful*. So:

> **`src/scene/` in the native app may not use drei, `Environment`, PMREM, postprocessing or
> render targets.** The moment it does, the lab stops predicting the phone and there's no
> point having it.

drei is a dependency *here only*, for `OrbitControls` while inspecting.

## Where the code lives

The shared scene lives in **`../beer-compass-native/src/`**, not here — Metro can't resolve
outside its own project root, so the Expo app has to own the files and this lab reaches in
through Vite aliases (`@scene`, `@lib`, `@data`, `@assets`). One copy, no sync step. That's
the reverse of `island-dj`/`island-dj-native` in this repo, where the web app was the
original.

`src/Lab.jsx` drives the same `Needle`, `Backdrop` and `Submerged` components the phone
does, so a still from here frames the bottle the way the device will.

## Dials

`src/Dials.jsx` is a small panel over the canvas: target bearing, dive progress, phone tilt,
auto-spin (sweeps the needle so you can watch the beer settle), and an orbit toggle. It
writes straight into the render loop's mutable state, so dragging never re-renders the
canvas.

Values that win here get baked into `../beer-compass-native/src/scene/config.js`. The phone
has no dials.

For screenshots, the state can be set from the URL:

```
?clean                      hide the panel
?angle=90&dive=0.8&tilt=-20 target bearing / dive progress / phone tilt
npm run shot -- "http://localhost:5173/?clean&angle=90" /tmp/east.png
```

## Authoring the label

```
python3 scripts/make-label.py    # -> ../beer-compass-native/assets/label.png
```

Original artwork, Corona-*inspired*: the brand is "LA BRUJULA", Spanish for "the compass".
The lathe's `u` runs around the circumference and `v` along the profile, so the artwork is
landscape and confined to the middle of `u` — spread wider and it wraps out of sight.

## Checking the bar data

```
node scripts/probe-bars.mjs [lat] [lon]
```

Hits the live Overpass API and prints what the app would show. There's no way to unit-test
someone else's server, so this is the check.
