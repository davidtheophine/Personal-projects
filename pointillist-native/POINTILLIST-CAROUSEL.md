# Pointillist carousel — implementation brief

Build a carousel of uploaded photos where **every slide except the focused one is rendered as a
pointillist painting**, and the focused slide is the untouched original. Dab size varies by slide:
the further a slide is from focus, the coarser its dabs, so the carousel reads as a scene
resolving into focus as you scroll to it.

The shaders here are lifted from a working Expo/WebGL app (`pointillist-native` in
`davidtheophine/Personal-projects`), where they run at 60fps against a live camera. They are
known-good GLSL ES 1.00 — WebGL 1 compatible. Everything *around* them is different for this
project, and the differences are the point of this document: your input is a **static image**, so
you render on demand and cache, not in a `requestAnimationFrame` loop.

---

## 1. The look, in one paragraph

Each dab is the **mean of every pixel underneath it**. That is the whole idea: dab size is not a
brush setting, it is the size of the averaging window, so a bigger dab genuinely generalises more
of the photo rather than just drawing bigger circles. Dabs sit on a "paper" colour that shows
through the gaps, swell slightly in darker tones the way loaded paint does, and carry a little
per-dab size jitter so the grid does not read as a print screen.

## 2. Settings this brief asks for

| Uniform | Value | Why |
| --- | --- | --- |
| `uSaturation` | `2.0` | Maximum colour. `0` is graphite, `1` is true colour, `2` pushes hues past life. |
| `uLevels` | `17` | Highest palette = **no** posterisation. The shader treats anything outside `[2, 16]` as continuous, so `17` means "full". |
| `uFill` | `1.02` | Dab diameter as a fraction of its cell. Slightly over 1 lets dabs touch. |
| `uJitter` | `0.1` | Per-dab size wobble. |
| `uLumaSize` | `0.22` | How much darker tones swell a dab. |
| `uStagger` | `0` | `0` square grid, `0.5` brickwork rows. Try `0.5`, it reads more hand-placed. |
| `uPaper` | `#0A0A0B` or `#FFFFFF` | The ground in the gaps. Black or white; anything else is a tint of one. |
| `uPaperTint` | `0.0` | Bleed of dab colour into the gaps. |
| Dab size | **variable** | Per slide, from distance to focus. See §7. |

## 3. Two passes, and why it matters

Do **not** average per output pixel. The pipeline is:

1. **Cell pass** → render one fragment *per dab* into a small offscreen texture (`cols × rows`),
   box-averaging the photo over that dab's footprint and grading the colour.
2. **Dab pass** → render full size, read the cell texture with `NEAREST`, paint the dabs.

Averaging once per dab instead of once per pixel is what makes dab size free. A 40pt dab on a
1200px slide covers ~1600 source pixels; doing that work per output pixel is ~1600× the sampling
for an identical result. The split also means the expensive part scales with *dab count*, not
output resolution.

## 4. Files to create

```
src/pointillist/shaders.js    the GLSL below, as exported strings
src/pointillist/renderer.js   program/FBO setup and the two-pass draw
src/pointillist/transform.js  cover-crop fit (§6)
src/pointillist/cache.js      rendered-bitmap cache keyed by photo + dab bucket
src/carousel/Carousel.jsx     slides, focus tracking, cross-fade
```

## 5. The shaders

Verbatim-usable. Uniform names are renamed from the source app (`uCamera` → `uPhoto`) and the
shape variants are dropped; dots only. Appendix A adds squares and triangles if you want them.

