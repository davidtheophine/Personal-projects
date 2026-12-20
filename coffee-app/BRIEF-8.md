# Ondo, round 5: tie it together with a menu, and do his round-4 comments

Round 4 was the whole app, every flow, clickable, with ideas on a few key screens (BRIEF-6.md, BRIEF-7.md). David
voted on it and left 21 comments. Then he said:

> **"I feel like we have most screens but it is hard to discern sometimes how they all connect. Like how do I get to
> the screen with the coffees and how do I add a coffee without having to open the scheduler thing. I think we need
> to tie this all together with a menu. I like the idea of having a menu like what's on the X app or Wealthsimple.
> Instead of the settings button at the top right, let's move it to the top left and make it a menu button. This
> opens up a side sheet menu like Wealthsimple has on the home screen. … It should have all the main pages the user
> can navigate to that affect things about the machine like care, coffees, scheduler etc."**

Round 5 lives in **`src/round5/`**, a copy of round 4. Round 4 stays exactly as it was, comments and all. Never edit
`src/round4/`; read it to borrow from.

## What's already built for you (read it; don't change it)

- **Two kits.** The kit is `src/round5/kit` and the materials are `src/round5/skins`. Every phone carries
  `data-r5-phone`.
- **The status bar.** `Phone` now draws one, 62 tall, with 9:41 and the levels. `R5App` sets its ink: dark over the
  pale sheet, light over black. A part whose `noSheet` view still has a pale top lists it in `paleTop`; an idea uses
  `paleTop: true`.
