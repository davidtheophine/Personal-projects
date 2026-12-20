# Ondo

A clickable prototype on David's prototype harness: the screens in a sidebar, a tab per round (its canvas behind
Canvas in the bar, on or off), choices as pills, comments and Present. `GUIDE.md` says how it works.

```bash
npm install
npm run dev      # the prototype; comments go to data/comments.json
npm run check    # what Claude Code runs before showing it
```

## Also in this folder

- `case-study/`: the case-study PDF, its source and how to rebuild it (`case-study/README.md`)
- `figma/`: the Figma file's Ondo design system and screens as data, and `figma/HANDOVER-DESIGN-SYSTEM.md`, the
  brief for an agent to write the system into another file and attach it to its screens
- `work/`: the working files behind it all: the Figma build, research, shots, round canvases, briefs

## Notes

The companion app for a new grind-and-brew machine, Ondo. Due 2026-12-18 as a Figma file; explored here first.

**Round 1: ten visual directions** (`src/directions/<id>/`, the shared brief in `BRIEF.md`). Each is a whole design
language: two clickable screens (Home in four states, the Brew sheet) and a board of named frames (controls, status,
moments, foundations), with its tokens and Figma recipes in its `NOTES.md`.

- **The canvas** ("Round 1 canvas", the round's `canvas`: Canvas in the bar): every direction's frames on one Figma-like canvas, moved by a
  camera (`src/canvas/camera.ts`) with room in every direction, 2% to 800%. Scroll or Space-drag pans; a pinch or
  ⌘-scroll zooms about the pointer; ⇧1 fits everything, ⇧2 the selection, ⇧0 is 100%. Names, ✓ / ✗ and the
  selection sit on a layer above the world at their own size.
  - ✓ / ✗ on a frame (hover its name), a section (its title) or a whole direction (its name); press again to clear.
    A frame without its own vote takes its section's, then its direction's. Saved to `data/votes.json`.
  - Drag on the canvas to select (⌥-drag starts over a frame), Shift adds, a click on a name selects it, on a section
    or direction title all of it. The bar above the selection does Like, Not for me, Clear, Note and Fit.
  - Notes on a selection go to `data/notes.json`, pinned beside their frames.
  - Both files are written by dev-server routes in `prototype.config.ts` (localhost only, JSON only, atomic writes, a
    backup in `.prototype/backups/` before each); in a build they stay in the browser. C comments on anything inside
    a frame, into `data/comments.json`. Filter by ✓ / ✗ / Unmarked. "By element" lines the ten up element by element.
- **Screens** (phone): the clickable Home and Brew sheet, the direction, state and bag as pills; the canvas puts all
  ten side by side.
- `data/votes.json`, `data/notes.json` and `data/comments.json` are David's: read them, never write them. "Do my
  votes" means: read all three, sum up per direction and element what he likes and doesn't, and build the next round as a new version.

**Round 2** (`BRIEF-2.md`, `BRIEF-3.md`): two tracks on one canvas ("Round 2 canvas", Canvas on the Round 2 tab, `/r2`).

- **Home in four directions** (`src/round2/<id>/`: Studio, Night, Lens, Instrument), every state plus the settings,
  brew and coffee sheets and the scan. They're clickable in the "Round 2" tab.
- **The coffee seen eight ways** (`src/coffee/<id>/`: radar, wheel, sliders, blob, map, colour, contour, aura). Each
  shows what the coffee is (its flavour families, the shape of its taste, its roast) as one mark. Around the mark,
  the screens are shared (`src/coffee/context/`: found, in the machine, home, the library on white and on black), so
  only the mark differs.
- **Colour** (`src/coffee/data.ts`, the top of the file): seven families round one OKLCH hue wheel in tasting order.
  Each has a hue-shifted ramp. Each coffee has one gradient, `coffeeStops` / `coffeeTone`, that runs lightest to
  deepest at its roast's depth. Neighbours on the wheel blend straight; far-apart colours meet through white. Every
  mark draws from it, with no blends of its own. No brown.

**Round 3** (`BRIEF-4.md`): the app in David's own direction, from his Figma (David's Working Space, section
2763:51761), with the coffees drawn as Contour.

