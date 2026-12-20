# Plan: page `↳ Ondo · 06 Brewing` (2779:2142), flow `brew`, Flow 04 of 10

Sources: `story.md` (brew, page 06; open questions), `navmap.md` (Brewing, the menu, journeys 2 and 12),
`dump/brew/*`, `shots/board-r5-brew/*`, `coffee-app/src/round5/brewing/` (Screen.tsx, Ruler.tsx, Bottoms.tsx,
stages.ts, Sheet.tsx, index.tsx, NOTES.md), BRIEF-6/7/8, the Ondo memory file, his votes (r4-brew: Ruler yes, Rings
forming no).

Navigation (navmap): Home's Brew → `brewing`, which runs its stages by itself → `done` (auto, 12 s in the prototype).
While it brews: [Menu] → `menu` (page 04; the brew keeps running under it); Stop → `sentence`, which is Home's screen
(page 04). Done: Rate → `rate` (page 07); Done → `home` (page 04); [Menu] → `menu`.

Layout calls: the main row is the drip brew and its Ready (the real journey, navmap journey 2); every other order is
a state of the same two screens, grouped by drink in a second row (story's steps 2–4 and its two Ready states), so
each state section reads as its own little sequence (Steamed milk: heating → steaming → ready).

## Page header (0, 0)

- Eyebrow `Ondo · Flow 04 of 10` · Title `Brewing`
- Lede (story's purpose): "While it brews, the phone shows what the machine is doing. The sheet closes in on the
  machine's display, where the coffee's mark fills ring by ring. Below: the stage in big words, the time left, one
  line on what's happening, and a ruler of the stages in the coffee's colours. Then Ready to pour."

## About this flow (section at 0, header bottom + 64; notes in a row at local 80, 80; 320 wide, 24 apart)

1. How it works · **Brew, then watch it** · "Brew on Home starts it. The stages run by themselves, each saying what
   the machine is doing and the time left. Stop goes back to the sentence. When it's done, Rate goes on to the taste
   check and Done goes Home."
2. Decision · **Stages per drink** · "Drip has five. Espresso has three. An americano adds Topping up. Cappuccino and
   latte add Steaming. Steamed milk is Heating and Steaming. Each line says the real amount and temperature."
3. Decision · **You can leave** · "The menu button stays at the top left, and the brew keeps running under the menu.
   The one action is Stop, a dark key: the brew is the point, stopping the exception."
4. Decision · **One tracker: the Ruler** · "His round-4 vote. The whole brew as short lines grouped by stage, each
   named under it, lit in the coffee's gradient up to a still white pin. Rings forming was voted out; in round 3, Fill
   was “not clear enough”."
5. David said · **Say what it's doing** · "“it could show what the machine is doing like, grinding, percolating, etc
   along with a timer. The progress tracker at the bottom also could be improved more by making it a bit bigger and
   more visually interesting”" · `David · round 3`
6. David said · **No controls while brewing** · "“In the brewing screens, the controls don't need to be present.” The
   circles go: nothing can be changed mid-brew." · `David · round 4`
7. David said · **Closer on the machine** · "“keep these screens with the machine more zoomed in” The display keeps
   one size and place through every stage and every order: the machine never moves." · `David · round 4`

## Row 1, the main flow (y = max(900, About bottom + 160))

Sections 160 apart; sectionHeader at (80, 80); labels y 240; phones y 320 (402 × 874, black, radius 24, clip,
`placeholder` while empty); notes from y 1242 (320 + 874 + 48), 402 wide, 16 apart. Phones 200 apart.

### 1 · Drip coffee (x 0) — 5 phones; the right padding holds two exit pills (120 px right of 1.5)

Header: "1 · Drip coffee" / "2 cups of Geisha, stage by stage: heating, grinding, blooming, pouring, drawdown. The
display fills the Contour as the ruler fills under it."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 1.1 | `1.1  Heating` | `brewing · 500 ml of water to 94°, 2:06 left` | `brewing · Drip · Heating` | brewing--drip-heating |
| 1.2 | `1.2  Grinding` | `brewing · 30 g of Geisha, medium-fine, 1:48 left` | `brewing · Drip · Grinding` | brewing--drip-grinding |
| 1.3 | `1.3  Blooming` | `brewing · a little water first, 1:30 left` | `brewing · Drip · Blooming` | brewing--drip-blooming |
| 1.4 | `1.4  Pouring` | `brewing · 500 ml in slow circles, 0:52 left` | `brewing · Drip · Pouring` | brewing--drip-pouring |
| 1.5 | `1.5  Drawdown` | `brewing · the last of it dripping through, 0:13 left` | `brewing · Drip · Drawdown` | brewing--drip-drawdown |

Notes:
- 1.1 How it works · **The display draws the rim** · "The machine's own screen: the drink and the time left at the
  top, the stage and the coffee at the foot. Its Contour has 12 rings: the rim the moment it starts, one more each
  eleventh of the brew, the core only when it's ready."
- 1.1 Decision · **What it's doing, at 40** · "The statement is the stage and the time left on the whole brew, Inter
  Medium 40 with tabular figures. Under it, what that means in the order's own numbers: “500 ml of water to 94°”."
- 1.1 Open question · **The sheet's jump** · "Going from the sentence to brewing, the sheet's height jumps instead of
  easing between the two."
- 1.2 How it works · **The ruler, stage by stage** · "Each stage is a row of 3 px lines, 8 px from the next stage,
  named under its first line. Lines passed take the coffee's gradient where they stand; the rest are white at 20 %.
  The white pin is now."
- 1.2 David said · **Rings plus steps** · "“I like the showing of the process but lets combine this with the other
  variant” He meant the rings: the display's rings fill as the stage ruler fills." · `David · round 3`
- 1.3 Rule · **Short stages keep their names** · "A stage gets at least its name's width on the ruler, and the rest
  of the 370 is shared by time. So grinding, a tenth of the brew, is never narrower than its word."
- 1.4 How it works · **Rings in the coffee's colours** · "Each ring is a step of the coffee's one gradient: Geisha
  runs lemon at the rim through lilac to raspberry at the core. Each new ring grows out of the centre to its place."
- 1.4 Open question · **A sharper photo** · "The machine photo is 1024 px and goes soft when closed in on the display.
  A 2048 px photo would fix it."
- 1.5 How it works · **Stop, at any stage** · "Stop stops the machine and goes back to Home's sentence, the order as
  it was, ready to brew again. It sits in the bar's place on every brewing screen."
- 1.5 Decision · **The core waits for Ready** · "The deepest ring, the core, is only drawn when it's ready, so the mark
  completes the moment you can pour."
- 1.5 Open question · **Should Home show a brew?** · "Leaving a brew for a menu page stops its progress in the
  prototype, and Home doesn't show that a brew is on. Should Home show a running brew?"

Arrows (phase 2):
- 1.1 → 1.2 → 1.3 → 1.4 → 1.5: grey dashed, out of each phone's right edge level with the statement (y 630), labels
  "When it's hot", "When it's ground", "After the bloom", "When it's poured".
- 1.5 → 2.1: grey dashed "When it's done", from 1.5's right edge at the statement into 2.1's left edge.
- 1.5 [Menu] → pill `→ 04 Home & the menu`, 120 px right of 1.5, level with the button (y 82): blue "Tap the menu".
- 1.5 Stop → pill `→ 04 Home & the menu`, 120 px right of 1.5, level with Stop (y 825): blue "Tap Stop".

Prototype: each brewing phone → the next as an After-delay smart animate (it happens by itself), 1.5 → 2.1. No
cross-page links (Figma prototypes can't jump pages).

### 2 · Ready to pour (x = 1's right + 160) — 1 phone + two exit pills

Header: "2 · Ready to pour" / "It's made: Stop gives way to Rate | Done. Rate goes on to the taste check, Done goes
Home."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 2.1 | `2.1  Ready to pour` | `done · 2 cups of Geisha, ready to pour` | `done · Drip · Ready` | brewing--done |

Notes (from y 1290: the Rate arrow runs under the phone):
- Decision · **Done is the main action** · "Done goes Home and takes the bar; Rate is a key beside it and opens the
  taste check. Ready keeps the ruler, every line lit, no pin, and says how it was made: 94°, medium-fine."
- David said · **Rate is secondary** · "“make rate a secondary button and make primary button done” And on the Done
  at the end of the line: “remove this done button from everywhere”" · `David · round 5`
- How it works · **The sentence returns** · "“2 cups of Geisha / ready to pour”, his words: the count and the coffee
  white, “of” dim. It's set at 34 here: his 40, stepped down only when the words wouldn't fit above the bar."

Arrows (phase 2):
- Done → pill `→ 04 Home & the menu`, right edge level with the bar (y 825): blue "Tap Done".
- Rate → out of the phone's bottom under Rate, along the gap under the phone, to pill `→ 07 Taste check` 120 px right
  of the phone (y ≈ phone bottom + 36): blue "Tap Rate".

## Row 2, states (y = row 1 bottom + 160). Every phone tagged `State` at its title's right end.

### 3 · Espresso drinks (x 0) — 3 phones

Header: "3 · Espresso drinks" / "States: the same screen for a latte and an espresso. The stages and their share of
the time are the drink's own."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 3.1 | `3.1  A latte, extracting` | `brewing · 1 shot at 9 bar, 92°, 0:47 left` | `brewing · Latte · Extracting` | brewing--latte-extracting |
| 3.2 | `3.2  A latte, steaming` | `brewing · 200 ml of milk to 65°, 0:14 left` | `brewing · Latte · Steaming` | brewing--latte-steaming |
| 3.3 | `3.3  An espresso, pre-infusing` | `brewing · wetting the coffee at low pressure, 0:51 left` | `brewing · Espresso · Pre-infusing` | brewing--espresso-pre |

Notes:
- 3.1 How it works · **Each drink has its own stages** · "A latte grinds, pre-infuses, extracts and steams; an
  espresso stops after extracting. The statement, the ruler's groups and the display's foot all follow the drink's own
  stages."
- 3.2 How it works · **Steaming is half a latte** · "Each stage's width on the ruler is its share of the time:
  steaming the milk is half a latte, so it's the widest group, and the rings keep forming through it."
- 3.3 How it works · **Fewer stages, wider groups** · "An espresso has three stages. The ruler always spans the full
  370, so each group is wider than a latte's."

Arrow: 3.1 → 3.2 grey dashed "When the shot's pulled".

### 4 · Steamed milk (x = 3's right + 160) — 3 phones

Header: "4 · Steamed milk" / "States: no coffee, so no Contour and no colour. The display shows the time big, then
Ready."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 4.1 | `4.1  Steamed milk, heating` | `brewing · 200 ml of milk to 65°, 0:51 left` | `brewing · Milk · Heating` | brewing--milk-heating |
| 4.2 | `4.2  Steamed milk, steaming` | `brewing · frothing it to a fine foam, 0:16 left` | `brewing · Milk · Steaming` | brewing--milk-steaming |
| 4.3 | `4.3  Steamed milk ready` | `done · 1 steamed milk, steamed to 65°` | `done · Milk · Ready` | brewing--done-milk |

Notes:
- 4.1 Decision · **No coffee, no mark** · "Steamed milk has no coffee, so the display shows no Contour and no colour:
  the time left, big, with “1 cup” under the drink. The ruler's lit lines are white at 72 %, never a hue."
- 4.2 How it works · **Two stages** · "Heating takes 55 % of the time and steaming 45 %, so the ruler is two long
  groups."
- 4.3 How it works · **Ready, where the time was** · "The display says Ready, big, and “To pour” at its foot. The
  sentence is “1 steamed milk / ready to pour”: no “of”, there's no coffee to name."

Arrows: 4.1 → 4.2 grey dashed "When it's hot"; 4.2 → 4.3 grey dashed "When it's done".

### 5 · Extremes (x = 4's right + 160) — 4 phones

Header: "5 · Extremes" / "States: the longest order, 8 cups of Pink Bourbon, and the darkest roast, Gayo, as a drip
and as lattes."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 5.1 | `5.1  8 cups of Pink Bourbon` | `brewing · 2 l over the grounds, 3:12 left` | `brewing · Drip · 8 cups · Pouring` | brewing--pink-8 |
| 5.2 | `5.2  8 cups ready` | `done · 8 cups of Pink Bourbon, made at 93°` | `done · Drip · 8 cups · Ready` | brewing--done-pink-8 |
| 5.3 | `5.3  Gayo, a dark roast` | `brewing · Gayo Wet-Hulled, drawdown, 0:11 left` | `brewing · Drip · Gayo · Drawdown` | brewing--gayo |
| 5.4 | `5.4  2 lattes with Gayo` | `brewing · 400 ml of milk to 65°, 0:31 left` | `brewing · Latte · Gayo · Steaming` | brewing--gayo-latte |

Notes:
- 5.1 How it works · **The longest brew** · "8 cups: the volumes switch to litres (“2 l”) and the time left is 3:12, in
  the same tabular figures, so the statement never reflows."
- 5.2 Rule · **Names never break** · "The longest order still sets in two lines at 34. A count or a coffee's name never
  breaks across lines: “8 cups of Pink Bourbon / ready to pour”."
- 5.3 Decision · **Dark roasts stay visible** · "Gayo is the darkest coffee, wine to denim. On black the palette takes
  its lighter steps, so every ring and line keeps 3:1 against the display and the phone."
- 5.4 How it works · **Two lattes, double the milk** · "The detail line uses the order's numbers (400 ml for two); the
  stages and their shares stay the latte's."

Arrow: 5.1 → 5.2 grey dashed "When it's done".

## Row 3, close-ups (y = row 2 bottom + 160)

### 6 · On the machine (x 0) — 1 frame, 1792 × 382 (#F2F2F2 `color/sheet/ground`, radius 24, clip)

Header: "6 · On the machine" / "Close-up: the machine's own display through one brew of 2 cups of Geisha, from
scheduled to ready."

| # | Label | Detail | Frame name | Dump |
|---|---|---|---|---|
| 6.1 | `6.1  On the machine, step by step` | `display-rings · the display at each stage of one brew` | `display-rings · Step by step` | display-rings |

Notes (a row under the strip, 320 wide, 24 apart):
- How it works · **Ring by ring, rim to core** · "Seven moments of one brew. Scheduled shows only the Contour's outline
  and when it starts; each stage adds rings from the rim in; Ready completes the core: 12 rings, one more each eleventh
  of the brew."
- Decision · **The machine's own screen** · "It repeats the stage and the time under the sheet, because it's what the
  machine itself shows, in its own grid: a 12 inset, the drink at the top, the figure in the middle, a quiet foot."
- Rule · **Built as layers** · "Each display is a black frame (corner 2, clip) laid over the machine photo: the words
  are Inter Medium text, the rings vector shapes from the coffee's Contour. Never an image."

## Parts · brew (phase 2, at the bottom)

Components for the brewing tracker (the Ruler, by stage) and the machine's Display (Rings / Milk / Ready), listed in
`registry-parts-brew.json`.

## Built in phase 1 (ids)

Page coordinates: header (0, 0) 1400 × 246; About (0, 310) 2544 × 378; row 1 at y 900 (1928 tall); row 2 at y 2988
(1496 tall); row 3 at y 4644 (1044 tall).

| Section | id | box |
|---|---|---|
| Page header | 2788:3122 | 0, 0 |
| About this flow | 2788:3126 | 0, 310, 2544 × 378 |
| 1 · Drip coffee | 2788:3162 | 0, 900, 3273 × 1928 |
| 2 · Ready to pour | 2788:3241 | 3433, 900, 1060 × 1928 |
| 3 · Espresso drinks | 2788:3769 | 0, 2988, 1766 × 1496 |
| 4 · Steamed milk | 2788:3806 | 1926, 2988, 1766 × 1496 |
| 5 · Extremes | 2788:3843 | 3852, 2988, 2368 × 1496 |
| 6 · On the machine | 2788:3891 | 0, 4644, 1952 × 1044 |

Phones (placeholder on): 1.1 2788:3169 · 1.2 2788:3188 · 1.3 2788:3202 · 1.4 2788:3211 · 1.5 2788:3225 ·
2.1 2788:3248 · 3.1 2788:3778 · 3.2 2788:3789 · 3.3 2788:3800 · 4.1 2788:3815 · 4.2 2788:3826 · 4.3 2788:3837 ·
5.1 2788:3852 · 5.2 2788:3863 · 5.3 2788:3874 · 5.4 2788:3885 · 6.1 2788:3898 (1792 × 382).

## Built in phase 2 (ids)

Parts · brew section 2792:10057 (0, 5848): Display/Brewing 2792:11058, Display/Milk 2792:11079, Display/Contour set
2792:10121, Brew ruler/Line set 2792:11088, Brew ruler/Pin 2792:11089 (registry-parts-brew.json). All 16 phones and
the 6.1 strip are built (placeholder off). Arrows: 9 automatic (grey dashed) + 4 exits with pills; prototype:
after-delay smart-animate chains 1.1→…→2.1, 3.1→3.2, 4.1→4.2→4.3, 5.1→5.2; flow starts Brewing (1.1), a latte (3.1),
steamed milk (4.1), 8 cups (5.1).
