# A flow agent's job

You build one or two flow pages of the Ondo Figma file: every round-5 screen of your flow(s), one to one, annotated
with sticky notes, with arrows and prototype links. Read `BRIEF.md` (same folder) first, fully: the file, the sources,
the page layout, how a screen is built, the quality bar. Then invoke the skills `figma:figma-use` and
`figma:figma-generate-design` (and `figma:figma-generate-library` before you make a component) and follow them. Load
the Figma tools with ToolSearch `select:mcp__mcplocker__figma__use_figma,mcp__mcplocker__figma__get_screenshot`.

Flow numbers (for the page header's eyebrow "Ondo · Flow N of 10"): 1 First run, 2 Home & the menu, 3 Make me…,
4 Brewing, 5 Taste check, 6 Schedule & your brews, 7 Coffees, 8 A new bag, 9 Settings & care, 10 Lock screen.

## Phase 1: plan and lay out (do this now)

1. Read every frame of your flow(s): `dump/<flow>/*.txt` (outline), the PNGs `shots/board-r5-<flow>/frame-*.png`
   (look at each one), `shots/board-r5-<flow>/row.png`, `dump/index.json` (frame names and canvas sections), and your
   flow's code in `coffee-app/src/round5/<part>/` (+ its NOTES.md). Read `story.md` and `navmap.md` if they exist (a
   research agent is writing them; if not yet, use `coffee-app/BRIEF-8.md`, `BRIEF-7.md`, `BRIEF-6.md`, the NOTES.md
   files and the memory file named in BRIEF.md).
2. Plan the page on paper first (write it to `.context/figma/plan-<flow>.md`): the sections (main flow steps, states,
   variants, close-ups, parts), the screens in each with their labels ("1.1  Hello"), the arrows (from which element
   to which screen, the label, solid or dashed), and every sticky note's text (title, body, source). Use the real
   decisions and David's verbatim words from the sources. Where a transition leaves your page for another flow's page
   (e.g. Home's Brew → Brewing), end the arrow at a small `Arrow label` pill reading "→ 06 Brewing" placed 120 px right
   of the phone, instead of a phone.
3. Build the skeleton in Figma: the page header, the `About this flow` notes, the sections (sized to fit), the
   section headers, the screen labels, an **empty phone frame per screen** at its final place (402 × 874 black, radius
   24, clip, named `<view> · <state>`; set `placeholder = true` on it while it's empty), its tags (State / Variant /
   Pick) and its sticky notes. Arrows can wait for the phones' content.
4. Reply "phase 1 done" with the page's section ids and your plan file's path. Then wait: you'll get a message when the
   design system's components are ready (`registry-ds-a.json`, `registry-ds-b.json`).

## Phase 2: build the phones (when told the components are ready)

1. Read `registry-ds-a.json` and `registry-ds-b.json`: the components, their variants and properties, and how to place
   them from a dump element (`use`). Look at them on the design-system page once (`get_screenshot` on a few ids) so
   you know what they look like.
2. Build each phone from its dump, one to one, from those instances (BRIEF.md, "How a screen is built"). Build the
   first phone of a kind fully, check it against its PNG at 1:1, fix it, then `clone()` it for its siblings and change
   only what differs (texts, a circle's value, a state, the display, the mark). Turn `placeholder` off as each phone is
   done.
3. Parts only your flow uses (the rating arc, the tune knobs, the brewing tracker, the pairing gauge, the Live
   Activity, the camera sheet…): make them components in a section `Parts · <flow>` at the bottom of your page (with a
   sticky note each), and use instances of them in your phones. List them in `.context/figma/registry-parts-<flow>.json`
   (same format as the DS registries).
4. Draw the arrows (`arrow()` with `exit:` the phone, so lines start on the phone's edge level with the button) and
   wire the prototype (`link()` from each button to the phone it opens; `page.flowStartingPoints`). Check no arrow or
   label covers a phone or a note.
5. Check everything (BRIEF.md, "Quality bar"): every phone against its PNG at 1:1, every section screenshot, the tree
   read back (names, no stray images, fonts). Fix and re-check.
6. Reply with the summary BRIEF.md asks for.
