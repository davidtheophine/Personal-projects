# Drink: notes (round 5)

**Round 5:** the bar is Back | Done (his "Should have a back button for these states"; the sentence part's `EditBar`).
Back puts the drink and its levels back as they were when the editor opened (the wheel sets them live); Done keeps
the row it names. Both return with `ctx.back()` (Home: the views home and sentence are one now). Checked in Lit glass.

## As in round 4

Espresso … Steamed milk on the app's one wheel. Files: `drum.ts` (the engine: a real cylinder, 1:1 drag, flick
momentum with Apple's projection, the kit spring settling on a row, rubber-band ends, wheel and arrow keys; now one
drum per phone *and name*, plus `resize` for a list that changes under it), `wheel.tsx` (the shared `Stage`,
`useWheel`, `Rows`, used by the sentence's cups and time too), `index.tsx` (the drink's looks and the display).

The middle row is the order's drink, live: its levels go to the circles, the noun follows, steamed milk drops "of
Geisha". Done takes the row it names, even mid-turn. **In both looks the same drum is on the machine's own display**
(his "combined with the other picker"): `MachineScreen` and the wheel share the drum named "drink", so they turn
together from either surface (left-aligned there, like the photo's own list: Medium 13, rows 18 apart, radius 46).

## Looks
| id | label | idea |
|---|---|---|
| `as-drawn` | Centred drum | the drum under the sheet at the sentence's size, centred (his "but center align it"), middle row on his noun's line |
| `in-line` | In the line | the sentence stays at 16 %; the noun rolls on a barrel in its line ("2 [lattes] of Geisha"); the display shows the whole drum |

## Figma (the drum)
Scene frame 402 × 219 (sheet edge to bar), perspective 2400; a preserve-3D drum frame, translate Z −104, rotate X =
position × 28.6° (48 / 104 rad); one slot per drink at −i × 28.6°, its text (Inter Medium 40, centred) at translate Z
104, opacity 1 / 0.38 / 0.16 / 0 by rows from the middle. Spring 400 / 40.

## Asks
- None outside the folder. `screenLooks` is gone from the part (both looks draw on the display); R5App never read it.
