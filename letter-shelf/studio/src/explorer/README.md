# Explorer: the template for asset explorations

A harness for exploring a visual asset (a stamp, an envelope, a card, an icon…) by combining its
aspects, saving the variants you like, and handing them to Claude: to put in the product, or to make
more in their direction. The Stamp Lab (`../lab/`, `../../lab.html`) is the reference build.

## The layout

| Left: sidebar | Centre: the asset | Right: its controls |
| --- | --- | --- |
| **Templates**: broad base designs, one per kind. Picking one puts it in the centre. | The asset, big. Views of it in context: alone, in use (on its envelope), as a sheet across content. | One section per aspect of the asset (picture, inks, type, shape, print, words). |
| **Saved**: every variant saved, as a long list. On hover, one control: Unsave. Double-click a name to rename it. | Under it, its name and **Save / Saved** (S). Saving happens here and only here. | Each section has a **lock** (suggestions and template switches keep it) and **From…** (take that aspect from a saved variant). |
| | Then a row of **suggested variants of it**: the same template with its other aspects varied, a couple borrowing from saved ones. Click to try one (the row stays); **More** (V) makes a fresh row. | Choice dials as segmented controls; the rest as sliders, swatches and fields. |

The rules that came out of building it:
- **One gallery only.** The sidebar's templates are the picker; nothing repeats them.
- **No "keep" step.** Suggestions come and go; Save is the only commitment.
- **One control per thing on hover.**
- **Shortcuts never fire while typing**: check the target's tag and type (`input[type=text]` misses an input with no type).
- **New arrivals scroll into view.**
- **Everything is undoable** (⌘Z, ⇧⌘Z).

## The pieces

- `Sidebar.jsx`: the tabs (`tabs: [{ key, label, items, selected, header?, onRename?, remove? }]`). `header` sits above a tab's grid, a box to add more to it (the Stamp Lab's Artworks tab takes pasted museum links there).
- `Suggestions.jsx`: the row under the asset.
- `controls.jsx`: `Section` (title, lock, From…), `Slider`, `Segmented`, `Choices` (a grid of buttons, for more options than a segmented row holds), `Row`, `Swatches`, `Field`, `Toggle`, `SaveMark`.
- A lab can add a **Board**: every asset on an endless field, arranged round one in the middle. The Stamp Lab's top bar switches Board | Studio.
  - **Where it lives:** `../lab/Field.jsx`; its panel is `FieldPanel.jsx`. The arrangements and the deal (which asset sits where) are in `@app/src/lib/arrange.js`, the lens in `lens.js`.
  - **The focus:** the asset nearest the middle is in focus, the biggest. Assets grow and right themselves coming in.
  - **Opening one:** clicking any asset opens it in place. The lab's stage sits over the field, and the asset's own controls take the panel. With nothing open, the panel tunes the arrangement.
  - **Arrangements:** the round ones (sunflower, rings, spiral) fit an asset by its diagonal so turned assets can't overlap; a turn never goes past 90°. Masonry lies flat and parts round its focus.
  - **Zoom:** it goes out only so far, and the focus keeps most of its size at every zoom (his rules for these fields).
  - **Styles:** `.x-shell-board`, `.x-board`, `.x-plane`, `.x-caption` and `.x-focus*` in `explorer.css`. `.x-field` is the text-field control, not the field.
  - **Film:** `../../scripts/field-video.mjs` films the Board frame by frame on a clock of the page's own.
- `explorer.css`: the shell (`.x-shell`: top bar, then side · main · panel) and every control.

What's asset-specific lives with the asset (for stamps, `../lab/`):
- `vary.js` holds the aspects (`ASPECTS`: each a list of design fields), `templates()` and `suggest()`. Suggestions keep the template's identity, vary the unlocked aspects, and cross a couple with saved variants.
- `render.js` holds the thumbnails and the big views.
- `Lab.jsx` wires it together.

## Files and the hand-off to Claude

Studio dev-server routes (`../../vite.config.js`, `LAB_FILES`):

| Route | File | What it is |
| --- | --- | --- |
| `/__studio/stamps/saved` | `src/look/savedStamps.json` | `{ stamps: [{ id, name, named, savedAt, design }] }`, the saved variants: what Claude reads when asked to "use the saved ones". Backed up to `.cache/stamp-backups/` before every write. |
| `/__studio/stamplab` | `src/look/stampLab.json` | Where the lab was: the asset, its suggestions, locks, view. |
| `/__studio/stamps/inbox` | `.cache/stamp-inbox.json` | Read-only to the lab: Claude writes `{ batches: [{ id, title, by: 'claude', at, designs }] }` here. The lab polls it every 4 s and shows a new batch as the suggestions row. |

- `?scratch` uses scratch copies (`.cache/lab-scratch/`) for tests.
- `?readonly` writes nothing.
- `../../scripts/art-flow.mjs` drives the whole flow headless and checks it.
