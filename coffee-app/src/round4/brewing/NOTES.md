# After Brew: brewing, done, scheduled, your brews, the lock screen

Round 4. His pick was **Rings** (the machine draws the coffee's Contour ring by ring) combined with **Steps** (show
the process), plus: "show what the machine is doing like grinding, percolating, etc along with a timer", and make the
tracker "a bit bigger and more visually interesting… progress at a glance". The display keeps Rings in every look
(now with the stage at its foot). The three looks are three answers to the bottom.

## Files

- `stages.ts`: each drink's stages and their shares, what each means in words with the order's own numbers
  ("30 g of Geisha, medium-fine"), the time words, the fixed clock (3:40pm, Thursday, December 17).
- `Ruler.tsx`, `Drum.tsx`, `Arc.tsx`: the three trackers. `Bottoms.tsx`: brewing, done and scheduled per look.
- `Screen.tsx`: the machine's display. `Brews.tsx`: your brews. `Lock.tsx`: the lock screen, the Live Activity,
  the notification, the Dynamic Island.

## Rules in every look

- **The bar never has the alarm** (his later comment). The main action is full width: **Brew now** (Scheduled) and
  **Rate this cup** (Done, into `rate`). The secondary is a quiet kit `Key` (40 tall, its word 15) at the end of the
  detail line: **Cancel** (clears the time, back to the sentence) and **Done** (home).
- **While it brews there's no main action.** **Stop** is a full-width kit `Key` in the bar's place (smoke glass,
  quiet), back to the sentence with the order kept.
- **Stages.** Drip: heating, grinding, blooming, pouring, drawdown. Espresso: grinding, pre-infusing, extracting;
  Americano adds topping up; cappuccino and latte add steaming. Steamed milk: heating, steaming.
- **Colour.** Only the coffee's: `coffeeTone(coffee, x, true)` by where a line stands in the brew (lightest at the
  start, its deepest at Ready). Steamed milk has no coffee, so its lines are white 78 %. On the ticket's paper the
  ruler reads `coffeeTone(coffee, 0.3 + 0.7x)` (the palest steps vanish on #f2f2f2).
- **Words.** The statement Inter Medium 40/48; the detail 17/24 white 38 %; names on trackers 13; tabular figures
  only on figures that tick, never on a line with a hyphen.
- **The circles** stay showing their values, locked (the sheet does it on `brewing`).

## The looks

### Ruler (`ruler`), my recommendation

**Idea.** "Blooming ····· 1:30" at 40: what it's doing, and the time left on the whole brew. Under it, what that means
("A little water first, so the grounds open up"). Then the whole brew as a ruler of short lines, grouped by stage
with each named under its first line. Passed lines take the coffee's gradient, lines to come are white 20 %, and a
still white pin marks now with the lines rising toward it (his Ruler on the sheet, turned to time). A stage is never
narrower than its name, so with five stages the groups are close to equal. Scheduled: the ruler empty under "2 cups
of Geisha / at 6:00pm" (the time is a Word, it opens When). Done: his "2 cups of Geisha / ready to pour", the ruler
all lit.

**Figma.** An auto-layout row per stage (rectangles 3 × 15, corner 1, 2 apart, bottom aligned), 8 between stages;
each filled with its `card/xx` step or white 20 %; the lines within 40 of the pin grow to 30; the pin 3 × 36 white,
corner 1.5. The names Inter Medium 13, the stage on now white. Frame by frame: one frame per stage (and mid-stage for
pouring), After delay = the stage's share × the brew, Instant.

### Drum (`drum`)

**Idea.** The stages on his wheel. The stage on now faces you at 40 with **its own** time; the done ones have rolled up
over it (half size, 38 %); the next two wait under it (38 %, 16 %). A 4 px line under the focus row fills with that
stage's slice of the gradient. The detail says what it means, then "2 cups of Geisha, 1:30 left". The drum turns a
row with the kit's spring when a stage ends; it isn't a control. Scheduled: "At 6:00pm" in focus (a Word) with the
stages to come under it. Done: "Ready to pour" in focus, the last stages rolled up over it.

**Figma.** Rows Inter Medium 40/48 at 100 % and 50 % scale (left aligned), Smart animate between stage frames with
Spring 400/40; the line a 370 × 4 track (white 14 %), its fill a linear gradient from the stage's start tone to its
end tone.

### Arc (`arc`)

**Idea.** The Ruler's statement, over a wide shallow arc (radius 560, like a Pomodoro timer) that slides under a still
white pin at its crest: the brew laid out in time, the lines lengthening toward the pin, passed lines in the
coffee's colours, the stages named on the curve glyph by glyph (a name only shows where it fits; the stage on now
wins). Scheduled: the same arc on the day's scale, the hours gone on the left, the start 90 px ahead with the brew
after it in its colours, named "6:00pm". Done: the arc all lit.

