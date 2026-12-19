# Bold illustration

A friendly expert.

Clean white, big black type, and one drawing on every screen that tells you what the machine is doing. The drawings
are a strict system (one line, two flat colours plus ink, one hard shadow), so the machine, the three bags, the cup,
the jug and the waves all look made by the same hand. Character lives in the drawing and the line of copy, never in
a face. The app's one colour is the green of the machine's ring: the ring lights only for state, so the app speaks
in the light the machine does. Green on the phone always means "the machine is ready, or on it", nothing else.

## The drawing rules (the signature)

| Rule | Value |
| --- | --- |
| Line | ink `#0E0E0E`, one even weight: **3 px** on drawings ≥ 64 px, **2 px** below and on UI. Round caps, round joins |
| Fills | flat only: `paper` white, `mist` `#E6E6E6` (glass, water, the bay), `ring green` `#1ED46A` (only light and the one highlight), ink (coffee, smoked glass). Bag colours appear only inside bag drawings |
| Hard shadow | the silhouette, offset **−6, +6** (2 × line), 0 blur, ink 100 %. Below 64 px: −4, +4. Below 40 px: none |
| Corners | boxes in a drawing `6` (2 × line); everything round is a true circle or a half-pill |
| Geometry | front view, symmetric, built from rects, circles, arcs and one curve per part. No faces, no texture, no wordmarks |
| Water / glass | mist fill under an ink wave line, white glints as two short strokes |
| Missing | a **dashed** line (`6 5`) means "something is missing": the empty cups past the water, the dry tank, a disabled Brew |

## Variables (Figma: collection `ondo/bold`, one mode; bag colours are a `bag` collection with three modes)

| Variable | Value | Role |
| --- | --- | --- |
| `ink/1` | `#0E0E0E` | type, every line, every shadow |
| `ink/2` | `#3D3D3D` | body copy |
| `ink/3` | `#6E6E6E` | metadata |
| `ink/4` | `#A3A3A3` | disabled labels |
| `paper` | `#FFFFFF` | ground, drawing fills |
| `mist` | `#E6E6E6` | glass, water, wells, the sunk track |
| `green` | `#1ED46A` | the ring light; the primary button; the brew progress |
| `bag/label` | `#F2D649` · `#4B3FD9` · `#F0468C` (modes geisha · hambela · pink) | inside the bag drawing only |
| `bag/ink` | `#141414` · `#FFFFFF` · `#141414` | the bag's motif |

## Text styles

| Style | Font | Size / line | Tracking | Use |
| --- | --- | --- | --- | --- |
| `head/xl` | Bricolage Grotesque 800, width 92 | 64 / 60 | −3 % | the timer, the one figure |
| `head/l` | Bricolage Grotesque 800, width 92 | 44 / 44 | −2.5 % | the state headline on Home |
| `head/m` | Bricolage Grotesque 800 | 28 / 30 | −1.5 % | sheet titles, bag names |
| `head/s` | Bricolage Grotesque 700 | 22 / 26 | −1 % | levels' figures, the taste word |
| `ui/body` | Figtree 450 | 17 / 24 | 0 | the line of copy |
| `ui/label` | Figtree 650 | 17 / 20 | 0 | buttons |
| `ui/small` | Figtree 600 | 15 / 20 | 0 | control labels, chips |
| `ui/meta` | Figtree 500 | 13 / 16 | 0 | captions |

All figures: `font-variant-numeric: tabular-nums` (Figma: OpenType → Tabular figures).

## Effect styles

| Effect | Figma |
| --- | --- |
| `shadow/hard-ui` | Drop shadow x −4 y 4 blur 0 spread 0, `ink/1` 100 % |
| `shadow/hard-draw` | Drop shadow x −6 y 6 blur 0 spread 0, `ink/1` 100 %, on the drawing's group (Figma unions the silhouette) |
| `shadow/hard-small` | Drop shadow x −4 y 4 blur 0, on drawings 40–64 px |
| `scrim` | a rectangle fill `ink/1` 40 % behind a sheet. No blur, no glow |

## Radii, spacing

- Radii: `draw` 6, `control` 16 (buttons, chips, tracks), `card` 20, `sheet` 28 (top corners), round buttons full.
- Spacing: 4, 8, 12, 16, 24, 32. Page margin 20. Gaps inside a group 8–12, between groups 24–32.

## Motion

