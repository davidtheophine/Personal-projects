# Your brews: two ideas beside the pick ("A list")

What the screen is for: see and change what brews itself (routines), and make a past brew again. Opened from
Settings (row `r4-schedule`, shots `brews` and `brews-rated`). Both ideas show the pick's content (its two routines,
its recent brews) so the three compare on the same data (`data.ts`).

## Files

- `data.ts`: the routines, what it made this week, the days and times a routine can take, the words (next run, day,
  rating). The clock is the brewing part's: 3:40pm, Thursday 17 December (`brewing/stages.ts` CLOCK).
- `parts.tsx`: a routine said as his sentence (`RoutineWords`) and its editor (`FieldWheel`: the app's one wheel,
  `drink/wheel.tsx`, in the kit's Stage, Done in the bar).
- `Sentences.tsx`, `Week.tsx`: the two ideas. `brews.module.css`, `week.module.css`.

## Said as sentences (`sentences`)

**Idea.** Each routine is his sentence: "Weekdays at 7:00am, make me 2 cups of Geisha". Its white words (days, time,
cups, drink, coffee) each open the wheel. Off | On sits under it, beside "Next: tomorrow at 7:00am" (or "Off, so it
won't brew"). The routine at the top is at his 40; the rest step down so several fit (2 routines: 40 / 30; 3: 36 /
28; 4 or more: 32 / 26). Under them, "Made lately": quieter sentences at 22 ("2 cups of Geisha today at 7:00am, just
right"), each ending in a round key that makes it again. New routine is the one main action.

**Live.**
- Tap a white word and the rest of the page leaves. The routine's sentence comes down to sit on the wheel (as his
  sentence sits on the bar), its other words at 16 %. The word follows the wheel as it turns. Done keeps it.
- New routine puts "Every day at 8:00am, make me [the order you have]" at the top, its time already on the wheel.
  Cancel | Done; Cancel throws the new one away.
- A brew it made opens the sentence with that order (as the pick's rows do). The back key goes to Settings.

**Figma.** A black page. Sentences are Inter Medium (40 / 30, line height 1.2), white for the words you can change,
white 38 % for the rest. An off routine's words are white 50 % / 24 %. The switch is the kit's Segmented (112 wide,
segments 34, 14). The status is Inter Regular 15/20 at 38 %. "Made lately" is Inter Medium 17/24 at 38 %. A made brew
is Inter Medium 22/28: what it was and its rating at 72 %, the rest at 38 %, then a 1.2 em round key (`#242424`, the
material's key) holding Lucide rotate-cw at 0.62 em. The scroll fades over its last 28 px above the bar.

## The week (`week`)

**Idea.** Monday to Sunday side by side on one clock, printed on the top sheet like a timetable. His sheet holds the
object here, the way it holds the machine on Home. Each brew is a short bar at its time, in its coffee's own colour.
Left of today (and this morning) are the brews it made; to the right are the ones its routines will make. An open bar
means the routine is off. Today is marked three ways: its date in a black disc, its name in black Medium, and a black
line across its column at now, with "3:40" in black on the axis. Under the sheet, his sentence speaks for one brew:
what's next ("Next: tomorrow at 7:00am" above "Weekdays at 7:00am, make me 2 cups of Geisha", with Off | On), until
you tap another bar. The tapped bar is ringed in black, never ticked.

**Live.**
- Tap a bar and the sentence is about that brew. Tap off the bars and it goes back to what's next.
- A routine's white words open the wheel (the sentence leaves, the sheet grows to 580 as on every editor). Its bars
  slide up and down the clock as the time turns, and appear or go as the days change.
- A brew it made becomes his "Make me 1 espresso of Pink Bourbon": a white word sets that order and opens its own
  editor (cups, drink, carousel, the clock key's When). The bar says **Make it again** and goes to the sentence with
  that order.
- New routine adds one (every day at 8:00am), rings its bars and opens its time on the wheel. Cancel | Done.

**Figma.** The kit's top sheet (#f2f2f2, 24 / 40) at the height his Fit gives it. Back key 40 at (16, 16), "Your
brews" Inter Medium 17/24 black. The table is inset 16, top 72, bottom 34.
- Days: Inter Regular 13/16 at black 38 % over Inter Medium 17/24 (tabular). Today's date is white in a 28 black disc.
- Clock: 5:30am–9:30pm. A 1 px black 10 % rule every three hours with its figure (Regular 13, black 38 %, right
  aligned in the 42 axis). A 5 px tick at black 16 % every hour. Column rules are 1 px at black 6 %.
- Now: a 1.5 px black line across today with a 7 px dot at its start.
- Bars: column width − 12, 10 tall, radius 5, `coffeeTone(coffee, 0.7)` on the sheet, with a 2 px #f2f2f2 ring that
  knocks them out of the rules. Off: #f2f2f2 fill with a 1.5 px inner stroke in the tone. Focus: an extra ring of
  1.5 px black outside a 2 px gap.
- Under the sheet: the status (Inter Regular 17/24, 38 % with its point at 72 %) and the Segmented on one 40 row, then
  the sentence at 40 stepping down to fit (`Fitted`, its room less the status row).

## Calls (assumptions)

- **The pick's content in both ideas.** Its two routines and its recent brews. In the week, Monday and Tuesday also
  show the weekday routine's earlier mornings.
- **Every editor is his wheel.** Days: Every day, Weekdays, Weekends, Mondays … Sundays. Times: 6:00am to 9:00pm by
  the half hour. Cups: 1–8 with the noun. Drink: the six. Coffee: your coffees. Edits are live; Done keeps them.
  Cancel appears only on a routine just started.
- **Words that belong together never part:** "7:00am," and its comma, "make me", "2 cups", the coffee's name.
- **Sentences: the first routine leads at 40.** That's his sentence at his size; the rest step down by count.
- **Week, "what's next said in words above":** the "Next: …" status line sits above the sentence, under the sheet.
  It isn't above the timetable, so the wheel opens where it always does and the bars stay in view, moving as it turns.
- **Week: Monday to Sunday, today Thursday in the middle** (three days made, three to come). Last Sunday's Gayo is
  outside it, so it shows only in Sentences' list.
- **Week: after a taste check, the cup you rated is in focus**, so that frame shows the "made" state. The rated cup is
  dated 2:40pm, an hour before the clock, not the pick's 3:42pm (which is after the prototype's 3:40pm) and clear of
  the now line.
- **Week: a routine's past runs are history.** Changing it moves only the bars still to come.
- **Make it again goes to the sentence** with that order (as the pick does), rather than brewing on one tap.

## Asks

- **Routines in the app's state.** Each idea (and the pick) keeps its routines in the page, so leaving it forgets an
  edit, and Settings' "Your brews" value (`settings/shared.tsx` `nextBrew`) reads `order.when`, not the routines. A
  `routines` / `setRoutines` in `R4Ctx` (useOrder) would let the pick, both ideas, Settings and Scheduled agree.
- **One clock.** `brewing/stages.ts` says 3:40pm Thursday; `sentence/lib.tsx` `NOW_MIN` says 5:20pm. I used the
  brewing part's (it owns this view). One `NOW` in `data.ts` would settle it.
