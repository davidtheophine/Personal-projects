# Plan: ↳ Ondo · 09 Coffees (page 2779:2145), flow 7 of 10

Sources: `dump/coffees/*`, `shots/board-r5-coffees/*`, `story.md` (coffees, the coffee system, principles),
`navmap.md` (Coffees), `coffee-app/src/round5/{coffees,words,taste}` + NOTES.md, comments.json (quotes).

## Page

- Page header (0, 0): eyebrow "Ondo · Flow 07 of 10", title "Coffees", lede: "The coffees are the app's content: each
  one is drawn as its Contour, the shape of its taste in its own gradient. Pick one in the carousel under the sentence
  or in Your coffees, read it on its page, and tune it by pulling its shape. The guide says what the shape, the
  colours and the depth mean."
- Section `About this flow` at (0, header bottom + 64), notes 320 wide, 24 apart (below).
- Row 1, main flow (y = max(900, About bottom + 160)): sections `1 · The coffees`, `2 · Your coffees`, `3 · A coffee`,
  `4 · Tune the taste`, `5 · What the taste means`, 160 apart.
- Row 2, states (row 1 bottom + 160): `States · The coffees`, `States · Your coffees`, `States · A coffee`,
  `States · Tune the taste`, `States · What the taste means`.
- Row 3, close-ups: `Close-ups · The nine coffees`.
- Row 4 (phase 2): `Parts · Coffees` (the components only this flow uses).
- No variants: round 5 has one design here (In focus, Key, Pull the shape). His picks get a `Pick` tag (1.1, 3.1, 4.1).

Inside a section: header (80, 80); tag (if any) at y 208; label y 240; phone y 320; notes from y 1242, 16 apart,
402 wide. Phones 200 apart, more where off-page exit pills sit to the right (pill at phone right + 120). Sections
padded 80 and sized to fit.

## Screens

| # | Label | Detail | Frame name | Dump | Tag |
|---|---|---|---|---|---|
| 1.1 | Geisha in focus | coffee · the carousel under the sentence, Geisha in the middle | coffee · Geisha in focus | coffees--coffee-geisha | Pick |
| 1.2 | Pink Bourbon in focus | coffee · swiped on; the bar follows the card in focus | coffee · Pink Bourbon in focus | coffees--coffee-pink | |
| 1.3 | Scan a bag | coffee · the carousel's end: the one card with glass | coffee · Scan a bag | coffees--coffee-scan | |
| 1.4 | All coffees | coffee · the last card opens Your coffees | coffee · All coffees | coffees--coffee-library | |
| 2.1 | Your coffees | library · yours, then the ones you've had before | library · Three yours, six had before | coffees--library | |
| 3.1 | Geisha | coffee-info · its taste drawn, its colours named | coffee-info · Geisha | words--info-geisha | Pick |
| 4.1 | As roasted | taste · Geisha before you pull | taste · Geisha, as roasted | taste--taste-0 | Pick |
| 4.2 | Pulling acidity out | taste · a point held mid-drag, the settings moving live | taste · Pulling acidity out | taste-shape-pulling | |
| 4.3 | Brighter, more fragrant | taste · Geisha, a touch brighter and more fragrant | taste · Geisha, brighter and more fragrant | taste--taste-1 | |
| 5.1 | What the taste means | taste-guide · the shape, the colours, the depth | taste-guide · Geisha | taste--taste-guide | |
| 1.5 | Gayo in focus | coffee · Gayo, the darkest roast, among your coffees | coffee · Gayo in focus | coffees--coffee-gayo | State |
| 2.2 | All nine yours | library · nine coffees, scrolling under the top row | library · All nine yours | coffees--library-long | State |
| 3.2 | Pink Bourbon | coffee-info · the shorter name, a light anaerobic | coffee-info · Pink Bourbon | words--info-pink | State |
| 3.3 | Gayo Wet-Hulled | coffee-info · a dark roast on black | coffee-info · Gayo Wet-Hulled | words--info-gayo | State |
| 3.4 | Huehuetenango | coffee-info · two notes in one colour | coffee-info · Huehuetenango | words--info-huehue | State |
| 3.5 | Kiambu AA | coffee-info · the brightest, the bag you scan | coffee-info · Kiambu AA | words--info-kiambu | State |
| 4.4 | Gayo, softer and fuller | taste · three nudges on a dark roast | taste · Gayo, softer and fuller | taste--taste-2 | State |
| 4.5 | Every measure nudged | taste · five nudges, said in three lines | taste · Pink Bourbon, every measure nudged | taste--taste-3 | State |
| 5.2 | Gayo at every roast | taste-guide · the depth row for a dark roast | taste-guide · Gayo | taste--guide-gayo | State |
| C.1 | The nine coffees, drawn | nine-key · the page's drawing on every coffee | nine-key · The nine coffees, drawn (1270 × 1252) | nine-key | |

