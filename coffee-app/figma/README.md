# Ondo in Figma: the export

A read-only export of the Ondo design system and screens from the Figma file `JjYZ36KumcZZpcTq4FxorT`, taken on
2026-12-19. Only the Ondo pages, collections and styles are here.

## Files

| File | What it holds |
| --- | --- |
| `variables.json` | Both Ondo collections: name, id, key and modes, then each variable's id, key, name, type, scopes, code syntax, description and value per mode. Colours are `"#RRGGBBAA"` plus the raw `{r, g, b, a}`, and aliases are `{"alias": name}`. |
| `styles.json` | Every `Ondo/` paint, text and effect style, plus the `Handoff/` text styles, with all their properties and any bound variables by name. |
| `components.json` | Every component and component set on the Components page, with its id, key, name, section, description, size, property definitions (sets and standalone components only), variant values and a compact layer tree. `modes` on a record or tree node holds the explicit variable modes set there, as `{collection: mode}`. |
| `screens.json` | An index of every Ondo page with its screens and boards, plus a `legend` of the short keys used in the layer records. |
| `screens/<NN-page>.json` | One file per page. It holds the page's top-level nodes (`top`), then each screen (402 × 874) or board with its layers. Each layer record lists the variables, styles and component instances it uses (main name, key and variant) and its explicit modes (`modes`). Where nothing is bound, it gives raw colours, fonts and sizes instead. |
| `pages/<NN-page>-<section>.png` | One image of each top-level section or frame on each page, at 1×, capped at 3000 px on the long edge. |
| `pages/components-<section>.png` | One image of each section of the Components page. |

## Counts

- **Variables:** 76.
  - Ondo (mode App): 75 variables, 58 colour and 17 number.
  - Ondo · Icon ink (modes White, Black and Ink): 1 variable, `icon/ink`.
- **Styles:** 77.
  - Paint: 36.
  - Text: 30 (23 `Ondo/` and 7 `Handoff/`).
  - Effect: 11.
- **Components:** 285, across 22 sections.
  - 32 component sets.
  - 152 variants.
  - 101 standalone components.
- **Explicit modes:** all set the Ondo · Icon ink collection.
  - In components: 48, on 39 component roots and 9 inner layers.
  - On screens and boards: 125 instances.
- **Screens:** 114.
- **Boards:** 11 (Cover 1, Start here 6, Design system 4).
- **PNGs:** 69 (47 page sections and 22 Components sections).

| Page | Id | Screens | Boards |
| --- | --- | --- | --- |
| ↳ Ondo · 00 Cover | 2779:2136 | 0 | 1 |
| ↳ Ondo · 01 Start here | 2779:2137 | 1 | 6 |
| ↳ Ondo · 02 Design system | 2779:2138 | 0 | 4 |
| ↳ Ondo · 03 First run | 2779:2139 | 10 | 0 |
| ↳ Ondo · 04 Home & the menu | 2779:2140 | 10 | 0 |
| ↳ Ondo · 05 Making a coffee | 2779:2141 | 13 | 0 |
| ↳ Ondo · 06 Brewing | 2779:2142 | 16 | 0 |
| ↳ Ondo · 07 Taste check | 2779:2143 | 7 | 0 |
| ↳ Ondo · 08 Schedule & your brews | 2779:2144 | 10 | 0 |
| ↳ Ondo · 09 Coffees | 2779:2145 | 19 | 0 |
| ↳ Ondo · 10 A new bag | 2779:2146 | 7 | 0 |
| ↳ Ondo · 11 Settings & care | 2779:2147 | 18 | 0 |
| ↳ Ondo · 12 Lock screen | 2779:2148 | 3 | 0 |
| ↳ Ondo · Components | 2814:6281 | (in `components.json`) | |

Collection ids: Ondo `VariableCollectionId:2779:2150`, Ondo · Icon ink `VariableCollectionId:2794:9493`.

## One binding outside Ondo

Corner radius on 12 variants is bound to `radius/pill` from the file's **Harness** collection rather than Ondo's own
`radius/pill`. That variable is `VariableID:2425:2184`, with value 56 in both its modes, Light and Dark.

- **Primary set:** 8 variants.
  - Ground Black or Sheet.
  - State Rest, Pressed or Disabled.
  - Tone Default or Danger.
- **Bar set:** 4 variants.
  - Ground Black or Sheet.
  - Layout Primary or Key + Primary.
- **Design system:** the instance of these on the "Components" board.

Ondo has a `radius/pill` of its own (`VariableID:2779:2180`), also 56. Rebinding the 12 variants to it would look the
same. In the JSON these bindings show as `{"nonOndo": "radius/pill"}`.

Nothing else points outside Ondo. No other variables or styles do, there are no remote components, and no variable
aliases point to other collections.