**Figma.** A 402-wide frame, clip content; lines 2.5 wide, round caps, rotated about a centre 560 below the crest;
names as text on a path (radius 510) or glyphs rotated by hand; the pin 3 × 38 white.

## Scheduled, Done, Your brews

- **Scheduled** is Home while an order waits: the sheet with the display showing the Contour's outline (still to be
  filled) and "Starts in 2 h 20 min"; Brew now clears the time and brews.
- **Done** leads into the taste check (`go("rate")`), with Done (home) as the quiet way out.
- **Your brews** (`brews`, no sheet): routines with DialKit-style Off | On (kit `Segmented`), and recent brews with
  their Contour, when, and how you rated them in words ("A touch sour"). The cup you've just rated tops the list. A
  recent brew opens the sentence with that order; New routine opens When. The chevron key is `ctx.back()`.

## The lock screen (flow `lock`)

- **The constraints** (Apple's docs, checked 2026-12-17): a Live Activity is a card on the lock screen; the island
  shows it only in another app. It's SwiftUI in a widget extension: no network, no sensors. It changes by snapshots
  the app or an ActivityKit push sends (here, once per stage, from the machine); between them only the system's
  timer text and timer progress run (`Text(timerInterval:)`, `ProgressView(timerInterval:)`), so the time left and
  the ruler's fill move on their own while the stage, its words and the rings step. ≤ 4 KB of data, animations ≤ 2 s.
  A scheduled brew can start its activity at its start date.
- **Ticket** (Ruler and Arc): his round-1 favourite, the ticket, in this system: the sheet's #f2f2f2 paper, corner 24,
  a dashed perforation between notches, a 44 stub ("Ondo, Kitchen" · "Ready at 3:43pm"). The Contour at 44, the stage
  20/24, the order 15/20, the time 34 tabular, the ruler without names.
- **Stages** (Drum): a dark card (#262626): the stage and its own time at 28, a line filling, "then pouring,
  drawdown", the order and the time left in a foot.
- **Ready** is a notification ("2 cups of Geisha ready to pour", "Pour it while it's hot, then tell Ondo how it
  tastes.") with Ondo's icon (the app's own composition: the pale sheet over black). The activity ends then, so the
  two never say the same thing. Tapping it opens Done; tapping the activity opens Brewing.
- **Dynamic Island** frames: compact (the Contour at 24, the time), minimal (a ring in the coffee's colour), expanded
  (Contour 52, stage, order, time, and the look's tracker), and steamed milk's compact (its stage, no Contour).
- Live, `lock-brewing` runs on to Ready in 12 s and turns into `lock-ready`.

## Asks (outside my folder)

1. **`useOrder`: honour `progress` for `lock-brewing`.** It's only kept for `brewing`, so the lock screen freezes at
   my own `LOCK_P` (pouring) on the canvas; the Live Activity frames show the other stages.
2. **A clock for the app.** I still use a fixed 3:40pm (stages.ts) for "in 2 h 20 min", "Ready at 3:43pm" and the
   lock screen. If the app owned it, When could refuse a time already passed.
3. **When's Set should return to where it came from.** From Scheduled, tapping the time and pressing Set lands on the
   sentence, so you press Schedule again.
4. **A size step on the kit's `Sentence`** (I step 40 → 34 → 30 locally via fit.ts for the longest orders), and a
   ref on it.
5. **Settings should link to `brews`** (Your brews), with `from: "settings"` so its chevron goes back.
6. **The machine's box in `MachineScreen`'s props**, so `displayBox` can be used (I draw the display in its own
   112 × 137 units and let it scale).
