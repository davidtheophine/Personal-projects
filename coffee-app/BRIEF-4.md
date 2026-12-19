# Ondo, round 3: the app in David's own direction

David has picked his direction for the app. It's in his Figma (David's Working Space, section 2763:51761). The coffees are drawn as **Contour** (`src/coffee/contour/`), the stepped rings from round 2. This round turns his frames into the whole app, and explores **directions within his visual system**: each part of the app in 3–4 looks he can switch between and vote on. It ends as Figma frames, built frame by frame, so motion matters less than the frames.

## His system: keep it

He drew three frames. The kit (`src/round3/kit/`) draws them exactly, and its header lists his numbers.

- **The phone.** Black, 402 × 874.
- **The top sheet.** Pale (`#f2f2f2`), with corners of 24 at the top and 40 at the bottom.
  - It holds the machine photo (`/r3/machine.png`), a 40 px avatar at the top right, and three 80 px grey (`#dfdfdf`) circles, 32 apart, centred.
  - It is 773 tall on Home, with the machine large and a 70 × 40 pill at the top left.
  - It is 580 tall once the sentence shows.
- **The sentence.** It sits under the sheet: "Make me **2 cups** of **Geisha** **today at 6:00pm**".
  - Set in Inter Medium 40 with normal leading.
  - The dim words are white at 38 %. The words you can change are white. **No bold**: white is what marks a word you can change.
- **The bar.** At top 799: Brew (52 tall, `#f1f1f1`, fully round, its word Inter Medium 16 in a black-to-grey fill), then the alarm (80 × 52, `#242424`, the clock icon). He marked it "key action".
- **The carousel.** Under the sheet from 606: cards of 160 × 171, white at 14 %, corners 16, 16 apart. He marked it "Coffee selection carousel".

**The rules for every look:**

- **Type.** One face, Inter, in Medium (500) and Regular (400) only. Size and white-versus-dim do the ranking. Use tabular figures.
- **Ground.** Black and the pale sheet, with true neutral greys and white at opacities.
- **Colour.** **The only colour in the app is the coffee's own: its Contour gradient** (`coffeeStops`, `coffeeTone`, `tone` in `src/coffee/data.ts`; BRIEF-3.md explains the system). Nothing else gets a hue: no accent, no green "ready", no orange, beige or brown.
- **Not the generated look.** No glow, pool of light, vignette or radial gradient. No small grey uppercase labels. No grey callout boxes. No emoji.
- **Selected states the established way.** Never a ✓ badge, a corner arrow or any corner icon to say "picked". Use a stroke, a change of colour, or invert it: on black, the picked card turns into a light-mode card. Focus and size can lead too (the bigger centred card is the pick).
- **Show how it works.** Anything tappable looks it. A state shows as a mark or a word, never only as fainter text.
- **Keep his layout.** Keep the sheet, the circles' row, the sentence's place and the bar where he put them. A look changes what's in them and how they behave, not his frame. If a look really needs to move one, say why in its note.
- **Motion.** Springs from the kit (`SPRING`, `springOr(still)`). Every frame must read when `still` is set (the canvas and screenshots): nothing may depend on an animation having run.

## The app

**The state.** `useOrder` holds the order: cups, coffee, drink, when, and levels per control.

**The views** (`src/round3/types.ts`, `View`; ids are for keeps):

| View | What it is |
|---|---|
| `home` | The machine large, then Brew and the alarm. Brew opens the sentence. |
| `sentence` | The sheet shorter, with the sentence under it. Each white word opens its editor: the count opens `cups`, the noun opens `drink`, the coffee opens `coffee`, and the time opens `when`. With no time set, a **+** at the end adds one; so does the alarm. Brew brews now, or schedules it if a time is set. |
| `cups` | The cup count (1–8): − and +, then Next, back to the sentence, now updated. |
| `drink` | Espresso, Americano, Cappuccino, Latte, Drip coffee, Steamed milk, on a **vertical cylinder wheel like iOS's picker**. The one in the middle is in focus; those above and below are dimmer and smaller. The noun follows the drink: "2 lattes", "1 espresso". Steamed milk drops "of Geisha". |
| `coffee` | The coffees, as a carousel of Contour cards. Tapping one picks it. |
| `when` | Now, or a day and a time. |
| `level-water`, `level-coffee`, `level-milk` | The three circles are Water (ml), Coffee (g) and Milk (ml) per cup, starting from the drink's amounts. Pressing one opens the sheet on it to set its level; pressing it again, or Done, closes it. |
| `brewing`, `scheduled`, `done` | After Brew. |
| `coffee-info` | One coffee seen big: its Contour at hero size with its tasting notes on it. |

