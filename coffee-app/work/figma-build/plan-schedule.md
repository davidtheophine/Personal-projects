# Plan: Schedule & your brews (flow `schedule`, page `↳ Ondo · 08 Schedule & your brews`, 2779:2144)

Flow 6 of 10. 10 round-5 frames (dump/schedule). No variants, no close-ups in this flow.

## Page header (0, 0)
- Eyebrow: `Ondo · Flow 06 of 10`
- Title: `Schedule & your brews`
- Lede: Brew it later without leaving the sentence. The clock key at its end opens two wheels, a day and a time, and
  the time becomes words in the sentence: "Make me 2 cups of Geisha today at 6:00pm". Home then waits, Cancel beside
  Brew, until the machine starts itself. Your brews, in the menu, keeps your routines and what you've made.

## About this flow (section under the header, notes 320 wide, 24 apart)
1. How it works · **From the clock to a cup**: Tap the clock key at the end of the sentence. Turn the day and time
   wheels (it suggests 6:00pm) and tap Done. The sentence now ends "today at 6:00pm" and the bar says Schedule. Home
   waits, then the machine starts at 6:00pm by itself.
2. Decision · **The time is two wheels**: Every editor in Ondo is the same wheel, so the time is too: a day wheel (now,
   today, tomorrow) beside a time wheel in half hours. Picking now takes the time away. Back keeps the old time; Done
   writes the new one.
3. Decision · **No alarm button anywhere**: You schedule from the round clock key that ends the sentence, and change a
   time by tapping its words. Once there's a time, the bar is one full-width Schedule: a second button beside it would
   say the same thing twice.
4. Decision · **Waiting isn't brewing**: While an order waits, Home shows no progress tracker. The machine's own display
   says what it will make and when it starts; the words under the sheet say "Today, in 2 h 20 min". Cancel sits as a
   key beside Brew, which brews now.
5. David said: "in this case this button is redundant and shouldn't be there. The other schedule button should just
   take up the whole width" (David · round 3, on the alarm button once a time is set)
6. David said: "make the plus button the schedule button and remove the schedule button from next to the brew button
   completely" (David · round 4)
7. David said: "No progress tracker when its scheduled" (David · round 4, on Scheduled)

Sources: story.md (schedule) and navmap.md (Schedule; journeys 4 and 11), the code and NOTES.md.

## Main flow (row at y ≈ 900; label y 240, phone y 320, notes y 1242 in each section)

Sections, left to right, 160 apart. Off-page exits end at an `Arrow label` pill (placed now, in phase 1). Left-side
keys (Back, Cancel) exit left to a pill on the left; right-side actions exit right. Gap phone → pill is 120, widened
where the gesture label needs it (label width + 48).

### `1 · When`: "The time editor: two wheels, the day and the half hour. Opened from the clock key that ends Home's sentence, or from the time's words."
- **1.1  Today at 6:00pm** · `when · the day and time wheels; Done writes the time` · frame `when · Today at 6:00pm` (dump `sentence--when`)
  - Decision · **Two wheels, one turn each**: The day wheel is now, today or tomorrow; the time wheel lists half hours
    from the next one to the end of tomorrow, so nothing in the past is offered. Picking "now" takes the time away.
  - David said: "this is not a good time picker" (David · round 3, on the first time picker)
  - David said: "Should have a back button for these states" (David · round 4, on the wheel editors)
  - Left pill `→ 04 Home & the menu` (Back returns to the sentence it opened from).

### `2 · With a time`: "The time is words in the sentence, and the bar is one full-width Schedule."
- **2.1  2 cups of Geisha today at 6:00pm** · `sentence · with a time, the bar is one Schedule` · frame `sentence · 2 cups of Geisha today at 6:00pm` (dump `sentence--sentence-scheduled`)
  - Decision · **One full-width Schedule**: With a time in the sentence, the main action changes its word from Brew to
    Schedule and keeps the whole bar. Every white word still opens its editor: the count, the drink, the coffee and the
    time.
  - Rule · **The time is part of the sentence**: Once set, the time is words in the sentence, white because you can
    change them; tapping "today at 6:00pm" reopens the wheels. The clock key goes: it was only there to add a time.

### `3 · Scheduled`: "Home while the order waits: the display says when it starts, Cancel | Brew in the bar, no tracker."
- **3.1  2 cups of Geisha at 6:00pm** · `scheduled · Home while it waits: Cancel | Brew` · frame `scheduled · 2 cups of Geisha` (dump `brewing--scheduled`)
  - Decision · **No tracker while it waits**: Scheduled draws no progress ruler: nothing is happening yet. The
    machine's display, closed in as in Brewing, shows the drink, the start time, the coffee's mark and "Starts in 2 h
    20 min".
  - Rule · **Cancel | Brew**: A second action is a key left of the main one, which takes the rest of the bar. Cancel
    takes the time away and goes back to Home's sentence; Brew starts it now.
  - How it works · **It starts itself**: At 6:00pm the machine starts on its own and Home becomes Brewing. Away from
    the app, the Live Activity says "Starts today, 6:00pm" on the lock screen (Flow 10).
  - Left pill `→ 04 Home & the menu` (Tap Cancel). Right pills `→ 06 Brewing` (Tap Brew) and `→ 06 Brewing`
    (At 6:00pm, by itself, from the display).

