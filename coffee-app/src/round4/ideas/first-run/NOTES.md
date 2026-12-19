# First run: the pair key screen

Two ideas for `pair-near` / `pair-found` (row r4-first-run). Both are `noSheet`, both end on the real
`pair-connected` (with `paired: false`, so the existing connecting step runs), and every button goes somewhere real.

## `nearbyCard`: "A card rises"

**What it is.** Pairing the way AirPods and Apple Home do it. The app behind sits on black with what it just asked
("Hold your phone near Ondo", dimmed). The phone listens for 1.5 s, then a plain dark scrim (no glow) comes up and a
pale card rises from the foot. The card holds his machine photo (placed with `Machine`, never redrawn), "Ondo",
"Next to this iPhone, and not set up yet." and one action, Connect.

**pair-found.** The same card stays up: the photo steps smaller and the card asks "Which room is it in?" with a
Segmented (Kitchen, Living room, Office). Next goes to pair-connected. The chevron key goes back to pair-near.

**What it's for.** It tests whether the first moment should feel like the phone noticed the machine, rather than
a form you fill in. It asks one thing at a time on a single object.

**Calls**
- The card is 8 in from the phone's sides and foot. Its top corners are 40, and its bottom corners are 16, concentric
  with the phone's 24. The bar sits inside the card at its width.
- The behind is the black page with the dimmed statement. I didn't use a second machine photo or an empty grey sheet.
- Live, `pair-near` shows the searching moment (black, the statement) for 1.5 s before the card rises. The still
  frames show the risen card, because a frozen searching screen is just a black page.
- "Not now" and a tap on the scrim both go to pair-hello, like dismissing a card on iOS.
- Lit glass: the primary on the pale card is dark glass (a local override in `firstRun.module.css`). Otherwise
  Lit glass's light primary and the light key look the same on `#f2f2f2`.

## `sameShape`: "Same shape on both"

**What it is.** The phone and the machine's display show the same shape, a white hairline Contour (seven rings and
a summit dot, drawn with `stackOf`/`ringPath`). The sentence asks "Does **Ondo** show this shape?" with the phone's
copy of the shape beside it. "It matches" is the primary. A Key, "It doesn't", moves to the next Ondo nearby: a new
shape on both, and the detail reads "That was another Ondo. Here's the next one."

**pair-found.** It reads "Same shape. Put it in the **Kitchen**", with the shape kept small as a seal and the room
named on the machine's display as well. A Segmented picks the room. Connect goes to pair-connected.

**What it's for.** Proving it's *your* machine when there could be two in range (an office, a shared flat), without
a code to type. The shape reuses his Contour language, so the pairing step is already his.

**Calls**
- Four curated shapes cycled by "It doesn't" (in `shape.tsx`). They're white only, because no coffee is involved yet,
  so no coffee gradient appears.
- The rings grow in, one after another (0.52 s each, 60 ms apart). They're set at once when frozen.
- The room is shown on the machine's display on pair-found, so both screens agree on the room too.
- Structurally, pair-found sits close to the pick's (sentence, rooms, Connect). The difference is the shape kept as a seal.

## Asks
1. **A primary for the pale ground.** The skins could take a sheet-ground primary, or `Bar` a `ground` prop. I
   override Lit glass locally for the card's bar.
2. **Share the helpers.** `heroBox` (from pairing) and the photo-placement maths (`machineAt`: lid at 12.6 %, centre at
   48.5 %) are copied here. They'd be better exported from the kit. The same goes for the back chevron key.
3. **Machine constants.** The photo's body proportions are local numbers. A `FULL`/machine-geometry export would
   keep them in one place.
