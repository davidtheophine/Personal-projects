# Ondo in Figma, round 2: make it a simple handoff

David designed **Ondo**, a companion app for a grind-and-brew coffee machine. Every screen of the app is already built
one-to-one in Figma (file `JjYZ36KumcZZpcTq4FxorT`, session id `ec349dbc-c68d-4c2f-a653-8206a5b1c63c`). The screens
are right. **The presentation around them is not**: we buried them under a sticky-note system, tags, labels with code
ids, variant rows and history. David's words: "very difficult to read for a human… over-engineered".

Your job is to turn your page(s) into a **simple handoff** that someone with very little context understands in a
minute: what this part of the app is, the screens, how you move through them.

## Read first

- The model page: **↳ Ondo · 06 Brewing** (page `2779:2142`). It is already done. Screenshot it
  (`mcp__mcplocker__figma__get_screenshot`, nodeId `2779:2142`, maxDimension 1800) and match its look exactly.
- `lib2.js` (this folder): paste its whole content at the top of every use_figma script. Helpers: `intro()`, `sec()`,
  `row()`, `fit()`, `note()`, `arrow()`, `exit()`, `link()`, `T()`. Read it once.
- `navmap.md` (what every tap leads to) and `story.md` (what each flow is for) for content. Use them for facts only:
  never copy their decision logs, quotes or round numbers.
- Before your first use_figma call, invoke the skills `figma:figma-use` and `figma:figma-generate-design`, and pass
  `skillNames: "figma-use,figma-generate-design"`. Use the mcplocker Figma tools (load with ToolSearch
  `select:mcp__mcplocker__figma__use_figma,mcp__mcplocker__figma__get_screenshot`).

## The voice

- **First person, as David**, who designed it: "I wanted brewing to feel like watching it happen." Never "David",
  never "he", never "the designer".
- **Never** mention picks, votes, rounds, variants, feedback, "we tried", sources, the prototype, code, AI, file names,
  view ids (`brewing--drip`), pixels or percentages.
- Plain, warm, short. Explain **what it is and how it works**, and now and then the **intention** behind it (the
  feeling I wanted, what I kept simple). Not a decision log.

## The layout (exactly like Brewing)

- Page background #F2F2F2 (`page.backgrounds = solid("F2F2F2")`).
- **Top left, at (0, 0): `intro(page, title, text)`**: the page's plain title and 1–3 sentences in first person:
  what this part of the app is for and how it works.
- **Sections** below it (`sec()`): white, stacked at x 0, starting at intro bottom + 120, `K2.SEC_GAP` (160) apart.
  **2 to 5 sections per page.** Group the screens by what the person is doing: "Pairing the machine",
  "Filling it up", "When it needs water". A section's title says it in plain words; its one-line text (optional)
  says what happens.
- **Screens** in a row per section with `row()`: a short plain name above each ("Hello", "Bring it close",
  "Needs water"). 200 apart when arrows run between them, `K2.GAP_STATES` (120) when they're states side by side.
  One row per section. If a section would get wider than about 8 screens, split it into two sections.
- **Arrows** (`arrow()`): blue = something you tap or do, labelled with the word on the button or the gesture
  ("Connect", "Tap Water", "Swipe"); grey dashed (`{ auto: true }`) = it happens by itself, no label.
  Draw them only between screens in the same row. Use `opts.exit` (the screen the button is in) so the line
  leaves the screen's edge level with the button, never over a screen.
- **Exits** to another page: `exit(section, button, screen, "Brew", "Brewing · page 06", dy)` after the last
  screen of a row; use dy (±64) when two exits leave the same screen.
- **Notes** (`note()`): **at most 3 on the whole page** (0 is fine). Each 1–2 sentences, ≤ 35 words, about the
  intention or how something works that the screens alone don't show. Put each under the screen it's about:
  y = screens' top + 874 + 64 (the screens sit at `section.top + 36`), width 402.
- Then `fit()` each section, and place the next one 160 below.

Good notes (from Brewing):
- "The stage is in big words, with the time left and one line on what the machine is doing right now. There's
  nothing to change mid-brew, so the only action is Stop."
- "Steamed milk has no coffee, so it has no picture to draw: the display shows the time left instead."

Good intro (Brewing): "Once you tap Brew, the phone becomes a window onto the machine. I wanted it to feel like
watching your coffee being made, not waiting for it: what it's doing, how long is left, and the coffee's own picture
filling in on the machine's display."

## What to keep, what to delete

Keep:
- **Every screen of the design**: the main flow, its states (needs water, 8 cups…) and close-ups that show something
  real (the machine's display step by step). Don't edit inside the screens.
- The **prototype links** inside the screens (they move with the screens). Reset `page.flowStartingPoints` with plain
  names ("Pairing", "Filling the tank").

Delete (all of it, on your page(s) only):
- The old page header, the "About this flow" section, every old note (instances of the set `2780:2162`), every tag
  (`2780:2171`), screen label (`2780:2172`), section header (`2780:2181`), old exit pill (name starts with "Exit ·"
  and is an INSTANCE), every old arrow (VECTOR named "Arrow ·…") and arrow label.
- **Variants**: any section named "Variants ·…" and the frames in it (ideas that weren't taken). Also any screen the
  dump marks `variant` (see `dump/index.json`). The file shows only the design.
- The old sections themselves, once their screens are moved into your new sections (keep a list of the screens'
  ids before you start; build the new sections, move the screens in, then remove everything else from the page).
- **Parts**: the page's own components (a section named "Parts · …") move to the Components page
  `2814:6281`: `cp.appendChild(partsSection)`, rename it to the page's plain name (e.g. "First run"), place it at
  the x slot your prompt gives you, y 0, and remove any note/label/header instances inside it. Instances keep working.

## Check before you report

- Screenshot the whole page (get_screenshot on the page id, maxDimension 1800) and compare it with Brewing's: the
  same calm look, nothing cramped, nothing overlapping, arrows never crossing a screen or a note, names readable.
- Read back the page: zero instances of `2780:2162`, `2780:2171`, `2780:2172`, `2780:2177`, `2780:2181`; zero
  "Variants" sections; every screen still there (count them against your list); flow starting points set.
- Read every word you wrote once more against the voice rules.

## Report

Two or three lines: the page(s), the sections (name and id), how many screens, how many notes, anything you deleted
besides annotations (variants: which), and anything that looked wrong.
