# Handover: put the Ondo design system into a Figma file and attach it to its screens

**For an agent working in another Figma file, from any computer.** That file already has the Ondo screens on its
pages. Your job is to write the Ondo design system into it (variables, styles, components) and attach it to those
screens: every layer bound to the same variable, style or component it uses in the original. Don't redesign
anything: the screens must look the same afterwards, only now driven by the system.

Everything you need is in this folder (`coffee-app/figma/` in `davidtheophine/personal-projects`), exported from the
original file (`JjYZ36KumcZZpcTq4FxorT`) on 2026-12-19. You don't need access to the original.

## What's here

| File | What |
| --- | --- |
| `variables.json` | 2 collections, 76 variables. **Ondo** (one mode, `App`): 75: `color/*` (grounds, sheet, ink, warn, danger, hairlines, the 7 flavour families in 5 tones each, 5 roasts), `space/*` (7), `layout/*` (5), `radius/*` (5). **Ondo · Icon ink** (modes `White`, `Black`, `Ink`): `icon/ink`. Each with type, scopes, description, code syntax and its values (hex + rgba, or an alias by name). |
| `styles.json` | 36 paint styles (`Ondo/Glass/*`, `Ondo/Sheet/*`, `Ondo/Well/*`, `Ondo/Coffee/<coffee>` and `Ondo/Coffee on black/<coffee>` gradients), 30 text styles (23 `Ondo/*` in Inter, 7 `Handoff/*` for the page chrome), 11 effect styles (`Ondo/Glass/*`, `Ondo/Well/*`, `Ondo/Sheet/Edge`). Paints include gradient stops and transforms; any variables bound inside a style are listed by name. |
| `components.json` | 101 standalone components and 32 component sets (152 variants): keys, names, sizes, descriptions, property definitions, variant values and each one's layer tree (auto layout, styles and variables by name, raw values where nothing is bound). |
| `screens.json` | the index: per Ondo page, its id, name and top-level items (sections, screens, boards), plus the legend for the short keys below. 114 phone screens (402 × 874) on pages 03–12, and boards on 00–02. |
| `screens/<NN-page>.json` | per page, every screen's layers with what they use. The keys are in `screens.json`'s `legend`; most used: `p` the layer's path inside the screen (names joined with ` / `), `t` type, `b` box relative to the screen, `fillStyle` / `strokeStyle` / `effectStyle` / `textStyle` style names, `vars` variables by property, `inst` the main component (name, key, set key, variant, props), `modes` explicit variable modes, `fill` / `stroke` / `fx` raw values where nothing is bound, `run` / `each` for runs of identical siblings. |
| `pages/*.png` | each page's sections as images (`<NN-page>-<section>.png`, and `components-<section>.png` for the Components page): what every screen must still look like when you're done. |
| `README.md` | the exporter's notes: counts, page ids, anything unusual. |

## Before you start

1. Load the Figma skills: `figma-use` always, and `figma-generate-library` (this is variables, styles and
   components). Read the figma-use rules: return values with `return`, one page switch per call
   (`await figma.setCurrentPageAsync(page)`), colours 0–1, load fonts before touching text, `setBoundVariableForPaint`
   returns a new paint.
2. Inspect the target file first, read-only: its pages, and any variables, styles and components it already has.
   **Match by name; never make a second "color/ground/black" or "Ondo/Glass/Light".** If the screens were pasted from
   the original, their instances may have brought copies of the components with them: check
   `figma.currentPage.findAllWithCriteria({ types: ['INSTANCE'] })` and their `getMainComponentAsync()` names.
3. Node ids differ between files. Find things by **page name, section name and screen name** (the screen frames keep
   the names in `screens/*.json`, e.g. `home · Ready`), then by the layer path `p` inside the screen. Fall back to the
   box `b` when two siblings share a name.
4. Fonts: Inter, styles `Regular`, `Medium` and `Semi Bold` (the export says `Semibold` where Figma's own name may be
   `Semi Bold`: check `listAvailableFontsAsync()`).

## The order

1. **Variables.** Create the two collections with their modes, then every variable with its exact name, type,
   scopes, description and code syntax. Set values in a second pass so aliases resolve. One code block per
   collection is fine; return the created ids and counts.
2. **Styles.** Paint, text, then effect styles, with the exact names (the `/` makes the folders). Bind the variables
   listed inside a style. Gradients: copy `gradientStops` and `gradientTransform` exactly.
3. **Components.** If the target already has them (step 2 above), keep those and only check names and properties.
   Otherwise rebuild them on a page named `↳ Ondo · Components`, from `components.json`'s layer trees, binding their
   styles, variables and explicit modes as you go; build sets with `combineAsVariants` and add the property
   definitions. Start with the small ones the others use (icons, `Menu button`, keys, `Circles`), then `Machine`, the
   coffee marks, the lock-screen parts.
4. **Attach to the screens**, one page at a time, one or a few screens per call (the code limit is 50 KB, so pass a
   screen's records, not a whole page's). For each layer record:
   - `fillStyle` → `await node.setFillStyleIdAsync(style.id)`; `strokeStyle` → `setStrokeStyleIdAsync`;
     `effectStyle` → `setEffectStyleIdAsync`; `textStyle` → `setTextStyleIdAsync` (load the node's fonts first).
   - `vars` → for `fills` / `strokes`, `figma.variables.setBoundVariableForPaint(paint, 'color', v)` and reassign the
     array; for numbers (`itemSpacing`, `paddingTop`…, `topLeftRadius`…, `width`…), `node.setBoundVariable(prop, v)`.
   - `modes` → `node.setExplicitVariableModeForCollection(collection, modeId)` (the Icon ink modes: White on dark
     glass, Black on light keys, Ink on the menu and back buttons).
   - `inst` → if the layer is already an instance, make sure it points at the right component
     (`node.swapComponent(component)` only when it doesn't) and set its `variant` and `props`. If it's a plain frame
     where the original had an instance, swap it for an instance of that component at the same box and parent index.
   - Raw `fill` / `stroke` / `fx` values mean nothing was bound in the original: leave them as they are.
   Return, per screen, how many records you applied and any you couldn't find.
5. **Check every page.** Screenshot each section and compare it with `pages/<NN-page>-<section>.png`: nothing should
   have moved or changed colour. Then count the bindings per screen and compare with the records.

## Known quirks

- A few layers on the design-system page and in components were bound to a `radius/pill` from another collection in
  the original (12 variants: 8 in the Primary set, 4 in the Bar set; flagged as `nonOndo` in the JSON). Bind them to
  **Ondo's** `radius/pill`: the same 56.
- Coffee pictures are each coffee's own gradient (`Ondo/Coffee/<coffee>`, and `… on black` for dark grounds). Keep
  each on the coffee it's named for.
- Colours are one OKLCH hue wheel; there is deliberately no brown anywhere. Don't "fix" a colour to look more like
  coffee.
- The pages also hold notes, arrows and screen names (the `Handoff/*` text styles, `Arrow label` instances): attach
  those too, they're part of the file's look.

## Done means

All 76 variables, 77 styles, 101 components and 32 component sets exist once each in the target, by the names above; every record in
`screens/*.json` is applied or listed as not found (with why); and every page looks the same as its PNG.
