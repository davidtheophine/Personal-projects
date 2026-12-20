# Plan: page `↳ Ondo · 07 Taste check` (2779:2143), flow 5 of 10

Sources: `dump/taste/*.txt` (17 frames), every PNG in `shots/board-r5-taste/` + `row.png`, `dump/index.json`,
`coffee-app/src/round5/taste/` (Rate.tsx, Arc.tsx, model.ts, NOTES.md), `ideas/taste/` (BeforeAfter.tsx,
Recalibrated.tsx, index.tsx, NOTES.md), `keys.tsx`, BRIEF-6/7/8, `story.md` (taste section, rounds, open questions)
and `navmap.md` (rate, rated, done). Notes follow story.md's wording where it has one.

What the frames are (checked against the PNGs):
- `taste--rate`, `taste--rate-pink`: "How was it?", his arc at rest on Perfect.
- `k-rated-*`: the key screen Recalibrated, three ideas × four ratings (−0.55 A touch sour, 0 Perfect, 0.8 Bitter,
  Gayo at 0.8). Before and after is the pick; the other two are variants.
- `taste-shape-held-*`: the rate screen with the arc **held** (ruler zoomed, fine lines, pointer) at −0.8, 0.05,
  0.85. Not a coffee shape: "Pull the shape" is only the part's look id. Close-ups, as story.md files them.

## Built in phase 1 (all phones empty, `placeholder = true`)

| Section | id | x, y | w × h |
|---|---|---|---|
| Page header | 2788:2291 | 0, 0 | 1400 × 212 |
| About this flow | 2788:3264 | 0, 276 | 3232 × 374 |
| 1 · How was it? | 2788:3310 | 0, 900 | 962 × 1904 |
| 2 · Recalibrated · Before and after | 2788:3333 | 1122, 900 | 2768 × 1904 |
| States · How was it? | 2788:3399 | 0, 2964 | 962 × 1520 |
| Variants · Recalibrated · In the next sentence | 2788:3414 | 1122, 4644 | 2368 × 1714 |
| Variants · Recalibrated · On the circles | 2788:3467 | 1122, 6518 | 2368 × 1734 |
| Close-ups · Holding the arc | 2788:3520 | 0, 8412 | 1766 × 1520 |

