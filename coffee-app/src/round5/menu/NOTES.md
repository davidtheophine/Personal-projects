# The menu (`menu`) and its ideas (`ideas/menu`)

This answers his round-5 headline: "I feel like we have most screens but it is hard to discern sometimes how they all connect… I think we need to tie this all together with a menu". It also answers his mid-round "there needs to be more separation between this menu sheet and the main page. Maybe we show that through colour?": every sheet sits on `var(--menu-ground, #161616)`, never #000.

The view is `menu`. R5App's MenuStage draws the push, the dimmed Home and the status bar. This part draws only what's on the 344-wide sheet.

## The pick: Just the pages (`src/round5/menu/index.tsx`)

This is his Wealthsimple side sheet, measured off his screenshot (see the doc comment).

- The head is the machine's round picture, "Ondo", and what it says now. That line is yellow (`#FFD60A`) when the machine needs something.
- The big rows are Coffees, Your brews and Care.
- The smaller foot is What the taste means and Settings.

Polish this round:

- **Ground.** The sheet is the lifted grey `--menu-ground` (#161616) instead of black.
- **Avatar.** The photo was drawn at 116 %, so the circle cut the machine's top corners. At 100 % the whole machine sits in it.
- **Dim state line.** Raised from 50 % to 56 % white, about 5.9:1 on the grey.

Additions to the exports (nothing renamed):

- `MenuHeader` takes `quiet`, which keeps the state dim.
- `MenuRows` takes `top`, for a sheet with a taller head.

## Pages that say how it is (`saysHow`)

Same structure as the pick, but each page's row has a 15/20 line saying what's in it now, live from ctx. It's for a glance at the machine before you go anywhere.

- **Coffees:** "3 coffees, Geisha next" (`ctx.library` and the order's coffee). The coffee's own Contour mark (32) sits at the row's right. It's the only colour on the sheet, and it's the coffee's.
- **Your brews:** "Today at 6:00pm" (`whenWords(order.when)`), or "Nothing planned".
- **Care:** the need, in his Brew words, in yellow ("Add water for 2 cups" from `blockOf`, or "Time to descale"). When all's well it says the levels, dim: "Water for 6 cups, beans for 14".
- **The head** is the pick's, but `quiet`: "Needs water" stays dim, so the one yellow line is on the row you'd tap to fix it.

## The machine at the head (`machineHead`)

- **The card.** His pale sheet becomes a card (#f2f2f2, corners 24, 16 in, from y 70, 392 tall). It holds his photo large (256) and the three levels under it as his 80 circles. Each circle shows its value and unit: 6 cups / Water, 14 cups / Beans, 12 brews / Descale.
- **Inverted circle.** The one that wants you inverts black ("Fill water", "Add beans", "Due"). This is the care pages' own rule: it can't make the order, or it's at 2 cups or fewer.
- **Where they go.** The circles open `care-water`, `care-beans` and `descale`. The photo opens `care`, so Care is the head rather than a row.
- **Name and state.** Under the card, on the grey: "Ondo", then "Ready", or the need in yellow ("Add water for 2 cups", "Time to descale"). That's where yellow can be read.
- **The rest.** Then Coffees and Your brews as big rows, and the pick's foot.

## Checked

- `tsc`, `vite build`, and `board r5-menu`: all six frames, ready and needs-water.
- Live: Menu, then Coffees, goes to the library. The says idea's Care row taps. The machine-head water circle goes to `care-water`. Its Due circle goes to `descale` (also seen in `skin=lit-glass`). The machine photo goes to `care`.

## Calls

- **Foot.** I kept both foot rows (What the taste means and Settings) in all three ideas: same job, same part.
- **Circle sizes.** The circles' type copies settings' care circles (22 value, 13 unit, 12 name), so the levels read the same everywhere. "12 brews" is close to the circle's edge, as it is on Settings.

## Asks

- **`care` has no owner in this copy.** Care (the says row, the machine-head photo) lands on Home until the agent building the Care page ships it. Once it's merged, re-run the live clicks.
- **Gear on the pages (not mine).** Pages opened from the menu still show the old settings gear at the top right: Your coffees (the coffees part) and Descale (the settings part). The brief says nothing should show it now. The library's back key also sits over 9:41 in the status bar.
