# Settings and care (`settings`)

Views: `settings`, `machine`, `notifications`, `care-water`, `care-beans`, `descale`, `descale-run`, `descale-done`.
Three looks, each a different idea of where settings live, each working in every view (`ctx.look`). Every look
draws the whole phone as a page at z-index 5 (as the words part does), so no view is in `noSheet`: the sheet part
still draws underneath, which is what A sheet over the app shows behind its scrim.

Files: `shared.tsx` (the words, rows, switches, the fill and the run, used by every look), `onSheet.tsx`,
`overApp.tsx`, `onBlack.tsx`, `settings.module.css`.

## What every look shares

- **Words.** His sentence voice. The statement is Inter Medium 40/48, dim, with its facts white ("Fill the tank **to
  the line**", "Time to **descale**"). The lines under it are Regular 17/24 at 56 %, with the facts white ("It takes
  **about 20 minutes**").
- **Rows** (`Row`, 44 tall). The name is Medium 17/24 white. What's true of it is Regular, at 38 %, on the right, and
  turns white when it wants you ("Due now", "For 1 cup, fill it"). A 16 chevron at 38 % says it opens a page. There
  are no icons, section labels or boxes. Facts you can't change (Wi-Fi, Firmware) have their name at 56 %, the fact
  white, and no chevron.
- **The bar.** It never shows the alarm (`alarm={false}`).
  - Settings, the machine and notifications: **Done** (back).
  - Care: **Later** (a kit Key: back without filling) and **Done**, which sets the supply full (`water: 8` /
    `beans: 20`) and goes back.
  - Descale: **Later** and **Start**.
  - The run: **Stop** (back to Descale).
  - Descaled: **Done**, which goes back past the run to wherever descaling was opened from (three `back()`s).
- **Switches.** A kit `Segmented` Off | On, compact (112 × 40, segments 34). Their state is kept for the session.
- **The machine page.** "**Ondo** in the **Kitchen**".
  - Tap the name to rename it in place: an input at 40 with a white underline.
  - Tap the room to step to the next room; a kit `Segmented` (Kitchen · Office · Studio) also picks it.
  - Then Wi-Fi (Home), Firmware (Up to date), and a quiet "Forget this machine" at 15, 56 %. The first tap asks
    ("Tap again to forget Ondo"); the second sets `paired: false` and opens `pair-hello`.
- **The fill.** Live, the level rises from where it was to full, a cup every 0.45 s for water and every 0.2 s for beans,
  starting after 0.9 s, and the statement turns to "The tank is **full**". Frozen, it shows `machine.water` /
  `machine.beans`, so the shots set the level.
- **The run.** About 20 minutes: Rinse 4, Descale 12, Rinse again 4.
  - Live, it runs a quickened 15 s, then sets `descaleIn: 60` and goes to `descale-done`.
  - Frozen, it reads `ctx.progress`.
- **Low and due.** Low means a supply is at ≤ 2 cups or can't make the order. Due means `descaleIn <= 0`. No hue
  anywhere: the state is a word, plus an inverted circle on the sheet.

## The machine on the sheet (`on-sheet`), my recommendation

His frame kept. The pale sheet (kit `TopSheet`) holds the machine (kit `Machine`, placed and centred in the room,
never redrawn) and what it reads. The words sit on the black, 37 above the bar, and the sheet ends 37 above them
(measured), so it springs between views.

- **Settings.** The sheet's three circles become the machine's own levels, each its value and unit as his circles
  always are: **6** cups / Water, **14** cups / Beans, **12** brews / Descale.
  - When one wants you, it inverts (the material's open circle, via the class name `_open_`) and says so: "Fill
    water", "Add beans", "**Due**".
  - Under the sheet: Ondo (Kitchen), Coffees (3), Your brews (Today at 6:00pm), Notifications (3 on), What the taste
    means.
- **Care.** The readout "Water in the tank / **5** cups" (56, tabular) over a wide, shallow arc low on the sheet.
  - The arc has a line per half cup (water) or per cup (beans). Lines up to the level are black and long; past it,
    faint and short. A still black pin marks the level, and the numbers are set on the arc.
- **The run.** The machine's own display shows the stage and the time left. Under the sheet: "**Rinsing** / **14:32**
  left", then a three-segment line (each segment as long as its stage), with the stage names under it.

Figma: the sheet is a frame (fill #f2f2f2, radius 24/24/40/40) holding the machine image and, at its foot, the circles
row or the gauge. The block is a vertical auto layout, 370 wide, pinned 37 above the bar. The arc is a vector of lines
on a 620 radius, the numbers rotated to it.

## A sheet over the app (`over-app`)

One dark sheet (#121212, 40 top corners, a 0.5 white-14 % top rim, a 36 × 5 grabber) rises over whatever you were on.
The app stays visible for 52 px at the top under a flat black scrim at 55 %; tap the scrim to close. Everything is
listed down the sheet, care included (Water, Beans, Descale rows). It enters on the kit spring, from 160 px down.

- **Settings.** "**Ondo** in the **Kitchen**" (both words open the machine page), then seven rows.
- **Care.** A water line rising up a tall scale (360). Ticks are on the left: whole cups 40 long with their numbers,
  half cups 20. They're white up to the level and white at 20 % past it. A white hairline across the width is the
  level, with "**5** cups" riding on it.
- **The run.** The stages as a list: done ones say Done; the one on now is white with its own time left and a hairline
  filling under it; the next one shows its minutes.

## Said in words (`on-black`)

A page on black, with no photo. The machine's state is the sentence at 40:

> **Ondo** in the **Kitchen** has water for **6 cups** and beans for **14**, and descales in **12 brews**

Each white word opens its page. What it needs comes first: "needs **water** and has beans for **14**", "It's time to
**descale**". Punctuation is kept on its word's line.

- **Settings.** Four rows follow the sentence.
- **Care.** One big figure, "**5** of 8 cups" (120, tabular), over a row of cups: 8 cells for water, 20 thin cells for
  beans, white up to the level.
- **The run.** The verb at the top, the time left big (104) over the three-stage line.
- The settings button (`ground="black"`) sits top right on care and descale.

## Canvas

- **Settings row.** Settings, The machine, Notifications.
- **Care row.**
  - Needs care: settings with descale due, and with low water.
  - Add water at 1, 5 and 8 cups; Add beans at 1, 12 and 20.
  - Descale: due, and not yet due.
  - Descaling: the shot at the start, plus two frames at 45 % and 90 % per look.
  - Descaled.

## Asks

- **`useOrder` and shot progress.** `useOrder` only takes a shot's `progress` for `brewing`. Let it take it for
  `descale-run` too (`startView === "brewing" || startView === "descale-run"`). Then the run's later points can be
  shots rather than my frames. The frames render the sheet part under my page by hand.
- **Kit `Circle` and the materials.** The kit's `Circle` marks open with `data-open`, but the glass skin reads
  `[data-on]` or the class `_open_`. My "wants you" circles use a module class named `open` to get the dark glass;
  `data-open` in the skin would be cleaner.
- **Home's pill.** Home's pill (the sheet part) should `go(blockOf(...).fix)` → `care-water` / `care-beans` when Brew is
  blocked, and `go("descale")` from `careOf`. My Done comes back with `back()`.
- **Home's bar.** It still shows the alarm (the sentence part), against his "remove the schedule button" rule.