```js
// src/pointillist/shaders.js

/** Oversized triangle covering clip space; avoids a quad + index buffer. */
export const SCREEN_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3])

export const SCREEN_VERT = `
precision highp float;
attribute vec2 aPos;
varying vec2 vScreen;
void main() {
  vScreen = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

// --- Pass 1: average the photo over each dab, then grade -------------------
export const CELL_FRAG = `
precision highp float;
varying vec2 vScreen;

uniform sampler2D uPhoto;
uniform vec2  uGrid;         // dab columns / rows
uniform mat2  uPhotoXform;   // screen space -> photo uv (flip + cover crop)
uniform vec2  uPhotoCenter;
uniform float uStagger;      // 0 = square grid, 0.5 = brickwork rows
uniform float uSaturation;   // 0 = graphite, 1 = true colour, >1 = pushed
uniform float uLevels;       // palette steps; outside [2, 16] means continuous

vec2 toPhoto(vec2 screenUv) {
  return uPhotoXform * (screenUv - 0.5) + uPhotoCenter;
}

void main() {
  // One fragment == one dab. gl_FragCoord is the dab's grid index + 0.5.
  vec2 id = floor(gl_FragCoord.xy);
  float shift = mod(id.y, 2.0) * uStagger;
  vec2 screenUv = (id + 0.5 - vec2(shift, 0.0)) / uGrid;

  // 4x4 box average across this dab's own footprint. The transform is affine,
  // so one cell in screen uv is a constant step in photo uv.
  vec2 cellStep = abs(uPhotoXform * (1.0 / uGrid));
  vec3 acc = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i), float(j)) - 1.5) * 0.25 * cellStep;
      acc += texture2D(uPhoto, toPhoto(screenUv) + o).rgb;
    }
  }
  vec3 c = acc * (1.0 / 16.0);

  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 graded = mix(vec3(luma), c, uSaturation);

  if (uLevels > 1.5 && uLevels < 16.5) {
    float steps = uLevels - 1.0;
    graded = floor(graded * steps + 0.5) / steps;
  }

  // Alpha carries the *ungraded* luminance so pass 2 can size dabs by tone
  // even when saturation is zero. Do not drop this.
  gl_FragColor = vec4(clamp(graded, 0.0, 1.0), luma);
}
`

// --- Pass 2: paint the dabs ------------------------------------------------
export const DOT_FRAG = `
precision highp float;
varying vec2 vScreen;

uniform sampler2D uCells;
uniform vec2  uResolution;   // drawing buffer, device px
uniform vec2  uGrid;         // dab columns / rows
uniform float uFill;         // dab diameter as a fraction of its cell
uniform float uStagger;
uniform float uJitter;       // per-dab size wobble
uniform float uLumaSize;     // how much darker tones swell the dab
uniform vec3  uPaper;
uniform float uPaperTint;    // bleed of dab colour into the gaps

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 cellPx = uResolution / uGrid;
  float radiusBase = 0.5 * min(cellPx.x, cellPx.y) * uFill;

  // Walk the 3x3 neighbourhood, not just this fragment's own cell, so dabs may
  // overlap (uFill > 1) instead of being clipped square at the cell boundary.
  vec2 baseId = floor(frag / cellPx);
  float bestCover = 0.0;
  vec3 bestColour = vec3(0.0);
  vec3 nearColour = vec3(0.0);
  float nearDist = 1e9;

  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 id = baseId + vec2(float(dx), float(dy));
      if (id.x < 0.0 || id.y < 0.0 || id.x >= uGrid.x || id.y >= uGrid.y) continue;

      float shift = mod(id.y, 2.0) * uStagger;
      vec2 centre = (id + 0.5 - vec2(shift, 0.0)) * cellPx;
      vec4 cell = texture2D(uCells, (id + 0.5) / uGrid);

      float swell  = 1.0 + uLumaSize * (0.5 - cell.a) * 2.0;
      float wobble = 1.0 + uJitter * (hash(id) - 0.5) * 2.0;
      float radius = radiusBase * swell * wobble;

      float d = distance(frag, centre);
      // Two pixels of antialiasing straddling the dab edge.
      float cover = 1.0 - smoothstep(-1.0, 1.0, d - radius);
      if (cover > bestCover) { bestCover = cover; bestColour = cell.rgb; }
      if (d < nearDist) { nearDist = d; nearColour = cell.rgb; }
    }
  }

  vec3 paper = mix(uPaper, nearColour, uPaperTint);
  gl_FragColor = vec4(mix(paper, bestColour, bestCover), 1.0);
}
`
```

## 6. The cover-crop transform

The dab pass renders into a slide-shaped viewport; the photo has its own aspect. Pass a `mat2`
plus a centre that maps screen uv to photo uv, cropping rather than letterboxing.

```js
// src/pointillist/transform.js

/**
 * @param viewAspect  slide width / height
 * @param photoAspect photo width / height
 * @returns { xform, centre } — xform is a COLUMN-MAJOR mat2 for uniformMatrix2fv
 */
export function coverTransform(viewAspect, photoAspect) {
  // Scale down whichever axis would otherwise letterbox, so the photo always
  // fills the frame and we crop instead of padding.
  const sx = Math.min(1, viewAspect / photoAspect)
  const sy = Math.min(1, photoAspect / viewAspect)

  // The -sy is the vertical flip, and it is NOT optional. gl_FragCoord.y runs
  // upward, while a texture uploaded from an <img> or a canvas with
  // UNPACK_FLIP_Y_WEBGL unset puts the image's TOP row at v = 0. Without the
  // negation every slide renders upside down — and it looks plausible enough
  // on a symmetrical photo to survive review.
  return { xform: [sx, 0, 0, -sy], centre: [0.5, 0.5] }
}
```

If you set `gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)` on upload instead, use `+sy` here.
Pick one and be consistent; doing both flips it back.

## 7. Variable dab size

Drive dab size from distance to focus, in slide units:

```js
const MIN_DAB = 4      // px, nearest neighbours — nearly photographic
const MAX_DAB = 42     // px, far slides — blocks of colour
const BUCKETS = 6      // quantisation, see below