Call (assumption): Pink in focus, Scan a bag and All coffees are main-flow steps (the swipe through the carousel to its
two ends), and the held "Pulling acidity out" frame is Tune's middle step; story.md lists them as states / close-ups.
Gayo variants of each screen are the states.

## Arrows (phase 2) and exit pills (placed in phase 1)

Phone-local heights: back key 82, carousel cards 676, bar 825, library's Geisha card 256, acidity knob 240 (4.1),
aroma knob 329 (4.2), What it means key 82 (4.3).

| From | To | Label | Style |
|---|---|---|---|
| 1.1 focus card (676) | 1.2 left (676) | Swipe to Pink Bourbon | solid |
| 1.2 focus card | 1.3 | Swipe to Scan a bag | solid |
| 1.3 focus card | 1.4 | Swipe to All coffees | solid |
| 1.1 back key (82, right edge) | pill "Back → 05 Make me…" | | dashed grey |
| 1.1 Choose Geisha (825) | pill "Choose → 05 Make me…" | | solid |
| 1.1 Details (bottom edge) | 3.1 bottom, along the band under the phones (phone bottom + 24) | Tap Details | solid |
| 1.3 Scan a bag (825) | pill "Scan a bag → 10 A new bag" | | solid |
| 1.4 See all coffees (825) | 2.1 left | Tap See all coffees | solid |
| 2.1 back key (82) | pill "Back → 04 Home" | | dashed grey |
| 2.1 Scan a new bag (825) | pill "Scan a new bag → 10 A new bag" | | solid |
| 2.1 Geisha card (256) | 3.1 left | Tap Geisha | solid |
| 3.1 Tune the taste (825) | 4.1 left (825, straight) | Tap Tune the taste | solid |
| 3.1 Brew this (bottom edge) | pill "Brew this → 05 Make me…" in the band right of 3.1 | | solid |
| 4.1 back key (82, left edge) | 3.1 right (82, straight) | Save or Back | dashed grey |
| 4.1 acidity knob (240) | 4.2 left (240) | Pull acidity out | solid |
| 4.2 aroma knob (329) | 4.3 left (329) | Ease it, pull aroma out | solid |
| 4.3 What it means (82) | 5.1 left (82) | Tap What it means | solid |

No arrows from states (tags say what they are). Prototype links (phase 2): every button above, plus Reset (4.3 → 4.1),
Save (4.3 → 3.1), 5.1 back → 4.3, 3.1 back → 2.1, the carousel's side cards → the next carousel phone, the library's
other cards → their coffee pages (3.2–3.5 where they exist). `page.flowStartingPoints`: 1.1 "Coffees", 2.1 "Your
coffees".

## Sticky notes

About this flow (320 wide):
1. How it works · Two ways in, one page: "Your coffees live in two places: the carousel under the sentence (tap the
   coffee's name) and Your coffees, from the menu. Tap one for its page: its taste drawn, its colours named. From
   there, tune it by pulling its shape, or brew it."
2. Decision · A coffee is its Contour: "Each coffee is drawn as rings of its taste shape on five measures, in its one
   gradient. No bags, beans or photos: data is a picture, never a chart. Far-apart flavours meet through white, never
   through brown."
