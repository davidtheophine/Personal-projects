# Plan: first-run (page `↳ Ondo · 03 First run`, 2779:2139), flow 1 of 10

Sources read: `dump/first-run/*.txt` (10 frames), `shots/board-r5-first-run/*` (every PNG + row), `dump/index.json`,
`coffee-app/src/round5/pairing/{index.tsx,Gauge.tsx,NOTES.md}`, `src/round5/ideas/first-run/NOTES.md`,
`src/round4/ideas/first-run/NOTES.md`, `BRIEF-8.md`, `BRIEF-6.md`, `data/comments.json` + `data/votes.json` (read only),
the memory file. `story.md` / `navmap.md` don't exist yet.

What the flow is: pair-hello → pair-near → (card rises) pair-found → Connect → pair-connected (connecting, then
connected) → setup-fill (water step, then beans step, read on the gauge as you pour) → setup-coffee → Home (page 04).
One design only (his round-4 vote: A card rises yes; Machine speaks, Same shape on both no), so there are **no variant
rows, no states row and no close-ups**: every frame is a moment of the one run-through, in the main row. Only a
`Parts · first-run` row (phase 2).

## Page layout (page coordinates)

| Block | x | y | w | notes |
|---|---|---|---|---|
| Page header | 0 | 0 | 1400 | eyebrow "Ondo · Flow 1 of 10", title "First run" |
| Section `About this flow` | 0 | 276 | 2200 | 6 notes at (80 + 344·i, 80), 320 wide; height = tallest note + 160 |
| `1 · Hello` | 0 | 900 | 562 | 1 phone |
| `2 · Bring it close` | 722 | 900 | 1164 | 2 phones |
| `3 · Connected` | 2046 | 900 | 1164 | 2 phones |
| `4 · Fill it` | 3370 | 900 | 2368 | 4 phones |
| `5 · First coffee` | 5898 | 900 | 1000 | 1 phone + 3 exit pills (room for 120–240 px to the right) |
| `Parts · first-run` (phase 2) | 0 | main row bottom + 160 | fits | the gauge + the pair card |

Inside each main section: `sectionHeader` at (80, 80), w = content width (min(900, w − 160)); screen label at y 240;
phone at y 320 (402 × 874); notes at y 1242, 402 wide, 16 apart. Phones 200 apart: phone i at x = 80 + 602·i.
Section height = lowest note + 80. A tag (Pick) sits above its label at y 200.

## Built in phase 1 (ids)

Page header `2787:2136` (212 tall). `About this flow` `2787:2140` (6 notes). Main row, y 900, all 2054 tall:
`1 · Hello` `2787:2171` · `2 · Bring it close` `2787:2189` · `3 · Connected` `2787:2233` · `4 · Fill it` `2787:2263` ·
`5 · First coffee` `2787:2328`. Empty phones (placeholder on): 1.1 `2787:2178`, 2.1 `2787:2196`, 2.2 `2787:2210`
(Pick tag `2787:2211`), 3.1 `2787:2240`, 3.2 `2787:2254`, 4.1 `2787:2270`, 4.2 `2787:2289`, 4.3 `2787:2303`,
4.4 `2787:2317`, 5.1 `2787:2335`. Section headers and screen labels are set to hug their height (the components are
fixed at 60 / 40 and their text is 70 / 46 tall).

## Sections and screens

Section headers (title / description):
1. `1 · Hello`: "Say hello: plug it in and keep the phone close."
2. `2 · Bring it close`: "Hold the phone near and a card rises with the machine on it."
3. `3 · Connected`: "Connect, a few seconds, then it says so."
4. `4 · Fill it`: "Water, then beans, read on the machine's own gauge as you pour."
5. `5 · First coffee`: "Scan its bag, pick one, or later. Then Home."

| Label | Frame name | Dump | Detail line |
|---|---|---|---|
| 1.1  Hello | `pair-hello · Hello` | pairing--pair-hello | pair-hello · the first screen: plug it in, start |
| 2.1  Hold your phone near | `pair-near · Searching` | pairing--pair-near | pair-near · looking for the machine nearby |
| 2.2  A card rises | `pair-found · Card up` | pairing--pair-found | pair-found · the phone found Ondo: Connect |
| 3.1  Connecting | `pair-connected · Connecting` | pairing--pair-connecting | pair-connected · connecting, a few seconds |
| 3.2  Connected | `pair-connected · Connected` | pairing--pair-connected | pair-connected · paired; next, fill it |
| 4.1  Fill the tank | `setup-fill · Water, empty` | pairing--setup-fill-empty | setup-fill · water step, the tank at 0 cups |
| 4.2  Water coming up | `setup-fill · Water, 5 cups` | pairing--setup-fill-water | setup-fill · water step, 5 cups as you pour |
| 4.3  Fill the hopper | `setup-fill · Beans, 12 cups` | pairing--setup-fill-beans | setup-fill · beans step, 12 cups as you pour |
| 4.4  The hopper is full | `setup-fill · Beans, full` | pairing--setup-fill | setup-fill · beans full at 20 cups: ready |
| 5.1  Your first coffee | `setup-coffee · First coffee` | pairing--setup-coffee | setup-coffee · scan its bag, pick one, or later |

