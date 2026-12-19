# Beer Compass

A 3D beer bottle that points at the nearest bar.

The bottle is a compass needle: it reads the phone's heading, works out the bearing to the
nearest pub, and keeps its neck aimed there while you turn. The beer inside stays level with
gravity, lags when you swing the phone, and sloshes when you tilt it. Press the bottle and
the camera dives into the beer, where a carousel of nearby bars appears; pick one and the
bottle swings round to point at it.

Runs in **Expo Go** — no development build.

```
npx expo start        # add --tunnel if you're not on the same Wi-Fi
```

Scan the QR with the iPhone Camera app (on Android, scan from inside Expo Go).

> **Turn off remote JS debugging.** `expo-gl` doesn't work with it enabled, and the symptom
> is a black canvas rather than an error.

No API keys, no accounts, no backend. Bar data comes from OpenStreetMap's Overpass API,
with a bundled list of real Toronto bars as the offline fallback. Set `DEMO_MODE = true` at
the top of `App.js` to skip GPS and the network entirely, which is what you want on a
simulator.

## How it's put together

| | |
|---|---|
| `src/scene/` | The three.js scene. **Shared verbatim with the web lab** in `../beer-compass`. |
| `src/lib/` | Pure maths: great-circle bearings, the slosh model, the fill-level solver. Unit-tested from the lab. |
| `src/data/` | Overpass client and the offline bar fixtures. |
| `src/hooks/` | Compass heading, device gravity, position + nearby bars. Each writes to a ref, not state — the render loop runs every frame and must not re-render React. |
| `src/components/` | The HUD and the bar carousel, plain React Native over the canvas. |

Read `AGENTS.md` before changing dependency versions or reaching for drei.

## The bits worth knowing about

**The liquid is one mesh and no clip planes.** The bottle's interior is a lathe, and its
fragment shader walks a short ray through that interior to find how much of the ray is
under the surface, shading it by Beer–Lambert absorption so the amber deepens with depth.
That gives a real waterline from any angle without cap geometry, clip planes or a stencil
pass. See `src/scene/liquid.js`.

**The surface level is solved, not guessed.** Putting the plane a fixed fraction up the
cavity's bounding box looks fine upright and badly wrong tilted — a long bottle holds most
of its volume low down, so a tilted bottle ends up looking brim-full. The cavity is a solid
of revolution, so the volume under any plane is a closed-form integral and the level is a
bisection on it (`src/lib/fillLevel.js`).

**One profile, two consumers.** The liquid shader raymarches an analytic version of the
cavity while the mesh is built from sampled points. If those two disagree the liquid pokes
through the glass, so both come from `cavityRadius` in `src/scene/bottleGeometry.js` — the
GLSL copy is generated from the same constants.

**The glass isn't `transmission`.** That needs a render target, which is the wrong thing to
lean on in `expo-gl`. Instead the glass is drawn after the liquid with fresnel-driven
alpha — nearly clear face-on, bright and opaque at grazing angles. Reflections come from a
matcap baked procedurally into a `DataTexture`, so there's no environment map, no PMREM and
no image to load.

**The bottle is backlit.** Beer is always photographed backlit; without a glow behind it the
glass and the headspace read as a black silhouette no matter how good the shader is. That's
what the `Backdrop` glow is for, not decoration.

**`three` is redirected in `metro.config.js`.** From 0.186 three is ESM-only, and its
CommonJS entry — still the package's `main` — is nothing but a deprecation shim that calls
`process.emitWarning`, which Hermes doesn't have. `@react-three/fiber` does
`require("three")`, so without the redirect the app bundles cleanly and then dies on its
first require. Don't delete that config.

## Verifying changes

```
npm run verify                     # export + scan the artifact. use this, not `export`
cd ../beer-compass && npm test     # the pure maths
cd ../beer-compass && npm run dev  # see the bottle, tune it
```

`npm run export` on its own is a weaker check than it looks: it proves every module
*resolves*, never that one *evaluates*. A module whose top level throws on Hermes exports
without complaint and red-screens the moment a device loads it — which is precisely how the
three CJS shim got in. `npm run verify` exports and then greps the built bundle for that
class of problem.

Feel — the needle's swing, the slosh, the dive — can only be judged on a device.
