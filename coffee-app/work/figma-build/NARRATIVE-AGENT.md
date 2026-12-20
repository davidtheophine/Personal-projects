# The narrative pages: Cover, Start here, How we got here

You build the three pages that explain Ondo as a whole. Read `BRIEF.md` (same folder) first, fully, then `story.md`
and `navmap.md` (the research: the point, how it works, the principles, the rounds, the decisions, David's words, the
navigation). Invoke `figma:figma-use` and `figma:figma-generate-design` and follow them. Load the Figma tools with
ToolSearch `select:mcp__mcplocker__figma__use_figma,mcp__mcplocker__figma__get_screenshot`.

Someone opening this file should get the whole idea in two minutes from these pages, then dive into the flow pages.
Plain words, generous space, big type for the main points, sticky notes for the reasoning. Dark canvas (#1E1E1E),
sections #2C2C2C, white type (Inter Semi Bold for headings, Regular for text), the annotation kit for notes, tags and
arrows (lib.js). No images except the machine component; no emoji; no decorative icons.

## ↳ Ondo · 00 Cover (2779:2136)

One frame `Cover`, 1920 × 1080, black: "Ondo" huge (Inter Medium), a line under it ("A companion app for a
grind-and-brew coffee machine"), and small at the foot: "Round 5 · 18 December 2026 · David Theophine" and "Start with
01 Start here". On the right, a real Home phone (phase 2) built from the design system, the same as page 04's
`home · Ready`, at 1:1 or scaled with `rescale`. Calm and centred on the type, nothing else.

## ↳ Ondo · 01 Start here (2779:2137)

Sections, left to right or top to bottom, each with a `sectionHeader` and notes:

1. **What Ondo is**: the point in 3–5 big sentences (who it's for, what the app is for, what it is not: not coffee
   discovery), plus `How it works` and `Rule` notes.
2. **How to read this file**: the legend: each sticky kind (an instance of each Note kind with its meaning), each tag
   (Variant, The pick, State, Key screen), a solid blue arrow with a label ("something you do"), a dashed grey one ("it
   happens by itself, or back"), the screen label, and the page list (every Ondo page with one line on what's there).
   Note that every flow page plays as a prototype (Present).
3. **How the app works, on one screen** (phase 2): a Home phone from the design system with callouts (thin #0D99FF
   leader lines + small labels) on the status bar, the menu button, the lead pill, the pale top sheet, the machine and
   its display, the three circles, the sentence (dim fixed words, white words you can change), the schedule key, the
   bar. Then the same for the menu (side sheet over dimmed Home).
4. **The app map**: every screen of round 5 as a small labelled box (a rounded rect, its name, its view id), grouped
   by flow (a column or cluster per flow, in flow order), with arrows for the main journeys from `navmap.md` (Home ↔ the
   menu as the hub; first run → Home; Home → make → brewing → done → rate → rated → Home; schedule; coffees → coffee →
   tune; scan → found → library; care; settings; lock screen from brewing). Each flow's cluster names its page ("→ 06
   Brewing"). This is a diagram, built from shapes and text, not screenshots.
5. **The principles**: the non-negotiables, one Rule note each (from story.md): one action and one highlight per
   screen; sheets over modals; black grounds; the pale sheet holds the machine; every editor is a wheel; the circles
   always show value and unit; Inter Medium and Regular only; colour only from the coffee's gradient + the soft warning
   yellow; Lit glass for buttons only, cards flat; never a pool of light, a ✓ badge, grey caps labels, brown, rooms.
6. **The coffee, as a picture**: a short explanation of the Contour mark and the colour wheel, with instances of the
   design system's coffee marks (phase 2), pointing to 02 Design system and 09 Coffees.

## ↳ Ondo · 13 How we got here (2779:2149)

The decision log: one section per round (Round 1 → Round 5, left to right, joined by grey arrows), each with a header
(the round, its date, its question) and notes: what we tried, what David picked, what he rejected and why (his words
verbatim, as `David said` notes), what carried forward. Then a last section **Where it stands** (what's settled, the
open questions as `Open question` notes). Text only, no images.

## Phases

- **Phase 1 (now)**: everything that needs only text, shapes and the annotation kit: all of 13, and on 01 sections
  1, 2, 4, 5 (+ the cover's type). Reply "phase 1 done" with the section ids and stop.
- **Phase 2 (when told the design system is ready)**: the Home phone on the cover, the annotated screens on 01 (3),
  the coffee marks (6), from `registry-ds-a.json` / `registry-ds-b.json` and the flow pages' phones (look at page 04's
  `home · Ready` to match). Check everything (BRIEF.md, "Quality bar") and reply with the summary.