Tags: `Pick` on 2.2 (his round-4 vote "A card rises"). No State / Variant tags (every frame is a step of the main flow).

## Arrows

Blue solid = you do it; grey dashed (8A8A8A) = it happens by itself, or back. Straight, level with the tapped element,
from the phone's edge (`exit:`) into the next phone's left edge at the same height. Across sections the arrow lives on
the page.

| # | From (element, phone) | To | Label | Style |
|---|---|---|---|---|
| A1 | Primary · Start, 1.1 | 2.1 | Tap Start | solid |
| A2 | 2.1 (mid height) | 2.2 | When it finds Ondo | dashed |
| A3 | Primary · Connect (card bar), 2.2 | 3.1 | Tap Connect | solid |
| A4 | 3.1 (mid height) | 3.2 | When it connects | dashed |
| A5 | Primary · Next, 3.2 | 4.1 | Tap Next | solid |
| A6 | 4.1 (gauge height) | 4.2 | As you pour | dashed |
| A7 | Primary · Done, 4.2 | 4.3 | Tap Done | solid |
| A8 | Key · Back, 4.3 (left edge) | 4.2 (right edge) | Back to the water | dashed |
| A9 | 4.3 (gauge height) | 4.4 | As you pour | dashed |
| A10 | Primary · Done, 4.4 | 5.1 | Tap Done | solid |
| A11 | Lead pill · Later, 5.1 | pill "→ 04 Home & the menu" | Tap Later | solid |
| A12 | Primary · Scan your bag, 5.1 | pill "→ 10 A new bag" | Tap Scan your bag | solid |
| A13 | Key · Pick one, 5.1 (upper half of the bar) | pill "→ 09 Coffees" (above A12's) | Tap Pick one | solid |

Exit pills (`Arrow label` instances) to the right of 5.1, 120 px from the phone if the gesture label fits, else
240: "→ 04 Home & the menu" level with Later (phone y 82), "→ 09 Coffees" ~90 px above the bar, "→ 10 A new bag"
level with the bar (phone y 825).

Not drawn (prototype links only, the notes say it): 2.1 back → 1.1; 2.2 Not now and the scrim → 1.1; Later (fill
steps) → 5.1; 4.4 back → 4.2.

## Prototype

`link()` (ON_CLICK): 1.1 Start → 2.1; 2.1 Back → 1.1; 2.2 Connect → 3.1, Not now → 1.1, Scrim → 1.1; 3.2 Next → 4.1;
4.1 Later → 5.1; 4.2 Done → 4.3, Later → 5.1; 4.3 Back → 4.2, Done → 5.1, Later → 5.1; 4.4 Done → 5.1, Later → 5.1,
Back → 4.2. Timed (AFTER_TIMEOUT on the frame, as the live prototype): 2.1 → 2.2 after 2.8 s; 3.1 → 3.2 after 1.8 s;
4.1 → 4.2 after 3 s; 4.3 → 4.4 after 2 s. The exits to 04 / 09 / 10 can't link across pages (the pills say where).
`flowStartingPoints = [{ nodeId: 1.1, name: "First run" }]`.

## Sticky notes

### About this flow (row, 320 wide)
1. **How it works · Pair, fill, first coffee**: "First run sets up a new Ondo in three moves. Bring the phone close
   and a card offers to connect. Fill the tank and the hopper while Ondo reads the levels. Then add the first coffee.
   The last step leads to Home."
2. **Decision · A card rises**: "Pairing works like AirPods or Apple Home: hold the phone near and a pale card rises
   with the machine on it, its name and Connect. One question on one object, instead of a form." Source: "David's
   pick · round 4"
3. **Decision · No rooms, no location**: "Round 4 asked which room the machine is in. That step is gone: found,
   Connect, connected. No room picker, no room words, no room on the machine's display, here or anywhere in the app."
4. **Decision · No warning while filling**: "Elsewhere a soft yellow line says what blocks the main action. In the
   first run it would only nag, so Done waits for the level and the sentence says what to pour."
5. **David said · Location**: "I don't want to do this step of configuring location anywhere on this app." Source:
   "David · round 5"
6. **David said · The warning**: "we don't need this warning in these initial screens" Source: "David · round 5"

### Per screen (402 wide, under the phone)
- **1.1** How it works · Hello: "The first screen after install. The pale sheet holds the machine photo; the sentence
  says what's happening, the machine's name in white. Start begins the search." / Decision · One sheet for the whole
  run: "Every first-run screen draws the same pale sheet and photo; only the words under it change. The sheet stays one
  piece from step to step and springs to fit the words." Source: "Round 5"
- **2.1** How it works · Bring the phone close: "Hold the phone next to the machine. The bar says Looking for Ondo and
  can't be tapped; the back key returns to Hello. After a moment (2.8 s in the prototype) the card rises." / Decision
  · The card rises over this sheet: "Round 4 raised the card over a black page. Now it rises over this same sheet, so
  the searching frame is never an empty black page. The cost: a dimmed second photo behind the card." Source: "Round 5"
- **2.2** Decision · A card rises: "David's pick of round 4's three ideas (Machine speaks and Same shape on both were
  no). The card holds the photo, Ondo, one line and Connect. Not now, or a tap on the dimmed scrim, goes back to Hello."
  Source: "David's vote · round 4" / David said · Connect: "These should be the primary black button and keep the
  gradient stroke" Source: "David · round 4" / Rule · The card's shape: "8 in from the phone's sides and foot. Top
  corners 40, bottom 16, concentric with the phone's 24. Under it a flat black scrim at 64 %: no glow." / Open question
  · Two Ondos in range?: "Same shape on both proved which machine is yours when two are near (an office, a shared
  flat). It was voted down, so the card names the one next to this iPhone."
