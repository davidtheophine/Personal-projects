# Plan: page `↳ Ondo · 05 Make me…` (2779:2141), flow 3 of 10, `make`

**Phase 2 done (2026-12-18).** All 14 phones built from the registries, placeholders off; wheels: Wheel/Cups in 2.1 2.2 6.1 6.2, Wheel/Drink in 3.1 3.2 7.1 7.2; wheel-turn links 2.1 "1" → 2.2 and 3.1 "Latte" → 3.2.

**Built in phase 1 (2026-12-18).** Section ids: About `2787:2350`; 1 `2788:2201`; 2 `2788:2219`; 3 `2788:2246`;
4 `2788:2273`; 5 `2788:2488`; 6 `2788:2535`; 7 `2788:2561`; 8 `2788:2587`. Page header `2787:2346`.
Empty phones (placeholder on): 1.1 `2788:2208`, 2.1 `2788:2226`, 2.2 `2788:2240`, 3.1 `2788:2253`, 3.2 `2788:2267`,
4.1 `2788:2280`, 5.1 `2788:2497`, 5.2 `2788:2508`, 5.3 `2788:2524`, 6.1 `2788:2544`, 6.2 `2788:2555`,
7.1 `2788:2570`, 7.2 `2788:2581`, 8.1 `2788:2594` (223 × 273).

