# Placeprint Lab

Posters made from a place: its ground, and its weather at one hour. Type a place, pick how much
ground round it to take (Walk, City, Region, Sky) and the hour (now, or up to two days ahead), and
it's drawn two ways:

- **Strands**: thousands of fine strands combed along the wind, bent by the hills, frayed where it
  gusts, broken where rain is likely. Sharpness makes each a round thread with a fine gap and a
  line of light; a few bright strands catch the light most. The colours under them are mixed in
  OKLab from what they mean: the height, the warmth, the height tinted pink where the wind brings
  warmer air and blue where colder (temperature advection), or all of it. The height also shows as
  raised strands, frost above that hour's freezing level, a few height lines, a shimmer whose hue
  turns with the height, or light on the slopes. The middle of the print is the place (with Here,
  you), marked by ripples of light or a few fine rings. One shiny streak runs across where that
  hour's sun or moon catches them: sharp under a clear sky, broad when it's overcast.
- **Contour**: a line every so many metres of height, every fifth heavier, coloured by the height
  or by the warmth; the middle marked by fine rings or the line at its height.

It runs in the exploration-lab harness: templates and what you've saved on the left, the poster in
the middle with suggestions under it, a folder per part of the look on the right.

```sh
npm install
npm run dev          # the lab; ?scratch for a throwaway copy, ?readonly to only look
npm run check        # the lab driven headless on scratch files (starts and stops its own server)
npm run data-check   # the ground and weather checked against the world (real fetches, a few MB)
npm run shots        # both treatments on the test places, as screenshots
npm run bake         # bake the example places' weather that isn't baked yet
node scripts/learn-shots.mjs --out /tmp/pp-learn --interact   # the explainer, every section shot
```

With `npm run dev` running, the lab is at http://localhost:5196/ and the explainer at
http://localhost:5196/learn/.

**How it works:** `/learn/` on the dev server is an explainer of the whole thing: the data, the
fields, the engine and each treatment drawn live by the same engine, with sliders, the places and
the shader code beside it. `scripts/learn-shots.mjs` shoots every section once its figures have drawn
(`--interact` also uses their controls and checks each one draws again).

## In the lab

- **Keys:** S saves, V shows more suggestions, C copies the name and every setting (for Claude),
  H hides every panel, ← → step through the suggestions, ⌘Z undoes.
- **Hover** any control for what it does and what in the world drives it; **?** in the controls'
  header puts a line under each one.
- **On the poster** (Alone): the wheel or a pinch zooms up to 16×, drag pans, double-click shows the whole poster again.
- **Views:** Alone, In use (framed on a wall), Sheet (the same look at six other places). Dark, Grey
  and Light change the ground behind it.
- **Lock** a folder and suggestions and templates keep it. The suggestions run from near (other
  looks of this treatment) to further (other treatments).

## Files

- `data/saved.json`: what's saved (Claude reads it). `.lab/inbox.json`: where Claude puts new
  suggestions for the lab to show.
- `src/asset/`: the poster itself (`adapter.jsx` is what the harness asks of it: its folders,
  templates, views and suggestions). `looks.js` has the curated looks per treatment, `places.js`
  the example places, `prints.js` the queue that draws thumbnails offscreen.
- `src/render/`: the WebGL engine and its shaders. `src/fields/`: the ground and the wind as grids.
  `src/place/`: finding a place, its terrain and its weather.
- `src/lab/`, `src/explorer/`: the harness, from the workbench's `exploration-lab` skill.
- `learn/`: the explainer (`index.html`, `learn.jsx` for its live figures, and the explainer kit in
  `learn/kit/`).
- `public/examples/`: the example places' weather, baked, so the templates and the Sheet draw
  without asking Open-Meteo.

## Data

- Weather, sea currents, place search and the elevation check:
  [Open-Meteo](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- Terrain: [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) on AWS Open Data,
  from SRTM, GMTED2010, ETOPO1, 3DEP (formerly NED) and others
  ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)).
- "Here" (where you are, by name): [BigDataCloud](https://www.bigdatacloud.com/)'s free
  client-side reverse geocoding.
- The sun and the moon: worked out in the page (an almanac), nothing fetched.
- Fonts: under the SIL Open Font License; the licences are in `src/asset/fonts/licenses/` and
  `src/explorer/fonts/`.