**The parts.** The app is put together from **parts**, each in its own folder with its own looks:

| Part | Folder | What it draws |
|---|---|---|
| `sheet` | `src/round3/sheet/` | The top sheet in every view, plus the level views' bottoms |
| `sentence` | `src/round3/sentence/` | The bottoms of `home`, `sentence`, `cups` and `when` |
| `drink` | `src/round3/drink/` | The `drink` bottom |
| `coffees` | `src/round3/coffees/` | The `coffee` bottom |
| `brewing` | `src/round3/brewing/` | The `brewing`, `scheduled` and `done` bottoms, and what's on the machine's own display then |
| `words` | `src/round3/words/` and `src/coffee/contour/` | The `coffee-info` page, and the notes set on Contour |

**How a part plugs in:**

- **What it receives.** Each part gets `R3Ctx`: the view, the order, `set`, `go`, `brew`, `stop`, `progress`, `still`, and `look`, its own look's id.
- **What it exports.** `part` with `looks`, the first being the default; `shots`, the views it's photographed in on the canvas, once per look; and optional `frames`, close-ups of its own, whose `group` is a look's label.
- **The machine's display.** A bottom part may also export `MachineScreen`. It draws over the machine photo's own black display while one of its views is on. The kit's `Machine` places it; `displayBox` gives its size.
- **Where a Bottom draws.** It draws straight into the phone. Most use the kit's `Bottom`, `Sentence`, `Word` and `Bar`, but it may draw anything, including a page over the whole phone at z-index 5, as `words` does.

**Every look shows up twice:**

- on the **Round 3 canvas** (`/r3`): a row per part, a section per look, a phone per shot, each with a ✓ and a ✗;
- in **Round 3** (the phone), as a pill named after the part, on the screens that part draws.

The pill appears once a part has two looks or more.

## What a part agent delivers

- **Three or four looks** after "As drawn", or as many as the part needs to show truly different directions within his system.
  - Name each by what it shows (`ruler`, `fill`, `in-place`), never "Option A".
  - Each note says what it does in a line. The note is not printed on the work.
  - Keep "As drawn" as the look closest to his Figma frames. You may improve it.
- **Every look works in every view the part draws, and clicks.** The editors change the order; Next and Done go back; the sentence updates.
- **Shots** that show each look's key states, including the extremes: 1 cup and 8, the longest name (Pink Bourbon Thermal Shock), steamed milk (no coffee), no time set.
- **A `NOTES.md` in the folder.**
  - For each look: its idea, its tokens, and its Figma recipe (auto layout, the variables, the effects named in Figma's terms, the spring).
  - **Asks**: anything you needed outside your folder.

## Rules for you, the agent

- **Your folder only.** Edit nothing but your part's folder (the `words` agent: also `src/coffee/contour/`).
  - Don't edit the kit, `types.ts`, `data.ts`, `useOrder.ts`, `src/round3/index.tsx`, the canvas, the frame, or another part.
  - If you need one of those changed, work around it locally and write it under Asks in your NOTES.md.
- **No installs, and never start a dev server** (`npm run dev`, `vite`, `npm run preview`).
- **David's files are his.** Don't touch `data/comments.json`, `data/votes.json` or `data/notes.json`.
- **Read first:**
  - this brief;
  - `src/round3/` (the kit, types, data, `useOrder`, the six parts' "As drawn");
  - `~/.claude/skills/design-fundamentals/SKILL.md`, then `~/.claude/skills/my-taste/SKILL.md`;
  - his frames, at `../.context/research/r3/screens.png` from the prototype's folder (if your clone lacks it, the original is at `/Users/david.theophine/conductor/workspaces/personal-projects/hartford/.context/research/r3/screens.png`).

## How to check

Run these from your clone:

```
npx tsc -p tsconfig.app.json --noEmit
npx vite build
node tools/shoot.mjs board r3-<part>                    # every shot of every look → /tmp/ondo-shots/board-r3-<part>/
node tools/shoot.mjs click <part>-<name> "/r3/phone?view=sentence&<part>=<look>" "<selector>" "@x,y" "~x,y,dx,dy" …
                                                        # the live app, shot after each click or drag
```

- **The live route** takes `view`, a look per part (`sheet=`, `sentence=`, `drink=`, `coffees=`, `brewing=`, `words=`), `coffee=`, `make=` (the drink: `make=latte`), `cups=`, `when=now` and `still=1`.
- **Look at every shot.** Fix anything clipped, misaligned, blank or off-rule, then shoot again.
- **Check the extremes too.** Prefix your click names with your part, since the shots folder is shared.

When you're done, reply in about 150 words:

- each look in a line;
- what you'd recommend, and why;
- the Asks;
- the paths of the shots to look at first.