### `4 · Your brews`: "From the menu: the routines the machine keeps, each on or off, and your recent cups."
- **4.1  Your brews** · `brews · routines and recent brews, opened from the menu` · frame `brews · Your brews` (dump `brewing--brews`)
  - How it works · **Routines and recent cups**: Opened from the menu; Back goes to Home. A routine repeats an order
    (Weekdays at 7:00am), switched Off | On. Tap a recent cup and Home's sentence takes that order. New routine
    starts from the wheels.
  - David said · **One of two, clearly**: "this UI element should have more communication that only one can be
    selected at a time. Segmented control" (David · round 1). Routines switch with Off | On.
  - David said · **Smaller headers**: "Header size across pages need to be made smaller" (David · round 4)
  - Left pill `→ 04 Home & the menu` (Tap Back). Right pills `→ 04 Home & the menu` (Tap a recent cup) and
    `→ 1.1 When` (Tap New routine).

## States (second row; each screen tagged `State`)
### `States · When`: "The same wheels, opened on another day, or with no time yet."
- **1.2  Tomorrow at 7:30am** · `when · the day on tomorrow, the times follow it` · frame `when · Tomorrow at 7:30am` (dump `sentence--when-tomorrow`)
  - How it works · **The day moves the times**: Turning the day wheel to tomorrow swaps the time wheel to tomorrow's
    half hours, keeping the same time of day where it can. Here: tomorrow at 7:30am, a morning cup.
- **1.3  From the clock key** · `when · no time yet, so it proposes 6:00pm` · frame `when · From the clock key` (dump `sentence--when-from-key`)
  - Decision · **It proposes 6:00pm**: With no time yet, the clock key opens on today at 6:00pm, the time in David's
    own Figma sentence, so one tap on Done schedules it. This order is a latte: the circles show its milk.
### `States · With a time`: "The longest order the sentence holds."
- **2.2  The longest order** · `sentence · 8 cups of Pink Bourbon tomorrow at 10:30pm` · frame `sentence · 8 cups of Pink Bourbon tomorrow at 10:30pm` (dump `sentence--sentence-scheduled-long`)
  - How it works · **Long orders size down**: The sentence is fitted to its room above the bar. The longest order
    steps down from 40 to 36, so no name breaks, and the sheet and machine get a little smaller to match.
### `States · Scheduled`: "Waiting on other orders: another drink, another day, the longest name."
- **3.2  A latte tomorrow at 7:00am** · `scheduled · "with" for a latte, and tomorrow's wait` · frame `scheduled · A latte tomorrow at 7:00am` (dump `brewing--scheduled-morning`)
  - Rule · **"with" for milk drinks**: A latte, cappuccino or americano is "with" its coffee; cups and espresso are
    "of". The wait reads "Tomorrow, in 15 h 20 min", counted from the app's one clock, 3:40pm.
  - David said: "of -> with" (David · round 4, on "1 latte of Geisha")
- **3.3  8 cups of Pink Bourbon** · `scheduled · a name never breaks across lines` · frame `scheduled · 8 cups of Pink Bourbon` (dump `brewing--scheduled-pink-8`)
  - Rule · **Names never break**: A count or a coffee's name never breaks across lines: "8 cups of / Pink Bourbon / at
    6:00pm". The sheet's edge follows the words; the display keeps its size and place.
### `States · Your brews`: "Your brews after a taste check."
- **4.2  After a taste check** · `brews · the cup you just rated tops Recent` · frame `brews · After a taste check` (dump `brewing--brews-rated`)
  - Decision · **Recent, with how it tasted**: Each recent cup carries its taste-check word: "Just right", "Sour",
    "Not rated". After a taste check the cup you rated tops the list, "Today, 3:42pm · A touch bitter", its word a
    little brighter. Tap any cup to make it again.
  - Decision · **Lists, not sentences**: Two plain lists: each row a white line over a dim one, the coffee's mark at 40.
    David voted no on saying the brews as sentences and on a week view, so they stay lists.