export function dabSizeFor(offsetInSlides) {
  const t = Math.min(1, Math.abs(offsetInSlides) / 3)   // saturate by 3 slides out
  const raw = MIN_DAB + (MAX_DAB - MIN_DAB) * t * t     // t² — ramps late, so
                                                        // near-focus slides stay
                                                        // readable
  return Math.round(raw / (MAX_DAB / BUCKETS)) * (MAX_DAB / BUCKETS)
}
```

**Quantise to buckets.** Without it, every scroll pixel is a new dab size, every slide needs a
re-render each frame, and the cache never hits. Six buckets is visually continuous while keeping
the number of distinct renders to `slides × 6` worst case.

Grid size follows from dab size, and must be clamped so a tiny dab does not ask for a
hundred-thousand-cell texture:

```js
const cols = Math.max(1, Math.min(512, Math.round(slideWidth  / dab)))
const rows = Math.max(1, Math.min(512, Math.round(slideHeight / dab)))
```

## 8. Carousel architecture

This is where a port most often goes wrong. Three rules:

### One WebGL context, not one per slide

Browsers cap live WebGL contexts (commonly 8–16) and silently kill the oldest when you exceed it.
A carousel with twenty slides must **not** create twenty contexts. Use a single offscreen
`<canvas>` with one context, render slides into it one at a time, and copy the result out.

### Render on demand and cache — there is no animation loop

The source app runs a `requestAnimationFrame` loop because its input is a live camera. **Yours is
a static photo: identical inputs give an identical image forever.** So:

```js
// src/pointillist/cache.js
const cache = new Map()   // `${photoId}:${dab}` -> ImageBitmap

export async function pointillise(photo, dab, w, h, renderer) {
  const key = `${photo.id}:${dab}`
  const hit = cache.get(key)
  if (hit) return hit

  renderer.render({ texture: photo.texture, photoAspect: photo.aspect, dab, width: w, height: h })
  // createImageBitmap detaches the pixels from the shared GL canvas, so the
  // next slide's render cannot overwrite what this slide is displaying.
  const bitmap = await createImageBitmap(renderer.canvas)
  cache.set(key, bitmap)
  return bitmap
}
```

Each slide draws its cached bitmap into its own small 2D canvas (`ctx.drawImage(bitmap, 0, 0)`) or
uses it as a CSS `background-image` via `OffscreenCanvas`/blob. Scrolling then costs nothing but
CSS transforms, and the carousel stays at 60fps no matter how heavy the shader is.

Evict by LRU at ~40 entries; `ImageBitmap`s hold real memory. Call `bitmap.close()` on eviction.

### The focused slide is an `<img>`, not a render

Do not render the focused slide at dab size 1. Just show the original image element. It is free,
pixel-exact, and avoids a pointless full-resolution GL pass.

## 9. The focus transition

Cross-fade, and keep both layers mounted:

```jsx
<div className="slide">
  <img src={photo.url} style={{ opacity: focused ? 1 : 0 }} />
  <canvas ref={canvasRef} style={{ opacity: focused ? 0 : 1 }} />
