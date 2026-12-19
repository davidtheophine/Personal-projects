# Home: your usuals (round 5)

Two of Home's three ideas (keys.tsx, key `home`; the pick, "The sentence", is the sheet's `ruler` look drawn by the
sentence part). Both answer his "I like this idea but this should be a horizontal carousel instead of this vertical
concept" on round 4's Your usual (the vertical drum, now deleted here; round 4 keeps its own copy).

Both start Home on your usual for this hour, once per phone (coming back from an editor keeps what you set), and keep
everything else the pick has: the app's own sheet (menu, state pill, circles, the machine closed in on its display when
it can't brew), the yellow warning and Brew / the fix (`HomeBar`, `HomeWarning` from sentence/lib).

## `usual-sentences`: "Your usuals, side by side"
The sentence itself pages sideways. Each page is a whole sentence (352 wide, so the next one's first words show at the
right edge, set back to 40 %), with a 17/24 line under it saying whose usual it is ("Your usual around this time",
"Your usual in the morning", "Your afternoon espresso", "Your Sunday pot, for four"). Swipe (or arrow keys, or tap the
edge) and the order becomes that usual; the opacity follows the drag, so no frame pops. White words still open their
editors (a drag swallows the click that ends it). Change a word and the page says "As you set it".

## `usual-cards`: "Your usuals as cards"
A row of small flat cards above the sentence (64 tall, his card white 14 %, the picked one light-mode: no ✓), each its
coffee's Contour mark, the coffee and what it is ("2 cups", "1 latte"). Tap one and the sentence becomes it. The row
scrolls with a trackpad or a drag, edge to edge, so the next card peeks.

## Calls
- Four usuals, the first 2 cups of Geisha (his sentence) so `home-water` is truthfully blocked; Gayo 4 cups is blocked
  too with one cup of water, the two 1-cup ones aren't (try them live with `&state=water`).
- The sentence's room shrinks by what shares the block (cards, the caption, the warning), so the sheet never runs
  under 500.

## Asks
1. `RECENT`/`ROUTINES` in brewing/Brews.tsx are still module-private; the usuals here mirror Your brews' orders.
