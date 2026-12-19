# The sentence: notes (round 4)

Owns `home` (its bar is drawn by the sheet), `sentence`, `cups`, `when`. "Make me 2 cups of Geisha today at 6:00pm":
every white word opens its editor (count → cups, noun → drink, coffee → coffee, time → when). Names never break
(`white-space: nowrap` on the coffee and the noun: "Pink Bourbon" moves to its own line whole). Type fits his 40 and
steps down (36…28) only past the Fit's room.

**Scheduling (his "make the plus button the schedule button and remove the schedule button from next to the brew
button completely"):** with no time, the sentence ends in a round key at the type's size (1.1 em, kit key class,
`data-part="key"`) holding his alarm's clock; it opens `when`. The bar never has the alarm: Brew full width, or
Schedule full width once a time is set (`ctx.brew()` → `scheduled`). Removing a time: the time word → the day wheel →
"now". While `blockOf` says no, the bar is disabled and its word is the reason.

**Every editor is one wheel** (`drink/wheel.tsx` on `drink/drum.ts`, momentum + the kit spring, named drums per phone),
in a block his three lines tall (145) so the sheet stays at 580. `when` keeps a draft (from the clock key it proposes
6:00pm); Done writes it. Cups and the drink apply live; Done (every editor's word) goes back to the sentence.

## Looks
| id | label | while a word is being changed |
|---|---|---|
| `wheel` | Wheel, words leave | only the wheel stays, centred. Cups: 1–8 right-aligned, the noun beside the middle row (rolls cup ↔ cups). When: day (now / today / tomorrow, right-aligned) and time (half hours, left-aligned) side by side, centred on the pair; the time steps back to 22 % while "now" |
| `in-line` | In the line | the sentence stays where it is at 16 %, inert; the word being changed rolls on a one-line barrel in its place (white, a 2 px underline at 38 %), dragged up/down anywhere on the sentence (cups) or on the word (day, time) |

Wheel numbers: rows 48 apart on radius 104, perspective 2400, size falloff 420; white 1 → 38 % → 16 % → 0. Barrel:
radius 0.65 em, one row per 40 px of drag. Figma: the drum recipe in `drink/NOTES.md`; the barrel is a variant per
value inside a one-line frame with Clip content, Smart animate on the spring.

## Calls (redirect me)
- Cups is a wheel too, the same drum as the drink's (brief's call), with the noun fixed beside its middle row, iOS-timer style.
- "Done" is every editor's word (was Next / Choose latte): same job, same part.
- No "at" between the two wheels: "tomorrow 10:30pm" fits 370, "tomorrow at 10:30pm" doesn't.
- Rest-state sentence shots are taken once (`looks: ["wheel"]`): it's the same in both looks.

## Asks
1. `scheduled` (brewing) still draws the alarm beside Brew now: his "remove the schedule button… completely" reaches it too.
2. The clock key on smoked glass reads as a key, but a kit `Key` with an `inline` size would let the materials own it.
3. A shared clock (`NOW_MIN`, 5:20pm, in `sentence/lib.tsx`) belongs in `data.ts` for brewing's countdown.
