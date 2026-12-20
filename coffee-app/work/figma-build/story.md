# Ondo: the story, for the Figma file

The written content for the sticky notes. Every bullet is one note: a **title** of 6 words or fewer, then a body of 45
words or fewer. The tag in square brackets is the note's Kind: [How it works], [Decision], [David said], [Rule],
[Open question].

- **Quotes** are David's, word for word. Only his spelling is fixed ("heirarchy", "scehduled", "remvoe", "seconday").
  "…" marks a cut.
- **Round tags** say which round's screens he was looking at when he said it. "(round 4)" means a comment he left on
  the round-4 canvas, which round 5 then answered.
- **Frame ids** are from `dump/index.json`. "(inferred)" marks what I read from the code's behaviour, not from his
  words or a note.

Flow → Figma page:

| Flow | Page |
|---|---|
| system | 02 Design system |
| first-run | 03 First run |
| home, menu | 04 Home & the menu |
| make | 05 Make me… |
| brew | 06 Brewing |
| taste | 07 Taste check |
| schedule | 08 Schedule & your brews |
| coffees | 09 Coffees |
| scan | 10 A new bag |
| settings, care | 11 Settings & care |
| lock | 12 Lock screen |
| How we got here | 13 How we got here |

---

## 1. The point

- [How it works] **A remote for one machine.** Ondo is the app for a grind-and-brew coffee machine, also called Ondo.
  It's for a busy specialty-coffee lover who knows what they like, but doesn't want to set temperatures and grind
  sizes by hand.
- [Decision] **Taste in, numbers out.** You speak in taste ("a touch sour", "brighter"). Ondo turns that into degrees,
  grind and bloom for you. The numbers are shown as the reason, never asked for.
- [How it works] **One sentence is the order.** "Make me 2 cups of Geisha today at 6:00pm." Every white word is a
  button that opens its own wheel. Brew makes it.
- [Decision] **The machine is the hero.** His photo of the machine sits at the top of every main screen. Its own
  display shows what the app is doing, so the phone and the machine read as one object.
- [David said] **A machine app, not discovery.** "I like this style but this makes the whole app more of a coffee
  discovery app rather than a coffee machine management app" (round 1).

---

## 2. How the app works

- [How it works] **Phone and machine.** You pair once by holding the phone near the machine, like Sonos or Apple Home.
  After that the phone is a remote and a window: the machine grinds, brews and reads its own levels. No rooms, no
  location.
