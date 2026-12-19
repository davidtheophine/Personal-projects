// Every tunable of the phone shell that isn't island geometry (that lives in islandGeometry.js).
// Plain JS, no React Native imports. Change a number here, never inline in a component.

// ---------------------------------------------------------------------------------------------
// Control Center: the pull-down
// ---------------------------------------------------------------------------------------------
// Where the prototype starts: David's lock screen (2026-12-09), with the beer where his
// flashlight is. Before that it started on our Control Center, because on a real iPhone a swipe
// from the top edge opens iOS's own over ours; a pull from mid-screen (or a two-finger swipe on
// the web) still brings ours down. Dev links still override.
export const START_STATE = 'home'

// Which island the beer opens: 'circle' (a drop that swells out of the pill, the bottle on a
// faint compass) or 'card' (Face ID's rounded card). The lock screen's Circle | Card switch
// flips it; when the island is open it folds into the pill first and grows back as the other.
export const SHAPE = 'circle'
export const SHAPE_SWAP_MS = 380

// What closing the open island does: tapping outside it, tapping it, or the beer again.
//   'close'    it goes back into the Dynamic Island and the beer ends; the beer opens it afresh
//              (David, 2026-12-10: "I don't want the minimized-in-the-bar state in this
//              prototype right now")
//   'compact'  it folds into the Live Activity pill (the bottle pointing the way, the distance);
//              a tap or a hold on the pill opens it again. The beer still ends it.
export const MINIMIZE = 'close'

// The lock screen's quick buttons swell under the finger, like iOS's, and act on a tap or a hold.
export const LOCK_PRESS = {
  scale: 1.17,
  in: { duration: 300, dampingRatio: 0.7 },
  out: { duration: 520, dampingRatio: 0.62 },
  holdMs: 320,
}

// The web has no swipe on a desktop: a two-finger trackpad swipe (wheel events) down opens
// Control Center, up closes it, once this much scroll has gathered in one gesture.
export const WEB_WHEEL = { threshold: 60, gapMs: 180 }

export const CC_PULL = {
  // In Expo Go a swipe from the top edge opens the real Control Center (or Notification Center),
  // so ours ignores pulls that start this close to the top of the screen.
  topGuard: 60,
  // How far the finger travels for a full reveal (points). The reveal follows the finger 1:1
  // over this distance; past it the grid stretches with rubber-band resistance.
  distance: 250,
  // Pan activation: a downward move of this many points; a sideways move first fails it.
  activeOffset: 10,
  failOffsetX: 24,
  // Release: open if the projected rest point passes this fraction of `distance`.
  commit: 0.5,
  // Apple's exponential-decay projection rate (motion.js project()).
  deceleration: 0.998,
}

// Springs for the reveal, in Apple's two-parameter form. Open carries the flick's velocity and
// lands with a hair of overshoot (the grid stretches a little, then settles); close is
// critically damped and clamped, so the tiles never bounce back into view.
export const CC_OPEN_SPRING = { duration: 460, dampingRatio: 0.8 }
export const CC_CLOSE_SPRING = { duration: 340, dampingRatio: 1, overshootClamping: true }
export const CC_REDUCED_MS = 160

// The reveal choreography (all derived from one progress value p, 0 closed .. 1 open).
export const CC_REVEAL = {
  // backdrop: the home screen under a light blur, then a heavy blur, then the dim
  blurLightUntil: 0.3, // p at which the light blur is fully in
  blurHeavyFrom: 0.12, // p at which the heavy blur starts to come in (fully in at 1)
  dim: 0.8, // black over the blurred home screen when fully open (his Control Center reads near-black)
  dimUntil: 0.75, // p at which the dim is fully in
  // tiles: each row starts a little later than the one above (a waterfall from the top)
  rowLag: 0.045, // p delay per row
  rise: 26, // points a tile travels down into place
  riseRow: 7, // extra travel per row below the first
  scaleFrom: 0.84, // tile scale at the start of its own reveal
  fadeSpan: 0.4, // fraction of a tile's own reveal over which it fades in (opaque by p ≈ 0.56)
  // past p = 1 (overshoot or a drag past full), the grid stretches down from the top
  stretch: 0.22, // extra points per point of a tile's distance from the top, per unit of p past 1
}

