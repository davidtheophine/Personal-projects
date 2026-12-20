# Plan: page `↳ Ondo · 04 Home & the menu` (2779:2140), flows `home` + `menu`

Sources: `story.md` (notes' wording and quotes, preferred), `navmap.md` (taps), `dump/home|menu/*`,
`shots/board-r5-home|menu/*`, `coffee-app/src/round5/{sheet,sentence,menu}/NOTES.md`, `src/round5/index.tsx` (MenuStage),
`keys.tsx`, `BRIEF-8.md`.

Phase 1 is built (skeleton): every section, header, label, tag, empty phone (placeholder on), note and exit pill below is
on the page at its final place. Ids at the bottom.

## Layout

- Page header (0, 0), 1400 × 246: eyebrow `Ondo · Flow 02 of 10`, title `Home & the menu`.
- `About this flow` (0, 310), 2888 × 398: 8 notes, 320 wide, 24 apart.
- Row 1, the main flow, y 900: `1 · Home` (x 0, 1120 wide) · `2 · The circles, open` (x 1280) · `3 · The menu` (x 2500).
- Row 2, states, y 3396: `States · Home` (x 0) · `States · The circles, open` (x 2126) · `States · The menu` (x 4654).
- Row 3, close-ups, y 5440: `Close-ups` (x 0).
- In every section: header (80, 80) 900 wide; tags above the label (y 204, 24 tall); label (y 240, 50 tall); phone
  (y 320); notes from phone bottom + 48, 16 apart, as wide as the phone; exit pills 240 right of the phone (not 120:
  at 120 the gesture's label on the arrow would cover the phone edge and the pill), centred on the tapped element's y.

## Screens

| # | Label | Phone (name) | Dump | Section | Tags |
|---|---|---|---|---|---|
| 1.1 | Home | `home · Ready` | k-home-ruler--home-ready | 1 · Home | Key screen, Pick |
| 2.1 | Water, 250 ml | `level-water · 250 ml` | sheet--level-water | 2 · The circles, open | |
| 3.1 | The menu | `menu · Ready` | k-menu-pages--menu | 3 · The menu | Key screen, Pick |
| 1.2 | Needs water | `home · Needs water` | k-home-ruler--home-water | States · Home | State |
| 1.3 | Descale due | `home · Descale due` | k-home-ruler--home-descale | States · Home | State |
| 2.2 | Coffee, 15 g | `level-coffee · 15 g` | sheet--level-coffee | States · The circles, open | State |
| 2.3 | Milk off | `level-milk · Off` | sheet--level-milk | States · The circles, open | State |
| 2.4 | Milk, a latte's 200 ml | `level-milk · Latte, 200 ml` | sheet--level-milk-latte | States · The circles, open | State |
| 2.5 | Water at its most, 400 ml | `level-water · 400 ml, its most` | sheet--level-water-max | States · The circles, open | State |
| 3.2 | The menu, needs water | `menu · Needs water` | k-menu-pages--menu-water | States · The menu | State |
| 2.6 | The circles, drink by drink | `circles · Drink by drink` (402 × 736, #F2F2F2) | ruler--rest-rows | Close-ups | |

As story.md: only Water is the circles' main step; Coffee, Milk off and the two extremes are its states. No variants on
this page: Home (The sentence) and the menu (Just the pages) each have one idea now.

## Notes (as placed; wording from story.md, quotes verbatim with the round)

- About: How it works "Home, the machine and a sentence", How it works "The menu ties it together", Decision "The fix is
  the button", Decision "The sheet follows the words", Decision "Back always lands Home", David said "How does it
  connect?" (r5), David said "Tie it with a menu" (r5), David said "The sentence lives on Home" (r4).
- 1.1: Decision "The sentence, the one idea"; David said "No usuals" (r5); How it works "The top sheet"; David said "No
  Ready tag" (r5); David said "Room at the top" (r4).
- 2.1: David said "Ruler: the rest disappears" (r3); Rule "Every editor is the wheel"; David said "A way back" (r4).
- 3.1: David said "Why a menu", "What goes in it", "Just the pages", "Separate it by colour", "Home stays whole" (all r5).
- 1.2: David said "The machine speaks, zoomed" (r4), "Say it in yellow" (r4); Rule "Blocked says why, where you act".
- 1.3: How it works "The pill opens the fix".
- 2.2 "Grams per cup", 2.3 "Off is the first stop", 2.4 "The ruler follows the drink", 2.5 "The ruler's end" (How it works).
- 3.2: How it works "The head says the need"; David said "A square corner" (r5), "Better icons" (r5).
- 2.6: How it works "Every drink sets its own levels"; David said "Show the amount, everywhere" (r3, both quotes).

## Arrows (phase 2)

Phone-local y in brackets. Blue solid = a tap; grey dashed (8A8A8A) = back. Off-page ends are the pills already placed.

| From | To | Label | Route |
|---|---|---|---|
| 1.1 Circle · Water [552] | 2.1 | Tap a circle | straight across the section gap, ending on 2.1's left edge at y 552 |
| 2.1 Done [825] | 1.1 | Tap Done or Back (dashed) | out 2.1's left at 825, elbow at S1 x 1010 (right of the pills, in S1's padding), into 1.1's right at y 600 |
| 1.1 Menu button [82] | 3.1 | Tap the menu button | out 1.1's right to x 1200 (gap S1/S2), up to page y 804 (the band between About and row 1), across to x 2420 (gap S2/S3), down, into 3.1's left at [82]; drawn on the page |
| 1.1 "2" / "cups" [698] | `→ 05 Make me…` [660] | Tap 2 or cups | elbow up at +26 |
| 1.1 "Geisha" [722] | `→ 09 Coffees` [722] | Tap Geisha | straight (the carousel is on page 09) |
| 1.1 Clock key [750] | `→ 08 Schedule & your brews` [772] | Tap the clock | elbow down at +26 |
| 1.1 Brew [825] | `→ 06 Brewing` [825] | Tap Brew | straight |
| 3.1 Coffees [178.5] / Your brews [235.5] / Care [292.5] / What the taste means [762] / Settings [807] | `→ 09 Coffees` / `→ 08 Schedule & your brews` / `→ 11 Settings & care` / `→ 09 Coffees` / `→ 11 Settings & care` | Tap Coffees / Tap Your brews / Tap Care / Tap What the taste means / Tap Settings | straight |
| 3.1 dimmed Home [500] | `→ 1.1 Home` (grey pill) | Tap Home (dashed) | straight |
| 1.2 lead pill [82] | `→ 11 Settings & care` | Tap Needs water | straight |
| 1.2 Fill the tank [825] | `→ 11 Settings & care` | Tap Fill the tank | straight |
| 1.3 lead pill [82] | `→ 11 Settings & care` | Tap Descale due | straight |

Not drawn (they'd cross phones; wired in the prototype instead, and the labels say it): Coffee and Milk circles → 2.2 /
2.3, Done/Back on 2.2–2.5 → Home, 3.2's rows.

## Prototype (phase 2)

- 1.1 / 1.2 / 1.3: Circle · Water → 2.1, Circle · Coffee → 2.2, Circle · Milk → 2.3; Menu button → 3.1 (from 1.2 → 3.2).
- 2.1–2.5: Key · Back and Primary · Done → 1.1.
- 3.1: Scrim (the dimmed Home) → 1.1; 3.2's → 1.2.
- `page.flowStartingPoints = [{ nodeId: <1.1>, name: "Home & the menu" }]`.

## Ids

- Sections: About this flow `2788:4528`, 1 · Home `2788:4569`, 2 · The circles, open `2788:4614`, 3 · The menu
  `2788:4637`, States · Home `2788:4686`, States · The circles, open `2788:4728`, States · The menu `2788:4776`,
  Close-ups `2788:4801`. Page header `2788:4524`.
- Phones: home · Ready `2788:4580`, level-water · 250 ml `2788:4621`, menu · Ready `2788:4648`, home · Needs water
  `2788:4695`, home · Descale due `2788:4720`, level-coffee · 15 g `2788:4737`, level-milk · Off `2788:4748`,
  level-milk · Latte, 200 ml `2788:4759`, level-water · 400 ml, its most `2788:4770`, menu · Needs water `2788:4785`,
  circles · Drink by drink `2788:4808`.
- Pills: 1.1 → 05 `2788:4606`, → 09 `2788:4608`, → 08 `2788:4610`, → 06 `2788:4612`; 3.1 → 09 Coffees `2788:4674`,
  → 08 `2788:4676`, → 11 Care `2788:4678`, → 1.1 Home `2788:4680`, → 09 guide `2788:4682`, → 11 Settings `2788:4684`;
  1.2 → 11 pill `2788:4711`, → 11 bar `2788:4713`; 1.3 → 11 `2788:4726`.

## Phase 2 progress (2026-12-18)

- Parts · home-menu `2792:2974` (0,7152 1060×722): Level readout `2792:2981` (props Name, Value, Unit, Show unit) on a sheet-ground stage `2792:6244`; registry `registry-parts-home-menu.json`.
- Built with what's registered: all 11 phones have status bar, top sheet (Ondo/Sheet/Ground + Edge, dumped radii), machine or Machine cut + Display/Says, menu button, lead pills, warnings, sentence, level readouts; menu phones have App (pushed 344, sheet TL 0), Scrim (black 50 %, bound), Hairline (white 20 % raw: color/hairline/on-black is 12 %), Side sheet ground (#161616 bound).
- Empty places, waiting: Circles/Circle (home ×3, menu ×2, close-up rows ×6 at row y+26), Key (clock after "2 cups of Geisha" in the Line row; Back key in the level bars), Bar + Primary (Brew / Fill the tank / Schedule / Done), level ruler (0,630 402×150 in the level sheets), menu head + rows (side sheets).
- Then: arrows, prototype links, flow start, checks, placeholder off.
- Registry A landed (later the same day): Circles on all Home + menu sheets, still circles (flat #DFDFDF override) in the close-up, the clock Key · Small in the Line rows, Bars (Brew / Fill the tank / Schedule; Back | Done in the level views). The Bar's nested Key stays 80 wide after Content=Icon (resize is ignored): set it to HUG + padding 16/16 → 52, Done fills to 310.
- Waiting on registry B: level ruler (5 level views, 0,630 402×150 in the sheet), menu head + menu rows (both side sheets).
- Registry B's Level ruler + Level readout (Size=Sheet) landed: placed in all five level views (readout 0,532, ruler 0,630); my own Level readout and the Parts · home-menu section are removed (no instances were left). Level views now wait only on arrows/links.
- Still waiting on registry B: menu head + menu rows (both side sheets).
- 2026-12-19: Menu sheet (2803:10967) in both menu phones (Needs water: head swapped to Warn, State 'Needs water'); 24 in-page taps wired; flow start "Home & the menu" on 2788:4580; placeholder off on all 11 frames. Per David (via the lead): no arrows, notes, labels or tags from me; the lead redoes layout and annotations.
