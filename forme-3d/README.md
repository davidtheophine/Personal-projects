# FORME 3D

A photoreal scanned man who tries on 3D clothes. This is **Phase 0**: a throwaway spike that
answers "does he look real, and do the clothes hold up?". The plan lives in
`../.context/plans/forme-3d.md`.

- Nothing is installed beyond npm packages.
- The tools used are three.js, three-mesh-bvh and glTF-Transform, plus macOS's own `sips` and
  `unzip`.
- No money is spent.
- No third-party assets go into git (see `CREDITS.md`), because this repo is public.

```sh
npm install --legacy-peer-deps
npm run fetch:scan            # ~320 MB of Ten24's 1.9 GB package, by HTTP range request
npm run prep:scan             # head/arms/body/shoes parts, sharp texture crops, landmarks
npm run fetch:makehuman       # MakeHuman body, targets, rig, garments; Khronos sneaker
node pipeline/fit-garments.mjs [--only sweater,jeans] [--debug]
npm run spike                 # http://localhost:5180
```

## How a garment ends up on the scan

`pipeline/fit-garments.mjs`, in plain JS:

1. **Rest.** Each free MakeHuman garment is fitted to MakeHuman's own body with its `.mhclo`.
   Each garment vertex is defined as a blend of three body vertices plus an offset.
2. **Pose.** That body's arms are turned onto the scan's arms in two segments, upper arm then
   forearm, using MakeHuman's rig weights. Garments carry the same weights.
3. **Align and wrap.** The body is scaled onto the scan by landmarks, then pulled onto the
   scan's surface (closest point plus smoothing). Garments ride along through their `.mhclo`
   references.
4. **Clean up.**
   - Open modelled seams are closed, and small holes are filled.
   - Each garment is subdivided twice and smoothed.
   - Garments are pushed clear of the visible skin only (head and neck).
5. **Layer.**
   - Bottoms are tucked under every top at the waist.
   - Hems are lifted to rest on the sneakers (`spike/src/placement.js` is shared with the
     viewer).
6. **Cover masks.**
   - Each scan vertex gets one bit per garment meaning "this garment covers me". The viewer
     discards covered scan fragments, so the scanned sweater, jeans and shoes never poke
     through.
   - Openings (cuffs, collars, hems) stay open, and skin is only hidden right under a garment.

## Viewer controls and URL parameters (`spike/`)

- Drag to spin, with momentum. Scroll to zoom.
- HUD:
  - five camera shots
  - Zara knit colours, which sweep across the sweater on a spring
  - three sneaker colourways

| Param | Effect |
|---|---|
| `?shot=full\|head\|torso\|legs\|feet` | camera shot |
| `?rot=90` | turntable angle |
| `?wear=sweater,jeans,sneaker,beanie` | pieces worn (also `fisherman`, `trousers`, `none`) |
| `?from=ecru&to=navy&seam=0.5` | freeze the colour swap mid-sweep |
| `?shoe=0..2` | sneaker colourway |
| `?debug=cage-aligned\|cage-wrapped` | show the invisible fitting body (run the fitter with `--debug`) |
| `?bare` | hide the HUD |

Screenshots: `node spike/scripts/shot.mjs <url> <out.png> [waitMs] [w] [h]`. The live swap:
`node spike/scripts/sweep.mjs <outDir>`.

## Known gaps

- The scan was made wearing a sweater, jeans and shoes, so only his head, neck and hands are
  skin. That means long sleeves and full-length bottoms only. A short-sleeve tee needs the paid
  3DScanStore pack (plan, Path B).
- The free garments are game-quality: 1K textures and generic cuts. They read well at full-body
  and torso distance, but are softer than the face up close.
- A crew neck lower than his scanned collar shows that collar underneath, which reads as an
  undershirt.
- Faint specks at some outer wrists.