- **The top row**, at `R5.top` (62), under the status bar. This is his comment: "On all screens we need more padding
  at the top that gives more room and pushed these buttons a bit more down."
  - **`MenuButton`** sits top left and opens the menu (`go("menu")`). It's on Home only.
  - **`BackButton`** sits top left too: a page's back key, the same glass with a chevron.
  - **`LeadPill`** (Home's "Ready" / "Needs water ›") is now at the top right.
  - The old settings button (`Avatar`) still exists, but **nothing should show it any more**: Settings is in the
    menu. Remove it from your views.
- **`PageTitle`**: a page's heading, 26/32 at `R5.titleTop` (118). This is his comment: "Header size across pages
  need to be made smaller." Every page with no sheet uses it, or the same size and place.
- **`Warning`**: soft yellow text on black (`R5.warn` and CSS `var(--warn)`, #EFD186, oklch 0.87 0.10 89: he found iOS's #FFD60A too saturated on black), Inter Medium 17/24. This is his comment: "Let's have a
  yellow warning text here." Use it wherever something blocks the main action or needs doing first. Never put yellow
  on the pale sheet: there it's unreadable. On the sheet, say it with an inverted circle, or in a line under the
  sheet.
- **`Primary` and `Bar` take `ground="sheet"`.** On a pale ground, a card or the sheet, the main action is black
  glass that keeps the coffee's gradient stroke. This is his comment: "These should be the primary black button and
  keep the gradient stroke."
- **Coffee cards have no glass.** This is his comment: "no glass on these cards. Reserve glass for buttons." A
  `data-part="card"` is now flat: his Figma's white at 14 %, and light mode (#f2f2f2, black words) when picked. A
  card that is a button for something new (Scan a bag) adds `data-glass` to keep its glass: "keep glass here but
  remove glass from the other frames of coffee cards."
- **Segmented hugs its words** (one line or two), so it never needs a fixed height.
- **The words.**
  - `data.ts` has `ofWord(drink)` and `whatWords(order)`. His "of -> with" on "1 latte of Geisha" gives:
    - "with" for latte, cappuccino and americano;
    - "of" for cups and espresso.

    Use them wherever an order is said.
  - **No rooms.** His "Let's not do this whole thing of connecting it in different rooms and setting stuff. It just
    adds complexity and makes things harder." `machine.room` is now "", and nothing may show a room ("Ondo,
    Kitchen" → "Ondo"). He said it again in round 5, on the room picker ("Put it in the… Kitchen / Living room /
    Office"): **"I don't want to do this step of configuring location anywhere on this app."** No room step, no room
    row, no room picker, nowhere.
- **The menu view.** Home's menu button goes to `view: "menu"`.
  - `R5App` (`src/round5/index.tsx`, `MenuStage`) draws Home pushed right by 344 and dimmed, with the side sheet at
    the left. Tapping Home closes it.
  - The menu part (`src/round5/menu`) draws what's on the sheet: the machine at its head, then Coffees (`library`),
    Your brews (`brews`) and Care (`care`, a new page), with What the taste means and Settings at the foot.
  - While the menu is open, Home stays whole, dimmed, with a hairline on its edge, and the menu sits on a lifted dark
    grey (`--menu-ground`, #161616, set on the side sheet). His comments: "there needs to be more separation between
    this menu sheet and the main page. Maybe we show that through colour?" and "the corner rounding at the bottom
    makes that page look shorter and imbalanced". The menu's own drawing uses `var(--menu-ground)` for its ground,
    never #000.
  - A page opened from the menu goes back to Home. `useOrder` never puts the menu in the back trail, so the page's
    back key (`ctx.back()`) lands on Home.
- **A part can draw its own top sheet** in its views, through `Sheet?` on a BottomPart. Without one, the sheet part
  draws it.
- **Key screens** (`src/round5/keys.tsx`): only three now, each with three ideas. The canvas shows a section per
  idea, and Round 5 shows a pill per key screen.
  - **The menu**: Just the pages (the pick), Pages that say how it is, The machine at the head.
  - **Home**: The sentence only (the usuals ideas were dropped on 18 Dec: "I don't want to pursue that anymore").
  - **Recalibrated**: Before and after, In the next sentence, On the circles.

  Every other screen is drawn once, in its part's first look. Where his votes picked a look that isn't first, make
  it first (or the only one) and delete the looks he rejected.
- **The live route**: `/r5/phone?view=<view>&k-<key>=<idea>&state=water|beans|descale&coffee=&make=&cups=&when=now&progress=&rating=&library=a,b&from=<view>&skin=lit-glass[&still=1]`.
- **The canvas**, `/r5`, has a row per flow. The flows are first-run, home, **menu** (new), make, brew, taste,
  schedule, coffees, scan, settings, care, lock and system. Shots and frames work as in round 4.

## His round-4 votes, in short

- **Yes**:
  - First run: A card rises.
  - Home: the circles, open.
  - Make: the sentence, Cups and Drink.
  - Brewing: Ruler.
  - Schedule: When, and With a time.
  - Coffees: the coffees, Library and A coffee.
  - Tune the taste: Pull the shape.
  - Scan: the whole row.
  - Settings: A sheet over the app.
  - Care: Needs care, Add beans, Descale, Descaling, Descaled.
  - Lock screen: the Dynamic Island ticket and the notification.
- **No**:
  - First run: Machine speaks, and Same shape on both.
  - Brewing: Rings forming.
  - Your brews: Said as sentences, and The week.
  - Tune the taste: Five rows, and Say it.
  - Recalibrated: Said on the machine, and Settings and reasons.
  - Settings: Said in words, and The machine page.
  - Add water: all three ideas.
  - Lock screen: the Live Activity's ticket, and its stages.

## His system and taste (non-negotiable)

Read `~/.claude/skills/design-fundamentals/SKILL.md`, then `~/.claude/skills/my-taste/SKILL.md`, then the "His system
and taste" section of BRIEF-7.md. In short:

- **Layout.** A black phone, 402 × 874, corners 24. The pale top sheet (#f2f2f2) holds his machine photo and three
  circles, which always show their value and unit.
- **Type.** His sentence is Inter Medium 40: dim white words at 38 %, and the words you can change in white. Lines
  of detail are 17/24. Use Inter Medium and Regular only, with tabular figures for numbers that change.
- **The bar** sits at top 799.
  - It holds one main action, full width.
  - A secondary action is a `Key` to its left (Cancel | Brew, Later | Done, Back | Done).
  - Labels are short.
- **Colour.** The only colour is the coffee's own gradient (`coffeeStops`/`coffeeTone`), plus the warning yellow.
  Never brown, orange, beige, cream, red or green.
- **Never:**
  - a pool of light, glow, vignette or radial gradient;
  - ✓ badges for selection (use a stroke, a colour change, an inverted card, or focus and size);
  - grey uppercase labels, emoji or decorative icons.
- **Every editor is his wheel** (`src/round5/sentence`). Lit glass is the only material (his 18 Dec "use Lit glass everywhere and remove the smoked glass system")
  (`&skin=lit-glass`). Build from the kit or tag your own with the same `data-part`.
- **Frozen frames.** Every frame must read when `still` is set: nothing may depend on an animation having run. Use
  `SPRING` / `springOr(still)`.
- **Live.** Every button goes somewhere real, in every state its shots set.

## Rules for working in parallel

- You own only the folders named in your prompt. Never edit another folder, or `src/round5/index.tsx`, `keys.tsx`,
  `types.ts`, `data.ts`, `useOrder.ts`, `kit/` or `skins/`. Import from them freely (read-only).
- If you need a change outside your folders, write it under **Asks** in your `NOTES.md` and work around it in your own
  code meanwhile.
- **Keep the exports others import.** Add to them; don't rename or remove them.
- **Ids are for keeps**: views, shot ids, look ids and frame ids. A new shot gets a new id.
- **Never start a dev server. No installs.** `data/*.json` belong to David: never touch them.

## Checking your work

You are in your own copy of the prototype (its path is in your prompt). From its root:

```
npx tsc -p tsconfig.app.json --noEmit
npx vite build
ONDO_SHOTS=/tmp/ondo-shots-<you> node tools/shoot.mjs board r5-<flow>
ONDO_SHOTS=/tmp/ondo-shots-<you> node tools/shoot.mjs click <name> "/r5/phone?view=<view>&still=1" "<selector>"…
```

- The board command writes `frame-<id>.png` per frame. Old files stay behind, so check the times.
- `click` shoots the route, then clicks each selector in turn, shooting after each. It's how you prove a flow works
  live: leave out `still=1`.
- **Look at every frame you made**, at full size where it matters, in the company of the screens around it. Fix
  anything clipped, misaligned, blank, muddy, overlapping the status bar or the top row, or off-rule. Then shoot
  again.

**When you're done**, write `NOTES.md` in each folder you own: what you changed, which of his comments it answers
(quote its first words), the calls you made, and Asks. Reply with:

- a short summary;
- the shot paths that best show your work.