</div>
```

With `transition: opacity 260ms ease-out` on both. Because the pointillist layer is a cached
bitmap, the fade costs nothing.

Two details that make it feel intentional rather than like a swap:

- **Fade the pointillist layer out slightly faster than the image fades in** (e.g. 200ms vs
  280ms). A symmetrical cross-fade dips in brightness halfway through, because both layers are
  partly transparent over the background at once.
- **Pre-warm the neighbours.** Render dab buckets for `focus ± 1` before they are needed, during
  idle time (`requestIdleCallback`). Otherwise the first scroll shows blank slides while the
  shader runs.

If you want the fancier version — dabs visibly shrinking as a slide comes into focus — that one
slide does need per-frame renders during the animation. Budget for it: run it only for the single
animating slide, never for the whole carousel, and only above a measured frame-time threshold.

## 10. Quality: the texture trap

**A `LINEAR`-filtered NPOT texture aliases badly at coarse dab sizes.** A 40px dab on a 1600px
photo averages ~1600 source pixels, but the 4×4 box takes 16 taps — so the dab colour is sampled
noise rather than a mean, and scrolling makes it crawl.

You cannot fix this with mipmaps directly: **WebGL 1 forbids mipmaps on non-power-of-two
textures**, and an uploaded photo is virtually never POT. `generateMipmap` on it is an error, and
`MIN_FILTER` must be `LINEAR` or `NEAREST`, with both wrap modes `CLAMP_TO_EDGE`. Get that wrong
and the texture samples as transparent black with no error.

The fix that fits this project: **pre-downscale on a 2D canvas before upload.** The browser's
`drawImage` downscale is a decent box filter, and your photo is static so you pay once.

```js
// Longest edge ~1280 is plenty: the grid never exceeds 512 cells, and 4x4 taps
// across a 2.5px cell is already a true average.
function prepare(img, maxEdge = 1280) {
  const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c   // upload this, not the original
}
```

Upload with:

```js
gl.bindTexture(gl.TEXTURE_2D, tex)
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)   // §6 assumes this
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, prepared)
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
```

If you still see crawl at the coarsest bucket, raise the box average from 4×4 to 6×6 in
`CELL_FRAG` — the loop bounds are the only change, and it costs nothing because the cell pass runs
once per dab, not per pixel.

## 11. Renderer skeleton

```js
// src/pointillist/renderer.js
import { SCREEN_TRIANGLE, SCREEN_VERT, CELL_FRAG, DOT_FRAG } from './shaders'
import { coverTransform } from './transform'