- [How it works] **The top sheet.** A pale sheet (#f2f2f2) holds the machine photo and three circles: Water, Coffee and
  Milk. Each always shows its value and unit per cup ("250 ml", "15 g", "Off"). Tap one to set it on a ruler.
- [David said] **Show the amount, everywhere.** "I like that we're indicating the amount. Let's use this detail
  everywhere" (round 3). And: "I don't like the circular dials but I like that the controls show the value" (round 3).
- [How it works] **The editable sentence.** Inter Medium 40 on black. The fixed words are dim (white 38 %). The words
  you can change are white: cups, drink, coffee, time. A clock key at its end schedules it.
- [How it works] **The bar.** The foot of every screen holds one main action, full width. A second action, if any, is
  a smaller key on its left: Back | Done, Rate | Done, Cancel | Brew, Later | Done. Labels are short.
- [How it works] **The menu.** A button at the top left of Home opens a side sheet, like Wealthsimple's. It holds
  Coffees, Your brews and Care, then What the taste means and Settings. Any page opened from it goes back to Home.
- [How it works] **The machine's display mirrors the app.** Picking a drink, the display's list turns with the phone's
  wheel. Brewing, it shows the coffee's mark filling ring by ring. When something's missing, the photo zooms into the
  display, which says what it needs.
- [How it works] **Live Activity and lock screen.** While it brews, the lock screen and Dynamic Island show the stage,
  the order and the time left, in the coffee's colours. When it's ready, a notification opens Ready to pour.
- [How it works] **The taste check recalibrates.** After a cup, "How was it?": slide one arc from sour to bitter, then
  Tell Ondo. The next screen says what changes next time ("1° hotter and a finer grind"). That coffee's settings move.
- [How it works] **Coffees as Contour marks.** Each coffee is drawn as one picture. Its shape is its taste, its colours
  are its flavour notes, and its depth is its roast. The same mark appears on cards, pages, the display and the lock
  screen.

---

## 3. Principles (the non-negotiables)

- [Rule] **One action, one highlight.** Each screen has one main action, styled as the primary once. Everything else is
  quieter.
- [Rule] **Black, with one pale sheet.** A black phone, 402 × 874, corners 24. The pale sheet is the only light
  surface. Sheets slide over the app rather than modals.
- [Rule] **One typeface, two weights.** Inter Medium and Regular only. Size and white-versus-dim do the ranking: 40 for
  the sentence, 26/32 page titles, 17/24 detail, 16 a button's word, 13–15 small print. Changing numbers are tabular.
- [Rule] **The only colour is the coffee's.** Its own gradient, plus warning yellow #EFD186 (on black only) and soft
  red #F47B74 (only for Forget this machine). Never brown, orange, beige, cream or green.
- [David said] **Colours that sit together.** "your choice of colors in general is just really bad… gradients within
  the same color, variants of the same color, or colors closer to each other on the wheel…" (round 2).
- [Rule] **Lit glass is the only material.** Glass is for things you press: buttons, keys, circles, the tune handles.
  Cards are flat. Disabled is flat. Press = 97 % scale and a black wash.
- [David said] **Glass for buttons only.** "no glass on these cards. Reserve glass for buttons" (round 4). The one
  exception, the Scan a bag card: "keep glass here but remove glass from the other frames of coffee cards" (round 4).
- [Rule] **Never a pool of light.** No glows, vignettes or radial gradients. No ✓ badges or corner icons for a picked
  state: use a stroke, a colour change, an inverted card, or focus and size.
- [Rule] **No generated look.** No grey capitals labels, no emoji, no decorative icons. Icons only name a place (the
  menu rows) or an action (back, close, clock).
- [Rule] **The machine is a photo.** It's always his photo, placed and scaled, never redrawn. No props, no
  illustration, no logo or brand name on the page.
- [Rule] **Data is a picture.** A coffee's taste is a Contour mark, never a chart. When a picture needs reading, it gets
  axes, labels and a swatch key, like a technical drawing.
- [Rule] **Every editor is the wheel.** Cups, drink and time are all the same wheel. Amounts are the ruler. While you
  edit, the rest steps away.
- [Rule] **Blocked says why, where you act.** If it can't brew, the yellow line says why, and the main button becomes
  the fix ("Fill the tank"). A disabled button with no reason is not allowed.
- [Rule] **Names stay whole.** A coffee's name and a count never break across lines. "of" for cups and espresso, "with"
  for milk drinks: "1 latte with Geisha".
- [Rule] **The top of every page.** The status bar is 62 tall and always 3:40. The top row (menu or back left, the
  pill right) sits at 62. Page titles are 26/32 at 118.
- [Rule] **Frames read when still.** Motion is one spring (stiffness 400, damping 40). Every frame must make sense with
  no animation having run.
- [Rule] **Variants are marked.** A screen that isn't the main flow is tagged Variant on the canvas. His words: "I need
  some sort of indication to show that something is a variant rather than part of the main flow" (round 5).

---

## 4. How we got here

### Round 1: ten directions (16 Dec)

- [How it works] **Ten looks, one app.** Studio objects, Night console, Taste you can see, Instrument, Roaster's print,
  Home accessory, The number, Poster fields, Now brewing and Bold illustration. Each was a full direction for the same
  app.
- [Decision] **Studio first, Night second.** His verdict (17 Dec): Studio objects was his favourite, Night console
  second. Their mix, skeuomorphic buttons on a dark, minimal ground, set the course.
- [David said] **On Studio objects.** "I love this combination of Airbnb-like skeuomorphic buttons or new
  skeuomorphic buttons and keeping it minimal". But also: "it's unclear what the next step is or what to do" (round 1).
- [David said] **On Night console.** "minimal, looks sleek, and has interesting visualizations… I like this almost
  dark-mode aesthetic" (round 1).
- [David said] **Too much at once.** "too busy and too many things per screen" (round 1). One action per screen comes
  from here.
- [David said] **What he kept.** "I like this kind of live activity", "I like this ticket kind of design", and on the
  Too bright / Just right / Too rich pills, "I like this button style" (round 1).
- [David said] **What he ruled out.** On Bold illustration: "I dislike this style", "never suggest this again". And:
  "I want to stay away from dither as a whole" (round 1).
- [David said] **It must look designed.** "at the end of the day, it should still look like it was made in figma"
  (round 1). And: "I'd rather not have the logo or the name of the company on the page" (round 1).
- [David said] **Make choice obvious.** "this UI element should have more communication that only one can be selected
  at a time. Segmented control" (round 1).

### Round 2: Home, and how to draw a coffee (17 Dec)

- [How it works] **Home four ways.** Studio, Night, Lens and Instrument. None carried on: after this round he drew his
  own direction in Figma.
- [How it works] **A coffee eight ways.** Radar, wheel, sliders, blob, map, colour, contour and aura, some from his own
  gradient references.
- [Decision] **Contour wins.** He picked Contour as the coffee system: "most scalable" (round 2). It works at 48 px in a
  row and 354 px on a page.
- [David said] **What a coffee is.** "The main thing I'm talking about is showing what the coffee is…" and "maybe we
  can use gradient systems like this as a visualization" (round 2).
- [David said] **No brown.** "the brown is really ugly" (round 2). Palettes one and two were rejected.
- [David said] **No muddy middles.** "colors too far apart give a very muddy middle; you need a color in between that
  complements them" (round 2). So far-apart families now meet through white.
- [Decision] **Palette three: one hue wheel.** Seven flavour families on one OKLCH wheel, in tasting order. Each coffee
  gets one gradient from its notes.
- [How it works] **He drew the direction.** In his Working Space: a black phone, a pale sheet with the machine, the
  sentence "Make me 2 cups of Geisha today at 6:00pm", a Brew bar and a carousel of 160 × 171 cards.

### Round 3: his direction, as parts with looks (17 Dec, evening)

- [How it works] **Parts, each with looks.** His Figma direction built in code. Each part (top sheet, sentence, drink,
  coffees, a coffee, brewing, materials) came in a few looks he could compare.
- [Decision] **His picks.** Ruler for amounts. The wheel for the sentence. A centred drink drum. In focus for coffees.
  The swatch Key for a coffee. Rings plus Steps for brewing. Smoked glass, with Lit glass "a close second".
- [David said] **The wheel.** "I think the wheel picker is the most intuitive out of all the other variants so far."
  And on the old time picker: "this is not a good time picker" (round 3).
- [David said] **The ruler, alone.** "when picking a value with these sliders, the 3 controls should disappear and it
  should just be the picker and the amount above it. Pressing done takes you back to the base state" (round 3).
- [David said] **Show the brew happening.** "it could show what the machine is doing like, grinding, percolating, etc
  along with a timer" (round 3).
- [David said] **Draw it like a drawing.** "in technical drawing style, there needs to be the axes and labels that
  communicate what this figure means" (round 3).
- [David said] **Swatches, not labels.** "Instead of having the text on the visualization, have small colour swatch
  squares at the bottom of the visualization with the label explaining each colour and its meaning" (round 3).
- [David said] **Out.** On Touch: "hell no". On Moulded: "too colourful and hate these". And: "No red variant"
  (round 3).
- [Decision] **The avatar became settings.** His "make these a setting icon button everywhere" (round 3) turned the
  machine avatar into a settings button. Round 5 later replaced it with the menu.

### Round 4: every flow (18 Dec, early)

- [David said] **Build everything.** "Let's actually get down to building all the necessary screens and flows now… The
  rounds from now on will be about getting all the necessary screens and perfecting them." (round 4)
- [How it works] **Every flow, clickable.** First run to lock screen, every state and every extreme, all live. Key
  screens had three ideas each.
- [David said] **Variants where they matter.** "I want to see more meaningful variants for the different screens and
  key ideas. Not every single screen needs variants but just the key screens in the flows." (round 4)
- [David said] **Schedule from the sentence.** "make the plus button the schedule button and remove the schedule
  button from next to the brew button completely" (round 4). The bar never holds the alarm again.
- [Decision] **His yes votes.** A card rises. The circles, open. The sentence, Cups, Drink. Ruler brewing. When, With a
  time. The coffees, Library, A coffee. Pull the shape. The whole scan row. Settings as a sheet. The care pages. The
  island ticket, the notification.
- [Decision] **His no votes.** Machine speaks and Same shape on both (first run). Rings forming. Said as sentences and
  The week. Five rows and Say it. Said on the machine, Settings and reasons. Said in words, The machine page. All Add
  water ideas. The Live Activity's ticket and stages.
- [How it works] **21 comments.** He left 21 comments on the round-4 canvas. Round 5 answered every one. They're quoted
  per flow below.

### Round 5: a menu, and one design (18 Dec)

- [David said] **How does it connect?** "I feel like we have most screens but it is hard to discern sometimes how they
  all connect. Like how do I get to the screen with the coffees and how do I add a coffee without having to open the
  scheduler thing." (round 5)
- [David said] **Tie it with a menu.** "I think we need to tie this all together with a menu. I like the idea of having
  a menu like what's on the X app or Wealthsimple." (round 5)
- [Decision] **Converged.** Everything he voted for became the app's one design. Only three key screens kept ideas: the
  menu, Home and Recalibrated. Then the menu and Home dropped to one idea each.
- [David said] **Lit glass everywhere.** "Lets use Lit glass everywhere and remove the smoked glass system" (round 5).
  His round-3 favourite, Smoked glass, is gone.
- [David said] **No usuals.** "remove the screens which show usuals I don't want to pursue that anymore" (round 5).
- [Decision] **Small fixes, done in place.** No Ready tag. A coffee bean for Coffees. A clearer menu icon. Forget in
  red. Rate | Done on Ready to pour. Glass tune handles. No warning in the first run. A square corner under the menu.
- [Decision] **Care speaks in statements.** The Care page now leads with one big line ("Ondo needs water"), as the
  other care pages do. His: "very little text… too much space" (round 5).

---

## 5. Per flow

### first-run · First run (page 03)

**(a) Purpose.** This flow gets a new machine from the box to its first coffee. You hold the phone near and a card
rises to connect. You fill the water and beans while Ondo reads the levels live. Then you add a first coffee, by
scanning its bag or picking one, or later.

**(b) Steps and screens**

1 · Hello
- `pairing--pair-hello` "Let's set up your Ondo": "Plug it in and keep your phone close by." Start.

2 · Bring it close
- `pairing--pair-near` "Hold your phone near, searching": the bar says "Looking for Ondo", disabled while it looks.
- `pairing--pair-found` "A card rises: Ondo, Connect": "Next to this iPhone, and not set up yet." Not now | Connect.

3 · Connected
- `pairing--pair-connecting` "Connecting": "It takes a few seconds."
- `pairing--pair-connected` "Ondo is connected": "Next, fill it with water and beans." Next.

4 · Fill it
- `pairing--setup-fill-empty` "Water: empty, add water and beans": 0 cups, "Fill the tank with water". No warning
  shows, despite the frame's name.
- `pairing--setup-fill-water` "Water coming up: 5 cups": the number climbs as you pour. Done is on from 2 cups.
- `pairing--setup-fill-beans` "Beans coming up: 12 cups": "Fill the hopper with beans". Ondo weighs them.
- `pairing--setup-fill` "Full: ready for its first coffee": "The hopper is full".

5 · First coffee
- `pairing--setup-coffee` "Your first coffee: scan, pick or later": "Scan its bag and Ondo sets the recipe itself."
  Pick one | Scan your bag, with Later at the top right.

**(c) Decisions**

- [Decision] **The machine finds you.** Pairing copies AirPods, Sonos and Apple Home: hold the phone near, and a card
  rises with the machine's name. No codes, no forms. His round-4 vote: A card rises.
- [David said] **A black Connect.** On Connect: "These should be the primary black button and keep the gradient
  stroke" (round 4). On a pale card or sheet, the primary is black glass with the coffee's gradient rim.
- [David said] **No rooms.** "Let's not do this whole thing of connecting it in different rooms and setting stuff. It
  just adds complexity and makes things harder" (round 4).
- [David said] **No location, anywhere.** "I don't want to do this step of configuring location anywhere on this
  app." (round 5) The room step is gone from the whole app.
- [Decision] **Levels in cups.** The tank and hopper count in cups (8 of water, 20 of beans), the unit you order in,
  not millilitres or grams (the why is inferred).
- [David said] **No warning on day one.** "we don't need this warning in these initial screens" (round 5). An empty
  tank is expected here. Round 4 had asked for one: "Let's have a yellow warning text here".
- [David said] **Number first.** On the round-4 fill, "I don't like this kind of text hierarchy and layout" (round 4).
  Now: "Water in the tank", then the big number, then the plain instruction.
- [Decision] **Everything can wait.** Later on every step. Scan is the main action of the last step, because a scanned
  bag sets its own recipe.

**(d) Ideas.** One design. Round 4's other first-run ideas (Machine speaks, Same shape on both) were voted out.

---

### home · Home and the machine (page 04)

**(a) Purpose.** Home is the machine and one sentence. The pale sheet shows the machine and its three circles. The
sentence under it says what it will make. The bar brews it. When the machine can't make the order, the same screen
says why and makes the fix its main button.

**(b) Steps and screens**

1 · Home · The sentence (key screen: one idea, the pick)
- `k-home-ruler--home-ready` "Ready": "Make me 2 cups of Geisha", a clock key, Brew.
- State `k-home-ruler--home-water` "Needs water: can't make 2 cups": the pill "Needs water", the photo zoomed into
  "Enough for 1 cup", yellow "Not enough water for 2 cups", the bar Fill the tank.
- State `k-home-ruler--home-descale` "Descale due (Brew still runs)": the pill "Descale due", Brew still works.

2 · The circles, open
- `sheet--level-water` "Water, 250 ml": the ruler alone, the amount above it, Back | Done.
- State `sheet--level-coffee` "Coffee, 15 g".
- State `sheet--level-milk` "Milk off (drip coffee)".
- State `sheet--level-milk-latte` "Milk, a latte's 200 ml".
- State `sheet--level-water-max` "Water at its most, 400 ml".

Close-up · The circles at rest
- `ruler--rest-rows` "The circles, drink by drink": each drink's Water, Coffee and Milk per cup, from espresso to
  steamed milk.

**(c) Decisions**

- [David said] **The sentence lives on Home.** "We need to have the sentence in this screen or else how are they
  brewing?" (round 4). Home is the sentence's screen: you order from where you land.
- [David said] **Ruler: the rest disappears.** "the 3 controls should disappear and it should just be the picker and
  the amount above it… The picker should be lower and closer to the bottom of this top sheet" (round 3).
- [David said] **Say it in yellow.** On Needs water: "Let's have a yellow warning text here" (round 4). Yellow is only
  ever on black: on the pale sheet it can't be read.
- [David said] **The machine speaks, zoomed.** "have the machine speak here as well but make the machine zoom into
  the screen" (round 4). The photo closes in on its display, which says "Water tank / Needs water / Enough for 1 cup".
- [Decision] **The fix is the button.** Blocked, Brew becomes "Fill the tank" (or "Add beans") and goes straight there.
  Descale due doesn't block: the pill says it, and Brew still runs.
- [David said] **No Ready tag.** "we don't need a ready tag. Remove this from everywhere" (round 5). The top-right pill
  only appears when something needs doing.
- [David said] **Room at the top.** "On all screens we need more padding at the top that gives more room and pushed
  these buttons a bit more down" (round 4). The top row now starts at 62.
- [Decision] **The sheet follows the words.** The sheet's height follows the sentence (500 to 680), so a long order
  never collides with the bar. The sentence only shrinks below 40 when it must.

**(d) Ideas.** Home is a key screen with one idea now: The sentence (the pick). His usuals ideas were dropped: "remove
the screens which show usuals I don't want to pursue that anymore" (round 5). In round 4 he'd liked one: "I like this
idea but this should be a horizontal carousel instead of this vertical concept".

---

### menu · The menu (page 04)

**(a) Purpose.** The menu ties the app together. The button at Home's top left opens a side sheet, like
Wealthsimple's. Its head is the machine, its name and its state. Then come the three pages that change the machine
(Coffees, Your brews, Care), and a smaller foot: What the taste means and Settings.

**(b) Steps and screens**

1 · The menu · Just the pages (key screen: one idea, the pick)
- `k-menu-pages--menu` "Ready": the sheet over a dimmed Home, "Ondo / Ready", five rows.
- State `k-menu-pages--menu-water` "Needs water": the state line in yellow, "Needs water".

**(c) Decisions**

- [David said] **Why a menu.** "Instead of the settings button at the top right, let's move it to the top left and
  make it a menu button. This opens up a side sheet menu like Wealthsimple has on the home screen." (round 5)
- [David said] **What goes in it.** "It should have all the main pages the user can navigate to that affect things
  about the machine like care, coffees, scheduler etc." (round 5)
- [David said] **Separate it by colour.** "there needs to be more separation between this menu sheet and the main
  page. Maybe we show that through colour?" (round 5). The sheet is a lifted grey, #161616, never black.
- [David said] **Home stays whole.** "the corner rounding at the bottom makes that page look shorter and imbalanced"
  (round 5). So Home isn't shrunk: it slides right, full size, dimmed, with a hairline on its edge.
- [David said] **A square corner.** "in this state don't round the corner of the top sheet" (round 5). While the menu is
  open, the pushed sheet's top-left corner is square.
- [David said] **Better icons.** "make this a coffee bean" and "lets use a better menu icon" (round 5). Coffees has a
  bean. The menu icon is two lines from the left, the lower one shorter.
- [Decision] **Back always lands Home.** The menu never joins the back trail. A page opened from the menu goes back to
  Home, and tapping Home closes the menu.

**(d) Ideas.** Round 5 had three: Just the pages, Pages that say how it is, and The machine at the head. He chose one:
"Just drop the other variances out… Let's use just the pages" (round 5). Just the pages is the pick.

---

### make · Make me… (page 05)

**(a) Purpose.** This flow is changing the order. Each white word in the sentence opens its own wheel, in the same
place: the number of cups, the drink, the coffee (the carousel, in Coffees) and the time (in Schedule). The sheet's
circles follow the drink live. Back undoes; Done keeps it.

**(b) Steps and screens**

1 · The sentence
- `sentence--sentence-now` "2 cups of Geisha, now".
- State `sentence--sentence-latte` "1 latte with Geisha": circles 40 ml / 18 g / 200 ml.
- State `sentence--sentence-pink8` "8 cups of Pink Bourbon": the tank holds 6, so "Not enough water for 8 cups".
- State `sentence--sentence-milk` "3 steamed milks (no coffee)": Water and Coffee read Off, and the coffee drops out.
- State `sentence--sentence-water` "Needs water: Brew says why".

2 · Cups
- `sentence--cups` "2 cups": the wheel alone, 1 to 8, the noun rolling with it.
- State `sentence--cups-1` "1 cup".
- State `sentence--cups-8` "8 cups of Pink Bourbon".
- State `sentence--cups-milk` "4 steamed milks".

3 · Drink
- `drink--drink-drip` "Drip coffee": a centred drum.
- State `drink--drink-latte` "1 latte".
- State `drink--drink-milk` "Steamed milk (no coffee)".
- State `drink--drink-espresso` "8 espressos of Pink Bourbon".

Close-up · Drink, on the machine
- `screen-close` "The machine's display, at 2× (latte)": the same drum on the machine's own display.

**(c) Decisions**

- [David said] **One editor: the wheel.** "I think the wheel picker is the most intuitive out of all the other
  variants so far." (round 3) Cups, drink and time all use it.
- [David said] **Only what you're changing.** "the picking dynamics is confusing here and the surrounding words that
  are not being picked is distracting" (round 3). While you edit, the sentence steps away and the wheel stands alone.
- [David said] **Centre the drum.** On the drink picker: "I like this the most. Use this", then "but center align it"
  (round 3).
- [David said] **The machine turns too.** "I love this on the machine detail but it should be combined with the other
  picker" (round 3). The display's drink list turns with the phone's wheel.
- [David said] **A way back.** "Should have a back button for these states" (round 4). Every editor's bar is Back
  (undo) | Done.
- [David said] **Of, or with.** "of -> with" (round 4). "2 cups of Geisha", but "1 latte with Geisha". Steamed milk has
  no coffee: "3 steamed milks".
- [David said] **Names on one line.** "text need to be truncated for the name. Keep it to one line", then "for the
  sake of the prototype pick a shorter name" (round 3). Pink Bourbon Thermal Shock became Pink Bourbon.
- [Decision] **Up to 8 cups.** The machine's carafe holds 8 cups, so the wheel stops at 8. Each drink sets its own
  amounts per cup: drip 250 ml and 15 g, a latte 40 ml, 18 g and 200 ml of milk.

**(d) Ideas.** One design. Round 3 rejected Big number for cups, and In place for editing.

---

### brew · Brewing (page 06)

**(a) Purpose.** While it brews, the phone shows what the machine is doing. The sheet closes in on the machine's
display, where the coffee's mark fills ring by ring. Below: the stage in big words, the time left, one line on what's
happening, and a ruler of the stages in the coffee's colours. Then Ready to pour.

**(b) Steps and screens**

1 · Drip coffee
- `brewing--drip-heating` "Heating": 2:06, "500 ml of water to 94°".
- `brewing--drip-grinding` "Grinding": 1:48, "30 g of Geisha, medium-fine".
- `brewing--drip-blooming` "Blooming": 1:30, "A little water first, so the grounds open up".
- `brewing--drip-pouring` "Pouring": 0:52, "500 ml over the grounds, in slow circles".
- `brewing--drip-drawdown` "Drawdown": 0:13, "The last of it dripping through".

2 · Espresso drinks
- `brewing--latte-extracting` "A latte, extracting": "1 shot at 9 bar, 92°".
- `brewing--latte-steaming` "A latte, steaming the milk": "200 ml of milk to 65°".
- `brewing--espresso-pre` "An espresso, pre-infusing": "Wetting the coffee at low pressure".

3 · Steamed milk
- `brewing--milk-heating` "Steamed milk, heating": "200 ml of milk to 65°".
- `brewing--milk-steaming` "Steamed milk, steaming": "Frothing it to a fine foam".

4 · Extremes (states)
- `brewing--pink-8` "8 cups of Pink Bourbon": 3:12, "2 l over the grounds".
- `brewing--gayo` "Gayo, a dark roast": the dark mark on the display.
- `brewing--gayo-latte` "2 lattes with Gayo": "400 ml of milk to 65°".

5 · Ready to pour
- `brewing--done` "2 cups of Geisha ready": "ready to pour", "Made at 94°, medium-fine", the ruler fully lit. Rate |
  Done.
- State `brewing--done-milk` "Steamed milk ready": "Steamed to 65°".
- State `brewing--done-pink-8` "8 cups of Pink Bourbon ready": "Made at 93°, medium-fine".

Close-up · On the machine
- `display-rings` "On the machine, step by step": the display from Scheduled through Heating, Blooming, Pouring and
  Drawdown to Ready, the mark filling.

**(c) Decisions**

- [David said] **Say what it's doing.** "it could show what the machine is doing like, grinding, percolating, etc
  along with a timer. The progress tracker at the bottom also could be improved more by making it a bit bigger and more
  visually interesting" (round 3).
- [David said] **Rings plus steps.** "I like the showing of the process but lets combine this with the other variant"
  (round 3), meaning the rings. The display's rings fill as the stage ruler fills.
- [David said] **No controls while brewing.** "In the brewing screens, the controls don't need to be present." (round
  4) The circles go: nothing can be changed mid-brew.
- [David said] **Closer on the machine.** "keep these screens with the machine more zoomed in" (round 4). The display
  keeps one size and place through every stage and every order: the machine never moves.
- [Decision] **Stages per drink.** Drip has five. Espresso has three. An americano adds Topping up. Cappuccino and latte
  add Steaming. Steamed milk is Heating and Steaming. Each line says the real amount and temperature.
- [Decision] **You can leave.** The menu button stays at the top left, and the brew keeps running under the menu. The
  one action is Stop, a dark key: the brew is the point, stopping the exception (inferred).
- [David said] **Rate is secondary.** "make rate a secondary button and make primary button done" (round 5). And on the
  Done at the end of the line: "remove this done button from everywhere" (round 5).

**(d) Ideas.** One look: Ruler, his round-4 vote. Rings forming was voted out. In round 3, Fill got "not clear enough.
No".

---

### taste · Taste check (page 07)

**(a) Purpose.** After a cup, Ondo asks how it was. You slide one arc from sour, through just right, to bitter, then
tap Tell Ondo. The next screen says what Ondo will change next time, so the machine learns your taste without you
touching a number. Skip is always there.

**(b) Steps and screens**

1 · How was it?
- `taste--rate` "At rest": "How was it?", "Your 2 cups of Geisha", the arc on the right. Skip | Tell Ondo.
- State `taste--rate-pink` "8 cups of Pink Bourbon".

2 · Recalibrated · Before and after (key screen, the pick)
- `k-rated-before-after--rated--0.55` "A touch sour": "This cup" dashed, "Next time" filled. "A touch less sour next
  time", "1° hotter and a finer grind".
- State `k-rated-before-after--rated-0` "Perfect": "Just right", "Your next Geisha brews the same: 94°, 45 s,
  Medium-fine".
- State `k-rated-before-after--rated-0.8` "Bitter": "Less bitter next time", "2° cooler and a coarser grind".
- State `k-rated-before-after--rated-gayo` "Gayo, bitter": the same, on a dark roast.

Variants · Recalibrated · In the next sentence
- `k-rated-in-sentence--rated--0.55`, `-rated-0`, `-rated-0.8`, `-rated-gayo`: back on the machine, "Next time, 2 cups
  of Geisha a touch finer and 1° hotter". Only the changed words are white.

Variants · Recalibrated · On the circles
- `k-rated-on-circles--rated--0.55`, `-rated-0`, `-rated-0.8`, `-rated-gayo`: the circles become Heat 95°, Grind Fine,
  Bloom 45 s. The changed ones are inverted, with one line saying why.

Close-ups · How was it? · Pull the shape
- `taste-shape-held--0.8` "Held near sour", `taste-shape-held-0.05` "Held near perfect", `taste-shape-held-0.85` "Held
  near bitter": the arc while your thumb is on it.

**(c) Decisions**

- [Decision] **His own control.** The arc is his design from round 2, kept since. It's a vertical arc on the thumb's
  edge: sour at the bottom, just right in the middle, bitter at the top.
- [Rule] **Arc colours from the palette.** Sour is lemon, just right is aqua, bitter is the roast's deepest ink
  (denim's lighter step on black). His first sketch had bitter brown: no brown, so it ends in ink.
- [Rule] **Words on the curve.** The arc's names are set along it, letter by letter, with no pill behind them. Its
  lines lengthen and brighten toward a white pin. The pointer shows only while you hold it.
- [Decision] **Taste in, the reason out.** Recalibrated says the change in taste words ("A touch less sour next
  time"), then the setting that does it ("1° hotter and a finer grind").
- [How it works] **What moves.** A sour cup goes finer and 1° hotter (2° past a strong sour). A bitter cup goes coarser
  and cooler. Grind moves first, then degrees, then bloom. That coffee keeps the new settings.
- [Decision] **One way on.** Recalibrated's only action is Done, which goes Home. Rating is a moment, not a place.

**(d) Ideas.** Recalibrated is one of three key screens still open.
- **Before and after (the pick):** this cup as a dashed outline, next time's rings filled over it, the change in
  words.
- **In the next sentence (variant):** the change woven into your next order, on the machine.
- **On the circles (variant):** the sheet's circles turn into the next cup's settings.

His round-4 votes rejected "Said on the machine" and "Settings and reasons". Before and after was unvoted, so it stays
the pick until he chooses.

---

### schedule · Schedule and your brews (page 08)

**(a) Purpose.** Brew it later. Tap the clock key at the sentence's end, or the time words, to open two wheels: day and
time. The sentence then reads "today at 6:00pm" and the bar says Schedule. Once scheduled, the screen counts down. Your
brews, from the menu, holds routines and recent cups to make again.

**(b) Steps and screens**

1 · When
- `sentence--when` "Today at 6:00pm": a day wheel (now / today / tomorrow) and a time wheel in half hours.
- State `sentence--when-tomorrow` "Tomorrow at 7:30am".
- State `sentence--when-from-key` "From the clock key (proposes 6:00pm)": one tap and Done schedules it.

2 · With a time
- `sentence--sentence-scheduled` "2 cups of Geisha today at 6:00pm": the bar says Schedule.
- State `sentence--sentence-scheduled-long` "8 cups of Pink Bourbon tomorrow at 10:30pm".

3 · Scheduled
- `brewing--scheduled` "2 cups of Geisha at 6:00pm": "Today, in 2 h 20 min". Cancel | Brew.
- State `brewing--scheduled-morning` "A latte tomorrow at 7:00am": "Tomorrow, in 15 h 20 min".
- State `brewing--scheduled-pink-8` "8 cups of Pink Bourbon".

4 · Your brews
- `brewing--brews` "Your brews": Routines (Weekdays 7:00am, on; Saturdays 9:30am, off). Recent cups, each with its
  taste word. New routine.
- State `brewing--brews-rated` "After a taste check": the cup you just rated tops Recent, "Today, 3:42pm".

**(c) Decisions**

- [David said] **Two wheels for time.** "this is not a good time picker" (round 3), on the first one. Now it's day and
  time, the same wheel as cups.
- [David said] **The clock lives in the sentence.** "make the plus button the schedule button and remove the schedule
  button from next to the brew button completely" (round 4).
- [David said] **One wide button.** With a time set: "in this case this button is redundant and shouldn't be there. The
  other schedule button should just take up the whole width" (round 3).
- [David said] **No tracker while waiting.** "No progress tracker when its scheduled" (round 4). Scheduled shows the
  order, the time (a word you can tap) and the countdown. Cancel | Brew starts it now.
- [David said] **Smaller headers.** "Header size across pages need to be made smaller" (round 4). Page titles are 26/32,
  at 118.
- [David said] **One of two, clearly.** "this UI element should have more communication that only one can be selected
  at a time. Segmented control" (round 1). Routines switch with Off | On.
- [Decision] **Recent, with how it tasted.** Each recent cup carries its taste-check word ("Just right", "Sour", "A
  touch bitter", "Not rated"). Tap one to make it again.

**(d) Ideas.** One design. Your brews' "Said as sentences" and "The week" were voted out in round 4.

---

### coffees · Coffees (page 09)

**(a) Purpose.** Picking and understanding coffees. Tap the coffee's name in the sentence: a carousel of your coffees,
one in focus, ending in Scan a bag and All coffees. Each coffee has a page with its drawing, notes and recipe. There
you can tune its taste by pulling its shape. The menu's Coffees opens the library.

**(b) Steps and screens**

1 · The coffees
- `coffees--coffee-geisha` "Geisha in focus": Details | Choose Geisha.
- State `coffees--coffee-pink` "Pink Bourbon in focus".
- State `coffees--coffee-gayo` "Gayo in focus, a dark roast on black".
- State `coffees--coffee-scan` "At the end: scan a bag, the one card with glass": the bar says Scan a bag.
- State `coffees--coffee-library` "At the end: all coffees": the bar says See all coffees.

2 · Library
- `coffees--library` "Three yours, six had before": "Your coffees" and "Had before". Scan a new bag.
- State `coffees--library-long` "All nine yours, Gayo in the order".

3 · A coffee
- `words--info-geisha` "Geisha, light and floral": the mark with axes, the swatch key, "Brews at…", the taste in words.
  Tune the taste | Brew this.
- State `words--info-pink` "Pink Bourbon".
- State `words--info-gayo` "Gayo, a dark roast on black".
- State `words--info-huehue` "Huehuetenango, two notes in one colour".
- State `words--info-kiambu` "Kiambu AA, the brightest".

4 · Tune the taste
- `taste--taste-0` "Geisha, as roasted": "Pull a point out for more of it, in for less". Reset | Save.
- State `taste--taste-1` "Geisha, a touch brighter and more fragrant": 94° → 95°, 45 s → 50 s.
- State `taste--taste-2` "Gayo, softer and fuller (dark, on black)": 87° → 85°, Medium-coarse → Coarse.
- State `taste--taste-3` "Pink Bourbon, every measure nudged": "brighter, sweeter and three more".

5 · What it means
- `taste--taste-guide` "Geisha": "The shape is its taste", "The colours are what it tastes of", "The depth is its
  roast".
- State `taste--guide-gayo` "Gayo, a dark roast".

Close-ups
- `nine-key` "The nine coffees, drawn": all nine marks side by side.
- `taste-shape-pulling` "Pulling acidity out" (Tune the taste · Pull the shape): a point mid-drag, the settings moving
  live.

**(c) Decisions**

- [David said] **In focus.** "I like this one the most. Let's use this." (round 3) One card in focus in the middle,
  light; its neighbours smaller and darker at the sides. Tap a neighbour to bring it to the middle.
- [David said] **Neighbours solid, not see-through.** "the opacity of the other cards is wrong. They need to be opaque
  and faded out" (round 3). Side cards are solid, darkened toward the black.
- [David said] **Flat cards, glass buttons.** "no glass on these cards. Reserve glass for buttons" (round 4). A picked
  card turns light (#f2f2f2, black words) instead of getting a tick.
- [David said] **A drawing with axes.** "in technical drawing style, there needs to be the axes and labels that
  communicate what this figure means" (round 3). The five axes are hairlines with their names.
- [David said] **Same-size swatches.** "I like this swatch idea but use same size squares instead of these different
  length rectangles" (round 3). One square per flavour family, with its notes beside it.
- [David said] **Bigger, lower, easy to pull.** On Tune: "make this bigger and lower to the center of the screen so
  that its interactive and easy to use" (round 4). The mark is big, in the middle, its five points draggable.
- [David said] **Glass handles.** "make the hit target handles have the glass effects" (round 5). The five points are
  Lit glass knobs.
- [Decision] **Tune says it in taste.** Pull acidity out and the title reads "Geisha, a touch brighter". Under it,
  "Brews at 94° → 95°": the settings follow the shape. Save keeps it; Reset returns to the roaster's.

**(d) Ideas.** One design. In focus won in round 3, and Pull the shape won Tune in round 4 (Five rows and Say it
voted out). Round 3's Touch got "hell no".

---

### scan · A new bag (page 10)

**(a) Purpose.** Adding a coffee by scanning its bag. The camera opens as a sheet over the page you came from (the
library or the carousel). It reads the label, then shows the coffee's mark, where it's from and the recipe it set.
Brew it now, or add it to your coffees.

**(b) Steps and screens**

1 · Camera
- `coffees--scan` "The camera, over the library": "Show me the label". Scan the label.
- State `coffees--scan-over-carousel` "The camera, over the carousel".

2 · Reading
- `coffees--scan-reading` "Reading the label": "Reading the label…", a Cancel key. It moves on by itself.

3 · Found
- `coffees--scan-found` "Kiambu AA, its recipe set": Northline Roasters, Washed, "Set to 94° · 45 s · Medium-fine",
  "Hotter and finer for a light roast". Brew it | Add to my coffees.

4 · Used
- `coffees--added-library` "Added: Kiambu AA among your coffees".
- `coffees--used-sentence` "Brew it: Kiambu AA in the sentence, now".
- `coffees--used-carousel` "Kiambu AA joins your coffees".

**(c) Decisions**

- [David said] **On a sheet.** "this should be on a sheet" (round 4). The camera is an iOS page sheet. The page behind
  stays visible, set back, and tapping it closes the camera.
- [David said] **Add without the scheduler.** "how do I add a coffee without having to open the scheduler thing"
  (round 5). Now it's Menu → Coffees → Scan a new bag. In round 4, coffees hid behind the sentence's carousel or a row
  in Settings.
- [Decision] **The bag sets the recipe.** The roast and process set the heat, bloom and grind. Light roasts brew hotter
  and finer; fermented ones a degree cooler. The one line of why: "Hotter and finer for a light roast".
- [David said] **The scan card keeps glass.** "keep glass here but remove glass from the other frames of coffee cards"
  (round 4). Scan a bag is the one card that's a button for something new.
- [Decision] **Two ways out.** Add to my coffees is the main action: it closes onto the page behind, with the bag in
  it. Brew it puts the coffee straight into the sentence, for now.

**(d) Ideas.** One design: he voted for the whole scan row in round 4.

---

### settings · Settings (page 11)

**(a) Purpose.** The few things you set once. Settings is a sheet over the app, opened from the menu's foot. It has the
machine's name (rename it in place), four switches, and Forget this machine.

**(b) Steps and screens**

1 · Settings
- `settings--settings` "Settings":
  - Name, Ondo.
  - Tell me when it's ready ("As your brew finishes").
  - Tell me when it needs care ("Water, beans or a descale").
  - Keep it warm ("So a brew starts in seconds").
  - Sounds ("A chime as it starts and finishes").
  - Forget this machine, then Done.

**(c) Decisions**

- [Decision] **A sheet over the app.** His round-4 vote. The app stays behind a scrim, so you never feel you've left
  it. Tap the scrim to close.
- [David said] **Switches on the sheet.** "have some toggle controls on this sheet" (round 4). Each is Off | On, the
  same control as Your brews' routines.
- [David said] **Forget is red.** "make this a destructive action so this needs to be red" (round 5). It's the only
  red in the app, and it asks twice: "Tap again to forget Ondo".
- [Decision] **Just the name.** No room, Wi-Fi or firmware rows. Notifications are folded into the switches. Round 4's
  "Said in words" and "The machine page" were voted out.
- [Decision] **Out of the top right.** Settings was a gear at the top right. In round 5 that place went to the menu
  button, and Settings moved to the menu's foot, under the pages you use more (inferred).

**(d) Ideas.** One design.

---

### care · Care (page 11)

**(a) Purpose.** Looking after the machine: water, beans and descaling. Care is a page in the menu. The sheet shows the
machine and three care circles (water and beans in cups, descale in brews). Under it, one big statement says how it
is. Each circle opens its page: fill water, add beans, descale.

**(b) Steps and screens**

1 · Care
- `settings--care` "All it needs": "Ondo has all it needs", "Water for 6 cups, beans for 14. The next descale is in 12
  brews." Done.
- State `settings--care-water-low` "Low on water: can't brew": yellow "Not enough water for 2 cups", "Ondo needs
  water", Fill the tank.
- State `settings--care-due` "Descale due": "Time to descale", "About 20 minutes. It brews until you do." Descale.
- State `settings--care-both` "Low on water, descale due": water first, descale listed under it.

2 · Add water
- `settings--care-water-1` "Water for 1 cup", `-water-5` "Coming up: 5 cups", `-water-8` "Full": "Up to the line is
  about 8 cups. Ondo reads the level as you pour." Later | Done.

3 · Add beans
- `settings--care-beans-1` "Beans for 1 cup", `-beans-12` "Coming up: 12 cups", `-beans-20` "Full": "Ondo weighs them
  as you pour."

4 · Descale
- `settings--descale` "Due now": "Scale from the water dulls the taste", about 20 minutes. You'll need a bottle of
  descaler, the tank filled to the line, a 1 litre jug. Later | Start.
- State `settings--descale-low` "Due, the tank low: fill it first": yellow "Fill the tank first…", the bar says Fill the
  tank.
- State `settings--descale-soon` "Not due yet: in 12 brews".

5 · Descaling
- `settings--descale-run` "Rinsing, just started": 4 %, "19:12 left". Stop.
- State `settings--descale-run-45` "Descaling, halfway": 11:00.
- State `settings--descale-run-90` "Rinsing again, two minutes left": 2:00.

6 · Descaled
- `settings--descale-done` "Descaled": "Descaled and rinsed", "Empty the jug and fill the tank. The next one is in 60
  brews." Done.

**(c) Decisions**

- [David said] **Big statements.** "very little text… too much space", and "the headers need to be bigger to match the
  aesthetic …of the rest of the pages" (round 5). Care leads with one line at the statement size.
- [Rule] **The circle that wants you inverts.** On the pale sheet, yellow can't be read, so a need is shown by
  inverting its circle to black ("Fill water", "Due"). The yellow line sits under the sheet, on black.
- [Decision] **The urgent fix is the button.** The bar's main action is the most urgent need: Fill the tank, Add beans
  or Descale. Done when all is well, which goes back Home.
- [Decision] **Watch it fill.** Add water and Add beans show the level rising live as you pour, in cups. Add water now
  copies Add beans exactly: all three round-4 Add water ideas were voted out.
- [Decision] **Descale never blocks a brew.** "It brews until you do." But it won't start on a low tank: it asks you
  to fill the tank first.
- [Decision] **The run has no back key.** Rinse, Descale, Rinse again, about 20 minutes. Stop is the way out. Done on
  Descaled returns to wherever descaling began.

**(d) Ideas.** One design, from his round-4 votes: Needs care, Add beans, Descale, Descaling and Descaled.

---

### lock · Lock screen (page 12)

**(a) Purpose.** Following a brew without opening the app. While it brews, a Live Activity on the lock screen and in
the Dynamic Island shows the stage, the order and the time left, in the coffee's colours. When it's ready, a
notification says so and opens Ready to pour.

**(b) Steps and screens**

1 · Lock screen
- `brewing--lock-brewing` "Brewing, on the lock screen": "Pouring, 2 cups of Geisha, 1:16". Thursday, December 17,
  3:40.
- State `brewing--lock-brewing-gayo` "2 lattes with Gayo": "Extracting, 2 lattes with Gayo Wet-Hulled, 0:59".
- `brewing--lock-ready` "Ready: the notification": 3:43, "Pour it while it's hot, then tell Ondo how it tastes."

Close-ups
- `live-activity-island` "Live Activity, the island's ticket": Scheduled ("starts itself at 6:00pm"), Grinding ("a
  snapshot per stage"), Blooming, Pouring ("the timer runs on its own"), Ready ("its last state").
- `dynamic-island-ticket` "Dynamic Island, ticket": Compact ("in another app"), Minimal, Expanded ("on a long press"),
  Steamed milk ("no coffee, so its stage").
- `notification` "Ready: the notification": it opens Ready to pour. "The longest": 8 cups of Pink Bourbon.

**(c) Decisions**

- [David said] **He liked the live activity.** "I like this kind of live activity" (round 1). It has been in the app
  since.
- [David said] **The island design, not the ticket.** "Don't use the ticket and use other variant I showed approval
  for" (round 4). The lock screen's Live Activity now copies his approved Dynamic Island design.
- [How it works] **What it shows.** Black, corner 24. The coffee's mark, the stage over the order, the time left in
  big tabular figures, and the ruler of stage ticks in the coffee's colours. No room name.
- [How it works] **Real constraints.** A Live Activity updates in snapshots, one per stage. The countdown runs on its
  own. Scheduled says "Starts today / 6:00pm" with no ruler. Ready shows the ruler fully lit.
- [Decision] **One clock.** Everything happens on Thursday, December 17 at 3:40pm, and the cup is ready at 3:43. The
  lock screen hides the status bar's time, as iOS does.
- [Decision] **The nudge to rate.** The notification asks you to "tell Ondo how it tastes", which leads into the taste
  check.

**(d) Ideas.** One design. Round 4's Live Activity ticket and stages card were voted out.

---

### system · Design system (page 02)

**(a) Purpose.** The parts every screen is built from, in Lit glass, the one material. The frames show the
components, how depth works (pressed, resting, raised) and how three coffees colour the same parts.

**(b) Steps and screens**

1 · Lit glass
- `lit-glass--components` "Components": Brew (rest, pressed, disabled), the clock key, keys on black, the bar step, the
  segmented control.
- `lit-glass--depth` "Depth": pressed in, resting, raised. A key on black, a circle on the sheet, the sheet over the
  black.
- `lit-glass--colour` "Colour, three coffees": Geisha, Pink Bourbon and Gayo colouring the same parts.

**(c) Decisions**

- [David said] **Glassy buttons.** "For some of the UI elements, like some of the buttons, I also want you to explore
  some new skeuomorphic design system variants. It would also be sick to use some sort of glassy buttons…" (round 3)
- [David said] **Lit glass only.** "Lets use Lit glass everywhere and remove the smoked glass system" (round 5). Smoked
  glass had been "my favourite"; Lit glass was "a close second to smoked glass variant" (round 3).
- [How it works] **Three glasses.** Light glass on black for the primary. Raised glass on the pale sheet. Dark glass
  for keys on black. A picked key swaps to the other glass. Disabled is flat.
- [David said] **The gradient stroke, sparingly.** "I like this gradient stroke but let's not use it here" (round 3, on
  a key). The coffee's gradient rim belongs to the primary, not to keys.
- [David said] **Centred icons.** "I like these but the icon is not centered" (round 3). Every icon is centred by eye
  in its key.
- [David said] **Hug the words.** "bug here with the vertical hugging" (round 4), on the segmented control. It now hugs
  its words, on one line or two.
- [David said] **Softer yellow on black.** iOS's yellow "needs to be less saturated" (round 5). The warning is #EFD186:
  the same lightness at a little over half the chroma.

**(d) Ideas.** Materials in round 3: Flat, Soft, Machined, Moulded, Lit glass, Coffee glass and Smoked glass. Lit glass
is the only one left.

---

## 6. The coffee system

- [How it works] **Seven flavour families.** Citrus, Tea & herbal, Roast & spice, Berry & wine, Floral, Caramel &
  cocoa, and Fruit. They sit on one hue wheel, in tasting order. A coffee's notes pick its families.
- [Rule] **One gradient per coffee.** A coffee's colour is one gradient through its families. Families close on the
  wheel (within 88°, and clear of orange) blend straight. Far-apart ones meet through white, so there's never a muddy
  middle.
- [Rule] **Lighter steps on black.** Each family has a ramp, pale to deep, and its own lighter steps for black. Navy
  becomes denim, so every tone keeps 3:1 against black.
- [How it works] **The shape is its taste.** Five measures, each a point on its own axis: acidity (soft to bright),
  aroma (quiet to fragrant), sweetness (dry to sweet), body (light to full), bitterness (mild to bitter). The further
  out, the more of it.
- [How it works] **The core leans.** Where the mark's deepest ring sits says where the coffee leans: up for bright,
  down for rich, right for wild, left for clean.
- [How it works] **Rings are the gradient.** The mark is drawn as rings, lightest at the rim, deepest at the core. The
  roast sets how deep the core goes: light .34 to dark .82.
- [How it works] **Three sizes.** Hero 354 × 260 with 12 rings (the coffee's page, Tune). Card 171 × 128 with 9.
  Row 48 × 48 with 5. The same mark everywhere.
- [How it works] **The recipe comes from the roast.** Light: 94°, 45 s bloom, medium-fine. Light-medium: 93°, 40 s,
  medium. Medium: 92°, 35 s, medium. Medium-dark: 90°, 30 s, medium-coarse. Dark: 88°, 30 s, medium-coarse.
- [How it works] **Process nudges it.** Fermented processes (natural, anaerobic natural, wet-hulled) brew 1° cooler.
  Anaerobic natural adds 5 s of bloom.
- [How it works] **Tuning moves the recipe.** Brighter: hotter and finer. More bitter: a little hotter and finer.
  Fuller: cooler and coarser. Sweeter or more fragrant: a longer bloom.

Families (colour; on black where it differs):

| Family | Colour | On black | Ramp, pale → colour → deep |
|---|---|---|---|
| Citrus (lemon) | #F9E44D | same | #FDF8C1 → #F9E44D → #F1C623 |
| Tea & herbal (aqua) | #4AD8C1 | same | #D1FDEE → #4AD8C1 → #00818C |
| Roast & spice (navy / denim) | #112359 | #2F72B1 | #DDE9F9 → #112359 → #10163A (black: → #2F72B1 → #4158A1) |
| Berry & wine (indigo) | #5E52DA | #817FFF | #E2E6FF → #5E52DA → #412189 (black: → #817FFF → #7151D3) |
| Floral (lilac) | #CB9EF1 | #D5A7FB | #F9E7FF → #CB9EF1 → #7A4ABA |
| Caramel & cocoa (wine) | #932070 | #AF3679 | #FFDDEB → #932070 → #681053 (black: → #AF3679 → #97317C) |
| Fruit (raspberry) | #F25776 | #F86680 | #FFE8EB → #F25776 → #A52051 (black: → #F86680 → #B02053) |

Roasts run on the navy ramp, from pale ice blue (light) to #112359 (dark).

The nine coffees (the prototype's stand-ins):

| Coffee | Roaster | From | Process, roast | Notes | Brews at |
|---|---|---|---|---|---|
| Geisha | Kite Hill Coffee | Boquete, Panama | Washed, light | Jasmine, Bergamot, White peach | 94°, 45 s, Medium-fine |
| Hambela Natural | Northline Roasters | Guji, Ethiopia | Natural, light-medium | Blueberry, Cacao nib, Rose | 92°, 40 s, Medium |
| Pink Bourbon | Low Tide Coffee | Huila, Colombia | Anaerobic natural, light | Strawberry, Hibiscus, Cane sugar | 93°, 50 s, Medium-fine |
| Kiambu AA (the scanned bag) | Northline Roasters | Kiambu, Kenya | Washed, light | Blackcurrant, Grapefruit, Black tea | 94°, 45 s, Medium-fine |
| Nyamasheke | Low Tide Coffee | Nyamasheke, Rwanda | Washed, light-medium | Red apple, Black tea, Lemon | 93°, 40 s, Medium |
| Tarrazú Honey | Kite Hill Coffee | Tarrazú, Costa Rica | Honey, light-medium | Apricot, Honey, Almond | 93°, 40 s, Medium |
| Huehuetenango | Low Tide Coffee | Huehuetenango, Guatemala | Washed, medium | Milk chocolate, Plum, Brown sugar | 92°, 35 s, Medium |
| Mogiana Natural | Northline Roasters | Mogiana, Brazil | Natural, medium-dark | Hazelnut, Dark chocolate, Dried cherry | 89°, 30 s, Medium-coarse |
| Gayo Wet-Hulled | Kite Hill Coffee | Aceh, Indonesia | Wet-hulled, dark | Cedar, Clove, Dark cocoa | 87°, 30 s, Medium-coarse |

- [Decision] **Geisha, the default.** It's light, floral and bright, so its mark is pale lilac and lemon. Gayo is the
  far end: dark, full, bitter, and deep on black. Every screen is checked with both.
- [How it works] **The guide.** What the taste means (from the menu, or from Tune) explains the mark in three parts:
  "The shape is its taste", "The colours are what it tastes of", "The depth is its roast".

---

## 7. Open questions and what's next

- [Open question] **Recalibrated: which idea?** Before and after is the pick by default (unvoted). In the next sentence
  and On the circles are still on the canvas as variants.
- [Open question] **Components frame is stale.** The Lit glass Components frame still shows the alarm button, the
  settings gear and a Ready pill. All three are gone from the app.
- [Open question] **A brew and the pages.** Leaving a brew for a menu page stops its progress in the prototype, and Home
  doesn't show that a brew is on. Should Home show a running brew?
- [Open question] **The sheet's jump.** Going from the sentence to brewing, the sheet's height jumps instead of easing
  between the two.
- [Open question] **New routine saves nothing.** In the prototype, New routine sets tomorrow at 7:00am and opens When,
  but no routine is saved (inferred).
- [Open question] **Adding from the first run.** In the first run, Add to my coffees returns to "Now add your first
  coffee", not Home (inferred from the back trail).
- [Open question] **Tune and "Brews at".** The coffee's page says "Brews at…" from the roast, ignoring a tune you've
  saved.
- [Open question] **Two clocks.** The When wheel counts from 5:20pm (first slot 5:30pm), while the app's clock says
  3:40pm.
- [Open question] **Sheet tops differ.** The settings sheet starts at 62, the camera sheet at 68.
- [Open question] **One fill gauge.** The first run's fill and Care's Add water and Add beans are the same gauge: make
  it one component.
- [Open question] **A sharper photo.** The machine photo is 1024 px and goes soft when closed in on the display. A
  2048 px photo would fix it.
- [Open question] **A shop.** Buying beans was an optional bonus in round 1's brief, and was never built (inferred).