// Liquid Glass can't be faded (a parent's opacity breaks it), so it is only switched on once
// the Control Center has settled open, and switched off the moment a drag or close begins.
export const GLASS_ON_ABOVE = 0.97
// Liquid Glass as the Control Center's tiles wear it: style 'regular' | 'clear', the colour
// scheme it renders in, and an optional tint.
export const GLASS_LOOK = { style: 'clear', scheme: 'dark', tint: 'rgba(255,255,255,0.17)' }
export const GLASS_ANIM_S = 0.24 // the material's own fade-in, seconds (UIKit animates it)

// Closing the Control Center: it slides up the way it came down, a quarter of the screen, and
// fades out on the way (David: "fade off after sliding up for a bit") while the blurred home
// screen clears behind it. Liquid Glass can't fade, so the tiles drop it for their glass-like
// fill just before the fade starts. Critically damped when it's sent away; a finger's push
// carries its velocity in, and past `commit` (projected) it goes, else it springs back. `lift`
// runs 0..1 over the slide.
export const CC_SLIDE = {
  distance: 0.24, // of the screen's height
  fadeFrom: 0.3, // of the slide: it fades out over the rest
  glassOffAt: 0.2, // the glass goes, a beat before the fade starts
  spring: { duration: 380, dampingRatio: 1, overshootClamping: true },
  back: { duration: 360, dampingRatio: 0.85 },
  commit: 0.35,
  goneAt: 0.92, // faded nearly away: what waits for it (the beer's island) can go
  reducedThenMs: 170, // reduced motion: the fade's length
}

// The beer's intro, in order: the island grows from the pill into a card that hugs the bottle;
// the empty bottle appears; beer pours in while the bottle turns, searching; once it's full and
// the bar is known it settles on the bearing, and the card grows down to show the name.
export const INTRO = {
  revealAt: 0.9, // the island's open progress at which the bottle appears
  revealMs: 300,
  appearFrom: 0.94, // the bottle's scale as it appears (it materializes, not just fades)
  // David, 2026-12-10: "spin faster and more vigorously before slowing down and pointing":
  // while it pours it races round (about 1.4 turns a second, up to speed in half a second),
  // then once it's full and the bar is known it winds down over a couple of turns, ticking
  // like a spun bottle, and lands on the bearing
  searchSpeed: 9, // rad/s
  searchRamp: 5, // 1/s
  landTurns: 1.5, // about how far it winds down, 1 to 2 turns (it always ends on the bar)
  landS: 2.4, // and over about how long
  pourS: 1.6,
  textSpring: { duration: 460, dampingRatio: 1 },
}

// Tap on the beer control: the white "on" fill, then the Control Center slides away and the
// island opens.
export const BEER_TAP = {
  closeDelayMs: 180,
  fillMs: 140, // the on/off fill fade
}

// Dev (?pull=1): a pull-down run in code, to check the finger's path in the Simulator.
export const DEV_PULL = { delayMs: 900, to: 0.72, ms: 520, flick: 700 }

// Press feedback on every control, the way iOS 26's Liquid Glass answers a finger: it grows a few
// points (the same few on a small button as on a big module), lights up a little, and wobbles
// back into place on release. Under reduced motion it only lights up.
export const PRESS = {
  grow: 6.5, // points added to the tile's longer side while pressed
  glow: 0.13, // white over the glass while pressed
  in: { duration: 260, dampingRatio: 0.62 },
  out: { duration: 560, dampingRatio: 0.5 },
}

// ---------------------------------------------------------------------------------------------
// Dynamic Island
// ---------------------------------------------------------------------------------------------
// Direction-aware morph springs (Island DJ's). Open is lively (ζ≈0.69, one small overshoot);
// close is near-critically damped so it settles into the pill without bouncing past it.
export const OPEN_SPRING = { mass: 1, stiffness: 300, damping: 24 }
export const CLOSE_SPRING = { mass: 1, stiffness: 300, damping: 35 }
export const ISLAND_REDUCED_MS = 160