## Arrows (phase 2; blue solid = you do it, grey dashed = by itself / back)
| From | To | Label | Style |
|---|---|---|---|
| 1.1 `Primary · Done` | 2.1 | Tap Done | solid |
| 1.1 `Key · Back` (exits left) | pill `→ 04 Home & the menu` | Tap Back | dashed |
| 2.1 `Primary · Schedule` | 3.1 (enters its left edge above the Cancel pill; elbow in the section gap) | Tap Schedule | solid |
| 2.1 `Word · today at 6:00pm` | 1.1 | Tap the time | dashed (draw only if it routes clear; else link only) |
| 3.1 `Primary · Brew` | pill `→ 06 Brewing` | Tap Brew | solid |
| 3.1 `Display` | pill `→ 06 Brewing` | At 6:00pm, by itself | dashed |
| 3.1 `Key · Cancel` (exits left) | pill `→ 04 Home & the menu` | Tap Cancel | solid |
| 4.1 `Back button` (exits left) | pill `→ 04 Home & the menu` | Tap Back | dashed |
| 4.1 first `Recent` row | pill `→ 04 Home & the menu` | Tap a recent cup | solid |
| 4.1 `Primary · New routine` | pill `→ 1.1 When` | Tap New routine | solid |

States: no arrows.

## Prototype links (phase 2)
1.1 Done → 2.1; 2.1 time words → 1.1; 2.1 Schedule → 3.1; 3.1 time words → 1.1; 4.1 New routine → 1.1;
1.2 / 1.3 Done → 2.1. `page.flowStartingPoints = [{ nodeId: 1.1, name: "Schedule" }, { nodeId: 4.1, name: "Your brews" }]`.

## Parts · schedule (phase 2, bottom of the page, each with a note)
- `Brews row` (Kind = Routine | Recent): text pair + segmented Off | On, or mark 40 + text + chevron; 68/69 tall, hairline top.
- `Display · Scheduled` (if the Brewing flow's display component doesn't cover it): drink + time, Contour outline,
  coffee + "Starts in …" on black, for the machine's display.
- Wheel pair: use the DS wheels; a part only if the DS lacks the tilted rows.

## Built in phase 1 (Figma ids)
- Page header 2788:4021 · About this flow 2788:4025
- Main: 1 · When 2788:4068 (phone 2788:4075) · 2 · With a time 2788:4093 (2788:4100) · 3 · Scheduled 2788:4123 (2788:4130)
  · 4 · Your brews 2788:4164 (2788:4171)
- States: States · When 2788:4193 (2788:4202 tomorrow, 2788:4213 from the key) · States · With a time 2788:4219 (2788:4228)
  · States · Scheduled 2788:4234 (2788:4243 morning, 2788:4259 pink 8) · States · Your brews 2788:4265 (2788:4274)
- Exit pills: 2788:4091 (1.1 Back) · 2788:4146 (3.1 Cancel) · 2788:4148 (3.1 at 6:00pm) · 2788:4150 (3.1 Brew)
  · 2788:4187 (4.1 Back) · 2788:4189 (4.1 recent cup) · 2788:4191 (4.1 New routine)

## Built in phase 2 (Figma ids)
- Phones filled (all 10, placeholder off): 1.1 2788:4075 · 1.2 2788:4202 · 1.3 2788:4213 · 2.1 2788:4100 · 2.2 2788:4228
  · 3.1 2788:4130 · 3.2 2788:4243 · 3.3 2788:4259 · 4.1 2788:4171 · 4.2 2788:4274. DS instances: Machine, Circles, Bar,
  Status bar, Menu / Back button, Page title, Wheel/Day + Wheel/Time (1.1: 2797:4983, 2797:4990).
- Parts · schedule 2794:9801: Display · Scheduled 2794:9877, Display marks 2794:9868 / 9872 / 9876, Brews row set
  2794:9928, Coffee mark 40 2794:9819 / 9834 / 9849 / 9864; notes 2799:2918, 2799:2923, 2799:2928, 2799:2933.
  Registry: registry-parts-schedule.json.
- Arrows (vector, label): Tap Done 2802:2934/2935 and Tap Schedule 2802:2937/2938 on the page; Tap Back (1.1)
  2802:2940/2941; Tap Brew 2802:2943/2944; At 6:00pm, by itself 2802:2946/2947; Tap Cancel 2802:2949/2950; Tap Back
  (4.1) 2802:2952/2953; Tap a recent cup 2802:2955/2956; Tap New routine 2802:2958/2959. 2.1 time words → 1.1 is a link
  only (an arrow would cross Tap Done).
- Prototype: 1.1 / 1.2 / 1.3 Done → 2.1; 2.1 Schedule → 3.1; hotspots "Word · today at 6:00pm" 2802:2961 (2.1) and
  "Word · at 6:00pm" 2802:2962 (3.1) → 1.1; 4.1 New routine → 1.1. Flow starts: 1.1 "Schedule", 4.1 "Your brews".
