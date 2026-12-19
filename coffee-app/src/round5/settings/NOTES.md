# Settings and care (`settings`), round 5

Views: `care` (new), `settings`, `machine`, `notifications`, `care-water`, `care-beans`, `descale`, `descale-run`,
`descale-done`. **One look** now (`over-app`, so no pill). His round-4 votes chose it:

- Settings: A sheet over the app.
- Care: Needs care, Add beans, Descale, Descaling, Descaled, all from the machine on the sheet.

Every view still draws the whole phone as a page at z-index 5, so none is in `noSheet`. The sheet part draws
underneath, and that's what the settings sheet shows behind its scrim.

Files:

- `index.tsx`: the part, its shots, and the view → drawing switch.
- `overApp.tsx`: Settings.
- `onSheet.tsx`: Care and its pages.
- `shared.tsx`: words, rows, switches, the needs, the fill and the run.
- `settings.module.css`.

`onBlack.tsx` (Said in words, rejected) is deleted, and so is the machine page.

## What changed, and which comment it answers

- **Settings is the sheet over the app, with switches.** Answers "have some toggle controls on this sheet".
  - The sheet is #121212 with 40 top corners and a grabber. It sits under the status bar (top 62). A flat scrim covers
    the app; tap it to close.
  - The title "Settings" is at 26/32, at the page title's place (118).
  - The machine's name is a plain row ("Name · Ondo ›"). Tap it to rename it in place.
  - Then four switches, each the kit `Segmented` Off | On (112 wide, 34 segments), with the rows exactly as Your
    brews' routines have them: 17 Medium over 15 at 38 %, 68 min height, a hairline between rows.
    - Tell me when it's ready, "As your brew finishes"
    - Tell me when it needs care, "Water, beans or a descale"
    - Keep it warm, "So a brew starts in seconds"
    - Sounds, "A chime as it starts and finishes"
  - Then "Forget this machine", a quiet row: the first tap asks, the second unpairs it and opens `pair-hello`.
  - The bar is Done.
  - The old notifications page is folded in. `notifications` and `machine` both draw this sheet, so any old link lands
    somewhere real.
  - Switch state is kept for the session (`useToggles`). Ready and care also drive the old `useNotifs` store.
- **No room anywhere.** Answers "I don't want to do this step of configuring location anywhere on this app."
  - `NameSentence` no longer says "in the ___". It used to print "Ondo in the" now that `room` is "".
  - `ROOMS` and `RoomPicker` stay as exports only. Nothing renders them.
- **The Care page (`care`, new)** is built from the approved Needs care design.
  - **On the sheet:** the machine, with the three care circles (water and beans in cups, descale in brews). The one
    that wants you is inverted black ("Fill water", "Add beans", "Due"). Each circle opens `care-water`,
    `care-beans` or `descale`, and all three come back to Care through the trail.
  - **Under the sheet, on black:** what it needs now (`needsOf`), most urgent first.
    - What stops this brew is in the kit `Warning` yellow: "Add water to brew 2 cups". This answers "Let's have a
      yellow warning text here".
    - Otherwise it's a plain white line, such as "Water is running low" or "Time to descale".
    - Each has a dim 17/24 detail.
    - All well: "Ondo has all it needs / The next descale is in 12 brews."
  - **The bar:** the main action is the most urgent fix (Fill the tank, Add beans or Descale), or Done when all's
    well. Done goes back to Home.
  - **Size:** the sheet is a fixed 560 here, so the needs sit right under it and nothing jumps between states.
  - **Back key:** the kit `BackButton` (`ground="sheet"`) at R5.top, top left.
- **Add water is now exactly Add beans.**
  - "Water in the tank / 5 cups" over the same arc ruler.
  - "Fill the tank **with water**".
  - "Up to the line is about 8 cups. Ondo reads the level as you pour."
  - Later | Done.
- **No settings gear anywhere, and more top padding.** Answers "On all screens we need more padding at the top".
  - Every care page has the kit `BackButton` at R5.top instead of the gear.
  - The machine's room starts under the top row (y 106).
  - The run and Descaled have no back key: Stop and Done are their ways out.
- **Descale with a low tank:**
  - adds a yellow Warning: "Fill the tank first: there's water for 1 cup."
  - the bar's main action becomes Fill the tank (→ `care-water`), not Start.
- **The run's later points are shots now** (`descale-run-45`, `descale-run-90`). `useOrder` takes progress for
  `descale-run`, so the hand-built frames are gone.
  - The first run shot was labelled "just started" but drew 42 %. It now says 4 %.

## Shots

- **Settings row:** `settings`.
- **Care row:**
  - `care` (all it needs), `care-water-low` (can't brew), `care-due`, `care-both`
  - Add water 1/5/8, Add beans 1/12/20 (from `care`)
  - Descale: `descale` (due), `descale-low` (new), `descale-soon`
  - Descaling: `descale-run` (start), `descale-run-45`, `descale-run-90`
  - `descale-done`
- **Removed** (rejected looks and pages):
  - `machine`, `notifications`
  - `settings-due` and `settings-water`, now the Care page's `care-due` and `care-water-low`
  - the `run-*` frames

## Exports kept

Everything `shared.tsx` exported before is still exported:

- `ROOMS`, `RoomPicker`, `NameSentence`, `SettingsRows`, `MachineFacts`, `Switches`, `useNotifs`, `NOTIFS`
- `CARE_WORDS`, `CareBar`, `useFill`, `FULL`, `isLow`, `isDue`, the descale parts

Other kept exports:

- `onSheet.tsx`: `ArcGauge`; `CareCircles` is newly exported.
- `overApp.tsx`: `RisingLine`; `Over` is newly exported.

New in `shared.tsx`: `needsOf`, `Need`, `TOGGLES`, `useToggles`, `Toggles`, `OffOn`, `NameRow`. `Forget` takes a
`className`.

## Asks

- **The sidebar's Care group** (`index.tsx` SIDEBAR) still lists `notifications`. It now shows the settings sheet,
  so it could drop out.
- **Kit `Circle` and the materials:** as before, the "wants you" circles use a module class named `open` to get the
  materials' dark glass. `data-open` in the skin would be cleaner.
