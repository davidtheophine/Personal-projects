# Plan: Lock screen (flow `lock`, page `↳ Ondo · 12 Lock screen`, 2779:2148)

Flow 10 of 10. 6 round-5 frames (dump/lock): 3 phones and 3 close-up strips. His votes: the Dynamic Island ticket and
the notification yes; the Live Activity's paper ticket and its stages card no (not in round 5). `live-activity-island`
is round 5's Live Activity in his approved island design, so it is built.

## Page header (0, 0)
- Eyebrow: `Ondo · Flow 10 of 10`
- Title: `Lock screen`
- Lede: What Ondo shows while you're away from the app. While it brews, the lock screen carries a Live Activity card:
  the stage, the order, the time left and the whole brew as ticks in the coffee's colours. When the cup is ready a
  notification takes over; in other apps the same design lives in the Dynamic Island.

## About this flow
1. How it works · **Away from the app**: Lock the phone while it brews and the Live Activity sits above the flashlight
   and camera: Pouring, 2 cups of Geisha, 1:16 left. It updates once per stage; the timer runs on its own. When it's
   done, a notification says the cup is ready.
2. Decision · **The island's design, everywhere**: The Live Activity is the Dynamic Island's expanded view at the lock
   screen's width: black, corners 24, the coffee's mark at 52, the stage over the order, the time big. The paper
   ticket and the stages card were voted out.
3. Decision · **Built to what iOS allows**: A Live Activity changes in snapshots, one per stage, and animates for 2 s at
   most, so the time left is a system timer. On the lock screen it's a card; the island shows it only while you're in
   another app.
4. David said: "Don't use the ticket and use other variant I showed approval for" (David · round 4, on the lock
   screen's ticket)
5. David said: "I like this kind of live activity" (David · round 1)

Sources: story.md (lock) and navmap.md (Lock screen; journey 10), the code, NOTES.md and the Live Activity constraints.

## Main flow: `1 · Lock screen`: "The lock screen while it brews, then when it's ready."
- **1.1  Brewing, on the lock screen** · `lock-brewing · the Live Activity card while it pours` · frame `lock-brewing · Pouring` (dump `brewing--lock-brewing`)
  - How it works · **One card, one stage at a time**: The card says what the machine is doing (Pouring), the order, the
    time left in tabular figures, and the whole brew as ticks in the coffee's colours, lit up to now. Tapping it opens
    Brewing.
  - Decision · **One clock**: Everything happens on Thursday, December 17 at 3:40pm, and the cup is ready at 3:43. The
    big clock is the time, so the status bar shows none, as on iOS.
  - Right pill `→ 06 Brewing` (Tap the card), in the gap before 1.2 (phones 440 apart for it).
- **1.2  Ready to pour** · `lock-ready · the notification takes over from the card` · frame `lock-ready · Ready` (dump `brewing--lock-ready`)
  - How it works · **Ready: a notification**: When the brew ends, the card gives way to a notification: "2 cups of
    Geisha ready to pour", then "Pour it while it's hot, then tell Ondo how it tastes." Tapping it opens Ready to pour.
  - Decision · **The nudge to rate**: The notification asks you to "tell Ondo how it tastes", which leads into the
    taste check.
  - Right pill `→ 06 Brewing` (Tap the notification).

## States: `States · Lock screen`: "The card with a longer order."
- **1.3  2 lattes with Gayo** · `lock-brewing · Extracting, the order on two lines` · frame `lock-brewing · 2 lattes with Gayo` (dump `brewing--lock-brewing-gayo`), tag `State`
  - Rule · **Wrap before the name**: A longer order wraps before the coffee's name, never inside it: "2 lattes with /
    Gayo Wet-Hulled". The card grows a line; the time stays level with the words.
  - How it works · **Each drink, its own stages**: A latte's stages aren't a pour-over's: here the machine is
    Extracting, and the ticks run in Gayo's colours.

## Close-ups (one section `Close-ups`, the strips side by side, 200 apart; notes in a row under each strip)
- **C.1  The Live Activity, stage by stage** · `live-activity-island · the lock-screen card in each of its states` · frame `Live Activity · States` 2058 × 270
  - How it works · **Five snapshots**: Scheduled says when it starts, with no ruler. Grinding, Blooming and Pouring
    each arrive as one update when the stage changes; the time left runs on its own between them. Ready lights the
    whole ruler: its last state.
  - David said: "No progress tracker when its scheduled" (David · round 4)
- **C.2  The Dynamic Island** · `dynamic-island-ticket · compact, minimal, expanded, and steamed milk` · frame `Dynamic Island · Views` 1083 × 290
  - Rule · **Only outside the app**: The island shows the brew only while you're in another app: compact (mark and
    time), minimal when another activity shares it (a ring), expanded on a long press. Inside Ondo it stays empty; on
    the lock screen it's the card.
  - Decision · **His pick**: David voted yes on this island design in round 4, then asked for it on the lock screen in
    place of the paper ticket.
  - How it works · **Steamed milk**: With no coffee in the cup there's no coffee mark to show, so the compact view
    names the stage instead: Heating, 0:49.
