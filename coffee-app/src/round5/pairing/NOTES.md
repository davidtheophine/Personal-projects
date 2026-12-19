# First run (pairing): notes, round 5

Six views: `pair-hello` → `pair-near` → `pair-found` → `pair-connected` → `setup-fill` → `setup-coffee`. There's now **one
design** (one look, `card`, so no pill). Every view is in `noSheet` and draws its own pale sheet with the kit's
`TopSheet` and `Machine`. That keeps the sheet one piece from view to view, and it springs to the words under it
through the kit's `Fit`.

Files: `index.tsx` (the steps, the sheet, the card, the live simulation, the shots), `Gauge.tsx` (the fill's gauge),
`pairing.module.css`. `Display.tsx` (Machine speaks' display) is deleted.

## What changed, and which of his comments it answers

- **His votes: "Bring it close · A card rises" yes; "Machine speaks", "Same shape on both" no.**
  - The card (round 4's `nearbyCard`, from `ideas/first-run`) is now this part's own pair-found.
  - The Machine speaks, Sentence carries it and All black looks are deleted, along with the machine's drawn display
    and Same shape on both.
  - pair-near is the search: the sheet and his photo, "Hold your phone near **Ondo**", a back key, and a disabled
    "Looking for Ondo".
  - Live, after 2.8 s it goes to pair-found and the card rises over the same sheet, dimmed under a flat 64 % scrim.
  - Still, pair-near is the search and pair-found is the risen card, so each view has its own frame.
- **"These should be the primary black button and keep the gradient stroke"**: the card's Connect is the kit `Bar`
  with `ground="sheet"`, and Not now is a sheet `Key`. The local Lit glass override is gone; the kit does it now.
- **"Let's not do this whole thing of connecting it in different rooms…" and "I don't want to do this step of
  configuring location anywhere on this app"**: the room step is gone.
  - The flow is found → Connect → connected, with no Segmented, no room words and no room on the display.
  - Connected says "**Ondo** is connected" and "Next, fill it with water and beans."
  - Shot `pair-found-living` (the longest-room shot) is removed, since what it showed no longer exists.
- **"Let's have a yellow warning text here"**: setup-fill says what's still needed in the kit `Warning`, on the black
  under the detail.
  - The wording: "Add water and beans to brew", "Add water to brew" or "Add beans to brew".
  - The test is whether the order's cups can be made. The line goes once both supplies can.
- **"I don't like this kind of text heirarchy and layout"** (the 5 cups Water circle): the fill is now two steps in
  his approved Add beans layout.
  - Water, then beans.
  - On the sheet: the machine, the supply's name small ("Water in the tank" / "Beans in the hopper"), the figure big
    ("5 cups") and the shallow arc ruler.
  - Under the sheet: his 40 sentence ("Fill the tank / **to the line**", "Fill the hopper / **with beans**", then
    "The tank is **full**"), one detail line and the warning.
  - Bar: Later | Done.
- **More top padding, the status bar over everything**: the machine's room starts at 84, clear of the status bar (62)
  and the top row. The back key is the kit `BackButton` and Later is the kit `LeadPill`, both at `R5.top`.
  - `paleTop` lists pair-hello, pair-near, pair-connected, setup-fill and setup-coffee, so the status bar is dark there.
  - pair-found isn't listed: its top is the sheet under the scrim (about #575757), and light ink reads there.

## Calls I made (redirect me)

- **The card rises over pair-near's own sheet, not over black.**
  - Round 4 had it over a black page with the statement. Now hello → near is one sheet whose words change, and the
    frozen search frame isn't a blank black page.
  - The cost: a dimmed second photo behind the card's photo.
- **Fill steps live in one view** (`setup-fill`, so its id is kept). The step is local state.
  - In a frozen shot it comes from the machine: water below full means the water step, otherwise the beans step.
  - Live, entering empties the machine, and each step's supply rises to full: water a cup per 0.45 s, beans per
    0.2 s, after 0.9 s. These are settings' care timings.
- **Done is disabled** until the step's supply can make the order's cups (2). The yellow line says why.
  - On the water step, Done goes to the beans step. On the beans step, it goes to setup-coffee.
  - **Later** (a Key) skips to setup-coffee on either step.
  - The beans step has a back key at the sheet's top left, which returns to the water step.
- **Full is 8 cups of water and 20 of beans**, as settings' care has them (round 4's first run said 14 for beans).
- **"0 cups" when empty**, not "Empty": the gauge always shows a value and unit, as his circles do. The arc is all
  faint.
- **setup-coffee**: Pick one | Scan your bag in the bar. Later is the kit `LeadPill` at the top right, which goes to
  Home.
- **The gauge is a copy** of settings' `ArcGauge` (`Gauge.tsx`), not an import, because settings is being reworked in
  parallel. It has the same radius (620), span (300), ticks, pin and type. Only the band's height is mine (200).
- **The card hides once it's down** (`visibility`, set when its spring finishes). That way nothing in it can be
  focused or clicked off-screen. Clicking it there scrolled the phone's overflow in the click test.

## Tokens

| Token | Value |
|---|---|
| statement | kit Sentence: Inter 500 40, white 38 %; its facts white |
| detail | Inter 400 17/24, white 56 %, 8 under the statement |
| warning | kit Warning (#FFD60A, 500 17/24), 12 under the detail |
| gauge | name 400 16/20 at 50 %; figure 500 56, −2 %, tabular; unit 400 21 at 50 %; arc R 620, span 300, ticks black / 20 %, numbers 400 13 |
| card | #f2f2f2, 8 in, top 414, corners 40/40/16/16; photo 296 wide, lid 30 down; "Ondo" 500 40/48; detail 400 17/24 at 50 % |
| scrim | flat #000 at 64 % |
| machine room | top 84 on the sheet; bottom: the sheet's foot −28, or the gauge's top −4 |

## Asks

- **Settings / kit.** The fill gauge would be better as one shared export (a `kit` `Gauge`, or settings' `ArcGauge`
  once it's settled), so care and the first run can't drift apart. Mine is a copy until then.
- **data.ts.** A `FULL = { water: 8, beans: 20 }` export, the tank and hopper in cups. Settings and I each keep one.