const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false })
  const cellPass = link(gl, CELL_FRAG, ['uPhoto','uGrid','uPhotoXform','uPhotoCenter','uStagger','uSaturation','uLevels'])
  const dotPass  = link(gl, DOT_FRAG,  ['uCells','uResolution','uGrid','uFill','uStagger','uJitter','uLumaSize','uPaper','uPaperTint'])

  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, SCREEN_TRIANGLE, gl.STATIC_DRAW)

  const cellTex = gl.createTexture()
  const cellFbo = gl.createFramebuffer()

  function render({ texture, photoAspect, dab, width, height, look }) {
    canvas.width = width
    canvas.height = height

    const cols = Math.max(1, Math.min(512, Math.round(width / dab)))
    const rows = Math.max(1, Math.min(512, Math.round(height / dab)))

    // Reallocated per render. The source app avoids this with a max-size
    // texture used as a sub-rect, because it drags a live slider; you render on
    // demand, so a texImage2D per render is irrelevant and the simpler code
    // drops a whole uniform (uGridMax).
    gl.bindTexture(gl.TEXTURE_2D, cellTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    // NEAREST: every pixel of a dab must take exactly one cell's colour.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, cellFbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cellTex, 0)

    const { xform, centre } = coverTransform(width / height, photoAspect)

    // Pass 1 — one fragment per dab.
    gl.viewport(0, 0, cols, rows)
    gl.useProgram(cellPass.program)
    bindQuad(gl, quad, cellPass)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(cellPass.u.uPhoto, 0)
    gl.uniform2f(cellPass.u.uGrid, cols, rows)
    gl.uniformMatrix2fv(cellPass.u.uPhotoXform, false, xform)
    gl.uniform2fv(cellPass.u.uPhotoCenter, centre)
    gl.uniform1f(cellPass.u.uStagger, look.stagger)
    gl.uniform1f(cellPass.u.uSaturation, look.saturation)   // 2.0
    gl.uniform1f(cellPass.u.uLevels, look.levels)           // 17 = continuous
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // Pass 2 — paint the dabs to the canvas.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, height)
    gl.useProgram(dotPass.program)
    bindQuad(gl, quad, dotPass)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, cellTex)
    gl.uniform1i(dotPass.u.uCells, 0)
    gl.uniform2f(dotPass.u.uResolution, width, height)
    gl.uniform2f(dotPass.u.uGrid, cols, rows)
    gl.uniform1f(dotPass.u.uFill, look.fill)
    gl.uniform1f(dotPass.u.uStagger, look.stagger)
    gl.uniform1f(dotPass.u.uJitter, look.jitter)
    gl.uniform1f(dotPass.u.uLumaSize, look.lumaSize)
    gl.uniform3fv(dotPass.u.uPaper, hexToRgb(look.paper))
    gl.uniform1f(dotPass.u.uPaperTint, look.paperTint)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return { gl, canvas, render }
}
```

The two helpers, in full. Note that both failure paths **throw with the info log**: a silently
failed compile renders black, and you will spend an hour on it.

```js
// src/pointillist/boilerplate.js
import { SCREEN_VERT } from './shaders'

function compile(gl, type, src) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`shader failed to compile: ${gl.getShaderInfoLog(sh)}`)
  }
  return sh
}

export function link(gl, fragSource, uniformNames) {
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, SCREEN_VERT))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragSource))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`program failed to link: ${gl.getProgramInfoLog(program)}`)
  }
  const u = {}
  for (const name of uniformNames) u[name] = gl.getUniformLocation(program, name)
  return { program, u, aPos: gl.getAttribLocation(program, 'aPos') }
}

export function bindQuad(gl, quad, pass) {
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.enableVertexAttribArray(pass.aPos)
  gl.vertexAttribPointer(pass.aPos, 2, gl.FLOAT, false, 0, 0)
}
```

Add `import { link, bindQuad } from './boilerplate'` to `renderer.js`.

## 12. Verification checklist

Work through these in order; each one catches a failure the next would mask.

1. **Shaders compile.** Throw on `getShaderInfoLog`. Black output with no error is almost always
   a swallowed compile failure.
2. **One slide, dab size 20, saturation 2, levels 17.** You should see coloured dabs on your paper
   colour. If it is a flat field, the cell pass is sampling outside the photo — check the
   transform's sign.
3. **Orientation.** Render a photo with an obvious top and bottom. Upside down means the `-sy` in
   §6 disagrees with your `UNPACK_FLIP_Y_WEBGL`.
4. **Aspect.** A 16:9 photo in a 3:4 slide must crop, not squash. Check both tall-in-wide and
   wide-in-tall.
5. **Dab size sweep.** 4 → 42. Dab count should change, framing should not.
6. **Context count.** Assert exactly one WebGL context exists after mounting twenty slides.
7. **Cache hit rate.** Log it while scrolling. If it is near zero, your buckets are not
   quantising (§7).
8. **Focus swap.** The focused slide must be the `<img>` — confirm by diffing it against the
   source file, not by eye.

## 13. What not to copy from the source app

- **The `requestAnimationFrame` loop.** Static input; render on demand.
- **`uGridMax` and the max-size cell texture.** That exists to avoid reallocating while a slider
  is dragged. You do not have that problem.
- **The camera transform.** `camera-transform.js` enumerates rotations and mirrorings because a
  phone camera's texture orientation is not queryable. An uploaded photo needs only §6.
- **Device-orientation compensation.** Irrelevant, and actively wrong for a static image: it would
  spin the photo as the device turns.

---

## Appendix 0 — this document was run before it was handed over

The shader, transform and renderer blocks above were extracted straight out of this markdown,
wired into a WebGL 1 harness and executed in Chrome against a real photo, at
`saturation: 2.0` / `levels: 17` and dab sizes 7px, 20px and 42px from a single shared context,
each result pulled out with `createImageBitmap`. Result: both programs compiled and linked,
`gl.getError()` returned `0`, no page errors, correct cover crop and correct vertical
orientation at all three sizes.

So the GLSL compiles and the pipeline produces the intended image. What is **not** verified is
everything specific to your project: the carousel itself, focus tracking, the cross-fade, cache
eviction, and the `requestIdleCallback` pre-warm are described here but were not built. Treat
§§1–7 and 10–11 as known-good and §§8–9 as a design to implement and test.

---

## Appendix A — square and triangle dabs

Optional. Replace the `cover` line with a shape-aware signed distance:

```glsl
uniform float uShape;   // 0 = dot, 1 = square, 2 = triangle