// What shows inside the open island, keyed on the morph progress.
export const ISLAND_FADE = {
  glFrom: 0.25, // the black cover over the bottle starts lifting here
  glTo: 0.85,
  textFrom: 0.6, // bar name + distance fade in over this range of the open progress
  textTo: 1,
  compactFrom: 0.35, // the compact pill's glyph + distance fade out as the island opens
}

// The compact pill's bottle glyph turns to the bar's bearing.
export const COMPACT_TURN_SPRING = { duration: 420, dampingRatio: 0.82 }
// The circle's compass card has no spring: the GL loop turns it every frame from the same heading
// as the bottle (Phone.jsx nav.frame), so north on the dial and the bottle never drift apart.

// After the island leaves "open", keep drawing this long so the bottle doesn't freeze mid-morph.
export const GL_TAIL_MS = 420
// Frame pacing for the bottle: at most 60 fps (rAF can tick at 120 Hz in Expo Go), 30 once calm.
export const FRAME_MIN_MS = 15
export const FRAME_CALM_MS = 31
// How strongly the bottle eases down under the words printed over its view (engine.setTextBand).
export const TEXT_BAND_STRENGTH = 0.72

// Spin ticks come every 45°; at full speed that's ~50 a second, faster than the Taptic Engine
// can say anything useful. Ticks closer together than this are dropped.
export const TICK_MIN_MS = 42

// The bottle's look (src/engine/look.js fields). null: the engine's defaults. It dresses the
// nearest bar's bottle; the other pages take the lab's other templates (pages.js).
export const LOOK = null

// Swipe the open island sideways: the next nearest bar, in the next bottle design. One page per
// design, nearest first (the lab has eight).
export const MAX_PAGES = 8
export const PAGER = {
  activeOffsetX: 12, // points sideways before the swipe takes over
  failOffsetY: 16, // points up or down first and it isn't a swipe
  commit: 0.4, // a release projected past this share of the island's width turns the page
  projectS: 0.16, // seconds of release velocity added to the drag, so a flick turns it too
  // One GL view can't show two bottles, so the pages hand over rather than sit side by side:
  // the old one is gone quickly and the new one starts at the island's edge, already in view.
  outMs: 130, // the page slides out, ease-out...
  goneAt: 0.88, // ...and the bottle swaps once it's this share of a page away (out of sight)
  inFrom: 0.82, // ...and the next one starts this share of a page away (its leading edge just in)
  inSpring: { duration: 520, dampingRatio: 0.84 }, // and springs in from the other side
  backSpring: { duration: 380, dampingRatio: 0.9 }, // not far enough: back into place
  dragFade: 0.45, // opacity lost over a whole island's width of drag
  push: 6.5, // m/s²: the new bottle stops in the middle, its beer keeps going (engine.nudge)
  pushS: 0.3,
  reducedMs: 150, // reduced motion: a crossfade each way, no slide
}

// ---------------------------------------------------------------------------------------------
// The beer activity
// ---------------------------------------------------------------------------------------------
export const ARRIVE_METERS = 25
export const ARRIVE_EXIT_METERS = 40 // and you've left once you're this far again (hysteresis)
export const WALK_KMH = 5

// Used until (or unless) src/data/ provides useNearbyBars: a real Toronto tavern, north-east.
export const FALLBACK_BAR = {
  id: 'fallback-wheat-sheaf',
  name: 'The Wheat Sheaf',
  lat: 43.6436,
  lon: -79.4002,
  distance: 260,
  bearing: 40,
}
export const LONG_BAR_NAME = 'The Wheat Sheaf Tavern & Grill'

// The crumb at the top of the Control Center (the "location in use" app).
export const CRUMB_IDLE = 'Maps & Weather'
export const CRUMB_ACTIVE = 'Beer Island'

// The Control Center's media module, as on his phone: Messages' audio player, nothing playing.
export const MESSAGES = { title: 'Messages' }

// ---------------------------------------------------------------------------------------------
// Web stand-ins for the sensors
// ---------------------------------------------------------------------------------------------
export const WEB_HEADING = {
  degPerPoint: 0.9, // the lab: dragging across its stage turns the simulated heading
}
export const GRAVITY = 9.81
