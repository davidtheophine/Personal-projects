// Where things sit on the phone, in design points (the 402×874 iPhone 17 Pro screen that
// assets/home.png is drawn at, 3x). Plain JS so the lab (Vite) can draw the same island in DOM.
//
// Settled by Simulator screenshots: change a number here, never inline in a component.

export const STAGE = { width: 402, height: 874 }

// The hardware cutout's top on a 17 Pro. Its status bar centres at y ≈ 32.5, so a 37.33-pt pill
// starts at 13.83; at 11.33 the real cutout poked out under the compact pill.
export const TOP = 13.83

// The hardware Dynamic Island on a 17 Pro: the black pill the camera sits in. At rest our pill
// is drawn exactly over it, so on the phone the two read as one shape (?ring=1 outlines it).
export const PILL = { width: 126, height: 37.33, top: TOP, radius: 18.67 }

// Open, two presets. Both hang from the top; numbers are from the island's own top-left.
//   glTop/gl   the square GL view the bottle lives in (the bottle spans BOTTLE_SPAN of it);
//              glTop keeps it clear of the camera cutout
//   text       'over': the name and distance print on the black at the foot, over the lower
//              part of the GL view (the engine eases the bottle down under them: setTextBand);
//              'below': in their own band under the GL view
//   foot       the padding under the last line ('over')
//   textTop    where the words' band starts ('below')
//   textBottom the lowest the words may reach ('below')
//   hugHeight  'below': while there are no words yet (the beer pours, the bar is still being
//              found), the card hugs the bottle's circle with the same room under it as beside
// square  Face ID's square: it ends at y 185.83, in the gap between the home screen's row-1
//         labels and row-2 icons (170.7–191.0)
// card    a wide card: it ends at y 275.83, in the gap after the row-2 labels (271–291.5)
//
// The card (David, 2026-12-04: "a bit too narrow… the bottle a bit smaller, more centred, so it
// looks like it's in a circle"): 200 wide, the widest that keeps ~7 pt from the icons in
// columns 1 and 4 (they end at x 94 and start at 307.5), and 262 tall, the shortest that still
// ends below the row-2 labels. The bottle (0.9 of its 142-pt view, ~128 pt) turns inside a
// circle with 36 pt either side; its top clears the camera by 6 pt. While it loads it's 200 x
// 193, hugging the bottle's circle with 22 pt under it; the words then sit 13 pt under the
// circle and 18 above the foot (David, 2026-12-04: tighter at the bottom, above all with the
// name showing).
export const ISLAND_STYLES = {
  square: { width: 174, height: 172, top: TOP, radius: 40, glTop: 38.8, gl: 130, text: 'over', foot: 12 },
  card: { width: 200, height: 240, top: TOP, radius: 50, glTop: 36, gl: 142, text: 'below', textTop: 182, textBottom: 234, hugHeight: 193 },
}
// The card is the default: the bottle is the hero, and in the square its beer sits under the
// words whenever it points straight ahead (the common case while walking). Both grow from the
// pill like Face ID; switch to 'square' for the exact Face ID proportion.
export const ISLAND_STYLE = 'card' // 'card' | 'square'
export const OPEN = ISLAND_STYLES[ISLAND_STYLE]

// Compact, like a Live Activity: wider than the hardware pill, with a leading bottle glyph and
// the trailing distance on either side of the camera. 240 wide: anything under ~230 truncates
// "1.2 km". It reaches under where the phone's signal bars sit, so the status bar hides while
// it's up (Phone.jsx); home.png has no status bar of its own any more.
//
// Inside, like Apple's compact views, each sits in its own end of the pill, placed by blurring
// (David, 2026-12-04: "blur the bottle icon and fit it nicely in the extreme left end", then
// "more padding… more optically vertically centred"). Blurred to a squint (2.5 pt), the bottle
// is a blob whose centre is GLYPH_MASS of its box down from the top: lower than the box's centre,
// since the body outweighs the neck, but not as low as its centre of mass (59%, which left an
// upright bottle sitting high). The bottle turns about that point, so its blob stays put at
// every bearing; the point sits a little inside the left end-cap's centre. At 21 pt the swept
// blob keeps ~10 pt from the pill's left edge and 7-9 pt from its top and bottom whichever way
// it points. The distance mirrors it, right-aligned into the other end.
const COMPACT_W = 240
const COMPACT_H = 37.33
export const GLYPH_MASS = 0.54 // the blurred glyph's visible centre, from its box's top
export const COMPACT = {
  width: COMPACT_W,
  height: COMPACT_H,
  top: TOP,
  radius: COMPACT_H / 2,
  glyph: 21,
  glyphCx: (402 - COMPACT_W) / 2 + 21.3, // the blob's centre: 2.6 pt inside the end-cap's centre
  textRight: (402 + COMPACT_W) / 2 - 11, // the distance ends 11 pt inside the pill, right-aligned...
  textWidth: 46, // ...and may start right at the camera's edge (x 264): "9.9 km" is 44.6 pt
}