**Changed after story.md landed (its wording wins):** the About row is 7 notes (How it works "Each white word opens a
wheel"; Decisions "Up to 8 cups", "Only the wheel stays", "One drum, on the machine too"; David said "One editor: the
wheel", "Only what you're changing", "The machine turns too"); per-screen David said notes take story.md's titles and
add its one-line why ("A way back", "Centre the drum", "Of, or with", "Names on one line" on 5.3, "The sentence
belongs on Home" on 1.1); 4.1's first note is How it works "Brew, or the clock". Section header titles carry the
number ("1 · The sentence" … "8 · Drink, on the machine"). Section 5 is 2186 wide. Exit pills sit **240 px** right of
the phone (as page 04 does), so the gesture label fits on the line between. The text below is the first draft; the
canvas is the truth.


14 round-5 frames (`dump/make/`), all built one to one. No variants (the dump has only the pick, "Wheel, words leave";
"In the line" exists in code but has no frame), so no Variants row.

Story (left to right): the sentence says the order → tap "2" → the cups wheel, turn to 1 → Done, then tap "cup" → the
drink wheel, turn to Latte → Done → "1 latte with Geisha" → Brew (→ 06) or the clock (→ 08).

## Page header (0, 0)

- Eyebrow: `Ondo · Flow 03 of 10`
- Title: `Make me…`
- Lede: "How you order: you say it. “Make me 2 cups of Geisha” is the order, and every white word opens a wheel to
  change it while the other words leave. Brew makes it now; the clock key at its end schedules it."

## About this flow (section at 0, 242; notes 320 wide, 24 apart, at 80, 80)

1. How it works · "The sentence is the order": "Under the machine the app says your order: “Make me 2 cups of
   Geisha”. Tap a white word to change it: the number opens the cups wheel, the drink the drink wheel, the coffee the
   coffees. Brew makes it; the clock key schedules it."
2. Decision · "Every editor is one wheel": "Cups, drink and time turn on the same drum: drag or flick it and it settles
   on a row. Done keeps the row it names; Back puts the value back as it was. The circles follow the drink live."
3. Decision · "The other words leave": "While a word is being changed, only its wheel stays (and the noun the count
   needs): the rest of the sentence and the menu button leave. The bar becomes Back | Done."
4. Decision · "One drum, on the machine too": "The drink wheel and the machine's own display are one drum: turn either
   and both move. On the display it is left-aligned and small, like the machine's own menu."
5. Decision · "Of or with": "“of” for cups and espresso, “with” for latte, cappuccino and americano: “1 latte with
   Geisha”. Steamed milk has no coffee, so the sentence drops “of Geisha”."
6. David said: "I think the wheel picker is the most intuitive out of all the other variants so far." (David · round 3)
7. David said: "the picking dynamics is confusing here and the surrounding words that are not being picked is
   distracting" (David · round 3, on In place)
8. David said: "I love this on the machine detail but it should be combined with the other picker" (David · round 3)

## Main flow (row at y 900; sections 160 apart; header at 80,80; labels y 240; phones y 320, 200 apart; notes y 1242)

### 1 · The sentence (x 0, w 1060)
Header: "The sentence" / "The order, said in words under the machine. Every white word is a button that opens its wheel."
- **1.1  Make me 2 cups of Geisha** · `sentence · the order, said; tap a white word to change it`
  Frame `sentence · 2 cups of Geisha` (sentence--sentence-now).
  Notes: How it works "White words are buttons": "“2” opens the cups wheel, “cups” the drink wheel, “Geisha” the
  coffees. The fixed words stay dim (white 38 %). The clock key keeps to the last word: it never sits on a line of its
  own." · David said: "We need to have the sentence in this screen or else how are they brewing?" (David · round 4)
  Arrows: Tap "2" → 2.1 (blue, solid, out the right at the sentence's line, into 2.1 at its middle row);
  Tap "Geisha" → pill "→ 09 Coffees" (elbow up, pill at R+240); Tap Brew → pill "→ 06 Brewing" (level with the bar);
  Tap the menu → pill "→ 04 Home & the menu" (level with the menu button).
  Gesture labels sit on the line between the phone and its pill (pills at R+240).

### 2 · Cups (x 1220, w 1164)
Header: "Cups" / "Tap the count: the cups wheel, 1 to 8, the noun beside it following. Back | Done in the bar."
- **2.1  The cups wheel, at 2** · `cups · the count on its wheel; the rest of the sentence has left`
  Frame `cups · 2 cups` (sentence--cups). Notes: Decision "Cups is a wheel too": "The count turns on the same drum as
  the drink, right-aligned so the noun stays put beside it and follows it (1 cup, 2 cups). The menu button and the
  other words leave." · David said: "Should have a back button for these states" (David · round 4)
  Arrow: Turn to 1 → 2.2 (blue, from the wheel's middle row).
- **2.2  1 cup** · `cups · turned to 1: the noun turns singular`
  Frame `cups · 1 cup` (sentence--cups-1). Notes: How it works "Back or Done": "Done keeps 1 and returns to the
  sentence (“1 cup of Geisha”). Back puts it back to 2. The circles don't move: they are per cup."
  Arrow: Done, then tap “cup” → 3.1 (blue, from Done, out the right).

### 3 · Drink (x 2544, w 1164)
Header: "Drink" / "Tap the drink: a centred drum under the sheet, and the same drum on the machine's display."
- **3.1  The drink wheel, at Drip coffee** · `drink · a centred drum; the circles show its levels live`
  Frame `drink · Drip coffee` (drink--drink-drip). Notes: Decision "A centred drum": "Six drinks on a real cylinder,
  centred under the sheet, the middle row on the sentence's line. Rows fade with distance (100 / 38 / 16 %). As a row
  lands, the circles take its water, coffee and milk." · David said: "I like this the most. Use this" then "but center
  align it" (David · round 3)
  Arrow: Turn to Latte → 3.2.
- **3.2  Latte** · `drink · turned to Latte: the machine's display turns with it`
  Frame `drink · Latte` (drink--drink-latte). Notes: How it works "The machine turns with it": "The machine's display
  draws the same drum, so its list turns with the phone's: Latte in the middle in white, the rows round it fading. The
  circles now read 40 ml, 18 g, 200 ml."
  Arrow: Tap Done → 4.1.

### 4 · The new order (x 3868, w 1060)
Header: "The new order" / "Done returns to the sentence, said again: “1 latte with Geisha”. Brew makes it."
- **4.1  Make me 1 latte with Geisha** · `sentence · the order after the two wheels`
  Frame `sentence · 1 latte with Geisha` (sentence--sentence-latte). Notes: Decision "Of becomes with": "“with” for
  latte, cappuccino and americano; “of” for cups and espresso. The clock key stays with “Geisha” on the third line."
  · David said: "of -> with" (David · round 4)
  Arrows: Tap Brew → pill "→ 06 Brewing"; Tap the clock → pill "→ 08 Schedule & your brews".

## States (row under the main row, 160 below its bottom)

### 5 · States · The sentence (x 0, w 2066)
Header: "The sentence, in other states" / "Another drink, and the tank too low for the order: the bar says why and becomes the fix."
- **5.1  3 steamed milks** · `sentence · no coffee: the sentence drops “of Geisha”` · State tag
  Frame `sentence · 3 steamed milks` (sentence--sentence-milk). Notes: Decision "No coffee, no “of”": "Steamed milk has
  no coffee, so the sentence ends at the drink and the clock key follows “milks”. Water and Coffee read Off."
- **5.2  Needs water: Brew says why** · `sentence · the tank can't make 2 cups` · State tag
  Frame `sentence · Needs water` (sentence--sentence-water). Notes: Decision "The bar says why": "When the tank can't
  make the order, a yellow line under the sheet says why, “Not enough water for 2 cups”, and Brew becomes the fix:
  Fill the tank. Yellow only on black, never on the sheet." · David said: "Let's have a yellow warning text here"
  (David · round 4)
- **5.3  8 cups of Pink Bourbon, not enough water** · `sentence · the longest order, and the tank short` · State tag
  Frame `sentence · 8 cups, not enough water` (sentence--sentence-pink8). Notes: How it works "The machine says it
  too": "The machine zooms into its display: Water tank, Needs water, Enough for 6 cups. The sentence breaks before the
  longest name and keeps the clock key with it." · David said: "have the machine speak here as well but make the
  machine zoom into the screen" (David · round 4)
  Arrows: Tap Fill the tank → pill "→ 11 Settings & care"; Tap Needs water → pill "→ 11 Settings & care".

### 6 · States · Cups (x 2226, w 1164)
Header: "Cups, at its ends" / "The wheel at 8, its most, and counting a drink that isn't coffee."
- **6.1  8 cups** · `cups · the most the wheel turns to` · State tag
  Frame `cups · 8 cups` (sentence--cups-8). Notes: How it works "1 to 8": "The wheel runs from 1 to 8 cups and
  rubber-bands past its ends. At 8, rows show only above the middle."
- **6.2  4 steamed milks** · `cups · the noun is the drink's own` · State tag
  Frame `cups · 4 steamed milks` (sentence--cups-milk). Notes: How it works "The noun is the drink's": "The count
  counts what you're making: 4 steamed milks. The longer noun moves the wheel left so the pair stays centred."

### 7 · States · Drink (x 3550, w 1164)
Header: "Drink, at its ends" / "The last drink and the first: the drum shows nothing past either end."
- **7.1  Steamed milk** · `drink · the last row: no coffee` · State tag
  Frame `drink · Steamed milk` (drink--drink-milk). Notes: How it works "The end of the list": "Steamed milk is the
  last drink: nothing below it, on the phone or the machine. Water and Coffee turn Off; Milk 200 ml."
- **7.2  Espresso** · `drink · the first row` · State tag
  Frame `drink · Espresso` (drink--drink-espresso). Notes: How it works "The top of the list": "Espresso is first: no
  rows above it. It keeps “of”: the order becomes “8 espressos of Pink Bourbon”."

## Close-ups (row under the states)

### 8 · Close-ups · Drink, on the machine (x 0, w 1060)
Header: "Drink, on the machine" / "The machine's own display, at 2×, while the drink wheel is open on a latte."
- **8.1  The machine's display, at 2×** · `drink · the drum on the machine's screen (latte)`
  Frame `drink · On the machine (2×)`, 223 × 273 (screen-close): a Machine instance scaled so its display box is the
  frame (w ≈ 833), clipped; a `Display` frame (black, radius 2, clip) on top holding the five rows as text.
  Notes: How it works "The drum on the machine": "The same drum on the machine's own screen: Inter Medium 13 (26 at
  2×), rows 18 apart, left-aligned like the machine's own menu, fading by distance. Text on a black display, never a
  picture."

## Prototype (phase 2)
Start: 1.1. Links: "2" → 2.1; "cups" → 3.1; Done (2.x) → 1.1; Back (2.x) → 1.1; Done (3.2) → 4.1; Back (3.x) → 1.1;
Done (3.1) → 1.1; Done (6.x/7.x) back to 1.1; Back (any wheel) → 1.1. Off-page taps (Brew, clock, Geisha, Fill the
tank, menu) end at their pills only (no cross-page links).
