# Letter Shelf: the case study

Two pages:
- **`index.html`** is the case study for davidtheophine.com: the design story (exploring wide in
  the browser, then deciding on the phone), with the interactive figures explaining how each part
  works. It's the only page `npm run build` ships.
- **`internal.html`** is the long, technical version (code panels, stack, rigs, glossary), for
  David's own reading. It's served by `npm run dev` and left out of the build.

Both are about how Letter Shelf was made. It's built with the explainer kit
(field skin: Geist, white, `#f2f2f2` plates). The three CanvasKit figures (the paper, the stamps,
the dial) run the app's own drawing code in the browser. The three side-on figures (the fold, the
flap, the stack) call the app's own geometry functions. Everything else is a recording or a still
of the real app.

```sh
npm run dev          # http://localhost:5191 (the studio's Vite; nothing installed here)
npm run build        # → dist/: index.html, assets/, canvaskit/, kit/ (relative paths)
node scripts/serve-dist.mjs            # dist/ under /letter-shelf/, as the site would serve it
node scripts/check.mjs http://localhost:5193/letter-shelf/ [--w 390] [--reduce]
                                       # drives every figure, checks each control changes it
```

## Putting it on the site

1. Run `npm run build`.
2. Copy `dist/` to the portfolio's `public/letter-shelf/`. It's served at `/letter-shelf/`, so
   link to it with `data-astro-reload`, or `target="_blank"`.
3. It passes `scripts/verify-build.mjs`'s banned strings (no `dialkit`, `agentation`, `DialRoot`
   or `useDialKit` in any .html, .js or .css). Keep it that way: prose may say "DialKit", but a
   lowercase import or URL fails the site's build.

Weight:
- The folder is about 19 MB.
- A visit first loads the page, its CSS and JS (about 160 KB gzipped) and the hero still.
- The videos load only when played or scrolled to.
- CanvasKit (8 MB raw, about 2.5 to 3.2 MB compressed) loads when a live figure comes within a
  screen.

The footer's QR opens the published Expo Go update. Run `npm run share` in `letter-shelf/` first:
the published update is from Nov 27.

## How it's put together

- `vite.config.js`:
  - `@app` is the app (`..`).
  - CanvasKit is served in dev and copied to `dist/canvaskit/` on build.
  - `virtual:excerpts` cuts the code panels' source from the real files at build time, between
    the markers in `excerpts.config.js`. A marker that's gone fails the build.
- `src/skia.js` loads Skia the way `studio/src/skia.js` does, with only the fonts the figures use.
- `src/figures/`:
  - The live figures are `paper.js`, `print.js` and `dial.js`. Their glue is labelled: the Stamp
    Lab's `drawPrinted` is copied, and the dial's gestures are a pointer port of
    `CategoryDial.jsx`.
  - The side-on SVG figures are in `geometry.js`.
  - The recording scrubbed against `sheetMotion.js`'s timings is `timeline.js`.
- `src/page.css` holds the few rules the kit doesn't have, in its tokens. `public/kit/kit.js` is
  the kit's script, copied as is.

## The media (`media/`)

- `scripts/record.sh` records the app's demo loops and stills on its own simulator ("Letter Shelf
  (iPhone 17 Pro)", Metro on 8099). It writes to `../.context/learn-raw` and stops Metro and the
  simulator at the end.
- `scripts/encode.sh` turns those into the loops (one demo cycle each, rest to rest, so they loop
  without a seam), their posters and the cropped stills. `scripts/motion.py <clip>` shows where a
  recording moves; `timeline.js`'s anchors come from it.
- `scripts/stills.sh` makes the rest from David's screenshots of the rigs and of earlier rounds.
  The rig shots are the studio and the Stamp Lab in headless Chrome, the lab with `?readonly`.
- Posters for the three live figures are captured from the figures themselves (see
  `scripts/shot.mjs`).
