# Ondo, round 3: materials (a design system over his direction)

Round 3 builds David's own direction (BRIEF-4.md). His Figma sets it: a black phone; a pale top sheet holding the machine and its three circles; a sentence you edit word by word; Brew and the alarm. Each part of the app has looks of its own.

He liked where it was going, then asked for one more layer:

> "For some of the UI elements, like some of the buttons, I also want you to explore some new skeuomorphic design system variants. It would also be sick to use some sort of glassy buttons. I know that at Wealthsimple, we have glassy buttons that aren't like native glass. Using something like that and building it in Figma could be interesting… It doesn't have to be all gray and black and kind of monochrome, although that's an interesting one… explore this new skeuomorphic attempt with elevation, segmented controls, and things like that."

A **material** is one design system's surfaces, laid over the whole app: the buttons, keys, circles, segmented controls, cards and the sheet. The **Material** pill picks one, on every screen. "Flat" is his Figma as drawn. You make new ones.

## How a material plugs in

- **Your folder.** You own `src/round3/skins/<yours>/`. Its `index.ts` exports `skins: Skin[]` (`src/round3/types.ts`: `id`, `label`, `note`, optional `frames` and `shots`) and imports your `skin.css`. That's a plain global CSS file, not a module.
- **How a material styles the app.** Every rule sits under the phone's `[data-skin="<id>"]` and targets the kit's parts by their `data-part`:

  | Where | `data-part` values |
  |---|---|
  | The sheet | `top-sheet`, `machine`, `avatar`, `lead`, `circles`, `circle` |
  | The bar | `bar`, `primary` (Brew, Next, Done…), `alarm` (`data-on` when a time is set) |
  | Words | `sentence`, `word` (a word you can change) |
  | Controls | `key` (a secondary button: − and +, Now; `data-ground="black"`/`"sheet"`, `data-on`), `segmented` and its `segment` (`data-on` on the picked one) |
  | Coffees | `card` (a coffee card), `carousel` |
  | Opened controls | `level-ruler`, `level-jug`, `level-dial` |

  A press is `:active`; disabled is `:disabled`.
- **Shared parts for anyone building.** The kit (`src/round3/kit/index.tsx`) has `Key` and `Segmented` for every part to build from. The parts still being built will carry the same tags.
- **The coffee's colours.** The phone carries the coffee in the order as CSS variables: `--coffee-pale`, `--coffee-mid` and `--coffee-deep` (its steps on black), `--coffee-pale-light` and `--coffee-deep-light` (on white), and `--coffee-gradient` (its whole gradient, lightest to deepest, as a `linear-gradient`). They change when the coffee does.
- **Keep his frame.** Restyle the surfaces. Don't move or resize his layout: the sheet, the circles' row, the sentence and the bar stay where he put them. A shadow or a lip may reach a few px past an edge, never more. Never touch the machine photo itself.

## Colour

He opened the door: it "doesn't have to be all gray and black". Colour may come from:

1. **The coffee's own gradient** (the variables). Then the app wears the coffee you're making: the main action, a lit key or the sheet's edge, say. BRIEF-3.md explains the system. Don't mix new blends from it.
2. **At most one product colour per material, with a reason only this product has.**

Never orange (amber included), beige, cream, ivory, brown, clay, terracotta, olive or sage, and no brown-grey text. Colour means something: put it on the main action or the picked state, not everywhere.

## What every material delivers

1. **Two or three materials**, each a whole system, named by what they are ("Soft", "Mint glass", never "Option A").
   - The note is one line on its idea.
   - Make the members truly different from each other, and from Flat.
2. **Everything it restyles, in every state:**
   - Brew (rest, pressed, disabled);
   - the alarm (off, lit);
   - the circles (rest, open, locked while brewing);
   - the keys (− and +, at rest, pressed and disabled, on black and on the sheet);
   - a segmented control;
   - the avatar and Home's pill;
   - the coffee cards;
   - the sheet's own elevation over the black.
3. **A component sheet in `frames`.** Each material gets one frame, its `group` the material's label, about 1200 × 900. It shows every element above in every state, on black and on the pale sheet: the design system as a Figma page would lay it out. Name the layers' recipe beside each, small.
   - Add one frame for depth (elevation levels: resting, raised, pressed).
   - Add one for colour (the material with three coffees, so the colour changes are visible).
4. **The phones on the canvas.** The default shots (Home, the sentence, Cups, the water stops, Coffees, Brewing) draw your material automatically. Give `shots` only if you need others.
5. **`NOTES.md`: each element's Figma recipe, buildable natively in Figma (2026).**
   - The layers, fills and gradient stops, and strokes (inside or outside, with their width).
   - Drop and inner shadows, with x, y, blur, spread, colour and opacity.
   - Layer and background blur; Figma's Glass effect with light angle and intensity, refraction, depth, dispersion and frost; Noise and Texture.
   - The variables per mode, if the coffee drives colour.
   - If CSS can't match Figma (or the reverse), say so and how you approximated it.

## Taste (his rules)

Read `~/.claude/skills/design-fundamentals/SKILL.md`, then `~/.claude/skills/my-taste/SKILL.md`.

- **No pool of light.** No radial glow, spotlight, vignette or glow behind a button. Depth comes from a tight contact shadow plus a faint wide one, and a highlight where light really hits. No one big blurry shadow.
- **Function first.** Every highlight, rim and bevel does a job: it says raised, pressed, picked or lit. No decorative texture, wordmarks, engravings, fake screws or ticks.
- **Subtle, not shiny.** In round 1 he loved Studio's "soft, Airbnb-like new-skeuomorphic" buttons and pill taste-check buttons. He called its taste knob "too shiny", and he wants it to look made in Figma. Subtle glass is fine.
- **Selected states the established way.** Never a ✓ badge, a corner arrow or any corner icon to say "picked". Use a stroke, a change of colour, or invert it: on black, the picked card turns into a light-mode card. Focus and size can lead too (the bigger centred card is the pick).
- **One action leads.** The primary style appears once per screen.
- **Answer the press.** A press answers at once (within 120 ms: `:active` changes, no waiting transitions).
- **Type stays plain.** One face, Inter Medium and Regular. Don't restyle the words except their ink.

## Rules for you, the agent

- **Your folder only.** Edit nothing but `src/round3/skins/<yours>/`. If you need a kit change, a new `data-part` or a tag on someone's element, work around it with what's tagged and write it under Asks in your NOTES.md.
- **No installs, and never start a dev server.** David's `data/*.json` files are his.

## How to check

Run these from your clone:

```
npx tsc -p tsconfig.app.json --noEmit
npx vite build
node tools/shoot.mjs board r3-skin                                   # every material's phones + frames → /tmp/ondo-shots/board-r3-skin/
node tools/shoot.mjs click <you>-<name> "/r3/phone?view=sentence&skin=<id>" "<selector>" …   # live, shot after each step
```

- **The live route** also takes `sheet=named` (a segmented control), `coffees=field`, `coffee=pink`, `make=latte`, `cups=8` and `when=now`.
- **Look at every PNG.** Check every state and the extremes (Pink Bourbon Thermal Shock, Gayo on black, a disabled key). Fix anything clipped, misaligned, muddy or off-rule, then shoot again.
- **Prefix your click names** with your folder, since the shots folder is shared.

Reply in about 150 words:

- each material in a line;
- what you'd recommend, and why;
- the Asks;
- the shot paths to look at first.