float sdDot(vec2 p, float r) { return length(p) - r; }

float sdSquare(vec2 p, float r) {
  // Area-matched to the circle: 4a^2 = pi*r^2 -> a = r*sqrt(pi)/2. Without
  // this, switching shape also changes how much ink lands, and the size
  // control means something different per shape.
  vec2 q = abs(p) - r * 0.8862269;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0));
}

float sdTriangleCell(vec2 p, float hw, float hh, float flip) {
  p.y *= flip;
  p.x = abs(p.x);
  float base = -hh - p.y;
  vec2 n = normalize(vec2(2.0 * hh, hw));
  return max(base, dot(p - vec2(hw, -hh), n));
}

float sdDab(vec2 p, float r, vec2 cell, float flip) {
  if (uShape < 0.5) return sdDot(p, r);
  if (uShape < 1.5) return sdSquare(p, r);
  // Triangles TILE rather than being area-matched. Area-matched, each one sits
  // islanded in its cell behind a wide inverted-triangle gap and reads as a dot
  // screen made of triangles. Alternating point-up/point-down with a base
  // spanning two cells makes neighbours share a whole edge.
  //
  // BLEED is not a fudge. Two triangles meeting on a shared edge both sit at
  // cover 0.5 there, because the antialias straddles the boundary, and taking
  // the greater of the two leaves the paper half visible — a pale seam along
  // every edge. The overlap has to exceed the antialias width to close it.
  const float BLEED = 1.12;
  float k = BLEED * r / (0.5 * min(cell.x, cell.y));
  return sdTriangleCell(p, cell.x * k, 0.5 * cell.y * k, flip);
}
```

and in `main()`:

```glsl
float flip = mod(id.x + id.y, 2.0) < 0.5 ? 1.0 : -1.0;
float cover = 1.0 - smoothstep(-1.0, 1.0, sdDab(frag - centre, radius, cellPx, flip));
```

## Appendix B — look constants worth trying

| Change | Effect |
| --- | --- |
| `stagger: 0.5` | Brickwork rows instead of a square grid. Reads more hand-placed, less like a print screen. |
| `jitter: 0.25` | Looser, more obviously hand-made. Above ~0.35 it starts to look like a mistake. |
| `lumaSize: 0.4` | Darker areas swell noticeably — closer to actual loaded paint. |
| `paperTint: 0.15` | Gaps pick up a little of the nearest dab's colour; softer, less graphic. |
| `fill: 0.85` | Clearly separated dabs with paper between every one. A halftone look. |
| `levels: 5` | Hard posterisation. Not what this brief asks for, but worth seeing once. |