- **3.1** How it works · Connecting: "Connect leads here. The sentence says Connecting to Ondo and the bar waits,
  disabled. After a few seconds (1.8 s in the prototype) it says it's connected by itself." / David said · Rooms:
  "Let's not do this whole thing of connecting it in different rooms and setting stuff. It just adds complexity and
  makes things harder." Source: "David · round 4"
- **3.2** Decision · Found, Connect, connected: "The room step is gone, so connected comes straight after Connect. It
  says the machine's name in white, then what's next: fill it with water and beans." Source: "Round 5"
- **4.1** How it works · Water first: "A new machine is empty. The sheet reads the tank on the machine's own gauge:
  the supply's name small, the figure big, the arc ruler under it. Done waits until there's water for the order's 2
  cups. Later skips to the first coffee." / Decision · 0 cups, not Empty: "The gauge always shows a value and its unit,
  as the circles on Home do. Empty, the whole arc is faint." / Decision · Done waits, no warning: "Round 5 had a yellow
  "Add water and beans to brew" here; David took it out of the first run. The disabled Done and the sentence carry it."
  Source: "David · round 5"
- **4.2** How it works · Ondo reads the level: "As you pour, the figure counts up and the arc darkens to the level, a
  cup at a time. Full is 8 cups. Done goes on to the beans." / Decision · His Add beans layout: "Round 4 showed 5 cups
  in a circle. David: "I don't like this kind of text heirarchy and layout". The fill now uses the layout he approved on
  Care's Add beans: name small, figure big, shallow arc." Source: "David · round 4"
- **4.3** How it works · Then the beans: "The same gauge for the hopper. Ondo weighs the beans as you pour; up to the
  line is about 20 cups. The back key returns to the water step." / Decision · Two steps, one view: "Water and beans
  are one screen (setup-fill) in two steps, so the sheet, the gauge and the bar stay put and only the supply changes."
- **4.4** How it works · Full: "At the line the sentence says the hopper is full and Ondo is ready for its first
  coffee. Done goes on; Later does too." / Decision · Full, as Care has it: "Full is 8 cups of water and 20 of beans,
  the same as Care's levels, so the first run and Care never disagree (round 4's first run said 14 for beans)."
- **5.1** How it works · The first coffee: "Scan its bag and Ondo sets the recipe itself (10 A new bag). Pick one
  opens the coffees (09 Coffees). Later, at the top right, goes straight to Home (04)." / Decision · One main action:
  "Scan your bag is the one main action; Pick one is a Key beside it, the bar's pattern everywhere. Later is the lead
  pill at the top right, the quiet way out."

## Phones (phase 2), from the dumps

All: 402 × 874 black (`color/ground/black`), radius 24, clip. Status bar instance (dark ink on 1.1, 2.1, 3.x, 4.x,
5.1; light on 2.2). Top sheet (`color/sheet/ground` gradient, radius 24/24/40/40, the dump's inset shadows) at h 595
(1.1, 2.1, 2.2, 5.1), 644 (3.1, 3.2, 4.4), 571 (4.1–4.3). Machine instance at the dump's box (−32,86 467×470;
−32,110 467×470; 26,41 351×353; −21,31 444×446), drinks shown on its display. Sentence 500 40/normal (dim 38 % / white
words), detail 400 17/24 at 56 %, at the dumped y. Bar at 799: Primary (light; disabled = white 8 % with 56 % label),
Key (black ground) beside it. Back key (sheet) at 16,62; Lead pill "Later" at 316,62 on 5.1.
- 2.2: the sheet behind dimmed by a scrim (#000 64 %), then the card (8,414, 386×452, #F2F2F2, radius 40/40/16/16,
  clip) with a Machine 296×298 at (49,−8 in the card), "Ondo" 500 40/48 −0.4 centred, detail 400 17/24 50 % centred,
  and its bar at 799 (Key sheet "Not now" + black Primary "Connect" with the gradient stroke).