3. David said · Flat cards, glass buttons: "“no glass on these cards. Reserve glass for buttons” A picked card turns
   light (#f2f2f2, black words) instead of getting a tick." (David · round 4)
4. Decision · Tune it by taste: "The app's promise: say a touch brighter, and Ondo works out the numbers. Pull a point
   out for more, in for less; the brew settings follow in one quiet line. Pull the shape won; Five rows and Say it were
   voted out."
5. David said · Coffees, without the scheduler: "“how do I get to the screen with the coffees and how do I add a coffee
   without having to open the scheduler thing” So the menu's Coffees opens Your coffees, and its one action is Scan a
   new bag." (David · round 5)
6. Decision · One design, his picks: "In focus won the carousel in round 3, the swatch Key won the coffee's page, and
   Pull the shape won Tune in round 4. Round 3's Touch got “hell no”."

Per screen (402 wide):
- 1.1 David said · In focus: "“I like this one the most. Let's use this.” One card in focus in the middle, light; its
  neighbours smaller and darker at the sides." (David · round 3)
- 1.1 David said · Neighbours solid, not see-through: "“the opacity of the other cards is wrong. They need to be opaque
  and faded out” Side cards shrink to 84 % and are shaded toward the black: 45 % at a neighbour, 70 % at the next."
  (David · round 3)
- 1.1 How it works · The bar acts on the focus: "Tap the coffee's name in the sentence and your coffees rise under the
  sheet. Details opens the coffee in the middle, Choose puts it in the sentence. Tap a side card and it springs to the
  middle."
- 1.2 Rule · Names stay whole: "Pink Bourbon Thermal Shock is now Pink Bourbon. A coffee's name never breaks across
  lines. The bar says Choose and the name, cut to its first two words past 18 letters."
- 1.2 David said · One line: "“text need to be truncated for the name. Keep it to one line” … “for the sake of the
  prototype pick a shorter name”" (David · round 3)
- 1.3 Decision · The one card with glass: "The carousel ends with two cards of its own. Scan a bag is a button for
  something new, so it keeps its glass, and the bar becomes Scan a bag: the camera opens on a sheet (page 10)."
- 1.3 David said · Glass for buttons only: "“keep glass here but remove glass from the other frames of coffee cards”"
  (David · round 4)
- 1.4 How it works · The last card: "All coffees shows the nine marks small, three by three. See all coffees opens Your
  coffees, the same page the menu's Coffees row opens."
- 2.1 Decision · The home of your coffees: "Opened from the menu's Coffees and the carousel's last card. Yours first,
  then Had before; the coffee in your order is the light card. Tap one for its page. Scan a new bag adds one."
- 2.1 Rule · The top of every page: "The status bar is 62 tall and always 3:40. The back key sits at 62; the title is
  26/32 at 118 and scrolls away with the cards. No settings gear: Settings is in the menu."
- 2.1 David said · Smaller headers: "“Header size across pages need to be made smaller”" (David · round 4)
- 3.1 David said · A drawing with axes: "“in technical drawing style, there needs to be the axes and labels that
  communicate what this figure means” The five axes are hairlines with a tick at full scale and their names." (David ·
  round 3)
- 3.1 How it works · Name, shape, then what to do: "The name is the title, with the roaster and origin. Under the mark,
  the key; over the bar, how it's processed, what it brews at and its taste in a sentence, beside Tune the taste and
  Brew this."
- 4.1 David said · Bigger, lower, easy to pull: "“make this bigger and lower to the center of the screen so that its
  interactive and easy to use” The mark spans the phone; a press within 36 px takes the nearest point, and the drag is
  relative." (David · round 4)
- 4.1 How it works · Before you pull: "As roasted: the roaster's shape and recipe. Reset waits, disabled, until
  something changes. What it means, top right, opens the guide to what you're pulling."
- 4.2 How it works · Out for more, in for less: "Hold a point and pull it out for more of that taste, in for less.
  While you hold, its name says the word it gives (Acidity · brighter), and the as-roasted outline stays dashed."
- 4.2 David said · Glass handles: "“make the hit target handles have the glass effects” The five points are Lit glass
  knobs." (David · round 5)
- 4.3 Decision · Tune says it in taste: "The title says the change: “Geisha, a touch brighter and more fragrant”. Under
  it, “Brews at 94° → 95° · 45 s → 50 s”: the settings follow the shape. Save keeps it; Reset returns to the
  roaster's."
- 4.3 How it works · Tuning moves the recipe: "Brighter: hotter and finer. More bitter: a little hotter and finer.
  Fuller: cooler and coarser. Sweeter or more fragrant: a longer bloom."
- 5.1 How it works · The guide: "What the taste means explains the mark in three parts: the shape is its taste (five
  measures, each end in plain words), the colours are what it tastes of (seven families), the depth is its roast."
- 5.1 Decision · Opened two ways: "From Tune's What it means, and from the menu's foot. Back returns to where it was
  opened: Tune, or Home."
- 1.5 Decision · Geisha, the default: "Geisha is light, floral and bright, so its mark is pale lilac and lemon. Gayo is
  the far end: dark, full, bitter, and deep on black. Every screen is checked with both. Its long name still fits
  whole."
- 2.2 How it works · Nine, scrolling: "With all nine yours there's no Had before. The cards run two across and scroll
  under the top row, the title going with them. Gayo, in your order, is the light card further down."
- 3.2 David said · Same-size swatches: "“I like this swatch idea but use same size squares instead of these different
  length rectangles” One square per flavour family, its notes beside it." (David · round 3)
- 3.2 David said · Swatches, not labels: "“Instead of having the text on the visualization, have small colour swatch
  squares at the bottom of the visualization with the label explaining each colour and its meaning”" (David · round 3)
