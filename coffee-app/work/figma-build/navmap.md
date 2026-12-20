# Ondo round 5: the navigation map

Read from the code in `coffee-app/src/round5/`. It's what the Figma arrows and `link()` wiring follow. Labels are the
words on screen; [brackets] are an element's aria label where it has no visible word.

- **→ view** means it goes there.
- **back** means it returns to the previous view on the back trail.
- **sets X** means it changes state and stays on the screen.
- **(inferred)** marks what I worked out from how the code behaves, not from a comment or note in it.

## How back works

- **The trail.** Every `go(view)` records where you were, and **back** pops it.
- **Home resets it.** Going to `home` clears the trail. Back with an empty trail goes Home.
- **The menu never joins the trail.** A page opened from the menu goes **back to Home**, not to the menu.
- **Home has two view ids.** `home` and `sentence` are the same screen: the sheet, the sentence and the bar. Stop,
  "Choose…", "Brew this", "Brew it" and "Make … again" land on `sentence`. Done and Skip land on `home`.
- **Editors close with back.** The editors (`cups`, `drink`, `when`) and the open circles (`level-*`) all close with
  back. Back undoes the change; Done keeps it.

Figma frames for each view (`dump/index.json` ids) are listed in `story.md`, per flow.

---

## Views and what every tap does

### First run (`first-run`)

**pair-hello** "Let's set up your Ondo"
- Start → `pair-near`

**pair-near** "Hold your phone near"
- [Back] (top left) → back
- Looking for Ondo (bar, disabled): nothing
- *Auto:* after 2.8 s → `pair-found`

**pair-found** "Ondo, nearby" (the card over pair-near)
- Connect → `pair-connected` (sets paired = false: connecting)
- Not now (key) → `pair-hello`
- [Not now] (the scrim behind the card) → `pair-hello`

**pair-connected**, connecting (frame `pair-connecting`)
- Connecting (bar, disabled): nothing
- *Auto:* after 1.8 s → sets paired = true, so the screen becomes "Ondo is connected"

**pair-connected**, connected
- Next → `setup-fill`

**setup-fill**, water stage
- *On entry:* the machine empties, then the level rises as you "pour".
- Done → the beans stage, same view (sets stage = beans). Disabled until there's water for the order's cups (2).
- Later (key) → `setup-coffee`

**setup-fill**, beans stage
- [Back] (top left) → the water stage
- Done (sets beans = the level) → `setup-coffee`
- Later (key) → `setup-coffee`

**setup-coffee** "Now add your first coffee"
- Scan your bag → `scan`
- Pick one (key) → `coffee`
- Later (pill, top right) → `home`

### Home (`home`, `sentence`)

- [Menu] (top left) → `menu`
- **Pill, top right.** Only when there's a fix:
  - "Needs water ›" → `care-water`
  - "Low on beans ›" → `care-beans`
  - "Descale due ›" → `descale`
- **Circles:**
  - [Water, 250 ml per cup] → `level-water`
  - [Coffee, 15 g per cup] → `level-coffee`
  - [Milk, off per cup] → `level-milk`
- **Sentence words:**
  - "2" [Cups] → `cups`
  - "cups" [Drink] → `drink`
  - "Geisha" [Coffee] → `coffee`
  - [Schedule it] (the clock key, no time set) → `when`. It proposes today at 6:00pm.
  - "today at 6:00pm" [When] (a time set) → `when`
- **Bar:**
  - Brew → `brewing`, when there's no time.
  - Schedule → `scheduled`, when a time is set.
  - Blocked: Fill the tank → `care-water`; Add beans → `care-beans`.
  - Descale due doesn't block: Brew still runs.
- The zoomed-in display (when blocked) is not a button.

### The circles, open (`level-water`, `level-coffee`, `level-milk`)

- No top-left key.
- Drag the ruler: sets that amount per cup, live.
- [Back] (key) → back, putting the amount as it was.
- Done → back, keeping it.

### The menu (`menu`), over Home or a brew

- Coffees → `library`
- Your brews → `brews`
- Care → `care`
- What the taste means → `taste-guide`
- Settings → `settings`
- [Close the menu] (tap the dimmed page on the right) → the view under the menu: `home`, or `brewing` / `done` /
  `scheduled` if it was opened there.
