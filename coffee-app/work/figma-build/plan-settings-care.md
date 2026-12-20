# Plan: ↳ Ondo · 11 Settings & care (page 2779:2147), flow 9 of 10

Two flows on one page: `settings` (1 frame) and `care` (17 frames). Sources: `dump/settings/*`, `dump/care/*`,
`shots/board-r5-{settings,care}/*`, `story.md` (settings, care), `navmap.md` (Settings, Care, journeys 7–9),
`coffee-app/src/round5/settings/{onSheet.tsx,shared.tsx,overApp.tsx,NOTES.md}`, `data/comments.json`, the Ondo memory
file (his round-5 Care comment).

## Page

- Page header (0, 0): eyebrow "Ondo · Flow 09 of 10", title "Settings & care", lede: "Two pages from the menu.
  Settings is a sheet over the app with the machine's name and a few switches. Care is the machine's page for its
  water, beans and descaling: it says how Ondo is in one big statement and offers the most urgent fix."
- Section `About this flow` at (0, header bottom + 64), notes 320 wide, 24 apart, at (80, 80) inside, padded 80.
- Row 1, main flow (y = max(900, About bottom + 160)): `1 · Settings`, `2 · Care`, `3 · Add water`, `4 · Add beans`,
  `5 · Descale`, `6 · Descaling`, `7 · Descaled`, 160 apart. Numbered across both flows so a label is never ambiguous.
- Row 2, states (row 1 bottom + 160): `States · Care` (x of 2), `States · Descale` (ends 160 left of 6, so 5.3 sits
  under 5.1), `States · Descaling` (x of 6).
- No variants (one design, from his round-4 votes), no close-ups. Row 3 (phase 2): `Parts · Settings & care` (the arc
  ruler, the stage line, the Off | On switch if the DS lacks one).

Inside a section: header (80, 80), 402 wide on one-phone sections and on States · Care (vertical arrows run in its
gaps); tag at y 208; label y 240; phone y 320; notes from y 1242, 16 apart, 402 wide. Phones 200 apart; exit pills at
phone right + 120.

## Screens

| # | Label | Detail | Frame name | Dump | Tag |
|---|---|---|---|---|---|
| 1.1 | Settings | settings · a sheet over the app: the name, four switches, forget it | settings · Sheet over the app | settings--settings | |
| 2.1 | All it needs | care · water, beans and descale, nothing to do | care · All it needs | settings--care | |
| 3.1 | Water for 1 cup | care-water · the level over the arc ruler | care-water · 1 cup | settings--care-water-1 | |
| 3.2 | Coming up: 5 cups | care-water · it climbs as you pour | care-water · 5 cups | settings--care-water-5 | |
| 3.3 | Full | care-water · The tank is full | care-water · Full | settings--care-water-8 | |
| 4.1 | Beans for 1 cup | care-beans · the hopper's level over the ruler | care-beans · 1 cup | settings--care-beans-1 | |
| 4.2 | Coming up: 12 cups | care-beans · weighed as you pour | care-beans · 12 cups | settings--care-beans-12 | |
| 4.3 | Full | care-beans · The hopper is full | care-beans · Full | settings--care-beans-20 | |
| 5.1 | Time to descale | descale · due now: why, how long, what you need | descale · Due now | settings--descale | |
| 6.1 | Rinsing | descale-run · just started, 19:12 left | descale-run · Rinsing | settings--descale-run | |
| 7.1 | Descaled and rinsed | descale-done · the display says Ready | descale-done · Descaled | settings--descale-done | |
| 2.2 | Low on water: can't brew | care · the water circle inverts, the warning leads | care · Low on water | settings--care-water-low | State |
| 2.3 | Descale due | care · Due inverts the descale circle | care · Descale due | settings--care-due | State |
| 2.4 | Low on water, descale due | care · two needs, the one that blocks first | care · Low on water, descale due | settings--care-both | State |
| 5.2 | The tank is low | descale · due, but fill the tank first | descale · Tank low | settings--descale-low | State |
| 5.3 | Not due yet | descale · opened early, due in 12 brews | descale · Not due yet | settings--descale-soon | State |
| 6.2 | Descaling, halfway | descale-run · 11:00 left | descale-run · Descaling | settings--descale-run-45 | State |
| 6.3 | Rinsing again | descale-run · two minutes left | descale-run · Rinsing again | settings--descale-run-90 | State |

Calls: Add water 5 and Full stay main-flow steps (the pour, as story.md lists them); the run's 45 % and 90 % are
states (story.md tags them). Care's main screen is All it needs, the page at rest; its other states sit under it.

## Arrows (phase 2) and exit pills (placed in phase 1)

Phone-local heights: back key 82, Care circles 546 (care) / 556 (low), Forget this machine 566, bar 825.