- 4.x: the gauge on the sheet (readout: name 400 16/20 50 %, figure 500 56/56 −1.12 tabular, unit 400 21/21 50 %;
  the arc ruler from the dump's SVG at 0,449 402×92 (4.4 at 0,522)).

## Parts · first-run (phase 2)

- `Fill gauge` (component set: Supply = Water | Beans; text props Name / Figure; the arc as an imported SVG per level)
  — or one component per level if the arc can't be a property. Note: "a copy of Settings' ArcGauge: radius 620, span
  300; ticks black / 20 %; numbers 400 13".
- `Pair card` (component: the card with the machine, Ondo, the detail line and its bar). Note: "rises from the foot
  over the dimmed sheet".
- Listed in `registry-parts-first-run.json`.

## Phase 2 progress

- Built: in all 10 phones the top sheet (Ondo/Sheet/Ground + Ondo/Sheet/Edge, radii bound), the Machine (rescaled to
  cover the dump's box: size = max(w, h), centred), back keys (2.1, 2.2, 4.3, 4.4), the Later lead pill (5.1, Kind=Skip,
  70 wide at 316), Words (auto-layout: Sentence in Ondo/Sentence 40 with bound dim/white ranges and the dump's line
  breaks, Detail Ondo/Body 17 at white 56 %, gap space/gap-s, bottom at 762), status bars. 2.2: Scrim + Pair card.
- Parts · first-run `2791:4405` (y 3114): Pair card component `2791:4409` (props Name, Detail).
- Arrows drawn: When it finds Ondo, When it connects, As you pour ×2, Back to the water, Tap Later → exit pill.
  Exit pills (240 right of 5.1): → 04 Home & the menu `2792:3600`, → 09 Coffees `2792:3602`, → 10 A new bag `2792:3604`.
- Prototype: back keys (2.1 → 1.1, 4.3/4.4 → 4.2), scrim → 1.1, timed 2.1→2.2 2.8 s, 3.1→3.2 1.8 s, 4.1→4.2 3.2 s,
  4.3→4.4 1.6 s; flow start = 1.1.
- Notes aligned with story.md: "hierarchy" spelling, the round-4 warning ask, Sonos; open question "Adding from the
  first run" on 5.1.
- Waiting on: Primary, Key, Bar (registry A) for every bar + the card's bar; the level ruler (registry B) for the 4.x
  gauges (the same gauge as Care's, so not built as a first-run part). Then the bar arrows (Tap Start / Connect / Next /
  Done ×2 / Scan your bag / Pick one) and their links.

### Phase 2, after registry A was done

- Bars: DS `Bar` in every phone at 0,799 (Primary / Key + Primary), disabled where the dump has the 8 % fill; the Pair
  card's bar = Bar Ground=Sheet, Key + Primary, resized 386 at card y 385 (Not now | Connect).
- 4.x gauge readouts built (Gauge frame in the sheet, Readout auto-layout: Supply 400 16/20 dim on sheet, Level row gap
  6 baseline: Figure Ondo/Number 56 at a tabular 35 px per digit, right-aligned; Unit 400 21/21). Only the ruler waits.
- Arrows: Tap Start / Connect / Next / Done (page-level, at bar height), Tap Done 4.2 → 4.3, Tap Scan your bag, Tap Pick
  one. Links: Start, Connect, Not now, Next, every Done and Later. Placeholder off on 1.1–3.2 and 5.1.
- Notes pass for the source rule: no prototype timings, no scrim %, no placement numbers; sources are person + round.
- DS issue reported: Primary Ground=Black State=Disabled label is color/ink/on-black (white 100 %); the app draws
  white 56 %. Affects 2.1, 2.2 (under the card), 3.1, 4.1.

### Done (final)

- 4.x: Level readout (Size=Gauge) at sheet 0,363 (4.4: 0,436) and Fill gauge (Water 0 / Water 5 / Beans 12 / Beans 20)
  86 below it, in each phone's `Gauge` frame; my hand-built readouts removed. Detail lines bound to
  color/ink/detail-on-black (now white 56 %). Placeholder off everywhere. Parts section trimmed to 546.
- Checks: tree read-back clean (no generic names, Inter / SF Pro only, no image fills but the photo, nothing hidden,
  no overlaps, nothing outside its section, no arrow or label on a phone); 13 arrows, 19 reactions, flow start 1.1.
