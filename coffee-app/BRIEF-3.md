# Ondo, round 2's second track: the coffee, seen eight ways

Round 2 has two tracks on one canvas. Four agents are drawing **Home** in four looks (`BRIEF-2.md`). Eight, one per
direction, draw **the coffee**: a visual system that shows what a coffee is, used wherever the app shows the coffee
you're having (the scan's result, the coffee in the machine, Home's coffee row, the library of coffees he's had).
The winner later drops into whichever Home direction he picks.

## What he asked for (his words)

> "The main thing I'm talking about is showing what the coffee is. Let's keep it focused around that, and maybe the
> settings of the machine can just be reflected. Just say something like 94°, 28 seconds, at whatever grind. That's
> based on things like the roast, the kind of coffee, and all of that."
>
> "One way we can do this is with some sort of radar chart or spider chart, combined with gradients and color. Maybe
> we can explore a few other interesting directions… flavor wheels, some sort of slider row, a kind of blob, maybe a
> two-axis map, giving color some sort of meaning. Roast levels, the family, and this is a sort of visual system."

And from round 1, about showing coffees:

- "Simply having vector art may not be super useful." The illustrated bag motifs are out.
- On the Studio objects bag cards (he loved the idea): the bags "look generated"; it must look made in Figma; map the
  coffee's visualisation to its qualities.
- On Taste you can see's colour discs: "really interesting, but let's make it less coffee looking… a visualization
  that looks a lot like this in some way but represents the coffee better." (Not brown liquid: character.)
- On the Roaster's print bag cards: interesting, "a visualization rather than listing", but poorly executed.
- "Stay away from dither as a whole." No skeuomorphic props. Glass and refined surfaces only if subtle.

## What a mark says, in this order

1. **What it tastes of:** its flavour families in proportion (`coffee.families`), and its notes as words where
   there's room (`coffee.notes`, strongest first).
2. **The shape of its taste:** five measures, 0–1 (`coffee.taste`: acidity, sweetness, body, bitterness, aroma).
3. **How deep it's roasted** (`coffee.roast`: light, light-medium, medium, medium-dark, dark).