| From | To | Label | Style |
|---|---|---|---|
| 1.1 Forget this machine (566) | pill "Forget, twice → 03 First run" | | solid |
| 1.1 Done (825) | pill "Done → 04 Home" | | solid |
| 2.1 Done (825) | pill "Done → 04 Home" | | solid |
| 2.1 Water circle (546) | 3.1 left (546), straight | Tap Water | solid |
| 2.1 Beans circle (470, right edge) | 4.1 left (470): up the 2/3 gap, along the band above row 1, down the 3/4 gap | Tap Beans | solid |
| 3.1 → 3.2 → 3.3 (437) | | As you pour | dashed grey |
| 4.1 → 4.2 → 4.3 (437) | | As you pour | dashed grey |
| 5.1 Start (825) | 6.1 left (825), straight | Tap Start | solid |
| 6.1 right (437) | 7.1 left (437), straight | After about 20 minutes | dashed grey |
| 2.2 Fill the tank (825) | 3.1 left (700): out the 2.2/2.3 gap, along the band between the rows, up the 2/3 gap | Tap Fill the tank | solid |
| 2.3 Descale (825) | 5.1 left (600): out the 2.3/2.4 gap, along the band between the rows, up the 4/5 gap | Tap Descale | solid |

Prototype links (all real taps): 1.1 Done → back; 2.1 circles → 3.1 / 4.1 / 5.3, Done → back; 2.2 Fill the tank and
water circle → 3.1; 2.3 Descale and Due circle → 5.1; 2.4 Fill the tank → 3.1, Due → 5.2; 3.x / 4.x Later and Done →
2.1; 3.1 → 3.2 → 3.3 and 4.1 → 4.2 → 4.3 after a delay; 5.1 Start → 6.1, Later → 2.3; 5.2 Fill the tank → 3.1; 5.3
Start → 6.1; 6.1 → 6.2 → 6.3 → 7.1 after delays, Stop → 5.1; 7.1 Done → 2.1; back keys → the page they came from.
Flow starts: 1.1 "Settings", 2.1 "Care".

## Sticky notes

About this flow:
- [How it works] **Settings and Care.** Both open from the menu. Settings is a sheet over the app: the machine's name,
  four switches, Forget this machine. Care shows the machine with its water, beans and descale circles, says how it is
  in one statement, and offers the fix.
- [Decision] **A sheet over the app.** His round-4 vote. The app stays behind a scrim, so you never feel you've left
  it. Tap the scrim to close. Said in words and The machine page were voted out.
- [David said] **Big statements.** "very little text… too much space", and "the headers need to be bigger to match the
  aesthetic …of the rest of the pages". Care leads with one line at the statement size. (David · round 5)
- [Decision] **The urgent fix is the button.** The bar's main action is the most urgent need: Fill the tank, Add beans
  or Descale. Done when all is well, which goes back Home.
- [Decision] **Watch it fill.** Add water and Add beans show the level rising live as you pour, in cups. Add water now
  copies Add beans exactly: all three round-4 Add water ideas were voted out.
- [David said] **No location, anywhere.** "I don't want to do this step of configuring location anywhere on this
  app." No room row, no room picker: the machine is just Ondo. (David · round 5)

Per screen:
- 1.1 [David said] **Switches on the sheet.** "have some toggle controls on this sheet". Each is Off | On, the same
  control as Your brews' routines. (David · round 4)
