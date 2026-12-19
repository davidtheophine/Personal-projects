# FORME — radial outfit-builder

A proof-of-concept interaction for a fictional clothing brand. A figure stands on a circular
stage at screen centre; clothing rails radiate through that centre as spokes, one per
category. Hover a rail, scroll it, and the item that reaches the centre gets worn. A running
outfit total and a Buy button sit at the bottom.

Built from a paper sketch. The goal is a *feelable* concept, not a store.

```
npm install --legacy-peer-deps   # npm's resolver false-positives on the pmndrs peer graph
npm run dev                      # http://localhost:5173
```

| URL param | Effect |
|---|---|
| `?bare` | hide the bottom bar, for clean captures |
| `?slow` | scale every spring to 25% so motion can be reviewed frame-by-frame |

## The one decision everything follows from

The figure is **2.5D inside a real 3D scene**. True 3D try-on needs a garment mesh authored
and skinned per item to one specific body rig — Blender work per product. (Free rig-matched
modular garment sets *do* exist — Quaternius ships CC0 ones in glTF — but the available
content is stylized game characters, not a fashion catalog.)

So the figure is a flat dress-form cutout on a plane, and garments are further flat layers at
stepped Z depths. Everything still lives in the WebGL scene, so the lighting, the soft
contact shadow, the pointer parallax and the perspective rails are all real. Because a
garment is just flat art, any garment we can draw or key works immediately — the rails hold
thirty items rather than three.

`src/stage/Figure.jsx` is the seam. It owns *where the body is*: the anchor point per slot.
Rails know nothing about anatomy — they only report "slot `tops` is now item `x`". Dropping
in a real 3D mannequin means rewriting that one file.
(`threejs.org/examples/models/gltf/Michelle.glb` is CC0, rigged, 3.3 MB and CORS-open.)

## How the rails work

Four full axes through the origin — 0°, 45°, 90°, 135° — exactly as sketched. Because the
selected item sits *at* the origin, the rest of a collection falls on **both sides** of the
stage, which is why the sketch shows tees to the left and right.

Position is a continuous item index: `pos` is the index at the origin, so item *i* lives at
`(i - pos) * spacing` along the axis. Snap targets are the integers; bounds are `[0, count-1]`.

- **Hover targeting** uses one full-screen invisible surface. Per-rail hitboxes would all
  collide at the centre, so instead the pointer's angle is folded into `[0, π)` — a rail is an
  axis, not a direction — and the nearest one within a tolerance wins.
- **The selected item is culled entirely** at the origin, so it reads as having been absorbed
  onto the body rather than smudging the figure it just became.
- **Approaching items lean toward the body and grow** before ghosting out, telegraphing what
  is about to happen instead of blindly interpolating to it.
- **Garments enter the figure from the direction of their own rail** and leave the same way.
  Symmetric enter/exit is what keeps it feeling like one space.
- **Dimming is relative.** With nothing hovered every rail reads at full strength; only once
  you pick one do the others recede.

## Motion

All dialled-in values live in `src/config.js`. Iterate there.

`src/motion/spring.js` implements Apple's two-parameter model — **damping ratio** and
**response** — rather than mass/stiffness/damping. It is stepped by hand from `useFrame`,
sub-stepped at a fixed 1/120s so a low `response` or a backgrounded tab can't blow up the
integrator. `maath`'s `easing.damp` is deliberately *not* used for the rails: it holds no
velocity state, so it can do neither velocity handoff nor overshoot.

Bounce is reserved for motion the user's own gesture threw. Rails settle at ζ=0.85 because a
flick preceded them; a garment landing on the body gets ζ=1.0, because overshoot on something
you didn't throw feels wrong.

**Momentum projection** (`src/motion/project.js`) lands a flick where it was *thrown*, not
where it was released, using the exponential-decay form
`(v/1000)·d/(1−d)` — not the textbook `v²/2a`. Note this function is scale-invariant
(`project(v·k)/k == project(v)`), so Apple's `d = 0.998` works unchanged in item-index units:
it means "half a second of travel at release velocity", about five items on a hard flick.
`0.99` would give roughly one item, which reads as the rail refusing to be thrown. A
`maxFlingItems` clamp is a cleaner limiter for a discrete rail than detuning the decay.

Release velocity is handed to the spring as its initial velocity, so there is no seam between
dragging and animating. Rails are grabbable mid-flight, and re-targeting keeps the current
velocity so a reversal doesn't hit a discontinuity. Ends resist with a rubber-band rather than
stopping dead. Nothing on the input path is debounced.

**Reduced motion is a gentler equivalent, not an absence.** Rails still scroll — that's the
function, not decoration — but `springFor()` critically damps everything, and parallax and
speed-stretch switch off. `scripts/a11y.mjs` verifies the path still *works* rather than
merely not crashing.

## Art

Procedural canvas-2D silhouettes (`src/art/`), following the approach in the sibling
`metal-card` project: integer-hash value noise, no trig, drawn to a canvas and uploaded as a
`CanvasTexture`. The figure is a tailor's dress form rather than a person — it shares a
rendering language with the drawn garments and sidesteps every question a photographic body
would raise about *which* body.

That coherence rule is the important one: a photographic person wearing flat drawn garments
reads as broken. Figure and worn garment must match. Swapping in keyed product photography
means changing `src/art/garmentArt.js` and `src/stage/Figure.jsx` together, not one of them.

## Scripts

| Script | Purpose |
|---|---|
| `node scripts/shot.mjs [url] [out] [waitMs]` | headless still **and page/console error report** |
| `node scripts/drive.mjs` | drives real pointer + wheel input, prints what the app did at each step |
| `node scripts/a11y.mjs` | re-runs the flow under `prefers-reduced-motion: reduce` |

`drive.mjs` is the one that matters: it is the difference between verifying the thing renders
and verifying it works.

## Known gaps

- The figure doesn't turn. Pointer parallax moves the camera, not the body; true rotation
  waits for the 3D-mannequin swap.
- `+` and search in the pill are affordances only.
- Buy sets a local "Added" state; there is no cart page.
- One chunk, ~1.1 MB (mostly three.js). Fine for a concept, would want code-splitting to ship.