The machine's settings are **not** drawn in the mark. They're one quiet line beside it, already in the shared screens
(`settingsLine(coffee)`: "94° · 45 s · Medium-fine"), set from the roast and process (`coffee.why`: "Hotter and finer
for a light roast").

## The visual system everyone shares (`src/coffee/data.ts`)

**Colour, built on colour theory after his gradient references.** His verdicts (17 December): "the brown is really
ugly"; "your choice of colors in general is just really bad… gradients within the same color, variants of the same
color, or colors closer to each other on the wheel… colors too far apart give a very muddy middle; you need a color in
between that complements them". So:

1. **One wheel, in tasting order.** The families sit round the hue wheel the way their flavours neighbour, so related
   flavours are neighbouring colours: lemon (citrus) · aqua (tea & herbal) · navy (roast & spice) · indigo (berry &
   wine) · lilac (floral) · wine (caramel & cocoa) · raspberry (fruit).
2. **Ramps shift hue as they deepen** (pale and a touch warmer, deep and cooler), in OKLCH, so no ramp ever greys.
   Pale and deepen only with `tone(family, t, dark)` (0 pale, 0.5 colour, 1 deep).
3. **One gradient per coffee: `coffeeStops(coffee, dark)`.** Its families run lightest to deepest, each holding its
   colour in its share. Neighbours on the wheel blend straight; far-apart ones (lemon with lilac, raspberry or indigo;
   aqua with raspberry or indigo) meet through white, as his Gemini, Libra and Pisces strips do. The roast sets how
   deep the whole gradient sits (`roastDepth`). `coffeeTone(coffee, x, dark)` gives one colour along it (0 lightest,
   1 deepest) for rings, steps and bands. **Use these for every gradient and every stepped colour**, so a coffee
   looks the same in every form, and never blend two family colours yourself.
4. **Flat colours** (`familyColour`, a family's own colour) are for keys, dots and words' marks. Where a form puts
   families side by side as flat fields, take each field from the coffee's gradient (`coffeeTone` at that family's
   place) so neighbours always agree.

| Family | Colour (light / black) | Ramp on white, pale → colour → deep | Ramp on black |
| --- | --- | --- | --- |
| Citrus | `#F9E44D` lemon | `#FDF8C1` `#F9E44D` `#F1C623` (gold, never olive) | the same |
| Tea & herbal | `#4AD8C1` aqua | `#D1FDEE` `#4AD8C1` `#00818C` (teal) | the same |
| Roast & spice | `#112359` navy / `#2F72B1` denim | `#DDE9F9` `#112359` `#10163A` (blue all the way, never slate) | `#DDE9F9` `#2F72B1` `#4158A1` |
| Berry & wine | `#5E52DA` indigo / `#817FFF` | `#E2E6FF` `#5E52DA` `#412189` | `#E2E6FF` `#817FFF` `#7151D3` |
| Floral | `#CB9EF1` lilac / `#D5A7FB` | `#F9E7FF` `#CB9EF1` `#7A4ABA` | `#F9E7FF` `#D5A7FB` `#7A4ABA` |
| Caramel & cocoa | `#932070` wine / `#AF3679` | `#FFDDEB` `#932070` `#681053` | `#FFDDEB` `#AF3679` `#97317C` |
| Fruit | `#F25776` raspberry / `#F86680` | `#FFE8EB` `#F25776` `#A52051` (pink, never salmon) | `#FFE8EB` `#F86680` `#B02053` |

**On black, nothing sinks.** Black has its own, lighter steps (the navy becomes a denim blue), so every tone any
coffee uses keeps 3:1 against the black, and a dark roast on black is rich colour, not a darker one. Don't add rims,
edges or a different ink for one coffee: if something won't read, tell me and I'll fix the engine.

The flat colours pass the dataviz validator on every pair (on white: colour-blind 9.1, normal 20.1; on black: 8.4 and
15.8, all at 3:1 or more). The families that share a coffee stay apart for colour-blind eyes at that coffee's roast
(9.1 or more on white, 8.5 on black). Marks still always carry words. The nine coffees' gradients and the ramps, on
white and black: `/tmp/ondo-r2/palette/ts-strips.png`. Look at it before you start.

- **A roast is how deep** (`ROASTS`, on the navy ramp from pale ice blue to `#112359`, and `roastDepth`). You choose how depth
  shows (a deeper tone of the family colours, a deeper ground, a ring, a scale), but a light roast must read light and
  a dark one dark.
- **The measures are its shape** (`ATTRIBUTES`, each with plain ends: Soft ↔ Bright, Dry ↔ Sweet, Light ↔ Full,
  Mild ↔ Bitter, Quiet ↔ Fragrant).
- **Two axes for maps:** `coffee.axes.bright` (rich 0 → bright 1) and `coffee.axes.wild` (clean 0 → wild 1, from
  the process).
- **The same meanings carry on:** his rating arc, later, runs sour (citrus's lemon) through a perfect middle to
  bitter (the roast's ink). Don't invent hues; shape, blend, layer and deepen these.

**The nine coffees** (`COFFEES`): the three the prototype brews (`THREE`: Geisha, Hambela Natural, Pink Bourbon
Thermal Shock, the long name is the test), then six more for the library, from light, washed and floral (Kiambu AA)
to dark, wet-hulled and spicy (Gayo Wet-Hulled). Every mark must work for all nine, on white and on black; Gayo on
black is the hardest.

## The directions (read them all, so yours stays distinct)

1. **Radar** (`radar`): his own first idea. The five measures as a polygon on five spokes, filled with the family
   colours as a gradient. Try e.g. a hairline spider with a gradient fill; a rounded petal radar (each spoke a
   petal); the coffee over the shape of your usual one, faint.
2. **Wheel** (`wheel`): a flavour wheel. All seven families round a ring; this coffee lights the ones it tastes of in
   proportion; its notes set on the arc glyph by glyph (his radial rule in my-taste); the roast in the hub or as the
   ring's depth.
3. **Sliders** (`sliders`): a row of scales, like a cupping form or a mixing desk: where it sits on each measure, its
   families as colour on the thumbs or tracks. At row size it becomes tiny bars that still tell the nine apart.
4. **Blob** (`blob`): one closed organic shape: its outline from the five measures (a smooth curve through the radar's
   points), filled with its family colours blending, its roast as depth. A crisp edge: never a glow or a halo.
5. **Map** (`map`): a two-axis map, Bright ↔ Rich and Clean ↔ Wild. This coffee is a point among the others; the
   regions are tinted by family. At hero size the whole map, at row size a tiny map with a dot. The library may
   become the map (add it as an extra frame).
6. **Colour** (`colour`): the coffee as colour alone, no chart: its families as hues in proportion (bands, a
   gradient, a ring, a chip), its roast as depth. It also owns the colour system: show the palette as a system
   (families × roast depth) and put any improvement to the shared palette in your NOTES.md (don't edit `data.ts`).

### Two more: gradient systems (his references, 17 December)

He sent four pictures: "maybe we can use gradient systems like this as a visualization". Look at them first:

- **Ref 1, stepped contours:** organic shapes made of nested rings, each ring a flat step of colour, pale at the edge
  and deep at an off-centre core, so each one leans. `/tmp/ondo-r2/refs/contours.png`
- **Ref 2, soft orbs:** two or three soft-edged circles overlapping, offset, one hue each, numbered like specimen
  plates. `/tmp/ondo-r2/refs/orbs.png`
- **Ref 3, aura cards:** a card filled with soft concentric rings round one centre that sits high, low or in the
  middle, with a big number and a name printed at the foot. `/tmp/ondo-r2/refs/aura.png`
- **Ref 4, band strips:** tall strips of colour bands blending into each other, white seams between some, labelled at
  the foot. `/tmp/ondo-r2/refs/strips.png`

What they share: the gradient is the object itself, many of them side by side as one family, a set you'd collect.

7. **Contour** (`contour`), from refs 1 and 2: the coffee as an object made of stepped colour.
   - **The Mark: stepped rings,** after ref 1. Nested outlines, each a flat step, from the palest at the edge to the
     deepest at the core. A starting encoding (make it better): the steps run through its families, weakest at the
     edge to strongest at the core, in proportion to their weights; the roast sets how deep the core goes; the
     outline comes from the five measures; the core's offset from `axes` (where it leans says how it tastes).
   - **`contour-orbs`,** after ref 2: two or three soft circles, one per family, sized by weight, the smaller ones
     offset the way its taste leans, the softness a Figma layer blur.
   - One more of your own (e.g. `contour-smooth`, the steps blended; or a two-step version for the row size).
   - Stay distinct from Blob (one outline filled with flat lobes) and Radar (spokes): the rings are the signature.
8. **Aura** (`aura`), from refs 3 and 4: the coffee as a field of colour on a card, a print you'd keep.
   - **The Mark: an aura card,** after ref 3. A rounded card filled with soft rings of its families round one
     centre (radial gradients), the core its strongest family at its roast's depth. A starting encoding: the
     centre rises for bright coffees and sinks for rich ones; the rings are crisp for high acidity, wide and soft for
     a full body; the field at the card's edge is its weakest family. At hero size, its notes may be printed straight
     on the field in the ink (words on the picture, never a band).
   - **`aura-bands`,** after ref 4: the cup as it unfolds, in bands. First sip (aroma and acidity: its brightest
     family), then the middle (sweetness and body), then the finish (bitterness: the roast's depth), each band sized
     by weight. It can run left to right in a landscape box.
   - One more of your own (e.g. `aura-steps`, the rings as crisp flat steps).
   - Stay distinct from Colour (Albers squares; flat chips, strips and discs): softness and the field are the
     signature.

**For these two, rule 2 changes in one place:** soft edges, layer blur and radial gradients are allowed, because he
asked for them, as long as the field is the mark itself, held inside its own shape or card on a plain white or black
ground. Still never a glow behind or around anything, no white or light core (the core is its strongest family, or
its roast), no haze spilling past a card, no vignette, no dither, no noise beyond Figma's faint Noise.

**Keep the colour meaning something inside a gradient.** Every gradient, ring, band or step comes from
`coffeeStops` / `coffeeTone`. Never blend two family colours yourself, in sRGB or OKLab: that's what made the mud.
On black use the `dark` variants. Opaque colours only, never translucent layers (they turn to mud on black). In Figma
the stops are a gradient fill's stops (they're dense on purpose, so Figma's sRGB blending stays true), and each
family's ramp is a colour variable collection with a light and a dark mode.

## What you make: your folder, and only that

Everything goes in **`src/coffee/<folder>/`** (a stub is there: `Mark.tsx`, `index.tsx`, `<folder>.module.css`,
`NOTES.md`). Add files there freely. **Touch nothing outside it**, not even the shared screens (if one needs a change,
say so in your report). CSS modules only. Installed: `react` 19, `motion` 11 (`motion/react`), the fonts in
`BRIEF.md`.

### `Mark.tsx`

`export function Mark({ coffee, size, w, h, dark, still }: MarkProps)` fills a `w × h` box: `hero` 354 × 260 (the
coffee's page, the scan's result), `card` 171 × 128 (the library's grid), `row` 48 × 48 (Home's coffee row). At each
size, show what reads at that size: drop the words and fine lines as it shrinks, but the row size must still tell
the nine apart. On `dark`, use each family's `dark` step. Draw in SVG and CSS. With `still`, nothing moves.

### `index.tsx`: your row on the canvas

`export const direction: CoffeeDirection = { id, name, idea, Mark, frames }`; keep `id`, `name` and `idea` as the
stub has them. The frames (ids in `CV_FRAMES`, `src/coffee/types.ts`; helpers in `src/coffee/frames.tsx`):

- **The coffee:** `trio` (`trioFrame(Mark)`, or your own with the same id: the three at hero size, with their words),
  then **two or three variants of your form** with your own ids (e.g. `radar-petals`), each showing the three coffees
  the same way, so he can vote on each.
- **System:** `system`, your key. How a coffee becomes the mark (families to colour, measures to shape, roast to
  depth), drawn, with the nine coffees small as the proof. A designer's spec frame: the thing at 1×, small
  inspector-style captions (`Spec` from `src/board/Board`), no paragraphs. Then `sizes` (`sizesFrame(Mark)`).
  Optional `motion`: the mark changing from one coffee to the next, a live loop that `still` freezes (how it
  appears when the scan finds the coffee).
- **In use:** `found`, `in-machine`, `home`, `library` (`inUseFrames(Mark)`, the shared neutral screens). Leave them
  as they are; your mark is the only thing that differs from row to row.

### `NOTES.md`

The encoding in a few lines (what drives what); the mark as a Figma component (a variant per size) and how one is
drawn for a new coffee (the vector paths, the gradient types and stops, the effects); what you'd change in the shared
palette, if anything.

## The rules

1. **Made in Figma.** Only what Figma draws natively: vector paths, ellipses, rectangles, solid and gradient fills
   (linear, radial, angular, diamond), strokes, layer and background blur, drop and inner shadows, a faint Noise.
   No canvas, WebGL or shaders, no images, no dither, no 3D. **No illustration:** no beans, cups, drops, leaves or
   drawn fruit; a family is a colour, never a picture.
2. **Colour means something.** Only the family hues, roast depth and the ink. Gradients run colour to colour inside a
   shape; never from white or light at the centre outward (that reads as a glow), never a halo, haze, vignette or
   pool of light around a shape. No new hues, no orange, no beige, no brown.
3. **Words.** Inter only, Regular 400 and Semibold 600. Labels wear the ink, never a family colour (the colour sits
   beside them as a mark). Words on a curve go glyph by glyph (SVG `textPath`). No grey uppercase labels.
4. **True and legible.** The same data always draws the same mark, and a mark never lies (0.1 bitterness can't look
   bitter). The nine are told apart at card size; the row size still reads. Check the hardest cases: Gayo (dark,
   roast and spice) on black, Kiambu (bright, washed), Pink Bourbon (the long name).
5. **Calm.** One mark. No chart junk: gridlines only as hairlines and only if they help, no number on every spoke, no
   legend inside the mark (the `system` frame is the legend). Beautiful, not a dashboard: he wants "a much more
   beautiful variant" of each chart form.

## How to verify (do all of it, then look at every picture)

```sh
npm run typecheck
npx vite build
node tools/shoot.mjs board r2-<folder>   # every frame + the row → /tmp/ondo-shots/board-r2-<folder>/
```

Open every PNG. Check the nine in `library` and `system`, the black band in `sizes`, and the row size on Home. Fix
anything clipped, blank, misaligned, overlapping or off-rule, then shoot again. Never start a dev server
(`npm run dev`, `vite`, `vite preview`), never install packages, never write `data/`. `tools/shoot.mjs` must print no
page errors.
