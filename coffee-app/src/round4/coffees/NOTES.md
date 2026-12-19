# Coffees (`coffees`): the carousel, the library, a new bag

Views: `coffee` (the carousel under the sentence), `library`, `scan`, `scan-reading`, `scan-found`. `noSheet`: the
library and the three scan views (pages over the whole phone). Files: `carousel.tsx`, `library.tsx`, `scan.tsx`,
`cards.tsx` (the card frame, coffee / Scan a bag / All coffees cards, the viewfinder), `page.tsx` (the back key and the
settings button on a page with no sheet; the words part uses it too), `track.ts` (the swipe), `field.ts` (kept for the
skins only).

## The looks

The carousel is his pick, **In focus**, in every look (its shots carry `looks: ["focus"]`). The looks are the
alternatives for the library and the scanner.

| Look | Library | Scanner |
| --- | --- | --- |
| In focus (`focus`), first | His cards, 177 × 172, two across; the one in your order a light-mode card | The camera takes the top sheet's place (its shape, corners 24 / 40, `#141414`, height = `ctx.sheetH`); the sentence and the bar under it as on every screen; what it found builds where the bag was |
| Specimens (`specimens`) | The Contours bare on black, three across, numbered 01–09 like specimen plates (13 Regular 38 %), names 14 Medium; the one in your order takes a 1.5 white stroke | The camera fills the phone; a 312 × 412 viewfinder; what it found builds inside the frame and its facts are a specimen label, ruled in 0.5 hairlines (white 24 %) |
| Rows (`rows`) | A list: the Contour at row size, the name 17/24, "Light roast · 94° · 45 s · Medium-fine" 13/16 at 56 %, hairlines between; the one in your order a light-mode card | As In focus |

## The carousel (In focus)

- Only `ctx.library`'s coffees, then two cards of its own: **Scan a bag** (the scanner's viewfinder, small) and **All
  coffees** (the nine Contours at row size, 3 × 3).
- The card in focus: 160 × 171, light-mode (`#f2f2f2`, black ink), raised. Neighbours: 84 %, the gaps kept at 16,
  **solid and darkened**: a black layer over the whole card (`.shade`, opacity 45 % at a neighbour, 70 % beyond), never
  the card's opacity, so nothing shows through (his "opaque and faded out").
- Names on one line everywhere, ellipsis if one ever runs long (none do at 136 px).
- The bar acts on the card in focus, never with the alarm: **Details** + **Choose Pink Bourbon** (sets the coffee,
  clears `viewing`, back to the sentence); **Scan a bag**; **See all coffees**. Tap a neighbour: it springs to the middle;
  tap the card in focus: it does what the bar says (a coffee opens its page).
- A shot opens on an end card with `order.viewing` = `"~scan"` / `"~library"` (`END` in carousel.tsx).

**Figma.** `Coffee card` with `Mode = Dark | Light` as before; add `Kind = Coffee | Scan | Library`. Side cards: the
card at 84 % with a black rectangle over it (fill #000, 45 %, same radius), not layer opacity.

## Library

Title "Your coffees" (40), the coffees you have, then "Had before" (17/24, 56 %) and the rest of `ALL_COFFEES`. It
scrolls between the top row and the bar. Tap → `set({viewing})`, `go("coffee-info")` (its back returns here). Bar:
**Scan a new bag**. The settings button sits top right (`<Avatar ground="black" />`).

## A new bag

- `scan`: "Show me **the label** on your bag" (the kit's Sentence, "the label" white). Bar **Scan the label**; tapping
  the frame does the same. Close (×) goes back.
- `scan-reading`: "**Reading** the label…"; the corners close in on the bag (scale 0.8, the kit's spring). A full-width
  **Cancel** key where the bar is. Live, it moves on to `scan-found` after 1.8 s; frozen frames never do.
- `scan-found`: Kiambu AA's Contour builds out of its core (Contour's Motion: 520 ms a ring, 60 ms apart, core first,
  ease 0.2 0.8 0.2 1; still = drawn whole). The name 40, "Northline Roasters · Kiambu, Kenya", "Washed, light roast",
  **Set to 94° · 45 s · Medium-fine** (white), `coffee.why`. Bar: **Scan again** (Key) + **Use this coffee**
  (`addCoffee(SCANNED)`, `set({coffee: SCANNED})`, to the sentence).
- The bag is a flat rounded rectangle (`#222` on `#141414`), nothing drawn on it. No photo, no glow.

## Calls I made (redirect me)

- The carousel's end order is Scan a bag, then All coffees.
- No settings button on the scan views: the camera is a task with a close key, and a gear there reads as camera settings.
- The library marks the coffee in your order (light-mode card / stroke), not every coffee you have.
- The scanner's button "Scan the label" stands in for auto-detection.

## Asks

- **The skins still import `FieldCard`** (src/round4/skins/glass/frames.tsx). Field is a pruned look; once the
  component sheet drops it, delete `FieldCard` and `field.ts` here.
- **The settings button on black under Lit glass** renders as a white disc with its gear invisible (the skin styles
  `[data-part="avatar"]` for the sheet only). Pages with no sheet use `<Avatar ground="black" />`.
- **`library=` on the live route** would let `/r4/phone?view=library` show the long library (the canvas shots already can).
- **The coffee in the machine** isn't shown on cards (corner words are out). If it matters, it wants a place outside them.
