# First run (pairing): notes

Six views: `pair-hello` → `pair-near` → `pair-found` → `pair-connected` → `setup-fill` → `setup-coffee`. The model is Sonos and Apple Home: say hello, hold the phone near, put the machine in a room, it's connected, fill it, then the first coffee. Every view is in `noSheet`; the two sheet looks draw their own pale sheet with the kit's `TopSheet` and `Machine` (see Asks).

Each screen: a statement at 40 (dim, its white words), a line of detail at 17/24 Regular (white 56 %, as the coffee page sets it), one primary in the kit `Bar` (never the alarm), and secondary actions as kit `Key`s.

## Looks (`ctx.look`, `&pairing=<id>`)

1. **Machine speaks** (`machine`, my recommendation). The pale sheet and his photo. The machine's own display answers each step: "Hold your phone here" with three dots, "Found iPhone" and the room as you pick it, "Connecting", "Hello / Paired with iPhone", then its water and beans as hairline levels. At setup-coffee it goes back to its own drink list. Two circles read the water and beans as they come up ("Empty", then "5 cups"). The sentence only says what to do.
2. **Sentence carries it** (`sentence`). The photo is untouched: its own display, no circles. The sentence reports each state: "Looking for Ondo…" with its dots lighting in turn, "Water for 5 cups, no beans yet", "Water for 8 cups, beans for 14". You pick the room by tapping the white word (a kit `Word`, which steps through the rooms). There's no segmented control.
3. **All black** (`black`). No sheet and no photo, only type. The statement sits high (top 104), with a hairline of the six steps over it (white up to this one, white 14 % after). The fill's figures are set at 96 in tabular figures, and the rooms sit just above the bar.

## Calls I made (redirect me)

- **Rooms.** Kitchen (picked), Living room and Office, on the kit `Segmented`. Living room is the longest string. The found sentence always breaks as "Found Ondo. / Put it in the / Kitchen", so the block's height doesn't jump when the room changes.
- **Back.** It's a chevron `Key` of 80 × 52 at the bar's left, the alarm's footprint mirrored. It's on pair-near (`ctx.back()`) and pair-found. pair-found's back goes to pair-hello, because the search was a moment, not a place: going back to it would only find the machine again. There's no back once connected.
- **Waiting is a disabled primary that names the wait.** "Looking for Ondo" and "Connecting". At the fill, it names what's missing: "Add water and beans", then "Add beans". Next comes on once there's enough for the order's cups.
- **Later** is the quiet way out on setup-coffee. It's a pill at the sheet's top right, the settings button's place (`data-part="lead"`, so the materials style it). In All black it's a 40-tall `Key`. "Pick one" is the `Key` beside "Scan your bag".
- **An empty circle is a word and a mark.** It reads "Empty" (never a faint 0), and it's pressed into the sheet as a ring (`data-locked`). These circles are readings, so they're `div`s with `data-part="circle"`, not buttons.
- **The live prototype simulates the machine.** pair-near finds it after 2.8 s. Connect sets `paired: false`, then pairs after 1.8 s. setup-fill empties the machine, then fills the water (8 cups) and then the beans (14 cups) over about 4.5 s. When `still` is set, nothing runs, and the states come from `machine` in the shots.
- **No ticks.** "Connected" is said in words ("Ondo is in your Kitchen") and by the display ("Hello, Paired with iPhone").

## Tokens

| Token | Value |
|---|---|
| statement | Inter 500 40/normal, white 38 %; words white |
| detail | Inter 400 17/24, white 56 % |
| circle value / unit / name | 500 22/26 (Empty 18) / 400 13 at 50 % / 400 12/14 at 50 % |
| display | 112 × 137 units: label 500 7, text 500 12, room 500 20, Hello 500 24; white and white 38 %; tracks 1 px at 24 % |
| black figures | 500 96/96, tracking −3 %, tabular; empty: 40 at 38 % on the same baseline |
| step hairlines | 2 tall, 4 apart, white / white 14 % |
| motion | the statement fades up 8 px on each step (`springOr(still)`); the sheet springs to the block's height |

**Figma.** The sheet is a frame with fill `#f2f2f2`, corners 24/24/40/40, clip content, its height bound to the block. The display is a 112 × 137 black frame with corner 2 and clip content, inside the photo's display rect. The block is vertical auto layout (statement, then 12, detail, then 20, control), anchored 37 above the bar.

## Asks

- **Sheet.** I need a way to draw the real sheet without the settings button and with a part's own circles, or none (say `Sheet` props `bare` and `circles`). Then the first run could use it instead of my copy (`PaleSheet`: `TopSheet` + `Machine` + a circles row).
- **Kit.** I'd like a back key, since the coffee page and I both draw a chevron `Key`. I'd also like `LeadPill` to take a side (left or right) and a `className`, so "Later" can be the kit's pill.
- **Kit.** `Sentence` with `top` can't hold a detail line under it. For All black I set my own `.say`, a copy of the kit sentence's type.
- **data.ts.** I need a full tank and hopper (`FULL = { water: 8, beans: 14 }`) as machine constants. Mine are local.