- The head ("Ondo / Ready", or "Needs water" in yellow) is not a button.

### Make me… (`cups`, `drink`)

**cups**
- Turn or tap the wheel, 1–8: sets cups live, and the noun rolls with it.
- [Back] (key) → back, putting the count as it was.
- Done → back.
- The circles on the sheet → `level-*`.

**drink**
- Turn or tap the wheel, or the drum on the machine's display: sets the drink and its amounts.
- [Back] (key) → back, putting the drink and its amounts as they were.
- Done → back.

### Brewing (`brewing`, `done`)

**brewing**
- [Menu] (top left) → `menu`. The brew keeps running under it.
- Stop (key) → `sentence` (sets progress 0).
- The sheet's circles are locked.
- *Auto:* after 12 s → `done`. It uses the cups' water and beans, and one brew off the descale count. If the menu is
  open, it finishes under it.

**done** "2 cups of Geisha ready to pour"
- [Menu] → `menu`
- Rate (key) → `rate`
- Done → `home`

### Taste check (`rate`, `rated`)

**rate** "How was it?"
- No back key.
- Drag the arc: sets the rating (sour −1 … bitter +1, snapping to 0.05).
- Skip (key) → `home`
- Tell Ondo → `rated` (sets the rating)

**rated** (all three ideas)
- Done → `home`. No other taps: its circles are pictures, not buttons.

### Schedule (`when`, `scheduled`, `brews`)

