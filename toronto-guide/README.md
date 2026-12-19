# Toronto — a folding paper guide (WebGL prototype)

An **editorial city guide that opens like a real folded map**, rendered with
WebGL (React Three Fiber + three.js). It starts as a square; you **grab an edge
and pull it open** — down first to reveal the intro, then out to the right for
each category — flip it over for the back run, and fold it back into a square.

The whole guide is **one continuous sheet of paper**, deformed on the CPU each
frame: soft *rounded* creases (not rigid hinges), a gentle bow so it's never
dead-flat, a page-curl during the flip, and lightly under-damped springs so the
paper has follow-through, not a mechanical glide.

## The fold (a map fold)

Three tall panels (1:2) side by side — the accordion — plus a horizontal crease
that folds the whole sheet in half. Fully open front = 3 panels wide × 2 tall;
fully closed = a square.

| | Front | Back (after the flip) |
|---|---|---|
| Panel 1 | Cover (top) + How-to-read (bottom) | Design |
| Panel 2 | Cafés | Lifestyle |
| Panel 3 | Eats | Drinks |

Opening sequence: **square → (pull down) tall rectangle with the intro → (pull
right) Cafés → Eats → (flip) Drinks · Lifestyle · Design → fold back to a
square.**

## Quick start

```bash
npm install --legacy-peer-deps   # see "Dependencies" note below
npm run dev
```

Open the printed `http://localhost:5173/`.

- **Grab the paper and pull.** Pull **down** to unfold the vertical fold; pull
  **right** to open the next accordion panel. Pull an open fold **past halfway**
  and it springs open; let go before halfway and it springs back — like opening a
  real folded map. Keep going to flip it over and fold it back to a square.

## URL params (handy for demos / captures)

- `?fold=<stop>` — start at a stop: `closed`, `rectangle`, `cafes`, `eats`
  (`front-flat`), `flip` (`back-flat`), `lifestyle`, `drinks`, `end`.
- `?bare` — hide the caption for a clean capture.

Console hooks (used by the screenshot script and for deep links):
`window.__setFold(P)` jumps to a numeric progress `P ∈ [0,7]`;
`window.__foldTo('cafes')` eases to a named stop; `window.__foldProgress()` reads it.

## How it works

- **Geometry:** one subdivided plane, deformed analytically each frame
  (`foldSurface.js`). Every crease turns about a Y-parallel axis, so the strip is
  bent by walking its length like a turtle (soft creases = the fold angle ramped
  across a small band); the bottom half is then rotated up behind the top for the
  vertical fold. A per-layer depth offset stacks folded sheets cleanly.
- **Two sides:** a front-facing mesh (front atlas) and a back-facing mesh (back
  atlas) share the geometry; only the side facing the camera is drawn, swapped at
  the flip midpoint — so the back never peeks or z-fights during front states.
- **Interaction:** grab-and-commit with a 50% threshold and an under-damped
  spring (`useFoldController.js`); pull axis depends on the active fold.
- **Content:** each side is drawn into a canvas **atlas** with editorial
  typography (`faceTexture.js`) from one data file (`content/guide.js`), so the
  type creases with the paper.
- **Camera:** auto-frames the live bounds; looks head-on when closed (so the eye
  can't see past the cover to the stack behind it) and swings to a 3/4 angle as
  it opens.

## Project structure

```
src/
  App.jsx                 Canvas, lights, shadows, studio env fill
  guideConfig.js          dialed-in values (sheet dims, fold signs, flex, drag, colours)
  pamphlet/
    PaperSheet.jsx        the mesh(es) + frame loop (spring, deform, flip, framing)
    foldSurface.js        geometry + per-frame developable-fold deformation
    useFoldController.js   grab-and-commit → progress, spring, window hooks, ?fold=
  paper/
    paperMaps.js          procedural paper-fibre normal map
  content/
    guide.js              the data: six categories × five Toronto picks
    faceTexture.js        draws the front/back atlas (tall editorial faces)
  ui/
    Hint.jsx              fade-on-first-interaction caption
scripts/
  shot.mjs                dev-only puppeteer screenshot helper (all stages)
```

## Tuning

Everything dialed lives in **`src/guideConfig.js`** — panel size, subdivision,
`creaseBand` (crease softness), `FOLD_SIGN`, the `FLEX` block (bow / velocity
flex / page curl / resting undulation), `SPRING` (paper flutter), drag
sensitivity + commit threshold, and the palette. Re-curate the places in
**`src/content/guide.js`**.

## Content note

The Toronto picks are illustrative and hand-curated for the prototype — not a
live, verified directory. Swap them freely.

## Dependencies note

Install with `--legacy-peer-deps` (drei 10 false-positives on R3F 9's peer
resolver). Versions are pinned (three 0.185, R3F 9, React 19) to match the
`metal-card` prototype. Note: drei's `<SoftShadows>` (PCSS) fails to link under
software-WebGL here, so shadows use the standard soft shadow map.

## Screenshots (dev)

`node scripts/shot.mjs [url] [outDir]` drives the system Chrome (software WebGL)
to capture every fold stage (`/tmp/tg-*.png`) and report page errors. Not part of
the app bundle.
