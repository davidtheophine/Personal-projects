# Ondo in Figma: the brief every agent follows

David designed **Ondo**, a companion app for a grind-and-brew coffee machine, over five rounds in a coded prototype
(`hartford/coffee-app/`, round 5 = `src/round5/`). We are now building **every round-5 screen one-to-one in Figma**,
as a file he will submit. It must be extremely well built: real layers, auto-layout where things relate, components and
variables, no clipped text, no off-by-a-few-pixels padding, no overlaps, clear names. And it must be easy to understand
for someone scanning it: sticky notes explain every decision, and arrows show how the screens connect.

## The file

- File key `JjYZ36KumcZZpcTq4FxorT` (David's Working Space). Figma session id: `ec349dbc-c68d-4c2f-a653-8206a5b1c63c`
  (pass it as `sessionId` on every Figma tool call). Use the **mcplocker** Figma tools (`mcp__mcplocker__figma__use_figma`,
  `…get_screenshot`, `…upload_assets`). Load them with ToolSearch `select:mcp__mcplocker__figma__use_figma,mcp__mcplocker__figma__get_screenshot`.
- **Before your first use_figma call, invoke the skills `figma:figma-use` and `figma:figma-generate-design`** (and
  `figma:figma-generate-library` if you build components) and follow them. Pass `skillNames: "figma-use,figma-generate-design"`.
- Never touch pages that aren't Ondo's (the file is David's working space, with other projects). Never touch the page
  `random` (his own sketches). Never delete anything you didn't make.

| Page | id |
|---|---|
| ↳ Ondo · 00 Cover | 2779:2136 |
| ↳ Ondo · 01 Start here | 2779:2137 |
| ↳ Ondo · 02 Design system | 2779:2138 |
| ↳ Ondo · 03 First run | 2779:2139 |
| ↳ Ondo · 04 Home & the menu | 2779:2140 |
| ↳ Ondo · 05 Make me… | 2779:2141 |
| ↳ Ondo · 06 Brewing | 2779:2142 |
| ↳ Ondo · 07 Taste check | 2779:2143 |
| ↳ Ondo · 08 Schedule & your brews | 2779:2144 |
| ↳ Ondo · 09 Coffees | 2779:2145 |
| ↳ Ondo · 10 A new bag | 2779:2146 |
| ↳ Ondo · 11 Settings & care | 2779:2147 |
| ↳ Ondo · 12 Lock screen | 2779:2148 |
| ↳ Ondo · 13 How we got here | 2779:2149 |

Only write to the pages (and the design-system region) your prompt gives you. Switch page once per call
(`await figma.setCurrentPageAsync(await figma.getNodeByIdAsync(PAGE_ID))`).

## What to build from (the sources)

Everything is in `hartford/.context/figma/`:

- `shots/board-r5-<flow>/frame-<id>.png`: every round-5 frame at 2× (the visual truth), and `row.png` (the flow's row).
- `dump/<flow>/<id>.txt`: **read this first**: an indented outline of the frame's DOM with every element's position and
  size (in the frame's px, 1×), fills, gradients, radii, borders, shadows, opacity, transforms, flex gaps and padding,
  and every text run with its exact box and font (`500 40px/48px Inter` = Inter Medium 40, line height 48). `pos:absolute`
  elements are placed by coordinates; `flex:` lines give the gap and alignment for auto-layout.
- `dump/<flow>/<id>.json`: the same, in full, plus `svg` (the complete SVG of each `<svg>` element, its paints inlined:
  import it with `figma.createNodeFromSvg(svg)`: that's how icons and the coffee Contour marks come in, as vectors) and
  `src` for images. `dump/index.json` lists every frame (flow, id, name, section).
- `story.md` (the decisions, the why, David's quotes, per flow) and `navmap.md` (what every tap leads to). A research
  agent is writing these; if they aren't there yet when you need them, read `coffee-app/BRIEF-8.md`, `BRIEF-7.md`,
  `coffee-app/src/round5/**/NOTES.md`, and the memory file
  `/Users/david.theophine/.claude/projects/-Users-david-theophine-conductor-repos-personal-projects/memory/ondo-coffee-app.md`.
- The code itself: `hartford/coffee-app/src/round5/` (read-only: never edit anything in `coffee-app/`, never start a
  dev server, never write `coffee-app/data/*.json`).
- `lib.js`: helpers. **Paste its whole content at the top of every use_figma script** (it only defines functions):
  `fonts()`, `note()`, `tag()`, `screenLabel()`, `pageHeader()`, `sectionHeader()`, `section()`, `arrow()`, `link()`,
  `props()`, `variant()`, `solid()`, `hex()`. Read it once to know their arguments.
- `registry-*.json`: the design system's components (written by the design-system agents): name → node id, variants,
  properties and how to use it. **Build screens from these instances.**

## The design system (already in the file)

- **Variables**, collection `Ondo` (one mode, `App`): `color/ground/black`, `color/ground/menu` (#161616),
  `color/sheet/ground` (#F2F2F2), `color/sheet/well`, `color/sheet/chip`, `color/key/ground`, `color/card/ground`
  (white 14 %), `color/ink/on-black`, `color/ink/dim-on-black` (white 38 %), `color/ink/detail-on-black` (white 56 %, every detail line), `color/ink/soft-on-black` (white 60 %: the spoken "left" lines, small text keys),
  `color/ink/on-sheet`, `color/ink/dim-on-sheet` (black 50 %), `color/warn` (#EFD186), `color/danger` (#F47B74),
  `color/hairline/on-black`; `space/*`, `layout/*`, `radius/*` (screen 24, sheet-foot 40, pill 56, display 2). Bind
  fills and text fills to them (`figma.variables.setBoundVariableForPaint`) wherever the value is one of them. Find them
  with `(await figma.variables.getLocalVariablesAsync()).filter(v => v.name.startsWith("color/"))`.
- **Text styles** `Ondo/…`: Sentence 40 (auto line height = CSS normal), Wheel 40 (40/48), Number 64, Number 56,
  Statement 36, Statement 34, Title 26, Value 22, Heading 20, Body 17, Body 17 Medium, Label 16, Button 16, Detail 15,
  Detail 15 Medium, Small 13, Small 13 Medium, Caption 12, Micro 11, Status 17 (SF Pro Semibold). Apply with
  `await text.setTextStyleIdAsync(id)`; get ids from `figma.getLocalTextStylesAsync()`. A size the dump uses that has no
  style: set it directly (exact size/line height), don't round it to a style.
- **Fonts**: Inter (Regular, Medium, Semi Bold for annotations only) and SF Pro Semibold (the status bar's time). The app
  uses only Inter Medium and Regular: `400` → Regular, `500` → Medium, `590 -apple-system` → SF Pro Semibold.
- **The machine** (component `2780:2185`, 450 × 450, the only image in the file). Its `Display (blank)` covers the
  photo's own display with black, so the display can show what *we* draw. To place it from a dump's
  `div[part=machine] @x,y w×h`: `const m = machine.createInstance(); parent.appendChild(m); m.rescale(w / 450); m.x = x; m.y = y`.
  What the display shows is built on top, as a frame named `Display` exactly over the display box
  (`x + 0.2168·w, y + 0.1494·w, 0.2676·w × 0.3262·w`, black, radius 2, clip content) holding text and shapes, never an
  image. (The design-system agent adds the default drink list to the component, behind a boolean `Show drinks`.)
- **Annotation kit** (on the design-system page): `Note` (sticky: Kind = Decision | How it works | David said | Rule |
  Open question), `Tag` (Variant | Pick | State | Key screen), `Screen label`, `Arrow label`, `Page header`,
  `Section header`. Use them only through `lib.js`.

## How a flow page is laid out (every flow page the same)

All coordinates are on the page. Page background is #1E1E1E; sections are #2C2C2C (the `section()` helper).

1. **Page header** at (0, 0): `pageHeader(page, "Ondo · Flow 03 of 10", "First run", "<what this flow is for and how it works, 2–3 sentences>")`.
2. **About this flow**, a row of sticky notes under the header (y ≈ header bottom + 64, x from 0, 320 wide, 24 apart):
   one `How it works` (the flow in plain words), 2–4 `Decision` notes (the big calls in this flow and why), 1–3
   `David said` notes (his words, verbatim, with the round in `source`). Put them in a section named `About this flow`.
3. **The main flow**: one row of sections, left to right, one section per step (the canvas groups in `dump/index.json`:
   "Pair", "The sentence"…), named `<n> · <step>`, starting at y ≈ 900 (below the notes). Inside each section:
   `sectionHeader()` at (80, 80); then each screen: a `screenLabel()` (title `"<n>.<m>  <screen name>"`, detail
   `"<view id> · <what it's for, a line>"`) at y 240, the phone frame at y 320, its sticky notes under it (y = 320 +
   874 + 48, stacked 16 apart, 402 wide or 320). Phones in a section are 200 apart (room for labelled arrows). The
   section is 80 px padded on every side: resize it to fit (`resizeWithoutConstraints`). Sections sit 160 apart.
4. **States** (the same screen in another state: needs water, descale due, 8 cups…): a second row of sections under the
   main row, each screen labelled and tagged `State` (`tag(section, "State", x, y)` next to its label).
5. **Variants**: ideas that aren't the pick (a key screen's other ideas, marked `variant` in the dump): a third row,
   each frame tagged `Variant`, its section named `Variants · <screen>`, with a note on what idea it is and why it isn't
   the pick. The pick's screens get a `Pick` tag.
6. **Close-ups** (a part on its own: "The circles at rest", "On the machine, step by step"): a last row, `Close-ups`.

**Arrows** (`arrow()` from lib.js) on every transition: from the tapped element's side of its phone to the next phone,
labelled with the gesture in plain words ("Tap Brew", "Tap Geisha", "Swipe to 3 cups", "Hold the phone near"). Blue
solid = something you do; grey dashed (`{ dashed: true, color: "8A8A8A" }`) = it happens by itself ("When it's done",
"After pairing") or back. Between sections, route the arrow out the right of the last phone into the next section's
first phone. From a state or variant to the main flow, don't draw arrows (the tag says what it is), except where a state
leads somewhere new (Needs water → "Fill the tank" → care).

**Prototype**: also wire the real taps with `link(hotNode, destFrame)` (the button inside the phone → the phone it opens;
back keys → the phone they return to), and set `page.flowStartingPoints = [{ nodeId: firstPhone.id, name: "<flow>" }]`,
so the page plays in Present.

## How a screen is built

- A frame named `<view> · <state>` (e.g. `home · Ready`, `brewing · Drip · Grinding`), 402 × 874 (the dump's frame size;
  some close-ups differ), fill `color/ground/black`, corner radius 24 (`radius/screen`), clip content.
- Rebuild **from the dump, one to one**: every visible element at its dumped position and size, its fill/gradient,
  radius, border and shadow, every text run with its exact font, size, line height, letter spacing, colour and box.
  The app is laid out absolutely (sheet, circles, sentence, bar): place those blocks by their coordinates, and build
  inside them with auto-layout wherever CSS uses flex (the bar: horizontal, padding 0 16, gap 8; the circles: horizontal,
  gap 32, centred; lists, rows, menus, cards). Hug text unless the dump shows a fixed width that wraps (then
  `textAutoResize = "HEIGHT"` with that width).
- **Use the design system's instances** (status bar, menu/back buttons, lead pill, circles, keys, primary buttons, bar,
  segmented, cards, wheels, menu rows, machine) and set their properties; build by hand only what has no component.
  Never detach an instance to edit it; if a component lacks what you need, build that piece by hand beside it and note
  it in your report.
- **The sentence** ("Make me 2 cups of Geisha"): one text node per line block, Inter Medium 40, ranges coloured: the
  fixed words `color/ink/dim-on-black` (white 38 %), the words you can change `color/ink/on-black`. The schedule key
  that sits inline after the last word is a `Key` instance placed at its dumped position. Lay the lines out exactly
  as the dump breaks them (same words per line, same y).
- **Text with a gradient** (the primary button's label is a dark-to-grey gradient on light buttons): give the text a
  GRADIENT_LINEAR fill with the dump's stops.
- **Coffee marks, icons, rings, arcs, gauges**: import the dump's `svg` for that element (`figma.createNodeFromSvg`),
  name it (`Coffee mark · Geisha`, `icon/clock`), place it at its dumped box. Remove empty wrapper groups the import
  creates. Check the result renders (some SVG features import differently: masks, `foreignObject`, filters → rebuild
  them with Figma effects: layer blur, gradient fills).
- **Shadows and glass**: Lit glass is the only material. Use the design system's effect styles (`Ondo/Glass …`) and
  paint styles where they exist; otherwise translate the dump's box-shadows: `inset` → INNER_SHADOW, others →
  DROP_SHADOW (x, y, blur, spread, colour). `backdrop-filter: blur(n)` → BACKGROUND_BLUR radius n.
- **Names**: every layer named for what it is (`Top sheet`, `Machine`, `Display`, `Circles`, `Circle · Water`,
  `Sentence`, `Bar`, `Primary · Brew`, `Key · Back`, `Status bar`). No `Frame 12`, no `Rectangle 3`, no empty groups.
- **The status bar** is always there (62 tall, 3:40 and the levels), dark ink over the pale sheet, light over black.

## Sticky notes: what to say

Write them for someone scanning the file who has never seen the app. Plain words, short (title ≤ 6 words, body ≤ 45
words). Every screen gets at least one note: what it's for, or the decision that shaped it, or what David said about it.
Take the content from `story.md` / the briefs / NOTES.md / his comments: real decisions, never filler. Quote David
verbatim only from the sources, with the round (`source: "David · round 4"`).

## Quality bar (check before you report)

- After each section, screenshot it (`await section.screenshot({ scale: 0.5 })` inside the script, or
  `get_screenshot`) and compare the phones with the PNGs in `shots/` side by side, at 1:1 where it matters
  (`get_screenshot` with a phone's id and `maxDimension: 1000`). Fix anything clipped, misaligned, missing, the wrong
  colour or weight, an overlap, or text that wraps differently. Then screenshot again.
- Read back each phone's tree once: no `Frame N` names, no hidden leftovers, no image fills other than the machine
  photo, every text in Inter (or SF Pro for the status time).
- Arrows don't cross phones; labels don't sit on top of phones or notes; notes don't overlap each other.
- Keep each use_figma script under ~45 000 characters: build a screen (or two) per call, then duplicate it
  (`frame.clone()`) for its states and change only what differs.
- If a call fails with `safeToRetryWithoutCanvasRead: false`, read the canvas first, then fix.

## When you're done

Reply with: what you built (page, sections, number of phones, components you made), what you couldn't match exactly and
why, and the ids of your sections. Keep it short.

## Sticky note sources (added by the lead)

A note's `source` line names a person and a round, never a file: "David · round 4", "Round 5", "David's vote · round
4", "Round 2 research". Never a code path (`taste/model.ts`, `ideas/taste/NOTES.md`, `BRIEF-8`). Never numbers that only
the code knows (seconds of a timer in the prototype, CSS percentages) unless they matter to the design. This file is
for someone reading the design, not the code.