**when**
- The Day wheel (now / today / tomorrow) and the Time wheel (half hours): set a draft.
- Done → back (sets the order's time from the draft; "now" clears it).
- [Back] (key) → back, dropping the draft.

**scheduled** "2 cups of Geisha at 6:00pm"
- [Menu] → `menu`
- "at 6:00pm" [When] → `when`
- Cancel (key) → `sentence` (clears the time)
- Brew → `brewing` (clears the time: brew now)

**brews** "Your brews"
- [Back] → back. From the menu, that's Home.
- Off | On on each routine: sets that routine on or off. It's local to the page.
- [Make 2 cups of Geisha again], and each recent row → `sentence` (sets the order to that brew).
- New routine → `when` (sets the time to tomorrow at 7:00am). Done there comes back to `brews`. No routine is added
  (inferred).

### Coffees (`coffee`, `library`, `coffee-info`, `taste`, `taste-guide`)

**coffee** (the carousel under the sentence)
- [Back] (top left) → back
- **Cards:**
  - Tap a side card: it springs to the middle (sets the focus).
  - Swipe the track: moves the focus.
  - Tap the card in focus → `coffee-info` (sets viewing = that coffee).
  - Tap the Scan a bag card in focus → `scan` (the camera over the carousel).
  - Tap the All coffees card in focus → `library`.
- **Bar, coffee in focus:** Choose Geisha → `sentence` (sets the coffee). Details [About Geisha] (key) →
  `coffee-info`.
- **Bar, Scan a bag in focus:** Scan a bag → `scan`.
- **Bar, All coffees in focus:** See all coffees → `library`.
- The circles on the sheet → `level-*`.

**library** "Your coffees" / "Had before"
- [Back] → back. From the menu, that's Home.
- Any card → `coffee-info` (sets viewing)
- Scan a new bag → `scan` (the camera over the library)

**coffee-info** (a coffee's page)
- [Back] → back
- Tune the taste [Tune the taste of Geisha] (key) → `taste`
- Brew this → `sentence`. It sets the coffee, and adds it to your coffees if it was only "had before".

**taste** "Tune the taste"
- [Back to Geisha] → back
- What it means (key, top right) → `taste-guide`
- Drag any of the five points: sets the tune, live. The title and "Brews at" follow.
- Reset (key) → sets the tune back to as roasted. Disabled when it's already as roasted.
- Save → back (saves the tune)

**taste-guide** "What the taste means"
- [Back] → back. From the menu, that's Home.

### A new bag (`scan`, `scan-reading`, `scan-found`), one sheet over the page behind

- Behind is the library, or the carousel if its Scan a bag card opened it. From the first run, it's the library
  (inferred).
- **Closing** pops all the sheet's own steps and lands on the page that opened it.

**scan** "Show me the label"
- [Close the camera] (× top left) → close
- [Close the camera] (tap the page behind, at the top) → close
- [Scan the label] (the viewfinder) → `scan-reading`
- Scan the label → `scan-reading`

**scan-reading** "Reading the label…"
- Cancel (key) → back to `scan`
- [Close the camera] → close
- *Auto:* after 1.8 s → `scan-found`

**scan-found** "Kiambu AA"
- [Back to the camera] (chevron, top left) → `scan`
- Brew it [Brew Kiambu AA now] (key) → `sentence`. It adds Kiambu AA, sets it as the coffee, and clears the time.
- Add to my coffees → close, with Kiambu AA added. Over the carousel, it's also put in focus.

### Settings (`settings`; `machine` and `notifications` draw the same sheet)

- [Close] (the scrim over the app) → back
- [Name: Ondo. Rename it] → rename in place (sets the name)
- Off | On for each switch:
  - Tell me when it's ready
  - Tell me when it needs care
  - Keep it warm
  - Sounds

  Each sets its switch for the session.
- Forget this machine → sets armed; it now reads "Tap again to forget Ondo"
  - second tap → `pair-hello` (sets paired = false)
- Done → back. From the menu, that's Home.

### Care (`care`, `care-water`, `care-beans`, `descale`, `descale-run`, `descale-done`)

**care**
- [Back] → back. From the menu, that's Home.
- **Circles:**
  - [Water for 6 cups] or [Water for 1 cups, fill it] → `care-water`
  - [Beans for 14 cups] → `care-beans`
  - [Descale in 12 brews] or [Descale now] → `descale`
- **Bar:** the most urgent fix (Fill the tank → `care-water`, Add beans → `care-beans`, Descale → `descale`).
  When all's well, Done → back.

**care-water**, **care-beans**
- [Back] → back
- *On entry:* the level rises to full as you "pour".
- Later (key) → back
- Done → back (sets the level full)

**descale**
- [Back] → back
- Later (key) → back
- Start → `descale-run`
- Tank low: the bar is Fill the tank → `care-water` instead of Start.

**descale-run** (Rinse, Descale, Rinse again)
- No back key.
- Stop → back (to `descale`)
- *Auto:* after 15 s → `descale-done` (resets the descale count to 60 brews)

**descale-done** "Descaled and rinsed"
- No back key.
- Done → back three times: past the run and the descale page, to where descaling was opened (Care, or Home).

### Lock screen (`lock-brewing`, `lock-ready`)

**lock-brewing**
- [Pouring, 2 cups of Geisha, 1:16] (the Live Activity) → `brewing`
- *Auto:* when the 12 s brew finishes (the view opens part-way through it) → `lock-ready`

**lock-ready**
- The notification "2 cups of Geisha / Pour it while it's hot…" → `done`

### Not views (close-ups on the canvas)

- **The Dynamic Island** (`dynamic-island-ticket`) and **Live Activity states** (`live-activity-island`) are close-up
  frames. A long press expands the island; tapping it would open `brewing` (inferred from iOS and the lock screen's
  tap).
- **The machine's display** (`screen-close`, `display-rings`) is a part of other screens, not a view.

---

## Automatic transitions

| From | When | To |
|---|---|---|
| `pair-near` | after 2.8 s | `pair-found` |
| `pair-connected` (connecting) | after 1.8 s | "Ondo is connected" (same view) |
| `setup-fill` | on entry, from 0.9 s: water climbs 1 cup per 0.45 s, beans 1 cup per 0.2 s | the level reaches full (8 water, 20 beans) |
| `brewing` (or the menu over it) | after 12 s | `done` (uses water and beans, 1 off the descale count) |
| `scan-reading` | after 1.8 s | `scan-found` |
| `care-water`, `care-beans` | on entry | the level rises to full |
| `descale-run` | after 15 s | `descale-done` |
| `lock-brewing` | when its 12 s brew finishes (it opens part-way through) | `lock-ready` |

---

## Main journeys

**1. First run.**
`pair-hello` →(Start) `pair-near` →(auto 2.8 s) `pair-found` →(Connect) `pair-connected` (connecting →auto 1.8 s→
connected) →(Next) `setup-fill` water →(pour, Done) `setup-fill` beans →(pour, Done) `setup-coffee`, then one of:

- →(Scan your bag) `scan` →(Scan the label) `scan-reading` →(auto) `scan-found` →(Brew it) `sentence`
- →(Pick one) `coffee` →(Choose Geisha) `sentence`
- →(Later) `home`

**2. Brew now, then the taste check.**
`home` →(Brew) `brewing` →(auto 12 s) `done` →(Rate) `rate` →(drag the arc, Tell Ondo) `rated` →(Done) `home`.
Skipping: `done` →(Done) `home`, or `rate` →(Skip) `home`.

**3. Change the order.**
- Cups: `home` →(tap "2") `cups` →(turn the wheel, Done) `home`
- Drink: `home` →(tap "cups") `drink` →(turn to Latte, Done) `home`. The circles change, and "of" becomes "with".
- Coffee: `home` →(tap "Geisha") `coffee` →(tap Pink Bourbon, Choose Pink Bourbon) `sentence`
- An amount: `home` →(tap the Water circle) `level-water` →(drag the ruler, Done) `home`

**4. Schedule it.**
`home` →(clock key [Schedule it]) `when` (today 6:00pm proposed) →(Done) `home`, now reading "today at 6:00pm" →(Schedule)
`scheduled` "Today, in 2 h 20 min", then one of:

- →(Cancel) `sentence`
- →(Brew) `brewing`
- →(tap "at 6:00pm") `when`

**5. Add a coffee without the scheduler.**
`home` →(Menu) `menu` →(Coffees) `library` →(Scan a new bag) `scan` →(Scan the label) `scan-reading` →(auto)
`scan-found`, then one of:

- →(Add to my coffees) `library` (Kiambu AA among Your coffees) →(Back) `home`
- →(Brew it) `sentence` "Make me 2 cups of Kiambu AA"

**6. A coffee's page, and tuning it.**
- From the menu: `menu` →(Coffees) `library` →(tap Geisha) `coffee-info` →(Tune the taste) `taste` →(pull acidity
  out, Save) `coffee-info` →(Brew this) `sentence`
- From the sentence: `home` →(tap "Geisha") `coffee` →(Details) `coffee-info`
- The guide: `taste` →(What it means) `taste-guide` →(Back) `taste`

**7. Needs water.**
- `home` (yellow "Not enough water for 2 cups", the bar Fill the tank) →(Fill the tank, or the "Needs water ›" pill)
  `care-water` →(the level rises, Done) `home` →(Brew) `brewing`
- Low on beans: the same, through Add beans → `care-beans`

**8. Care and descale.**
`home` →(Menu) `menu` →(Care) `care` (Time to descale) →(Descale, or the Descale circle) `descale` →(Start)
`descale-run` →(auto 15 s) `descale-done` →(Done) `care` →(Done or Back) `home`.

- Tank low: `descale` →(Fill the tank) `care-water` →(Done) `descale` →(Start) …
- From Home's pill: `home` →(Descale due ›) `descale` →(Start) `descale-run` →(auto) `descale-done` →(Done) `home`

**9. Settings, and forgetting the machine.**
`home` →(Menu) `menu` →(Settings) `settings` (a sheet over Home) →(switches, rename) →(Done or the scrim) `home`.
Forget: `settings` →(Forget this machine) "Tap again to forget Ondo" →(tap) `pair-hello`, then journey 1.

**10. The lock screen.**
Lock the phone while it brews. That isn't a tap in the prototype: `lock-brewing` is a view of its own.

`lock-brewing` (the Live Activity counts down) →(auto, when the brew finishes) `lock-ready` →(tap the notification)
`done` →(Rate) `rate` …

Or tap the Live Activity while it brews: `lock-brewing` → `brewing`.

**11. Your brews, again.**
- Again: `home` →(Menu) `menu` →(Your brews) `brews` →(tap "1 latte with Hambela Natural") `sentence` →(Brew)
  `brewing`
- A routine: `brews` →(New routine) `when` (tomorrow 7:00am) →(Done) `brews` (inferred: nothing saved)

**12. Leaving a brew and coming back.**
`brewing` →(Menu) `menu` (the brew keeps running under it) →(tap the dimmed brew) `brewing`. If it finished meanwhile,
→ `done`.

Opening a page from that menu (Coffees, Care…) leaves the brew. Back then goes Home, and the brew's progress isn't
shown there (inferred, an open question in `story.md`).