- **His frames are the kit** (`src/round3/kit/`): the black phone, the pale top sheet with the machine photo
  (`public/r3/machine.png`) and its three circles, the sentence ("Make me 2 cups of Geisha today at 6:00pm", the
  words you can change in white) and the bar (Brew and the alarm).
- **The app is put together from parts** (`src/round3/<part>/`: sheet, sentence, drink, coffees, brewing, words), each
  in several looks. "Round 3" is the app, clickable, a pill per part picking its look; "Round 3 canvas" (`/r3`) lays
  every look of every part out as phones, votable.
- **Materials** (`src/round3/skins/`, `BRIEF-5.md`, the Material pill): Flat (his), the tactile Soft, Machined and
  Moulded, and the glass Lit, Coffee and Smoked. Each restyles the kit's parts by `data-part` under
  `[data-skin=<id>]` and wears the coffee's colours from the phone's `--coffee-*` variables; its `NOTES.md` gives the
  Figma recipe of every element. A pick shows as a stroke, a colour or a light-mode card, never a ✓ or a corner icon.
- **The state** is `useOrder` (cups, coffee, drink, time, the three levels); the views are in `src/round3/types.ts`.
- **Live, for clicking through:** `app.html#/r3/phone?view=sentence&sentence=<look>&coffee=pink`.

**Round 4** (`BRIEF-6.md`): the whole app, every flow, in the looks he picked from round 3. No more looks: from here
the rounds are about getting every screen there and perfecting it.

- **His picks** (votes and 27 comments on the round-3 canvas, quoted in the brief): Smoked glass, the Ruler sheet with
  every circle showing its value, wheels for every editor, the drink's drum centred and on the machine's display, In
  focus coffees, Rings with Steps while brewing, the coffee's page as Key with its axes and same-size swatches, a
  settings button where the avatar was, Pink Bourbon for the long name.
- **The app** (`src/round4/`) is round 3's code copied, one look per part, plus the new parts: `pairing` (first run),
  `taste` (the taste check and tuning), `settings` (settings and care). `types.ts` lists every view, `useOrder` holds
  the order, the machine (water, beans, descale), the rating, the tunes and the coffees you have, and `back()`.
- **"Round 4 canvas"** (`/r4`) is a row per flow (`FLOWS`: first run, home, make me…, brewing, taste check, schedule,
  coffees, a new bag, settings, care, lock screen, design system), a section per step, votable. **"Round 4"** is the
  app, clickable, with pills for the material, the coffee and the machine's state.
- **Key screens** (`BRIEF-7.md`, his "not every single screen needs variants, just the key screens"): `src/round4/keys.tsx`
  lists the screens that carry the app's ideas (pairing, Home, brewing, recalibrated, tune the taste, your brews, a bag
  found, settings, adding water), each with 3 distinct ideas, the pick first. On the canvas each idea is a section
  ("Brewing · Rings forming"); in the Round 4 tab a pill on its views. Every other screen shows once, in its pick. New
  ideas live in `src/round4/ideas/<folder>/`.
- **Live:** `app.html#/r4/phone?view=home&state=water&coffee=pink&skin=lit-glass`, and `&k-<key>=<idea>` for an idea
  (`?view=brewing&k-brewing=rings&progress=0.4`).

**Tools.** `node tools/shoot.mjs board|phone <id>`, `node tools/shoot.mjs canvas|camera` and `node tools/shoot.mjs click <name> "<route>" <selector>…` (round 3's live app, shot after each click or drag) screenshot the build into
`/tmp/ondo-shots/` (puppeteer-core borrowed from another project while this Mac can't install playwright-core);
`node tools/votes-test.mjs` tests votes, sections, a drag-select, a note and the zoom on `?scratch`; `node tools/fonts.mjs` self-hosts the Google Fonts in
`public/fonts/`; `node tools/stubs.mjs` makes a direction's folder if one is missing.

**Until the npm registry works again:** `playwright-core` is out of `package.json` (so `npm run check`'s browser
checks can't run yet). Put `"playwright-core": "^1.58.0"` back in `devDependencies` after `ws auth login`.
