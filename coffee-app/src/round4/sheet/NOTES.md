# Top sheet: notes (round 4)

The sheet holds the machine, its three circles (Water ml, Coffee g, Milk ml, per cup; each always shows its value and
unit, "Off" at nothing), the settings button (kit `Avatar` → `settings`) on every sheet, and on Home the machine's
state pill and his Brew. Files: `index.tsx` (the sheet, Home's pill and bar, shots), `ruler.tsx` (both looks),
`scale.tsx` (the lines-and-pin arc), `shared.tsx` (levels, the drag, the readout, `OPEN_MACHINE`).

**Open (his "the 3 controls should disappear… the picker lower and closer to the bottom… the machine size can be the
same"), in both looks:** the circles fade and drop away (0.14 s, `visibility: hidden`), the sheet is 773 (Home's), the
machine keeps the size it has under the sentence (417, `machineFor(580)`), the ruler arc rises near the sheet's foot.
Done (and only Done) closes it, with `ctx.back()`: back to Home, the sentence or the editor it was opened from.

**Home:** the pill says the state, never the reason: Ready (inert), or "Needs water ›", "Low on beans ›", "Descale due ›"
(MACHINE_STATES' labels), pressing it opens the fix (`care-water`, `care-beans`, `descale`). It also shows on the sentence
while the order can't brew, so the fix is a tap away there. Home's bar is drawn here (the sentence part returns null on
Home) so the sheet's looks can vary it. No alarm: Brew is full width (his "remove the schedule button… completely").

## Looks

| id | label | open control | Home, can't brew |
|---|---|---|---|
| `ruler` | Ruler | amount (name 16, figure 64) centred just above the ruler; arc crest at 700, pin head 650 | Brew disabled, the reason as its word ("Add water for 2 cups") |
| `machine-speaks` | Machine speaks | the amount on the machine's own display (11 / 36 / 14, white on its black); the ruler alone, crest 712; the machine, same size, set 96 lower | the display says "Needs water / Add water for 2 cups", and Brew becomes the fix (pressable, opens Add water) |

Ruler numbers (both): radius 540, lines 9 → 30 (+5 major) `#c6c6c6` → `#000` over 150 px of arc, numbers on the arc
(textPath), black pin with a ⌀ 9 head, the drink's own amount as a dot only while held. Figma: an ellipse 1080 as the
guide, lines rotated about its centre, numbers with the Arc plugin; one frame per value.

## Calls (redirect me)
- The pill is the state, Brew is the reason: so the two never say the same words.
- A time doesn't lift the block: with a time set, Schedule is disabled with the reason too (one rule for Brew).
- From Home the machine shrinks to the sentence's size when a circle opens (Home's 544 machine leaves no room).

## Asks
1. `asDrawn.module.css` stays: `skins/glass/frames.tsx` imports `ad.open` from it. Point that at a class of the skin's
   own (or `sheet.module.css`), then it can go. asDrawn.tsx, vessel, presets and dial (and their css) are deleted.
2. Disabled Brew's ink is the material's white 32 %: the reason ("Add water for 2 cups") is the word that must be read,
   so 50–60 % on a disabled primary would read better (skins).
3. The kit's `Circles` takes a className but no `hidden`: I hide them with a class while a control is open.