| Token | Value | Figma Motion |
| --- | --- | --- |
| `press` | 70 ms linear into the shadow (translate −4, 4; shadow → 0, 0) | keyframe x/y + drop-shadow offset |
| `release` | spring stiffness 700, damping 30 (≈ cubic `0.3, 1.6, 0.5, 1` 220 ms) | spring easing |
| `sheet` | spring 420 / 38, from the bottom edge under the Brew row; scrim fade 160 ms | spring on y |
| `steam` | 2.4 s loop, three lines staggered 0.4 s, y −12, opacity 0 → 1 → 0, ease-in-out | loop keyframes |
| `fill` | the carafe's coffee and the ring's arc follow the brew's progress, linear | keyframes bound to a variable |

Reduced motion: no steam, no press travel (the fill colour still changes), the sheet fades.

## Element recipes

- **Brew button (primary)**: auto layout h 60, fill `green`, stroke 2 inside `ink/1`, radius 16, `shadow/hard-ui`,
  label `ui/label` ink. Pressed: x −4 y 4, shadow 0 0 (70 ms), release spring 700/30. Appears once per screen.
- **Brew, disabled**: same frame, fill `paper`, stroke 2 **dashed 6 5** `ink/1`, no shadow and already sunk (x −4 y 4),
  label `ink/4`; the reason sits above it in `ui/small` ink with the drop glyph ("Add water to brew 2 cups").
- **Brew, brewing**: the frame sunk (no shadow), fill `paper`, a `green` rectangle inside at width = progress, labels "Pour 2 of 4" left and "3:12" right in `ui/label` tabular. A 60 × 60 secondary "Stop" beside.
- **Secondary**: fill `paper`, stroke 2 `ink/1`, radius 16, `shadow/hard-ui`, same press. Round 44 for close.
- **Cups**: eight 2 px cup glyphs, 40 px apart. Chosen: body filled `ink/1` (a full cup). Not chosen: paper. Past the
  water in the tank: dashed outline (and mist, if it was asked for: a cup it can't fill). Figure `head/m` "2 cups", caption `ui/meta`.
- **Taste**: 5 detents (Brighter · A touch brighter · Balanced · A touch richer · Richer). Track h 12 radius 6 paper,
  stroke 2; the span from Balanced to the thumb filled `ink/1`; thumb 36 circle paper stroke 2 `shadow/hard-ui`;
  while dragged the thumb sinks into its shadow. The word above in `head/s`.
- **Levels**: a 40 × 52 drawing (tank or hopper, its real level) + figure `head/s` "4 cups" + `ui/meta` "of water".
  Low: the drawing's outline goes dashed and the caption becomes the fix ("Fill the tank").
- **Bag card**: radius 20, stroke 2, `shadow/hard-ui`, the bag drawing (with `shadow/hard-draw`) at 96 px on the left,
  name `head/m` (wraps on word breaks), roaster `ui/small` `ink/2`, origin line `ui/meta` tabular, dial-in word with
  its mark (filled ring: Dialed in, half ring: Learning, open ring: New bag).
- **Sheet**: fill paper, top radius 28, stroke 2 `ink/1` on the top edge only, over `scrim`.
- **Machine drawing**: 200 × 290 at 1×; vectors in `draw.tsx` (hand-written SVG). The ring: stroke 6 `green` lit,
  `mist` off, dashed `green` scheduled, an arc (pathLength 1) while brewing.
- **App icon**: an `ink/1` tile (iOS corner), the machine's control front on: paper disc, a `green` ring (stroke 11 of 80),
  the paper cap with a 3 px ink line. No shadow on dark.
- **Live Activity**: paper card radius 24 on the lock screen, machine drawing at 46 px (no shadow), `head/l` timer,
  a 14 px track filled `green`. Dynamic Island: the ring as a trimmed arc + the time.
- **Care moments**: each is its drawing (jug, the bag, the descaler) at 100 px with `shadow/hard-draw`, a `head/m` line,
  one `ui/body` sentence in the expert's voice, one secondary button.

## Frames on the board

Screens: Home in Ready, Brewing, Needs water, Scheduled and Ready to pour, and the Brew sheet (bags varied).
Controls: brew-control, taste-control, cups-control, buttons-nav. Status: levels, bag-cards, care. Moments: pairing,
live-activity, taste-check, app-icon. Foundations: **drawing-rules** (the signature: line → fill → shadow → state, the
full set of drawings, the six rules), type, colour, materials, motion.