- 1.1 [David said] **Forget is red.** "make this a destructive action so this needs to be red". It's the only red in the
  app (#F47B74), and it asks twice: "Tap again to forget Ondo". (David · round 5)
- 1.1 [Decision] **Just the name.** No room, Wi-Fi or firmware rows. Notifications are folded into the switches. No
  settings gear anywhere: Settings lives in the menu's foot.
- 2.1 [How it works] **Three circles, one statement.** Water and beans in cups, descale in brews; each circle opens its
  page. With nothing to do, the statement says so, the detail sums it up, and Done goes back Home.
- 2.2 [Rule] **The circle that wants you inverts.** On the pale sheet, yellow can't be read, so a need is shown by
  inverting its circle to black ("Fill water", "Due"). The yellow line sits under the sheet, on black.
- 2.2 [David said] **Say it in yellow.** "Let's have a yellow warning text here". Not enough water for 2 cups is the
  soft warning yellow (#EFD186), over the statement, because it stops this brew. (David · round 4)
- 2.3 [Decision] **Descale never blocks a brew.** "It brews until you do." The statement says it's time, in white, not
  yellow; the bar's main action becomes Descale.
- 2.4 [How it works] **Two needs at once.** What blocks the brew leads: Ondo needs water and its detail, then Time to
  descale as a white line with a dim detail. The bar fixes the first: Fill the tank.
- 3.1 [How it works] **The level, as you pour.** Water in the tank, in cups, over an arc ruler from 0 to the line at 8.
  Pour and the number and the ruler's mark climb: Ondo reads the level.
- 3.2 [Decision] **The same as Add beans.** He voted no on all three Add water ideas and yes on Add beans, so filling
  the tank is the hopper's page with water's words.
- 3.3 [How it works] **Full says so.** At the line the statement turns: The tank is full. Done goes back with the level
  set full; Later goes back without it.
- 4.1 [How it works] **Weighed as you pour.** The hopper holds about 20 cups. Ondo weighs the beans as they go in and
  says it in cups, the unit you order in.
- 4.2 [Decision] **Levels in cups.** The tank and hopper count in cups (8 of water, 20 of beans), never millilitres or
  grams, so the number says how many brews you have.
- 4.3 [How it works] **The hopper is full.** At the line the statement turns. Later is a key beside Done: back without
  a change.
- 5.1 [How it works] **What it takes.** Scale from the water dulls the taste. About 20 minutes, and Ondo does the rest.
  You'll need a bottle of descaler, the tank filled to the line and a 1 litre jug. Later, or Start.
- 6.1 [Decision] **The run has no back key.** Rinse, Descale, Rinse again, about 20 minutes. Stop is the way out.
- 6.1 [How it works] **The machine says it too.** Its display shows the stage and the time left, the same words as the
  statement under the sheet.
- 7.1 [How it works] **Descaled and rinsed.** Empty the jug and fill the tank; the next one is in 60 brews. Done goes
  back past the run to where descaling began: Care, or Home.
- 5.2 [Decision] **Fill the tank first.** It won't descale on a low tank. A yellow line says Fill the tank first, and
  the main action becomes Fill the tank, which opens Add water.
- 5.3 [How it works] **Before it's due.** Opened from the descale circle early, it reads Descale Ondo and says when
  it's due: in 12 brews. You can still start it.
- 6.2 [How it works] **Three stages.** Rinse 4, descale 12, rinse again 4 minutes. A segment for each, as long as its
  stage; the one on now fills, its name in white.
- 6.3 [How it works] **On by itself.** When the last rinse ends it moves on to Descaled by itself, and the next descale
  is counted from 60 brews.

## Built in phase 1 (ids)

- Page header `2791:2229`; sections: About this flow `2791:2233`, 1 · Settings `2791:2264` (0, 900, 893 × 1844),
  2 · Care `2791:2291` (1053, 900, 824), 3 · Add water `2791:2306` (2037, 900, 1766), 4 · Add beans `2791:2337` (3963),
  5 · Descale `2791:2368` (5889), 6 · Descaling `2791:2381` (6611), 7 · Descaled `2791:2399` (7333);
  States · Care `2791:2412` (1053, 2904, 1766 × 1670), States · Descale `2791:2454` (5287, 2904, 1164),
  States · Descaling `2791:2480` (6611, 2904, 1164).
- Phones (empty, placeholder on): 1.1 `2791:2271`, 2.1 `2791:2298`, 3.1 `2791:2313`, 3.2 `2791:2322`, 3.3 `2791:2331`,
  4.1 `2791:2344`, 4.2 `2791:2353`, 4.3 `2791:2362`, 5.1 `2791:2375`, 6.1 `2791:2388`, 7.1 `2791:2406`, 2.2 `2791:2421`,
  2.3 `2791:2437`, 2.4 `2791:2448`, 5.2 `2791:2463`, 5.3 `2791:2474`, 6.2 `2791:2489`, 6.3 `2791:2500`.
- Exit pills: 1.1 Forget, twice → 03 First run `2791:2287`, 1.1 Done → 04 Home `2791:2289`, 2.1 Done → 04 Home
  `2791:2304`.
- Routes: the band above row 1 is y ≈ 860 (the Beans arrow); the band between the rows is y 2744–2904 (2.2 → 3.1 and
  2.3 → 5.1). 2.2's route: out the 2.2/2.3 gap (x ≈ 1635), along the band, up the 2/3 gap (x ≈ 1957) into 3.1.

## Phase 2 status (18 Dec)

Built: every phone's sheet, machine, displays (Countdown display), text blocks, warnings, back keys, Circles, Bars,
status bars; arrows (13), 54 prototype links, flow starts Settings + Care; Parts section 2792:5168 (Stage line
2792:5211, Countdown display 2792:5217). 1.1 done (19 Dec): Over sheet + Settings row, four Settings
toggles (Keep it warm off), Settings forget row from DS-b, shimmer off; scrim and Done go Back. 3.1–3.3 and 4.1–4.3 now use Level readout (Size=Gauge) + Fill gauge from DS-b, shimmer off.
Everything else final.