- **C.3  The notification** · `notification · ready, and the longest order` · frame `Notification · Ready` 852 × 206
  - Decision · **Ondo's icon**: The app icon is the app's own composition in miniature: the pale top sheet over black,
    as every Ondo screen is built.
  - Rule · **The longest order**: "8 cups of Pink Bourbon ready to pour" wraps onto two lines and the notification
    grows; "now" stays at the top right.

## Arrows (phase 2)
| From | To | Label | Style |
|---|---|---|---|
| 1.1 (right edge at the clock's height) | 1.2 (left edge, same height) | When it's ready | dashed |
| 1.1 `Live Activity` | pill `→ 06 Brewing` | Tap the card | solid |
| 1.2 `Notification` | pill `→ 06 Brewing` | Tap the notification | solid |

## Prototype (phase 2)
1.1 → 1.2 after a delay (the brew ends; an AFTER_TIMEOUT reaction on 1.1); `flowStartingPoints = [{ 1.1, "Lock screen" }]`.

## Parts · lock (phase 2, bottom of the page)
- `Live Activity` (State = Scheduled | Brewing | Ready; text props stage / order / time): black, radius 24, pad 18/20/20,
  gap 16, mark 52 + text + big time, the ruler 330 × 26 (hidden when Scheduled). Used in 1.1, 1.3 and C.1.
- `Dynamic Island` (View = Compact | Minimal | Expanded | Compact · word). Used in C.2.
- `Notification` (text props): #2A2A2A, radius 22, pad 14/16/14/14, icon 38, head + now + body. Used in 1.2 and C.3.
- `Lock screen chrome`: date, big clock, island, flashlight and camera keys, home indicator. Used in 1.1–1.3.
- `App icon` (the pale sheet over black, 38).

## Built in phase 1 (Figma ids)
- Page header 2788:4850 · About this flow 2788:4854
- Main: 1 · Lock screen 2788:4891 (1.1 phone 2788:4898, 1.2 phone 2788:4914; pills 2788:4909, 2788:4925)
- States: States · Lock screen 2788:4927 (1.3 phone 2788:4936)
- Close-ups 2788:4947 (Live Activity · States 2788:4954, Dynamic Island · Views 2788:4968, Notification · Ready 2788:4987)

## Built in phase 2 (Figma ids)
- Parts · lock 2792:5422: Live Activity set 2792:9064, Dynamic Island set 2792:10750, Notification 2792:10751,
  Lock screen 2792:10761, App icon 2792:5517, ring 2792:5504, flashlight 2792:5508, camera 2792:5512, 9 coffee marks,
  7 stage rulers (registry-parts-lock.json); 7 notes.
- Phones filled: 1.1 2788:4898, 1.2 2788:4914, 1.3 2788:4936; strips C.1 2788:4954, C.2 2788:4968, C.3 2788:4987.
- Arrows 2793:7398 (dashed, When it's ready), 2793:7401 (Tap the card), 2793:7404 (Tap the notification).
- Prototype: 1.1 AFTER_TIMEOUT 4 s → 1.2; flowStartingPoints = 1.1 "Lock screen".