// Fraction of the GL square the bottle's length spans, so it can turn without clipping.
export const BOTTLE_SPAN = 0.9

// ---------------------------------------------------------------------------------------------
// The circle (David, 2026-12-09): instead of a card, the island extends from the pill into a
// circle that hangs just under it, like a drop forming, joined to the pill by two smooth necks;
// the bottle turns inside it on a faint compass. "Far smaller" than his reference (a mirror
// circle ~74% of the screen's width): 188 pt, 47%. Its top sits 4 pt up into the pill's foot,
// so the two read as one shape.
//   gl     the bottle's GL view: the same 142-pt square as the card's, centred in the circle
//   reach  how far the bottle reaches from its pivot (its neck tip) at any bearing, clear of
//          the words on the dial; the engine frames it to that (engine.setFrame: span, pivot)
//   neck   the radius of the fillets joining the pill to the circle
// The bottle turns about its blurred centre (pivot 'optical'), not its middle: the full body
// outweighs the neck, and a bottle spun on a table turns about its weight too.
const CIRCLE_D = 188
export const CIRCLE = {
  d: CIRCLE_D,
  r: CIRCLE_D / 2,
  top: TOP + PILL.height - 4,
  cx: STAGE.width / 2,
  cy: TOP + PILL.height - 4 + CIRCLE_D / 2,
  gl: 142,
  reach: 65,
  neck: 14,
  pivot: 'optical',
}
CIRCLE.span = (2 * CIRCLE.reach) / CIRCLE.gl

// The compass on the circle's black, printed straight on it (no raised bezel): faint dark-grey
// ticks round the rim, longer every 30 degrees, and the four cardinal letters set into the tick
// ring. The whole card turns with the phone's heading so N is north; the letters orbit but stay
// upright.
export const BEZEL = {
  every: 6, // a tick every 6 degrees
  majorEvery: 30,
  outer: CIRCLE.r - 5, // where the ticks end, 5 pt in from the rim (1 pt clear of the pill's foot)
  // David, 2026-12-10: the letters "too small and almost invisible", all four the same, and the
  // lines "a bit more prominent"
  minorLen: 3.5,
  majorLen: 6.5,
  minorWidth: 1.2,
  majorWidth: 1.7,
  minorInk: 'rgba(255,255,255,0.24)',
  majorInk: 'rgba(255,255,255,0.46)',
  letterR: CIRCLE.r - 9.4, // the letters' centres, in the tick ring (N clears the pill's foot)
  letterSize: 11.5,
  // N, E, S and W alike (David, 2026-12-10: same brightness, then "too prominent now when
  // compared to the distance": a step down from 0.72 and semibold)
  letterInk: 'rgba(255,255,255,0.58)',
  letterWeight: '500',
  clearDeg: 9, // no ticks this close to a letter
}

// The words on the dial (David, 2026-12-09: "labels can't appear outside the dynamic island,
// make them appear on the dial", then "too cluttered. Remove the place name altogether. Just keep
// the distance but make it less bold"; 2026-12-10: quieter, and "straight and not curved to the
// dial"): the distance alone, in a regular weight, one level line centred at the dial's foot, in
// the band between the bottle's sweep and the tick ring, so the bottle never covers it. Its top is
// fixed just under the sweep; a line too wide for the ring there shrinks (only "You’re here" does).
export const DIAL = {
  // the line's cap top, below the circle's centre. David, 2026-12-10: "bring it up a tad": 3 pt up
  // from just clear of the bottle's sweep, so the cap's very tip can graze the digits' tops, and
  // only while it points straight down
  top: CIRCLE.reach - 0.5,
  ringIn: BEZEL.outer - BEZEL.majorLen - 1.5, // its corners stay this close to the centre: inside the long ticks
  distance: { size: 11, min: 8.5, weight: '400', ink: 'rgba(255,255,255,0.7)' },
  em: 0.56, // SF's average advance, a touch wide so nothing runs into the ticks
  capH: 0.72, // SF's cap height, per pt
}

// ---------------------------------------------------------------------------------------------
// The lock screen (David's, 2026-12-09, on the iPhone 17 Black wallpaper): the date and the big clock up top,
// and the two quick buttons at the foot, the beer where his flashlight is. Measured from his
// screenshot: 54-pt discs, centred 78 pt in from each side and 74.5 pt up from the bottom.
export const LOCK = {
  date: { cy: 86, size: 20 },
  clock: { top: 96, size: 104 },
  button: { d: 54, inset: 78.3, cy: STAGE.height - 74.5, glyph: 27 },
}

export const centerX = (w) => (STAGE.width - w) / 2

// The GL view's rect in stage coordinates. It never moves or resizes: the island clips it.
export function glRect(open = OPEN) {
  return { left: centerX(open.gl), top: open.top + open.glTop, width: open.gl, height: open.gl }
}