Columns: section 1 and its state at x 0, phone at local x 480 (the room on its left is for the incoming pill and
Skip's pill). Section 2 and both variant sections at x 1122 with phones at local 80 / 682 / 1284 / 1886, so each column
is one rating: the pick (row 1), idea B (row 3), idea C (row 4). Section 2 is 400 wider on the right for Done's
"→ 04 Home" pill. Rows are 160 apart; labels y 240, tags y 208, phones y 320, notes from y 1242, 16 apart, 402 wide.

## Screens (frame ids)

| Label | Frame | id | Dump | Tags |
|---|---|---|---|---|
| 1.1  How was it? | rate · At rest | 2788:3317 | taste--rate | |
| 1.2  8 cups of Pink Bourbon | rate · 8 cups of Pink Bourbon | 2788:3408 | taste--rate-pink | State |
| 1.3  Held near sour | rate · Held near sour | 2788:3527 | taste-shape-held--0.8 | |
| 1.4  Held near perfect | rate · Held near perfect | 2788:3536 | taste-shape-held-0.05 | |
| 1.5  Held near bitter | rate · Held near bitter | 2788:3545 | taste-shape-held-0.85 | |
| 2.1  A touch less sour | rated · Before and after · A touch sour | 2788:3344 | k-rated-before-after--rated--0.55 | Key screen, Pick |
| 2.2  Just right | rated · Before and after · Perfect | 2788:3362 | …--rated-0 | Pick, State |
| 2.3  Less bitter | rated · Before and after · Bitter | 2788:3375 | …--rated-0.8 | Pick, State |
| 2.4  Gayo, less bitter | rated · Before and after · Gayo, bitter | 2788:3388 | …--rated-gayo | Pick, State |
| 2.1 B  A touch finer and 1° hotter | rated · In the next sentence · A touch sour | 2788:3423 | k-rated-in-sentence--rated--0.55 | Variant |
| 2.2 B  Just the same | rated · In the next sentence · Perfect | 2788:3439 | …--rated-0 | Variant |
| 2.3 B  Coarser and 2° cooler | rated · In the next sentence · Bitter | 2788:3450 | …--rated-0.8 | Variant |
| 2.4 B  Gayo, coarser and 2° cooler | rated · In the next sentence · Gayo, bitter | 2788:3461 | …--rated-gayo | Variant |
| 2.1 C  A touch less sour | rated · On the circles · A touch sour | 2788:3476 | k-rated-on-circles--rated--0.55 | Variant |
| 2.2 C  Just right | rated · On the circles · Perfect | 2788:3492 | …--rated-0 | Variant |
| 2.3 C  Less bitter | rated · On the circles · Bitter | 2788:3503 | …--rated-0.8 | Variant |
| 2.4 C  Gayo, less bitter | rated · On the circles · Gayo, bitter | 2788:3514 | …--rated-gayo | Variant |

## Arrows (phase 2)

- In: `Arrow label` "From 06 Brewing" left of 1.1 → 1.1's left edge at the title's height. Blue, "Tap Rate".
- 1.1 Skip (bar, left) → `Arrow label` "→ 04 Home" left of 1.1 at the bar's height. Blue, "Tap Skip".
- 1.1 Tell Ondo (bar, right) → 2.1, straight across at the bar's height. Blue, "Drag to sour, Tell Ondo".
- 2.4 Done → `Arrow label` "→ 04 Home" right of 2.4. Blue, "Tap Done" (the "One way on" note says Done goes Home on
  every Recalibrated screen; one arrow, not four).
- No arrows from the states, variants or close-ups.

Prototype: 1.1 Tell Ondo → 2.1; 1.4 Tell Ondo → 2.2 (0.05 is Perfect); 1.5 Tell Ondo → 2.3 (0.85 makes the same change
as 0.8: 92°, Medium). 1.3 (−0.8 is "Less sour", 2° hotter, not drawn) and 1.2 (Pink Bourbon) have no drawn outcome.
Skip and Done go Home on page 04, out of a page-scoped prototype: no link. `flowStartingPoints = [{ 1.1, "Taste check" }]`.

## Notes as built

About this flow (320 wide): How it works "How the taste check works" (story purpose) · Decision "His own control" ·
Rule "Arc colours from the palette" · Decision "Taste in, the reason out" · Decision "Before and after is the pick" ·
David said "No brown" (“the brown is really ugly”, round 2) · David said "Rate is secondary" (“make rate a secondary
button and make primary button done”, round 5) · David said "Make choice obvious" (“this UI element should have more
communication that only one can be selected at a time. Segmented control”, round 1, on its taste check) · Open question
"Recalibrated: which idea?".

Under the phones: 1.1 "The pin stays, the scale turns", "Words on the curve", "Always optional" · 1.2 "The order, said
in full" · 1.3 "Held, the ruler zooms" · 1.4 "Lit whole, or grey" · 1.5 "Bitter stays visible" · 2.1 "This cup, and
the next", "What moves" · 2.2 "Perfect: one shape" · 2.3 "A touch, or plainly" · 2.4 "Always the coffee's own
colours", "One way on" · 2.1 B "Idea B: the next sentence" (what it is, why not the pick), "Only the change is white" ·
2.2 B "Just the same" · 2.3 B "Phrases follow what moves" · 2.4 B "The sheet follows the lines" · 2.1 C "Idea C: on the
circles" (what it is, why not the pick), "This cup's, then the next" · 2.2 C "Heat, not Temperature" · 2.3 C "One line
says why" · 2.4 C "Shown, never set here".

## Parts only this flow uses (phase 2, section `Parts · taste` at the bottom)

Likely `Rating arc` (at rest and held, from the dump's SVG; its words sit on a textPath, which may need rebuilding as
placed glyphs), `Before and after mark` (Contour rings, the dashed outline, the axis callout) and `Before and after key`
(This cup / Next time). Settle once the DS registries are read (the circles, keys, bar, sheet and machine should come
from them).

## Phase 2 (built 2026-12-18)

Parts · taste section 2792:5895 (0, 10092; 3626 × 1425), listed in `registry-parts-taste.json`:
- `Rating arc` 2792:5896 (State = At rest / Held near sour / Held near perfect / Held near bitter; 192 × 639, instance at
  168, 141 in a phone). Words are texts turned onto the r 634 circle (Figma's text-on-path doesn't render here).
- `Before and after mark` 2792:10297 (Rating = A touch sour / Perfect / Bitter / Gayo · bitter; the dump's svg without
  its `<text>`, the axis name as a real text).
- `Before and after key` 2792:10309 (Items = Two / One; Gayo overrides the Next time swatch to #A0337C).

All 17 phones filled from DS instances (Status bar, Page title, Bar, Circles/Circle, Machine) + the parts, placeholder
off. Paint rule learned: a colour variable carries its own alpha, so white at 26 % / 56 % / 70 % / 85 % is a raw paint;
only full white (`color/ink/on-black`) and the 38 % dim words (`color/ink/dim-on-black`) are bound.
On the circles: {on=true} circles use Circle State=Open (same dark glass, white ink); word values (Fine, Medium-fine,
Medium, Coarse) override the Value text to 16/18, centred.

Done 2026-12-18 (the lead said not to wait for ds-b): arrows (In from 06 Brewing → 1.1 "Tap Rate"; Skip → "→ 04 Home" left;
1.1 Tell Ondo → 2.1 "Drag to sour, Tell Ondo" on the page, straight across at the bar; 2.4 Done → "→ 04 Home" right),
links (1.1 → 2.1, 1.4 → 2.2, 1.5 → 2.3 on each Primary), flow start 1.1 "Taste check". Note sources are rounds now
(Round 4 for the arc's own rules from BRIEF-6, Round 5 otherwise). Checks: no arrow or label on a phone, note, label or
tag; no note overlaps; sections padded; every phone compared with its PNG.
