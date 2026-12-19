# After Brew, round 5: brewing, done, scheduled, your brews, the lock screen

One look now: **Ruler** (his vote). Rings, Drum and Arc are gone: `Drum.tsx` and `Arc.tsx` are deleted, along with
their CSS. The paper ticket and the stages card on the lock screen are gone too.

## What changed, and which comment it answers

- **"In the brewing screens, the controls don't need to be present"** and **"keep these screens with the machine
  more zoomed in"**.
  - Brewing, done and scheduled draw their own top sheet (`Sheet.tsx`, `BrewSheet`, through the part's new `Sheet`).
  - It has no circles. The machine photo is closed in on its own display, which is 271 × 330 at (66, 101) with the
    photo at 1012 × 1012. Its Contour fills ring by ring (`Screen.tsx`, unchanged), so the labels are about 17 px.
  - The display keeps one size and place in all three views, for every order. Only the sheet's edge follows the words
    under it, and the machine never moves between stages.
  - Live, coming from the sentence, the machine starts at the sentence's size and closes in with the kit's spring.
    Frozen frames start closed in.
- **Menu button** (kit `MenuButton`) sits top left on all three views, so you can leave while it brews. There's no
  settings gear.
- **"No progress tracker when its scheduled"**: Scheduled has no ruler. It shows "2 cups of Geisha / at 6:00pm" (the
  time is a Word and opens When), then "Today, in 2 h 20 min", with Cancel | Brew in the bar.
- **"On all screens we need more padding at the top…"** (Your brews):
  - kit `BackButton` at R5.top and kit `PageTitle` (26/32 at 118); the lists start at 174.
  - The list design (routines + recent) stays.
  - It opens from the menu, and back goes to Home. The shots no longer set `from: "settings"`.
- **"Don't use the ticket and use other variant I showed approval for"**:
  - The lock screen's Live Activity is now his approved Dynamic Island design. It's black, corner 24, with the
    coffee's mark at 52, "Pouring / 2 cups of Geisha", the time left at 34 tabular, and the ruler of ticks in the
    coffee's colours (330 × 26, no names).
  - Scheduled says "Starts today / 6:00pm" with no ruler. Ready shows "Ready to pour / 3:43pm" with the ruler all lit.
  - The order under the stage wraps before the coffee's name, never inside it.
- **Words**:
  - `stages.ts` re-exports data.ts's `whatWords` (with / of), so Lock, Brews and Done all say "1 latte with
    Hambela".
  - `What` (the 40-size words) uses `ofWord`.
  - A count or a coffee name never breaks across lines: "8 cups of / Pink Bourbon / at 6:00pm".
- **No rooms**: "Ondo, Kitchen" went with the ticket's stub. Nothing in this folder shows a room.
- **One clock** (stages.ts `CLOCK`, 3:40pm, Thursday, December 17):
  - The lock screen says 3:40, and 3:43 when it's ready.
  - "Starts in 2 h 20 min".
  - The cup you've just rated tops Your brews as "Today, <readyWord>" (3:42pm for a latte, 3:43pm for 2 cups).
  - On the lock screen, the kit's status bar time is hidden (lock.module.css, `:has(.lock)`), as iOS does: the big
    clock is the time.

## Frames and ids

- Kept:
  - shots `brewing--*`, `done*`, `scheduled*`, `brews*`, `lock-*`;
  - `display-rings`, `dynamic-island-ticket` (now one group, "Dynamic Island"), `notification`.
- New: `live-activity-island`, the Live Activity's states in the island design.
- Gone (voted out): `live-activity-ticket`, `live-activity-stages`, `dynamic-island-stages`.

## Exports kept

`ratingWord` (Brews), `CLOCK` and every stages helper, `What`, `toneOf`, `BOTTOMS` (ruler only, plus `RulerLook`),
`Island`, `LiveActivity`, `Notification`, `LockViews`, and the display classes in brewing.module.css that
ideas/scan uses (`display`, `dLabel`, `dDim`).

## Calls

- Done keeps the lit ruler, because the display stays fixed in size whatever the block's height.
- The photo is 1024 px, so closed in it shows at about 1 css px per photo px and is a little soft at 2× or 3×. A
  2048 px photo would sharpen it.
- The display repeats the stage and the time under the sheet. It's the machine's own screen (the brief's "reuse the
  existing screen"), so I kept it.

## Asks (outside my folder)

1. **The status bar's time should be the app's clock** (kit `StatusBar` says 9:41; `CLOCK` is 3:40pm). Your brews
   says "Today, 3:43pm" under "9:41". A `status="lock"` (no time) would also replace my `:has()` rule.
2. **The brew should run on while you leave it** (useOrder). Opening the menu while brewing draws Home under it and
   stops the progress. Home doesn't show that a brew is on, and going back means Brew again.
3. **Sheet transitions**: sentence → brewing remounts the top sheet (another component). I spring the machine in, but
   the sheet's height jumps. A shared TopSheet/Machine (or a layoutId in the kit) would carry them across.
4. Carried over from round 4: `useOrder` honouring `progress` for `lock-brewing`, and When's Set returning to
   Scheduled.