- 3.3 Rule · Lighter steps on black: "Each family has a ramp, pale to deep, and its own lighter steps for black. Navy
  becomes denim, so every tone keeps 3:1 against black. Gayo, the darkest, never vanishes."
- 3.4 How it works · Two notes, one colour: "Fruit and caramel & cocoa sit side by side on the hue wheel, so they blend
  straight, with no white between. Its roaster line is the longest of the nine, and still fits on one line."
- 3.5 Rule · One gradient per coffee: "A coffee's colour is one gradient through its families. Close families blend
  straight; far-apart ones meet through white, so there's never a muddy middle: Kiambu's tea and blackcurrant meet in
  a white ring."
- 4.4 How it works · Each change, said: "Acidity pulled in, body out, bitterness a touch in. The moved points' names
  turn white, and the settings line shows each change, old to new: 87° → 85°, Medium-coarse → Coarse."
- 4.5 Rule · Three lines at most: "The statement keeps to three lines at 40, so it never reaches the mark. Past three
  nudges it says the first two and how many more; the settings line still says each one."
- 5.2 How it works · Rings are the gradient: "The mark is drawn as rings, lightest at the rim, deepest at the core. The
  roast sets how deep the core goes. The depth row draws Gayo at all five roasts; its own, dark, is white."
- C.1 Decision · Judged on every coffee: "The coffee page's drawing and key for all nine coffees, on black: the system
  judged on every coffee, not the one it suits. Same centre, same size, so size means taste."
- C.1 How it works · The shape is its taste: "Five measures, each a point on its own axis: acidity (soft to bright),
  aroma (quiet to fragrant), sweetness (dry to sweet), body (light to full), bitterness (mild to bitter). The further
  out, the more of it."

## Section headers

- 1 · The coffees: "Tap the coffee's name in the sentence: your coffees rise under the sheet, one in focus. Swipe
  through them to the carousel's two cards of its own, Scan a bag and All coffees."
- 2 · Your coffees: "The home of your coffees, from the menu or the carousel's last card: yours, then the ones you've
  had before. Its one action adds a bag."
- 3 · A coffee: "Its page: the Contour on five named axes, a key in same-size squares, what it brews at and its taste.
  Tune it or brew it."
- 4 · Tune the taste: "Pull a point out for more of that taste, in for less. The title says the change; the brew
  settings follow in one quiet line. Save keeps it."
- 5 · What the taste means: "The guide to the mark: shape, colours, depth. From Tune and the menu's foot."
- States · …: one line each ("The carousel with Gayo, the darkest roast, among your coffees", "Every coffee yours",
  "Four more coffees, from a light anaerobic to a dark roast", "A dark roast and every measure nudged", "The guide
  from a dark roast").
- Close-ups · The nine coffees: "The coffee page's drawing and key, for all nine coffees at once."

## Built in phase 1 (ids)

Sections: About this flow 2788:3555 · 1 · The coffees 2788:3586 · 2 · Your coffees 2788:3654 · 3 · A coffee 2788:3681 ·
4 · Tune the taste 2788:3703 · 5 · What the taste means 2788:3751 · States · The coffees 2788:4367 · States · Your
coffees 2788:4382 · States · A coffee 2788:4397 · States · Tune the taste 2788:4450 · States · What the taste means
2788:4476 · Close-ups · The nine coffees 2788:4491. (Parts · Coffees comes in phase 2, under the close-ups, y ≈ 6872.)

Phones (empty, placeholder on): 1.1 2788:3592 · 1.2 2788:3615 · 1.3 2788:3629 · 1.4 2788:3645 · 2.1 2788:3658 ·
3.1 2788:3687 · 4.1 2788:3709 · 4.2 2788:3723 · 4.3 2788:3737 · 5.1 2788:3755 · 1.5 2788:4373 · 2.2 2788:4388 ·
3.2 2788:4403 · 3.3 2788:4419 · 3.4 2788:4430 · 3.5 2788:4441 · 4.4 2788:4456 · 4.5 2788:4467 · 5.2 2788:4482 ·
C.1 2788:4495 (1270 × 1252, no radius).

Exit pills (Arrow label instances, placed; arrows to them in phase 2): Back → 05 Make me… 2788:3593 · Choose → 05 Make
me… 2788:3595 · Scan a bag → 10 A new bag 2788:3630 · Back → 04 Home 2788:3659 · Scan a new bag → 10 A new bag
2788:3661 · Brew this → 05 Make me… 2788:3688 (in the band under the phones, right of 3.1).
