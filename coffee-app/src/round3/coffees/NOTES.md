# Coffees: the carousel

Tap the coffee's word in the sentence ("Geisha") and a carousel of cards comes up under the sheet, each coffee
drawn as its Contour. His cards: 160 × 171, white at 14 %, corners 16, 16 apart, from his left edge.

**Round 3b, his redirect.** No ✓, no corner arrows, no corner words, no corner icons. Picks show the established
way: the light-mode card (on black, the picked card turns into a pale card with black ink and the Contour drawn for
a light ground), a stroke, or focus and size (the big centred card is the one you'd choose). The in-focus carousels
lead. Tastes of and Cut paper are gone (their votes, if any, are under `notes` and `paper`).

**Where it sits.** In the kit's `Fit`, sized to the cards (171), so the sheet ends GAP (37) above them and the cards
end 37 above the bar, as his sentence frame balances; his 606 left 26 above and 22 below. The sheet follows
(`sheetFor(171)` = 554). The track pads 14 above and below for the stroke and the raise and gives it back with a
negative margin, so the Fit measures the cards alone.

**The track, in every look.** A native horizontal scroll with `scroll-snap-type: x mandatory` (touch and trackpads
scroll and snap natively). A mouse drag scrolls it too (`track.ts`): past 4 px it takes the pointer, throws on by its
speed × 180 ms and settles on the nearest card with the kit's `SPRING`. The click that ends a drag is swallowed. It
opens on the coffee in the sentence, set before paint, so still frames show it there. It rises 24 px and fades in on
`SPRING` (nothing when still).

**Tags.** Every card is `data-part="card"`, `data-on` on the pick (in the focus looks: the card in focus),
`data-light` when it's light-mode, `data-raised` on the card in focus. Details is the kit's `Key`. Materials
(src/round3/skins/) restyle them by those.

Shared tokens: names Inter Medium 16/20 white (black on a light card), wrapping at word breaks; roaster Inter Regular
13/16 at 38 % (black 50 % on a light card). Light card: `#f2f2f2` (the sheet's), ink `#000`, the Contour with
`dark` false.

## In focus (`focus`), first

The card in the middle at his 160 × 171 and turned light-mode, raised (a lit top edge, a shade at its foot, a tight
and a wide shadow); the rest at 84 %, still dark, drawn in so the gaps stay 16. It scales continuously with the scroll
and snaps to one (`scroll-snap-align: center`; the row pads 121 each side so the first and last can sit in the
middle). The bar: **Details** (`Key`) and **Choose Pink Bourbon** (long names shortened to two words so it stays one
line; no alarm, like the drink wheel's Choose). Tap a neighbour and it springs to the middle; tap the card in the
middle again and its page opens, as Details does.

**Figma.** Component `Coffee card` with `Mode = Dark | Light`: frame 160 × 171, radius 16, padding 10 12 12, vertical
auto layout, space between; fill white 14 % (Dark) or #F2F2F2 (Light); a `Coffee / Contour` instance (Size = Card) in
a 136 × 96 frame, centred, its variable mode Dark or Light; Name and Roaster in a vertical stack. Light adds the
raise: inner shadow y 1 white 90 %, inner shadow y −2 black 6 %, drop shadows y 1 blur 2 black 60 % and y 10 blur 24
black 70 %. The row: horizontal auto layout, the side cards at 84 % (Scale, K) with gap 16 − 12.8 next to the middle
one. A frame per card in focus, Smart Animate on Drag, Spring stiffness 400 damping 40.

## Cover flow (`cover`)

The cards turn away into depth either side, like Cover Flow: the one in front faces you, light-mode and raised; the
first neighbours at 86 %, turned 40° away (their outer edges nearer), tucked 44 px in behind it; each further one 96
apart, a little darker (opacity −25 % a step), their words faded so the stack reads as edges. Bar and taps as In
focus.

**Figma.** The same card. Side cards: a 3D rotation of 40° about Y (Figma's 3D transform, perspective 900), 86 %,
layer opacity 75 % / 50 %, overlapping the middle card (it's on top in the layer order).

## Field in focus (`field-focus`)

Field's edge-to-edge Contour tiles in the focus carousel: the one in the middle at full size with the pick's white
stroke round it (2 wide, 3 out, the black between keeping it off the colour); the rest at 80 % and stepping back
(opacity −18 % a step). Bar and taps as In focus.

**Figma.** `Coffee card / Field` (below) with `Picked = true`: a 2 px white stroke on a 170 × 181 frame round it,
corners 21. Side tiles 80 %, opacity 82 %.

## As drawn (`as-drawn`)

His row from the left edge (snap start, 16 in). The picked card is a light-mode card; the rest his white-at-14 %.
A tap picks it and goes back to the sentence. The bar is his: Brew and the alarm.

## Field (`field`)

Each card a window onto the coffee's rings: the Contour drawn 1.7 × the card, its rim's tone the ground to the
corners, its core well inside; the name printed on it in near-black `#0B0B0C` or white, whichever keeps the higher
contrast against every ring it crosses (every name 5.6:1 or more; only Gayo takes white). The pick takes the white
stroke. Tap picks. Tokens in `field.ts` (`FIELD`: zoom 1.7, 12 rings, core 26 %, the window 55 % of the way from the
outline's centre to the core, that point at 50 % across and 40 % down).

**Figma.** `Coffee card / Field`: frame 160 × 171, radius 16, clip content, fill the coffee's `hero/01`; a
`Coffee / Contour` instance (Size = Hero) scaled to 272 × 291, absolute, its core at (80, 68); the name (Inter Medium
16/20) bottom-left at 12, its ink a variant `Ink = Dark | Light`.

## Shots

Each look on the canvas: Geisha, Pink Bourbon (the long name), Gayo (the end); As drawn and Field also "The nine, on
black". Click-throughs in `/tmp/ondo-shots/click-coffees-<look>/`: open from the sentence's word, drag, tap a
neighbour, Choose (the sentence takes it), reopen, Details (the page opens); the rows drag and tap to pick.

## Asks

- **The coffee's page picks the coffee.** `coffee-info` shows `order.coffee`, so Details (and the second tap) set
  the order's coffee before opening it. A coffee being looked at (`go("coffee-info")` with an id, or a `viewing`
  field) would let you read a coffee without choosing it.
- **The light card for the materials.** Skins can restyle `[data-part="card"][data-on]`; the light-mode pick sets
  `data-light` too, so a material should keep its ground pale there.
- **The coffee in the machine is a constant** (`IN_MACHINE`). It's no longer shown on the cards (corner words are
  out); if it matters, it wants a place outside the cards (the machine's display, or the sentence).
- **Contour as a window.** Field builds its crop from `stackOf` + `Rings` here (`field.ts`); a `Mark` option for it
  would let the words page share it.
