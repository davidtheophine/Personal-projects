# Plan: ↳ Ondo · 10 A new bag (page 2779:2146), flow 8 of 10

Sources: `dump/scan/*`, `shots/board-r5-scan/*`, `story.md` (scan), `navmap.md` (A new bag, journey 5),
`coffee-app/src/round5/coffees/{scan.tsx,index.tsx,NOTES.md}`, `ideas/scan/NOTES.md`, `data/comments.json` (quotes).

## Page

- Page header (0, 0): eyebrow "Ondo · Flow 08 of 10", title "A new bag", lede: "Adding a coffee is one scan. The
  camera rises as a sheet over the page that opened it, reads the bag's label, and shows the coffee's Contour with the
  recipe it set. Then the bag joins your coffees, or goes straight into the sentence."
- Section `About this flow` at (0, header bottom + 64), notes 320 wide, 24 apart, at (80, 80) inside, padded 80.
- Row 1, main flow (y = max(900, About bottom + 160)): `1 · Camera`, `2 · Reading`, `3 · Found`, `4 · Used`, 160 apart.
- Row 2, states (row 1 bottom + 160): `States · Camera` (under 1), `States · Used` (under 4).
- No variants: one design (he voted for the whole scan row in round 4). No close-ups.
- Row 3 (phase 2): `Parts · A new bag` (the camera sheet's viewfinder, if it becomes a component).

Inside a section: header (80, 80), 402 wide on a one-phone section; tag at y 208; label y 240; phone y 320; notes from
y 1242, 16 apart, 402 wide. Phones 200 apart; exit pills at phone right + 120.

## Screens

| # | Label | Detail | Frame name | Dump | Tag |
|---|---|---|---|---|---|
| 1.1 | The camera | scan · over Your coffees: show it the label | scan · Over the library | coffees--scan | |
| 2.1 | Reading the label | scan-reading · the frame closes in; it moves on by itself | scan-reading · Reading | coffees--scan-reading | |
| 3.1 | Kiambu AA, its recipe set | scan-found · the Contour where the bag was, and what it read | scan-found · Kiambu AA | coffees--scan-found | |
| 4.1 | Added to your coffees | library · Kiambu AA among Your coffees | library · Kiambu AA added | coffees--added-library | |
| 4.2 | Brew it now | sentence · Make me 2 cups of Kiambu AA, now | sentence · Kiambu AA, now | coffees--used-sentence | |
| 1.2 | The camera, over the carousel | scan · opened from the carousel's Scan a bag card | scan · Over the carousel | coffees--scan-over-carousel | State |
| 4.3 | Back on the carousel | coffee · Kiambu AA joins your coffees, in focus | coffee · Kiambu AA in focus | coffees--used-carousel | State |

Calls (assumptions): story.md lists used-carousel under Used; I make it a State of Used (the same "added" outcome when
the camera was opened from the carousel), so it sits under 4.1 and its arrow into 4.2 stays short.

## Arrows (phase 2) and exit pills (placed in phase 1)

Phone-local heights: close / back key 102, viewfinder 367, bar 825 (Brew it key x 16–108, Add x 116–386).

| From | To | Label | Style |
|---|---|---|---|
| 1.1 Scan the label (825) | 2.1 left (825), straight | Tap Scan the label | solid |
| 1.1 × (102) | pill "Close → 09 Coffees" | | dashed grey |
| 2.1 right (437) | 3.1 left (437), straight | After reading, 1.8 s | dashed grey |
| 3.1 Add to my coffees (815) | 4.1 left (437), elbow in the 3/4 gap | Tap Add to my coffees | solid |
| 3.1 Brew it (835) | 4.2 left (600): out to the 3/4 gap, down to the band between the rows, along it, up the 4.1/4.2 gap | Tap Brew it | solid |
| 4.2 Brew (825) | pill "Brew → 06 Brewing" | | solid |
| 4.3 Choose Kiambu AA (815) | 4.2 left (700): out right, up the 4.1/4.2 gap (40 right of Brew it's line) | Tap Choose Kiambu AA | solid |
| 1.2 × (102) | pill "Close → 09 Coffees" | | dashed grey |

Prototype links: 1.1 Scan the label + viewfinder → 2.1; 2.1 Cancel → 1.1; 2.1 → 3.1 (after delay 1800 ms); 3.1 back
chevron → 1.1; 3.1 Add → 4.1; 3.1 Brew it → 4.2; 4.1 Scan a new bag → 1.1; 1.2 Scan the label → 2.1; 4.3 Choose →
4.2. Flow start: 1.1 "A new bag".

## Sticky notes

About this flow:
- [How it works] **Scan a bag to add it.** The camera opens as a sheet over the page you came from, the library or the
  carousel. It reads the label, then shows the coffee's mark, where it's from and the recipe it set. Brew it now, or
  add it to your coffees.
- [David said] **On a sheet.** "this should be on a sheet". The camera is an iOS page sheet. The page behind stays
  visible, set back, and tapping it closes the camera. (David · round 4)
- [David said] **Add without the scheduler.** "how do I add a coffee without having to open the scheduler thing". Now
  it's Menu → Coffees → Scan a new bag. In round 4, coffees hid behind the sentence's carousel or a row in Settings.
  (David · round 5)
- [Decision] **The bag sets the recipe.** The roast and process set the heat, bloom and grind. Light roasts brew hotter
  and finer; fermented ones a degree cooler. One line says why: "Hotter and finer for a light roast".
- [Decision] **Two ways out.** Add to my coffees is the main action: it closes onto the page behind, with the bag in
  it. Brew it puts the coffee straight into the sentence, for now.
- [Decision] **One design.** He voted for the whole scan row in round 4, so there are no variants here: the camera,
  reading and found kept their design and moved onto a sheet.

Per screen:
- 1.1 [How it works] **Show me the label.** Scan the label, or tap the viewfinder, to read the bag. The × or a tap on
  the page behind closes the camera and lands back where you were.
- 1.1 [Decision] **The page behind, set back.** Your coffees stays behind, scaled down and dimmed by a flat black, a
  hairline on its rim. The camera is the sheet's top, in the top sheet's shape; the words and the bar sit under it.
- 2.1 [How it works] **It moves on by itself.** The frame closes in on the label while Ondo reads it. After about two
  seconds it shows what it found. Cancel goes back to the camera.
- 3.1 [How it works] **What it read.** The Contour builds where the bag was. Under it: the name, the roaster and
  origin, the process and roast, the recipe it set in white, and the one line of why.
- 3.1 [Rule] **Back to the camera.** On Found the close key turns into a chevron: back to the camera, to scan another
  bag.
- 4.1 [How it works] **Among your coffees.** Add to my coffees closes the sheet onto the page behind, the bag in it:
  Kiambu AA is now among Your coffees. Scan a new bag stays the page's one action; back goes Home.
- 4.1 [David said] **Flat cards, glass buttons.** "no glass on these cards. Reserve glass for buttons". A picked card
  turns light (#F2F2F2, black words) instead of getting a tick. (David · round 4)
- 4.2 [How it works] **Straight into the sentence.** Brew it adds Kiambu AA, makes it the coffee and clears the time:
  Make me 2 cups of Kiambu AA, now. A bag you've just scanned is one to taste now.
- 1.2 [How it works] **Over the carousel.** Opened from the carousel's Scan a bag card, the camera rises over Home's
  top sheet and the carousel. Closing it lands back on the carousel.
- 4.3 [How it works] **Back on the carousel.** Over the carousel, Add to my coffees also puts the bag in focus,
  picked as a light card. Choose Kiambu AA puts it in the sentence; Details opens its page.
- 4.3 [David said] **The scan card keeps glass.** "keep glass here but remove glass from the other frames of coffee
  cards". Scan a bag is the one card that's a button for something new. (David · round 4)

## Built in phase 1 (ids)

- Page header `2789:2392`; sections: About this flow `2789:2396` (0, 276, 2200 × 378), 1 · Camera `2789:2427`
  (0, 900, 841 × 1690), 2 · Reading `2789:2447` (1001, 900), 3 · Found `2789:2460` (1723, 900), 4 · Used `2789:2478`
  (2445, 900, 1440 wide), States · Camera `2789:2507` (0, 2750, 841 × 1670), States · Used `2789:2524` (2445, 2750).
- Phones (empty, placeholder on): 1.1 `2789:2434`, 2.1 `2789:2454`, 3.1 `2789:2467`, 4.1 `2789:2485`, 4.2 `2789:2499`,
  1.2 `2789:2516`, 4.3 `2789:2533`.
- Exit pills: 1.1 Close → 09 Coffees `2789:2445` (grey), 1.2 Close → 09 Coffees `2789:2522` (grey), 4.2 Brew → 06
  Brewing `2789:2505`.
- The band between the rows runs y 2590–2750 (bus for 3.1 → 4.2 at y ≈ 2670).

## Phase 2 status (18 Dec)

Done: all 7 phones (camera sheets, 0.93 behind pages with cards, Viewfinder, Contour = Coffee mark hero/Kiambu AA with
Axes hidden, cards, carousels, circles, bars, clock key), 8 arrows, 11 prototype links, flow start "A new bag". Parts
section 2792:4969 (Viewfinder 2792:4981).
